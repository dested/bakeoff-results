import { AudioEngine } from './audio/audio.js';
import { World } from './game/world.js';
import { START, PLACES, GIFTS, FRIEND_INFO, FOOD_FX } from './game/data.js';
import { HATS } from './art/hats.js';
import { MANES } from './art/unicorn.js';
import { Sky } from './art/sky.js';
import { PLACE_INDEX } from './art/scenes.js';
import { Rng } from './util.js';
import { Parent } from './parent.js';
import { monkey } from './monkey.js';
import { Film } from './film.js';

const params = new URLSearchParams(location.search);
const filming = params.get('film') === '1';
const SAVE_KEY = 'tooticorn.save.v1';
const SET_KEY = 'tooticorn.settings.v1';

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: just play */ } },
};

export function freshSave() {
  return {
    places: [...START.places], foods: [...START.foods], friends: [...START.friends], hats: [...START.hats],
    hat: null, place: 'meadow', gifts: 0, rb: 0, night: 0,
  };
}

// Whatever was stored, what comes out is something the game can draw.
function loadSave() {
  let raw = filming ? null : store.get(SAVE_KEY);
  if (!raw || typeof raw !== 'object') raw = {};
  const s = freshSave();
  const known = {
    places: (id) => PLACES.includes(id),
    foods: (id) => id in FOOD_FX,
    friends: (id) => id in FRIEND_INFO,
    hats: (id) => id in HATS,
  };
  // something unwrapped just as the app closed
  const p = raw.pending;
  const pending = p && GIFTS.find((g) => g.kind === p.kind && g.id === p.id);
  for (const [key, ok] of Object.entries(known)) {
    const extra = pending ? [...(pending.kind === key ? [pending.id] : []), ...(key === 'friends' ? pending.also || [] : [])] : [];
    const list = [...s[key], ...(Array.isArray(raw[key]) ? raw[key] : []), ...extra];
    s[key] = [...new Set(list.filter((id) => typeof id === 'string' && ok(id)))];
  }
  const num = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0);
  s.gifts = Math.floor(num(raw.gifts, 1e6));
  s.rb = num(raw.rb, 0.99);
  s.night = num(raw.night, Date.now());
  s.hat = s.hats.includes(raw.hat) ? raw.hat : null;
  if (typeof raw.mane === 'string' && Object.prototype.hasOwnProperty.call(MANES, raw.mane)) s.mane = raw.mane;
  s.place = s.places.includes(raw.place) ? raw.place : 'meadow';
  return s;
}

const settings = { volume: 0.9, music: true, quiet: false, minutes: 15, ...(filming ? {} : store.get(SET_KEY) || {}) };
if (!(settings.minutes >= 1)) settings.minutes = 15;
if (!(settings.volume >= 0 && settings.volume <= 1)) settings.volume = 0.9;
const audio = new AudioEngine();

const skyCanvas = document.getElementById('sky');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sky = new Sky(skyCanvas);

const save = loadSave();
const sleeping = save.night && Date.now() - save.night < 10 * 60 * 1000;

const world = new World({
  audio,
  rng: new Rng(filming ? 7 : (Date.now() & 0x7fffffff)),
  settings,
  save,
  persist: () => { if (!filming) store.set(SAVE_KEY, world.save); },
});

let view = null;

// An older tablet that can't keep up gets a slightly softer picture instead of
// a slower game.
let sharpness = 2;
let slow = 0, frames = 0;
let before = null; // what things were like before the last step down
let settled = false;

function soften(to) {
  sharpness = to;
  view.dpr = Math.min(window.devicePixelRatio || 1, to);
  canvas.width = Math.round(window.innerWidth * view.dpr);
  canvas.height = Math.round(window.innerHeight * view.dpr);
  sky.resize(canvas.width, canvas.height);
  world.pixelRatio = view.dpr;
  world.backDirty = true;
}

function keepUp(real) {
  if (filming || settled || world.time < 4 || real > 0.2) return;
  slow += real;
  if (++frames < 150) return;
  const avg = slow / frames;
  slow = frames = 0;
  if (before && avg > before.avg * 0.85) {
    // no faster: something else is setting the pace, such as low power mode
    soften(before.sharpness);
    settled = true;
  } else if (avg > 0.028 && view.dpr > 1) {
    before = { avg, sharpness: view.dpr };
    soften(Math.max(1, view.dpr - 0.5));
  } else before = null;
}

