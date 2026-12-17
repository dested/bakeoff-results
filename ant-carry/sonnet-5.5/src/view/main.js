// The page: runs the world at the chosen speed, draws it, and passes on what the
// person does.

import { createWorld, stepWorld, addAnt, removeAntsNear, setColonySize } from '../sim/world.js';
import { createRenderer } from './renderer.js';
import { createAudio } from './audio.js';
import { insideUnder, insideOver, inspectMarks, inspectText } from './inside.js';
import { createDirector, FILM_SEED, FILM_MARKS } from './director.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
const number = (v, fallback) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Math.floor(Number(v)) : fallback);

const canvas = $('view');
const renderer = makeRenderer();
const audio = createAudio();

const state = {
  speed: 1,
  paused: false,
  inside: params.get('inside') === '1',
  follow: false,
  tool: 'add',
  selected: null,
  colony: Math.max(0, Math.min(400, number(params.get('ants'), 100))),
};
const speedParam = params.get('speed');
if (speedParam === 'max') state.speed = 'max';
else if (Number(speedParam) > 0) state.speed = Number(speedParam);

// If WebGL2 can't be had, say so but still run the ants, so `speed=max` works.
function makeRenderer() {
  try {
    return createRenderer(canvas);
  } catch (error) {
    console.warn(error);
    const note = document.createElement('p');
    note.textContent = 'This needs WebGL2 to draw. The ants are still running: see window.__ants.';
    note.style.cssText = 'position:fixed;top:45%;width:100%;text-align:center;color:#f4ede0';
    document.body.append(note);
    return { clearTrail() {}, stampTrail() {}, render() {} };
  }
}

let world;
let acc = 0;
let prevPose = null;
let particles = [];
let flash = 0;
let nextStamp = 0;
let delivered = false;
let director = null;
let filmClock = 0;
let rate = 0;           // ant seconds per real second, as achieved
let camZoom = 1;        // zoom as a multiple of "whole room"
const cam = { x: 32, y: 16, zoom: 20 };
const view = { x: 32, y: 16 };

// What the judge's script and anyone curious can read.
window.__ants = {
  get seed() { return world.seed; },
  get time() { return world.done ? (world.solvedAt ?? world.cfg.timeLimit) : world.time; },
  get through() { return world.through; },
  get done() { return world.done; },
};

function newRun(seed) {
  world = createWorld(seed, { 'colony.ants': state.colony });
  acc = 0;
  prevPose = { x: world.body.x, y: world.body.y, a: world.body.a };
  particles = [];
  flash = 0;
  nextStamp = 0;
  delivered = false;
  state.selected = null;
  renderer.clearTrail();
  audio.reset();
  $('seed').textContent = seed;
  $('toast').hidden = true;
  $('pip1').className = '';
  $('pip2').className = '';
  $('colony').value = state.colony;
  $('count').textContent = world.ants.length;
}

// ---------------------------------------------------------------- simulation
function snapshot() {
  prevPose.x = world.body.x;
  prevPose.y = world.body.y;
  prevPose.a = world.body.a;
  for (const a of world.ants) {
    a.px = a.x;
    a.py = a.y;
    a.ph = a.heading;
  }
}

function step() {
  stepWorld(world);
  if (world.time >= nextStamp) {
    nextStamp = world.time + 0.2;
    renderer.stampTrail(world);
  }
  if (world.events.length) handleEvents();
}

const pan = (x) => Math.max(-0.8, Math.min(0.8, (x - view.x) / 30));

function burst(x, y, n, color, speed, size) {
  for (let i = 0; i < n && particles.length < 400; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.5 + Math.random() * 0.8, size: size * (0.6 + Math.random()), color });
  }
}

function handleEvents() {
  for (const e of world.events) {
    if (e.type === 'impact') {
      audio.knock(e.strength, pan(e.x));
      if (rate < 30) burst(e.x, e.y, 3, [0.62, 0.52, 0.38], 1.6, 0.22);
    } else if (e.type === 'grab') {
      audio.grab(e.site, pan(e.x));
    } else if (e.type === 'slit') {
      audio.slit(e.n);
      flash = 1;
      $(`pip${e.n}`).className = 'lit';
      const wall = world.arena.walls[e.n - 1];
      burst(wall.x1, wall.slitY, 60, [1.0, 0.82, 0.2], 7, 0.22);
    } else if (e.type === 'success') {
      toast(`Through both slits in ${clock(world.solvedAt)} of ant time`);
    } else if (e.type === 'gaveUp') {
      toast(`Still stuck after ${clock(world.cfg.timeLimit)}. Try a new seed, or more ants.`);
    }
  }
  world.events.length = 0;
}

