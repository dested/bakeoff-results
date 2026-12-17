// Bootstrap: canvas sizing, fixed-step loop, input, film mode, and the
// deterministic window.__td API required by the task contract.

import { WORLD, SPOTS, TOWERS, TOWER_IDS, ENEMIES, FINAL_WAVE, PREP_TIME } from './data.js';
import {
  createGame, step, play, cmdBuild, cmdUpgrade, cmdSell, cmdEarly,
  spotAt, towerAt, spotTaken, snapshotForUndo, restoreUndo,
} from './sim.js';
import { createRenderer } from './render.js';
import { createUI } from './ui.js';
import { initAudio, resumeAudio, setMuted, isMuted, playEvents, sfx } from './audio.js';

const DT = 1 / 60;

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);

let seed = 1;
let g = createGame(seed);
let paused = false;
let speed = 1;
let started = false;
let helpVisible = false;
let endShown = false;
let hoverSpot = null;
let hoverValid = false;
let undoStack = [];
let lastWave = 0;
let acc = 0;
let lastFrame = performance.now();
const film = new URLSearchParams(location.search).has('film');

// ---------------------------------------------------------------- ui wiring
const ui = createUI({
  onArm(id) {
    ui.setArmed(id);
    canvas.style.cursor = id ? 'crosshair' : 'default';
    if (id) { ui.selectTower(null); }
  },
  onUpgrade(towerId, upgId) {
    const t = g.towers.find(x => x.id === towerId);
    if (!t) return;
    tryCmd(() => cmdUpgrade(g, t, upgId));
  },
  onSell(towerId) {
    const t = g.towers.find(x => x.id === towerId);
    if (!t) return;
    tryCmd(() => cmdSell(g, t));
    ui.selectTower(null);
  },
  onEarly() {
    const r = cmdEarly(g);
    if (r.ok) sfx.early();
  },
  onUndo() {
    if (!undoStack.length) return;
    if (g.phase !== 'prep' && !paused) return;
    restoreUndo(g, undoStack.pop());
    ui.selectTower(null);
  },
  onPause() { togglePause(); },
  onSpeed(n) { speed = n; ui.setSpeed(n); },
  onMute() { setMuted(!isMuted()); ui.setMuted(isMuted()); },
  onHelp() { helpVisible = !helpVisible; ui.setHelpVisible(helpVisible); },
  onStart() {
    started = true;
    initAudio();
    resumeAudio();
    ui.hideTitle();
  },
  onRestart() {
    if (film) { location.reload(); return; }
    newGame(Math.floor(Math.random() * 2 ** 31));
  },
});

function tryCmd(fn) {
  const snap = snapshotForUndo(g);
  const r = fn();
  if (!r || !r.ok) return r;
  undoStack.push(snap);
  if (undoStack.length > 40) undoStack.shift();
  return r;
}

function togglePause() {
  paused = !paused;
  ui.setPaused(paused);
}

function newGame(s) {
  seed = s;
  g = createGame(seed);
  undoStack = [];
  lastWave = 0;
  endShown = false;
  paused = false;
  ui.setPaused(false);
  ui.setArmed(null);
  ui.selectTower(null);
  document.getElementById('end-overlay').classList.add('hidden');
  canvas.style.cursor = 'default';
}

// ---------------------------------------------------------------- input
function fit() {
  renderer.resize(window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1));
}
window.addEventListener('resize', fit);
fit();

let mouseWorld = { x: -999, y: -999 };
canvas.addEventListener('mousemove', e => {
  mouseWorld = renderer.toWorld(e.clientX, e.clientY);
});

function refreshHover() {
  const armed = ui.getArmed();
  if (armed) {
    const si = spotAt(g, mouseWorld.x, mouseWorld.y);
    hoverSpot = si >= 0 ? si : null;
    hoverValid = hoverSpot !== null && !spotTaken(g, hoverSpot) && g.gold >= TOWERS[armed].cost;
  } else {
    hoverSpot = null;
  }
}

canvas.addEventListener('click', e => {
  if (!started) return;
  resumeAudio();
  const w = renderer.toWorld(e.clientX, e.clientY);
  const armed = ui.getArmed();
  if (armed) {
    const si = spotAt(g, w.x, w.y);
    if (si >= 0 && !spotTaken(g, si) && g.gold >= TOWERS[armed].cost) {
      tryCmd(() => cmdBuild(g, armed, si));
      return;
    }
  }
  const t = towerAt(g, w.x, w.y);
  ui.selectTower(t || null);
});

canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  ui.setArmed(null);
  ui.selectTower(null);
  canvas.style.cursor = 'default';
});

window.addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.code;
  if (!started) {
    if (k === 'Enter' || k === 'Space') { e.preventDefault(); handlersStart(); }
    return;
  }
  if (k === 'Space') { e.preventDefault(); togglePause(); }
  else if (k >= 'Digit1' && k <= 'Digit8') {
    const id = TOWER_IDS[Number(k.slice(5)) - 1];
    if (id) { ui.setArmed(ui.getArmed() === id ? null : id); canvas.style.cursor = ui.getArmed() ? 'crosshair' : 'default'; }
  }
  else if (k === 'KeyF') { speed = speed === 3 ? 1 : speed + 1; ui.setSpeed(speed); }
  else if (k === 'KeyU') { if (undoStack.length && (g.phase === 'prep' || paused)) restoreUndo(g, undoStack.pop()), ui.selectTower(null); }
  else if (k === 'Enter') { const r = cmdEarly(g); if (r.ok) sfx.early(); }
  else if (k === 'KeyH') { helpVisible = !helpVisible; ui.setHelpVisible(helpVisible); }
  else if (k === 'KeyM') { setMuted(!isMuted()); ui.setMuted(isMuted()); }
  else if (k === 'Escape') {
    if (helpVisible) { helpVisible = false; ui.setHelpVisible(false); }
    else { ui.setArmed(null); ui.selectTower(null); canvas.style.cursor = 'default'; }
  }
});

function handlersStart() { initAudio(); resumeAudio(); started = true; ui.hideTitle(); }

// ---------------------------------------------------------------- loop
function drainEvents() {
  if (!g.events.length) return;
  const evts = g.events.splice(0, g.events.length);
  renderer.feed(evts);
  ui.feed(evts, g);
  playEvents(evts);
}

function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  if (started && !paused && !helpVisible && g.phase !== 'won' && g.phase !== 'lost') {
    acc += realDt * speed;
    let iter = 0;
    while (acc >= DT && iter < 12) { step(g, DT); acc -= DT; iter++; }
    if (iter >= 12) acc = 0;
  }

  drainEvents();

  if (g.wave !== lastWave) { undoStack = []; lastWave = g.wave; }

  if ((g.phase === 'won' || g.phase === 'lost') && !endShown) {
    endShown = true;
    ui.showEnd(g, g.phase === 'won');
  }

  refreshHover();
  renderer.draw(g, {
    armed: ui.getArmed(),
    selected: ui.getSelected(),
    hoverSpot,
    hoverValid,
    paused,
  });
  ui.tick(g, { armed: ui.getArmed(), paused, film });
}

// ---------------------------------------------------------------- film mode
async function startFilm() {
  document.body.classList.add('film');
  ui.hideTitle();
  started = true;
  try {
    const res = await fetch('win.json');
    const data = await res.json();
    seed = data.seed || 1;
    g = createGame(seed);
    g.autoOrders = data.orders || [];
  } catch {
    g = createGame(1);
    g.autoOrders = [];
  }
  // fast-forward (headless, no rendering) to the wave-10 prep so the film
  // opens on the first Blightlord fight instead of ten quiet waves
  let guard = 0;
  while (guard++ < 60 * 60 * 30) {
    if (g.wave === 9 && g.phase === 'prep' && g.prepT < PREP_TIME - 0.4) break;
    if (g.phase === 'lost' || g.phase === 'won') break;
    step(g, DT);
    if (g.events.length) g.events.length = 0;
  }
  if (g.phase === 'prep') g.prepT = Math.min(g.prepT, 3);
  speed = 2;
  ui.setSpeed(2);
  initAudio();
  resumeAudio(); // best effort: browsers may keep it suspended until a gesture
}

// ---------------------------------------------------------------- boot
const params = new URLSearchParams(location.search);
if (!film) seed = Number(params.get('seed')) || 1;
if (film) startFilm();
requestAnimationFrame(frame);

// ---------------------------------------------------------------- contract API
window.__td = {
  towers: Object.fromEntries(TOWER_IDS.map(id => [id, {
    id, name: TOWERS[id].name, cost: TOWERS[id].cost, role: TOWERS[id].role,
  }])),
  spots: SPOTS.map(s => ({ x: s.x, y: s.y })),
  play,
  get game() { return g; },
  version: 1,
};