// Knockwood: the loop that ties the marble, the room, the music and your thumb together.
import { Sim } from './core/sim.js';
import { World } from './core/gen.js';
import { Bot, solve } from './core/bot.js';
import { DT } from './core/constants.js';
import { View } from './render/view.js';
import { createAudio } from './audio/audio.js';
import { Input } from './input.js';
import { Hud } from './hud.js';

const FILM_SEED = 7;
const BEST_KEY = 'knockwood.best';

// the judge's door: plays a seeded world with the built-in bot, as fast as the machine can
window.__marble = { solve: (seed, bounces = 300) => solve(Number(seed) | 0, Number(bounces) || 300) };

const params = new URLSearchParams(location.search);
const film = params.has('film') && params.get('film') !== '0';
const fixedSeed = params.has('seed') ? Number(params.get('seed')) | 0 : null;
const touch = window.matchMedia('(pointer: coarse)').matches;
const quality = params.get('q') || (touch && !film ? 'low' : 'high');

const canvas = document.getElementById('view');
const hud = new Hud();
const view = new View(canvas, { quality });
const audio = createAudio();

const load = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};
const save = (v) => {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* private windows may refuse; the best score then lasts as long as the page */
  }
};
let muted = false;
try {
  muted = localStorage.getItem('knockwood.muted') === '1' && !film;
} catch {
  /* ignore */
}

let best = load();
let bestBefore = best;
// which places have ever been reached on this device: something to go back for
const ROOMS_KEY = 'knockwood.rooms';
const rooms = new Set();
try {
  for (const r of JSON.parse(localStorage.getItem(ROOMS_KEY) || '[]')) rooms.add(r);
} catch {
  /* start afresh */
}
function visit(place) {
  if (rooms.has(place)) return;
  rooms.add(place);
  try {
    localStorage.setItem(ROOMS_KEY, JSON.stringify([...rooms]));
  } catch {
    /* ignore */
  }
}
let ease = 1; // coming back to the tab, time picks up gently instead of all at once
let sim;
let bot;
let seed;
let interacted = film;
let dead = false;
let deadT = 0;
let nextBeat = 0;
let lastPlace = null;
let prevB = 0;
let prevX = 0;
let acc = 0;
let beatBest = false;
let cardShown = false;
let thudded = false;
let age = 0;

const input = new Input(canvas, {
  pxPerUnit: () => view.pxPerUnit,
  onActivate: unlockAudio,
  onPress: () => {
    if (dead) {
      if (deadT > 0.22) newRun();
    } else if (!interacted) begin();
  },
});

function unlockAudio() {
  if (muted) return;
  audio.init();
  if (!audio.running) audio.resume()?.catch?.(() => {});
}

function randomSeed() {
  return 1 + Math.floor(Math.random() * 999999);
}

// Until somebody touches it the marble crosses an endless runway. The first touch or nudge
// starts the seeded world from its very beginning, so it is exactly the world `?seed=` names.
function begin() {
  interacted = true;
  hud.setHint('');
  newRun(seed);
}

function newRun(keepSeed) {
  const restarted = dead;
  seed = fixedSeed ?? (film ? FILM_SEED : (keepSeed ?? randomSeed()));
  const waiting = !film && !interacted;
  const world = new World(seed, { tour: film, holding: waiting });
  sim = new Sim(seed, world);
  bot = film ? new Bot(sim, { style: 1 }) : null;
  view.reset(sim);
  // starting from the runway keeps the thumb that started it; a retry does not
  if (keepSeed === undefined) input.reset();
  dead = false;
  deadT = 0;
  acc = 0;
  prevB = sim.b;
  prevX = sim.x;
  nextBeat = 0;
  lastPlace = null;
  beatBest = false;
  cardShown = false;
  thudded = false;
  hud.hideCard();
  hud.setCombo(0);
  document.body.classList.remove('dead');
  audio.setWorld(seed);
  if (restarted) audio.restart();
}

function onEvent(e) {
  view.onEvent(e);
  const sec = sim.section;
  const pan = Math.max(-1, Math.min(1, sim.x / 3.6));
  if (e.type === 'land') {
    audio.land({
      when: audio.time,
      beat: e.row.t,
      dur: sec.beatSec,
      place: e.row.place,
      combo: e.combo,
      perfect: e.perfect,
      kind: e.edge ? 'edge' : e.tile.kind === 'plank' ? 'wood' : e.tile.kind,
      pan,
    });
    hud.setCombo(e.combo);
    if (e.edge) navigator.vibrate?.(12);
  } else if (e.type === 'launch') audio.launch({ pan, dur: e.row.len * sec.beatSec });
  else if (e.type === 'bead') audio.bead({ streak: e.streak, pan });
  else if (e.type === 'near') audio.nearMiss({ pan });
  else if (e.type === 'pass') audio.hazard({ kind: e.hazard.type, pan });
  else if (e.type === 'die') onDeath(e);
}

function onDeath(e) {
  dead = true;
  deadT = 0;
  document.body.classList.add('dead');
  audio.fall({ reason: e.reason === 'skittle' ? 'trap' : e.reason });
  navigator.vibrate?.(e.hazard ? [40, 30, 60] : 35);
  bestBefore = best;
  keepBest();
}

function keepBest() {
  if (sim.score > best && !film && interacted) {
    best = sim.score;
    save(best);
    return true;
  }
  return false;
}