// Run the world forward by this many ant seconds, but never stall the page.
function advance(seconds) {
  const dt = world.cfg.dt;
  acc += seconds;
  let n = Math.floor(acc / dt);
  if (n <= 0) return 0;
  acc -= n * dt;
  const started = performance.now();
  let taken = 0;
  while (n-- > 0) {
    if (n === 0 || performance.now() - started > 13) {
      snapshot();
      step();
      taken++;
      if (n > 0) acc = 0;
      break;
    }
    step();
    taken++;
  }
  return taken * dt;
}

// speed=max: step flat out in slices, letting the page breathe between them.
const pump = new MessageChannel();
let pumping = false;
let maxStepped = 0;
pump.port1.onmessage = () => {
  pumping = false;
  if (state.speed !== 'max' || state.paused) return;
  const started = performance.now();
  while (performance.now() - started < 40) {
    step();
    maxStepped += world.cfg.dt;
    if (world.done) {
      setSpeed(1);
      break;
    }
  }
  snapshot();
  startPump();
};
function startPump() {
  if (pumping || state.speed !== 'max' || state.paused) return;
  pumping = true;
  pump.port2.postMessage(0);
}

// ---------------------------------------------------------------- camera
function fitZoom() {
  const dpr = canvas.width / Math.max(1, canvas.clientWidth);
  const top = film ? 0 : 76 * dpr;
  const bottom = film ? 0 : 66 * dpr;
  return Math.min(canvas.width / (world.arena.W + 2.4), (canvas.height - top - bottom) / (world.arena.H + 2.4));
}

function moveCamera(target, real) {
  const k = 1 - Math.exp(-real * target.ease);
  camZoom += (target.zoom - camZoom) * k;
  view.x += (target.x - view.x) * k;
  view.y += (target.y - view.y) * k;
  cam.zoom = fitZoom() * camZoom;
  // Don't wander off the edge of the room.
  const halfW = canvas.width / 2 / cam.zoom;
  const halfH = canvas.height / 2 / cam.zoom;
  const clampAxis = (v, half, size) => (half * 2 >= size + 3 ? size / 2 : Math.max(half - 1.5, Math.min(size + 1.5 - half, v)));
  cam.x = clampAxis(view.x, halfW, world.arena.W);
  cam.y = clampAxis(view.y, halfH, world.arena.H);
}