function resize() {
  const cw = Math.max(1, window.innerWidth), ch = Math.max(1, window.innerHeight);
  const portrait = ch > cw * 1.05;
  const s = portrait ? Math.min(cw / 640, ch / 1180) : Math.min(cw / 1180, ch / 760);
  const dpr = Math.min(window.devicePixelRatio || 1, sharpness);
  // keep buttons clear of the notch and the home bar
  const inset = getComputedStyle(document.getElementById('safe'));
  const safe = { t: parseFloat(inset.paddingTop) / s || 0, b: parseFloat(inset.paddingBottom) / s || 0, l: parseFloat(inset.paddingLeft) / s || 0, r: parseFloat(inset.paddingRight) / s || 0 };
  view = { W: cw / s, H: ch / s, s, portrait, dpr, safe };
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  sky.resize(canvas.width, canvas.height);
  world.pixelRatio = dpr;
  world.resize(view);
}

const app = {
  settings,
  applySettings() {
    audio.setVolume(settings.volume);
    audio.setMusicOn(settings.music);
    audio.setQuietFarts(settings.quiet);
    store.set(SET_KEY, settings);
  },
  bedtimeNow() {
    if (world.introBubble.on) world.popIntro();
    world.later(2.2, () => { if (world.story.phase === 'day' || world.story.phase === 'sunset') world.story.setPhase('bed'); });
  },
  newDay() { world.story.setPhase('day'); },
  forget() {
    Object.assign(world.save, freshSave());
    world.story.reset();
    world.ui.newPlace = null;
    world.story.setPhase('day');
    world.buildPlace(false);
    world.ui.layout();
    world.persist();
  },
};

const parent = new Parent(document.getElementById('grown'), app);
audio.setVolume(settings.volume);
audio.setMusicOn(settings.music);
audio.setQuietFarts(settings.quiet);

resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

if (sleeping) {
  // she went to bed a few minutes ago: still asleep
  world.introBubble.on = false;
  world.uni.place(view.W / 2 - 8, view.ground + 8);
  world.story.phase = 'night';
  world.story.dusk = 1;
  world.uni.lying = 1;
  world.uni.state = 'sleep';
  world.story.done = { milk: true, teddy: true, blanket: true, moon: true };
  world.ui.showT = 1;
  world.ui.layout();
}

if (!sleeping && save.night) {
  // a new day: she is still asleep inside her bubble until popped awake
  world.morning = true;
  world.uni.mood = 'sleep';
  world.uni.moodT = 1e9;
  save.night = 0;
  store.set(SAVE_KEY, save);
}

// ------------------------------------------------------------ touch
// Two fingers at once, in opposite corners, held: no child does that by accident.
// (With a mouse there is only one pointer, so the top corner alone will do.)
const hold = { a: null, b: null, t: 0, from: 0 };
const inCorner = (c, x, y, pad = 14) => c && Math.hypot(x - c.x, y - c.y) < c.r + pad;
function holdCheck() {
  const ready = hold.a !== null && hold.b !== null;
  if (ready && !hold.t) { hold.from = performance.now(); hold.t = 0.001; }
  if (!ready) hold.t = 0;
}

function toStage(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) / view.s, (e.clientY - r.top) / view.s];
}

const BEDTIME_HOLDS = 10 * 60 * 1000;
let hiddenAt = 0;
// enough time has gone by since she was put to bed: start over, asleep in the bubble
function morningIfDue(after = BEDTIME_HOLDS) {
  if (filming || world.story.phase !== 'night' || !world.save.night || Date.now() - world.save.night < after) return false;
  world.newMorning();
  return true;
}

function unlock() {
  if (morningIfDue(20 * 60 * 1000)) return;
  audio.start();
  if (!world.introBubble.on) audio.music(world.story.musicName());
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlock();
  if (filming) return;
  const [x, y] = toStage(e);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
  if (inCorner(world.ui.parent, x, y)) {
    hold.a = e.pointerId;
    if (e.pointerType === 'mouse') hold.b = e.pointerId;
  } else if (inCorner(world.ui.parent2, x, y)) hold.b = e.pointerId;
  holdCheck();
  world.down(e.pointerId, x, y);
});

