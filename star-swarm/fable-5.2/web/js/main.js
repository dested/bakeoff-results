// MURMUR — the page: loop, input, HUD, menu, film.
import { DT, MAXS, SIZES } from './sim.js';
import { newMatch, play } from './match.js';
import { generateMap, designedMap, DESIGNED } from './maps.js';
import { SIDE_HEX, SIDE_NAME, NEUTRAL_HEX } from './palette.js';
import { HAND } from './ai.js';

const params = new URLSearchParams(location.search);
const FILM = params.has('film');
const $ = id => document.getElementById(id);
const glc = $('gl'), hudc = $('hud'), hud = hudc.getContext('2d');

// ---------- renderer + audio (both optional: the game still runs without them)
let R = null, A = null;
function fallbackRenderer(canvas) {
  // plain 2D canvas fallback when WebGL2 is not there
  const c = canvas.getContext('2d'); let sc = 1, ox = 0, oy = 0, rot = false;
  return {
    resize() {}, reset() {}, ingest() {}, setQuality() {},
    setView(s, x, y, r) { sc = s; ox = x; oy = y; rot = r; },
    frame(sim, tau) {
      c.fillStyle = '#05070d'; c.fillRect(0, 0, canvas.width, canvas.height);
      if (!sim) return;
      const P = (x, y) => rot ? [(sim.H - y) * sc + ox, x * sc + oy] : [x * sc + ox, y * sc + oy];
      for (const st of sim.stars) {
        const [x, y] = P(st.x, st.y); c.strokeStyle = c.fillStyle = st.owner < 0 ? NEUTRAL_HEX : SIDE_HEX[st.owner];
        c.globalAlpha = 0.9; c.beginPath(); c.arc(x, y, st.r * sc * 0.6, 0, 7); c.fill();
        for (let l = 0; l < st.level; l++) { c.beginPath(); c.arc(x, y, (st.r + 3 + l * 3) * sc, 0, 7); c.lineWidth = 1; c.stroke(); }
      }
      c.globalAlpha = 0.9;
      for (let o = 0; o < MAXS; o++) {
        c.fillStyle = SIDE_HEX[o];
        for (let i = 0; i < sim.n; i++) { if (sim.uo[i] !== o) continue; const [x, y] = P(sim.ux[i] + sim.uvx[i] * tau, sim.uy[i] + sim.uvy[i] * tau); c.fillRect(x - 1, y - 1, 2.2, 2.2); }
      }
      c.globalAlpha = 1;
    },
  };
}
const noAudio = new Proxy({}, { get: (t, k) => (k === 'running' ? () => false : k === 'resume' ? async () => false : k === 'ctx' ? null : () => {}) });
try {
  if (params.has('canvas2d')) throw new Error('2d requested');
  const mod = await import('./render.js');
  R = mod.createRenderer(glc);
} catch (e) { console.warn('renderer fallback:', e && e.message); R = fallbackRenderer(glc); }
try { const mod = await import('./audio.js'); A = mod.createAudio(); } catch (e) { console.warn('no audio:', e && e.message); A = noAudio; }

// ---------- state
let match = null, sim = null;
let mode = 'attract';          // 'attract' (menu backdrop) | 'play' | 'film' | 'watch'
let human = -1, paused = false, acc = 0, lastNow = 0, ended = false, endShownAt = 0;
let muted = false;
let killRate = 0;
const view = { scale: 1, ox: 0, oy: 0, rot: false, w: 1, h: 1, dpr: 1 };
const sel = { map: 'gen', sides: 2, seed: 1 + ((Math.random() * 9000) | 0), level: 'hard' };
let lastSetup = null;
let drag = null, hover = -1;
let ghost = null;               // film: the visible hand of side 0
let lapse = null;               // film: time-lapse in progress {until}
let lapseBell = 0;
const heat = { x: 800, y: 450, w: 0 };
const pulses = [];              // HUD rings {x,y,t0,color}
let introT = 0;
const stats = { t0: 0 };
const history = [];             // one row of scores per game second, for the graph at the end

