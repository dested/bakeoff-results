// Swarmlight — app shell: menu, match loop, input, HUD, film mode, sound hookup.
import { DT, ST_ENGAGED, ST_TRAVEL, capOf, claimCost, hpMax, upgradeCost, prodRate } from './sim.js';
import { createMatch, play } from './game.js';
import { HAND_MAPS, handMap, generateMap } from './maps.js';
import { Renderer } from './render.js';
import { COLORS, NAMES, css } from './palette.js';
import { SwarmAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
const HUMAN = 1;

window.__swarm = { play, createMatch, version: '1.0' };

const glc = document.getElementById('gl');
const ui = document.getElementById('ui');
const ctx = ui.getContext('2d');
let renderer;
try { renderer = new Renderer(glc); } catch (e) {
  document.getElementById('nogl').style.display = 'flex';
  throw e;
}
const audio = new SwarmAudio();
audio.init();

const state = {
  mode: 'menu',          // menu | play | film
  match: null, sim: null, controllers: [],
  acc: 0, speed: 1, paused: false,
  cam: { x: 0, y: 0, zoom: 1 }, camT: { x: 0, y: 0, zoom: 1 },
  frac: 0.5,
  drag: null,            // { sources:[ids], pointer:{x,y}, over:id, moved, left:bool }
  selected: null,
  hover: -1,
  rings: [],             // capture shockwaves {x,y,o,t}
  msg: null,             // {text, sub, t, dur, color}
  over: false,
  overAt: 0,
  tension: 0,
  dpr: 1, W: 0, H: 0,
  time: 0,
  opts: loadOpts(),
};

function loadOpts() {
  const d = { opponents: 1, level: 'hard', map: 'gen', seed: Math.floor(Math.random() * 1e6) };
  try { return Object.assign(d, JSON.parse(localStorage.getItem('swarmlight-opts') || '{}')); } catch { return d; }
}
function saveOpts() { try { localStorage.setItem('swarmlight-opts', JSON.stringify(state.opts)); } catch {} }

// ---------------------------------------------------------------- layout
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = ui.clientWidth || window.innerWidth, ch = ui.clientHeight || window.innerHeight;
  const W = Math.floor(cw * dpr), H = Math.floor(ch * dpr);
  state.dpr = dpr; state.W = W; state.H = H;
  renderer.resize(W, H);
  ui.width = W; ui.height = H;
  fitCamera(true);
}
window.addEventListener('resize', resize);

function fitCamera(snap) {
  if (!state.sim) return;
  const b = state.sim.bounds;
  const W = state.W, H = state.H;
  const padX = state.mode === 'play' ? 70 * state.dpr : 20 * state.dpr;
  const padTop = 46 * state.dpr;
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  state.rot = H > W * 1.15 && bw > bh * 1.1;
  const zoom = state.rot
    ? Math.min((W - padX * 2) / bh, (H - padTop - 20 * state.dpr) / bw)
    : Math.min((W - padX * 2) / bw, (H - padTop - 20 * state.dpr) / bh);
  state.camT = { x: (b.x0 + b.x1) / 2 - (state.rot ? padTop * 0.35 / zoom : 0), y: (b.y0 + b.y1) / 2 - (state.rot ? 0 : padTop * 0.35 / zoom), zoom };
  if (snap) state.cam = { ...state.camT };
}

// in portrait the whole map is turned a quarter so a wide sky fills a tall screen
const toScreen = (x, y) => {
  let dx = x - state.cam.x, dy = y - state.cam.y;
  if (state.rot) { const t = dx; dx = -dy; dy = t; }
  return [dx * state.cam.zoom + state.W / 2, dy * state.cam.zoom + state.H / 2];
};
const toWorld = (sx, sy) => {
  let dx = (sx - state.W / 2) / state.cam.zoom, dy = (sy - state.H / 2) / state.cam.zoom;
  if (state.rot) { const t = dx; dx = dy; dy = -t; }
  return [dx + state.cam.x, dy + state.cam.y];
};

// ---------------------------------------------------------------- matches
function startMatch({ seed, sides, map, mode, speed = 1 }) {
  const match = createMatch({ seed, sides, map, simOpts: { keepPrev: true, recordFx: true } });
  state.match = match; state.sim = match.sim; state.controllers = match.controllers;
  state.acc = 0; state.speed = speed; state.paused = false; state.over = false;
  state.drag = null; state.selected = null; state.rings = []; state.msg = null;
  state.mode = mode;
  renderer.sparks.n = 0;
  renderer.setWorld(match.sim.bounds);
  const skip = +(params.get('skip') || 0);
  for (let t = 0; t < skip / DT && match.sim.winner < 0; t++) { for (const c of match.controllers) c && c.update(match.sim); match.sim.step(); match.sim.events.length = 0; }
  renderer.prevCam = null;
  fitCamera(true);
}

function startDemo() {
  const seed = Math.floor(Math.random() * 1e6);
  const n = 3 + Math.floor(Math.random() * 3);
  startMatch({ seed, sides: new Array(n).fill('hard'), map: null, mode: 'menu', speed: 1.4 });
}

function startPlay() {
  const o = state.opts;
  let map = null, sides;
  if (o.map !== 'gen') {
    const def = HAND_MAPS.find((m) => m.key === o.map) || HAND_MAPS[0];
    map = def.key;
    sides = ['human', ...new Array(def.players - 1).fill(o.level)];
  } else {
    sides = ['human', ...new Array(o.opponents).fill(o.level)];
  }
  const seed = o.map === 'gen' ? o.seed : o.map;
  startMatch({ seed, sides, map, mode: 'play' });
  state.holdUntil = nowMs() + 2200; // a breath to look at the map before the clock starts
  hideMenu();
  showMsg(map ? handMap(map).name : `Seed ${seed}`, map ? handMap(map).idea : 'Drag from your star to another. Sweep through several of yours to send from all.', 5);
}

