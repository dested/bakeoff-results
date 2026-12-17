// The browser app: runs the simulation, draws it, and wires up the controls.
//
// URL parameters
//   ?seed=<n>     start from that seed
//   ?speed=max    run as fast as the machine allows (also 0.25 0.5 1 2 4 8)
//   ?film=1       movie mode: 1920x1080, no panel, captions, sound
//   ?ants=<n>    colony size
//
// The page always exposes window.__ants = { seed, time, through, done }.

import { CFG } from '../sim/config.js';
import { World } from '../sim/world.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
const SPEEDS = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 'max'];

const canvas = document.getElementById('stage');
const ui = document.getElementById('ui');
const filmBox = document.getElementById('film');
const filmCap = document.getElementById('film-cap');
const filmSub = document.getElementById('film-sub');
const soundHint = document.getElementById('sound');

const renderer = createRenderer(canvas, CFG, { fixed: FILM ? { w: 1920, h: 1080 } : null });
const audio = createAudio();

let seed = params.has('seed') ? parseInt(params.get('seed'), 10) : (Math.floor(Math.random() * 100000) + 1);
if (!Number.isFinite(seed)) seed = 1;
let antCount = params.has('ants') ? Math.max(1, parseInt(params.get('ants'), 10)) : CFG.defaults.ants;
let speed = SPEEDS.includes(params.get('speed')) ? params.get('speed') : 1;
if (params.get('speed') === 'max') speed = 'max';
let paused = false;
let introspect = false;
let world = null;
let finishedAt = null;

function newWorld(s) {
  seed = s;
  world = new World({ seed, ants: antCount });
  finishedAt = null;
  window.__ants = { seed, time: 0, through: 0, done: false };
  if (!FILM) renderer.fitRoom();
}

newWorld(seed);

// ------------------------------------------------------------------ recorder
//
// The page can record itself: the canvas is captured as a video stream and
// the sound engine is tapped into the same file, so the movie that comes out
// has both picture and sound.

let recorder = null;
let recChunks = [];

function startRecording(seconds = 60) {
  if (recorder) return false;
  if (!canvas.captureStream) return false;
  const stream = canvas.captureStream(30);
  const astream = audio.stream();
  if (astream) for (const track of astream.getAudioTracks()) stream.addTrack(track);
  let mime = 'video/webm;codecs=vp9,opus';
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported(mime)) mime = 'video/webm';
  if (!window.MediaRecorder) return false;
  recChunks = [];
  recorder = new MediaRecorder(stream, { mimeType: mime });
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) recChunks.push(e.data); };
  recorder.onstop = () => {
    const blob = new Blob(recChunks, { type: 'video/webm' });
    window.__movie = blob;
    window.__movieUrl = URL.createObjectURL(blob);
    window.__movieSize = blob.size;
    recorder = null;
  };
  recorder.start(1000);
  setTimeout(() => { if (recorder) recorder.stop(); }, seconds * 1000);
  return true;
}

// ------------------------------------------------------------------ layout

function relayout() {
  if (FILM) {
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.objectFit = 'contain';
    canvas.style.background = '#000';
    renderer.resize();
  } else {
    renderer.resize();
  }
}
window.addEventListener('resize', relayout);
relayout();

if (FILM) {
  ui.classList.add('hidden');
  filmBox.classList.add('on');
  const rec = parseInt(params.get('record') || '0', 10);
  if (rec > 0) {
    // give the browser a moment, then record the movie with sound
    setTimeout(() => startRecording(rec), 400);
  }
}

// ------------------------------------------------------------------ the loop

const dt = CFG.dt;
let acc = 0;
let last = performance.now();
let wallSeen = 0;
let caption = '';

function captionFor(w) {
  const b = w.body;
  const sp = Math.hypot(b.vx, b.vy);
  const A = CFG.wallA;
  const B = CFG.wallB;
  if (w.done) return ['The load is home.', 'The colony has carried the T through both walls.'];
  if (b.x > B.x + 0.4) return ['Through the second slit.', 'The last wall is behind them.'];
  if (b.x > A.x + 0.4) {
    if (sp < 0.12) return ['Caught in the second wall.', 'The bar is too long: it must turn before it fits.'];
    return ['The second slit.', 'Same trick as before - align the bar and push it through.'];
  }
  if (b.x > A.x - 1.6) {
    if (sp < 0.12) return ['Caught at the first wall.', 'The bar will not go through the slit sideways.'];
    return ['Backing off to try another angle.', 'The ants haul the load away from the wall.'];
  }
  return ['The colony hauls the load across the floor.', 'Every ant only knows the smell of the nest.'];
}

function step() {
  world.step(dt);
  if (world.through > wallSeen) {
    wallSeen = world.through;
    audio.wallPassed();
  }
  if (world.done && finishedAt === null) {
    finishedAt = world.time;
    audio.arrived();
  }
}

let pending = false;
let lastFrame = performance.now();
let useTimer = false;

function schedule() {
  if (pending) return;
  pending = true;
  if (useTimer) {
    setTimeout(() => { pending = false; frame(performance.now()); }, 16);
  } else {
    requestAnimationFrame((t) => { pending = false; frame(t); });
  }
}

