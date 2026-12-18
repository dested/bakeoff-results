// RIM RIOT entry: boot, modes (menu / demo / film), window.__hoops test hooks.
import { createInput } from './input.js';
import { createAudio } from './audio/index.js';
import { createUI, createMenuInput } from './ui/index.js';
import { Game } from './game/game.js';
import { runMatch, configForSeed } from './sim/match.js';
import { TEAMS, PLAYERS } from './shared/teams.js';
import { RNG } from './sim/rng.js';

const params = new URLSearchParams(location.search);
const film = params.has('film');
const demoSeed = params.has('demo') ? (parseInt(params.get('demo'), 10) || 1) : null;
const quality = params.get('q') || 'high';
const speed = parseFloat(params.get('speed') || '1') || 1;

const hoops = window.__hoops = {
  quarter: 1, clock: 120, score: [0, 0], phase: 'boot', done: false, ready: false,
  // Plays a whole computer-vs-computer match without drawing. Deterministic per seed.
  sim(seed) {
    const r = runMatch(seed | 0 || 1, {});
    return { score: r.score, quarters: r.quarters, dunks: r.dunks, seconds: r.seconds };
  },
};

function sync(game) {
  const w = game.world;
  if (!w) return;
  hoops.quarter = w.period; hoops.clock = Math.round(w.clock * 100) / 100;
  hoops.score = [w.score[0], w.score[1]];
  hoops.phase = game.mode === 'menu' ? 'menu' : (game.state === 'replay' ? 'replay' : w.phase);
  hoops.done = (game.mode === 'demo' || game.mode === 'film' || game.mode === 'play') && w.phase === 'final';
}

async function boot() {
  const canvas = document.getElementById('gl');
  const uiCanvas = document.getElementById('ui');
  const T = [performance.now()];
  const input = createInput();
  const audio = createAudio(); T.push(performance.now());
  const ui = createUI({ canvas: uiCanvas, audio, teams: TEAMS, players: PLAYERS }); T.push(performance.now());

  // --- audio: no user gesture may ever happen (film), so keep trying
  const tryUnlock = () => { try { audio.unlock(); } catch (e) { /* ignore */ } };
  tryUnlock();
  const unlockTimer = setInterval(() => { if (audio.running) { clearInterval(unlockTimer); } else tryUnlock(); }, 150);
  for (const t of ['pointerdown', 'keydown', 'touchstart', 'mousedown', 'click', 'gamepadconnected', 'mousemove', 'wheel', 'focus']) window.addEventListener(t, tryUnlock, { passive: true });
  document.addEventListener('visibilitychange', tryUnlock);

  // M mutes; losing focus pauses a running match
  let muted = false;
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) { muted = !muted; audio.setVolumes({ master: muted ? 0 : 0.9 }); } });
  window.addEventListener('blur', () => { if (hoops.game && hoops.game.mode === 'play' && hoops.game.state === 'play' && hoops.game.world.phase !== 'final' && !hoops.game.ui.blocking) hoops.game.setPaused(true); });

  const mode = film ? 'film' : demoSeed !== null ? 'demo' : 'menu';
  const game = new Game({ canvas, input, audio, ui, quality, speed, mode });
  T.push(performance.now()); hoops.bootT = T.map((t) => Math.round(t));
  hoops.game = game; hoops.bootStart = performance.now();
  hoops.step = (n) => game.debugStep(n); hoops.advance = (s, k) => game.advance(s, k); hoops.dunk = (id, i, d, z) => game.debugDunk(id, i, d, z); Object.defineProperty(hoops, 'perf', { get: () => game.perf }); Object.defineProperty(hoops, 'bootMs', { get: () => game.firstFrameAt ? game.firstFrameAt : null });

  const attractConfig = () => {
    const r = new RNG((Math.random() * 1e9) | 0);
    const t0 = r.int(4); let t1 = r.int(4); if (t1 === t0) t1 = (t1 + 1) % 4;
    return { teams: [t0, t1], humans: [], difficulty: 1, seed: (Math.random() * 1e9) | 0, mode: 'cpu' };
  };

  if (mode === 'film') {
    game.startMatch(Object.assign(configForSeed(parseInt(params.get('fseed') || FILM_SEED, 10), { difficulty: 2, film: true, quarterSeconds: FILM_QUARTER, breakSeconds: 3, mode: 'cpu' }), { intro: true }));
    audio.music.start('game');
  } else if (mode === 'demo') {
    game.startMatch(Object.assign(configForSeed(demoSeed, { difficulty: 1, mode: 'cpu' }), { intro: true }));
    audio.music.start('game');
  } else {
    // menu: attract mode (computer vs computer in the background) with the menu over it
    game.startMatch(attractConfig());
    game.mode = 'menu';
    audio.music.start('menu');
    startMenu(game, ui, audio, input);
  }
  await Promise.race([Promise.all([game.warm(), ui.warm ? ui.warm() : null]), new Promise((r) => setTimeout(r, 7000))]);
  document.getElementById('boot').style.opacity = '0';
  setTimeout(() => document.getElementById('boot').remove(), 600);
  game.start();
  setInterval(() => sync(game), 50);
  hoops.ready = true;
}

