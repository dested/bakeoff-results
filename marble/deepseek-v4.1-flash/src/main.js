import {
  Simulation,
  Bot,
  solve,
  steerToward,
  normalizeSeed,
  DT,
  BEAT,
  ACT_LEN,
  MAX_X,
  clamp,
} from './sim.js';
import { actTitle } from './themes.js';
import { GameRenderer } from './renderer.js';
import { AudioEngine } from './audio.js';

const FILM_SEED = 20260617;
const BEST_KEY = 'zellige.best.v1';

const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('stage'),
  score: $('score'),
  best: $('best'),
  bestMobile: $('best-mobile'),
  pearls: $('pearls'),
  intro: $('intro-title'),
  actCard: $('act-card'),
  actKicker: $('act-kicker'),
  actName: $('act-name'),
  callout: $('callout'),
  hint: $('hint'),
  hintIcon: $('hint-icon'),
  hintText: $('hint-text'),
  death: $('death'),
  deathKicker: $('death-kicker'),
  deathTitle: $('death-title'),
  deathScore: $('death-score'),
  deathBest: $('death-best'),
  deathPearls: $('death-pearls'),
  deathSeed: $('death-seed'),
  deathFoot: $('death-foot'),
  again: $('again'),
};

const params = new URLSearchParams(window.location.search);
const film = params.get('film') === '1';
const seedParamRaw = params.get('seed');
const fixedSeed = seedParamRaw !== null && seedParamRaw !== '';
const urlSeed = fixedSeed ? normalizeSeed(seedParamRaw) : null;
if (film) document.body.classList.add('film');

const loadBest = () => {
  if (film) return 0;
  try {
    const n = parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (e) {
    return 0;
  }
};
const saveBest = (n) => {
  if (film) return;
  try {
    window.localStorage.setItem(BEST_KEY, String(n));
  } catch (e) {
    // storage may be unavailable; the in-memory best still works for this run
  }
};

function randomSeed() {
  return Math.floor(Math.random() * 899999) + 100000;
}

const game = {
  film,
  fixedSeed,
  state: 'playing',
  seed: 0,
  sim: null,
  bot: null,
  renderer: null,
  audio: null,
  best: loadBest(),
  targetX: 0,
  keyDir: 0,
  pointerType: 'mouse',
  steerPointerId: null,
  touching: false,
  everSteered: false,
  hasSteered: false,
  accum: 0,
  deathTimer: 0,
  deadTimer: 0,
  pendingRestart: false,
  lastAct: 0,
  initialRun: true,
  holding: false,
  pendingIntro: false,
  introTimer: 0,
  hintTimer: 0,
  actTimer: 0,
  calloutTimer: 0,
  lastNearCallout: -10,
  lastPearlCallout: -10,
  frameNow: 0,
};

const coarse = (() => {
  try {
    return window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);
  } catch (e) {
    return false;
  }
})();

if (coarse) {
  ui.hintIcon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.2" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 19.2c1.6-3 4-4.4 7-4.4s5.4 1.4 7 4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M2.2 15.6L5 18.4l2.8-2.8M21.8 15.6L19 18.4l-2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/></svg>';
  ui.hintText.textContent = 'slide to steer';
}

function targetFromPointer(clientX, pointerType) {
  const w = window.innerWidth || 1;
  let nx;
  if (pointerType === 'mouse') {
    nx = (clientX / w) * 2 - 1;
  } else {
    const u = clamp((clientX / w - 0.07) / 0.86, 0, 1);
    nx = u * 2 - 1;
  }
  return clamp(nx, -1, 1) * MAX_X;
}

