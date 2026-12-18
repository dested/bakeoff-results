import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { createAudio } from './audio.js';
import { InputManager } from './input.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { simulateMatch } from './sim.js';

/* Public hooks exist synchronously, before fonts / WebGL finish booting. */
let game = null;
const hoops = {
  get quarter() { return game ? game.quarter : 1; },
  get clock() { return game ? game.clock : 0; },
  get score() { return game ? game.score : [0, 0]; },
  get phase() { return game ? game.phase : 'menu'; },
  get done() { return game ? game.done : false; },
  sim(seed, options = {}) { return game ? game.simulate(seed, options) : simulateMatch(seed, options); },
};
window.__hoops = hoops;

const CALLOUT_SOUNDS = new Set([
  'dunk', 'three', 'block', 'steal', 'fire', 'oop', 'buzzer', 'goaltend', 'shove', 'heating', 'final', 'quarter', 'halftime',
]);

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function waitForFonts() {
  try {
    const jobs = [
      document.fonts.load('400 64px Bungee'),
      document.fonts.load('600 32px Rajdhani'),
      document.fonts.load('700 32px Rajdhani'),
      document.fonts.ready,
    ];
    await Promise.race([Promise.allSettled(jobs), sleep(2200)]);
  } catch (e) { /* fonts fall back gracefully */ }
}

function showBootError(err) {
  console.error('[RIMFIRE] boot failed', err);
  const b2 = document.querySelector('#boot .b2');
  if (b2) b2.textContent = 'BOOT FAILED — ' + (err && err.message ? err.message : String(err));
}

