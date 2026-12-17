// Stars — presentation, input, menu and film mode.
import { Renderer, PALETTE } from './render.js';
import { SwarmAudio } from './audio.js';
import { createMatch, stepMatch } from './match.js';
import { DT, LV, GS, UNIT_SPEED } from './sim.js';
import { genMap, handMap, listMaps } from './maps.js';
import { NOTCHES } from './ai.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FILM = params.has('film') && params.get('film') !== '0';
const SIDE_NAMES = ['Cyan', 'Coral', 'Lime', 'Magenta', 'Amber', 'Violet'];
const FRAC_LABELS = ['¼', '½', '¾', 'All'];
const css = (i, a = 1) => {
  const c = PALETTE[i < 0 || i > 6 ? 6 : i];
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem('stars.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('stars.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

// Film: curated, deterministic matches that play themselves (see README). Filled in by tools/filmscan.mjs.
const FILM_PLAN = [
  // real-seconds -> speed multiplier; `skip` seconds of the opening are simulated before the first frame.
  // Chosen with tools/filmscan.mjs: four colours, seven lead changes, a swarm growing from ~1400 to ~4000 units, decided at 3:45.
  { seed: 38, sides: ['hard', 'hard', 'hard', 'hard'], skip: 80, curve: [[0, 2.6], [25, 2.5], [45, 2.3], [55, 2.2]], hold: 2.5 },
  { seed: 40, sides: ['hard', 'hard', 'hard', 'hard'], skip: 70, curve: [[0, 2.6], [30, 2.4]], hold: 2.5 },
  { seed: 12, sides: ['hard', 'hard', 'hard', 'hard'], skip: 50, curve: [[0, 2.5], [30, 2.3]], hold: 2.5 },
];

let gl, ov, ctx, renderer, audio, G = null;
let W = 0, H = 0, DPR = 1;
let lastTs = 0, simTime = 0, fpsEma = 0.016, lastQ = 0, qLevel = 2, slowChecks = 0;
const menuCfg = Object.assign({ map: 'gen', seed: 1, sides: 2, diff: 'medium' }, store.get('menu', {}));
const P = { down: false, id: -1, drag: false, sx: 0, sy: 0, x: 0, y: 0, wx: 0, wy: 0, sources: [], over: -1, touch: false, hover: -1 };

// ------------------------------------------------------------------------------------------------
function fatal(msg) {
  const f = $('fatal'); f.style.display = 'flex'; f.innerHTML = `<div><h2 style="font-weight:200;letter-spacing:.3em">STARS</h2><p>${msg}</p></div>`;
}

function init() {
  gl = $('gl'); ov = $('ui');
  ctx = ov.getContext('2d');
  try {
    qLevel = params.has('q') ? +params.get('q') : 2;
    renderer = new Renderer(gl, { film: FILM, quality: qLevel });
  } catch (e) {
    fatal('This game needs WebGL2 (Chrome, Edge, Firefox or Safari 15+).<br><small>' + String(e.message || e) + '</small>');
    return;
  }
  audio = new SwarmAudio({ film: FILM });
  if (FILM) document.body.classList.add('film');
  resize();
  window.addEventListener('resize', resize);
  bindInput();
  if (FILM) startFilm();
  else if (params.has('auto')) quickStart();
  else openMenu();
  requestAnimationFrame(frame);
}

function resize() {
  W = window.innerWidth; H = window.innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
  ov.width = Math.round(W * DPR); ov.height = Math.round(H * DPR);
  renderer.resize(W, H, DPR);
  fitCamera();
}

function fitCamera() {
  if (!G) { renderer.fit(1600, 900, { top: 20, bottom: 20, left: 20, right: 20 }); return; }
  const small = W < 700;
  const short = H < 520;
  const m = FILM ? { top: 60, bottom: 24, left: 24, right: 24 } : { top: small ? 100 : short ? 46 : 56, bottom: small ? 96 : short ? 66 : 88, left: 14, right: 14 };
  renderer.fit(G.sim.w, G.sim.h, m);
}

// ------------------------------------------------------------------------------------------------
// Match lifecycle
// On a portrait screen (a phone held upright) the 16:9 board is turned a quarter so it fills the tall screen.
// Rotation keeps every distance, so the match plays out exactly the same.
function rotateMap(map) {
  const w0 = map.w, h0 = map.h;
  for (const st of map.stars) { const x = st.x, y = st.y; st.x = y; st.y = w0 - x; }
  map.w = h0; map.h = w0; map.rotated = true;
  return map;
}

function startGame(cfg) {
  const map = cfg.mapId ? handMap(cfg.mapId) : genMap(cfg.seed, cfg.sides.length);
  if (!FILM && W < H * 0.85) rotateMap(map);
  const nSides = map.sides;
  const sides = [];
  for (let i = 0; i < nSides; i++) sides.push(cfg.sides[i] || 'medium');
  const m = createMatch(cfg.seed, sides, { map });
  G = {
    cfg, m, sim: m.sim, map, nSides, human: cfg.human ?? -1, speed: cfg.speed || 1, paused: false, acc: 0,
    sel: new Set(), frac: 0.5, trails: [], pulses: [], ended: false, endAt: 0, banner: false, mode: cfg.mode || 'play',
    killRate: 0, tension: 0, toasts: [], hintUntil: 0, started: performance.now(), orderCount: 0, defeated: false,
  };
  G.fi = 1;
  // a human gets a few seconds to read the board before the computer colours begin (headless matches and the film don't)
  if (G.human >= 0) for (const ai of m.ais) if (ai && ai.nextThink !== undefined) ai.nextThink += 3;
  renderer.setCamera(1, G.sim.w / 2, G.sim.h / 2);
  fitCamera();
  $('banner').classList.remove('on');
  buildTools(); buildDock();
  const play = G.mode === 'play';
  $('dock').classList.toggle('on', play);
  $('tools').classList.toggle('on', !FILM && G.mode !== 'menu');
  if (play && G.human >= 0) showHint('You are cyan  ·  drag from one of your stars to another to send units  ·  1–4 or the wheel set how many', 11000);
  audio.setScene(FILM ? 'film' : G.mode === 'menu' ? 'menu' : 'game');
  audio.event('start');
}

function quickStart() {
  const n = Math.max(2, Math.min(6, +params.get('sides') || 2));
  const d = params.get('diff') || 'hard';
  startGame({ seed: +params.get('seed') || 1, sides: ['human', ...Array(n - 1).fill(d)], human: 0, mapId: params.get('map') || null, mode: 'play', speed: +params.get('speed') || 1 });
  $('menu').classList.remove('on');
  if (params.has('skip')) window.__swarm.advance(+params.get('skip'));
}

function startFilm() {
  G = null;
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#04060d;z-index:8;opacity:1;transition:opacity 1.6s ease-out;pointer-events:none';
  document.body.appendChild(fade);
  setTimeout(() => { fade.style.opacity = 0; }, 250);
  setTimeout(() => fade.remove(), 2200);
  const idx = (+params.get('plan') || 0);
  runFilmPlan(idx);
  audio.start();
}
function runFilmPlan(i) {
  const p = FILM_PLAN[i % FILM_PLAN.length];
  const seed = params.has('seed') ? +params.get('seed') : p.seed;
  startGame({ seed, sides: params.has('seed') && params.has('sides') ? Array(+params.get('sides')).fill('hard') : p.sides, mapId: p.mapId, human: -1, speed: p.speed, mode: 'film' });
  G.filmIndex = i; G.hold = p.hold || 2; G.curve = p.curve || null;
  G.fastForward = params.has('skip') ? +params.get('skip') : (p.skip || 0);
  // optionally skip the quiet first seconds invisibly
  let skip = G.fastForward * 30;
  while (skip-- > 0 && !G.sim.ended) stepMatch(G.m);
  G.sim.drainEvents(); G.sim.kn = 0;
}

function startDemo() {
  const seed = 1 + Math.floor(Math.random() * 9999);
  startGame({ seed, sides: ['medium', 'medium', 'hard', 'medium'], human: -1, speed: 1.3, mode: 'menu' });
  window.__swarm.advance(40 + Math.random() * 30);   // so the backdrop is already alive
  $('dock').classList.remove('on'); $('tools').classList.remove('on');
}

// ------------------------------------------------------------------------------------------------
// Menu
function openMenu() {
  if (!G || G.mode !== 'menu') startDemo();
  renderMenu();
}
function renderMenu() {
  const maps = listMaps();
  const menu = $('menu');
  const c = menuCfg;
  const sel = c.map === 'gen' ? null : maps.find((m) => m.id === c.map);
  const sidesList = sel ? sel.sides : [2, 3, 4, 5, 6];
  if (sel && !sel.sides.includes(c.sides)) c.sides = sel.sides[0];
  menu.innerHTML = `
  <div class="card">
    <h1>STARS</h1>
    <div class="tag">and the swarms that take them</div>
    <div class="row"><label>Map</label><div class="chips" id="m-maps">
      <span class="chip ${c.map === 'gen' ? 'on' : ''}" data-map="gen">Generated</span>
      ${maps.map((m) => `<span class="chip ${c.map === m.id ? 'on' : ''}" data-map="${m.id}">${m.name}<small>${m.sides.join('/')}</small></span>`).join('')}
    </div></div>
    ${c.map === 'gen' ? `<div class="row"><label>Seed</label><input class="seed" id="m-seed" value="${c.seed}" inputmode="numeric"><span class="chip" id="m-dice">⟳ random</span>
      <label style="width:auto;margin-left:14px">Sides</label><div class="chips" style="flex:0 0 auto">${[2, 3, 4, 5, 6].map((n) => `<span class="chip ${c.sides === n ? 'on' : ''}" data-sides="${n}">${n}</span>`).join('')}</div></div>` : ''}
    <div class="idea">${sel ? sel.idea : 'A fair map grown from the seed: every colour starts with the very same surroundings.'}</div>
    <div class="row"><label>Opponents</label><div class="chips">
      ${['easy', 'medium', 'hard'].map((d) => `<span class="chip ${c.diff === d ? 'on' : ''}" data-diff="${d}">${d[0].toUpperCase() + d.slice(1)}</span>`).join('')}
    </div></div>
    <div class="go"><button class="btn" id="m-play">Play</button><button class="btn ghost" id="m-watch">Watch</button></div>
    <div class="help"><b>Drag</b> from a star of yours to another to send units · <b>1–4</b> / wheel = how many · <b>click</b> a star then another · <b>space</b> pauses<br>
    Enemy units cancel yours one for one. Fill an empty star, take an enemy's, or feed a full star of your own to strengthen it.<br>The last colour left wins.</div>
  </div>`;
  menu.classList.add('on');
  $('tools').classList.remove('on'); $('dock').classList.remove('on'); $('banner').classList.remove('on');
  menu.onclick = (e) => {
    const t = e.target.closest('[data-map],[data-sides],[data-diff]');
    if (t) {
      if (t.dataset.map) { c.map = t.dataset.map; const mm = maps.find((m) => m.id === c.map); if (mm) c.sides = mm.sides[0]; }
      if (t.dataset.sides) c.sides = +t.dataset.sides;
      if (t.dataset.diff) c.diff = t.dataset.diff;
      store.set('menu', c);
      const s = $('m-seed'); if (s) c.seed = parseInt(s.value) || c.seed;
      audio.start(); audio.event('ui', { kind: 'select' });
      openMenuKeep();
      return;
    }
    if (e.target.id === 'm-dice') { c.seed = 1 + Math.floor(Math.random() * 99999); store.set('menu', c); openMenuKeep(); return; }
    if (e.target.id === 'm-play') { const s = $('m-seed'); if (s) c.seed = parseInt(s.value) || 1; store.set('menu', c); launch(); }
    if (e.target.id === 'm-watch') { const s = $('m-seed'); if (s) c.seed = parseInt(s.value) || 1; launch(true); }
  };
}
function openMenuKeep() { renderMenu(); }

function launch(watch = false) {
  audio.start();
  const c = menuCfg;
  const si = $('m-seed'); if (si) c.seed = parseInt(si.value) || c.seed || 1;
  store.set('menu', c);
  const mm = c.map === 'gen' ? null : listMaps().find((m) => m.id === c.map);
  const n = mm ? mm.sides[0] : c.sides;
  const seed = c.seed || 1;
  const sides = [];
  for (let i = 0; i < n; i++) sides.push(watch ? (c.diff) : i === 0 ? 'human' : c.diff);
  $('menu').classList.remove('on');
  startGame({ seed, sides, human: watch ? -1 : 0, mapId: mm ? mm.id : null, mode: 'play', speed: 1 });
  if (watch) $('dock').classList.remove('on');
}

// ------------------------------------------------------------------------------------------------
// HUD pieces (DOM)
function buildTools() {
  const t = $('tools');
  t.innerHTML = `<button id="b-speed" title="Speed (S)">1×</button><button id="b-pause" title="Pause (Space)">❚❚</button><button id="b-mute" title="Mute (M)">♪</button><button id="b-menu" title="Menu (Esc)">☰</button>`;
  t.onclick = (e) => {
    const id = e.target.id;
    if (id === 'b-speed') cycleSpeed();
    if (id === 'b-pause') togglePause();
    if (id === 'b-mute') toggleMute();
    if (id === 'b-menu') pauseMenu();
  };
  $('b-mute').style.opacity = muted ? 0.4 : 1;
}
function buildDock() {
  const d = $('dock');
  d.innerHTML = `<span class="lbl">send</span>` + FRAC_LABELS.map((l, i) => `<button data-f="${i}" class="${NOTCHES[i] === G.frac ? 'on' : ''}">${l}</button>`).join('');
  d.onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) setFrac(+b.dataset.f); };
}
function setFrac(i) {
  i = Math.max(0, Math.min(3, i));
  G.frac = NOTCHES[i];
  for (const b of $('dock').querySelectorAll('[data-f]')) b.classList.toggle('on', +b.dataset.f === i);
  audio.event('ui', { kind: 'fraction', step: i });
}
function cycleSpeed() {
  const sp = [1, 2, 4];
  G.speed = sp[(sp.indexOf(G.speed) + 1) % sp.length] || 1;
  $('b-speed').textContent = G.speed + '×';
}
function togglePause() { G.paused = !G.paused; $('b-pause').textContent = G.paused ? '▶' : '❚❚'; }
let muted = false;
function toggleMute() { muted = !muted; audio.setMuted(muted); $('b-mute').style.opacity = muted ? 0.4 : 1; }
let hintTimer = 0;
function later(ms, fn) { const g = G; setTimeout(() => { if (G === g && G) fn(); }, ms); }
function showHint(text, ms) {
  const h = $('hint'); h.textContent = text; h.style.opacity = 1;
  clearTimeout(hintTimer); hintTimer = setTimeout(() => { h.style.opacity = 0; }, ms);
}