// ---------------------------------------------------------------- frame
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let last = performance.now();
let hudTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  resize();

  let cue = null;
  if (director) {
    filmClock += real;
    cue = director.cue(filmClock, world);
    state.speed = cue.speed;
    state.inside = cue.inside;
    // Stay with one ant for as long as it keeps hold.
    if (cue.inspect && !(state.selected?.site >= 0)) state.selected = pickForFilm();
    if (!cue.inspect) state.selected = null;
  }

  let stepped = 0;
  if (!state.paused) {
    if (state.speed === 'max') {
      stepped = maxStepped;
      maxStepped = 0;
      startPump();
    } else {
      stepped = advance(real * state.speed);
    }
  }
  if (real > 0) rate += (stepped / real - rate) * 0.1;

  const dt = world.cfg.dt;
  const alpha = state.paused || state.speed === 'max' ? 1 : Math.min(1, acc / dt);
  const b = world.body;
  const pose = {
    x: prevPose.x + (b.x - prevPose.x) * alpha,
    y: prevPose.y + (b.y - prevPose.y) * alpha,
    a: prevPose.a + (b.a - prevPose.a) * alpha,
  };

  if (cue) moveCamera(cue.cam, real);
  else if (state.follow) moveCamera({ x: pose.x, y: pose.y, zoom: 1.8, ease: 2.5 }, real);
  else moveCamera({ x: world.arena.W / 2, y: world.arena.H / 2, zoom: 1, ease: 4 }, real);

  for (const p of particles) {
    p.age += real;
    p.x += p.vx * real;
    p.y += p.vy * real;
    p.vx *= 1 - 2.5 * real;
    p.vy *= 1 - 2.5 * real;
  }
  particles = particles.filter((p) => p.age < p.life);
  flash = Math.max(0, flash - real * 1.4);

  if (world.done && !delivered && world.through === 2) {
    const nest = world.cfg.nest;
    if (Math.hypot(b.x - nest.x, b.y - nest.y) < 6) {
      delivered = true;
      burst(nest.x, nest.y, 80, [1.0, 0.85, 0.35], 6, 0.2);
      audio.home();
    }
  }

  const s = world.stats;
  const holders = s.pullers + s.lifters;
  if (state.selected && !world.ants.includes(state.selected)) state.selected = null;
  renderer.render({
    world, cam, pose, alpha,
    time: world.time,
    inside: state.inside,
    lift: holders ? s.lifters / holders : 0,
    flash,
    under: state.inside ? (marks) => insideUnder(marks, world) : null,
    over: (marks) => {
      for (const p of particles) marks.puff(p.x, p.y, p.size * (1 - p.age / p.life), p.color, 0.85 * (1 - p.age / p.life));
      if (state.inside) insideOver(marks, world, pose);
      if (state.selected) inspectMarks(marks, world, state.selected);
      if (cursor && !film && state.tool === 'remove') marks.ring(cursor.x, cursor.y, 1.8, 0.07, [0.8, 0.15, 0.1], 0.9);
    },
  });

  const moving = s.walkers + (s.speed > 0.2 ? holders : 0);
  const strain = s.speed < 0.6 ? Math.min(1, s.effort / 14) * (1 - s.speed / 0.6) : 0;
  if (state.paused) audio.frame({ loadSpeed: 0, strain: 0, movingAnts: 0, rate: 0 });
  else audio.frame({ loadSpeed: s.speed, strain, movingAnts: moving, rate });

  hudTimer -= real;
  if (hudTimer <= 0) {
    hudTimer = 0.1;
    updateHud();
  }
}

function updateHud() {
  const s = world.stats;
  $('clock').textContent = clock(window.__ants.time);
  $('clockLabel').textContent = !world.done ? 'ant time' : world.through === 2 ? 'through in' : 'gave up at';
  $('rate').textContent = state.paused ? '❚❚' : rate < 0.95 ? '1×' : rate < 9.5 && Math.abs(rate - Math.round(rate)) > 0.15 ? `${rate.toFixed(1)}×` : `${Math.round(rate)}×`;
  $('soundhint').hidden = !audio.enabled || audio.running;
  $('panel').hidden = !state.inside;
  if (state.inside) {
    let pulling = 0, lifting = 0;
    for (const a of world.ants) {
      if (a.site >= 0) a.pulling ? pulling++ : lifting++;
    }
    $('nPull').textContent = pulling;
    $('nLift').textContent = lifting;
    $('nSearch').textContent = world.ants.length - pulling - lifting;
    const net = Math.hypot(s.fx, s.fy);
    $('agree').style.width = `${s.effort > 0 ? Math.round((100 * net) / s.effort) : 0}%`;
  }
  const box = $('inspector');
  box.hidden = !state.selected?.sense;
  if (state.selected?.sense) box.innerHTML = inspectText(world, state.selected);
  $('count').textContent = world.ants.length;
  $('inside').classList.toggle('on', state.inside);
  $('follow').classList.toggle('on', state.follow);
}

// In the film: watch a puller near the leading edge.
function pickForFilm() {
  let best = null;
  let score = -Infinity;
  for (const a of world.ants) {
    if (a.site < 0) continue;
    const v = a.x + (a.pulling ? 6 : 0) + (a.sense?.wall ? 4 : 0);
    if (v > score) {
      score = v;
      best = a;
    }
  }
  return best;
}

function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('toast').hidden = true), 9000);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (w && h && (canvas.width !== w || canvas.height !== h)) {
    canvas.width = w;
    canvas.height = h;
  }
}

