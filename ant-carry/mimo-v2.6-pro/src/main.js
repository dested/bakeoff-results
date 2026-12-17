// Boot, URL params, UI, main loop.

import { Sim } from './sim.js';
import { Renderer } from './render.js';
import { AudioEngine } from './audio.js';
import { ANT } from './ants.js';

const params = new URLSearchParams(location.search);
const filmMode = params.get('film') === '1';
const seedParam = params.get('seed');
const speedParam = params.get('speed');

let seed = seedParam !== null ? (parseInt(seedParam, 10) >>> 0) : (filmMode ? 3 : ((Math.random() * 1e9) >>> 0));

const canvas = document.getElementById('c');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();

if (filmMode) document.body.classList.add('film');

let sim = new Sim(seed, { ants: 84 });
let paused = false;
let speed = 1;                 // sim seconds per real second
let speedIndex = 1;
const SPEEDS = [0.25, 1, 2, 5, 10, 20, 60];

function setSpeedIndex(i) {
  speedIndex = Math.max(0, Math.min(SPEEDS.length - 1, i));
  speed = SPEEDS[speedIndex];
  const el = document.getElementById('st-speed');
  if (el) el.textContent = (speed >= 1 ? speed : speed) + '×';
  const range = document.getElementById('r-speed');
  if (range) range.value = String(Math.min(5, speedIndex));
}

if (speedParam === 'max') {
  speed = Infinity;
  const el = document.getElementById('st-speed');
  if (el) el.textContent = 'max';
} else if (speedParam !== null) {
  const v = parseFloat(speedParam);
  if (Number.isFinite(v) && v > 0) {
    speed = v;
    const el = document.getElementById('st-speed');
    if (el) el.textContent = v + '×';
    speedIndex = SPEEDS.indexOf(v) >= 0 ? SPEEDS.indexOf(v) : 1;
  }
} else {
  setSpeedIndex(filmMode ? 2 : 1);
}

if (filmMode) {
  // film: fixed seed 3 (~85 s at 1x), 60 s story, sound on, no UI
  if (speedParam === null) {
    speed = 1.7;
    const el = document.getElementById('st-speed');
    if (el) el.textContent = '1.7×';
  }
}

// live status object for judges / automation
window.__ants = {
  seed: sim.seed,
  time: 0,
  through: 0,
  done: false,
};

function restart(newSeed = null) {
  if (newSeed !== null) seed = newSeed >>> 0;
  sim = new Sim(seed, { ants: parseInt(document.getElementById('r-ants')?.value || '84', 10) });
  window.__ants.seed = seed;
  window.__ants.time = 0;
  window.__ants.through = 0;
  window.__ants.done = false;
  audio.lastThrough = 0;
}

// ---------- UI wiring ----------
const $ = (id) => document.getElementById(id);

function uiUpdate() {
  if (!$('st-seed')) return;
  $('st-seed').textContent = String(sim.seed);
  $('st-time').textContent = sim.time.toFixed(1) + 's';
  $('st-through').textContent = sim.through + ' / 2';
  $('st-ants').textContent = String(sim.ants.length);
  $('st-state').textContent = paused ? 'paused' : (sim.done ? 'through!' : 'working');
  $('r-ants').value = String(sim.ants.length);
}

if ($('b-pause')) $('b-pause').addEventListener('click', () => {
  paused = !paused;
  $('b-pause').textContent = paused ? 'Resume' : 'Pause';
});
if ($('b-restart')) $('b-restart').addEventListener('click', () => restart());
if ($('b-new')) $('b-new').addEventListener('click', () => restart((Math.random() * 1e9) >>> 0));
if ($('b-mute')) $('b-mute').addEventListener('click', () => {
  const on = !(audio.enabled && audio.started && audio.ctx && audio.ctx.state === 'running' && $('b-mute').classList.contains('active'));
  if (on) { audio.start(); audio.setEnabled(true); $('b-mute').classList.add('active'); }
  else { audio.setEnabled(false); $('b-mute').classList.remove('active'); }
});
if ($('r-speed')) $('r-speed').addEventListener('input', (e) => {
  setSpeedIndex(parseInt(e.target.value, 10));
});
if ($('r-ants')) $('r-ants').addEventListener('input', (e) => {
  sim.setAntCount(parseInt(e.target.value, 10));
});
if ($('b-plus')) $('b-plus').addEventListener('click', () => sim.setAntCount(sim.ants.length + 10));
if ($('b-minus')) $('b-minus').addEventListener('click', () => sim.setAntCount(sim.ants.length - 10));
if ($('b-vectors')) $('b-vectors').addEventListener('click', () => {
  renderer.showVectors = !renderer.showVectors;
  $('b-vectors').classList.toggle('active', renderer.showVectors);
});
if ($('b-scent')) $('b-scent').addEventListener('click', () => {
  renderer.showScent = !renderer.showScent;
  $('b-scent').classList.toggle('active', renderer.showScent);
});