function showBanner(kind) {
  const b = $('banner');
  let title, sub = '', col = '#eaf1ff';
  const sim = G.sim;
  if (kind === 'victory') { title = 'VICTORY'; col = css(G.human); sub = `The last colour left is yours · ${fmtTime(sim.time)}`; }
  else if (kind === 'defeat') { title = 'DEFEAT'; col = '#ff9c8a'; sub = `${SIDE_NAMES[sim.winner] || 'Someone'} takes the sky`; }
  else if (kind === 'lost') { title = 'OVERRUN'; col = '#ff9c8a'; sub = 'Your last star has fallen'; }
  else { title = `${SIDE_NAMES[sim.winner] || 'Nobody'} wins`.toUpperCase(); col = css(sim.winner); sub = fmtTime(sim.time); }
  G.bannerKind = kind;
  b.innerHTML = `<h2 style="color:${col};text-shadow:0 0 40px ${col}">${title}</h2><p>${sub}</p>
    <div class="go">${kind === 'lost' ? '<button class="btn" id="bn-watch">Keep watching</button>' : '<button class="btn" id="bn-again">Play again</button>'}<button class="btn ghost" id="bn-menu">Menu</button></div>`;
  b.classList.add('on');
  b.onclick = (e) => {
    if (e.target.id === 'bn-menu') { b.classList.remove('on'); openMenu(); }
    if (e.target.id === 'bn-again') { b.classList.remove('on'); replay(); }
    if (e.target.id === 'bn-watch') { b.classList.remove('on'); G.human = -1; $('dock').classList.remove('on'); G.speed = 2; $('b-speed').textContent = '2×'; }
  };
}
function replay() {
  const c = G.cfg;
  const gen = !c.mapId;
  const seed = gen ? 1 + Math.floor(Math.random() * 99999) : c.seed;
  startGame({ seed, sides: c.sides, human: c.human, mapId: c.mapId, mode: 'play', speed: 1 });
  if (c.human < 0) $('dock').classList.remove('on');
}
function pauseMenu() {
  if (!G || G.mode !== 'play' || G.sim.ended) { openMenu(); return; }
  G.paused = true; const pb = $('b-pause'); if (pb) pb.textContent = '▶';
  const b = $('banner');
  G.bannerKind = 'pause';
  b.innerHTML = `<h2 style="color:#d7e3ff">PAUSED</h2><p>${fmtTime(G.sim.time)}</p><div class="go"><button class="btn" id="bn-resume">Resume</button><button class="btn ghost" id="bn-menu">Leave match</button></div>`;
  b.classList.add('on');
  b.onclick = (e) => {
    if (e.target.id === 'bn-resume') { b.classList.remove('on'); G.paused = false; const pb2 = $('b-pause'); if (pb2) pb2.textContent = '❚❚'; }
    if (e.target.id === 'bn-menu') { b.classList.remove('on'); openMenu(); }
  };
}
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------------------------------------
// Input
function starAt(wx, wy, pad) {
  const sim = G.sim;
  let best = -1, bd = 1e9;
  const scale = renderer.view.scale || 1;
  for (let s = 0; s < sim.ns; s++) {
    const d = Math.hypot(wx - sim.sx[s], wy - sim.sy[s]) - sim.sr[s] - 4;
    if (d < pad / scale && d < bd) { bd = d; best = s; }
  }
  return best;
}
const isMine = (s) => G && G.human >= 0 && G.sim.sOwner[s] === G.human;