// ---------------------------------------------------------------- film
// A whole match, played by the hard opponents, chosen and paced to fit a minute.
// endAt: game seconds at which this match is decided (found with tools/filmsearch.mjs); the film
// paces itself so the decisive moment lands near 52 s of real time, slowing down whenever a battle is on.
const FILM_SETUP = { seed: 'film-10', gen: 5, sides: ['hard', 'hard', 'hard', 'hard', 'hard'], endAt: 236, finishAt: 49, preroll: 30 };
function startFilm() {
  const f = { ...FILM_SETUP };
  if (params.has('sides')) f.sides = params.get('sides').split(',');
  if (params.has('seed')) f.seed = params.get('seed');
  if (params.has('map')) { f.map = params.get('map'); f.endAt = +(params.get('endAt') || 200); }
  else if (params.has('sides') || params.has('seed')) { f.gen = f.sides.length; f.endAt = +(params.get('endAt') || 200); }
  FILM_SETUP.endAt = f.endAt;
  const map = f.map || generateMap(f.seed, f.gen);
  startMatch({ seed: f.seed, sides: f.sides, map, mode: 'film', speed: 2.5 });
  // the opening expansion is already under way when the film begins
  const sim = state.sim;
  for (let t = 0; t < (f.preroll || 0) / DT && sim.winner < 0; t++) { for (const c of state.controllers) c && c.update(sim); sim.step(); sim.events.length = 0; }
  sim.fxN = 0;
  state.filmStart = nowMs();
  state.cam.zoom *= 1.22;
  showMsg('Swarmlight', 'stars, and the swarms that take them', 4.2, 'title');
  audio.startAmbient();
}

function filmPace(dt) {
  const f = FILM_SETUP, sim = state.sim;
  const real = (nowMs() - state.filmStart) / 1000;
  let target;
  if (sim.winner >= 0) target = 1.0;
  else if (sim.time >= f.endAt - 1) target = 1.6;
  else {
    const remainG = f.endAt - sim.time, remainR = Math.max(4, f.finishAt - real);
    const base = remainG / remainR;
    // linger on battles, hurry through quiet stretches
    const mod = 1.3 - 0.7 * Math.min(1, state.tension * 3);
    target = Math.max(1.2, Math.min(6, base * mod));
    if (real < 3.5) target = Math.min(target, 1.6); // let the title breathe
  }
  state.speed += (target - state.speed) * Math.min(1, dt * 1.5);
}

// ---------------------------------------------------------------- events from the simulation
function pan(x, y) {
  const sx = y === undefined || !state.rot ? (x - state.cam.x) * state.cam.zoom + state.W / 2 : toScreen(x, y)[0];
  return Math.max(-1, Math.min(1, (sx - state.W / 2) / (state.W / 2)));
}
function handleEvents() {
  const sim = state.sim;
  for (const e of sim.events) {
    if (e.type === 'capture') {
      const s = sim.stars[e.star];
      renderer.flash[s.id] = 1;
      state.rings.push({ x: s.x, y: s.y, o: e.owner, t: 0, r: s.or });
      if (state.mode !== 'menu' || state.time - (state.lastMenuBell || 0) > 3) {
        state.lastMenuBell = state.time;
        audio.capture(pan(s.x, s.y), e.owner, e.owner === HUMAN && state.mode === 'play');
      }
    } else if (e.type === 'neutral') {
      const s = sim.stars[e.star];
      renderer.flash[s.id] = 0.6;
      state.rings.push({ x: s.x, y: s.y, o: 0, t: 0, r: s.or });
      if (e.prev === HUMAN && state.mode === 'play') audio.lost(pan(s.x, s.y)); else if (state.mode !== 'menu') audio.neutralized(pan(s.x, s.y));
    } else if (e.type === 'upgrade') {
      const s = sim.stars[e.star];
      renderer.flash[s.id] = 0.7;
      state.rings.push({ x: s.x, y: s.y, o: e.owner, t: 0, r: s.cr * 2.2, up: true });
      if (state.mode !== 'menu') audio.upgrade(pan(s.x, s.y), e.level);
    } else if (e.type === 'send' && state.mode !== 'menu') {
      const s = sim.stars[e.from];
      if (e.p === HUMAN && state.mode === 'play') audio.send(pan(s.x, s.y), Math.min(1, e.n / 120));
      else if (e.n > 30 && state.time - (state.lastSendSound || 0) > 0.7) { state.lastSendSound = state.time; audio.send(pan(s.x, s.y), Math.min(0.5, e.n / 300)); }
    } else if (e.type === 'eliminated') {
      if (state.mode === 'play' && e.p === HUMAN) { showMsg('Your light is out', 'Watch them finish it, or return to the menu.', 5); audio.defeat(); }
    } else if (e.type === 'win') {
      state.over = true; state.overAt = state.time;
      const name = NAMES[e.p] || '—';
      if (state.mode === 'play') {
        if (e.p === HUMAN) { showMsg('Victory', `${secondsText(sim.time)} · ${sim.orders[HUMAN]} orders`, 1e9, 'big', HUMAN); audio.victory(); }
        else { showMsg(`${name} holds the sky`, `${secondsText(sim.time)}`, 1e9, 'big', e.p); if (sim.alive[HUMAN]) audio.defeat(); }
        const m = state.match;
        setTimeout(() => { if (state.match === m) showEnd(e.p === HUMAN); }, 1600);
      } else if (state.mode === 'film') {
        showMsg(`${name} holds the sky`, '', 1e9, 'big', e.p); audio.victory();
      } else {
        setTimeout(() => { if (state.mode === 'menu') startDemo(); }, 5000);
      }
      for (const s of sim.stars) if (s.owner === e.p) renderer.flash[s.id] = 1;
    }
  }
  sim.events.length = 0;
  // clash sounds from annihilations this tick
  if (sim.fxN && state.mode !== 'menu') {
    let c = 0, sx = 0, sy = 0;
    for (let k = 0; k < sim.fxN; k++) if (sim.fxK[k] === 0) { c++; sx += sim.fxX[k]; sy += sim.fxY[k]; }
    if (c) audio.clash(pan(sx / c, sy / c), Math.max(1, c >> 1));
  }
}
function secondsText(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }

