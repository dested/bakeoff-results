import { Sim } from './sim.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';

const qs = new URLSearchParams(location.search);
const film = qs.has('film');
const DT = 1 / 120;
const MAX_STEPS = 700;

let seed = parseInt(qs.get('seed'), 10);
if (!Number.isFinite(seed) || seed < 1) seed = 1 + Math.floor(Math.random() * 99999);

const canvas = document.getElementById('scene');
const renderer = new Renderer(canvas);
const audio = new Audio();

let antCount = parseInt(qs.get('ants'), 10);
if (!Number.isFinite(antCount) || antCount < 10) antCount = 200;
antCount = Math.min(500, Math.max(10, antCount));

let sim = new Sim({ seed, antCount });

let speedParam = qs.get('speed');
let speedNum;
if (speedParam === 'max') speedNum = 100000;
else {
  speedNum = parseFloat(speedParam);
  if (!Number.isFinite(speedNum) || speedNum <= 0) speedNum = film ? 6 : 1;
}

let paused = false;
let acc = 0;
let lastT = performance.now();
let filmElapsed = 0;
let filmWaiting = false;
let filmTimer = 0;

const $ = (id) => document.getElementById(id);

function newSeed() { return 1 + Math.floor(Math.random() * 99999); }

function setSpeed(v) {
  if (v === 'max') speedNum = 100000;
  else speedNum = parseFloat(v);
  document.querySelectorAll('.speed').forEach((b) => b.classList.toggle('active', b.dataset.speed === String(v)));
}

function updateSeedField() { const el = $('seed'); if (el) el.value = String(seed); }

function restart(newS) {
  if (newS) seed = newSeed();
  sim.reset(seed, antCount);
  acc = 0;
  audio.resetEvents();
  filmElapsed = 0; filmWaiting = false; filmTimer = 0;
  updateSeedField();
  updateFilmOverlay();
}

function fitCanvas() {
  if (film) {
    renderer.dpr = 1;
    renderer.resize(1920, 1080);
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.objectFit = 'contain';
  } else {
    renderer.dpr = window.devicePixelRatio || 1;
    const stage = $('stage');
    renderer.resize(stage.clientWidth, stage.clientHeight);
    canvas.style.width = '';
    canvas.style.height = '';
    canvas.style.objectFit = '';
  }
}

function updateFilmOverlay() {
  if (!film) return;
  const ov = $('film-overlay');
  if (!ov) return;
  const s = ov.querySelector('.f-seed'); if (s) s.textContent = 'seed ' + seed;
  const t = ov.querySelector('.f-time'); if (t) t.textContent = sim.time.toFixed(0) + 's';
  const th = ov.querySelector('.f-through');
  if (th) th.textContent = sim.delivered ? 'delivered' : (sim.through >= 2 ? 'through' : (sim.through >= 1 ? 'slit 1 ✓' : '—'));
}

function updateHud() {
  if (film) { updateFilmOverlay(); return; }
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set('hud-time', sim.time.toFixed(1) + 's');
  set('hud-through', String(sim.through));
  set('hud-haul', String(sim.stats.hauling));
  set('hud-stuck', String(sim.stats.stuck));
  set('hud-jam', sim.jammed ? 'JAM' : '—');
  set('hud-ants', String(sim.ants.length));
  const st = $('hud-status');
  if (st) {
    if (sim.delivered) { st.textContent = 'DELIVERED'; st.className = 'ok'; }
    else if (sim.done) { st.textContent = 'BOTH SLITS'; st.className = 'ok'; }
    else if (sim.jammed) { st.textContent = 'jammed'; st.className = 'warn'; }
    else { st.textContent = 'hauling'; st.className = ''; }
  }
  const pb = $('pause');
  if (pb) pb.textContent = paused ? 'Resume' : 'Pause';
}

