import { COLORS_HEX, SIDE_NAMES, DT, fmt } from './game/constants.js';
import { seedMap, handMap, listMaps } from './game/maps.js';
import { Sim } from './game/engine.js';
import { createAIs } from './game/ai.js';
import { playMatch } from './game/headless.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio.js';

// ---------------------------------------------------------------------------
// Public headless API. Plays a complete match with no drawing, as fast as it can.
// ---------------------------------------------------------------------------
const VALID_TYPES = new Set(['easy', 'medium', 'hard', 'random']);
function cleanSides(sides) {
  const arr = Array.isArray(sides) ? sides : ['hard', 'random'];
  const clean = arr.slice(0, 6).map((s) => {
    const t = String(s).toLowerCase();
    return VALID_TYPES.has(t) ? t : 'medium';
  });
  if (clean.length === 0) return ['hard', 'random'];
  if (clean.length === 1) clean.push('random');
  return clean;
}
window.__swarm = {
  play(seed, sides) {
    const r = playMatch({ seed: seed ?? 'first-light', sides: cleanSides(sides) });
    return { winner: r.winner, seconds: r.seconds, orders: r.orders };
  },
  playDetailed(seed, sides, opts = {}) {
    return playMatch({ seed: seed ?? 'first-light', sides: cleanSides(sides), ...opts });
  },
  maps: listMaps().map((m) => ({ id: m.id, name: m.name, sides: m.sides, idea: m.idea })),
  debug() {
    const c = state.camera;
    return {
      mode: state.mode, paused: state.paused, width: state.W, height: state.H,
      time: state.sim ? state.sim.time : 0, over: state.sim ? state.sim.over : true,
      winner: state.sim ? state.sim.winner : -1, humanSide: state.humanSide,
      camera: { scale: c.scale, ox: c.ox, oy: c.oy },
      audio: audio.ctx ? audio.ctx.state : 'none',
      overShown: state.overShown,
      drag: state.drag ? { from: state.drag.fromId, target: state.drag.targetId, amount: state.drag.amount } : null,
      stars: state.sim ? state.sim.stars.map((st) => ({
        id: st.id, x: st.x, y: st.y, r: st.r, owner: st.owner, units: st.units,
        sx: c.ox + st.x * c.scale, sy: c.oy + st.y * c.scale, sr: st.r * c.scale,
      })) : [],
      flights: state.sim ? state.sim.flights.length : 0,
      totalOrders: state.sim ? state.sim.totalOrders : 0,
    };
  },
};

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const canvas = $('gl');
const menuEl = $('menu');
const hudEl = $('hud');
const hintEl = $('hint');
const dragLabelEl = $('drag-label');
const pauseEl = $('pause');
const overEl = $('over');
const loadingEl = $('loading');
const fatalEl = $('fatal');
const rosterEl = $('roster');
const hudMapEl = $('hud-map');
const hudTimeEl = $('hud-time');
const seedRowEl = $('seed-row');
const seedInputEl = $('seed-input');

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1' || params.get('film') === 'true';
const FILM_PLAN = { mapId: 'hexad', seed: 'film-491', sides: 6 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ADJ = ['velvet', 'quiet', 'amber', 'pale', 'glass', 'northern', 'gentle', 'hollow', 'silver', 'lucid', 'distant', 'golden', 'soft', 'blue'];
const NOUN = ['wren', 'moth', 'tide', 'ember', 'lyre', 'veil', 'halo', 'drift', 'rose', 'echo', 'fern', 'moon', 'oriel', 'sable'];
function randomSeed() {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const b = NOUN[Math.floor(Math.random() * NOUN.length)];
  return `${a}-${b}-${Math.floor(10 + Math.random() * 90)}`;
}

const DIFFS = [
  { id: 'easy', label: 'Easy', sub: 'Slow' },
  { id: 'medium', label: 'Medium', sub: 'Wily' },
  { id: 'hard', label: 'Hard', sub: 'Ruthless' },
];
const DIFF_ROLE = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' };

const state = {
  mode: FILM ? 'film' : 'attract',
  paused: false,
  sim: null,
  ais: [],
  map: null,
  humanSide: -1,
  sideTypes: [],
  spectating: false,
  currentCfg: null,
  camera: { scale: 1, ox: 0, oy: 0 },
  baseCam: null,
  W: window.innerWidth,
  H: window.innerHeight,
  dpr: 1,
  drag: null,
  hoverId: -1,
  pointerX: 0,
  pointerY: 0,
  coarse: false,
  acc: 0,
  lastTs: 0,
  now: 0,
  overAt: 0,
  overRevealAt: 0,
  overShown: false,
  hintVisible: false,
  hintUntil: 0,
  hintDismissed: false,
  chips: [],
  lastHudAt: 0,
  director: null,
  parallax: [0, 0],
  chain: [],
  attract: { cycle: 0, restartAt: 0, over: false, paused: false },
  settings: { sides: 3, difficulty: 'hard', mapIndex: 0, seed: randomSeed() },
  maps: listMaps(),
  audioStarted: false,
  muted: false,
  firstFrame: false,
};
state.coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

const audio = new AudioEngine();
let renderer = null;

try {
  renderer = new Renderer(canvas);
} catch (err) {
  console.error(err);
  fatalEl.classList.remove('hidden');
  fatalEl.innerHTML = '<div><strong style="font-family:Georgia,serif;font-size:28px;color:#f2efe7;display:block;margin-bottom:10px">Swarmsong needs WebGL2.</strong>This browser or device could not open a WebGL2 canvas. Try desktop Chrome with hardware acceleration enabled.</div>';
  loadingEl.classList.add('gone');
}

// ---------------------------------------------------------------------------
// Camera helpers
// ---------------------------------------------------------------------------
function mapBounds(map) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of map.stars) {
    const ext = s.r * 3.22;
    minX = Math.min(minX, s.x - ext);
    maxX = Math.max(maxX, s.x + ext);
    minY = Math.min(minY, s.y - ext);
    maxY = Math.max(maxY, s.y + ext);
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
}