function popEl(el) {
  if (!el) return;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function updateScore(score, pop = true) {
  ui.score.textContent = String(score);
  if (pop) popEl(ui.score);
  if (!film && score > game.best) {
    game.best = score;
    saveBest(score);
    ui.best.textContent = String(game.best);
    ui.bestMobile.textContent = String(game.best);
    popEl(ui.best);
  }
}

function updatePearls(n, pop = true) {
  ui.pearls.textContent = String(n);
  if (pop) popEl(ui.pearls);
}

function refreshBestUi() {
  ui.best.textContent = String(game.best);
  ui.bestMobile.textContent = String(game.best);
}

function hideHint() {
  if (!ui.hint.classList.contains('show')) return;
  ui.hint.classList.remove('show');
  ui.hint.classList.add('gone');
}

function scheduleHint() {
  if (film) return;
  if (game.everSteered) return;
  clearTimeout(game.hintTimer);
  game.hintTimer = setTimeout(() => {
    if (!game.everSteered && game.state === 'playing' && !film) {
      ui.hint.classList.remove('gone');
      ui.hint.classList.add('show');
    }
  }, 850);
}

function releaseHold() {
  if (!game.holding) return;
  game.holding = false;
  game.pendingIntro = false;
  ui.intro.classList.remove('show');
  clearTimeout(game.introTimer);
}

function showIntro() {
  ui.intro.classList.remove('show');
  void ui.intro.offsetWidth;
  ui.intro.classList.add('show');
  clearTimeout(game.introTimer);
  game.holding = !film;
  game.introTimer = setTimeout(() => {
    ui.intro.classList.remove('show');
    game.holding = false;
  }, 3250);
}

function showActCard(act) {
  const t = actTitle(act, game.seed);
  ui.actKicker.textContent = t.kicker;
  ui.actName.textContent = t.name;
  ui.actCard.classList.remove('show');
  void ui.actCard.offsetWidth;
  ui.actCard.classList.add('show');
  clearTimeout(game.actTimer);
  game.actTimer = setTimeout(() => ui.actCard.classList.remove('show'), 3250);
}

function showCallout(text, kind, now) {
  if (kind === 'glimmer') {
    if (now - game.lastNearCallout < 0.55) return;
    game.lastNearCallout = now;
  } else {
    if (now - game.lastPearlCallout < 0.3) return;
    game.lastPearlCallout = now;
  }
  ui.callout.textContent = text;
  ui.callout.className = '';
  void ui.callout.offsetWidth;
  ui.callout.className = `show ${kind}`;
}

function markSteered() {
  game.hasSteered = true;
  if (!game.everSteered) {
    game.everSteered = true;
    hideHint();
  }
  if (game.state === 'playing') document.body.classList.add('steering');
}

function startRun(seed, opts = {}) {
  const initial = !!opts.initial;
  const sim = new Simulation(seed);
  game.sim = sim;
  game.seed = sim.seed;
  game.bot = film ? new Bot(sim) : null;
  game.state = 'playing';
  game.accum = 0;
  game.deathTimer = 0;
  game.deadTimer = 0;
  game.pendingRestart = false;
  game.targetX = 0;
  game.keyDir = 0;
  game.steerPointerId = null;
  game.touching = false;
  game.hasSteered = false;
  game.lastAct = 0;
  game.lastNearCallout = -10;
  game.lastPearlCallout = -10;
  game.initialRun = initial;
  game.holding = false;

  document.body.classList.remove('steering');
  ui.death.classList.remove('show');
  ui.death.setAttribute('aria-hidden', 'true');
  ui.callout.className = '';
  ui.actCard.classList.remove('show');
  clearTimeout(game.actTimer);

  game.renderer.reset(sim);
  game.audio.onReset(sim);

  ui.score.textContent = '0';
  ui.pearls.textContent = '0';
  refreshBestUi();

  if (initial) {
    ui.intro.classList.remove('show');
    clearTimeout(game.introTimer);
    game.holding = !film;
    game.pendingIntro = !film;
    scheduleHint();
  } else {
    game.pendingIntro = false;
    ui.intro.classList.remove('show');
    clearTimeout(game.introTimer);
    if (game.everSteered) hideHint();
    else scheduleHint();
  }
  if (film) {
    game.audio.init();
    game.audio.tryResume();
  }
}

function enterDying(ev) {
  hideHint();
  game.state = 'dying';
  game.deathTimer = 0;
  game.deadTimer = 0;
  game.pendingRestart = false;
  game.deathReason = ev.reason || 'gap';
  document.body.classList.remove('steering');
}

function enterDead() {
  game.state = 'dead';
  game.deadTimer = 0;
  const sim = game.sim;
  const gap = game.deathReason !== 'hazard';
  ui.deathKicker.textContent = gap ? 'FELL THROUGH A GAP' : 'CLIPPED A THORN';
  ui.deathTitle.textContent = gap ? 'The sea took it.' : 'A thorn caught it.';
  ui.deathScore.textContent = String(sim.row);
  ui.deathBest.textContent = String(game.best);
  ui.deathPearls.textContent = String(sim.pearls);
  ui.deathSeed.textContent = String(game.seed);
  ui.deathFoot.textContent = game.fixedSeed
    ? `THIS WORLD AGAIN · SEED ${game.seed} · TAP TO RETRY`
    : 'A NEW WORLD EACH TIME · PIN ONE WITH ?SEED=';
  ui.death.classList.add('show');
  ui.death.setAttribute('aria-hidden', 'false');
}

function restart() {
  clearTimeout(game.introTimer);
  clearTimeout(game.actTimer);
  let nextSeed;
  if (film) {
    nextSeed = urlSeed != null ? urlSeed : FILM_SEED;
  } else if (game.fixedSeed) {
    nextSeed = urlSeed;
  } else {
    nextSeed = randomSeed();
    if (nextSeed === game.seed) nextSeed = (nextSeed + 7919) % 900000 + 100000;
  }
  startRun(nextSeed, { initial: false });
}

function processEvents(events) {
  const sim = game.sim;
  let pearlSeen = false;
  let nearSeen = false;
  let deathSeen = null;
  for (const ev of events) {
    if (ev.type === 'land') {
      const act = Math.floor(ev.row / ACT_LEN);
      if (act !== game.lastAct) {
        game.lastAct = act;
        if (act > 0) showActCard(act);
      }
      updateScore(sim.row, true);
    } else if (ev.type === 'pearl') {
      pearlSeen = true;
      updatePearls(sim.pearls, true);
    } else if (ev.type === 'nearMiss') {
      nearSeen = true;
    } else if (ev.type === 'death') {
      deathSeen = ev;
    }
  }
  game.audio.handleEvents(events, sim);
  game.renderer.onSimEvents(events);
  if (pearlSeen) showCallout('pearl', 'pearl', game.frameNow);
  if (nearSeen) showCallout('glimmer', 'glimmer', game.frameNow);
  if (deathSeen) enterDying(deathSeen);
}

// ------------------------------------------------------------------ input

function onPointerDown(e) {
  if (e.target && e.target.closest && e.target.closest('#again')) {
    if (game.state === 'dead' || game.state === 'dying') restart();
    return;
  }
  if (game.state === 'dead') {
    restart();
    return;
  }
  if (game.state === 'playing' && game.holding) releaseHold();
  if (game.state === 'dying') {
    game.pendingRestart = true;
    return;
  }
  game.audio.init();
  game.audio.tryResume();
  if (film) return;
  if (e.pointerType === 'mouse') {
    game.pointerType = 'mouse';
    game.targetX = targetFromPointer(e.clientX, 'mouse');
    markSteered();
  } else {
    game.steerPointerId = e.pointerId;
    game.pointerType = e.pointerType || 'touch';
    game.touching = true;
    game.targetX = targetFromPointer(e.clientX, game.pointerType);
    markSteered();
  }
}

function onPointerMove(e) {
  if (film || game.state !== 'playing') return;
  if (e.pointerType === 'mouse') {
    game.pointerType = 'mouse';
    game.targetX = targetFromPointer(e.clientX, 'mouse');
    if (!game.everSteered) markSteered();
  } else if (e.pointerId === game.steerPointerId) {
    game.targetX = targetFromPointer(e.clientX, e.pointerType || 'touch');
    markSteered();
  }
}

function onPointerUp(e) {
  if (e.pointerId === game.steerPointerId) {
    game.steerPointerId = null;
    game.touching = false;
  }
}

const keys = new Set();
function onKeyDown(e) {
  if (game.state === 'playing' && game.holding && e.key !== 'm' && e.key !== 'M') releaseHold();
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    keys.add('left');
    if (game.state === 'playing' && !film) {
      markSteered();
      e.preventDefault();
    }
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    keys.add('right');
    if (game.state === 'playing' && !film) {
      markSteered();
      e.preventDefault();
    }
  } else if (e.key === ' ' || e.key === 'Enter') {
    if (game.state === 'dead') {
      e.preventDefault();
      restart();
    } else if (game.state === 'dying') {
      e.preventDefault();
      game.pendingRestart = true;
    }
  } else if (e.key === 'm' || e.key === 'M') {
    if (game.audio) game.audio.setMuted(!game.audio.muted);
  }
  game.keyDir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
}
function onKeyUp(e) {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.delete('left');
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.delete('right');
  game.keyDir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
}