// ---------- view
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = window.innerWidth, h = window.innerHeight;
  for (const c of [glc, hudc]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  view.dpr = dpr; view.w = w; view.h = h;
  R.resize(glc.width, glc.height);
  fit();
}
function fit() {
  const W = sim ? sim.W : 1600, H = sim ? sim.H : 900;
  const pad = 6, rot = view.h > view.w * 1.08;
  const aw = view.w - pad * 2, ah = view.h - pad * 2 - 6;
  if (!rot) { view.scale = Math.min(aw / W, ah / H); view.ox = (view.w - W * view.scale) / 2; view.oy = (view.h - H * view.scale) / 2 + 3; }
  else { view.scale = Math.min(aw / H, ah / W); view.ox = (view.w - H * view.scale) / 2; view.oy = (view.h - W * view.scale) / 2 + 3; }
  view.rot = rot;
  view.s0 = view.scale; view.ox0 = view.ox; view.oy0 = view.oy;
  cam.zoom = 1;
  R.setView(view.scale * view.dpr, view.ox * view.dpr, view.oy * view.dpr, rot);
}
// film camera: zoom toward a world point, never showing less of the sky than the edges allow
const cam = { zoom: 1, fx: 800, fy: 450 };
function applyCam() {
  if (view.rot || !sim) return;
  const z = cam.zoom, sc = view.s0 * z, W = sim.W, H = sim.H;
  const mx = view.ox0 / view.s0, my = view.oy0 / view.s0;
  let ox = view.w / 2 - cam.fx * sc, oy = view.h / 2 - cam.fy * sc;
  ox = Math.min(mx * sc, Math.max(view.w - (W + mx) * sc, ox));
  oy = Math.min(my * sc, Math.max(view.h - (H + my) * sc, oy));
  view.scale = sc; view.ox = ox; view.oy = oy;
  R.setView(sc * view.dpr, ox * view.dpr, oy * view.dpr, false, true);
}
function w2s(x, y) { return view.rot ? [(sim.H - y) * view.scale + view.ox, x * view.scale + view.oy] : [x * view.scale + view.ox, y * view.scale + view.oy]; }
function sx01(x, y) { return Math.max(0, Math.min(1, w2s(x, y)[0] / view.w)); }
addEventListener('resize', layout);

// ---------- matches
function buildMap(s) { return s.map === 'gen' ? generateMap(s.mapSeed ?? s.seed, s.sides) : designedMap(s.map); }
function start(newMode, setup) {
  lastSetup = setup; mode = newMode;
  const map = buildMap(setup);
  const kinds = [];
  for (let i = 0; i < map.sides; i++) kinds.push(newMode === 'play' && i === 0 ? 'human' : (setup.kinds ? setup.kinds[i] : setup.level));
  match = newMatch(map, kinds, setup.seed >>> 0);
  sim = match.sim; human = newMode === 'play' ? 0 : -1;
  acc = 0; ended = false; paused = false; drag = null; hover = -1; ghost = null; pulses.length = 0; killRate = 0; history.length = 0;
  introT = VCLOCK ? vnow : performance.now() / 1000; stats.t0 = introT;
  R.reset(); A.reset(); fit();
  $('end').classList.remove('on');
  if (newMode === 'film' && match.players[0]) {
    match.players[0].onIntent = o => { if (lapse) return; ghost = { from: o.from, to: o.to, frac: o.frac, t0: sim.time, px: ghost ? ghost.cx : null, py: ghost ? ghost.cy : null, cx: 0, cy: 0 }; };
  }
  if (newMode === 'play') tutorial(0);
  window.__swarm.match = match;
}

function stepOnce() {
  match.step();
  R.ingest(sim);
  const K = sim.kills;
  let mx = 0.5;
  if (K.n) { let sxm = 0; const m = Math.min(K.n, 16); for (let i = 0; i < m; i++) sxm += sx01(K.x[i], K.y[i]); mx = sxm / m; }
  killRate += (K.n / DT - killRate) * 0.04;
  if (K.n) {
    let hx = 0, hy = 0; const m = Math.min(K.n, 32);
    for (let i = 0; i < m; i++) { hx += K.x[i]; hy += K.y[i]; }
    const k = Math.min(0.05, 0.0015 * K.n);
    heat.x += (hx / m - heat.x) * k; heat.y += (hy / m - heat.y) * k;
  }
  A.tick({ kills: K.n / 3, killX: mx, units: sim.n, tension: Math.min(1, killRate / 320) });   // the rain was voiced for a third as many motes
  for (const e of sim.events) {
    if (lapse) {
      // a time-lapse is heard as a sparse run of bells, nothing else
      if (e.type !== 'capture' && e.type !== 'level') continue;
      const tn = performance.now();
      if (tn - lapseBell < 170) continue;
      lapseBell = tn;
    }
    if (e.type === 'absorb') { A.absorb(sx01(e.x, e.y)); continue; }
    if (e.type === 'launch') {
      // the player's own launches always breathe; the others' only when a real swarm leaves
      const mine = e.owner === human;
      if (mine || e.n >= 90) { const s = sim.stars[e.from]; A.launch(sx01(s.x, s.y), e.n / 4, mine); }
      continue;
    }
    const s = sim.stars[e.star], x = sx01(s.x, s.y);
    if (e.type === 'capture') { A.capture(e.star, x, s.size, e.owner === human); if (mode === 'play' && e.owner === human) tutorial(2); }
    else if (e.type === 'fall') A.fall(e.star, x, s.size, e.prev === human);
    else if (e.type === 'level') A.level(e.star, x, s.size, s.owner === human);
  }
  K.n = 0; sim.events.length = 0;
  if (sim.tick % 30 === 0 && !sim.over && history.length < 3000) { const row = []; for (let o = 0; o < sim.sides; o++) row.push(sim.score(o)); history.push(row); }
}

