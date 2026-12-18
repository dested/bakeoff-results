import { Sim, AGENT_W, MAX_ROWS, SPECIES } from './sim.js';
import { Sound } from './audio.js';
import { Gestures, TOOLS } from './gestures.js';
import { Film } from './film.js';

const params = new URLSearchParams(location.search);
const isFilm = params.get('film') === '1';
const canvas = document.getElementById('dish');
const ui = document.getElementById('ui');
const hint = document.getElementById('hint');

window.__slime = { agents: 0, species: 0 };

function fail(msg) {
  const el = document.getElementById('error');
  el.textContent = msg;
  el.hidden = false;
}

let sim;
const forced = Number(params.get('agents'));
const asked = forced > 0 ? Math.max(32, Math.min(MAX_ROWS, Math.round(forced / AGENT_W))) : 2048;
try { sim = new Sim(canvas, asked); } catch (e) { fail(e.message); throw e; }
// phones stay at about 1M
if (!(forced > 0) && matchMedia('(pointer: coarse)').matches) sim.rows = 512;

const sound = new Sound();
const gestures = new Gestures(sim, sound);

function size() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  const k = Math.min(1, Math.sqrt((2560 * 1440) / (w * h)));
  sim.resize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
}
size();
let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(size, 150); });

// ---------------------------------------------------------------- controls
let tool = 0;
const buttons = [...document.querySelectorAll('[data-tool]')];
function setTool(i) {
  tool = i;
  buttons.forEach(b => b.classList.toggle('on', Number(b.dataset.tool) === i));
}
setTool(0);
// the seed button wears the colour of the colony it will plant next
function tintSeed() {
  const c = SPECIES[gestures.nextSeed].col.map(v => Math.round(Math.pow(v, 0.6) * 255));
  buttons[2].querySelector('svg').style.color = `rgb(${c})`;
}
tintSeed();
let idleTimer = 0;
function wake() {
  ui.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => ui.classList.add('idle'), 2600);
}
buttons.forEach(b => b.addEventListener('click', () => { setTool(Number(b.dataset.tool)); sound.start(); wake(); }));
const muteBtn = document.getElementById('mute');
function toggleMute() {
  sound.start();
  sound.setMuted(!sound.muted);
  muteBtn.classList.toggle('off', sound.muted);
}
muteBtn.addEventListener('click', toggleMute);
document.getElementById('full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
});

const at = e => {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
};
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  sound.start();
  canvas.setPointerCapture(e.pointerId);
  // right button or shift always cuts
  const t = e.button === 2 || e.shiftKey ? 1 : e.button === 1 ? 3 : tool;
  const [x, y] = at(e);
  gestures.begin('p' + e.pointerId, t, x, y);
  tintSeed();
  hint.classList.add('gone');
  ui.classList.add('idle');
});
canvas.addEventListener('pointermove', e => {
  if (e.buttons) gestures.move('p' + e.pointerId, ...at(e));
  else if (e.pointerType === 'mouse') wake();
});
const release = e => { gestures.end('p' + e.pointerId); wake(); };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const n = Number(e.key);
  if (n >= 1 && n <= TOOLS.length) { setTool(n - 1); wake(); }
  else if (e.key === 'm') toggleMute();
  else if (e.key === 'h') ui.hidden = !ui.hidden;
  else if (e.key === 'f') document.getElementById('full').click();
  sound.start();
});
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 500); });

let film = null;
if (isFilm) {
  film = new Film(sim, gestures, setTool);
  document.body.classList.add('film');
  hint.classList.add('gone');
  sound.start();
  // keep asking; a browser that allows autoplay will say yes straight away
  const kick = setInterval(() => { sound.start(); if (sound.ctx?.state === 'running') clearInterval(kick); }, 250);
} else {
  wake();
  if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'drag to feed  ·  pick a tool below';
  setTimeout(() => hint.classList.add('gone'), 9000);
}

// ---------------------------------------------------------------- loop
// The governor: hold 60 fps by changing how many agents are simulated, never below a million.
const FLOOR = 512;          // rows of 2048 = 1,048,576 agents
const times = [];
const wanted = sim.rows;
let lastAdjust = 0, ceiling = sim.maxRows, goodRuns = 0, trial = null, holdOff = 0;
function govern(now, dt) {
  if (forced > 0) return;
  if (document.hidden || dt > 0.25) { times.length = 0; return; }
  times.push(dt);
  if (now - lastAdjust < 1500 || times.length < 40) return;
  const sorted = [...times].sort((a, b) => a - b);
  const p80 = sorted[Math.floor(sorted.length * 0.8)];
  times.length = 0;
  lastAdjust = now;
  if (trial) {
    // if halving the agents did not help, the agents were not the problem: take them back
    if (p80 > trial.p80 * 0.88) { sim.rows = trial.rows; ceiling = sim.maxRows; holdOff = now + 60000; }
    trial = null;
    return;
  }
  if (p80 > 0.0195) {
    goodRuns = 0;
    if (now < holdOff || sim.rows <= FLOOR) return;
    trial = { rows: sim.rows, p80 };
    ceiling = sim.rows - 128;
    sim.rows = Math.max(FLOOR, Math.round(sim.rows * 0.5 / 128) * 128);
  } else if (++goodRuns >= 3 && sim.rows < Math.min(wanted, ceiling)) {
    goodRuns = 0;
    sim.rows = Math.min(wanted, ceiling, sim.rows + 256);
  }
}

let last = performance.now();
let shown = 0;           // frames displayed
let acc = 0;
let dropClock = 2;
function frame(now) {
  requestAnimationFrame(frame);
  // (the first animation frame can be stamped earlier than the script that asked for it)
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  shown++;
  if (shown > 90) govern(now, dt);

  // open with a short time-lapse so the first thing seen is already grown
  let steps = 0;
  if (shown <= 40) steps = 5;
  else {
    acc += dt * 60;
    steps = Math.min(2, Math.round(acc));   // one step per frame at 60 Hz; keeps pace at 30 or 120 Hz
    acc = Math.max(-1, Math.min(1, acc - steps));
  }

  if (film) film.update(dt);

  // the dish feeds itself now and then, so it keeps reorganising for as long as it runs
  dropClock -= dt;
  if (dropClock <= 0 && shown > 40) {
    dropClock = 2.5 + Math.random() * 3;
    sim.drop = [0.08 + Math.random() * 0.84, 0.08 + Math.random() * 0.84, sim.fh * (0.008 + Math.random() * 0.014), 0.9];
  }

  gestures.frame(dt);
  for (let i = 0; i < steps; i++) sim.step();
  if (steps) gestures.settle();
  sim.render(Math.min(1, 0.4 + shown / 30));

  sim.pollStats();
  if (shown % 12 === 0) sim.requestStats();
  sound.update(sim.stats, gestures.energy);

  window.__slime.agents = sim.agents;
  window.__slime.species = sim.stats.ready ? sim.stats.alive : 4;
}
requestAnimationFrame(frame);
window.__slimeDebug = { sim, gestures, sound, get film() { return film; } };