function bindInput() {
  ov.addEventListener('pointerdown', (e) => {
    audio.start();
    if (!G || G.mode !== 'play' || G.human < 0 || G.sim.ended || G.paused) return;
    P.touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    P.down = true; P.id = e.pointerId; P.sx = e.clientX; P.sy = e.clientY; P.drag = false; P.moved = false;
    ov.setPointerCapture(e.pointerId);
    updatePointer(e);
    const s = starAt(P.wx, P.wy, P.touch ? 38 : 20);
    P.startStar = s;
    if (s >= 0 && isMine(s)) {
      P.sources = G.sel.has(s) ? [...G.sel] : [s];
      P.drag = true; P.over = s;
      audio.event('ui', { kind: 'select' });
    } else P.sources = [];
  });
  ov.addEventListener('pointermove', (e) => {
    if (!G) return;
    updatePointer(e);
    if (!P.down) { P.hover = G.mode === 'play' && G.human >= 0 ? starAt(P.wx, P.wy, P.touch ? 30 : 16) : -1; return; }
    if (Math.hypot(e.clientX - P.sx, e.clientY - P.sy) > 7) P.moved = true;
    if (P.drag) {
      const s = starAt(P.wx, P.wy, P.touch ? 38 : 20);
      P.over = s;
      if (s >= 0 && isMine(s) && !P.sources.includes(s)) { P.sources.push(s); audio.event('ui', { kind: 'select' }); }
    }
  });
  const up = (e) => {
    if (!P.down) return;
    P.down = false;
    if (!G || G.mode !== 'play' || G.human < 0) { P.drag = false; return; }
    updatePointer(e);
    const s = starAt(P.wx, P.wy, P.touch ? 38 : 20);
    if (P.drag && P.moved) {
      // drag: sources -> star under the finger
      if (s >= 0) {
        const srcs = P.sources.filter((x) => x !== s);
        if (srcs.length) sendOrder(srcs, s);
        else audio.event('ui', { kind: 'error' });
      }
    } else {
      // tap / click
      if (s >= 0 && isMine(s)) {
        if (G.sel.size && !G.sel.has(s) && !e.shiftKey) {
          // a selection exists and we tapped another own star: reinforce / feed
          sendOrder([...G.sel], s); G.sel.clear();
        } else if (G.sel.has(s)) G.sel.delete(s); else G.sel.add(s);
        if (G.sel.size) audio.event('ui', { kind: 'select' });
      } else if (s >= 0 && G.sel.size) { sendOrder([...G.sel], s); G.sel.clear(); }
      else if (s < 0) G.sel.clear();
    }
    P.drag = false; P.sources = []; P.over = -1;
  };
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', () => { P.down = false; P.drag = false; P.sources = []; });
  ov.addEventListener('wheel', (e) => {
    if (!G || G.mode !== 'play') return;
    e.preventDefault();
    const i = NOTCHES.indexOf(G.frac);
    setFrac(i + (e.deltaY < 0 ? 1 : -1));
  }, { passive: false });
  ov.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    audio.start();
    if (e.repeat) return;
    const k = e.key;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { if (k === 'Enter') launch(); return; }
    if (k === 'Escape') {
      const bOn = $('banner').classList.contains('on');
      if (G && G.sel.size && !bOn) G.sel.clear();
      else if (!$('menu').classList.contains('on') && !FILM && G) { if (bOn) { if (G.bannerKind === 'pause') $('bn-resume')?.click(); } else pauseMenu(); }
      return;
    }
    if (k === 'Enter' && $('menu').classList.contains('on')) { launch(); return; }
    if (!G || FILM) return;
    if ($('banner').classList.contains('on') && k !== 'Escape') return;
    if ($('menu').classList.contains('on')) return;
    if (k === ' ') { e.preventDefault(); if (G.mode === 'play') togglePause(); }
    else if (k >= '1' && k <= '4') setFrac(+k - 1);
    else if (k === 'm' || k === 'M') toggleMute();
    else if (k === 's' || k === 'S') { if (G.mode === 'play') cycleSpeed(); }
    else if ((k === 'a' || k === 'A') && G.human >= 0) { G.sel.clear(); for (let s = 0; s < G.sim.ns; s++) if (isMine(s)) G.sel.add(s); }
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  });
  for (const ev of ['pointerdown', 'touchstart', 'click']) window.addEventListener(ev, () => audio.start(), { once: false, passive: true });
}