canvas.addEventListener('pointermove', (e) => {
  if (filming || !world.pointers.has(e.pointerId)) return;
  e.preventDefault();
  const [x, y] = toStage(e);
  if (hold.a === e.pointerId && !inCorner(world.ui.parent, x, y, 40)) hold.a = null;
  if (hold.b === e.pointerId && hold.b !== hold.a && !inCorner(world.ui.parent2, x, y, 40)) hold.b = null;
  holdCheck();
  world.move(e.pointerId, x, y);
});

const release = (e) => {
  if (hold.a === e.pointerId) hold.a = null;
  if (hold.b === e.pointerId) hold.b = null;
  holdCheck();
  world.up(e.pointerId);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
// iOS only counts some gestures as permission to make noise
for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { passive: true });
for (const ev of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart']) {
  document.addEventListener(ev, (e) => e.preventDefault());
}
document.addEventListener('touchmove', (e) => { if (!parent.open) e.preventDefault(); }, { passive: false });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    hold.a = hold.b = null;
    world.cancelAll();
    world.persist();
    // put away: go quiet (the film must keep playing whatever the window is doing)
    if (!filming) audio.ctx?.suspend().catch(() => {});
  } else {
    if (morningIfDue()) return;
    // a long break: yesterday's minutes don't bring bedtime early, and a
    // half-finished bedtime from yesterday becomes this morning
    if (hiddenAt && Date.now() - hiddenAt > 20 * 60 * 1000) {
      world.story.active = 0;
      if (world.story.phase !== 'day' && !filming) world.newMorning();
    }
    if (audio.ctx) audio.start();
  }
});

// ------------------------------------------------------------ loop
const film = filming ? new Film(world) : null;
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

let paused = false;
let errors = 0;
const opened = performance.now();
const guard = (fn) => {
  try { fn(); } catch (err) { if (errors++ < 20) console.error(err); }
};

function frame(now) {
  // ask for the next frame first: one bad frame must never freeze her game
  requestAnimationFrame(frame);
  const real = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  if (paused) return;
  // give autoplaying sound a moment to start before the film does, but never wait for ever
  if (filming && !audio.running && world.time === 0 && now - opened < 1500) { guard(render); return; }
  acc += real;
  let n = 0;
  guard(() => {
    while (acc >= STEP && n < (filming ? 15 : 5)) {
      if (film) film.update(STEP);
      world.update(STEP);
      acc -= STEP;
      n++;
    }
  });
  if (acc >= STEP) acc = 0;
  guard(() => audio.update?.());
  guard(() => keepUp(real));

  if (hold.t) {
    hold.t = (now - hold.from) / 1000;
    if (hold.t > 2.6) {
      hold.a = hold.b = null;
      hold.t = 0;
      world.cancelAll();
      parent.gate();
    }
  }
  guard(render);
}

const SKIES = { meadow: ['#55a8fa', '#ffeee6'], sea: ['#5cecec', '#1a3388'], sky: ['#738cfa', '#ffdd9e'], moon: ['#0d0830', '#5c2985'], candy: ['#fc9edb', '#ffedc2'] };
function plainSky() {
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const night = world.story.light > 0.6;
  const [a, b] = night ? ['#060924', '#382b70'] : SKIES[world.place];
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function render() {
  const t = world.time;
  sky.draw(t, PLACE_INDEX[world.place], world.story.light, world.story.partyK);
  const k = view.s * view.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!sky.ok) plainSky();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  world.draw(ctx);
  if (film) film.draw(ctx);
  if (hold.t > 0.2) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const p of [world.ui.parent, world.ui.parent2]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * hold.t) / 2.6);
      ctx.stroke();
    }
  }
}

if (filming) {
  audio.start();
  audio.music('meadow');
  const retry = setInterval(() => { audio.start(); if (audio.running) clearInterval(retry); }, 250);
}
requestAnimationFrame(frame);

window.__kid = {
  monkey: (seed = 1, seconds = 60) => monkey(seed, seconds, { view, freshSave, settings }),
};
// handles for testing: step the game clock by hand
window.__game = {
  world, audio, parent, app,
  pause(v = true) { paused = v; },
  advance(sec, draw = true) {
    for (let i = 0; i < Math.round(sec / STEP); i++) { if (film) film.update(STEP); world.update(STEP); }
    if (draw) render();
  },
};