function showMsg(text, sub, dur, style = '', color = 0) { state.msg = { text, sub, t: 0, dur, style, color }; }

// ---------------------------------------------------------------- main loop
let last = performance.now();
const CAPTURE = params.has('capture'); // frame-exact stepping for offline recording: __swarm.advance(dt)
let clock = 0;
const nowMs = () => (CAPTURE ? clock * 1000 : performance.now());
function frame(now) {
  if (CAPTURE && now !== 'step') return;
  const dt = CAPTURE ? frame.dt : Math.min(0.1, (now - last) / 1000);
  last = now;
  state.time += dt;
  const sim = state.sim;
  if (sim && state.mode === 'film') filmPace(dt);
  if (state.msg) state.msg.t += dt;
  const holding = state.mode === 'play' && state.holdUntil && nowMs() < state.holdUntil;
  if (sim && !state.paused && !holding) {
    state.acc += dt * state.speed;
    let steps = 0;
    const budget0 = performance.now();
    while (state.acc >= DT && steps < 12) {
      // keep frames smooth: if thinking opponents made this frame expensive, finish the backlog next frame
      if (!CAPTURE && steps > 0 && performance.now() - budget0 > 9) break;
      if (sim.winner < 0) for (const c of state.controllers) c && c.update(sim);
      sim.step();
      renderer.addFx(sim);
      handleEvents();
      state.acc -= DT; steps++;
    }
    if (steps >= 12 || state.acc > DT * 24) state.acc = Math.min(state.acc, DT);
    renderer.stepSparks(dt * state.speed);
  }
  if (sim) {
    updateCamera(dt);
    const alpha = state.paused ? 1 : Math.min(1, state.acc / DT);
    state.cam.rot = state.rot;
    if (!frame.noDraw) renderer.draw(sim, state.cam, alpha, state.time, { dpr: state.dpr, trailDecay: params.has('decay') ? +params.get('decay') : state.mode === 'film' ? 0.88 : 0.86 });
    if (!frame.noDraw) drawHud(dt, alpha);
    // tension for the sound bed
    let eng = 0; const u = sim.u;
    for (let i = 0; i < sim.hi; i += 3) if (u.st[i] === ST_ENGAGED) eng++;
    state.tension += (Math.min(1, eng * 3 / 120) - state.tension) * Math.min(1, dt * 1.5);
    audio.setTension(state.tension);
  }
  if (!CAPTURE) requestAnimationFrame(frame);
}
window.__swarm.advance = (dt = 1 / 30, n = 1, noDraw = false) => {
  for (let i = 0; i < n; i++) { clock += dt; frame.dt = dt; frame.noDraw = noDraw && i < n - 1; frame('step'); }
  frame.noDraw = false;
};

function updateCamera(dt) {
  const sim = state.sim;
  fitCamera(false);
  const T = { ...state.camT };
  if ((state.mode === 'film' || state.mode === 'menu') && !params.has('nocam')) {
    // lean gently toward the biggest battle (not the average of all of them)
    const u = sim.u, b0 = sim.bounds, cell = 260;
    const gw = Math.ceil((b0.x1 - b0.x0) / cell) + 1, gh = Math.ceil((b0.y1 - b0.y0) / cell) + 1;
    const bins = state._bins && state._bins.length >= gw * gh * 3 ? state._bins : (state._bins = new Float32Array(gw * gh * 3));
    bins.fill(0);
    let topI = -1, topN = 0;
    for (let i = 0; i < sim.hi; i += 2) if (u.st[i] === ST_ENGAGED) {
      const cx = Math.max(0, Math.min(gw - 1, ((u.x[i] - b0.x0) / cell) | 0)), cy = Math.max(0, Math.min(gh - 1, ((u.y[i] - b0.y0) / cell) | 0));
      const c = (cy * gw + cx) * 3; bins[c] += u.x[i]; bins[c + 1] += u.y[i]; bins[c + 2]++;
      if (bins[c + 2] > topN) { topN = bins[c + 2]; topI = c; }
    }
    const k = Math.min(1, topN / 45);
    state.focus = state.focus || { x: T.x, y: T.y, k: 0 };
    if (topN > 6) { const fx = bins[topI] / topN, fy = bins[topI + 1] / topN; state.focus.x += (fx - state.focus.x) * dt * 0.45; state.focus.y += (fy - state.focus.y) * dt * 0.45; }
    state.focus.k += (k - state.focus.k) * dt * (k > state.focus.k ? 0.5 : 0.25);
    let z = 1 + 0.24 * state.focus.k + 0.03 * Math.sin(state.time * 0.13);
    if (state.mode === 'film') {
      const real = (nowMs() - state.filmStart) / 1000;
      z *= 1 + 0.22 * Math.exp(-real / 3.5); // slow push-out from the opening
      if (state.sim.winner >= 0) z *= 1 - 0.08 * Math.min(1, (state.time - state.overAt) / 6);
    }
    T.zoom *= z;
    const m = state.focus.k * 0.45;
    T.x += (state.focus.x - T.x) * m; T.y += (state.focus.y - T.y) * m;
    // never let the map leave the frame too much
    const b = sim.bounds;
    let hw = state.W / 2 / T.zoom, hh = state.H / 2 / T.zoom;
    if (state.rot) { const t = hw; hw = hh; hh = t; }
    const cxm = (b.x0 + b.x1) / 2, cym = (b.y0 + b.y1) / 2;
    T.x = hw * 1.1 < b.x1 - b.x0 ? Math.max(b.x0 + hw * 0.55, Math.min(b.x1 - hw * 0.55, T.x)) : cxm + (T.x - cxm) * 0.3;
    T.y = hh * 1.0 < b.y1 - b.y0 ? Math.max(b.y0 + hh * 0.5, Math.min(b.y1 - hh * 0.5, T.y)) : cym + (T.y - cym) * 0.3;
  }
  const k = Math.min(1, dt * 1.2);
  state.cam.x += (T.x - state.cam.x) * k; state.cam.y += (T.y - state.cam.y) * k; state.cam.zoom += (T.zoom - state.cam.zoom) * k;
}