// ---------------------------------------------------------------- the person
function setSpeed(v) {
  state.paused = v === 0;
  if (v !== 0) state.speed = v;
  acc = 0;
  for (const b of $('speeds').children) {
    b.classList.toggle('on', state.paused ? b.dataset.speed === '0' : b.dataset.speed === String(state.speed));
  }
  startPump();
}

function setTool(t) {
  state.tool = t;
  canvas.className = t;
  for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === t);
  if (t !== 'inspect') state.selected = null;
}

let cursor = null;
let drag = null;
let lastDrop = 0;

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  const px = ((e.clientX - r.left) / r.width) * canvas.width - canvas.width / 2;
  const py = ((e.clientY - r.top) / r.height) * canvas.height - canvas.height / 2;
  return { x: cam.x + px / cam.zoom, y: cam.y + py / cam.zoom };
}

function use(tool, p, first) {
  if (tool === 'add') {
    const now = performance.now();
    if (!first && now - lastDrop < 90) return;
    lastDrop = now;
    for (let i = 0; i < 3; i++) addAnt(world, p.x + (Math.random() - 0.5) * 1.6, p.y + (Math.random() - 0.5) * 1.6);
  } else if (tool === 'remove') {
    removeAntsNear(world, p.x, p.y, 1.8);
  } else if (tool === 'inspect' && first) {
    let best = null;
    let d = 2.2;
    for (const a of world.ants) {
      const q = Math.hypot(a.x - p.x, a.y - p.y);
      if (q < d) {
        d = q;
        best = a;
      }
    }
    state.selected = best;
  }
  state.colony = world.ants.length;
  $('colony').value = state.colony;
  updateHud();
}

function wire() {
  addEventListener('pointerdown', () => audio.start(), true);
  addEventListener('keydown', () => audio.start(), true);
  if (film) return;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = e.button === 2 ? 'remove' : state.tool;
    use(drag, toWorld(e), true);
  });
  canvas.addEventListener('pointermove', (e) => {
    cursor = toWorld(e);
    if (drag) use(drag, cursor, false);
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('pointerleave', () => (cursor = null));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  for (const b of $('speeds').children) {
    b.addEventListener('click', () => setSpeed(b.dataset.speed === 'max' ? 'max' : Number(b.dataset.speed)));
  }
  for (const b of document.querySelectorAll('[data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
  $('colony').addEventListener('input', (e) => {
    state.colony = Number(e.target.value);
    setColonySize(world, state.colony);
    updateHud();
  });
  const restart = (seed) => {
    newRun(seed);
    const url = new URL(location.href);
    url.searchParams.set('seed', seed);
    if (state.colony === 100) url.searchParams.delete('ants');
    else url.searchParams.set('ants', state.colony);
    history.replaceState(null, '', url);
    startPump();
  };
  $('again').addEventListener('click', () => restart(world.seed));
  $('next').addEventListener('click', () => restart(1 + Math.floor(Math.random() * 99999)));
  $('inside').addEventListener('click', () => (state.inside = !state.inside));
  $('follow').addEventListener('click', () => (state.follow = !state.follow));
  $('sound').addEventListener('click', () => {
    audio.setEnabled(!audio.enabled);
    $('sound').classList.toggle('on', audio.enabled);
  });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const keys = { 1: 1, 2: 3, 3: 8, 4: 24, 5: 'max' };
    if (e.code === 'Space') {
      e.preventDefault();
      setSpeed(state.paused ? state.speed : 0);
    } else if (e.key in keys) setSpeed(keys[e.key]);
    else if (e.key === 'i') $('inside').click();
    else if (e.key === 'f') $('follow').click();
    else if (e.key === 'm') $('sound').click();
    else if (e.key === 'n') $('next').click();
    else if (e.key === 'r') $('again').click();
  });
}

// ---------------------------------------------------------------- start
resize();
const seed = film ? FILM_SEED : number(params.get('seed'), FILM_SEED);
if (film) state.colony = 100;
newRun(seed);
if (film) {
  document.body.classList.add('film');
  director = createDirector(FILM_MARKS);
  view.x = world.body.x;
  view.y = world.body.y;
  camZoom = 2.35;
}
wire();
if (!film) setSpeed(state.speed);
audio.start();
last = performance.now();
requestAnimationFrame(frame);
