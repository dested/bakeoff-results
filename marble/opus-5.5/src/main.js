import { Sim } from './sim.js';
import { Bot } from './bot.js';
import { solve } from './solve.js';
import { View } from './render.js';
import { Sound } from './audio.js';
import { EDGE, STEP } from './rules.js';

const q = new URLSearchParams(location.search);
const FILM = q.get('film') === '1';
const FIXED = q.has('seed') ? Number(q.get('seed')) >>> 0 : null;
const FILM_SEED = 8;
const store = { get(k, d) { try { const v = localStorage.getItem('ting.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('ting.' + k, JSON.stringify(v)); } catch {} } };

window.__marble = {
  solve(seed, bounces = 300) { return solve(Number(seed) >>> 0, Number(bounces) || 300); },
  grab() { return new Promise((res) => grabs.push(res)); },
  get state() { return game && { seed: game.sim.seed, bounces: game.sim.bounces, score: game.sim.score, state: game.sim.state, audio: sound.ctx && sound.ctx.state, voices: sound.count || 0 }; },
};

const canvas = document.getElementById('c');
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
const grabs = [];
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const small = Math.min(screen.width, screen.height) < 700;
const quality = touch || small ? { dpr: Math.min(devicePixelRatio, 2), detail: 0.6, tex: 256, low: true } : { dpr: Math.min(devicePixelRatio, 2), detail: 1, tex: 512 };
if (FILM) document.body.classList.add('film');
let view;
try { view = new View(canvas, quality); }
catch (e) { document.body.innerHTML = '<p style="font:20px Georgia;padding:40px;color:#433">Ting needs WebGL2, which this browser could not start.</p>'; throw e; }
const sound = new Sound(FILM);

const $ = (id) => document.getElementById(id);
const hud = { score: $('score'), best: $('best'), streak: $('streak'), over: $('over'), hint: $('hint'), mute: $('mute') };
let best = store.get('best', 0);
const showBest = () => { hud.best.textContent = best > 0 ? best : ''; hud.best.style.display = best > 0 ? '' : 'none'; };
showBest();

// ---- input: the thumb drags, the mouse points, the keys nudge ----
const input = { target: 0, keys: 0, moved: false, any: false, mouse: false };
let lastX = null;
const span = () => (innerWidth > innerHeight ? innerWidth * 0.115 : innerWidth * 0.12);
let steerId = null;
addEventListener('pointerdown', (e) => {
  input.any = true; sound.unlock();
  if (steerId == null || e.pointerType === 'mouse') { steerId = e.pointerId; lastX = e.clientX; }
  if (e.pointerType === 'mouse') { input.mouse = true; input.target = (e.clientX - innerWidth / 2) / span(); }
  game && game.press();
}, { passive: true });
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { input.mouse = true; input.moved = true; input.target = (e.clientX - innerWidth / 2) / span(); return; }
  if (lastX == null || e.pointerId !== steerId) return;
  input.target += (e.clientX - lastX) / span(); lastX = e.clientX; input.moved = true;
  input.target = Math.max(-EDGE, Math.min(EDGE, input.target));
}, { passive: true });
const up = (e) => { if (e.pointerId === steerId) { lastX = null; steerId = null; } sound.unlock(); };
addEventListener('pointerup', up); addEventListener('pointercancel', (e) => { if (e.pointerId === steerId) { lastX = null; steerId = null; } }); addEventListener('touchend', () => sound.unlock());
addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.key === 'ArrowLeft' || e.key === 'a') input.keys = -1;
  else if (e.key === 'ArrowRight' || e.key === 'd') input.keys = 1;
  else if (e.key === 'm') toggleMute();
  else if (e.key === ' ' || e.key === 'Enter') game && game.press();
  input.any = true;
});
addEventListener('keyup', (e) => { if ((e.key === 'ArrowLeft' || e.key === 'a') && input.keys < 0) input.keys = 0; if ((e.key === 'ArrowRight' || e.key === 'd') && input.keys > 0) input.keys = 0; });
const toggleMute = () => { sound.setMuted(!sound.muted); store.set('muted', sound.muted); hud.mute.querySelector('.w').style.display = sound.muted ? 'none' : ''; hud.mute.querySelector('.x').style.display = sound.muted ? '' : 'none'; };
hud.mute.addEventListener('pointerdown', (e) => { e.stopPropagation(); toggleMute(); });
if (store.get('muted', false)) toggleMute();
addEventListener('contextmenu', (e) => e.preventDefault());