const FILM_SEED = 140;
const FILM_QUARTER = 18;

function startMenu(game, ui, audio, input) {
  let inMatch = false;
  const mi = createMenuInput({ onEvent: (ev) => onMenuEvent(ev) });
  game.menuInput = mi;
  const randomAttract = () => {
    const r = new RNG((Math.random() * 1e9) | 0);
    const t0 = r.int(4); let t1 = r.int(4); if (t1 === t0) t1 = (t1 + 1) % 4;
    return { teams: [t0, t1], humans: [], difficulty: 1, seed: (Math.random() * 1e9) | 0, mode: 'cpu' };
  };
  const toMenu = () => {
    inMatch = false;
    ui.hideAll && ui.hideAll();
    game.state = 'play';
    game.startMatch(randomAttract());
    game.mode = 'menu';
    audio.music.start('menu');
    ui.showMenu('title');
  };
  const begin = (config) => {
    inMatch = true;
    game.mode = 'play';
    ui.hideAll && ui.hideAll();
    game.startMatch(Object.assign({}, config, { intro: true }));
    audio.music.start('game');
  };
  ui.onStart = (config) => begin(config);
  ui.onIntroDone = () => game.introDone();
  ui.onBreakDone = () => { if (game.world && game.world.phase === 'break') game.world.skipBreak(); };
  ui.onFinal = (choice) => {
    if (choice === 'rematch') begin(Object.assign({}, game.config, { seed: (Math.random() * 1e9) | 0 }));
    else toMenu();
  };
  ui.onPause = (choice) => {
    if (choice === 'resume') game.setPaused(false);
    else if (choice === 'restart') { game.setPaused(false); begin(Object.assign({}, game.config, { seed: (Math.random() * 1e9) | 0 })); }
    else { game.setPaused(false); toMenu(); }
  };
  function onMenuEvent(ev) {
    audio.unlock();
    if (!inMatch) { ui.menuInput(ev); return; }
    if (ui.blocking) { ui.menuInput(ev); return; }          // intro / break / final / pause screens
    if (game.state === 'replay') { if (ev.type === 'confirm') game.skipReplay(); return; }
    // pause: Start / P, or Esc on the keyboard (the gamepad B button is SHOVE in a match, never pause)
    if (ev.type === 'start' || (ev.type === 'back' && ev.src === 'kb')) game.setPaused(true);
  }
  game.toMenu = toMenu;
  ui.showMenu('title');
}

boot().catch((e) => { console.error('boot failed', e); document.getElementById('boot') && (document.getElementById('boot').innerHTML = '<b style="font-size:32px">ERROR</b><i>' + e.message + '</i>'); });
