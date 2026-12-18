// main.js — the browser app: loop, HUD, mouse, URL parameters, window.__ants
import { Colony, CFG, M_WALK, M_SCENT, M_CONFORM, M_RANDOM, M_HOLD } from './sim.js';
import { Renderer, MODE_COLOR, MODE_NAME } from './render.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FILM_SEED = 7;
const film = params.get('film') === '1';
const int = (k, d) => { const v = parseInt(params.get(k)); return Number.isFinite(v) ? v : d; };
const sp = params.get('speed');
let seed = int('seed', film ? FILM_SEED : 1);
let ants0 = Math.max(0, Math.min(600, int('ants', CFG.defaultAnts)));
const SPEEDS = [1, 2, 5, 10, 20, 'max'];
let speed = sp === 'max' ? 'max' : (sp ? Math.max(0.1, parseFloat(sp) || 1) : (film ? 1 : 1));
const opts = { intent: params.get('arrows') !== '0', trail: params.get('trail') !== '0', scent: params.get('scent') === '1', film };

const canvas = $('c');
const renderer = new Renderer(canvas);
const sound = new Sound();
let col = new Colony({ seed, ants: ants0 });
window.__ants = { seed, time: 0, through: 0, done: false, speed, ants: ants0 };

function restart(newSeed) {
  if (newSeed) seed = (Math.random() * 1e9) >>> 0 || 1;
  col = new Colony({ seed, ants: ants0 });
  $('seed').value = seed;
  $('ants').value = ants0; $('antsLabel').textContent = ants0;
}
function setSpeed(v) {
  speed = v;
  for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', b.dataset.speed === String(v));
}
setSpeed(speed);
$('seed').value = seed; $('ants').value = ants0; $('antsLabel').textContent = ants0;
if (film) document.body.classList.add('film');

