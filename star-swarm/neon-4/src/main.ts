import { AIController, playHeadlessMatch } from './sim/ai';
import { SwarmEngine } from './sim/engine';
import { buildHandcraftedMap, generateProceduralMap, HANDCRAFTED_MAPS } from './sim/maps';
import { AIKind, PlayResult, SIM_DT } from './sim/types';
import { computeViewTransform, ViewTransform, WebGLRenderer } from './render/webgl';
import { OverlayRenderer } from './render/overlay';
import { Soundscape } from './audio/sound';
import { InputController } from './ui/input';
import { HudController, MatchConfig } from './ui/hud';

// Expose the benchmark headless simulation API immediately on window.__swarm
declare global {
  interface Window {
    __swarm: {
      play: (seed: number | string, sides: string[]) => PlayResult;
      getState?: () => {
        time: number;
        activeUnits: number;
        winner: number;
        stars: number;
        orders: number;
      };
    };
  }
}

window.__swarm = {
  play(seed: number | string, sides: string[]): PlayResult {
    return playHeadlessMatch(seed, sides);
  },
};

// Curated showcase sequence for ?film=1 (real live Hard-vs-Hard matches — no captions, no slides!)
interface FilmStage {
  mode: 'handcrafted' | 'seeded';
  mapId: string;
  seed: number;
  numSides: number;
  sides: AIKind[];
}

const FILM_PLAYLIST: FilmStage[] = [
  // Curated real Hard-vs-Hard live showcase matches:
  // 1) The Hourglass (55.0s complete arc, 2,739 peak units, 60 star captures, 4 lead changes!)
  { mode: 'handcrafted', mapId: 'hourglass', seed: 5619, numSides: 2, sides: ['hard', 'hard'] },
  // 2) Solstice Ring 3P (53.8s, 3-color Gold/Cerulean/Coral symphony, 8 lead changes, 57 captures)
  { mode: 'handcrafted', mapId: 'solstice', seed: 5910, numSides: 3, sides: ['hard', 'hard', 'hard'] },
  // 3) Shattered Bridge 2P (55.9s, 7 lead changes, 2,793 mid-space clash sparks)
  { mode: 'handcrafted', mapId: 'bridge', seed: 4164, numSides: 2, sides: ['hard', 'hard'] },
];