async function boot() {
  const params = new URLSearchParams(window.location.search);
  const demoParam = params.get('demo');
  const film = params.has('film') && params.get('film') !== '0';
  const isDemo = demoParam !== null || film;
  const speed = Math.min(4, Math.max(0.25, parseFloat(params.get('speed') || '1') || 1));
  const debug = params.get('debug') === '1';

  await waitForFonts();

  const app = document.getElementById('app');
  const bootEl = document.getElementById('boot');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  canvas.tabIndex = 0;
  app.appendChild(canvas);
  const uiRoot = document.createElement('div');
  uiRoot.id = 'ui';
  app.appendChild(uiRoot);

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: false, depth: true, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: false,
  });
  let rendererName = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
  } catch (e) { /* renderer info is optional */ }
  const softwareGL = /swiftshader|llvmpipe|software|basic render/i.test(rendererName);
  const qualityParam = (params.get('quality') || '').toLowerCase();
  const lowQuality = qualityParam === 'low' || (softwareGL && qualityParam !== 'high');
  const usePost = !lowQuality;
  const renderScale = usePost ? 1 : 0.7;
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, usePost ? 1.5 : 1) * renderScale;

  renderer.setPixelRatio(pixelRatio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = usePost;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05020f');
  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 420);
  camera.position.set(0, 4.9, 13.2);

  const world = new World(scene);
  const fx = new FX(scene);
  const audio = createAudio();
  const input = new InputManager();
  const ui = new UI(uiRoot);

  let composer = null;
  let bloom = null;
  if (usePost) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(pixelRatio());
    const renderPass = new RenderPass(scene, camera);
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.52, 0.55, 0.78);
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloom);
    composer.addPass(outputPass);
  }

  game = new Game({ scene, world, fx, audio, ui });

  let muted = false;
  let autoMode = false;
  let rematchCount = 0;
  let worldTime = 0;

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      if (bloom) bloom.setSize(w, h);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
    fx.setViewport(buf.y, camera.fov);
  }
  window.addEventListener('resize', resize);
  resize();

  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
    ui.setMuted(muted);
  }

  function randomSeed() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function startGame(opts = {}) {
    const mode = opts.mode === '2p' || opts.mode === '1p' || opts.mode === 'cpu' ? opts.mode : '1p';
    const cfg = {
      home: Number.isInteger(opts.home) ? opts.home : 0,
      away: Number.isInteger(opts.away) ? opts.away : 1,
      mode,
      difficulty: opts.difficulty || 'allstar',
      seed: opts.seed ?? randomSeed(),
      music: opts.music || (mode === 'cpu' ? 'film' : 'game'),
      modeLabel: opts.modeLabel || (mode === 'cpu' ? 'CPU SHOWCASE' : mode === '2p' ? '2P VERSUS' : '1P VS CPU'),
    };
    autoMode = mode === 'cpu';
    rematchCount = 0;
    audio.unlock();
    game.startMatch(cfg);
    if (autoMode) {
      ui.setup.home = cfg.home;
      ui.setup.away = cfg.away;
    }
    input.flush();
    return cfg;
  }

  function goMenu() {
    autoMode = false;
    game.paused = false;
    game.enterMenu();
    ui.openTitle();
    audio.startMusic('menu');
    input.flush();
  }

  function startCpuShowcase(seed, music, label) {
    return startGame({
      mode: 'cpu', home: 0, away: 1, difficulty: 'showtime',
      seed: seed ?? randomSeed(), music: music || 'game', modeLabel: label || 'CPU SHOWCASE',
    });
  }

  /* ------------------------- UI wiring ------------------------- */
  ui.on('onHover', () => audio.uiMove());
  ui.on('onClick', (action) => {
    if (action === 'close-howto' || action === 'main-menu' || action === 'quit-menu' || action === 'go-title') audio.uiBack();
    else if (action !== 'toggle-mute') audio.uiSelect();
  });
  ui.on('onSetupChange', (setup) => {
    if (game && game.phase === 'menu' && !game.paused) game.previewTeams(setup.home, setup.away);
  });
  ui.on('onTipOff', (setup) => {
    startGame({
      home: setup.home, away: setup.away, mode: setup.mode, difficulty: setup.difficulty,
      seed: randomSeed(),
      music: setup.mode === 'cpu' ? 'film' : 'game',
      modeLabel: setup.mode === 'cpu' ? 'CPU SHOWCASE' : setup.mode === '2p' ? '2P VERSUS' : '1P VS CPU',
    });
  });
  ui.on('onDemo', () => startCpuShowcase(`demo-${randomSeed()}`, 'game', 'CPU SHOWCASE'));
  ui.on('onRematch', () => {
    const c = game.config;
    if (!c) { goMenu(); return; }
    rematchCount++;
    startGame({
      home: c.home, away: c.away, mode: c.mode,
      difficulty: c.difficulty === 'showtime' ? 'showtime' : c.difficulty,
      seed: `${c.seed}-r${rematchCount}`,
      music: c.music, modeLabel: c.modeLabel,
    });
  });
  ui.on('onNewMatchup', () => {
    const c = game.config;
    if (c) {
      ui.setup.home = c.home;
      ui.setup.away = c.away;
      const mode = c.mode === 'cpu' ? '1p' : c.mode;
      if (mode === '1p' || mode === '2p') ui.setup.mode = mode;
      if (c.difficulty !== 'showtime' && ['rookie', 'allstar', 'legend'].includes(c.difficulty)) ui.setup.difficulty = c.difficulty;
    }
    autoMode = false;
    game.paused = false;
    game.enterMenu();
    ui.openSetup();
    audio.startMusic('menu');
    input.flush();
  });
  ui.on('onMainMenu', () => goMenu());
  ui.on('onResume', () => {
    if (!game.paused) return;
    game.paused = false;
    ui.hidePause();
    input.flush();
  });
  ui.on('onQuit', () => {
    game.paused = false;
    ui.hidePause();
    goMenu();
  });
  ui.on('onMute', toggleMute);
  ui.on('onCallout', (item) => {
    if (!item) return;
    const sound = item.sound;
    if (sound && sound !== 'none' && CALLOUT_SOUNDS.has(sound)) audio.callout(sound);
    if (item.voiceText) {
      setTimeout(() => {
        if (game && game.phase !== 'menu') audio.say(item.voiceText);
      }, 520);
    }
  });
  ui.on('onHowToClosed', () => { input.flush(); });

  input.onGesture = () => { audio.unlock(); };
  audio.setMuted(muted);
  ui.setMuted(muted);

  /* ------------------------- input / pause routing ------------------------- */
  function menuState() {
    if (ui.howtoOpen) return 'title';
    if (ui.$setup && !ui.$setup.classList.contains('hidden')) return 'setup';
    return 'title';
  }

  function pauseGame() {
    if (autoMode || game.paused) return;
    game.paused = true;
    ui.showPause();
    audio.uiBack();
    input.flush();
  }

  function handleGlobals() {
    const g = input.global;
    if (game.phase === 'menu') {
      ui.handleGlobal(g, menuState());
      return;
    }
    if (game.paused) {
      ui.handleGlobal(g, 'paused');
      return;
    }
    if (game.phase === 'final') {
      ui.handleGlobal(g, 'final');
      return;
    }
    if (g.mute) toggleMute();
    if (!autoMode && (g.pause || g.back)) pauseGame();
  }

  /* ------------------------- URL launch modes ------------------------- */
  if (isDemo) {
    document.body.classList.add('film-mode');
    if (film) document.documentElement.style.cursor = 'none';
    const seed = demoParam !== null && demoParam !== '' ? demoParam : (film ? 'film-1996' : 'demo-showcase');
    startCpuShowcase(seed, film ? 'film' : 'game', film ? 'FILM MODE' : 'CPU SHOWCASE');
  } else {
    audio.startMusic('menu');
  }

  /* ------------------------- main loop ------------------------- */
  let last = performance.now();
  let booted = false;
  const NO_CONTROLS = { p1: null, p2: null };
  const perf = { frames: 0, renderMs: 0, fps: 0, acc: 0 };

  function frame(now) {
    requestAnimationFrame(frame);
    const dtRaw = Math.min(0.5, Math.max(0.0005, (now - last) / 1000));
    last = now;

    input.sample(!!(game.config && game.config.mode === '2p'));
    handleGlobals();

    const controls = { p1: input.p1, p2: input.p2 };
    let simDt = 0;
    if (!game.paused) {
      simDt = dtRaw * speed;
      const maxStep = 1 / 30;
      const steps = Math.min(20, Math.max(1, Math.ceil(simDt / maxStep)));
      const step = simDt / steps;
      for (let i = 0; i < steps; i++) game.update(step, i === 0 ? controls : NO_CONTROLS);
      simDt = Math.min(simDt, step * steps);
    }
    ui.update(dtRaw);

    const visDt = game.paused ? dtRaw : Math.min(0.25, simDt);
    worldTime += visDt;
    world.update(visDt, worldTime, {
      hype: game.hype,
      shotClock: game.shotClock,
      scores: game.phase !== 'menu',
    });
    fx.update(Math.min(visDt, 0.1), worldTime);

    camera.position.copy(game.camPos);
    camera.lookAt(game.camLook);
    if (Math.abs(camera.fov - game.camFov) > 0.001) {
      camera.fov = game.camFov;
      camera.updateProjectionMatrix();
    }
    fx.setViewport(renderer.domElement.height, camera.fov);

    const renderT0 = performance.now();
    if (composer) composer.render(dtRaw);
    else renderer.render(scene, camera);
    perf.renderMs = perf.renderMs * 0.85 + (performance.now() - renderT0) * 0.15;
    perf.frames++;
    perf.acc += dtRaw;
    if (perf.acc >= 0.5) {
      perf.fps = perf.frames / perf.acc;
      perf.frames = 0;
      perf.acc = 0;
    }

    if (!booted) {
      booted = true;
      if (bootEl) {
        bootEl.classList.add('gone');
        setTimeout(() => { if (bootEl && bootEl.parentNode) bootEl.parentNode.removeChild(bootEl); }, 450);
      }
    }
  }

  if (debug) {
    window.__rimfire = {
      game, world, fx, audio, input, ui, renderer, camera, composer, bloom, scene, perf,
      quality: { low: lowQuality, usePost, softwareGL, rendererName, renderScale },
      hooks: hoops, startGame, startCpuShowcase, goMenu, pauseGame, toggleMute,
      get autoMode() { return autoMode; },
      get muted() { return muted; },
    };
  }

  requestAnimationFrame(frame);
}

boot().catch(showBootError);