function fitCamera(map, o = {}) {
  const W = state.W;
  const H = state.H;
  const top = o.top ?? 84;
  const bottom = o.bottom ?? 46;
  const left = o.left ?? 40;
  const right = o.right ?? 40;
  const aw = Math.max(80, W - left - right);
  const ah = Math.max(80, H - top - bottom);
  const b = mapBounds(map);
  const pad = o.pad ?? 8;
  const bw = b.w + pad * 2;
  const bh = b.h + pad * 2;
  const scale = Math.min(aw / bw, ah / bh, o.maxScale ?? 1.6);
  const centerX = (o.centerX ?? 0.5) * W;
  const centerY = o.centerY != null ? o.centerY * H : top + ah / 2;
  return { scale, ox: centerX - b.cx * scale, oy: centerY - b.cy * scale };
}

function hudTopPad() {
  return state.W < 860 ? 118 : 82;
}

function computeBaseCam() {
  if (!state.map) return;
  if (state.mode === 'attract') {
    state.baseCam = fitCamera(state.map, { top: 14, bottom: 14, left: 14, right: 14, centerX: 0.605, centerY: 0.52, pad: 2, maxScale: 1.55 });
  } else if (state.mode === 'film') {
    state.baseCam = fitCamera(state.map, { top: 56, bottom: 20, left: 22, right: 22, centerX: 0.5, centerY: 0.525, pad: 4, maxScale: 1.5 });
  } else {
    state.baseCam = fitCamera(state.map, {
      top: hudTopPad(),
      bottom: state.W < 860 ? 62 : 46,
      left: state.W < 860 ? 18 : 40,
      right: state.W < 860 ? 18 : 40,
      pad: 4,
      maxScale: 1.55,
    });
  }
}

function screenToWorld(x, y) {
  const c = state.camera;
  return { x: (x - c.ox) / c.scale, y: (y - c.oy) / c.scale };
}

function worldToScreen(x, y) {
  const c = state.camera;
  return { x: c.ox + x * c.scale, y: c.oy + y * c.scale };
}

function resizeIfNeeded() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (w !== state.W || h !== state.H || dpr !== state.dpr) {
    state.W = w;
    state.H = h;
    state.dpr = dpr;
    if (renderer) renderer.resize(w, h, dpr);
    if (state.map) {
      computeBaseCam();
      if (state.mode === 'attract') state.camera = { ...state.baseCam };
      if (state.mode === 'game' && !state.sim?.over) state.camTarget = { ...state.baseCam };
    }
  }
}

// ---------------------------------------------------------------------------
// Attract mode (live match behind the menu)
// ---------------------------------------------------------------------------
function startAttract() {
  if (!renderer) return;
  const cycle = ['hexad', 'crossroads', 'crownfall', 'wreath', 'hourglass'];
  const mapId = cycle[state.attract.cycle % cycle.length];
  const map = handMap(mapId);
  const types = Array(map.sides).fill('hard');
  const seed = `attract:${mapId}:${state.attract.cycle}`;
  const sim = new Sim(map, types, { seed, events: true, maxSeconds: 300 });
  const ais = createAIs(types, seed);
  state.mode = 'attract';
  state.sim = sim;
  state.ais = ais;
  state.map = map;
  state.humanSide = -1;
  state.spectating = true;
  state.sideTypes = types;
  state.paused = false;
  state.acc = 0;
  state.attract.over = false;
  state.attract.restartAt = 0;
  state.director = null;
  state.drag = null;
  state.hoverId = -1;
  renderer.pulses.clear();
  renderer.fx.length = 0;
  computeBaseCam();
  state.camera = { ...state.baseCam };
  state.camTarget = { ...state.baseCam };
  state.parallax = [0, 0];
  hudEl.classList.add('hidden');
  hintEl.classList.add('hidden');
  dragLabelEl.classList.remove('show');
  overEl.classList.add('hidden');
  pauseEl.classList.add('hidden');
  menuEl.classList.remove('hidden');
  document.body.classList.remove('playing');
  state.overShown = false;
}