// ---------- the loop
const VCLOCK = params.has('vclock'); // debug: every frame is exactly 1/60 s, whatever the machine does
let vnow = 0, quality = 1, slow = 0.016, slowN = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = VCLOCK ? (vnow += 1 / 60) : nowMs / 1000;
  let dt = now - lastNow; lastNow = now;
  if (!(dt > 0)) dt = 0;
  // weak device: if frames stay slow, drop trails and bloom (never on a fixed clock, or when ?q= is given)
  if (!VCLOCK && !FILM && quality === 1 && !params.has('q') && dt < 1) {
    slow = slow * 0.97 + dt * 0.03;
    if (++slowN > 150 && slow > 0.045) { quality = 0; R.setQuality(0); }
  }
  if (dt > 0.1) dt = 0.1;
  if (match && !paused) {
    if (lapse) {
      // time-lapse: as many steps as fit in the frame, easing down to real time as the mark approaches
      const left = lapse.until - sim.time;
      if (left <= 0 || sim.over) { lapse = null; filmT0 = now; }
      else {
        const speed = left > 14 ? 400 : 1 + left * 3.2, t0 = performance.now();
        acc += dt * speed;
        const budget = dt > 0.07 ? dt * 600 : 11;
        let nn = 0;
        while (acc >= DT && (VCLOCK ? nn++ < 50 : performance.now() - t0 < budget) && !sim.over) { stepOnce(); acc -= DT; }
        if (acc >= DT) acc = 0;
      }
    } else {
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 6) { stepOnce(); acc -= DT; n++; }
    if (n === 6) acc = 0;
    }
    if (sim.over || (human >= 0 && !sim.alive[human])) onEnd(now);
    if (FILM) filmDirector(now, dt);
  }
  if (sim && !(VCLOCK && window.__skipDraw)) { R.frame(sim, paused ? 0 : acc, now); drawHud(now); }
}

function onEnd(now) {
  if (ended) {
    if (mode === 'attract' && now - endShownAt > 5) start('attract', { ...lastSetup, mapSeed: lastSetup.mapSeed ?? lastSetup.seed, seed: lastSetup.seed + 1 });
    return;
  }
  ended = true; endShownAt = now;
  const won = sim.over ? sim.winner : -2;
  if (mode === 'play') {
    const youWon = won === human;
    if (youWon) A.win(); else A.lose();
    showEnd(youWon ? 'VICTORY' : 'DEFEAT', youWon ? SIDE_HEX[human] : '#8a93a8', !sim.over);
  } else if (mode === 'film' || mode === 'watch') {
    A.win();
    if (won >= 0) showEnd(SIDE_NAME[won].toUpperCase(), SIDE_HEX[won], false, true);
  }
}
function showEnd(title, color, canWatch, bare) {
  $('endTitle').textContent = title; $('endTitle').style.color = color; $('hint').classList.remove('on'); clearTimeout(tutTimer);
  const t = sim.time, mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, '0');
  const h = human >= 0 ? human : sim.winner;
  $('endStats').innerHTML = bare ? 'the last colour left' : `${mm}:${ss} &nbsp;·&nbsp; ${sim.made[h]} motes made &nbsp;·&nbsp; ${sim.killsBy[h]} spent in battle &nbsp;·&nbsp; ${sim.orders[h]} orders`;
  $('endBtns').classList.toggle('hide', !!bare);
  drawGraph(!bare);
  $('end').classList.add('on');
}