function updatePointer(e) {
  P.x = e.clientX; P.y = e.clientY;
  const w = renderer.screenToWorld(P.x, P.y);
  P.wx = w[0]; P.wy = w[1];
}

function sendOrder(srcs, dst) {
  const sim = G.sim;
  const n = sim.order(G.human, srcs, dst, G.frac);
  if (n > 0) {
    G.orderCount++;
    G.pulses.push({ star: dst, t: performance.now(), owner: G.human });
    audio.event('ui', { kind: 'send' });
    $('hint').style.opacity = 0;
  } else audio.event('ui', { kind: 'error' });
}

// ------------------------------------------------------------------------------------------------
// Frame
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)); lastTs = ts;
  simTime += dt;
  // quality guard for weak GPUs: drop effects if the frame rate collapses (never in film mode)
  if (!FILM && dt > 0) {
    fpsEma += (dt - fpsEma) * 0.05;
    if (simTime > 6 && simTime - lastQ > 4) { lastQ = simTime; slowChecks = fpsEma > 0.042 ? slowChecks + 1 : 0; if (slowChecks >= 3 && qLevel > 0) { qLevel--; renderer.setQuality(qLevel); slowChecks = 0; } }
  }
  if (!G) { return; }
  const sim = G.sim;
  if (G.curve) {
    const el = (performance.now() - G.started) / 1000, c = G.curve;
    let sp = c[c.length - 1][1];
    for (let i = 0; i < c.length - 1; i++) if (el < c[i + 1][0]) { const f = (el - c[i][0]) / (c[i + 1][0] - c[i][0]); sp = c[i][1] + (c[i + 1][1] - c[i][1]) * Math.max(0, f); break; }
    G.speed = sp;
  }
  if (!G.paused && !sim.ended) {
    G.acc += dt * G.speed;
    let steps = 0;
    while (G.acc >= DT && steps < 10) { stepMatch(G.m); G.acc -= DT; steps++; if (sim.ended) break; }
    if (steps >= 10) G.acc = 0;
  }
  const alpha = sim.ended || G.paused ? 1 : Math.min(1, G.acc / DT);
  const evs = sim.drainEvents();
  handleEvents(evs, dt);

  // camera (film: slow breathing)
  if (G.mode === 'film') {
    const t = simTime;
    renderer.setCamera(1.012 + 0.014 * Math.sin(t * 0.13), sim.w / 2 + 16 * Math.sin(t * 0.07), sim.h / 2 + 9 * Math.cos(t * 0.05));
  }
  renderer.render(sim, alpha, simTime, {
    hover: P.drag ? -1 : P.hover, sources: P.drag ? P.sources : [...G.sel], target: P.drag && P.over >= 0 && !P.sources.includes(P.over) ? P.over : (P.drag && P.over >= 0 ? P.over : -1),
    player: G.human, dim: G.mode === 'menu' ? 0.55 : 0,
  });
  drawOverlay(simTime);
  audioFrame(dt);
  endLogic();
}

