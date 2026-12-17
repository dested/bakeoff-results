// LAST REEF — glue: game loop, headless API, film director.
import { Game, play as simPlay } from './sim.js';
import { CFG, MAP, TOWERS, TOWER_ORDER } from './data.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Sfx } from './audio.js';
import { Director } from './film.js';

const params = new URLSearchParams(location.search);
const film = params.has('film');
const DT = CFG.dt;
const MAX_STEPS = film ? 90 : 36;
const FILM_START_WAVE = +params.get('startWave') || 16;

let seed = +params.get('seed') || 1;
let game = new Game(seed, { events: true });
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sfx = new Sfx();
let ui = null;
let director = null;

function newGame(s) {
  seed = s || ((Math.random() * 1e9) | 0) || 1;
  game = new Game(seed, { events: true });
  renderer.setGame && renderer.setGame(game);
  ui.setGame(game);
  if (director) { director.reset(game); }
  window.__td.game = game;
}

ui = new UI({ game, renderer, sfx, root: document.getElementById('hud'), film, newGame });

// ---- headless API used by the judges and by tools
window.__td = {
  play: (s, orders) => simPlay(s, orders),
  towers: TOWER_ORDER.map((id) => ({ id, name: TOWERS[id].name, cost: TOWERS[id].cost })),
  spots: MAP.spots.map((p) => ({ id: p.id, x: p.x, y: p.y })),
  game,
  sfx,
  version: 1,
};

// ---- unlock audio on any gesture
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'mousedown', 'click']) addEventListener(ev, () => sfx.unlock(), { capture: true });
if (film) { sfx.unlock(); setInterval(() => sfx.unlock(), 500); }

if (film) {
  fetch('win.json').then((r) => r.json()).then((orders) => {
    director = new Director(orders, { startWave: FILM_START_WAVE });
    director.restart = () => newGame(1);
    director.reset(game);
    ui.state.paused = false;
  }).catch((e) => console.warn('film: win.json missing', e));
  ui.state.paused = true; // until the director is ready
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(film ? 0.25 : 0.1, Math.max(0, (now - last) / 1000)); last = now;
  const st = ui.state;
  if (director) director.update(game, ui, dtReal);
  if (!st.paused && game.phase === 'play') {
    acc += dtReal * st.speed;
    let n = 0;
    while (acc >= DT && n < MAX_STEPS && game.phase === 'play') { if (director) director.beforeStep(game); game.step(); acc -= DT; n++; }
    if (n >= MAX_STEPS) acc = 0;
  } else acc = 0;
  const evs = game.drainEvents();
  if (evs.length) { renderer.onEvents(evs, game, st); sfx.onEvents(evs, game, st); ui.onEvents(evs, game); }
  renderer.draw(game, st, acc / DT, dtReal, now / 1000);
  sfx.update(game, dtReal, st);
  ui.update(game, dtReal);
}
requestAnimationFrame(frame);