function scheduleAudio() {
  if (!audio.running || dead) return;
  const beatSec = sim.beatSec;
  if (nextBeat < sim.b - 0.05) nextBeat = Math.ceil(sim.b);
  while (nextBeat < sim.b + 0.22 / beatSec) {
    const sec = sim.world.sectionAt(Math.max(0, nextBeat));
    const when = audio.time + Math.max(0, nextBeat - sim.b) * beatSec;
    if (lastPlace !== null && lastPlace !== sec.place) audio.newPlace({ place: sec.place, when });
    lastPlace = sec.place;
    const intensity = sec.phase === 'peak' || sec.phase === 'set' ? 1 : sec.phase === 'mid' ? 0.65 : sec.phase === 'teach' ? 0.4 : 0.15;
    const section = sec.phase === 'peak' || sec.phase === 'set' ? 'peak' : sec.phase === 'mid' ? 'build' : sec.phase === 'teach' ? 'build' : sec.phase;
    audio.beat({ beat: nextBeat, when, dur: sec.beatSec, place: sec.place, intensity, section });
    nextBeat++;
  }
}

let last = performance.now();
let slowFrames = 0;
let frames = 0;
let spent = 0;
let paused = false;

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) return;
  const raw = (now - last) / 1000;
  ease = Math.min(1, ease + Math.max(0, raw) * 0.8);
  const dt = Math.min(0.05, Math.max(0, raw)) * ease * ease;
  last = now;
  age += dt;

  let b = sim.b;
  let x = sim.x;
  if (!dead) {
    acc += dt;
    while (acc >= DT && !dead) {
      acc -= DT;
      prevB = sim.b;
      prevX = sim.x;
      const target = film ? bot.input() : input.update(DT);
      sim.step(target);
      if (sim.events.length) {
        for (const e of sim.events) onEvent(e);
        sim.events.length = 0;
      }
    }
    if (!dead) {
      const a = acc / DT;
      b = prevB + (sim.b - prevB) * a;
      x = prevX + (sim.x - prevX) * a;
    }
  } else {
    deadT += dt;
    if (!thudded && deadT > 0.85) {
      thudded = true;
      audio.thud();
    }
    if (!cardShown && deadT > 0.4 && !film) {
      cardShown = true;
      hud.showRooms(rooms, sim.section.place);
      hud.showCard({ score: sim.score, best, isBest: sim.score > bestBefore, reason: sim.reason, seed, bounces: sim.landings });
    }
    if (film && deadT > 0.9) newRun();
  }

  if (!interacted && input.used) begin();
  else if (!interacted && age > 0.7) hud.setHint(touch ? 'touch' : 'mouse');

  if (interacted && !beatBest && best > 20 && sim.score > best) {
    beatBest = true;
    audio.newBest();
    view.confetti();
  }

  // a recorder that allows sound a moment late still gets it
  if (film && !audio.running && age < 8 && Math.floor(age * 2) !== Math.floor((age - dt) * 2)) audio.resume()?.catch?.(() => {});
  scheduleAudio();
  if (interacted && !dead && !film) visit(sim.section.place);
  view.update(dt, b, x);
  const shown = interacted ? sim.score : 0;
  hud.setScore(shown, Math.max(best, shown));
  const silent = !film && !muted && !audio.running && age > 1.2;
  hud.mute.classList.toggle('silent', silent);
  hud.sound.classList.toggle('on', silent && !touch && !dead);

  // if frames are slow for a while, give up some resolution
  frames++;
  spent += Math.min(raw, 0.1);
  if (spent > 2) {
    if (frames / spent < 48) slowFrames++;
    else slowFrames = 0;
    if (slowFrames >= 2) {
      view.setRatio(view.ratio - 0.25);
      slowFrames = 0;
    }
    frames = 0;
    spent = 0;
  }
}

hud.sound.addEventListener('click', unlockAudio);
// iOS only counts some events as a gesture
window.addEventListener('touchend', unlockAudio, { passive: true });
window.addEventListener('click', unlockAudio);
hud.mute.addEventListener('click', (ev) => {
  ev.stopPropagation();
  // the first press on a silent page means "give me sound", not "mute"
  if (!muted && !audio.running) {
    unlockAudio();
  } else {
    muted = !muted;
    if (!muted) unlockAudio();
  }
  audio.setMuted(muted);
  hud.mute.classList.toggle('muted', muted);
  try {
    localStorage.setItem('knockwood.muted', muted ? '1' : '0');
  } catch {
    /* ignore */
  }
  hud.mute.blur();
});
window.addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  // the run's score is not lost if the tab is closed now
  if (paused) keepBest();
  else if (!dead && !film && interacted) ease = 0;
  audio.setPaused(paused);
  last = performance.now();
});
window.addEventListener('pagehide', keepBest);

if (film) {
  hud.mute.style.display = 'none';
  document.body.classList.add('film');
}
if (muted) {
  hud.mute.classList.add('muted');
  audio.setMuted(true);
} else {
  // browsers that allow sound without a gesture get it from the first bounce
  audio.init();
  audio.resume()?.catch?.(() => {});
}
newRun();
requestAnimationFrame(frame);
window.__knockwood = {
  get sim() {
    return sim;
  },
  view,
  audio,
};
