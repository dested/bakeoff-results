import { createGame, step, reset, RESTART_DELAY } from './game.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { solve, botInput, makeBot } from './bot.js';
import { clamp, R } from './core.js';

const params = new URLSearchParams(location.search);
const film = params.has('film') && params.get('film') !== '0';
const seedArg = params.get('seed');
const FILM_SEED = 4711;

const canvas = document.getElementById('c');
const renderer = createRenderer(canvas);
let seed = seedArg !== null && seedArg !== '' ? Number(seedArg) : (film ? FILM_SEED : (Math.random() * 1e9) | 0);
if (!Number.isFinite(seed)) seed = 1;

const g = createGame(seed, { headless: false });
const bot = makeBot();
const audio = createAudio(seed);

let best = 0;
try { best = Number(localStorage.getItem('marble.best.v1')) || 0; } catch (e) {}
g.best = best;

// --------------------------------------------------------------------- input
const steer = { v: 0, key: 0, touch: false, tx: 0, mx: 0, hasMouse: false };

function marbleScreenX() {
  return (g.m.x - g.camX) * renderer.scale;
}

window.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (e.pointerType === 'touch') { steer.touch = true; steer.tx = e.clientX; }
  else steer.hasMouse = true;
  if (!g.alive) restart();
}, { passive: true });

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    if (steer.touch) steer.v = clamp((e.clientX - steer.tx) / 70, -1, 1);
  } else {
    steer.hasMouse = true;
    steer.mx = e.clientX;
  }
}, { passive: true });

window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') { steer.touch = false; steer.v = 0; }
}, { passive: true });
window.addEventListener('pointercancel', () => { steer.touch = false; steer.v = 0; }, { passive: true });

window.addEventListener('keydown', (e) => {
  audio.ensure();
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') steer.key = -1;
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') steer.key = 1;
  else if (k === ' ') { if (!g.alive) restart(); }
  if (k.startsWith('Arrow')) e.preventDefault();
}, { passive: false });
window.addEventListener('keyup', (e) => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') { if (steer.key < 0) steer.key = 0; }
  if (k === 'ArrowRight' || k === 'd' || k === 'D') { if (steer.key > 0) steer.key = 0; }
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

function humanInput() {
  if (steer.key !== 0) return steer.key;
  if (steer.touch) return steer.v;
  if (steer.hasMouse) return clamp((steer.mx - marbleScreenX()) / 115, -1, 1);
  return 0;
}

function restart() {
  reset(g, seed);
  g.best = best;
  audio.reseed(seed);
  audio.revive();
}

// ------------------------------------------------------------------- plumbing
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  renderer.resize(w, h, dpr, g.world.decorSeed);
  g.viewW = w / renderer.scale;
  g.viewH = h / renderer.scale;
}
window.addEventListener('resize', resize);
resize();

function drainEvents() {
  const ev = g.events;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.t === 'bounce') audio.bounce(e.power, g.bounces);
    else if (e.t === 'bead') audio.bead(e.n);
    else if (e.t === 'edge') audio.edge();
    else if (e.t === 'near') audio.near();
    else if (e.t === 'scrape') audio.scrape(e.power);
    else if (e.t === 'death') audio.death(e.reason);
  }
  ev.length = 0;
}

const DT = 1 / 120;
let acc = 0;
let last = performance.now();
let clock = 0;

function update(dt) {
  clock += dt;
  const b0 = g.bounces;
  if (g.alive) {
    const input = film ? botInput(g, bot) : humanInput();
    step(g, input, dt);
    if (g.score > g.best) { g.best = g.score; }
    drainEvents();
  } else {
    g.deadT += dt;
    if (g.score > best) { best = g.score; try { localStorage.setItem('marble.best.v1', String(best)); } catch (e) {} }
    g.best = best;
    drainEvents();
    if (g.deadT > RESTART_DELAY) restart();
  }
  if (g.bounces !== b0) g.ringT = 0;
  g.ringT = Math.min(1, (g.ringT === undefined ? 1 : g.ringT) + dt * 2.6);
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  let guard = 0;
  while (acc >= DT && guard++ < 40) {
    update(DT);
    acc -= DT;
  }
  if (acc > DT) acc = 0;
  renderer.draw(g, clock);
}

// --------------------------------------------------------------------- start
audio.ensure();
// keep nudging the context until the browser lets it run (film mode has no gesture)
const wake = setInterval(() => {
  audio.ensure();
  if (audio.state === 'running') clearInterval(wake);
}, 700);
setTimeout(() => clearInterval(wake), 20000);
document.addEventListener('visibilitychange', () => { last = performance.now(); acc = 0; });

window.__marble = {
  solve,
  version: 1,
  get game() { return g; },
  get film() { return film; },
  seed: () => seed,
  restart: (s) => { seed = s >>> 0 || seed; restart(); },
  renderer,
  audio,
};

requestAnimationFrame((t) => { last = t; frame(t); });