for (const b of document.querySelectorAll('[data-speed]')) b.addEventListener('click', () => setSpeed(b.dataset.speed === 'max' ? 'max' : parseFloat(b.dataset.speed)));
$('new').addEventListener('click', () => restart(true));
$('again').addEventListener('click', () => restart(false));
$('seed').addEventListener('change', () => { seed = parseInt($('seed').value) || 1; restart(false); });
$('ants').addEventListener('input', () => { ants0 = +$('ants').value; $('antsLabel').textContent = ants0; col.setAntCount(ants0); });
$('sound').addEventListener('change', () => { sound.on = $('sound').checked; if (sound.on) sound.start(); else if (sound.ready) sound.master.gain.value = 0; });
if (sound.on && sound.ready) sound.master.gain.value = 0.9;
$('sound').checked = true;
for (const [id, key] of [['arrows', 'intent'], ['trail', 'trail'], ['scent', 'scent']]) {
  $(id).checked = opts[key];
  $(id).addEventListener('change', () => { opts[key] = $(id).checked; });
}
$('zoom').addEventListener('click', () => { renderer.follow = !renderer.follow; renderer.zoom = renderer.follow ? 2.2 : 1; $('zoom').classList.toggle('on', renderer.follow); });
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') return;
  const k = e.key;
  if (k >= '1' && k <= '6') setSpeed(SPEEDS[+k - 1]);
  else if (k === 'r') restart(e.shiftKey ? false : true);
  else if (k === 'R') restart(false);
  else if (k === 'a') { opts.intent = !opts.intent; $('arrows').checked = opts.intent; }
  else if (k === 't') { opts.trail = !opts.trail; $('trail').checked = opts.trail; }
  else if (k === 's') { opts.scent = !opts.scent; $('scent').checked = opts.scent; }
  else if (k === 'z') $('zoom').click();
  else if (k === 'm') $('sound').click();
  else if (k === 'h') $('help').classList.toggle('hide');
});
window.addEventListener('resize', () => renderer.resize());
// mouse: left adds ants, right removes them
let dragging = 0, lastDrop = 0;
const place = (e) => {
  const now = performance.now(); if (now - lastDrop < 70) return; lastDrop = now;
  const w = renderer.toWorld(e.clientX, e.clientY);
  if (w.x < 0 || w.x > 48 || w.y < 0 || w.y > 27) return;
  if (dragging === 1) { col.addAnts(w.x, w.y, 1); ants0 = col.ants.length; } else if (dragging === 2) { col.removeAnts(w.x, w.y, 0.9); ants0 = col.ants.length; }
  $('ants').value = ants0; $('antsLabel').textContent = ants0;
};
canvas.addEventListener('pointerdown', (e) => { dragging = e.button === 2 ? 2 : 1; canvas.setPointerCapture(e.pointerId); place(e); sound.start(); });
canvas.addEventListener('pointermove', (e) => { renderer.mouse = { x: e.offsetX, y: e.offsetY }; renderer.tool = (e.buttons & 2) ? 'remove' : 'add'; if (dragging) place(e); });
canvas.addEventListener('pointerup', () => { dragging = 0; });
canvas.addEventListener('pointerleave', () => { renderer.mouse = null; dragging = 0; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerdown', () => sound.start());
sound.start(); setInterval(() => { if (sound.ctx && sound.ctx.state === 'suspended') sound.start(); }, 700);

// ---- main loop
let last = performance.now(), fps = 60, hudAcc = 0, lastThrough = 0;
const fmt = (t) => { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; };
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000); last = now;
  fps = fps * 0.95 + (1 / Math.max(dtReal, 1e-3)) * 0.05;
  if (speed === 'max') { const t0 = performance.now(); while (performance.now() - t0 < 22) col.step(0.25); }
  else col.step(dtReal * speed);
  if (col.through !== lastThrough) { sound.chime(col.through); lastThrough = col.through; }
  if (col.events.length) { for (const ev of col.events) if (ev.type === 'arrived') sound.chime(3); col.events.length = 0; }
  for (const h of col.hits) if (col.time - h.t < dtReal * (speed === 'max' ? 1e9 : speed) + 0.02) sound.hit(h.v);
  if (col.hits.length > 200) col.hits.splice(0, col.hits.length - 200);
  if (renderer.follow) { renderer.vcx += (col.x - renderer.vcx) * 0.08; renderer.vcy += (col.y - renderer.vcy) * 0.08; }
  renderer.draw(col, opts, now / 1000);
  const c = col.counts();
  sound.update(col, dtReal, c.pulling);
  // HUD
  hudAcc += dtReal;
  if (hudAcc > 0.1 || speed === 'max') {
    hudAcc = 0;
    $('time').textContent = fmt(col.time); $('slits').textContent = `${col.through} / 2`; $('seedLabel').textContent = seed;
    $('speedLabel').textContent = speed === 'max' ? `max (${Math.round(fps)} fps)` : `${speed}×`;
    $('nAnts').textContent = col.ants.length;
    $('jam').textContent = col.arrived ? 'home' : (Math.hypot(col.vx, col.vy) < 0.08 && col.contacts.length ? 'jammed' : 'moving');
    $('jam').className = col.arrived ? 'home' : (Math.hypot(col.vx, col.vy) < 0.08 && col.contacts.length ? 'jam' : 'move');
    for (const [id, m] of [['nScent', M_SCENT], ['nConform', M_CONFORM], ['nRandom', M_RANDOM], ['nHold', M_HOLD], ['nWalk', M_WALK]]) $(id).textContent = c[['walk', 'scent', 'conform', 'random', 'hold'][m]];
  }
  const A = window.__ants;
  A.seed = seed; A.time = col.time; A.through = col.through; A.done = col.done; A.speed = speed; A.ants = col.ants.length; A.arrived = col.arrived;
  A.audio = sound.ctx ? sound.ctx.state : 'off';
  A.slitTimes = col.tThrough.slice(); A.x = col.x; A.y = col.y; A.angle = col.a; A.counts = c;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