let killAvg = 0, lastLaunchSnd = 0;
function audioFrame(dt) {
  const sim = G.sim;
  const kills = G.lastKills || 0;
  killAvg += (kills / Math.max(dt, 0.001) - killAvg) * Math.min(1, dt * 3);
  const units = sim.n;
  const tension = Math.min(1, killAvg / 260);
  audio.update({ dt, units, killRate: killAvg, battleX: G.battleX || 0, tension, sides: G.nSides, alive: countAlive(), mine: G.human >= 0 && sim.sideAlive[G.human] === 1 });
}
function countAlive() { let a = 0; for (let i = 0; i < G.nSides; i++) a += G.sim.sideAlive[i]; return a; }

function handleEvents(evs, dt) {
  const sim = G.sim;
  // kills this frame (before the renderer drains them)
  G.lastKills = sim.kn;
  if (sim.kn > 0) {
    let sx = 0; const k = Math.min(sim.kn, 200);
    for (let i = 0; i < k; i++) sx += sim.kx[i];
    const v = renderer.view;
    G.battleX = Math.max(-1, Math.min(1, ((v.ox + (sx / k) * v.scale) / W) * 2 - 1));
  }
  renderer.fx(evs);
  const v = renderer.view;
  const nowMs = performance.now();
  for (const e of evs) {
    if (e.t === 'launch') {
      G.trails.push({ a: e.star, b: e.to, owner: e.owner, n: e.n, t: nowMs });
      const x = Math.max(-1, Math.min(1, ((v.ox + sim.sx[e.star] * v.scale) / W) * 2 - 1));
      // keep it quiet: your own orders always sound; other colours' only now and then (and only the big ones)
      const mine = e.owner === G.human;
      if (mine || (nowMs - lastLaunchSnd > (e.n > 60 ? 500 : 1100))) { if (!mine) lastLaunchSnd = nowMs; audio.event('launch', { owner: e.owner, n: e.n, x }); }
    } else if (e.t === 'capture') {
      const x = Math.max(-1, Math.min(1, ((v.ox + sim.sx[e.star] * v.scale) / W) * 2 - 1));
      audio.event('capture', { owner: e.owner, x, level: e.level, mine: e.owner === G.human });
      if (e.from === G.human && G.human >= 0) audio.event('lost', { owner: e.from, x });
      G.pulses.push({ star: e.star, t: nowMs, owner: e.owner, big: true });
      if (e.owner !== G.human) G.sel.delete(e.star);
    } else if (e.t === 'levelup') {
      const x = Math.max(-1, Math.min(1, ((v.ox + sim.sx[e.star] * v.scale) / W) * 2 - 1));
      audio.event('levelup', { owner: e.owner, x, level: e.level });
    } else if (e.t === 'eliminated') {
      audio.event('eliminated', { owner: e.owner, x: 0 });
      if (G.mode === 'play') G.toasts.push({ text: `${SIDE_NAMES[e.owner]} is out`, owner: e.owner, t: nowMs });
    }
  }
  if (G.trails.length > 60) G.trails.splice(0, G.trails.length - 60);
}