function frame(now) {
  const dtReal = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;

  if (film) {
    filmElapsed += dtReal;
    if (!filmWaiting && (sim.done || sim.delivered || filmElapsed > 150)) {
      filmWaiting = true; filmTimer = 0;
    }
    if (filmWaiting) {
      filmTimer += dtReal;
      if (filmTimer > 3) restart(true);
    }
  }

  const stepping = !paused && !sim.done && !(film && filmWaiting);
  if (stepping) {
    acc += dtReal * speedNum;
    let steps = Math.floor(acc / DT);
    if (steps > MAX_STEPS) { steps = MAX_STEPS; acc = 0; }
    else acc -= steps * DT;
    for (let i = 0; i < steps; i++) sim.step();
  }

  renderer.render(sim);
  audio.update(sim);
  window.__ants = { seed: sim.seed, time: sim.time, through: sim.through, done: sim.done, delivered: sim.delivered };
  updateHud();
  requestAnimationFrame(frame);
}

function canvasToWorld(e) {
  const rect = canvas.getBoundingClientRect();
  const rx = (e.clientX - rect.left) * renderer.cssW / rect.width;
  const ry = (e.clientY - rect.top) * renderer.cssH / rect.height;
  return renderer.toWorld(rx, ry);
}

function initNormalUI() {
  document.body.classList.remove('film');
  $('panel').style.display = '';
  $('hud').style.display = '';
  $('hint').style.display = '';

  $('restart-new').addEventListener('click', () => restart(true));
  $('restart-same').addEventListener('click', () => restart(false));
  $('seed').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v) && v >= 1) { seed = v; restart(false); }
  });

  const antsSlider = $('ants');
  antsSlider.value = String(antCount);
  $('ants-val').textContent = String(antCount);
  antsSlider.addEventListener('input', (e) => {
    antCount = parseInt(e.target.value, 10);
    $('ants-val').textContent = String(antCount);
    sim.setAntCount(antCount);
  });

  document.querySelectorAll('.speed').forEach((b) => {
    b.addEventListener('click', () => setSpeed(b.dataset.speed));
  });
  const initialSpeed = speedParam || '1';
  document.querySelectorAll('.speed').forEach((b) => b.classList.toggle('active', b.dataset.speed === String(initialSpeed)));

  $('pause').addEventListener('click', () => { paused = !paused; });
  $('internals').addEventListener('click', (e) => {
    renderer.showInternals = !renderer.showInternals;
    e.currentTarget.classList.toggle('active', renderer.showInternals);
  });
  $('mute').addEventListener('click', (e) => {
    audio.start().then(() => {
      const m = audio.toggleMute();
      e.currentTarget.classList.toggle('active', m);
      e.currentTarget.textContent = m ? 'Unmute' : 'Mute';
    });
  });

  canvas.addEventListener('click', (e) => {
    const w = canvasToWorld(e);
    sim.addAnt(w.x, w.y);
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const w = canvasToWorld(e);
    sim.removeNearest(w.x, w.y, 34);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT')) return;
    if (e.code === 'Space') { e.preventDefault(); paused = !paused; }
    else if (e.key === 'i') { renderer.showInternals = !renderer.showInternals; $('internals').classList.toggle('active', renderer.showInternals); }
    else if (e.key === 'm') { audio.start().then(() => { const m = audio.toggleMute(); $('mute').classList.toggle('active', m); $('mute').textContent = m ? 'Unmute' : 'Mute'; }); }
    else if (e.key === 'r') restart(true);
  });

  const unlock = () => { audio.start(); window.removeEventListener('pointerdown', unlock); };
  window.addEventListener('pointerdown', unlock);
}

function initFilmUI() {
  document.body.classList.add('film');
  $('panel').style.display = 'none';
  $('hud').style.display = 'none';
  $('hint').style.display = 'none';
  $('film-overlay').style.display = '';
  renderer.dpr = 1;
  renderer.resize(1920, 1080);
  audio.start();
  const unlock = () => { audio.start(); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  updateFilmOverlay();
}

window.addEventListener('resize', fitCanvas);

if (film) initFilmUI(); else initNormalUI();
fitCanvas();
updateSeedField();
requestAnimationFrame(frame);