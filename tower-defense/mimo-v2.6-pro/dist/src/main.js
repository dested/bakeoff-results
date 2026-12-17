// Entry: mounts the game, exposes window.__td, handles film mode.
import { Sim, publicTowers, publicSpots, play, PURCHASES, TOWER_TYPES, SPOTS, WAVES } from './sim.js';
import { Game } from './game.js';
import { initAudio, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';

// ---- scriptable API ----
window.__td = {
  play(seed = 1, orders = []) {
    return play(seed, orders);
  },
  towers: publicTowers(),
  spots: publicSpots(),
  // extra helpers (not required, but useful for probing)
  waves: WAVES.map((w, i) => ({
    wave: i + 1,
    groups: w.groups.map((g) => ({ enemy: g.enemy, count: g.count, interval: g.interval, delay: g.delay })),
    reward: w.reward,
  })),
  simulate(seed, orders) {
    const sim = new Sim(seed, { orders });
    const r = sim.run();
    return { ...r, towerCount: sim.towers.length, orderLog: sim._orderLog };
  },
};

// ---- boot ----
async function boot() {
  initAudio();

  const canvas = document.getElementById('game');
  const filmOrders = await loadFilmOrders();

  const game = new Game(canvas, {
    film: FILM,
    seed: 1,
    orders: FILM ? filmOrders : null,
    autoPilot: FILM,
  });
  if (FILM && filmOrders && filmOrders.length) {
    // Start the recording mid-dive so the 60s film shows the real mid-game.
    try {
      const presim = presimTo(filmOrders, 12);
      game.sim = presim;
      game.lastWave = Math.max(0, presim.wave - 1); // so the wave banner fires on screen
      // the sim already holds the remaining orders — it will keep playing itself
      game.pendingAuto = [];
      game.autoPilot = false;
      game.speedIdx = 1;
      // open on the wave banner, then pour on the speed
      setTimeout(() => { if (game.speedIdx === 1) game.speedIdx = 3; }, 2200);
    } catch (e) {
      console.warn('presim failed', e);
    }
  }
  window.__game = game;

  // fit canvas
  const fit = () => {
    const pad = 0;
    const vw = window.innerWidth - pad;
    const vh = window.innerHeight - pad;
    const scale = Math.min(vw / 1920, vh / 1080);
    canvas.style.width = `${1920 * scale}px`;
    canvas.style.height = `${1080 * scale}px`;
  };
  fit();
  window.addEventListener('resize', fit);

  if (!FILM) {
    canvas.addEventListener('pointermove', (e) => game.onPointerMove(e.clientX, e.clientY));
    canvas.addEventListener('pointerdown', (e) => {
      initAudio();
      game.onPointerDown(e.clientX, e.clientY);
    });
    window.addEventListener('keydown', (e) => {
      if (game.onKey(e.key)) e.preventDefault();
    });
    const help = document.getElementById('help');
    if (help) help.style.display = 'block';
  } else {
    // Film: no interaction, auto-play, start audio immediately
    document.body.classList.add('film');
    // slight cinematic zoom drift
    filmZoom(canvas);
    // auto-pilot already set via orders
    game.autoPilot = true;
    game.speedIdx = 2; // 2x — readable but covers ground
  }

  // main loop
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    // fixed-ish 60fps draw
    game.update(dt);
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // film: keep trying to start audio
  if (FILM) {
    const tryAudio = () => {
      initAudio();
      sfx.wave();
    };
    setTimeout(tryAudio, 100);
    setTimeout(tryAudio, 600);
    setTimeout(tryAudio, 1500);
    window.addEventListener('pointerdown', tryAudio, { once: true });
    window.addEventListener('keydown', tryAudio, { once: true });
  }
}

async function loadFilmOrders() {
  try {
    const r = await fetch('./win.json');
    if (r.ok) {
      const data = await r.json();
      return data.orders;
    }
  } catch (_) { /* file may be missing in odd setups */ }
  return null;
}

// Fast-forward a sim to a target wave using the same orders, then hand the
// live state to the renderer. Still the real simulation — just starting late.
function presimTo(orders, targetWave) {
  const sim = new Sim(1, { orders: orders || [] });
  // release all orders like play() does, but step quickly
  const maxSteps = 60 * 60 * 30;
  for (let i = 0; i < maxSteps; i++) {
    sim.step(1 / 60);
    if (sim.wave >= targetWave) break;
    if (sim.status !== 'playing') break;
  }
  return sim;
}

function filmZoom(canvas) {
  let t = 0;
  setInterval(() => {
    t += 0.016;
    const s = 1 + Math.sin(t * 0.12) * 0.02;
    canvas.style.transform = `scale(${s})`;
    canvas.style.transformOrigin = '50% 45%';
  }, 16);
}

boot();
