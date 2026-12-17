import { SoundEngine } from './audio';
import { FilmDirector } from './film';
import { ArenaRenderer } from './renderer';
import { AntMazeSimulation } from './simulation';
import type { PublicAntsTelemetry } from './types';

declare global {
  interface Window {
    __ants: PublicAntsTelemetry;
  }
}

const DEFAULT_SEED = 21;
const DEFAULT_ANTS = 96;
const FIXED_DT = 1 / 60;

type SpeedSetting = 1 | 2 | 5 | 20 | 'max';

function parseParams(): {
  seed: number;
  speed: SpeedSetting;
  film: boolean;
  ants: number;
  inside: boolean;
} {
  const qs = new URLSearchParams(window.location.search);
  const rawSeed = qs.get('seed');
  let seed = DEFAULT_SEED;
  if (rawSeed !== null && rawSeed.trim() !== '' && !Number.isNaN(Number(rawSeed))) {
    seed = Math.floor(Number(rawSeed));
  }

  const film = qs.get('film') === '1' || qs.get('film') === 'true';

  const rawSpeed = (qs.get('speed') ?? '').toLowerCase();
  let speed: SpeedSetting = 1;
  if (rawSpeed === 'max') speed = 'max';
  else if (rawSpeed === '20') speed = 20;
  else if (rawSpeed === '5') speed = 5;
  else if (rawSpeed === '2') speed = 2;
  else if (rawSpeed !== '' && !Number.isNaN(Number(rawSpeed))) {
    const n = Number(rawSpeed);
    if (n >= 40) speed = 'max';
    else if (n >= 15) speed = 20;
    else if (n >= 4) speed = 5;
    else if (n >= 1.5) speed = 2;
    else speed = 1;
  }

  const rawAnts = qs.get('ants');
  const ants =
    rawAnts !== null && !Number.isNaN(Number(rawAnts))
      ? Math.max(10, Math.min(260, Math.round(Number(rawAnts))))
      : DEFAULT_ANTS;

  const inside = qs.get('inside') === '1';

  return { seed, speed, film, ants, inside };
}

function formatSimTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function init(): void {
  const params = parseParams();

  const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
  const renderer = new ArenaRenderer(canvas);
  const sim = new AntMazeSimulation(params.seed, params.ants);
  const audio = new SoundEngine(params.film);
  const director = params.film ? new FilmDirector() : null;

  // Exposed public telemetry object (strictly required contract: seed, time, through, done)
  const telemetry: PublicAntsTelemetry = {
    seed: sim.seed,
    time: 0,
    through: 0,
    done: false,
  };
  window.__ants = telemetry;

  function syncTelemetry(): void {
    telemetry.seed = sim.seed;
    telemetry.time = Number(sim.time.toFixed(3));
    telemetry.through = sim.through;
    telemetry.done = sim.done;
  }
  syncTelemetry();

  // Application state
  let paused = false;
  let speed: SpeedSetting = params.speed;
  let insideView = params.inside;
  let insideAlpha = insideView ? 1 : 0;
  let showTrail = params.inside;
  let cursorMode: 'add' | 'remove' = 'add';
  let cursorWorld: { x: number; y: number } | null = null;
  let isPointerDown = false;
  let pointerButton = 0;
  let dragBrushAccum = 0;
  let simAccum = 0;
  let realTime = 0;
  let maxModeFinished = false;
  const autoMaxFromUrl = params.speed === 'max';

  // DOM references
  const elSeedVal = document.getElementById('hud-seed')!;
  const elTimeVal = document.getElementById('hud-time')!;
  const elSlit1 = document.getElementById('slit-1-pill')!;
  const elSlit2 = document.getElementById('slit-2-pill')!;
  const elPullCount = document.getElementById('hud-pulling')!;
  const elSearchCount = document.getElementById('hud-searching')!;
  const elLegend = document.getElementById('inside-legend')!;
  const elPlayBtn = document.getElementById('btn-play')!;
  const elInsideBtn = document.getElementById('btn-inside')!;
  const elTrailBtn = document.getElementById('btn-trail')!;
  const elMuteBtn = document.getElementById('btn-mute')!;
  const elNewSeedBtn = document.getElementById('btn-new-seed')!;
  const elRestartBtn = document.getElementById('btn-restart')!;
  const elAntSlider = document.getElementById('ant-slider') as HTMLInputElement;
  const elAntCountLabel = document.getElementById('ant-count-label')!;
  const elModeAdd = document.getElementById('btn-mode-add')!;
  const elModeRemove = document.getElementById('btn-mode-remove')!;
  const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-speed]'));

  const ICON_PLAY = `<svg class="btn-svg" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>Play</span>`;
  const ICON_PAUSE = `<svg class="btn-svg" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg><span>Pause</span>`;
  const ICON_VOL_ON = `<svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
  const ICON_VOL_OFF = `<svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

  function updateUIControls(): void {
    elPlayBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    elPlayBtn.classList.toggle('active', paused);

    elInsideBtn.classList.toggle('active', insideView);
    elLegend.classList.toggle('visible', insideView);
    elTrailBtn.classList.toggle('active', showTrail);

    elModeAdd.classList.toggle('active', cursorMode === 'add');
    elModeRemove.classList.toggle('active', cursorMode === 'remove');

    elMuteBtn.innerHTML = audio.isMuted() ? ICON_VOL_OFF : ICON_VOL_ON;
    elMuteBtn.title = audio.isMuted() ? 'Unmute sound (M)' : 'Mute sound (M)';

    elAntSlider.value = String(sim.ants.length);
    elAntCountLabel.textContent = String(sim.ants.length);

    for (const btn of speedButtons) {
      const val = btn.dataset.speed;
      const active = (val === 'max' && speed === 'max') || (val !== 'max' && Number(val) === speed);
      btn.classList.toggle('active', active);
    }
  }

  function updateTelemetryHUD(): void {
    elSeedVal.textContent = `#${sim.seed}`;
    elTimeVal.textContent = formatSimTime(sim.time);

    elSlit1.classList.toggle('cleared', sim.through >= 1);
    elSlit2.classList.toggle('cleared', sim.through >= 2);

    const stats = sim.getStats();
    elPullCount.textContent = String(stats.attached);
    elSearchCount.textContent = String(stats.searching);
    if (Number(elAntSlider.value) !== sim.ants.length) {
      elAntSlider.value = String(sim.ants.length);
      elAntCountLabel.textContent = String(sim.ants.length);
    }
  }

  function startSeed(newSeed: number): void {
    maxModeFinished = false;
    simAccum = 0;
    sim.reset(newSeed, sim.targetAntCount);
    renderer.resetEffects(0);
    audio.resetMilestones(0);
    syncTelemetry();
    updateTelemetryHUD();
    updateUIControls();
    if (autoMaxFromUrl && speed === 'max') {
      schedulePumpMax();
    }
  }

  // Unlock Web Audio cleanly on first user interaction
  const unlockAudio = () => audio.ensureStarted();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });

  // Button bindings
  elPlayBtn.addEventListener('click', () => {
    audio.ensureStarted();
    paused = !paused;
    updateUIControls();
  });

  elInsideBtn.addEventListener('click', () => {
    audio.ensureStarted();
    insideView = !insideView;
    if (insideView) showTrail = true;
    updateUIControls();
  });

  elTrailBtn.addEventListener('click', () => {
    audio.ensureStarted();
    showTrail = !showTrail;
    updateUIControls();
  });

  elMuteBtn.addEventListener('click', () => {
    audio.toggleMute();
    updateUIControls();
  });

  elNewSeedBtn.addEventListener('click', () => {
    audio.ensureStarted();
    const nextSeed = sim.seed + 1;
    startSeed(nextSeed);
  });

  elRestartBtn.addEventListener('click', () => {
    audio.ensureStarted();
    startSeed(sim.seed);
  });

  elAntSlider.addEventListener('input', () => {
    audio.ensureStarted();
    const n = Number(elAntSlider.value);
    sim.setAntCount(n);
    elAntCountLabel.textContent = String(sim.ants.length);
    updateTelemetryHUD();
  });

  elModeAdd.addEventListener('click', () => {
    audio.ensureStarted();
    cursorMode = 'add';
    updateUIControls();
  });

  elModeRemove.addEventListener('click', () => {
    audio.ensureStarted();
    cursorMode = 'remove';
    updateUIControls();
  });

  for (const btn of speedButtons) {
    btn.addEventListener('click', () => {
      audio.ensureStarted();
      const val = btn.dataset.speed;
      speed = val === 'max' ? 'max' : (Number(val) as SpeedSetting);
      maxModeFinished = false;
      paused = false;
      updateUIControls();
    });
  }

  // Mouse interaction directly on the arena canvas:
  // Left-click/drag uses active mode (+ Drop or - Remove); right-click/drag always removes ants!
  function applyMouseBrush(wx: number, wy: number, mode: 'add' | 'remove'): void {
    if (mode === 'add') {
      if (sim.ants.length < 260 && sim.addAntAt(wx, wy)) {
        renderer.addRipple(wx, wy, 'add');
        audio.playInteractiveBlip('add');
        updateTelemetryHUD();
      }
    } else {
      const removed = sim.removeAntsNear(wx, wy, 0.95, 3);
      if (removed > 0) {
        renderer.addRipple(wx, wy, 'remove');
        audio.playInteractiveBlip('remove');
        updateTelemetryHUD();
      }
    }
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    if (params.film) return;
    audio.ensureStarted();
    canvas.setPointerCapture(e.pointerId);
    isPointerDown = true;
    pointerButton = e.button;
    dragBrushAccum = 0;
    const w = renderer.screenToWorld(e.clientX, e.clientY);
    cursorWorld = w;
    const effectiveMode = e.button === 2 ? 'remove' : cursorMode;
    applyMouseBrush(w.x, w.y, effectiveMode);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (params.film) return;
    const w = renderer.screenToWorld(e.clientX, e.clientY);
    cursorWorld = w;
  });

  canvas.addEventListener('pointerup', (e) => {
    if (isPointerDown) {
      isPointerDown = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    cursorWorld = null;
    isPointerDown = false;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (params.film) return;
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      paused = !paused;
      updateUIControls();
    } else if (e.key === 'i' || e.key === 'I') {
      insideView = !insideView;
      if (insideView) showTrail = true;
      updateUIControls();
    } else if (e.key === 't' || e.key === 'T') {
      showTrail = !showTrail;
      updateUIControls();
    } else if (e.key === 'm' || e.key === 'M') {
      audio.toggleMute();
      updateUIControls();
    } else if (e.key === 'n' || e.key === 'N') {
      startSeed(sim.seed + 1);
    } else if (e.key === 'r' || e.key === 'R') {
      startSeed(sim.seed);
    } else if (e.key === '1') {
      speed = 1;
      updateUIControls();
    } else if (e.key === '2') {
      speed = 2;
      updateUIControls();
    } else if (e.key === '3') {
      speed = 5;
      updateUIControls();
    } else if (e.key === '4') {
      speed = 20;
      updateUIControls();
    } else if (e.key === '5') {
      speed = 'max';
      maxModeFinished = false;
      updateUIControls();
    }
  });

  // Background turbo timer when URL requested `?speed=max` so headless/background tabs finish immediately
  let lastMaxRenderMs = 0;
  let pumpScheduled = false;
  function schedulePumpMax(): void {
    if (pumpScheduled) return;
    pumpScheduled = true;
    setTimeout(() => {
      pumpScheduled = false;
      if (speed !== 'max' || paused || sim.done) {
        if (sim.done) maxModeFinished = true;
        return;
      }
      const deadline = performance.now() + 45;
      while (performance.now() < deadline && !sim.done) {
        sim.step(FIXED_DT);
      }
      syncTelemetry();
      if (sim.done) {
        maxModeFinished = true;
        updateTelemetryHUD();
      } else {
        schedulePumpMax();
      }
    }, 0);
  }
  if (autoMaxFromUrl) {
    schedulePumpMax();
  }

  updateUIControls();
  updateTelemetryHUD();

  // Main render + simulation loop
  let lastFrameMs = performance.now();
  let hudAccum = 0;

  function frame(nowMs: number): void {
    const rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    const realDt = Math.min(0.05, Math.max(0.001, rawDt));
    realTime += realDt;

    let camFocusX = 0;
    let camFocusY = 0;
    let camZoom = 1.0;
    let effectiveSpeedMult = speed === 'max' ? 60 : speed;
    let activeCursor = cursorWorld;
    let activeCursorMode = pointerButton === 2 && isPointerDown ? 'remove' : cursorMode;

    // Autonomous Film Director (if ?film=1)
    if (director) {
      audio.ensureStarted();
      const dir = director.getDirective(realDt, sim);
      if (dir.insideView !== insideView || dir.showTrail !== showTrail) {
        insideView = dir.insideView;
        showTrail = dir.showTrail;
        updateUIControls();
      }
      effectiveSpeedMult = dir.speedMult;
      activeCursor = dir.cursorWorld;
      activeCursorMode = dir.cursorMode;
      camFocusX = dir.camFocusX;
      camFocusY = dir.camFocusY;
      camZoom = dir.camZoom;
    }

    // Continuous drag-drop / drag-remove brush
    if (isPointerDown && cursorWorld && !params.film) {
      dragBrushAccum += realDt;
      const interval = activeCursorMode === 'add' ? 0.085 : 0.11;
      if (dragBrushAccum >= interval) {
        dragBrushAccum = 0;
        applyMouseBrush(cursorWorld.x, cursorWorld.y, activeCursorMode);
      }
    }

    // Advance physics & local ant brains
    let maxWallImpulse = 0;
    let maxWallSlide = 0;
    if (!paused) {
      if (speed === 'max' && !director) {
        if (!maxModeFinished) {
          const deadline = performance.now() + 14;
          while (performance.now() < deadline) {
            sim.step(FIXED_DT);
            if (sim.load.wallContactImpulse > maxWallImpulse) maxWallImpulse = sim.load.wallContactImpulse;
            if (sim.load.wallContactSlideSpeed > maxWallSlide) maxWallSlide = sim.load.wallContactSlideSpeed;
            if (sim.done && autoMaxFromUrl) {
              maxModeFinished = true;
              break;
            }
          }
          syncTelemetry();
        }
      } else {
        simAccum += realDt * effectiveSpeedMult;
        // Cap max steps per frame so UI stays responsive while maintaining true 20x+ speed
        const maxSteps = Math.max(4, Math.ceil(effectiveSpeedMult * 3.2));
        let steps = 0;
        while (simAccum >= FIXED_DT && steps < maxSteps) {
          if (director) {
            director.beforeSimStep(sim, (wx, wy) => {
              if (sim.addAntAt(wx, wy)) {
                renderer.addRipple(wx, wy, 'add');
                audio.playInteractiveBlip('add');
              }
            });
          }
          sim.step(FIXED_DT);
          if (sim.load.wallContactImpulse > maxWallImpulse) maxWallImpulse = sim.load.wallContactImpulse;
          if (sim.load.wallContactSlideSpeed > maxWallSlide) maxWallSlide = sim.load.wallContactSlideSpeed;
          simAccum -= FIXED_DT;
          steps++;
        }
        if (steps >= maxSteps) simAccum = 0;
        syncTelemetry();
      }
    }

    // Smooth Inside View crossfade
    const targetInside = insideView ? 1 : 0;
    insideAlpha += (targetInside - insideAlpha) * (1 - Math.exp(-9.0 * realDt));
    if (Math.abs(insideAlpha - targetInside) < 0.002) insideAlpha = targetInside;

    // Render frame (throttle full canvas redraws during headless speed=max burst for maximum throughput)
    const shouldRender = !(autoMaxFromUrl && speed === 'max' && !sim.done && nowMs - lastMaxRenderMs < 140);
    if (shouldRender) {
      lastMaxRenderMs = nowMs;
      renderer.render(
        sim,
        {
          insideAlpha,
          showTrail,
          cursorWorld: activeCursor,
          cursorMode: activeCursorMode,
          camFocusX,
          camFocusY,
          camZoom,
          realTime,
        },
        realDt,
      );
    }

    // Update procedural audio engine
    const stats = sim.getStats();
    audio.update({
      realDt,
      speedMult: effectiveSpeedMult,
      loadSpeed: Math.hypot(sim.load.vx, sim.load.vy),
      loadOmega: sim.load.omega,
      wallImpulse: maxWallImpulse,
      wallSlideSpeed: maxWallSlide,
      antCount: sim.ants.length,
      searchingCount: stats.searching,
      avgStall: stats.avgStall,
      through: sim.through,
      paused: paused || maxModeFinished,
    });

    // Throttled HUD DOM update (~12 Hz)
    hudAccum += realDt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      updateTelemetryHUD();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