function endLogic() {
  const sim = G.sim;
  const now = performance.now();
  if (G.mode === 'play' && G.human >= 0 && !G.defeated && !sim.ended && sim.sideAlive[G.human] === 0) {
    G.defeated = true; G.banner = true; audio.event('lose'); later(900, () => showBanner('lost'));
  }
  if (sim.ended && !G.ended) {
    G.ended = true; G.endAt = now;
    if (G.mode === 'play') {
      if (G.human >= 0) {
        const win = sim.winner === G.human;
        audio.event(win ? 'win' : 'lose');
        later(1400, () => showBanner(G.defeated && !win ? 'watch' : win ? 'victory' : 'defeat'));
      } else { audio.event('win'); later(1400, () => showBanner('watch')); }
    } else if (G.mode === 'film') audio.event('win');
  }
  if (G.mode === 'film' && G.ended && now - G.endAt > G.hold * 1000 + 3500) runFilmPlan((G.filmIndex || 0) + 1);
  if (G.mode === 'menu' && G.ended && now - G.endAt > 3000) startDemo();
}

// ------------------------------------------------------------------------------------------------
// Overlay drawing (text, orders, scoreboard)
function drawOverlay(t) {
  const sim = G.sim, v = renderer.view;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const sc = v.scale;
  const nowMs = performance.now();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';

  // faint order trails
  for (let i = G.trails.length - 1; i >= 0; i--) {
    const tr = G.trails[i];
    const age = (nowMs - tr.t) / 1000;
    if (age > 1.6) { G.trails.splice(i, 1); continue; }
    const a = (1 - age / 1.6);
    const x0 = v.ox + sim.sx[tr.a] * sc, y0 = v.oy + sim.sy[tr.a] * sc, x1 = v.ox + sim.sx[tr.b] * sc, y1 = v.oy + sim.sy[tr.b] * sc;
    const mine = tr.owner === G.human;
    ctx.strokeStyle = css(tr.owner, (mine ? 0.5 : 0.22) * a * Math.min(1, 0.4 + tr.n / 80));
    ctx.lineWidth = 1 + Math.min(2.5, tr.n / 60);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    // travelling head
    const hp = Math.min(1, age / 1.0);
    ctx.fillStyle = css(tr.owner, 0.9 * a);
    ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * hp, y0 + (y1 - y0) * hp, 2.2, 0, 7); ctx.fill();
  }
  // pulses on target stars
  for (let i = G.pulses.length - 1; i >= 0; i--) {
    const p = G.pulses[i];
    const age = (nowMs - p.t) / 1000, life = p.big ? 1.1 : 0.8;
    if (age > life) { G.pulses.splice(i, 1); continue; }
    const k = age / life;
    const x = v.ox + sim.sx[p.star] * sc, y = v.oy + sim.sy[p.star] * sc;
    ctx.strokeStyle = css(p.owner, 0.7 * (1 - k)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, (sim.sr[p.star] + 10 + k * (p.big ? 46 : 26)) * sc, 0, 7); ctx.stroke();
  }

  // garrison numbers
  for (let s = 0; s < sim.ns; s++) {
    const o = sim.sOwner[s];
    const x = v.ox + sim.sx[s] * sc, y = v.oy + sim.sy[s] * sc;
    const r = sim.sr[s] * sc;
    const g = sim.gar[s * GS + o + 1];
    const fs = Math.max(11, Math.min(22, r * 0.78));
    ctx.font = `600 ${fs}px ui-sans-serif,system-ui,"Segoe UI",Roboto,sans-serif`;
    {
      // owned star: garrison. empty star: what it costs to take it (capture hp + any guards)
      const txt = o >= 0 ? String(g) : String(Math.ceil(sim.sHp[s]) + g + 1);
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(2,4,10,.75)';
      ctx.strokeText(txt, x, y + 1);
      ctx.fillStyle = o >= 0 ? 'rgba(240,246,255,.96)' : 'rgba(170,186,222,.72)';
      ctx.fillText(txt, x, y + 1);
    }
    if (o >= 0 && g >= LV.cap[sim.sLevel[s]] && (G.mode === 'play' ? o === G.human : true)) {
      ctx.font = '600 9.5px ui-sans-serif,system-ui,sans-serif';
      ctx.fillStyle = css(o, 0.85); ctx.fillText('FULL', x, y + r + 13);
    }
    // intruders (other colours in orbit)
    if (sim.con[s] || (o < 0 && 0)) {
      let off = 0; const fs2 = Math.max(9, fs * 0.62);
      ctx.font = `600 ${fs2}px ui-sans-serif,system-ui,sans-serif`;
      for (let k = -1; k < G.nSides; k++) {
        if (k === o) continue;
        const gg = sim.gar[s * GS + k + 1];
        if (gg > 0) {
          const txt = String(gg);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(2,4,10,.75)';
          ctx.strokeText(txt, x, y + r + 16 + off); ctx.fillStyle = css(k, 1); ctx.fillText(txt, x, y + r + 16 + off);
          off += fs2 + 1;
        }
      }
    }
  }

  // drag arrows
  if (P.drag && P.down) {
    const over = P.over;
    const tgt = over >= 0 && !P.sources.includes(over) ? over : -1;
    const tx = tgt >= 0 ? v.ox + sim.sx[tgt] * sc : P.x, ty = tgt >= 0 ? v.oy + sim.sy[tgt] * sc : P.y;
    let total = 0, eta = 0;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 40;
    for (const s of P.sources) {
      if (s === tgt) continue;
      const x0 = v.ox + sim.sx[s] * sc, y0 = v.oy + sim.sy[s] * sc;
      if (tgt >= 0) eta = Math.max(eta, (Math.hypot(sim.sx[tgt] - sim.sx[s], sim.sy[tgt] - sim.sy[s]) - sim.sr[tgt] - sim.sr[s] - 20) / UNIT_SPEED + 0.5);
      const n = Math.max(1, Math.round(sim.gar[s * GS + G.human + 1] * G.frac)); total += sim.gar[s * GS + G.human + 1] > 0 ? n : 0;
      ctx.strokeStyle = css(G.human, 0.85); ctx.lineWidth = 2.5 + G.frac * 3;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.stroke();
    }
    ctx.setLineDash([]);
    // arrow head
    if (P.sources.length) {
      const s0 = P.sources[P.sources.length - 1];
      const x0 = v.ox + sim.sx[s0] * sc, y0 = v.oy + sim.sy[s0] * sc;
      const ang = Math.atan2(ty - y0, tx - x0);
      ctx.fillStyle = css(G.human, 0.95);
      ctx.beginPath();
      ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(ang - 0.4) * 16, ty - Math.sin(ang - 0.4) * 16); ctx.lineTo(tx - Math.cos(ang + 0.4) * 16, ty - Math.sin(ang + 0.4) * 16); ctx.closePath(); ctx.fill();
      ctx.font = '600 15px ui-sans-serif,system-ui,sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(2,4,10,.8)';
      const lab = eta > 0 ? `${total}  ·  ${eta.toFixed(1)}s` : String(total);
      ctx.strokeText(lab, tx + 22 + (eta > 0 ? 22 : 0), ty - 22); ctx.fillStyle = '#fff'; ctx.fillText(lab, tx + 22 + (eta > 0 ? 22 : 0), ty - 22);
    }
  }

  // hover tooltip (mouse)
  if (P.hover >= 0 && !P.drag && !P.touch && G.mode === 'play' && !G.paused) {
    const s = P.hover, o = sim.sOwner[s], lv = sim.sLevel[s];
    const lines = [
      o >= 0 ? `${SIDE_NAMES[o]}${o === G.human ? ' (you)' : ''}` : 'Empty star',
      `Level ${lv}  ·  ${LV.rate[lv].toFixed(1)} units/s  ·  holds ${LV.cap[lv]}`,
      o >= 0 ? (lv < 4 ? `Level-up: ${Math.floor(sim.sCore[s])}/${LV.core[lv]} fed` : 'Maximum level') : `Takes about ${Math.ceil(sim.sHp[s]) + sim.gar[s * GS + o + 1] + 1} units`,
    ];
    const x = v.ox + sim.sx[s] * sc + sim.sr[s] * sc + 14, y = v.oy + sim.sy[s] * sc - 30;
    ctx.font = '500 12.5px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'left';
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20, h = lines.length * 18 + 12;
    const bx = Math.min(W - w - 8, x), by = Math.max(70, Math.min(H - h - 100, y));
    ctx.fillStyle = 'rgba(8,12,26,.82)'; ctx.strokeStyle = 'rgba(160,185,255,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, 10); ctx.fill(); ctx.stroke();
    lines.forEach((l, i) => { ctx.fillStyle = i === 0 ? (o >= 0 ? css(o, 1) : '#c9d4ee') : 'rgba(190,203,235,.85)'; ctx.fillText(l, bx + 10, by + 18 + i * 18); });
    ctx.textAlign = 'center';
  }
  if (G.mode !== 'menu') drawScoreboard();
  // toasts
  let ty = 96;
  for (let i = G.toasts.length - 1; i >= 0; i--) {
    const tt = G.toasts[i]; const age = (nowMs - tt.t) / 1000;
    if (age > 4) { G.toasts.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, (4 - age)); ctx.font = '500 15px ui-sans-serif,system-ui,sans-serif';
    ctx.fillStyle = css(tt.owner, 1); ctx.fillText(tt.text, W / 2, ty); ty += 22; ctx.globalAlpha = 1;
  }
  if (G.paused && !$('banner').classList.contains('on')) { ctx.font = '200 34px ui-sans-serif,system-ui,sans-serif'; ctx.fillStyle = 'rgba(220,232,255,.8)'; ctx.fillText('P A U S E D', W / 2, H / 2); }
}