function bootstrap(): void {
  const params = new URLSearchParams(window.location.search);
  const isFilm = params.get('film') === '1';

  const stage = document.getElementById('stage') as HTMLElement;
  const glCanvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  const overlayCanvas = document.getElementById('overlay-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  const renderer = new WebGLRenderer(glCanvas);
  const overlay = new OverlayRenderer(overlayCanvas);
  const sound = new Soundscape();

  let vt: ViewTransform = computeViewTransform(window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1));

  const initialConfig: MatchConfig = {
    mode: 'handcrafted',
    mapId: 'binary',
    seed: 2026,
    numSides: 2,
    difficulty: 'hard',
    spectate: isFilm,
  };

  // Optional URL overrides for testing specific maps/seeds/sides cleanly
  if (params.has('map')) {
    initialConfig.mode = 'handcrafted';
    initialConfig.mapId = params.get('map')!;
  } else if (params.has('seed')) {
    initialConfig.mode = 'seeded';
    initialConfig.seed = Number(params.get('seed')) || 2026;
  }
  if (params.has('sides')) {
    initialConfig.numSides = Math.max(2, Math.min(6, Number(params.get('sides')) || 2));
  }
  if (params.has('difficulty')) {
    const d = params.get('difficulty')!.toLowerCase();
    if (d === 'easy' || d === 'medium' || d === 'hard') initialConfig.difficulty = d;
  }

  let currentConfig: MatchConfig = { ...initialConfig };
  let engine!: SwarmEngine;
  let aiControllers: AIController[] = [];
  let humanSide = isFilm ? -1 : 0;
  let waitingForFirstOrder = !isFilm;
  let paused = false;
  let victoryHandled = false;
  let filmIndex = 0;
  let filmPostVictoryTimer = 0;

  const input = new InputController(
    glCanvas,
    () => engine,
    () => vt,
    {
      onFirstHumanOrder: () => {
        sound.ensureStarted();
        if (waitingForFirstOrder) {
          waitingForFirstOrder = false;
          hud.hideHint();
        }
      },
      onDefaultFractionChange: (frac) => {
        hud.setFractionHighlight(frac);
      },
      onTogglePause: () => {
        if (isFilm) return;
        paused = !paused;
        hud.setPaused(paused);
      },
      onRestart: () => {
        if (isFilm) return;
        startMatch(currentConfig);
      },
      onToggleMute: () => {
        sound.ensureStarted();
        hud.setMuted(sound.toggleMute());
      },
      onCanvasPointerDown: () => {
        hud.toggleDrawer(false);
      },
    }
  );

  const hud = new HudController(hudRoot, currentConfig, {
    onStartMatch: (cfg) => {
      sound.ensureStarted();
      startMatch(cfg);
    },
    onRestart: () => {
      sound.ensureStarted();
      startMatch(currentConfig);
    },
    onNextMap: () => {
      sound.ensureStarted();
      if (currentConfig.mode === 'handcrafted') {
        const idx = HANDCRAFTED_MAPS.findIndex((m) => m.id === currentConfig.mapId);
        const next = HANDCRAFTED_MAPS[(idx + 1) % HANDCRAFTED_MAPS.length];
        const nextSides = Math.max(next.minSides, Math.min(next.maxSides, currentConfig.numSides));
        startMatch({ ...currentConfig, mapId: next.id, numSides: nextSides });
      } else {
        startMatch({ ...currentConfig, seed: currentConfig.seed + 1 });
      }
    },
    onSetFraction: (frac) => {
      sound.ensureStarted();
      input.setDefaultFraction(frac);
    },
    onToggleMute: () => {
      sound.ensureStarted();
      return sound.toggleMute();
    },
    onTogglePause: () => {
      paused = !paused;
      return paused;
    },
  });

  if (isFilm) {
    hud.setFilmMode(true);
  }

  // Wake audio on any user gesture in interactive mode; immediately in film mode!
  const unlockAudio = () => sound.ensureStarted();
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
  if (isFilm) {
    sound.ensureStarted();
  }

  function startMatch(cfg: MatchConfig, filmStage?: FilmStage): void {
    currentConfig = { ...cfg };
    paused = false;
    victoryHandled = false;
    filmPostVictoryTimer = 0;

    const numSides = filmStage ? filmStage.numSides : cfg.numSides;
    const mapSpec =
      (filmStage ? filmStage.mode : cfg.mode) === 'handcrafted'
        ? buildHandcraftedMap(filmStage ? filmStage.mapId : cfg.mapId, numSides)
        : generateProceduralMap(filmStage ? filmStage.seed : cfg.seed, numSides);

    const matchSeed = filmStage ? filmStage.seed : cfg.mode === 'seeded' ? cfg.seed : `${cfg.mapId}-${Date.now() & 0xffff}`;
    humanSide = isFilm || cfg.spectate ? -1 : 0;
    waitingForFirstOrder = humanSide >= 0;

    renderer.resetEffects();

    engine = new SwarmEngine(mapSpec, numSides, matchSeed, false, {
      onSpark: (e) => {
        renderer.onSpark(e);
        sound.onSpark(e);
      },
      onLaunch: (e) => {
        renderer.onLaunch(e);
        sound.onLaunch(e, e.side === humanSide);
      },
      onCapture: (e) => {
        renderer.onCapture(e);
        sound.onCapture(e, humanSide);
      },
      onVictory: (winner) => {
        if (!victoryHandled) {
          victoryHandled = true;
          sound.onVictory(humanSide < 0 || winner === humanSide);
          if (!isFilm) {
            hud.showVictory(engine, humanSide);
          }
        }
      },
    });

    aiControllers = [];
    for (let s = 0; s < numSides; s++) {
      if (s === humanSide) continue;
      const kind: AIKind = filmStage ? filmStage.sides[s] : cfg.difficulty;
      aiControllers.push(new AIController(s, kind, matchSeed, mapSpec.stars.length));
    }

    input.setHumanSide(humanSide);
    hud.setConfig(currentConfig);
    hud.setPaused(false);
    hud.updateLive(engine);
    if (humanSide >= 0) {
      hud.showHint('Drag from a golden star · pull past target for more');
    } else {
      hud.hideHint();
    }

    window.__swarm.getState = () => ({
      time: Math.round(engine.time * 100) / 100,
      activeUnits: engine.activeCount,
      winner: engine.winner,
      stars: engine.stars.length,
      orders: engine.totalOrders,
    });
  }

  function handleResize(): void {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    vt = computeViewTransform(rect.width, rect.height, dpr);
    renderer.resize(rect.width, rect.height, dpr);
    overlay.resize(rect.width, rect.height, dpr);
  }

  window.addEventListener('resize', handleResize);
  handleResize();

  if (isFilm) {
    startMatch(currentConfig, FILM_PLAYLIST[0]);
  } else {
    startMatch(currentConfig);
  }

  let lastFrame = performance.now();
  let accumulator = 0;
  let hudAccum = 0;

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const frameDt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (isFilm) {
      sound.ensureStarted();
    }

    if (!paused) {
      if (waitingForFirstOrder) {
        // Stars and orbiting fireflies still shimmer and orbit serenely while awaiting player's first drag!
        // Advance peaceful orbital positions subtly without ticking match clock or AI
        const dt = frameDt;
        const activeIds = engine.activeIds;
        for (let i = 0; i < engine.activeCount; i++) {
          const id = activeIds[i];
          const sid = engine.uStar[id];
          const star = engine.stars[sid];
          engine.uPrevX[id] = engine.uX[id];
          engine.uPrevY[id] = engine.uY[id];
          engine.uOrbitAngle[id] += engine.uOrbitOmega[id] * dt;
          const a = engine.uOrbitAngle[id];
          const r = star.radius + engine.uOrbitR[id];
          const nx = star.x + Math.cos(a) * r;
          const ny = star.y + Math.sin(a) * r;
          engine.uVx[id] = (nx - engine.uX[id]) / dt;
          engine.uVy[id] = (ny - engine.uY[id]) / dt;
          engine.uX[id] = nx;
          engine.uY[id] = ny;
        }
      } else {
        accumulator += frameDt;
        let steps = 0;
        while (accumulator >= SIM_DT && steps < 4) {
          accumulator -= SIM_DT;
          steps++;
          if (engine.winner === -1) {
            engine.step();
            if (engine.winner === -1) {
              for (let i = 0; i < aiControllers.length; i++) {
                aiControllers[i].update(engine);
              }
            }
          } else if (isFilm) {
            // In film mode, linger serenely on victory so the resolving chord & golden orbits close a 60s capture gracefully,
            // then seamlessly begin the next showcase constellation if watched longer!
            filmPostVictoryTimer += SIM_DT;
            if (filmPostVictoryTimer > 6.8) {
              filmIndex = (filmIndex + 1) % FILM_PLAYLIST.length;
              startMatch(currentConfig, FILM_PLAYLIST[filmIndex]);
              accumulator = 0;
              break;
            }
          }
        }
      }
    }

    const alpha = waitingForFirstOrder || paused ? 1.0 : Math.min(1, accumulator / SIM_DT);
    renderer.render(engine, vt, alpha, frameDt);
    overlay.render(engine, vt, input.visual, frameDt);
    sound.tick(frameDt);

    hudAccum += frameDt;
    if (hudAccum >= 0.12) {
      hudAccum = 0;
      hud.updateLive(engine);
    }
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