window.addEventListener('pointerdown', onPointerDown, { passive: true });
window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('pointerup', onPointerUp, { passive: true });
window.addEventListener('pointercancel', onPointerUp, { passive: true });
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
window.addEventListener('blur', () => {
  keys.clear();
  game.keyDir = 0;
  game.steerPointerId = null;
  game.touching = false;
});
window.addEventListener('contextmenu', (e) => {
  if (game.state === 'playing' && !film) e.preventDefault();
});

// ------------------------------------------------------------------- boot

// The solver only needs the deterministic simulation, so expose it before
// touching WebGL in case this browser cannot create a context.
window.__marble = { solve };

const canvas = ui.canvas;
let renderer;
try {
  renderer = new GameRenderer(canvas, fixedSeed ? urlSeed : FILM_SEED, { film, quality: params.get('quality') || undefined });
} catch (err) {
  console.error('Zellige failed to start WebGL', err);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:Georgia,serif;color:#fff5e2;background:#1f4f7e;z-index:999;';
  box.textContent = 'Zellige needs WebGL2, which this browser could not open.';
  document.body.appendChild(box);
  throw err;
}
game.renderer = renderer;
const audio = new AudioEngine();
game.audio = audio;
audio.init();
if (film) {
  audio.tryResume();
  const kick = setInterval(() => {
    if (audio.ctx && audio.ctx.state === 'running') {
      clearInterval(kick);
      return;
    }
    audio.tryResume();
  }, 450);
}

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 120));