function updateAttract(dt, ts) {
  const sim = state.sim;
  if (!sim) return;
  if (sim.over) {
    if (!state.attract.over) {
      state.attract.over = true;
      state.attract.restartAt = ts + 3200;
    }
    if (ts >= state.attract.restartAt) {
      state.attract.cycle++;
      startAttract();
    }
    return;
  }
  state.acc += dt;
  if (state.acc > 0.24) state.acc = 0.24;
  let steps = 0;
  while (state.acc >= DT && steps < 12 && !sim.over) {
    for (const ai of state.ais) ai.update(sim);
    sim.step(DT);
    state.acc -= DT;
    steps++;
    if (sim.events && sim.events.length) {
      renderer.ingestEvents(sim.events);
      sim.events.length = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Starting a match
// ---------------------------------------------------------------------------
function startMatch(cfg) {
  if (!renderer) return;
  cancelDrag();
  const map = cfg.mapId && cfg.mapId !== 'seed' ? handMap(cfg.mapId) : seedMap(cfg.seed, clamp(cfg.sides || 3, 2, 6));
  const n = map.sides;
  const mode = cfg.mode || 'game';
  let sideTypes;
  let humanSide;
  if (mode === 'film') {
    sideTypes = Array(n).fill('hard');
    humanSide = -1;
  } else if (cfg.spectate) {
    sideTypes = Array(n).fill(cfg.difficulty || 'hard');
    humanSide = -1;
  } else {
    sideTypes = ['human', ...Array(n - 1).fill(cfg.difficulty || 'hard')];
    humanSide = 0;
  }
  const aiSideTypes = sideTypes.map((t) => (t === 'human' ? 'hard' : t));
  const simSeed = `${cfg.seed}:${map.id}:${n}`;
  const sim = new Sim(map, sideTypes, { seed: simSeed, events: true, maxSeconds: 300 });
  const allAIs = createAIs(aiSideTypes, simSeed);
  const ais = humanSide >= 0 ? allAIs.filter((a) => a.side !== humanSide) : allAIs;

  state.mode = mode;
  state.sim = sim;
  state.ais = ais;
  state.map = map;
  state.humanSide = humanSide;
  state.spectating = cfg.spectate || mode === 'film';
  state.sideTypes = sideTypes;
  state.aiSideTypes = aiSideTypes;
  state.currentCfg = { ...cfg, mapId: map.id === 'seed' || map.source === 'seed' ? 'seed' : map.id, sides: n, seed: cfg.seed };
  state.paused = false;
  state.acc = 0;
  state.overAt = 0;
  state.overRevealAt = 0;
  state.overShown = false;
  state.hintDismissed = false;
  state.hintVisible = false;
  state.hoverId = -1;
  state.drag = null;
  state.chain = [];
  state.lastHudAt = 0;
  state.camTarget = null;
  renderer.pulses.clear();
  renderer.fx.length = 0;
  renderer.realTime = renderer.realTime || 0;

  computeBaseCam();
  state.camera = { ...state.baseCam };
  state.camTarget = { ...state.baseCam };
  state.parallax = [0, 0];
  if (mode === 'film') {
    state.director = {
      init: false, fx: 800, fy: 450, tx: 800, ty: 450, zoom: 1.0, tzoom: 1.0,
      ax: 0, ay: 0, aw: 0, lastPick: -99,
    };
  } else {
    state.director = null;
  }

  hudMapEl.textContent = `${map.name} · ${n} side${n > 1 ? 's' : ''}`;
  hudTimeEl.textContent = '00:00';
  buildRoster();
  updateHud(0, performance.now(), true);

  menuEl.classList.add('hidden');
  overEl.classList.add('hidden');
  pauseEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  document.body.classList.add('playing');
  document.body.classList.remove('spectating');
  if (humanSide < 0) document.body.classList.add('spectating');

  if (mode === 'game' && humanSide >= 0) {
    state.hintVisible = true;
    state.hintUntil = performance.now() + 15000;
    hintEl.classList.remove('hidden');
  } else {
    hintEl.classList.add('hidden');
  }
  audio.setScene((map.sides + map.id.length) % 4);
  state.lastTs = 0;
}

function restartMatch(freshSeed = false) {
  const cfg = { ...state.currentCfg };
  if (!cfg) return;
  if (freshSeed && cfg.mapId === 'seed') cfg.seed = randomSeed();
  if (cfg.mode === 'film') {
    startFilm();
    return;
  }
  cfg.mode = 'game';
  startMatch(cfg);
}

function goToMenu() {
  cancelDrag();
  if (overEl) overEl.classList.add('hidden');
  pauseEl.classList.add('hidden');
  document.documentElement.classList.remove('film-mode');
  startAttract();
  refreshMenu();
}

// ---------------------------------------------------------------------------
// Film mode
// ---------------------------------------------------------------------------
function startFilm() {
  if (!renderer) return;
  document.documentElement.classList.add('film-mode');
  startMatch({ mode: 'film', mapId: FILM_PLAN.mapId, seed: FILM_PLAN.seed, sides: FILM_PLAN.sides, difficulty: 'hard' });
  audio.start(true);
  audio.setScene(1);
}

function observeFilmEvents(events) {
  const d = state.director;
  if (!d) return;
  for (const ev of events) {
    let w = 0;
    if (ev.type === 'battle') w = Math.min(36, ev.count) * 1.0;
    else if (ev.type === 'capture') w = 28;
    if (w > 0) {
      d.ax += ev.x * w;
      d.ay += ev.y * w;
      d.aw += w;
    }
  }
}

function updateFilmCamera(dt) {
  const d = state.director;
  const base = state.baseCam;
  const sim = state.sim;
  if (!d || !base || !sim) return;
  if (!d.init) {
    d.init = true;
    d.fx = 800; d.fy = 450; d.tx = 800; d.ty = 450; d.zoom = 1.0; d.tzoom = 1.0;
    state.camera = { ...base };
  }
  const t = renderer.realTime;
  if (!sim.over) {
    if (sim.time - d.lastPick > 2.7 && d.aw > 26) {
      const cx = clamp(d.ax / d.aw, 560, 1040);
      const cy = clamp(d.ay / d.aw, 300, 610);
      d.tx = 800 + (cx - 800) * 0.55;
      d.ty = 450 + (cy - 450) * 0.55;
      d.tzoom = 1.015 + Math.min(0.05, d.aw * 0.00008);
      d.lastPick = sim.time;
      d.ax *= 0.22; d.ay *= 0.22; d.aw *= 0.22;
    }
    if (sim.time - d.lastPick > 6.5) {
      // Drift gently toward the strongest side's centre of gravity.
      let sx = 0, sy = 0, sw = 0;
      for (const s of sim.stars) if (s.owner >= 0 && sim.scores && false) { /* reserved */ }
      d.tx += (800 - d.tx) * 0.02;
      d.ty += (450 - d.ty) * 0.02;
      d.tzoom += (1.03 - d.tzoom) * 0.02;
    }
  } else {
    d.tx = 800; d.ty = 450; d.tzoom = 0.985;
  }
  const k = 1 - Math.exp(-dt * 0.68);
  d.fx += (d.tx - d.fx) * k;
  d.fy += (d.ty - d.fy) * k;
  d.zoom += (d.tzoom - d.zoom) * k;
  const breathe = 1 + 0.005 * Math.sin(t * 0.16);
  const scale = base.scale * d.zoom * breathe;
  const cx = d.fx + Math.sin(t * 0.105) * 9;
  const cy = d.fy + Math.cos(t * 0.127) * 6;
  const tx = state.W * 0.5 - cx * scale;
  const ty = state.H * 0.522 - cy * scale;
  const k2 = 1 - Math.exp(-dt * 3.2);
  state.camera.scale += (scale - state.camera.scale) * k2;
  state.camera.ox += (tx - state.camera.ox) * k2;
  state.camera.oy += (ty - state.camera.oy) * k2;
}

// ---------------------------------------------------------------------------
// Per-frame match update
// ---------------------------------------------------------------------------
function handleSimEvents(events, ts) {
  if (!events.length) return;
  renderer.ingestEvents(events);
  if (state.mode === 'film') observeFilmEvents(events);
  if (state.mode === 'attract') return;
  for (const ev of events) {
    if (ev.type === 'capture') {
      audio.capture(ev.to, ev.count >= 18);
      if (ev.to === state.humanSide) renderer.setStarPulse(ev.star, 0.85);
    } else if (ev.type === 'battle') {
      audio.battle(Math.min(1, ev.count / 7));
    } else if (ev.type === 'eliminate') {
      audio.eliminate(ev.side);
    } else if (ev.type === 'neutralized') {
      audio.neutralize();
    }
  }
}

function updateMatch(dt, ts) {
  const sim = state.sim;
  if (!sim) return;
  if (state.paused) return;

  // Live drag needs refreshing as units are produced / captured under it.
  if (state.drag && state.drag.active) {
    const from = sim.stars[state.drag.fromId];
    if (!from || from.owner !== state.humanSide || sim.over) cancelDrag();
    else updateDrag();
  }

  if (sim.over) {
    if (!state.overShown && ts >= state.overRevealAt) showGameOver();
    return;
  }

  state.acc += dt;
  const maxAcc = state.mode === 'film' ? 0.52 : 0.22;
  if (state.acc > maxAcc) state.acc = maxAcc;
  let steps = 0;
  const maxSteps = state.mode === 'film' ? 34 : 15;
  while (state.acc >= DT && steps < maxSteps && !sim.over) {
    for (const ai of state.ais) ai.update(sim);
    sim.step(DT);
    state.acc -= DT;
    steps++;
    if (sim.events && sim.events.length) {
      handleSimEvents(sim.events, ts);
      sim.events.length = 0;
    }
  }
  if (sim.over && !state.overAt) {
    state.overAt = renderer.realTime;
    state.overRevealAt = ts + 900;
    cancelDrag();
    if (state.hintVisible) hideHint();
  }
}

function computeIntensity() {
  const sim = state.sim;
  if (!sim) return 0;
  let units = 0;
  for (const f of sim.flights) units += f.count;
  let lost = 0;
  for (const sd of sim.sides) if (!sd.alive) lost++;
  return clamp(units / 230 + lost * 0.04, 0, 1);
}

// ---------------------------------------------------------------------------
// Game-over overlay
// ---------------------------------------------------------------------------
function showGameOver() {
  if (state.overShown) return;
  state.overShown = true;
  const sim = state.sim;
  const w = sim.winner;
  const name = SIDE_NAMES[w] || 'Someone';
  const color = COLORS_HEX[w] || '#ffffff';
  const human = state.humanSide;
  const playerWon = human >= 0 && w === human;

  $('over-dot').style.setProperty('--c', color);
  $('over-eyebrow').textContent = human >= 0 ? (playerWon ? 'VICTORY' : 'DEFEAT') : 'THE LAST COLOUR';
  $('over-title').textContent = playerWon ? 'The sky is yours' : `${name} takes the sky`;

  let sub;
  if (playerWon) sub = 'Every other colour has gone quiet. The swarm is yours.';
  else if (human >= 0) sub = `${name} out-thought the room and kept the last light. The stars will remember.`;
  else sub = `${name} is the last colour left after ${fmtTime(sim.time)} of quiet war.`;

  if (human >= 0) {
    const me = sim.sides[human];
    const myStars = sim.stars.filter((s) => s.owner === human).length;
    $('stat1-label').textContent = 'Time';
    $('stat1').textContent = fmtTime(sim.time);
    $('stat2-label').textContent = 'Your orders';
    $('stat2').textContent = fmt(me.orders);
    $('stat3-label').textContent = 'Units sent';
    $('stat3').textContent = fmt(me.unitsSent);
    $('stat4-label').textContent = 'Stars held';
    $('stat4').textContent = fmt(myStars);
  } else {
    const totalUnits = sim.sides.reduce((a, s) => a + s.unitsSent, 0);
    const wStars = sim.stars.filter((s) => s.owner === w).length;
    $('stat1-label').textContent = 'Time';
    $('stat1').textContent = fmtTime(sim.time);
    $('stat2-label').textContent = 'Orders';
    $('stat2').textContent = fmt(sim.totalOrders);
    $('stat3-label').textContent = 'Units sent';
    $('stat3').textContent = fmt(totalUnits);
    $('stat4-label').textContent = 'Stars held';
    $('stat4').textContent = fmt(wStars);
  }
  $('over-sub').textContent = sub;
  $('over-again').textContent = state.spectating ? 'Watch again' : 'Play again';
  $('over-menu').textContent = 'Choose a map';
  overEl.classList.remove('hidden');
  audio.victory(human < 0 ? true : playerWon);
  if (state.mode === 'film') audio.winSequence(w);
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
function buildRoster() {
  rosterEl.innerHTML = '';
  state.chips = [];
  const sim = state.sim;
  for (let i = 0; i < sim.nSides; i++) {
    const chip = document.createElement('div');
    const isYou = i === state.humanSide;
    chip.className = 'chip' + (isYou ? ' you' : '');
    let role = '';
    if (state.mode !== 'film') {
      if (isYou) role = 'YOU';
      else role = DIFF_ROLE[state.aiSideTypes?.[i]] || '';
    }
    chip.innerHTML = `<span class="chip-dot" style="--c:${COLORS_HEX[i]}"></span><span class="chip-name">${SIDE_NAMES[i]}</span>${role ? `<span class="chip-role">${role}</span>` : ''}<span class="chip-sep">·</span><span class="chip-stars">1</span><span class="chip-units">40</span>`;
    rosterEl.appendChild(chip);
    state.chips.push({
      chip,
      stars: chip.querySelector('.chip-stars'),
      units: chip.querySelector('.chip-units'),
      lastStars: -1,
      lastUnits: -1,
    });
  }
}

function fmtTime(sec) {
  const t = Math.max(0, Math.floor(sec));
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateHud(dt, ts, force = false) {
  const sim = state.sim;
  if (!sim) return;
  if (state.hintVisible && state.hintDismissed) hideHint();
  if (!force && ts - state.lastHudAt < 110) return;
  state.lastHudAt = ts;
  const n = sim.nSides;
  const stars = new Array(n).fill(0);
  const units = new Array(n).fill(0);
  for (const s of sim.stars) {
    if (s.owner >= 0) {
      stars[s.owner]++;
      units[s.owner] += s.units;
    }
  }
  for (const f of sim.flights) if (f.side >= 0) units[f.side] += f.count;
  let leader = -1;
  let best = -1;
  for (let i = 0; i < n; i++) {
    const score = stars[i] * 1000 + units[i];
    if (score > best && sim.sides[i].alive) {
      best = score;
      leader = i;
    }
  }
  for (let i = 0; i < n; i++) {
    const c = state.chips[i];
    if (!c) continue;
    const dead = !sim.sides[i].alive;
    if (stars[i] !== c.lastStars) {
      c.lastStars = stars[i];
      c.stars.textContent = String(stars[i]);
    }
    if (units[i] !== c.lastUnits) {
      c.lastUnits = units[i];
      c.units.textContent = fmt(units[i]);
    }
    c.chip.classList.toggle('dead', dead);
    c.chip.classList.toggle('leader', i === leader && !dead);
  }
  hudTimeEl.textContent = fmtTime(sim.time);
}

function showHint() {
  hintEl.classList.remove('hidden');
  state.hintVisible = true;
}

function hideHint() {
  if (!state.hintVisible && hintEl.classList.contains('hidden')) return;
  state.hintVisible = false;
  hintEl.classList.add('hidden');
}

// ---------------------------------------------------------------------------
// Hidden UI
// ---------------------------------------------------------------------------
function hideMenu() {
  menuEl.classList.add('hidden');
}

// ---------------------------------------------------------------------------
// Drawing / input
// ---------------------------------------------------------------------------
function findStarAtScreen(x, y, ownerOnly = -1, minR = 0) {
  const sim = state.sim;
  if (!sim) return null;
  const c = state.camera;
  let best = null;
  let bestD = Infinity;
  for (const s of sim.stars) {
    if (ownerOnly >= 0 && (s.owner !== ownerOnly || s.units <= 0)) continue;
    const sx = c.ox + s.x * c.scale;
    const sy = c.oy + s.y * c.scale;
    const d = Math.hypot(x - sx, y - sy);
    const rad = Math.max(s.r * c.scale * 1.5, minR || 34);
    if (d <= rad && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function updateHover(x, y) {
  if (state.mode !== 'game' || state.humanSide < 0 || state.paused || !state.sim || state.sim.over) {
    state.hoverId = -1;
    canvas.style.cursor = 'default';
    return;
  }
  const hit = findStarAtScreen(x, y, -1, 28);
  state.hoverId = hit ? hit.id : -1;
  const own = hit && hit.owner === state.humanSide && hit.units > 0;
  canvas.style.cursor = own ? 'grab' : 'default';
}

function updateDrag() {
  const d = state.drag;
  const sim = state.sim;
  if (!d || !d.active || !sim) return;
  const from = sim.stars[d.fromId];
  if (!from) return;
  const c = state.camera;
  const px = d.pointerX;
  const py = d.pointerY;
  const sx = c.ox + from.x * c.scale;
  const sy = c.oy + from.y * c.scale;
  const vx = px - sx;
  const vy = py - sy;
  const distPx = Math.hypot(vx, vy);
  d.distPx = distPx;
  const pw = screenToWorld(px, py);
  d.pointerWorld = pw;

  let target = null;
  let bestAng = Infinity;
  if (distPx >= 9) {
    let best = null;
    let bestScore = Infinity;
    for (const s of sim.stars) {
      if (s.id === from.id) continue;
      const dx = s.x - from.x;
      const dy = s.y - from.y;
      const dl = Math.hypot(dx, dy) || 1;
      const cos = (vx * dx + vy * dy) / (distPx * dl || 1);
      const ang = Math.acos(clamp(cos, -1, 1));
      if (ang > 0.88) continue;
      const score = ang + dl * 0.00010;
      if (score < bestScore) {
        bestScore = score;
        best = { star: s, ang };
      }
    }
    if (d.targetId != null) {
      const cur = sim.stars[d.targetId];
      if (cur && cur.id !== from.id) {
        const dx = cur.x - from.x;
        const dy = cur.y - from.y;
        const dl = Math.hypot(dx, dy) || 1;
        const cos = (vx * dx + vy * dy) / (distPx * dl || 1);
        const curAng = Math.acos(clamp(cos, -1, 1));
        if (curAng <= 1.04) {
          target = cur;
          bestAng = curAng;
          if (best && best.star.id !== cur.id && best.ang < curAng * 0.5 && best.ang < 0.3) {
            target = best.star;
            bestAng = best.ang;
          }
        }
      }
    }
    if (!target && best) {
      target = best.star;
      bestAng = best.ang;
    }
  }
  d.target = target;
  d.targetId = target ? target.id : null;
  if (target) {
    const full = d.fullDrag || 165;
    let frac = clamp((distPx - 10) / (full - 10), 0.055, 1);
    if (frac > 0.962) frac = 1;
    let amount = frac >= 1 ? from.units : Math.max(1, Math.round(from.units * frac));
    if (amount > from.units) amount = from.units;
    d.frac = frac;
    d.amount = amount;
    d.gauge = from.units > 0 ? amount / from.units : 0;
  } else {
    d.frac = 0;
    d.amount = 0;
    d.gauge = -1;
  }
  updateDragLabel();
}

function updateDragLabel() {
  const d = state.drag;
  if (!d || !d.active) {
    dragLabelEl.classList.remove('show');
    return;
  }
  const from = state.sim.stars[d.fromId];
  let html;
  if (d.distPx < 10) html = '<span class="aim">Drag toward a star</span>';
  else if (d.target) {
    const pct = from.units > 0 ? Math.min(100, Math.round((d.amount / from.units) * 100)) : 0;
    const verb = d.target.owner === state.humanSide ? 'Reinforce +' : 'Send ';
    html = `<span>${verb}</span><span class="num">${d.amount}</span><span class="pct">${pct}%</span>`;
  } else html = '<span class="aim">Aim at a star</span>';
  dragLabelEl.innerHTML = html;
  dragLabelEl.classList.add('show');
  const lw = dragLabelEl.offsetWidth || 150;
  const lh = dragLabelEl.offsetHeight || 30;
  let lx = d.pointerX + 20;
  let ly = d.pointerY - 30;
  if (lx + lw > state.W - 10) lx = d.pointerX - lw - 18;
  if (lx < 10) lx = 10;
  if (ly < 80) ly = d.pointerY + 34;
  if (ly > state.H - 16) ly = state.H - 20;
  dragLabelEl.style.left = `${lx}px`;
  dragLabelEl.style.top = `${ly}px`;
}

function cancelDrag() {
  if (state.drag) {
    try {
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(state.drag.pointerId)) canvas.releasePointerCapture(state.drag.pointerId);
    } catch (e) { /* ignore */ }
  }
  state.drag = null;
  dragLabelEl.classList.remove('show');
  if (state.mode === 'game' && state.humanSide >= 0) canvas.style.cursor = 'default';
}

function finishDrag() {
  const d = state.drag;
  const sim = state.sim;
  if (!d || !sim) {
    cancelDrag();
    return;
  }
  updateDrag();
  let sent = false;
  const from = sim.stars[d.fromId];
  if (
    state.mode === 'game' &&
    state.humanSide >= 0 &&
    !state.paused &&
    !sim.over &&
    from &&
    from.owner === state.humanSide &&
    d.targetId != null &&
    d.amount >= 1 &&
    from.units > 0
  ) {
    const amt = Math.min(d.amount, from.units);
    const f = sim.order(state.humanSide, d.fromId, d.targetId, amt);
    if (f) {
      sent = true;
      audio.send(amt, amt / Math.max(1, from.units), d.fromId);
      renderer.setStarPulse(d.fromId, 0.3);
      state.hintDismissed = true;
      hideHint();
    }
  }
  const pid = d.pointerId;
  try {
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(pid)) canvas.releasePointerCapture(pid);
  } catch (e) { /* ignore */ }
  state.drag = null;
  dragLabelEl.classList.remove('show');
  if (sent) {
    // A tiny launch sparkle at the source.
  }
  updateHover(state.pointerX, state.pointerY);
}

function onPointerDown(e) {
  if (state.mode !== 'game' || state.humanSide < 0 || state.paused || !state.sim || state.sim.over) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (state.drag && state.drag.active) return;
  const x = e.clientX;
  const y = e.clientY;
  state.pointerX = x;
  state.pointerY = y;
  const hit = findStarAtScreen(x, y, state.humanSide, state.coarse ? 44 : 34);
  if (!hit) return;
  e.preventDefault();
  const fullDrag = state.coarse ? clamp(state.W * 0.32, 112, 170) : 168;
  state.drag = {
    active: true,
    pointerId: e.pointerId,
    fromId: hit.id,
    pointerX: x,
    pointerY: y,
    fullDrag,
    targetId: null,
    target: null,
    amount: 0,
    frac: 0,
    gauge: -1,
    distPx: 0,
    pointerWorld: { x: hit.x, y: hit.y },
  };
  state.hoverId = hit.id;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  canvas.style.cursor = 'grabbing';
  updateDrag();
}

function onPointerMove(e) {
  state.pointerX = e.clientX;
  state.pointerY = e.clientY;
  const d = state.drag;
  if (d && d.active && d.pointerId === e.pointerId) {
    d.pointerX = e.clientX;
    d.pointerY = e.clientY;
    updateDrag();
    return;
  }
  if (state.mode === 'game' && !state.paused) updateHover(e.clientX, e.clientY);
}

function onPointerUp(e) {
  const d = state.drag;
  if (!d || !d.active || d.pointerId !== e.pointerId) return;
  d.pointerX = e.clientX;
  d.pointerY = e.clientY;
  if (e.type === 'pointercancel') cancelDrag();
  else finishDrag();
}

function onPointerLeave() {
  if (!state.drag) {
    state.hoverId = -1;
    canvas.style.cursor = 'default';
  }
}

// ---------------------------------------------------------------------------
// Pause
// ---------------------------------------------------------------------------
function setPaused(p) {
  if (state.mode !== 'game' || state.overShown) return;
  if (state.paused === p) return;
  state.paused = p;
  if (p) {
    cancelDrag();
    canvas.style.cursor = 'default';
    state.pausedByMenu = false;
    pauseEl.classList.remove('hidden');
  } else {
    pauseEl.classList.add('hidden');
    state.lastTs = 0;
    state.acc = 0;
  }
  const btn = $('btn-pause');
  if (btn) {
    btn.innerHTML = p
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg>';
  }
  audio.ui(p ? 'click' : 'click');
}

// ---------------------------------------------------------------------------
// Menu UI
// ---------------------------------------------------------------------------
function currentMapEntry() {
  return state.maps[state.settings.mapIndex] || state.maps[0];
}

function refreshMenuControls() {
  const s = state.settings;
  const segSides = $('seg-sides');
  segSides.innerHTML = '';
  for (let n = 2; n <= 6; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = String(n);
    if (n === s.sides) b.classList.add('active');
    b.addEventListener('click', () => {
      audio.ui('click');
      const entry = currentMapEntry();
      if (entry.sides && entry.sides !== n) {
        s.mapIndex = 0;
      }
      s.sides = n;
      refreshMenu();
    });
    segSides.appendChild(b);
  }
  const segDiff = $('seg-diff');
  segDiff.innerHTML = '';
  for (const d of DIFFS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<span>${d.label}</span><span class="sub">${d.sub}</span>`;
    if (d.id === s.difficulty) b.classList.add('active');
    b.addEventListener('click', () => {
      audio.ui('click');
      s.difficulty = d.id;
      refreshMenu();
    });
    segDiff.appendChild(b);
  }
  const entry = currentMapEntry();
  $('map-title').textContent = entry.name;
  $('map-tag').textContent = entry.id === 'seed' ? `SEEDED · ${s.sides} SIDES` : `HANDMADE · ${entry.sides} SIDES`;
  $('map-idea').textContent = entry.idea;
  if (entry.id === 'seed') seedRowEl.classList.remove('dim');
  else seedRowEl.classList.add('dim');
  if (seedInputEl.value !== s.seed && document.activeElement !== seedInputEl) seedInputEl.value = s.seed;
}

function refreshMenu() {
  refreshMenuControls();
}

function applyMapIndex(dir) {
  const s = state.settings;
  s.mapIndex = (s.mapIndex + dir + state.maps.length) % state.maps.length;
  const entry = currentMapEntry();
  if (entry.sides) s.sides = entry.sides;
  refreshMenu();
}

function seedUI() {
  const segSides = $('seg-sides');
  const segDiff = $('seg-diff');
  $('map-prev').addEventListener('click', () => { audio.ui('click'); applyMapIndex(-1); });
  $('map-next').addEventListener('click', () => { audio.ui('click'); applyMapIndex(1); });
  seedInputEl.value = state.settings.seed;
  seedInputEl.addEventListener('input', () => {
    state.settings.seed = seedInputEl.value.trim() || 'first-light';
  });
  seedInputEl.addEventListener('change', () => {
    state.settings.seed = (seedInputEl.value.trim() || randomSeed()).slice(0, 28);
    seedInputEl.value = state.settings.seed;
  });
  seedInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      seedInputEl.blur();
      beginFromMenu(false);
    }
  });
  $('seed-roll').addEventListener('click', () => {
    audio.ui('click');
    state.settings.seed = randomSeed();
    seedInputEl.value = state.settings.seed;
  });
  // subtle hover voice
  document.querySelectorAll('button').forEach((b) => {
    b.addEventListener('pointerenter', () => { if (state.audioStarted) audio.ui('hover'); });
  });
}

function beginFromMenu(spectate) {
  const s = state.settings;
  const entry = currentMapEntry();
  const cfg = {
    mode: 'game',
    mapId: entry.id,
    seed: s.seed || 'first-light',
    sides: entry.sides || s.sides,
    difficulty: s.difficulty,
    spectate,
  };
  if (!state.audioStarted) {
    state.audioStarted = true;
    audio.start(false);
  }
  audio.ui('start');
  if (spectate) cfg.difficulty = s.difficulty;
  startMatch(cfg);
  if (spectate) hintEl.classList.add('hidden');
}

function pauseActions() {
  $('btn-pause').addEventListener('click', () => setPaused(!state.paused));
  $('btn-menu').addEventListener('click', () => {
    if (state.mode === 'game') setPaused(true);
  });
  $('pause-resume').addEventListener('click', () => { audio.ui('click'); setPaused(false); });
  $('pause-restart').addEventListener('click', () => {
    audio.ui('click');
    pauseEl.classList.add('hidden');
    restartMatch(false);
  });
  $('pause-quit').addEventListener('click', () => { audio.ui('click'); goToMenu(); });
  $('btn-mute').addEventListener('click', toggleMute);
  $('over-again').addEventListener('click', () => {
    audio.ui('click');
    overEl.classList.add('hidden');
    audio.ui('start');
    restartMatch(true);
  });
  $('over-menu').addEventListener('click', () => { audio.ui('click'); goToMenu(); });
}

function toggleMute() {
  state.muted = !state.muted;
  document.body.classList.toggle('muted', state.muted);
  audio.setMuted(state.muted);
  $('btn-mute').setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
  $('btn-mute').title = state.muted ? 'Sound off (M)' : 'Sound on (M)';
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function drawScene() {
  if (!renderer) return;
  const drag = state.drag && state.drag.active
    ? {
        active: true,
        side: state.humanSide,
        fromId: state.drag.fromId,
        targetId: state.drag.targetId,
        gauge: state.drag.gauge,
        pointerWorld: state.drag.pointerWorld,
      }
    : null;
  renderer.draw(state.sim, {
    camera: state.camera,
    drag,
    hoverId: state.hoverId,
    director: state.mode === 'film' ? 1 : state.mode === 'attract' ? 0.65 : 0,
    parallax: state.parallax,
    bloom: state.mode === 'attract' ? 0.9 : 0.97,
    fade: 1.0,
  });
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (!renderer) return;
  if (!state.lastTs) state.lastTs = ts;
  let dt = (ts - state.lastTs) / 1000;
  state.lastTs = ts;
  state.now = ts;
  if (!(dt > 0)) dt = 0;
  const maxDt = state.mode === 'film' ? 0.52 : 0.22;
  if (dt > maxDt) dt = maxDt;
  resizeIfNeeded();

  if (state.mode === 'attract') {
    updateAttract(dt, ts);
  } else {
    updateMatch(dt, ts);
  }

  renderer.updateFx(dt);
  audio.update(dt, computeIntensity());

  if (state.mode === 'film') {
    updateFilmCamera(dt);
  } else if (state.mode === 'game' && state.baseCam) {
    const target = state.camTarget || state.baseCam;
    const k = 1 - Math.exp(-dt * 7);
    state.camera.scale += (target.scale - state.camera.scale) * k;
    state.camera.ox += (target.ox - state.camera.ox) * k;
    state.camera.oy += (target.oy - state.camera.oy) * k;
  }

  if (state.baseCam) {
    const b = state.baseCam;
    const c = state.camera;
    state.parallax = [
      ((b.ox - c.ox) / (state.W || 1)) * 5.5,
      ((b.oy - c.oy) / (state.H || 1)) * 5.5,
    ];
  }

  drawScene();

  if (state.mode !== 'attract') updateHud(dt, ts);

  if (!state.firstFrame) {
    state.firstFrame = true;
    if (loadingEl && !loadingEl.classList.contains('gone')) loadingEl.classList.add('gone');
  }
}

// ---------------------------------------------------------------------------
// Wire everything up
// ---------------------------------------------------------------------------
function bindEvents() {
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => { cancelDrag(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelDrag();
      state.lastTs = 0;
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'Escape') {
      if (state.drag && state.drag.active) {
        cancelDrag();
        return;
      }
      if (state.mode === 'game') {
        if (state.overShown) goToMenu();
        else setPaused(!state.paused);
      }
    } else if (e.code === 'Space') {
      if (state.mode === 'game') {
        e.preventDefault();
        setPaused(!state.paused);
      }
    } else if (e.key === 'm' || e.key === 'M') {
      toggleMute();
    }
  });
  window.addEventListener('resize', () => resizeIfNeeded());
  $('begin').addEventListener('click', () => beginFromMenu(false));
  $('watch').addEventListener('click', () => beginFromMenu(true));
  pauseActions();
  seedUI();

  // In match, buttons shouldn't swallow keyboard.
  [pauseEl, overEl, menuEl].forEach((el) => {
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
  });
}

function init() {
  bindEvents();
  refreshMenu();
  if (FILM) {
    state.settings.seed = FILM_PLAN.seed;
    startFilm();
  } else {
    startAttract();
  }
  state.lastTs = 0;
  requestAnimationFrame(frame);
}

init();