// ---- one run ----
class Game {
  constructor(seed, auto) {
    this.sim = new Sim(seed);
    this.bot = auto ? new Bot({ care: 1.15, smooth: true, greed: 0.5 }) : null;
    this.sim.hold(auto ? 3 : 1); if (auto) this.sim.go = true;
    this.idle = 0; this.deadAt = -1; this.newBest = false;
    view.reset(); sound.reset(this.sim);
    hud.over.classList.remove('on'); hud.score.textContent = '0';
  }
  press() {
    if (this.sim.state === 'hold') this.sim.go = true;
    else if (this.sim.state === 'dead' || (this.sim.state === 'fall' && this.sim.deadFor > 0.25)) restart();
  }
  target() {
    if (this.bot) return this.bot.target(this.sim);
    if (input.keys) input.target = Math.max(-EDGE, Math.min(EDGE, input.target + input.keys * 9 * STEP));
    return input.target;
  }
}
let game = null, seedCounter = store.get('runs', 0);
function nextSeed() { if (FIXED != null) return FIXED; seedCounter++; store.set('runs', seedCounter); return (Date.now() ^ (seedCounter * 2654435761)) >>> 0; }
function restart() { game = new Game(FILM ? (FIXED ?? FILM_SEED) : nextSeed(), FILM); if (!FILM && !touch) game.sim.go = true; }
restart();
if (!FILM) game.sim.go = false;

let streakShown = -1, shownScore = -1;
const pops = [];
function popup(text, gold, P) {
  const [x, y, ok] = view.project(P.x, P.y + 0.5, P.z); if (!ok) return;
  let d = pops.find((p) => !p.busy);
  if (!d) { if (pops.length > 12) return; d = { el: document.createElement('div') }; d.el.className = 'pop'; document.getElementById('hud').appendChild(d.el); pops.push(d); }
  d.busy = true; d.el.textContent = text; d.el.classList.toggle('g', gold);
  d.el.style.left = x + 'px'; d.el.style.top = y + 'px';
  d.el.classList.remove('go'); void d.el.offsetWidth; d.el.classList.add('go');
  setTimeout(() => (d.busy = false), 700);
}
function handle(e) {
  const sim = game.sim;
  view.event(e, sim); sound.event(e, sim);
  if (e.type === 'idle' && !FILM) { game.idle++; hud.hint.classList.toggle('on', game.idle >= 1 && !input.moved); if (game.idle >= 3) sim.go = true; }
  if (e.type === 'land' && !e.first) { hud.score.classList.add('pop'); hud.score.classList.toggle('gold', e.grade === 'centre'); setTimeout(() => hud.score.classList.remove('pop'), 110); if (navigator.vibrate && !FILM) try { navigator.vibrate(e.grade === 'centre' ? 12 : 6); } catch {} }
  if (e.type === 'land' && e.first) hud.hint.classList.remove('on');
  if (!FILM || true) {
    if (e.type === 'land' && e.gain > 1) popup('+' + e.gain, e.grade === 'centre', sim.pos({}));
    else if (e.type === 'hoop') popup('+5', true, sim.pos({}));
    else if (e.type === 'near') popup('+2', false, sim.pos({}));
  }
  if (e.type === 'die') { if (navigator.vibrate && !FILM) try { navigator.vibrate(40); } catch {} }
  if (e.type === 'splash' || (e.type === 'die')) {
    if (sim.score > best) { best = sim.score; store.set('best', best); game.newBest = true; }
  }
  if (e.type === 'splash') {
    hud.over.querySelector('.big').textContent = sim.score;
    hud.over.querySelector('.new').textContent = game.newBest ? 'BEST' : '';
    hud.over.classList.add('on'); showBest();
    if (FILM) setTimeout(restart, 900);
  }
}

const born = performance.now();
let last = performance.now(), acc = 0, ft = 1 / 60, scale = 1, lastScale = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  const sim = game.sim;
  // keep the game clock in step with the sound clock so bounces land on the music
  // a moment of slow motion as you go over the edge, so you can see what happened
  acc += dt * (sim.state === 'fall' && sim.deadFor < 0.5 ? 0.4 : 1);
  while (acc >= STEP) {
    acc -= STEP;
    sim.step(game.target());
    if (sim.events.length) { for (const e of sim.events) handle(e); sim.events.length = 0; }
    if (sim.state === 'dead' && game.deadAt < 0) game.deadAt = now;
  }
  sound.frame(sim, dt);
  const locked = !!sound.ctx && sound.ctx.state !== 'running' && !sound.muted;
  if (locked !== hud.locked) { hud.locked = locked; hud.mute.classList.toggle('locked', locked); }
  if (sim.score !== shownScore) { shownScore = sim.score; hud.score.textContent = sim.score; }
  const st = Math.min(sim.streak, 8);
  if (st !== streakShown) { streakShown = st; hud.streak.innerHTML = '<i></i>'.repeat(st); }
  // keep the frame rate up by trading resolution
  ft = ft * 0.95 + dt * 0.05;
  if (now - lastScale > 1500 && now - born > 2500) {
    const floor = FILM ? 0.7 : 0.5;
    if (ft > 0.028 && scale > floor) { scale = Math.max(floor, scale - 0.1); lastScale = now; view.renderer.setPixelRatio(quality.dpr * scale); view.size = [0, 0]; }
    else if (ft < 0.019 && scale < 1) { scale = Math.min(1, scale + 0.1); lastScale = now; view.renderer.setPixelRatio(quality.dpr * scale); view.size = [0, 0]; }
  }
  view.resize(innerWidth, innerHeight);
  view.frame(sim, dt, sim.beat);
  if (grabs.length) { const url = canvas.toDataURL('image/jpeg', 0.9); for (const g of grabs.splice(0)) g(url); }
}
requestAnimationFrame(frame);
