import { SlimeAudio } from './audio';
import { WebGL2Engine } from './engine/webgl2Engine';
import { WebGPUEngine } from './engine/webgpuEngine';
import { FilmDirector } from './filmDirector';
import { InputController } from './input';
import { PRESETS } from './species';
import type { PresetName, SimTelemetry, SlimeEngine, ToolName } from './types';
import { HudUI } from './ui';

declare global {
  interface Window {
    __slime: SimTelemetry;
  }
}

async function boot(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const filmMode = params.get('film') === '1';
  const forceBackend = params.get('backend'); // optional debug override: 'webgl2' | 'webgpu'
  const requestedAgentsParam = params.get('agents');
  const requestedAgents = requestedAgentsParam ? parseInt(requestedAgentsParam, 10) : undefined;
  const validRequestedAgents =
    requestedAgents && Number.isFinite(requestedAgents) && requestedAgents >= 16_000
      ? requestedAgents
      : undefined;

  if (filmMode) {
    document.documentElement.classList.add('film-mode');
  }

  const canvas = document.getElementById('slime-canvas') as HTMLCanvasElement;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));

  // Prefer WebGPU (desktop RTX 4090 Chrome), gracefully fall back to WebGL2 Transform Feedback
  let engine: SlimeEngine | null = null;
  if (forceBackend !== 'webgl2') {
    engine = await WebGPUEngine.create(canvas, window.innerWidth, window.innerHeight, validRequestedAgents);
  }
  if (!engine && forceBackend !== 'webgpu') {
    engine = WebGL2Engine.create(canvas, window.innerWidth, window.innerHeight, validRequestedAgents);
  }

  if (!engine) {
    const overlay = document.getElementById('fatal-overlay');
    const msg = document.getElementById('fatal-msg');
    if (overlay) overlay.classList.remove('hidden');
    if (msg) {
      msg.textContent =
        'Neither WebGPU nor WebGL 2 with float render targets is available in this browser.';
    }
    return;
  }

  const audio = new SlimeAudio();
  const director = new FilmDirector();

  let currentPreset: PresetName = 'equilibrium';
  let paused = false;
  let simTime = 0;

  // Initialize telemetry immediately so automated checks always see valid window.__slime
  const telemetry: SimTelemetry = {
    agents: engine.activeAgents,
    species: engine.getAliveSpeciesCount(),
    fps: 60,
    backend: engine.backend,
    tool: 'feed',
    preset: currentPreset,
    width: engine.simWidth,
    height: engine.simHeight,
    paused: false,
    activity: 0,
  };
  window.__slime = telemetry;

  // Pre-warm GPU so Frame 1 already shows lush emergent living networks!
  engine.prewarm(38, 220);

  const setPreset = (preset: PresetName) => {
    if (currentPreset === preset) return;
    currentPreset = preset;
    engine!.setPreset(PRESETS[preset]);
    ui.setPreset(preset);
    telemetry.preset = preset;
  };

  const setTool = (tool: ToolName) => {
    input.setTool(tool);
    ui.setTool(tool);
    telemetry.tool = tool;
  };

  const setSeedSpecies = (sp: number) => {
    input.setSeedSpecies(sp);
    ui.setSeedSpecies(sp);
  };

  const doReseed = () => {
    engine!.reseed();
    engine!.prewarm(34, 180);
  };

  const toggleMute = () => {
    const m = audio.toggleMute();
    ui.setMuted(m);
  };

  const input = new InputController(
    canvas,
    {
      onToolChange: setTool,
      onReseed: doReseed,
      onTogglePause: () => {
        paused = !paused;
        telemetry.paused = paused;
      },
      onToggleMute: toggleMute,
      onToggleHud: () => ui.toggleHidden(),
      onToggleEcology: () => ui.toggleDrawer(),
      onUserActivity: () => {
        ui.wake();
        if (!audio.isMuted()) {
          audio.unlock(0.8);
        }
      },
    },
    filmMode
  );

  const ui = new HudUI(
    {
      onToolSelect: setTool,
      onSeedSpeciesSelect: setSeedSpecies,
      onPresetSelect: setPreset,
      onToggleSound: toggleMute,
      onReseed: doReseed,
    },
    filmMode
  );

  // Start audio immediately in film mode (and eagerly try in interactive mode; gesture unlocks if needed)
  audio.unlock(filmMode ? 1.4 : 1.0);
  ui.setMuted(audio.isMuted());

  let resizeRaf: number | null = null;
  window.addEventListener('resize', () => {
    if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      const newDpr = Math.min(window.devicePixelRatio || 1, 2);
      engine!.resize(window.innerWidth, window.innerHeight, newDpr);
      telemetry.width = engine!.simWidth;
      telemetry.height = engine!.simHeight;
    });
  });

  // --- Adaptive Agent Count & Smooth 60 FPS Pacing ---
  let lastTs = performance.now();
  let smoothedDt = 1 / 60;
  let frameCount = 0;
  let lastAdaptTs = performance.now();
  let lastHudTs = performance.now();
  const lockAgents = validRequestedAgents !== undefined;
  const targetMaxAgents = engine.backend === 'webgpu' ? 1_650_000 : 1_150_000;

  // Render Frame 1 immediately!
  engine.render(simTime, input.brush, filmMode);

  const loop = (now: number) => {
    requestAnimationFrame(loop);

    const rawDt = (now - lastTs) / 1000;
    lastTs = now;

    // Ignore giant pauses (tab backgrounded)
    if (rawDt <= 0 || rawDt > 0.25) {
      engine!.render(simTime, input.brush, filmMode);
      return;
    }

    smoothedDt = smoothedDt * 0.9 + rawDt * 0.1;
    const fps = 1 / Math.max(smoothedDt, 0.001);
    frameCount++;

    // Adaptive agent scaler: stay locked at 60 FPS on slow hardware, maximize >=1.5M on RTX 4090!
    if (!lockAgents && frameCount > 45 && now - lastAdaptTs > 650) {
      lastAdaptTs = now;
      if (fps < 50 && engine!.activeAgents > 64_000) {
        const dropFactor = fps < 30 ? 0.72 : 0.86;
        engine!.setActiveAgents(engine!.activeAgents * dropFactor);
      } else if (fps >= 57.5 && engine!.activeAgents < targetMaxAgents) {
        engine!.setActiveAgents(Math.min(targetMaxAgents, engine!.activeAgents * 1.08));
      }
    }

    const dt = Math.min(rawDt, 1 / 30);

    if (!paused) {
      simTime += dt;
      if (filmMode) {
        director.update(simTime, input.brush, setPreset);
      }
      engine!.step(dt, simTime, input.brush, filmMode);
      const carminiaPulseFreq = PRESETS[currentPreset].species[2].pulseFreq;
      audio.update(simTime, input.brush, carminiaPulseFreq);
    }

    engine!.render(simTime, input.brush, filmMode);

    if (!filmMode) {
      input.consumeStep();
    }

    // Update live window.__slime telemetry
    telemetry.agents = engine!.activeAgents;
    telemetry.species = engine!.getAliveSpeciesCount();
    telemetry.fps = Math.round(fps * 10) / 10;
    telemetry.tool = input.brush.tool;
    telemetry.activity = input.brush.active ? 1 : 0;

    if (now - lastHudTs > 250) {
      lastHudTs = now;
      ui.updateStats(telemetry);
    }
  };

  requestAnimationFrame(loop);
}

void boot();
