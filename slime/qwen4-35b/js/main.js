import { SlimeSim, WORLD_W, WORLD_H } from './sim.js';
import { Autopilot } from './autopilot.js';
import { AmbientAudio } from './audio.js';
import { clamp } from './util.js';

const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
if (film) document.body.classList.add('film');

const canvas = document.getElementById('c');
const toolsEl = document.getElementById('tools');
const hintEl = document.getElementById('hint');
const statsEl = document.getElementById('stats');
const ringEl = document.getElementById('ring');

function showFatal(e) {
  const d = document.createElement('div');
  d.id = 'fatal';
  d.textContent = 'This piece needs WebGL2 with float render targets. ' + ((e && e.message) || e);
  document.body.appendChild(d);
}

const audio = new AmbientAudio();
audio.start();
setInterval(() => {
  if (!audio.ready) audio.start();
}, 2000);

let sim;
try {
  sim = new SlimeSim(canvas, {
    film,
    agents: params.get('agents') ? parseInt(params.get('agents'), 10) : undefined,
    trailW: params.get('trail') ? parseInt(params.get('trail'), 10) : undefined,
    warm: params.get('warm') !== null ? parseFloat(params.get('warm')) : undefined,
    seed: params.get('seed') !== null ? parseInt(params.get('seed'), 10) >>> 0 : undefined,
  });
  sim.init();
} catch (e) {
  showFatal(e);
  throw e;
}

window.__slime = { agents: sim.agentCount(), species: 3, fps: 60 };

const auto = new Autopilot(sim, sim.rng);
auto.onEvent = (kind) => {
  if (kind === 'feed') audio.feed();
  else if (kind === 'cut') audio.cut();
  else if (kind === 'seed') audio.seed();
  else if (kind === 'stir') audio.stir();
};

let tool = 'feed';
let brush = { r: 46, s: 0.9, seedFrac: 0.005, stirS: 30 };
let seedSpecies = 0;
let lastInput = performance.now();
let autoActive = film;
let dragging = false;
let dragTool = null;
let lastPt = null;

const toolBtns = Array.from(document.querySelectorAll('.tool'));
const ringColors = {
  feed: 'rgba(255, 196, 107, 0.55)',
  cut: 'rgba(255, 110, 110, 0.55)',
  seed: 'rgba(220, 235, 255, 0.6)',
  stir: 'rgba(159, 208, 255, 0.55)',
};

function setTool(t) {
  tool = t;
  toolBtns.forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  ringEl.style.borderColor = ringColors[t];
}

toolBtns.forEach((b) => {
  b.addEventListener('click', () => {
    setTool(b.dataset.tool);
    lastInput = performance.now();
  });
});

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * WORLD_W,
    y: ((e.clientY - r.top) / r.height) * WORLD_H,
  };
}

function applyTool(t, a, b, first) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(dist / 14));
  for (let i = first ? 0 : 1; i <= steps; i++) {
    const f = i / steps;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    if (t === 'feed') {
      sim.feedAt(x, y, brush.r * (first ? 1.25 : 1), brush.s);
      audio.feed();
    } else if (t === 'cut') {
      sim.cutAt(x, y, brush.r);
      audio.cut();
    } else if (t === 'seed') {
      sim.seedAt(x, y, seedSpecies, first ? brush.seedFrac * 4 : brush.seedFrac);
      if (first) audio.seed();
    } else if (t === 'stir') {
      sim.stirAt(x, y, brush.r, brush.stirS);
      audio.stir();
    }
  }
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  lastInput = performance.now();
  dragging = true;
  dragTool = e.button === 2 ? 'cut' : e.shiftKey ? 'stir' : tool;
  seedSpecies = Math.floor(Math.random() * 3);
  const p = toWorld(e);
  lastPt = p;
  applyTool(dragTool, p, p, true);
  if (e.pointerType === 'mouse') showRing(e);
  hintEl.classList.add('gone');
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') moveRing(e);
  if (!dragging) return;
  lastInput = performance.now();
  const p = toWorld(e);
  applyTool(dragTool, lastPt, p, false);
  lastPt = p;
});

function endDrag(e) {
  dragging = false;
  if (e && e.pointerType !== 'mouse') hideRing();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') hideRing();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  brush.r = clamp(brush.r * (e.deltaY > 0 ? 0.9 : 1.11), 12, 160);
  lastInput = performance.now();
  sizeRing();
}, { passive: false });

window.addEventListener('keydown', (e) => {
  lastInput = performance.now();
  const map = { 1: 'feed', 2: 'cut', 3: 'seed', 4: 'stir', f: 'feed', c: 'cut', s: 'seed', r: 'stir' };
  const t = map[e.key.toLowerCase()];
  if (t) setTool(t);
});

['pointerdown', 'keydown'].forEach((ev) => {
  window.addEventListener(ev, () => audio.start());
});

document.addEventListener('gesturestart', (e) => e.preventDefault());

function ringScale() {
  return canvas.clientWidth / WORLD_W;
}

function sizeRing() {
  const d = brush.r * 2 * ringScale();
  ringEl.style.width = d + 'px';
  ringEl.style.height = d + 'px';
}

function showRing(e) {
  sizeRing();
  ringEl.style.left = e.clientX + 'px';
  ringEl.style.top = e.clientY + 'px';
  ringEl.classList.add('show');
}

function moveRing(e) {
  ringEl.style.left = e.clientX + 'px';
  ringEl.style.top = e.clientY + 'px';
  ringEl.classList.add('show');
}

function hideRing() {
  ringEl.classList.remove('show');
}

setTool('feed');

let resizeT = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => sim.resize(), 120);
});

sim.onFrame = (dt, now) => {
  audio.update(dt);
  const wantAuto = film || now - lastInput > 25000;
  if (wantAuto !== autoActive) {
    autoActive = wantAuto;
    if (!autoActive) auto.stroke = null;
  }
  if (autoActive) auto.update(dt);
  document.body.classList.toggle('idle', now - lastInput > 4000);
};

sim.start();

setInterval(() => {
  const agents = sim.agentCount();
  const fps = Math.round(sim.fpsEma);
  window.__slime.agents = agents;
  window.__slime.fps = fps;
  statsEl.textContent = `${agents.toLocaleString('en-US')} agents · 3 species · ${fps} fps`;
}, 500);