function drawGraph(show) {
  // how the balance of power moved over the match
  const cv = $('endGraph'); cv.classList.toggle('hide', !show || history.length < 4);
  if (!show || history.length < 4) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, n = history.length;
  g.clearRect(0, 0, W, H);
  let max = 1; for (const r of history) for (const v of r) if (v > max) max = v;
  g.strokeStyle = 'rgba(190,205,235,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, H - 0.5); g.lineTo(W, H - 0.5); g.stroke();
  for (let o = sim.sides - 1; o >= 0; o--) {
    g.strokeStyle = SIDE_HEX[o]; g.globalAlpha = o === (human >= 0 ? human : sim.winner) ? 1 : 0.6; g.lineWidth = o === human ? 3 : 2; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * W, y = H - 4 - history[i][o] / max * (H - 10); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 1;
}

// ---------- tutorial hints (play mode only)
let tutStage = -1, tutTimer = 0;
const TUT = ['You are amber. Drag from your star to another star.', 'Let go on the centre to send all — on the rings, half or a quarter.', 'Tap one of your own stars to feed it. It heals, then grows.'];
function tutorial(stage) {
  if (FILM) return;
  let seen = 0; try { seen = +(localStorage.getItem('murmur.tut') || 0); } catch (e) { }
  if (stage === 0) tutStage = seen >= 3 ? 99 : -1;
  if (tutStage >= stage || tutStage === 99) return;
  tutStage = stage;
  const el = $('hint'); el.textContent = TUT[stage]; el.classList.add('on');
  clearTimeout(tutTimer);
  tutTimer = setTimeout(() => el.classList.remove('on'), stage === 0 ? 14000 : 8000);
  if (stage === 2) { try { localStorage.setItem('murmur.tut', String(seen + 1)); } catch (e) { } }
}

// ---------- input: one drag
function dial(st) { const core = Math.max(st.r * view.scale + 9, 23), rw = Math.max(17, Math.min(24, 26 * view.scale + 6)); return [core, core + rw, core + rw * 2]; }
function pick(px, py, ownOnly) {
  // nearest star whose dial contains the point
  let best = -1, bd = 1e9, bz = 0;
  for (const st of sim.stars) {
    if (ownOnly && st.owner !== human) continue;
    const [x, y] = w2s(st.x, st.y), d = Math.hypot(px - x, py - y), z = dial(st);
    if (d < z[2] && d - z[0] < bd) { bd = d - z[0]; best = st.i; bz = d < z[0] ? 0 : d < z[1] ? 1 : 2; }
  }
  return [best, bz];
}
function pos(e) { const r = glc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
glc.addEventListener('pointerdown', e => {
  A.resume();
  if (mode !== 'play' || paused || ended || e.button > 0) return;
  if (drag) return;
  const [px, py] = pos(e), [s, z0] = pick(px, py, true);
  if (s < 0 || z0 > 0) return;
  drag = { id: e.pointerId, sources: [s], origin: s, x: px, y: py, target: s, zone: 0, moved: false, x0: px, y0: py };
  try { glc.setPointerCapture(e.pointerId); } catch (err) { }
  A.ui('select'); e.preventDefault();
});
glc.addEventListener('pointermove', e => {
  if (mode !== 'play' || !sim) return;
  const [px, py] = pos(e);
  if (!drag) { const [h, hz] = pick(px, py, true); hover = hz === 0 && e.pointerType === 'mouse' ? h : -1; glc.style.cursor = hover >= 0 ? 'grab' : 'default'; return; }
  if (e.pointerId !== drag.id) return;
  drag.x = px; drag.y = py;
  if (Math.hypot(px - drag.x0, py - drag.y0) > 8) drag.moved = true;
  const [s, z] = pick(px, py, false), was = drag.target;
  drag.target = s; drag.zone = z;
  if (s >= 0 && z === 0 && sim.stars[s].owner === human && !drag.sources.includes(s)) { drag.sources.push(s); A.ui('select'); }
  if (s !== was && s >= 0) A.ui('target');
  glc.style.cursor = 'grabbing';
});
function endDrag(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; glc.style.cursor = 'default';
  if (cancel || d.target < 0) { A.ui('cancel'); return; }
  const frac = [1, 0.5, 0.25][d.zone];
  const src = d.sources.filter(s => s !== d.target);
  let sent = 0;
  if (!src.length) { if (d.target === d.origin) sent = sim.order(human, d.target, d.target, frac); }
  else for (const s of src) sent += sim.order(human, s, d.target, frac);
  if (sent > 0) { tutorial(1); const st = sim.stars[d.target], [x, y] = w2s(st.x, st.y); pulses.push({ x, y, t0: performance.now() / 1000, color: SIDE_HEX[human] }); }
  else A.ui('cancel');
}
glc.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hover = -1; endDrag(e, false); });
glc.addEventListener('pointercancel', e => endDrag(e, true));
glc.addEventListener('lostpointercapture', e => endDrag(e, true));
// a clicked button must not keep the keyboard: Space or Enter would press it again mid-match
addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('button'); if (b) b.blur(); });
glc.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  A.resume();
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') toggleMenu();
  else if (e.key === 'm' || e.key === 'M') toggleMute();
});