function drawScoreboard() {
  const sim = G.sim;
  const n = G.nSides;
  const colW = Math.max(54, Math.min(150, (W - 2 * (FILM ? 40 : 210)) / n));
  const compact = colW < 100;
  const total = colW * n;
  let x = W / 2 - total / 2 + colW / 2;
  const y = W < 700 ? 74 : 28;
  let maxU = 1; for (let i = 0; i < n; i++) maxU = Math.max(maxU, sim.sideUnits[i]);
  ctx.font = '600 14px ui-sans-serif,system-ui,sans-serif';
  for (let i = 0; i < n; i++) {
    const alive = sim.sideAlive[i] === 1;
    ctx.globalAlpha = alive ? 1 : 0.28;
    ctx.fillStyle = css(i, 1);
    ctx.beginPath(); ctx.arc(x - colW / 2 + 12, y, 5, 0, 7); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(225,235,255,.92)';
    ctx.fillText(String(sim.sideUnits[i]), x - colW / 2 + 24, y - 1);
    ctx.fillStyle = 'rgba(150,165,205,.85)';
    ctx.font = '500 12px ui-sans-serif,system-ui,sans-serif';
    if (!compact) ctx.fillText(`★${sim.sideStars[i]}`, x - colW / 2 + 24 + 46, y);
    ctx.font = '600 14px ui-sans-serif,system-ui,sans-serif';
    // strength bar
    const bw = colW - 30;
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x - colW / 2 + 12, y + 13, bw, 2);
    ctx.fillStyle = css(i, 0.9); ctx.fillRect(x - colW / 2 + 12, y + 13, bw * Math.min(1, sim.sideUnits[i] / maxU), 2);
    if (i === G.human) { ctx.fillStyle = css(i, 0.9); ctx.fillRect(x - colW / 2 + 12, y + 18, 14, 1.5); }
    ctx.textAlign = 'center';
    x += colW;
  }
  ctx.globalAlpha = 1;
}

window.__swarm = window.__swarm || {};
// test helper: advance the running match silently by `sec` seconds
window.__swarm.advance = (sec) => { if (!G) return; let k = Math.round(sec * 30); while (k-- > 0 && !G.sim.ended) stepMatch(G.m); G.sim.drainEvents(); G.sim.kn = 0; };
Object.defineProperty(window.__swarm, 'game', { get: () => G, configurable: true });
Object.defineProperty(window.__swarm, 'audio', { get: () => audio, configurable: true });
Object.defineProperty(window.__swarm, 'renderer', { get: () => renderer, configurable: true });
init();