const initialSeed = fixedSeed ? urlSeed : film ? FILM_SEED : randomSeed();
startRun(initialSeed, { initial: true });

window.__marble = {
  solve,
  get seed() {
    return game.seed;
  },
  get state() {
    return game.state;
  },
  get bounces() {
    return game.sim ? game.sim.row : 0;
  },
  get best() {
    return game.best;
  },
  get audioState() {
    return audio.ctx ? audio.ctx.state : 'none';
  },
  get seedCount() {
    return 1;
  },
  get quality() {
    return renderer.quality;
  },
  get gpu() {
    return renderer.gpu;
  },
  get fps() {
    return Math.round(fpsEma * 10) / 10;
  },
  get frames() {
    return frameCount;
  },
  get simTime() {
    return game.sim ? Math.round(game.sim.time * 100) / 100 : 0;
  },
  get skyDbg() {
    const u = renderer.sky.material.uniforms;
    return { top: u.uTop.value.getHexString(), horizon: u.uHorizon.value.getHexString(), clouds: u.uClouds.value, cam: renderer.camera.position.toArray().map((n) => +n.toFixed(2)), look: renderer.lookX };
  },
  get dbg() {
    return { holding: game.holding, targetX: game.targetX, x: game.sim ? game.sim.x : 0, vx: game.sim ? game.sim.vx : 0, row: game.sim ? game.sim.row : 0, u: game.sim ? game.sim.u : 0, alive: game.sim ? game.sim.alive : false, pointerType: game.pointerType, hasSteered: game.hasSteered, accum: game.accum, keyDir: game.keyDir };
  },
  get renderInfo() {
    const i = renderer.renderer.info.render;
    return { calls: i.calls, tris: i.triangles, geometries: renderer.renderer.info.memory.geometries, textures: renderer.renderer.info.memory.textures };
  },
  renderer,
};

let lastTs = performance.now();
let fpsEma = 60;
let frameCount = 0;
document.addEventListener('visibilitychange', () => {
  lastTs = performance.now();
});
function frame(ts) {
  const rawDt = Math.max(0, (ts - lastTs) / 1000);
  lastTs = ts;
  frameCount++;
  const dt = Math.min(0.5, rawDt);
  if (rawDt > 0.0005) fpsEma += (1 / rawDt - fpsEma) * 0.12;
  game.frameNow += dt;
  const sim = game.sim;

  if (game.state === 'playing' && sim && !game.holding) {
    game.accum += dt;
    let steps = 0;
    while (game.accum >= DT && steps < 60) {
      let steer;
      if (film) {
        steer = game.bot.steer(DT);
      } else {
        if (game.keyDir !== 0) {
          game.targetX = clamp(game.targetX + game.keyDir * 5.8 * DT, -MAX_X, MAX_X);
        }
        steer = steerToward(game.targetX, sim.x, sim.vx, DT);
      }
      sim.step(DT, steer);
      game.accum -= DT;
      steps++;
      if (!sim.alive) {
        game.accum = 0;
        break;
      }
    }
    if (steps >= 60) game.accum = 0;
    const events = sim.drainEvents();
    if (events.length) processEvents(events);
  } else if (game.state === 'dying') {
    game.deathTimer += dt;
    if (game.deathTimer >= 0.62) {
      if (game.pendingRestart) {
        restart();
      } else if (film) {
        game.state = 'dead';
        game.deadTimer = 0;
        game.pendingRestart = false;
      } else {
        enterDead();
      }
    }
  } else if (game.state === 'dead') {
    game.deadTimer += dt;
    if (film && game.deadTimer > 0.9) restart();
  }

  const sfx = renderer.popSfx();
  if (sfx.length) audio.handleRendererSfx(sfx);

  const showGuide =
    !film &&
    game.state === 'playing' &&
    game.hasSteered &&
    (game.pointerType === 'mouse' || game.touching);

  renderer.update(dt, sim, { guide: showGuide, guideX: game.targetX });
  renderer.render();
  if (game.pendingIntro && game.state === 'playing') {
    game.pendingIntro = false;
    showIntro();
  }
  requestAnimationFrame(frame);
}

// Keep best across tabs when possible.
window.addEventListener('storage', (e) => {
  if (e.key === BEST_KEY && !film) {
    const n = parseInt(e.newValue || '0', 10);
    if (Number.isFinite(n) && n > game.best) {
      game.best = n;
      refreshBestUi();
    }
  }
});

requestAnimationFrame((ts) => {
  lastTs = ts;
  requestAnimationFrame(frame);
});