// ---------- HUD
function rgba(hex, a) { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16 & 255},${v >> 8 & 255},${v & 255},${a})`; }
function drawHud(now) {
  const c = hud, dpr = view.dpr, sc = view.scale;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, view.w, view.h);
  const fs = Math.max(10, Math.min(15, 9 + 4 * sc));
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const font = (px, w) => `${w || 300} ${px}px "Avenir Next","Segoe UI","Helvetica Neue","Inter","Noto Sans","DejaVu Sans",system-ui,sans-serif`;

  // star labels
  c.font = font(fs, 400);
  for (const st of sim.stars) {
    const [x, y] = w2s(st.x, st.y), b = st.i * MAXS;
    let txt, col;
    if (st.owner >= 0) { txt = String(sim.orb[b + st.owner]); col = rgba(SIDE_HEX[st.owner], 0.92); }
    else { txt = String(Math.max(0, st.cost - st.claim)); col = st.claimBy >= 0 ? rgba(SIDE_HEX[st.claimBy], 0.8) : 'rgba(140,152,178,.75)'; }
    const ly = y + (st.r + 10) * sc + fs * 0.95;
    const tw = txt.length * fs * 0.62 + 8;
    c.fillStyle = 'rgba(5,7,13,.62)'; c.beginPath(); if (c.roundRect) c.roundRect(x - tw / 2, ly - fs * 0.72, tw, fs * 1.4, fs * 0.7); else c.rect(x - tw / 2, ly - fs * 0.72, tw, fs * 1.4); c.fill();
    c.fillStyle = col; c.fillText(txt, x, ly + 0.5);
    // attackers present
    let ap = -1, an = 0;
    for (let p = 0; p < sim.sides; p++) if (p !== st.owner && sim.att[b + p] > an) { an = sim.att[b + p]; ap = p; }
    if (ap >= 0 && an >= 3) { c.fillStyle = rgba(SIDE_HEX[ap], 0.85); c.fillText('' + an, x, y - (st.r + 9) * sc - fs * 0.9); }
  }

  // warning arcs on the player's stars that have visitors on the way
  if (human >= 0 && mode === 'play') {
    for (const st of sim.stars) {
      if (st.owner !== human) continue;
      const b = st.i * MAXS; let hn = 0, hp = -1;
      for (let p = 0; p < sim.sides; p++) { if (p === human) continue; const v = sim.inb[b + p] + sim.att[b + p]; if (v > hn) { hn = v; hp = p; } }
      if (hn < 8) continue;
      const [x, y] = w2s(st.x, st.y), rr = dial(st)[0] + 7, a0 = now * 1.4;
      c.strokeStyle = rgba(SIDE_HEX[hp], 0.55 + 0.3 * Math.sin(now * 6)); c.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x, y, rr, a0 + k * 2.094, a0 + k * 2.094 + 0.9); c.stroke(); }
    }
  }

  // balance bar
  let total = 0; for (let o = 0; o < sim.sides; o++) total += sim.score(o);
  if (total > 0) {
    let x = 0; const bw = view.w;
    for (let o = 0; o < sim.sides; o++) { const w = bw * sim.score(o) / total; c.fillStyle = rgba(SIDE_HEX[o], 0.85); c.fillRect(x, 0, Math.max(0, w - 1), 2.5); x += w; }
  }
  if (human >= 0 && mode === 'play') {
    c.textAlign = 'left'; c.font = font(11, 400); c.fillStyle = rgba(SIDE_HEX[human], 0.8);
    c.fillText(`${sim.nstars[human]} stars   ${sim.tot[human]} / ${Math.round(sim.supply[human])} motes`, 14, 20);
    c.textAlign = 'center';
  }

  // intro: show the player where they are
  if (mode === 'play' && now - introT < 5) {
    const a = Math.min(1, (5 - (now - introT)) / 1.5);
    for (const st of sim.stars) if (st.owner === human) {
      const [x, y] = w2s(st.x, st.y), ph = ((now - introT) * 0.7) % 1;
      c.strokeStyle = rgba(SIDE_HEX[human], (1 - ph) * 0.7 * a); c.lineWidth = 1.2;
      c.beginPath(); c.arc(x, y, (st.r + 14) * sc + ph * 50, 0, 6.2832); c.stroke();
    }
  }
  // pulses
  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i], u = (now - p.t0) / 0.5;
    if (u > 1) { pulses.splice(i, 1); continue; }
    c.strokeStyle = rgba(p.color, (1 - u) * 0.6); c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, 16 + u * 26, 0, 6.2832); c.stroke();
  }

  // hover
  if (!drag && hover >= 0 && mode === 'play' && sim.stars[hover].owner === human) {
    const st = sim.stars[hover], [x, y] = w2s(st.x, st.y);
    c.strokeStyle = rgba(SIDE_HEX[human], 0.45); c.lineWidth = 1; c.setLineDash([2, 5]);
    c.beginPath(); c.arc(x, y, dial(st)[0], 0, 6.2832); c.stroke(); c.setLineDash([]);
  }
  if (drag) drawDrag(c, now, human, drag.sources, drag.target, drag.zone, drag.x, drag.y, drag.origin, true);
  if (ghost) drawGhost(c, now);
}

function drawDrag(c, now, side, sources, target, zone, px, py, origin, live) {
  const col = SIDE_HEX[side];
  let tx = px, ty = py, count = 0;
  const frac = [1, 0.5, 0.25][zone];
  const tgt = target >= 0 ? sim.stars[target] : null;
  if (tgt) { [tx, ty] = w2s(tgt.x, tgt.y); }
  const feed = tgt && sources.length === 1 && sources[0] === target;
  for (const s of sources) {
    const st = sim.stars[s], [x, y] = w2s(st.x, st.y), have = sim.orb[s * MAXS + side];
    c.strokeStyle = rgba(col, 0.75); c.lineWidth = 1.2;
    c.beginPath(); c.arc(x, y, dial(st)[0], 0, 6.2832); c.stroke();
    if (s === target) { if (feed) count += Math.min(Math.max(1, Math.round(have * frac)), Math.ceil(st.maxHp - st.hp) + (st.level < 3 ? st.upCost - st.up : 0)); continue; }
    if (tgt) count += Math.max(have > 0 ? 1 : 0, Math.round(have * frac));
    const ex = tgt ? tx : px, ey = tgt ? ty : py;
    const dx = ex - x, dy = ey - y, L = Math.hypot(dx, dy) || 1, r0 = dial(st)[0];
    if (L < r0 + 4) continue;
    const r1 = tgt ? dial(tgt)[zone] - (zone ? 12 : dial(tgt)[0] * 0.55) : 0;
    c.strokeStyle = rgba(col, tgt ? 0.7 : 0.38); c.lineWidth = 1.3;
    c.setLineDash([3, 7]); c.lineDashOffset = -now * 40;
    c.beginPath(); c.moveTo(x + dx / L * r0, y + dy / L * r0); c.lineTo(ex - dx / L * r1, ey - dy / L * r1); c.stroke();
    c.setLineDash([]);
  }
  if (tgt) {
    const z = dial(tgt);
    if (feed) {
      const ph = (now * 1.6) % 1;
      c.strokeStyle = rgba(col, 0.8 * ph); c.lineWidth = 1.2; c.beginPath(); c.arc(tx, ty, z[0] + (1 - ph) * 16, 0, 6.2832); c.stroke();
    } else {
      for (let k = 0; k < 3; k++) {
        const on = k === zone;
        if (on) { c.beginPath(); c.arc(tx, ty, z[k], 0, 6.2832); if (k > 0) c.arc(tx, ty, z[k - 1], 0, 6.2832, true); c.fillStyle = rgba(col, 0.13); c.fill('evenodd'); }
        c.strokeStyle = rgba(col, on ? 0.9 : 0.25); c.lineWidth = on ? 1.4 : 1; c.beginPath(); c.arc(tx, ty, z[k], 0, 6.2832); c.stroke();
      }
    }
    let label = feed ? `feed ${count}` : `${['all', 'half', 'quarter'][zone]}  ${count}`;
    if (!feed && tgt.owner !== side) {
      // what it would take right now: defenders, then hit points, then the claim
      const need = tgt.owner < 0 ? tgt.cost - (tgt.claimBy === side ? tgt.claim : -tgt.claim) : sim.orb[tgt.i * MAXS + tgt.owner] + Math.ceil(tgt.hp) + Math.ceil(tgt.cost / 2);
      label += `  ·  takes ${need}`;
    }
    if (!feed && sources.length) {
      const s0 = sim.stars[sources[0] === target && sources.length > 1 ? sources[1] : sources[0]];
      label += `  ·  ${Math.max(1, Math.round(Math.hypot(tgt.x - s0.x, tgt.y - s0.y) / 72))}s`;
    }
    const fy = ty - z[2] - 12 < 14 ? ty + z[2] + 14 : ty - z[2] - 12;
    c.font = `400 13px "Avenir Next","Segoe UI","Helvetica Neue","Inter","Noto Sans","DejaVu Sans",system-ui,sans-serif`;
    c.fillStyle = 'rgba(5,7,13,.7)'; c.fillText(label, tx + 1, fy + 1);
    c.fillStyle = rgba(col, 0.98); c.fillText(label, tx, fy);
  }
}

function drawGhost(c, now) {
  // the hand of side 0 in the film: glide to the source, drag to the target, let go
  const g = ghost, u = (sim.time + acc - g.t0) / HAND;
  const a = sim.stars[g.from], b = sim.stars[g.to];
  const [ax, ay] = w2s(a.x, a.y); let [bx, by] = w2s(b.x, b.y);
  const zone = g.frac >= 1 ? 0 : g.frac >= 0.5 ? 1 : 2;
  if (g.from === g.to) { bx = ax; by = ay; }
  else if (zone) { const z = dial(b), L = Math.hypot(bx - ax, by - ay) || 1, r = (z[zone - 1] + z[zone]) / 2; bx -= (bx - ax) / L * r; by -= (by - ay) / L * r; }
  if (g.px == null) { g.px = ax; g.py = ay; }
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  let x, y;
  if (u < 0.4) { const e = ease(u / 0.4); x = g.px + (ax - g.px) * e; y = g.py + (ay - g.py) * e; }
  else { const e = ease((u - 0.4) / 0.6); x = ax + (bx - ax) * e; y = ay + (by - ay) * e; }
  g.cx = x; g.cy = y;
  const fade = u > 1 ? Math.max(0, 1 - (u - 1) / 1.6) : 1;
  if (u >= 0.4 && u < 1.0 && sim.stars[g.from].owner === 0) {
    const near = Math.hypot(x - bx, y - by) < 60 || g.from === g.to;
    drawDrag(c, now, 0, [g.from], near ? g.to : -1, zone, x, y, g.from, false);
  }
  c.strokeStyle = rgba(SIDE_HEX[0], 0.85 * fade); c.lineWidth = 1.3;
  c.beginPath(); c.arc(x, y, u >= 0.4 && u < 1 ? 7 : 10, 0, 6.2832); c.stroke();
  c.fillStyle = rgba(SIDE_HEX[0], 0.5 * fade); c.beginPath(); c.arc(x, y, 2, 0, 6.2832); c.fill();
}

// ---------- menu
function chip(parent, text, small, on, fn) {
  const b = document.createElement('button'); b.className = 'chip' + (on ? ' sel' : '');
  b.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; b.appendChild(s); }
  b.onclick = () => { A.resume(); A.ui('click'); fn(); }; parent.appendChild(b); return b;
}
function buildMenu() {
  const maps = $('maps'); maps.textContent = '';
  chip(maps, 'Generated', '2–6', sel.map === 'gen', () => { sel.map = 'gen'; changed(); });
  for (const d of DESIGNED) chip(maps, d.name, String(d.sides), sel.map === d.id, () => { sel.map = d.id; changed(); });
  $('genRow').classList.toggle('hide', sel.map !== 'gen');
  const sc = $('sideChips'); sc.textContent = '';
  for (let n = 2; n <= 6; n++) chip(sc, String(n), '', sel.sides === n, () => { sel.sides = n; changed(); });
  $('seed').value = sel.seed;
  const d = DESIGNED.find(m => m.id === sel.map);
  $('idea').textContent = d ? d.idea : `A fair sky grown from seed ${sel.seed}: every side sees the same stars from its own corner.`;
  const lv = $('levels'); lv.textContent = '';
  for (const l of ['easy', 'medium', 'hard']) chip(lv, l, '', sel.level === l, () => { sel.level = l; buildMenu(); });
}
function changed() { buildMenu(); if (mode === 'attract') start('attract', { ...sel, level: 'hard' }); }
$('seed').addEventListener('change', () => { const v = parseInt($('seed').value, 10); sel.seed = Number.isFinite(v) ? Math.abs(v) % 10000000 : 1; changed(); });
$('reroll').onclick = () => { sel.seed = 1 + ((Math.random() * 99999) | 0); changed(); };
$('play').onclick = () => { A.resume(); A.startAmbient(); A.ui('click'); $('menu').classList.remove('on'); $('resume').classList.add('hide'); start('play', { ...sel }); };
$('resume').onclick = () => { $('menu').classList.remove('on'); paused = false; };
$('again').onclick = () => { start('play', { ...lastSetup, seed: lastSetup.map === 'gen' ? lastSetup.seed : lastSetup.seed + 1 }); };
$('toMenu').onclick = () => openMenu();
function openMenu() {
  $('end').classList.remove('on'); $('resume').classList.add('hide'); $('hint').classList.remove('on');
  buildMenu(); $('menu').classList.add('on');
  start('attract', { ...sel, level: 'hard' });
}
function toggleMenu() {
  if (FILM) return;
  const m = $('menu');
  if (m.classList.contains('on')) { if (mode === 'play' && !ended) { m.classList.remove('on'); paused = false; } return; }
  if (mode === 'play' && !ended) { paused = true; drag = null; buildMenu(); $('resume').classList.remove('hide'); m.classList.add('on'); }
  else openMenu();
}
$('btnMenu').onclick = toggleMenu;
function toggleMute() { muted = !muted; A.setMuted(muted); $('btnSound').style.opacity = muted ? 0.35 : 1; }
$('btnSound').onclick = () => { A.resume(); toggleMute(); };

// ---------- sound has to try to start by itself
A.setVolume(1);
A.startAmbient();
A.resume();
const wake = setInterval(() => { if (A.running && A.running()) clearInterval(wake); else A.resume(); }, 400);
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => A.resume(), { passive: true });

// ---------- the film: the game playing itself, picked up mid-match
// One whole match between four hard players, chosen with tools/film2.mjs, shown in two real-time acts joined by time-lapses:
// the opening (game time 0..skip) passes as a time-lapse, the four-sided war is watched in real time until `war` seconds
// into the film, a second time-lapse runs to game time `finale`, and the last seconds are watched to the end.
const FILM_SETUP = { map: 'crossroads', seed: 134, level: 'hard', skip: 123, war: 31, finale: 259 };
const film = { t00: 0, war: 0, finale: 0, act2: false, cam: true };
const clock = () => (VCLOCK ? vnow : performance.now() / 1000);
let filmT0 = 0;
function startFilm() {
  const f = { ...FILM_SETUP };
  if (params.get('map') || params.get('seed') || params.get('sides')) { f.war = 0; f.finale = 0; f.skip = 0; }
  if (params.get('map')) f.map = params.get('map');
  if (params.get('seed')) f.seed = +params.get('seed');
  if (params.get('sides')) f.sides = +params.get('sides');
  if (params.get('skip')) f.skip = +params.get('skip');
  if (params.get('war')) f.war = +params.get('war');
  if (params.get('finale')) f.finale = +params.get('finale');
  if (f.kinds) f.kinds = String(f.kinds).split(',');
  start('film', f);
  lapse = f.skip > 0 ? { until: f.skip } : null;
  heat.x = sim.W / 2; heat.y = sim.H / 2; cam.fx = heat.x; cam.fy = heat.y; cam.zoom = 1;
  filmT0 = film.t00 = clock();
  film.war = f.war || 0; film.finale = f.finale || 0; film.act2 = false; film.cam = f.cam !== false;
}
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function filmDirector(now, dt) {
  // after the last colour is left, hold, then begin another sky
  if (ended && now - endShownAt > 20) { FILM_SETUP.seed += 1; FILM_SETUP.skip = 0; FILM_SETUP.war = 0; FILM_SETUP.finale = 0; FILM_SETUP.cam = false; startFilm(); return; }
  if (!film.cam) return;
  if (lapse) { cam.zoom = 1 + (cam.zoom - 1) * Math.exp(-dt / 0.3); if (cam.zoom < 1.003) cam.zoom = 1; applyCam(); return; }
  // the war has been watched long enough: let time run on to the last act
  if (film.finale && !film.act2 && !ended && now - film.t00 >= film.war && sim.time < film.finale - 8) { film.act2 = true; ghost = null; lapse = { until: film.finale }; return; }
  // camera: wide most of the time, with a slow visit to wherever the fighting is
  const t = now - filmT0;
  let z = 1;
  const visit = (a, b, zz, r = 4.5) => { if (t > a && t < b) z = 1 + (zz - 1) * smooth((t - a) / r) * smooth((b - t) / r); };
  if (!film.finale) { visit(4, 20, 1.75); visit(27, 42, 1.95); }
  else if (!film.act2) visit(5, 21, 1.85);
  else visit(0.5, 12.5, 1.7, 3.5);
  if (ended) z = 1 + (cam.zoom - 1) * Math.exp(-dt / 0.45);
  cam.zoom = z;
  const k = 1 - Math.exp(-dt / (z > 1.02 ? 1.4 : 0.35));
  cam.fx += (heat.x - cam.fx) * k; cam.fy += (heat.y - cam.fy) * k;
  applyCam();
}

// ---------- public hook
window.__swarm = Object.assign(window.__swarm || {}, {
  play: (seed, sides, opts) => play(seed, sides, opts),
  maps: DESIGNED.map(d => ({ id: d.id, name: d.name, sides: d.sides, idea: d.idea })),
  version: '1.0',
  match: null,
});
Object.defineProperty(window.__swarm, 'state', { configurable: true, get() { return { mode, time: sim ? sim.time : 0, units: sim ? sim.n : 0, over: sim ? sim.over : false, audio: A.running ? A.running() : false, quality }; } });

layout();
if (FILM) { document.body.classList.add('film'); $('cornerR').classList.add('hide'); startFilm(); }
else openMenu();
requestAnimationFrame(frame);
