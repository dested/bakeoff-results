import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  Camera,
  Sliders,
  RotateCcw,
  Bot,
  Zap,
  Sparkles,
} from 'lucide-react';
import { parseTableConfig, type TableConfig } from './schema/tableSchema';
import { BUILTIN_TABLES, DEFAULT_TABLE } from './tables';
import {
  PinballEngine,
  FIXED_DT,
  runHeadlessFlappingGame,
  type HeadlessPlayResult,
} from './engine/PinballEngine';
import { PinballAI } from './engine/PinballAI';
import type { GameEvent } from './engine/events';
import { PinballRenderer3D, type CameraMode } from './render/PinballRenderer3D';
import { PinballRenderer2D } from './render/PinballRenderer2D';
import { DmdCanvas } from './render/DmdCanvas';
import { SoundEngine } from './audio/SoundEngine';
import { TableStudio } from './components/TableStudio';

interface ShotFeedItem {
  id: number;
  label: string;
  points?: string;
  color: string;
}

interface PinballGlobalAPI {
  newGame: (seed?: number | string) => {
    seed: number;
    score: number;
    ball: number;
    ballsRemaining: number;
    tableId: string;
  };
  play: (seed?: number | string, balls?: number) => HeadlessPlayResult;
  getState: () => {
    mode: string;
    score: number;
    highScore: number;
    ballNumber: number;
    ballsPerGame: number;
    multiplier: number;
    ballsInPlay: number;
    drained: number;
    escaped: number;
    multiballActive: boolean;
    seconds: number;
    tableId: string;
  };
  getTables: () => Array<{ id: string; name: string }>;
  getTableConfig: () => TableConfig;
  loadTable: (idOrConfig: string | TableConfig) => boolean;
  setFlipper: (side: 'left' | 'right', pressed: boolean) => void;
  launch: (power?: number) => boolean;
  nudge: (dir: 'left' | 'right' | 'up') => void;
  setAI: (enabled: boolean) => void;
  step: (seconds?: number) => void;
}

declare global {
  interface Window {
    __pinball?: PinballGlobalAPI;
  }
}

const FILM_SEED = 250;
const CUSTOM_STORAGE_KEY = 'hyperball_custom_tables_v1';

function loadSavedCustomTables(): TableConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => {
        try {
          return parseTableConfig(item);
        } catch {
          return null;
        }
      })
      .filter((x): x is TableConfig => x !== null);
  } catch {
    return [];
  }
}