function frame(now) {
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  lastFrame = now;

  if (!paused) {
    if (speed === 'max') {
      const t0 = performance.now();
      let guard = 0;
      while (performance.now() - t0 < 22 && guard < 400000) {
        step();
        guard++;
      }
    } else {
      acc += real * speed;
      let n = 0;
      while (acc >= dt && n < 4000) {
        step();
        acc -= dt;
        n++;
      }
      if (acc > dt * 4000) acc = 0;
    }
  }

  renderer.updateCamera(world, real, FILM);
  renderer.draw(world, { time: world.time, introspect, film: FILM });
  audio.update(world, real);

  const a = window.__ants;
  a.seed = seed;
  a.time = world.time;
  a.through = world.through;
  a.done = world.done;

  if (!FILM) updatePanel();
  else updateFilm(real);

  schedule();
}

// Some environments (headless browsers, background tabs) never deliver
// animation frames. If that happens the page must still run, so watch for a
// stalled frame loop and fall back to plain timers.
setInterval(() => {
  if (performance.now() - lastFrame > 250) {
    useTimer = true;
    pending = false;
    schedule();
  }
}, 200);

function updatePanel() {
  const b = world.body;
  set('s-seed', String(seed));
  set('s-time', world.time.toFixed(1) + ' s');
  set('s-through', world.through + ' / 2');
  set('s-ants', String(world.ants.length));
  set('s-load', b.x.toFixed(1) + ', ' + b.y.toFixed(1));
  let st = 'hauling';
  const sp = Math.hypot(b.vx, b.vy);
  if (world.done) st = 'home';
  else if (sp < 0.08) st = 'stuck';
  set('s-status', st);
}

function updateFilm(dtReal) {
  const c = captionFor(world);
  if (c[0] !== caption) {
    caption = c[0];
    filmCap.textContent = c[0];
    filmSub.textContent = c[1];
  }
  filmSub.dataset.seed = seed;
}

function set(id, v) {
  const el = document.getElementById(id);
  if (el && el.textContent !== v) el.textContent = v;
}

// ------------------------------------------------------------------ controls

const bNew = document.getElementById('b-new');
const bPause = document.getElementById('b-pause');
const bSpeed = document.getElementById('b-speed');
const bAdd = document.getElementById('b-add');
const bDel = document.getElementById('b-del');
const bIntro = document.getElementById('b-intro');
const bSound = document.getElementById('b-sound');
const bMovie = document.getElementById('b-movie');

function labelSpeed() {
  bSpeed.textContent = 'speed ' + (speed === 'max' ? 'max' : speed + 'x');
  bSpeed.classList.toggle('on', speed === 'max');
  bPause.classList.toggle('on', paused);
  bPause.textContent = paused ? 'resume' : 'pause';
  bIntro.classList.toggle('on', introspect);
  bSound.classList.toggle('on', !audio.muted);
}

bNew.onclick = () => {
  let s = seed;
  while (s === seed) s = Math.floor(Math.random() * 100000) + 1;
  newWorld(s);
  labelSpeed();
};
bPause.onclick = () => { paused = !paused; labelSpeed(); };
bSpeed.onclick = () => {
  const i = SPEEDS.indexOf(speed);
  speed = SPEEDS[(i + 1) % SPEEDS.length];
  labelSpeed();
};
bAdd.onclick = () => {
  const a = Math.random() * Math.PI * 2;
  world.spawnAnt(world.body.x + Math.cos(a) * 1.2, world.body.y + Math.sin(a) * 1.2);
};
bDel.onclick = () => {
  world.removeAntNear(world.body.x, world.body.y, 6);
};
bIntro.onclick = () => { introspect = !introspect; labelSpeed(); };
bMovie.onclick = () => {
  audio.unlock();
  if (recorder) { recorder.stop(); return; }
  startRecording(60);
  bMovie.classList.add('on');
  bMovie.textContent = 'recording';
};
bSound.onclick = () => {
  audio.unlock();
  audio.toggleMute();
  labelSpeed();
};
labelSpeed();

// pointer: add an ant on left click, take one away on right click
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (soundHint.classList.contains('on')) soundHint.classList.remove('on');
  const r = canvas.getBoundingClientRect();
  const p = renderer.screenToWorld(
    (e.clientX - r.left) * (canvas.width / r.width),
    (e.clientY - r.top) * (canvas.height / r.height),
  );
  if (e.button === 2 || e.shiftKey) {
    world.removeAntNear(p.x, p.y, 0.5);
  } else {
    world.spawnAnt(p.x, p.y);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { paused = !paused; labelSpeed(); e.preventDefault(); }
  if (e.key === 'n') bNew.onclick();
  if (e.key === 'i') bIntro.onclick();
  if (e.key === 's') bSound.onclick();
});

// Browsers block audio until the user interacts with the page. Try to get
// around that politely, and if it fails, say so.
function tryUnlock() {
  if (audio.unlock()) soundHint.classList.remove('on');
}
window.addEventListener('pointerdown', tryUnlock, { capture: true });
window.addEventListener('keydown', tryUnlock, { capture: true });
if (FILM) {
  setTimeout(() => {
    if (!audio.unlock()) soundHint.classList.add('on');
  }, 60);
  // keep trying for a while: the film is meant to make noise on its own
  let tries = 0;
  const iv = setInterval(() => {
    tries++;
    if (audio.unlock() || tries > 40) {
      soundHint.classList.remove('on');
      clearInterval(iv);
    }
  }, 250);
}

schedule();