canvas.addEventListener('mousedown', (e) => {
  audio.start();
  const [wx, wy] = renderer.toWorld(e.clientX, e.clientY);
  if (e.shiftKey || e.button === 2) {
    sim.removeNearestAnt(wx, wy);
  } else {
    sim.addAntAtRandom(wx, wy);
  }
  e.preventDefault();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    paused = !paused;
    if ($('b-pause')) $('b-pause').textContent = paused ? 'Resume' : 'Pause';
    e.preventDefault();
  } else if (e.key === 'n' || e.key === 'N') {
    restart((Math.random() * 1e9) >>> 0);
  } else if (e.key === 'r' || e.key === 'R') {
    restart();
  } else if (e.key === '+' || e.key === '=') {
    sim.setAntCount(sim.ants.length + 10);
  } else if (e.key === '-' || e.key === '_') {
    sim.setAntCount(sim.ants.length - 10);
  } else if (e.key === 'm' || e.key === 'M') {
    if ($('b-mute')) $('b-mute').click();
  }
});

window.addEventListener('pointerdown', () => audio.start(), { once: false });
window.addEventListener('resize', () => renderer.resize());
renderer.resize();

// ---------- main loop ----------
const FIXED_DT = 1 / 60;
let acc = 0;
let lastT = performance.now();
let filmStart = lastT;
let frames = 0;

function frame(now) {
  const wallDt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;

  if (!paused) {
    if (speed === Infinity) {
      // as fast as possible: spend a slice of the frame budget stepping
      const t0 = performance.now();
      let steps = 0;
      while (performance.now() - t0 < 12 && steps < 2000) {
        sim.step(FIXED_DT);
        steps++;
      }
    } else {
      acc += wallDt * speed;
      let steps = 0;
      while (acc >= FIXED_DT && steps < 400) {
        sim.step(FIXED_DT);
        acc -= FIXED_DT;
        steps++;
      }
      if (steps === 400) acc = 0;
    }
    audio.update(sim, wallDt);
  }

  renderer.draw(sim);
  if ((frames++ & 15) === 0) uiUpdate();

  if (filmMode) {
    // 60 s film: fade to black over the last 5 s
    const real = (now - filmStart) / 1000;
    const fadeEl = $('fade');
    if (fadeEl) fadeEl.style.opacity = String(Math.max(0, Math.min(1, (real - 55) / 5)));
  }

  window.__ants.seed = sim.seed;
  window.__ants.time = sim.time;
  window.__ants.through = sim.through;
  window.__ants.done = sim.done;
  window.__ants.load = {
    x: +sim.load.x.toFixed(2), y: +sim.load.y.toFixed(2),
    ang: +(sim.load.a * 180 / Math.PI).toFixed(2),
    v: +Math.hypot(sim.load.vx, sim.load.vy).toFixed(2),
    w: +sim.load.va.toFixed(3),
  };
  let np = 0, ns = 0, nr = 0;
  for (const a of sim.ants) {
    if (a.state === 'pull') np++; else if (a.state === 'rest') nr++; else ns++;
  }
  window.__ants.ants = { total: sim.ants.length, pull: np, search: ns, rest: nr };
  window.__ants.contactDepth = +(sim.lastContactMag || 0).toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// start sound right away (film must have sound without interaction)
audio.start();
if ($('b-mute') && (filmMode || true)) {
  // reflect audio state optimistically
  $('b-mute')?.classList.add('active');
}

// expose for debugging / automation
window.__sim = sim;
window.__restart = restart;