const CAMERA_MODES: CameraMode[] = ['dynamic', 'classic', 'action', 'overhead'];

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const isFilmMode = params.get('film') === '1';
  const initialTableParam = params.get('table');
  const initialTable =
    BUILTIN_TABLES.find((t) => t.id === initialTableParam) ?? DEFAULT_TABLE;

  const [activeTable, setActiveTable] = useState<TableConfig>(initialTable);
  const [customTables, setCustomTables] = useState<TableConfig[]>(() => loadSavedCustomTables());
  const [studioOpen, setStudioOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean>(isFilmMode);
  const [cameraMode, setCameraMode] = useState<CameraMode>('dynamic');
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [shotFeed, setShotFeed] = useState<ShotFeedItem[]>([]);
  const [hudSnap, setHudSnap] = useState({
    score: 0,
    highScore: 0,
    ballNumber: 1,
    ballsPerGame: initialTable.rules.ballsPerGame,
    multiplier: 1,
    lockCount: 0,
    lockReq: initialTable.rules.multiballLockCount,
    multiball: false,
    frenzySec: 0,
    ballSaveSec: 0,
    combo: 0,
    plungerPower: 0,
    inShooter: true,
    mode: 'playing' as 'ready' | 'playing' | 'game_over',
    tilted: false,
  });

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const activeTableRef = useRef<TableConfig>(initialTable);
  const engineRef = useRef<PinballEngine>(
    new PinballEngine(initialTable, {
      seed: isFilmMode ? FILM_SEED : Math.floor(Date.now() % 100000),
      headless: false,
      collectEvents: true,
    }),
  );
  const aiRef = useRef<PinballAI>(new PinballAI(FILM_SEED));
  const aiEnabledRef = useRef<boolean>(isFilmMode);
  const rendererRef = useRef<PinballRenderer3D | PinballRenderer2D | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const feedSeqRef = useRef(1);
  const studioOpenRef = useRef(false);

  useEffect(() => {
    aiEnabledRef.current = aiEnabled;
  }, [aiEnabled]);

  useEffect(() => {
    studioOpenRef.current = studioOpen;
  }, [studioOpen]);

  const pushFeed = useCallback((label: string, color: string, points?: number) => {
    const id = feedSeqRef.current++;
    setShotFeed((prev) => [
      { id, label, color, points: points ? `+${points.toLocaleString()}` : undefined },
      ...prev.slice(0, 5),
    ]);
  }, []);

  const applyTable = useCallback(
    (config: TableConfig, saveAsCustom = false) => {
      const validated = parseTableConfig(config);
      activeTableRef.current = validated;
      setActiveTable(validated);

      if (saveAsCustom) {
        setCustomTables((prev) => {
          const next = [...prev.filter((t) => t.id !== validated.id), validated];
          try {
            localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage quota
          }
          return next;
        });
      }

      const seed = aiEnabledRef.current ? FILM_SEED : Math.floor(Date.now() % 100000);
      engineRef.current = new PinballEngine(validated, {
        seed,
        headless: false,
        collectEvents: true,
      });
      aiRef.current.reset(seed);
      rendererRef.current?.buildTable(validated);
      soundRef.current?.setMusicStyle(validated.theme.musicStyle);
      setShotFeed([]);
    },
    [],
  );

  const startFreshGame = useCallback(
    (seed?: number | string, disableAi = false) => {
      const useSeed = seed ?? Math.floor(Date.now() % 1000000);
      if (disableAi) {
        aiEnabledRef.current = false;
        setAiEnabled(false);
      }
      engineRef.current.startNewGame(useSeed);
      aiRef.current.reset(useSeed);
      setShotFeed([]);
      soundRef.current?.ensureStarted();
      return {
        seed: engineRef.current.rng.initialSeed,
        score: engineRef.current.score,
        ball: engineRef.current.ballNumber,
        ballsRemaining: engineRef.current.ballsRemaining,
        tableId: engineRef.current.config.id,
      };
    },
    [],
  );

  // Register window.__pinball test & automation API
  useEffect(() => {
    window.__pinball = {
      newGame: (seed?: number | string) => startFreshGame(seed ?? 1337, true),
      play: (seed?: number | string, balls?: number) =>
        runHeadlessFlappingGame(
          activeTableRef.current,
          seed ?? 1337,
          balls ?? activeTableRef.current.rules.ballsPerGame,
        ),
      getState: () => {
        const e = engineRef.current;
        return {
          mode: e.mode,
          score: e.score,
          highScore: e.highScore,
          ballNumber: e.ballNumber,
          ballsPerGame: e.ballsPerGame,
          multiplier: e.multiplier,
          ballsInPlay: e.balls.length,
          drained: e.drainedCount,
          escaped: e.escapedCount,
          multiballActive: e.multiballActive,
          seconds: Math.round(e.elapsedSeconds * 100) / 100,
          tableId: e.config.id,
        };
      },
      getTables: () => BUILTIN_TABLES.map((t) => ({ id: t.id, name: t.name })),
      getTableConfig: () => structuredClone(activeTableRef.current),
      loadTable: (idOrConfig: string | TableConfig) => {
        if (typeof idOrConfig === 'string') {
          const found = BUILTIN_TABLES.find((t) => t.id === idOrConfig);
          if (!found) return false;
          applyTable(found, false);
          return true;
        }
        try {
          applyTable(parseTableConfig(idOrConfig), true);
          return true;
        } catch {
          return false;
        }
      },
      setFlipper: (side, pressed) => engineRef.current.setFlipper(side, pressed),
      launch: (power) => engineRef.current.releasePlunger(power ?? 0.9),
      nudge: (dir) => engineRef.current.nudge(dir),
      setAI: (enabled) => {
        aiEnabledRef.current = enabled;
        setAiEnabled(enabled);
      },
      step: (seconds = FIXED_DT) => {
        const steps = Math.max(1, Math.round(seconds / FIXED_DT));
        const engine = engineRef.current;
        for (let i = 0; i < steps && engine.mode === 'playing'; i++) {
          if (aiEnabledRef.current) aiRef.current.update(engine, FIXED_DT);
          engine.step(FIXED_DT);
        }
      },
    };

    return () => {
      delete window.__pinball;
    };
  }, [applyTable, startFreshGame]);

  // Main 3D WebGL2 + Fixed-Timestep Simulation + Audio Loop
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let renderer: PinballRenderer3D | PinballRenderer2D;
    try {
      renderer = new PinballRenderer3D(host, activeTableRef.current);
    } catch {
      renderer = new PinballRenderer2D(host, activeTableRef.current);
    }
    rendererRef.current = renderer;

    const sound = new SoundEngine();
    sound.setMusicStyle(activeTableRef.current.theme.musicStyle);
    soundRef.current = sound;

    // Immediately attempt audio boot (succeeds automatically in ?film=1 / autoplay-enabled Chrome!)
    sound.ensureStarted();

    const unlockAudio = () => {
      sound.ensureStarted();
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let hudTimer = 0;
    let filmRestartTimer = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      // Retry audio resume smoothly in film mode
      if (isFilmMode) {
        sound.ensureStarted();
      }

      const engine = engineRef.current;

      // Fixed 240Hz physics stepping!
      accumulator += rawDt;
      const maxStepsPerFrame = 16;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < maxStepsPerFrame) {
        if (aiEnabledRef.current) {
          aiRef.current.update(engine, FIXED_DT);
        }
        engine.step(FIXED_DT);
        accumulator -= FIXED_DT;
        steps++;
      }

      // Auto-restart seamlessly if film/demo game ever completes
      if (aiEnabledRef.current && engine.mode === 'game_over') {
        filmRestartTimer += rawDt;
        if (filmRestartTimer > 2.2) {
          filmRestartTimer = 0;
          engine.startNewGame(FILM_SEED);
          aiRef.current.reset(FILM_SEED);
        }
      } else {
        filmRestartTimer = 0;
      }

      // Flush events to Audio, 3D VFX, and live Shot Feed
      const events = engine.drainEvents();
      if (events.length > 0) {
        sound.processEvents(events);
        for (const ev of events) {
          handleFeedEvent(ev);
        }
      }
      sound.updateContinuous(engine);

      // Sync & render 3D WebGL2 scene with UnrealBloom
      renderer.syncAndRender(engine, events, rawDt);

      // Refresh React HUD at ~15Hz (keeping main loop silky 60-120fps)
      hudTimer += rawDt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        setHudSnap({
          score: engine.score,
          highScore: engine.highScore,
          ballNumber: engine.ballNumber,
          ballsPerGame: engine.ballsPerGame,
          multiplier: engine.multiplier,
          lockCount: engine.lockCount,
          lockReq: engine.config.rules.multiballLockCount,
          multiball: engine.multiballActive,
          frenzySec: Math.ceil(engine.frenzyTimer),
          ballSaveSec: Math.ceil(engine.ballSaveTimer),
          combo: engine.comboCount,
          plungerPower: engine.plungerPower,
          inShooter: engine.hasBallInShooterLane(),
          mode: engine.mode,
          tilted: engine.tilted,
        });
      }
    };

    const handleFeedEvent = (ev: GameEvent) => {
      switch (ev.type) {
        case 'skill_shot':
          pushFeed('SKILL SHOT!', '#ffd166', ev.points);
          break;
        case 'ramp_complete':
          pushFeed(
            ev.combo > 1 ? `${ev.combo}X ${ev.name}` : ev.name,
            ev.color,
            ev.points,
          );
          break;
        case 'jackpot':
          pushFeed(ev.superJackpot ? 'SUPER JACKPOT!' : 'JACKPOT!', '#ffd166', ev.points);
          break;
        case 'multiball_start':
          pushFeed(`${ev.ballCount}-BALL MULTIBALL!`, '#ff2bd6');
          break;
        case 'ball_locked':
          pushFeed(`BALL ${ev.lockCount} LOCKED`, '#ffd166');
          break;
        case 'bank_complete':
          pushFeed('BANK COMPLETE!', '#00f0ff', ev.points);
          break;
        case 'frenzy_start':
          pushFeed('2X FRENZY MODE!', '#00f0ff');
          break;
        case 'kickback':
          pushFeed('KICKBACK SAVE!', '#ffd166');
          break;
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      sound.dispose();
      renderer.dispose();
      rendererRef.current = null;
      soundRef.current = null;
    };
  }, [isFilmMode, pushFeed]);

  // Keyboard Controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (studioOpenRef.current) {
        if (e.key === 'Escape') setStudioOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;

      const engine = engineRef.current;

      // Any manual play key cleanly hands control back from AI
      if (
        ['ShiftLeft', 'KeyA', 'ArrowLeft', 'KeyZ', 'ShiftRight', 'KeyD', 'ArrowRight', 'Slash', 'Space', 'ArrowDown', 'Enter'].includes(
          e.code,
        ) &&
        aiEnabledRef.current
      ) {
        aiEnabledRef.current = false;
        setAiEnabled(false);
      }

      switch (e.code) {
        case 'ShiftLeft':
        case 'KeyA':
        case 'ArrowLeft':
          e.preventDefault();
          engine.setFlipper('left', true);
          break;
        case 'ShiftRight':
        case 'KeyD':
        case 'ArrowRight':
          e.preventDefault();
          engine.setFlipper('right', true);
          break;
        case 'Space':
        case 'ArrowDown':
        case 'Enter':
          e.preventDefault();
          if (engine.mode === 'game_over') {
            startFreshGame();
          } else {
            engine.setPlungerPulling(true);
          }
          break;
        case 'KeyZ':
          if (!e.repeat) engine.nudge('left');
          break;
        case 'KeyX':
        case 'Slash':
          if (!e.repeat) engine.nudge('right');
          break;
        case 'KeyW':
        case 'ArrowUp':
          if (!e.repeat) engine.nudge('up');
          break;
        case 'KeyC':
          if (!e.repeat) {
            setCameraMode((prev) => {
              const next = CAMERA_MODES[(CAMERA_MODES.indexOf(prev) + 1) % CAMERA_MODES.length];
              if (rendererRef.current) rendererRef.current.cameraMode = next;
              return next;
            });
          }
          break;
        case 'KeyE':
          if (!e.repeat) setStudioOpen((o) => !o);
          break;
        case 'KeyP':
          if (!e.repeat) setAiEnabled((v) => !v);
          break;
        case 'KeyR':
          if (!e.repeat) startFreshGame();
          break;
        case 'KeyM':
          if (!e.repeat) {
            setMuted((m) => {
              soundRef.current?.setMuted(!m);
              return !m;
            });
          }
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      switch (e.code) {
        case 'ShiftLeft':
        case 'KeyA':
        case 'ArrowLeft':
          engine.setFlipper('left', false);
          break;
        case 'ShiftRight':
        case 'KeyD':
        case 'ArrowRight':
          engine.setFlipper('right', false);
          break;
        case 'Space':
        case 'ArrowDown':
        case 'Enter':
          engine.setPlungerPulling(false);
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startFreshGame]);

  const cycleCamera = () => {
    setCameraMode((prev) => {
      const next = CAMERA_MODES[(CAMERA_MODES.indexOf(prev) + 1) % CAMERA_MODES.length];
      if (rendererRef.current) rendererRef.current.cameraMode = next;
      return next;
    });
  };

  const toggleMute = () => {
    soundRef.current?.ensureStarted();
    setMuted((m) => {
      soundRef.current?.setMuted(!m);
      return !m;
    });
  };

  const toggleMusic = () => {
    soundRef.current?.ensureStarted();
    setMusicOn((on) => {
      soundRef.current?.setMusicEnabled(!on);
      return !on;
    });
  };

  const glowPrimary = activeTable.theme.primaryGlow;
  const glowSecondary = activeTable.theme.secondaryGlow;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#04060d] select-none">
      {/* Fullscreen 3D WebGL2 Pinball Canvas */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Left Wing Arcade Console: Glowing Dot-Matrix Display + Telemetry + Live Shot Feed */}
      <div className="pointer-events-none fixed top-5 left-5 z-20 flex flex-col gap-3 w-[340px] max-w-[30vw]">
        {/* Table Marquee Badge */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-950/75 backdrop-blur-md border border-white/10 shadow-xl">
          <div className="min-w-0">
            <div
              className="font-display text-sm font-black tracking-widest truncate"
              style={{ color: glowPrimary }}
            >
              {activeTable.name}
            </div>
            <div className="text-[10px] tracking-[0.2em] uppercase text-slate-400 truncate">
              {activeTable.subtitle}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 pl-2">
            {hudSnap.multiball && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-display font-bold bg-fuchsia-500/25 border border-fuchsia-400 text-fuchsia-200 animate-pulse">
                MULTIBALL
              </span>
            )}
            {hudSnap.frenzySec > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-display font-bold bg-cyan-500/25 border border-cyan-400 text-cyan-200 animate-pulse">
                2X {hudSnap.frenzySec}S
              </span>
            )}
          </div>
        </div>

        {/* Authentic Glowing LED Dot-Matrix Display */}
        <div
          className="rounded-xl p-1.5 bg-slate-950/90 border shadow-2xl"
          style={{
            borderColor: `${glowPrimary}55`,
            boxShadow: `0 0 28px ${glowPrimary}22`,
          }}
        >
          <DmdCanvas
            engineRef={engineRef}
            colorScheme={activeTable.theme.dmdColor}
            className="w-full h-auto rounded-lg block"
          />
        </div>

        {/* Telemetry Status Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl px-3 py-2 bg-slate-950/75 backdrop-blur-md border border-white/10">
            <div className="text-[9px] uppercase tracking-widest text-slate-400">Ball</div>
            <div className="font-display text-sm font-bold text-white">
              {hudSnap.ballNumber} <span className="text-slate-500 text-xs">/ {hudSnap.ballsPerGame}</span>
            </div>
          </div>
          <div className="rounded-xl px-3 py-2 bg-slate-950/75 backdrop-blur-md border border-white/10">
            <div className="text-[9px] uppercase tracking-widest text-slate-400">Bonus Mult</div>
            <div className="font-display text-sm font-bold" style={{ color: glowPrimary }}>
              {hudSnap.multiplier}X
            </div>
          </div>
          <div className="rounded-xl px-3 py-2 bg-slate-950/75 backdrop-blur-md border border-white/10">
            <div className="text-[9px] uppercase tracking-widest text-slate-400">Ball Locks</div>
            <div className="flex items-center gap-1.5 mt-1">
              {Array.from({ length: hudSnap.lockReq }).map((_, idx) => {
                const filled = idx < hudSnap.lockCount || hudSnap.multiball;
                return (
                  <span
                    key={idx}
                    className="w-3 h-3 rounded-full border transition-all"
                    style={{
                      borderColor: glowSecondary,
                      backgroundColor: filled ? glowSecondary : 'transparent',
                      boxShadow: filled ? `0 0 10px ${glowSecondary}` : 'none',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Shot Callout Feed */}
        {shotFeed.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {shotFeed.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-950/70 backdrop-blur-md border border-white/8 transition-opacity"
                style={{ opacity: Math.max(0.32, 1 - idx * 0.16) }}
              >
                <span
                  className="font-display text-[11px] font-bold tracking-wider truncate"
                  style={{ color: item.color }}
                >
                  {item.label}
                </span>
                {item.points && (
                  <span className="font-mono-code text-[11px] font-semibold text-white pl-2 shrink-0">
                    {item.points}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right Wing Interactive Controls & Table Selector (Hidden in ?film=1 for pure uncluttered cinema!) */}
      {!isFilmMode && (
        <div className="fixed top-5 right-5 z-20 flex flex-col items-end gap-2.5 w-[270px]">
          {/* Quick Action Bar */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/10 shadow-xl">
            <button
              onClick={() => setStudioOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-bold tracking-wider bg-gradient-to-r from-cyan-500/25 to-fuchsia-500/25 border border-cyan-400/50 text-cyan-100 hover:brightness-125 transition"
              title="Open JSON Table Studio (E)"
            >
              <Sliders className="w-3.5 h-3.5" />
              STUDIO
            </button>
            <button
              onClick={cycleCamera}
              className="p-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white transition"
              title={`Camera: ${cameraMode} (C)`}
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              onClick={() => setAiEnabled((v) => !v)}
              className={`p-2 rounded-lg transition ${
                aiEnabled
                  ? 'bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/60'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Toggle Pro AI Auto-Play (P)"
            >
              <Bot className="w-4 h-4" />
            </button>
            <button
              onClick={toggleMusic}
              className={`p-2 rounded-lg transition ${
                musicOn ? 'bg-slate-900/80 text-cyan-300' : 'bg-slate-900/80 text-slate-500'
              }`}
              title="Toggle Synth Music"
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              onClick={toggleMute}
              className="p-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white transition"
              title="Mute / Unmute Audio (M)"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => startFreshGame()}
              className="p-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white transition"
              title="New Game (R)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Table Switcher Pills */}
          <div className="w-full p-2 rounded-xl bg-slate-950/75 backdrop-blur-md border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Tables (JSON)
              </span>
              <span className="text-[10px] font-mono-code text-slate-500 uppercase">
                CAM: {cameraMode}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              {BUILTIN_TABLES.map((t) => {
                const active = t.id === activeTable.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => applyTable(t, false)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-display font-bold tracking-wider transition flex items-center justify-between ${
                      active
                        ? 'bg-white/12 text-white border border-white/25'
                        : 'text-slate-400 hover:bg-white/6 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: t.theme.primaryGlow }}
                      />
                      {t.name}
                    </span>
                    {active && <Sparkles className="w-3 h-3 shrink-0" style={{ color: t.theme.primaryGlow }} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Controls Guide */}
          <div className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 backdrop-blur-md border border-white/8 text-[11px] space-y-1 text-slate-400">
            <div className="flex justify-between">
              <span>Flippers</span>
              <span className="font-mono-code text-slate-200">A / D or Shift</span>
            </div>
            <div className="flex justify-between">
              <span>Plunger Launch</span>
              <span className="font-mono-code text-slate-200">Hold Space</span>
            </div>
            <div className="flex justify-between">
              <span>Table Nudge</span>
              <span className="font-mono-code text-slate-200">Z / X / W</span>
            </div>
            <div className="flex justify-between">
              <span>Camera / Studio</span>
              <span className="font-mono-code text-slate-200">C / E</span>
            </div>
          </div>

          {/* Interactive Plunger Launch Button when ball waiting in shooter lane */}
          {hudSnap.inShooter && hudSnap.mode === 'playing' && !aiEnabled && (
            <button
              onPointerDown={() => {
                soundRef.current?.ensureStarted();
                engineRef.current.setPlungerPulling(true);
              }}
              onPointerUp={() => engineRef.current.setPlungerPulling(false)}
              onPointerLeave={() => {
                if (engineRef.current.plungerPulling) engineRef.current.setPlungerPulling(false);
              }}
              className="w-full py-3 rounded-xl font-display font-bold text-xs tracking-widest text-slate-950 shadow-lg transition active:scale-95 flex flex-col items-center gap-1.5"
              style={{
                background: `linear-gradient(135deg, ${glowPrimary}, ${glowSecondary})`,
              }}
            >
              <span className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 fill-current" />
                HOLD TO LAUNCH
              </span>
              <div className="w-4/5 h-1.5 rounded-full bg-black/30 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-75"
                  style={{ width: `${Math.round(hudSnap.plungerPower * 100)}%` }}
                />
              </div>
            </button>
          )}
        </div>
      )}

      {/* Game Over Overlay (only in manual play, never in ?film=1) */}
      {!isFilmMode && hudSnap.mode === 'game_over' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm">
          <div
            className="p-7 rounded-2xl bg-slate-950/95 border text-center space-y-4 max-w-sm w-full mx-4 shadow-2xl"
            style={{ borderColor: `${glowPrimary}66` }}
          >
            <div className="font-display text-2xl font-black tracking-widest text-white">
              GAME OVER
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-widest text-slate-400">Final Score</div>
              <div
                className="font-display text-4xl font-black mt-1"
                style={{ color: glowPrimary }}
              >
                {hudSnap.score.toLocaleString()}
              </div>
            </div>
            <div className="text-xs text-slate-400">
              High Score:{' '}
              <span className="font-mono-code text-white font-semibold">
                {hudSnap.highScore.toLocaleString()}
              </span>
            </div>
            <button
              onClick={() => startFreshGame()}
              className="w-full py-3 rounded-xl font-display font-bold text-sm tracking-widest text-slate-950 hover:brightness-110 transition"
              style={{
                background: `linear-gradient(135deg, ${glowPrimary}, ${glowSecondary})`,
              }}
            >
              PLAY AGAIN (SPACE)
            </button>
          </div>
        </div>
      )}

      {/* Slide-Over JSON Table Studio */}
      <TableStudio
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        activeTable={activeTable}
        customTables={customTables}
        onApplyTable={applyTable}
      />
    </div>
  );
};
export default App;