// ---------------------------------------------------------------- HUD (2D overlay)
const FONT = '"Jost", "Avenir Next", "Segoe UI", system-ui, sans-serif';
function drawHud(dt, alpha) {
  const sim = state.sim, d = state.dpr, W = state.W, H = state.H;
  ctx.clearRect(0, 0, W, H);
  const z = state.cam.zoom;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const playing = state.mode === 'play';
  // enemy swarms flying at stars where I have units
  if (playing && (!state._inc || state._inc.length < sim.stars.length)) state._inc = new Int32Array(sim.stars.length + 8);
  const incoming = playing ? state._inc : null;
  if (incoming) {
    incoming.fill(0);
    const u = sim.u;
    for (let i = 0; i < sim.hi; i++) if (u.st[i] === ST_TRAVEL && u.own[i] !== HUMAN) incoming[u.star[i]]++;
  }
  // stars: rings, progress arcs, counts
  for (const s of sim.stars) {
    const [x, y] = toScreen(s.x, s.y);
    const cr = s.cr * z, orr = s.or * z;
    const oc = s.owner;
    // level pips
    for (let L = 0; L < s.maxLevel; L++) {
      const a = -Math.PI / 2 + (L - (s.maxLevel - 1) / 2) * 0.32;
      const rr = cr * 0.62 + 7 * d;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * rr * 1.0, y + Math.sin(a) * rr * 1.0 - 0 * d, 1.7 * d, 0, Math.PI * 2);
      ctx.fillStyle = L < s.level && oc ? css(oc, 0.95) : 'rgba(200,210,230,0.22)';
      ctx.fill();
    }
    // progress arcs
    const arc = (frac, col, r, wdt) => { if (frac <= 0) return; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, frac)); ctx.strokeStyle = col; ctx.lineWidth = wdt; ctx.stroke(); };
    const ar = cr * 0.62 + 12 * d;
    if (oc === 0 && s.claim > 0) arc(s.claim / claimCost(s.size), css(s.claimBy, 0.9), ar, 2 * d);
    if (oc > 0 && s.hp < hpMax(s.level)) { arc(1, 'rgba(255,255,255,0.08)', ar, 2 * d); arc(s.hp / hpMax(s.level), css(oc, 0.85), ar, 2 * d); }
    if (oc > 0 && (s.upProg > 0 || s.investing > 0) && s.level < s.maxLevel) {
      ctx.setLineDash([2 * d, 3 * d]);
      arc((s.upProg + s.investing) / upgradeCost(s.level), css(oc, 0.35), ar + 4 * d, 1.5 * d);
      ctx.setLineDash([]);
      arc(s.upProg / upgradeCost(s.level), css(oc, 0.9), ar + 4 * d, 1.5 * d);
    }
    // counts
    let shown = 0;
    const parts = [];
    for (let o = 0; o < 7; o++) { const c = s.cnt[o] + s.divers[o]; if (c > 0) parts.push([o, c]); }
    parts.sort((a, b) => (b[0] === oc) - (a[0] === oc) || b[1] - a[1]);
    const ty = y + orr + 13 * d + Math.min(26, Math.sqrt(s.pop) * 1.5) * z * 0.5;
    ctx.font = `${Math.round(11.5 * d)}px ${FONT}`;
    if (parts.length) {
      const strs = parts.slice(0, 3).map(([o, c]) => [o, String(c)]);
      const widths = strs.map(([, t]) => ctx.measureText(t).width);
      const gap = 9 * d;
      let tw = widths.reduce((a, b) => a + b, 0) + gap * (strs.length - 1);
      let cx = x - tw / 2;
      ctx.lineWidth = 3 * d; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(2,3,8,0.7)';
      strs.forEach(([o, t], k) => {
        ctx.strokeText(t, cx + widths[k] / 2, ty);
        ctx.fillStyle = o ? css(o, 0.95) : 'rgba(190,198,215,0.75)';
        ctx.fillText(t, cx + widths[k] / 2, ty);
        cx += widths[k] + gap;
      });
      shown = 1;
    }
    if (incoming && incoming[s.id] > 0 && (s.owner === HUMAN || s.cnt[HUMAN] > 0)) {
      const pulse = 0.55 + 0.45 * Math.sin(state.time * 6);
      ctx.beginPath(); ctx.arc(x, y, orr + 15 * d, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,120,110,${0.18 + 0.22 * pulse})`; ctx.lineWidth = 2 * d; ctx.stroke();
      ctx.font = `${Math.round(10.5 * d)}px ${FONT}`; ctx.fillStyle = 'rgba(255,150,140,0.9)';
      ctx.fillText(`${incoming[s.id]} incoming`, x, y - orr - 24 * d);
    }
    // a full star wastes production: say so, quietly
    if (playing && oc === HUMAN && s.cnt[HUMAN] >= capOf(s.level) - 1 && !(state.hover === s.id && !state.drag)) {
      ctx.font = `${Math.round(10 * d)}px ${FONT}`;
      ctx.fillStyle = `rgba(205,215,235,${0.45 + 0.2 * Math.sin(state.time * 2.5)})`;
      ctx.fillText(s.level < s.maxLevel ? 'full · drag it onto itself to grow' : 'full · send them out', x, ty + 15 * d);
    }
    // hovering a star tells what it is
    if (playing && state.hover === s.id && !state.drag) {
      ctx.font = `${Math.round(10.5 * d)}px ${FONT}`;
      ctx.fillStyle = 'rgba(205,215,235,0.7)';
      const kind = ['', 'small', 'medium', 'large'][s.size];
      const info = s.owner ? `${kind} · level ${s.level}/${s.maxLevel} · +${(prodRate(s.level)).toFixed(1)}/s` : `${kind} · claim ${claimCost(s.size)}`;
      ctx.fillText(info, x, ty + 15 * d);
    }
    // hover / selection
    if (playing && (state.hover === s.id || state.selected === s.id || (state.drag && (state.drag.sources.includes(s.id) || state.drag.over === s.id)))) {
      ctx.beginPath(); ctx.arc(x, y, orr + 9 * d, 0, Math.PI * 2);
      ctx.strokeStyle = state.drag && state.drag.over === s.id && !state.drag.sources.includes(s.id) ? 'rgba(255,255,255,0.75)' : css(HUMAN, 0.7);
      ctx.lineWidth = 1.5 * d; ctx.setLineDash([4 * d, 5 * d]);
      ctx.lineDashOffset = -state.time * 20 * d;
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // capture rings
  for (let i = state.rings.length - 1; i >= 0; i--) {
    const r = state.rings[i];
    r.t += dt * (state.paused ? 0 : 1);
    if (r.t > 1.6) { state.rings.splice(i, 1); continue; }
    const [x, y] = toScreen(r.x, r.y);
    const k = r.t / 1.6;
    ctx.beginPath(); ctx.arc(x, y, (r.r + k * (r.up ? 40 : 110)) * z, 0, Math.PI * 2);
    ctx.strokeStyle = css(r.o, (state.mode === 'film' ? 0.38 : 0.5) * (1 - k) * (1 - k)); ctx.lineWidth = (r.up ? 1.5 : 2.5) * d * (1 - k * 0.5); ctx.stroke();
  }
  // first-time hint: a ghost drag from home to the cheapest nearby star, until the first order
  if (playing && sim.orders[HUMAN] === 0 && sim.time < 25 && !state.drag) drawGhostHint();
  // drag preview
  if (playing && state.drag) drawDrag();
  if (playing && state.selected !== null && !state.drag) {
    const s = sim.stars[state.selected];
    if (s && state.pointer) drawSendLine([s.id], state.pointer, state.hover >= 0 ? state.hover : -1);
  }
  // strength bar
  drawStrengthBar();
  if (playing) drawSlider();
  // message
  if (state.msg) {
    const m = state.msg;
    const fin = Math.min(1, m.t / 0.8), fout = m.dur > 1e8 ? 1 : Math.min(1, (m.dur - m.t) / 1.0);
    const a = Math.max(0, Math.min(fin, fout));
    if (m.t > m.dur) state.msg = null;
    else {
      const big = m.style === 'title' || m.style === 'big';
      const yy = m.style === 'title' ? H * 0.46 : big ? H * 0.42 : H - 74 * d;
      ctx.globalAlpha = a;
      if (big) {
        // a soft dark veil so the words read over a bright sky
        const g = ctx.createRadialGradient(W / 2, yy + 14 * d, 0, W / 2, yy + 14 * d, 360 * d);
        g.addColorStop(0, 'rgba(2,3,8,0.72)'); g.addColorStop(0.55, 'rgba(2,3,8,0.4)'); g.addColorStop(1, 'rgba(2,3,8,0)');
        ctx.save(); ctx.translate(W / 2, yy + 14 * d); ctx.scale(1.6, 0.42); ctx.translate(-W / 2, -(yy + 14 * d));
        ctx.fillStyle = g; ctx.fillRect(W / 2 - 400 * d, yy + 14 * d - 400 * d, 800 * d, 800 * d);
        ctx.restore();
      }
      let tsize = (m.style === 'title' ? 64 : big ? 46 : 20) * d, tsp = (big ? 10 : 3) * d;
      const ttext = m.style === 'title' ? m.text.toUpperCase() : m.text;
      ctx.font = `300 ${Math.round(tsize)}px ${FONT}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${tsp}px`;
      const tw0 = ctx.measureText(ttext).width;
      if (tw0 > W * 0.9) {
        const f = (W * 0.9) / tw0; tsize *= f; tsp *= f;
        ctx.font = `300 ${Math.round(tsize)}px ${FONT}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${tsp}px`;
      }
      ctx.fillStyle = m.color ? css(m.color, 1) : 'rgba(235,240,255,0.95)';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18 * d;
      ctx.fillText(ttext, W / 2, yy);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      if (m.sub) {
        let fs = (big ? 17 : 13.5) * d;
        ctx.font = `${Math.round(fs)}px ${FONT}`;
        const mw = ctx.measureText(m.sub).width;
        if (mw > W * 0.92) { fs *= (W * 0.92) / mw; ctx.font = `${Math.round(fs)}px ${FONT}`; }
        ctx.fillStyle = 'rgba(200,210,230,0.8)'; ctx.fillText(m.sub, W / 2, yy + (big ? 50 : 26) * d);
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
  }
  if (state.paused && playing) {
    ctx.font = `300 ${Math.round(22 * d)}px ${FONT}`; ctx.fillStyle = 'rgba(230,235,250,0.85)';
    ctx.fillText('paused — space to resume', W / 2, H * 0.5);
  }
}

function drawStrengthBar() {
  const sim = state.sim, d = state.dpr, W = state.W;
  const bw = Math.min(520 * d, W * 0.42), bx = (W - bw) / 2, by = 18 * d, bh = 3 * d;
  let tot = 0; const vals = [];
  for (let p = 1; p <= sim.players; p++) { const v = sim.alive[p] ? sim.strength(p) : 0; vals.push(v); tot += v; }
  if (tot <= 0) return;
  let x = bx;
  for (let p = 1; p <= sim.players; p++) {
    const w = (vals[p - 1] / tot) * bw;
    if (w <= 0) continue;
    ctx.fillStyle = css(p, 0.85);
    ctx.fillRect(x + 1, by, Math.max(0, w - 2), bh);
    x += w;
  }
  if (state.mode === 'play') {
    ctx.font = `${Math.round(11 * d)}px ${FONT}`; ctx.fillStyle = 'rgba(200,210,230,0.55)'; ctx.textAlign = 'center';
    ctx.fillText(secondsText(sim.time), W / 2, by + 16 * d);
  }
}

// send-amount bar on the right edge: drag it (or wheel, or keys 1–0)
function sliderRect() {
  const d = state.dpr, H = state.H, W = state.W;
  const h = Math.min(H * 0.5, 340 * d), w = 46 * d;
  return { x: W - w - 14 * d, y: (H - h) / 2, w, h };
}
function drawSlider() {
  const r = sliderRect(), d = state.dpr;
  const cx = r.x + r.w / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  roundRect(r.x, r.y - 10 * d, r.w, r.h + 20 * d, 23 * d); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2 * d;
  ctx.beginPath(); ctx.moveTo(cx, r.y); ctx.lineTo(cx, r.y + r.h); ctx.stroke();
  const fy = r.y + r.h * (1 - state.frac);
  ctx.strokeStyle = css(HUMAN, 0.9); ctx.lineWidth = 3 * d;
  ctx.beginPath(); ctx.moveTo(cx, r.y + r.h); ctx.lineTo(cx, fy); ctx.stroke();
  for (let k = 1; k <= 10; k++) {
    const y = r.y + r.h * (1 - k / 10);
    ctx.fillStyle = k / 10 <= state.frac + 1e-6 ? css(HUMAN, 0.9) : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(cx, y, (k % 5 === 0 ? 2.6 : 1.6) * d, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(cx, fy, 8 * d, 0, Math.PI * 2); ctx.fillStyle = css(HUMAN, 1); ctx.fill();
  ctx.font = `${Math.round(12 * d)}px ${FONT}`; ctx.fillStyle = 'rgba(225,235,250,0.9)'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(state.frac * 100)}%`, cx, r.y - 24 * d);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawGhostHint() {
  const sim = state.sim, d = state.dpr;
  const home = sim.stars.find((s) => s.owner === HUMAN && s.cnt[HUMAN] > 0);
  if (!home) return;
  let best = null, bs = 1e9;
  for (const t of sim.stars) {
    if (t.owner !== 0) continue;
    const cost = t.cnt[0] + claimCost(t.size), dd = Math.hypot(t.x - home.x, t.y - home.y);
    const sc = cost + dd * 0.15;
    if (sc < bs) { bs = sc; best = t; }
  }
  if (!best) return;
  const [x0, y0] = toScreen(home.x, home.y), [x1, y1] = toScreen(best.x, best.y);
  const k = (state.time * 0.55) % 1, e = k < 0.75 ? k / 0.75 : 1;
  const ease = e * e * (3 - 2 * e);
  const a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1;
  const fx = x0 + (x1 - x0) * ease, fy = y0 + (y1 - y0) * ease;
  ctx.globalAlpha = 0.55 * a;
  ctx.strokeStyle = css(HUMAN, 0.8); ctx.lineWidth = 1.5 * d; ctx.setLineDash([3 * d, 6 * d]);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(fx, fy); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(fx, fy, 11 * d, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5 * d; ctx.stroke();
  ctx.globalAlpha = 0.8 * a;
  ctx.font = `${Math.round(12 * d)}px ${FONT}`; ctx.fillStyle = 'rgba(230,240,255,0.9)'; ctx.textAlign = 'center';
  ctx.fillText('drag', fx, fy - 22 * d);
  ctx.globalAlpha = 1;
}

function drawDrag() {
  const dr = state.drag;
  drawSendLine(dr.sources, dr.pointer, dr.over);
}
function sendTargets(sources, over) {
  // a star dragged back onto itself is fed (made stronger); otherwise the target is excluded from sources
  if (over < 0) return { srcs: sources, tgt: -1, self: false };
  if (sources.length === 1 && sources[0] === over) return { srcs: sources, tgt: over, self: true };
  return { srcs: sources.filter((s) => s !== over), tgt: over, self: false };
}
function drawSendLine(sources, pointer, over) {
  const sim = state.sim, d = state.dpr;
  const { srcs, tgt, self } = sendTargets(sources, over);
  let total = 0;
  for (const sid of srcs) total += Math.round(sim.stars[sid].cnt[HUMAN] * state.frac) || (sim.stars[sid].cnt[HUMAN] ? 1 : 0);
  if (self) { const s = sim.stars[tgt]; total = Math.min(total, sim.investNeeded(s)); }
  const end = tgt >= 0 && !self ? toScreen(sim.stars[tgt].x, sim.stars[tgt].y) : pointer ? [pointer.x, pointer.y] : null;
  if (!end) return;
  for (const sid of srcs) {
    const s = sim.stars[sid];
    const [x, y] = toScreen(s.x, s.y);
    if (self) continue;
    const dx = end[0] - x, dy = end[1] - y, L = Math.hypot(dx, dy);
    if (L < 4) continue;
    const ux = dx / L, uy = dy / L;
    const r0 = s.or * state.cam.zoom + 6 * d;
    const r1 = tgt >= 0 ? sim.stars[tgt].or * state.cam.zoom + 8 * d : 0;
    ctx.strokeStyle = css(HUMAN, 0.55); ctx.lineWidth = 1.6 * d;
    ctx.setLineDash([6 * d, 7 * d]); ctx.lineDashOffset = -state.time * 40 * d;
    ctx.beginPath(); ctx.moveTo(x + ux * r0, y + uy * r0); ctx.lineTo(end[0] - ux * r1, end[1] - uy * r1); ctx.stroke();
    ctx.setLineDash([]);
  }
  const lx = end[0], ly = end[1] - (tgt >= 0 ? sim.stars[tgt].or * state.cam.zoom + 22 * d : 22 * d);
  ctx.font = `500 ${Math.round(13 * d)}px ${FONT}`; ctx.fillStyle = css(HUMAN, 1); ctx.textAlign = 'center';
  const label = self ? (total > 0 ? `feed ${total}` : 'fully grown') : tgt >= 0 ? `${total}` : `${total} · drop on a star`;
  ctx.fillText(label, lx, ly);
  if (tgt >= 0 && !self) {
    // what it takes, from what is visible: the swarm there, the shell, the claim
    const t = sim.stars[tgt];
    let need = 0;
    if (t.owner !== HUMAN) {
      for (let o = 0; o < 7; o++) if (o !== HUMAN) need += t.cnt[o] + t.divers[o];
      if (t.owner > 0) need += t.hp + claimCost(t.size);
      else need += t.claimBy === HUMAN ? claimCost(t.size) - t.claim : claimCost(t.size) + t.claim;
      ctx.font = `${Math.round(11 * d)}px ${FONT}`;
      ctx.fillStyle = total >= need ? css(HUMAN, 0.8) : 'rgba(255,150,140,0.85)';
      ctx.fillText(`takes ${need}+`, lx, ly - 15 * d);
    }
  }
}

// ---------------------------------------------------------------- input
function starAt(sx, sy) {
  const sim = state.sim; if (!sim) return -1;
  let best = -1, bd = 1e9;
  for (const s of sim.stars) {
    const [x, y] = toScreen(s.x, s.y);
    const r = Math.max(s.or * state.cam.zoom + 10 * state.dpr, 26 * state.dpr);
    const dd = Math.hypot(sx - x, sy - y);
    if (dd < r && dd < bd) { bd = dd; best = s.id; }
  }
  return best;
}
function hasMine(id) { const s = state.sim.stars[id]; return s && s.cnt[HUMAN] > 0; }
function inSlider(sx, sy) { const r = sliderRect(); return sx > r.x - 14 * state.dpr && sx < r.x + r.w + 14 * state.dpr && sy > r.y - 30 * state.dpr && sy < r.y + r.h + 20 * state.dpr; }
function setFracFromY(sy) {
  const r = sliderRect();
  let f = 1 - (sy - r.y) / r.h;
  f = Math.max(0.05, Math.min(1, Math.round(f * 20) / 20));
  if (f !== state.frac) { state.frac = f; audio.uiTick(); }
}

let sliderDrag = false, activePointer = null;
const pscale = () => [ui.width / Math.max(1, ui.clientWidth), ui.height / Math.max(1, ui.clientHeight)];
ui.addEventListener('pointerdown', (ev) => {
  audio.init();
  if (state.mode !== 'play' || !state.sim) return;
  if (activePointer !== null && activePointer !== ev.pointerId) return; // one finger at a time
  activePointer = ev.pointerId;
  ui.setPointerCapture(ev.pointerId);
  const [kx, ky] = pscale();
  const sx = ev.offsetX * kx, sy = ev.offsetY * ky;
  state.pointer = { x: sx, y: sy };
  if (inSlider(sx, sy)) { sliderDrag = true; setFracFromY(sy); return; }
  const id = starAt(sx, sy);
  if (state.selected !== null && id >= 0 && id !== state.selected) {
    // tap-tap: send from the selected star
    issue([state.selected], id); state.selected = null; return;
  }
  if (id >= 0 && hasMine(id)) state.drag = { sources: [id], pointer: { x: sx, y: sy }, over: id, moved: 0, left: false, start: id };
  else state.selected = null;
});
ui.addEventListener('pointermove', (ev) => {
  if (activePointer !== null && ev.pointerId !== activePointer) return;
  const [kx, ky] = pscale();
  const sx = ev.offsetX * kx, sy = ev.offsetY * ky;
  state.pointer = { x: sx, y: sy };
  if (state.mode !== 'play' || !state.sim) return;
  if (sliderDrag) { setFracFromY(sy); return; }
  const id = starAt(sx, sy);
  state.hover = id;
  const dr = state.drag;
  if (!dr) return;
  dr.moved += Math.abs(ev.movementX || 0) + Math.abs(ev.movementY || 0);
  dr.pointer = { x: sx, y: sy };
  if (id !== dr.start) dr.left = true;
  dr.over = id;
  // sweeping through more of your stars adds them as sources (the star you release on is the target)
  if (id >= 0 && id !== dr.start && hasMine(id) && !dr.sources.includes(id)) dr.sources.push(id);
});
ui.addEventListener('pointerup', (ev) => {
  if (activePointer !== null && ev.pointerId !== activePointer) return;
  activePointer = null;
  if (sliderDrag) { sliderDrag = false; return; }
  const dr = state.drag; state.drag = null;
  if (!dr || state.mode !== 'play') return;
  const [kx, ky] = pscale();
  const sx = ev.offsetX * kx, sy = ev.offsetY * ky;
  const id = starAt(sx, sy);
  if (!dr.left && id === dr.start && dr.moved < 12) {
    // tap selects; tapping the selected star again pours units into it
    if (state.selected === id) { issue([id], id); state.selected = null; } else state.selected = id;
    return;
  }
  if (id < 0) return;
  if (id === dr.start && dr.sources.length === 1 && !dr.left) return;
  state.selected = null;
  issue(dr.sources, id);
});
ui.addEventListener('pointercancel', (ev) => { if (activePointer !== null && ev.pointerId !== activePointer) return; activePointer = null; state.drag = null; sliderDrag = false; });
ui.addEventListener('wheel', (ev) => {
  if (state.mode !== 'play') return;
  ev.preventDefault();
  const f = Math.max(0.05, Math.min(1, Math.round((state.frac - Math.sign(ev.deltaY) * 0.05) * 20) / 20));
  if (f !== state.frac) { state.frac = f; audio.uiTick(); }
}, { passive: false });
ui.addEventListener('contextmenu', (e) => e.preventDefault());

function issue(sources, target) {
  const sim = state.sim;
  const { srcs, tgt } = sendTargets(sources, target);
  if (tgt < 0 || !srcs.length) return;
  sim.order(HUMAN, srcs, tgt, state.frac);
}

window.addEventListener('keydown', (e) => {
  audio.init();
  if (state.mode !== 'play') return;
  if (e.key >= '0' && e.key <= '9') { state.frac = e.key === '0' ? 1 : (+e.key) / 10; audio.uiTick(); }
  else if (e.key === ' ') { state.paused = !state.paused; e.preventDefault(); }
  else if (e.key === 'Escape') { if (state.drag || state.selected !== null) { state.drag = null; state.selected = null; } else openMenu(); }
});

// ---------------------------------------------------------------- menu
const menu = document.getElementById('menu');
const endEl = document.getElementById('end');
function hideMenu() { menu.classList.add('hidden'); endEl.classList.add('hidden'); document.getElementById('hudbtns').classList.remove('hidden'); }
function openMenu() {
  menu.classList.remove('hidden'); endEl.classList.add('hidden');
  document.getElementById('hudbtns').classList.add('hidden');
  renderMenu();
  if (state.mode !== 'menu') startDemo();
}
function showEnd(won) {
  if (state.mode !== 'play') return;
  endEl.classList.remove('hidden');
  endEl.querySelector('.end-title').textContent = won ? 'The sky is yours' : 'The sky is lost';
}
function renderMenu() {
  const o = state.opts;
  const seg = (name, items, cur) => `<div class="seg" data-k="${name}">${items.map(([v, l]) => `<button class="${String(v) === String(cur) ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const handDef = HAND_MAPS.find((m) => m.key === o.map);
  document.getElementById('opts').innerHTML = `
    <label>Opponents</label>${seg('opponents', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], handDef ? handDef.players - 1 : o.opponents)}
    <label>They think</label>${seg('level', [['easy', 'easy'], ['medium', 'medium'], ['hard', 'hard']], o.level)}
    <p class="lvl">${{ easy: 'Reads the numbers on the stars and grabs what is nearest.', medium: 'Forecasts every swarm in flight and spends where it pays.', hard: 'Forecasts, keeps reserves, times strikes from several stars, feints, and punishes a star you leave thin.' }[o.level] || ''}</p>
    <label>Map</label>${seg('map', [['gen', 'generated'], ...HAND_MAPS.map((m) => [m.key, m.name])], o.map)}
    <p class="idea">${handDef ? `${handDef.players} sides · ${handDef.idea}` : `A fair map grown from seed <b>${o.seed}</b> <a href="#" id="reseed">new seed</a>`}</p>`;
  document.querySelectorAll('#opts .seg button').forEach((b) => b.addEventListener('click', () => {
    const k = b.parentElement.dataset.k; let v = b.dataset.v;
    if (k === 'opponents') { v = +v; if (o.map !== 'gen') o.map = 'gen'; }
    o[k] = v; saveOpts(); audio.uiTick(); renderMenu();
  }));
  const rs = document.getElementById('reseed');
  if (rs) rs.addEventListener('click', (e) => { e.preventDefault(); o.seed = Math.floor(Math.random() * 1e6); saveOpts(); renderMenu(); });
}
document.getElementById('playbtn').addEventListener('click', () => { audio.init(); audio.startAmbient(); startPlay(); });
document.getElementById('again').addEventListener('click', () => { if (state.opts.map === 'gen') { state.opts.seed = Math.floor(Math.random() * 1e6); saveOpts(); } startPlay(); });
document.getElementById('tomenu').addEventListener('click', () => openMenu());
document.getElementById('menubtn').addEventListener('click', () => openMenu());
document.getElementById('soundbtn').addEventListener('click', (e) => {
  state.muted = !state.muted; audio.setMuted(state.muted); e.currentTarget.classList.toggle('off', state.muted);
});
document.getElementById('pausebtn').addEventListener('click', () => { state.paused = !state.paused; });

window.__swarm.state = state;
window.__swarm.screenOf = (id) => { const s = state.sim.stars[id]; const [x, y] = toScreen(s.x, s.y); return [x / state.dpr, y / state.dpr]; };

// ---------------------------------------------------------------- boot
try { document.fonts && document.fonts.load('300 64px "Jost"'); document.fonts && document.fonts.load('400 14px "Jost"'); } catch {}
resize();
if (FILM) {
  menu.classList.add('hidden');
  document.getElementById('hudbtns').classList.add('hidden');
  document.body.classList.add('film');
  startFilm();
} else {
  startDemo();
  renderMenu();
  audio.startAmbient();
}
requestAnimationFrame(frame);
