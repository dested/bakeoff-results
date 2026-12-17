import { useEffect, useRef, useState } from 'react';
import { PinballGame } from './engine/game';
import { Renderer } from './render/renderer';
import { TABLES, getTable } from './engine/tables';
import { TableConfig } from './engine/table';
import { installApi } from './api';
import { AudioEngine } from './audio/audio';

interface Hud {
  score: number;
  ballsLeft: number;
  multiplier: number;
  gameOver: boolean;
  tableName: string;
  ballSave: boolean;
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const film = params.get('film') === '1';

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<PinballGame | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new AudioEngine();
  const restartRef = useRef<(seed?: number, table?: TableConfig) => void>(() => {});
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState<Hud>({
    score: 0,
    ballsLeft: 3,
    multiplier: 1,
    gameOver: false,
    tableName: '',
    ballSave: false,
  });
  const [menu, setMenu] = useState(!film);
  const [tableId, setTableId] = useState(params.get('table') ?? TABLES[0].id);

  const table = getTable(tableId);
  const autoPlay = film || menu === false ? film : false;

  // main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cfg = getTable(tableId);
    const renderer = new Renderer(canvas, cfg);
    rendererRef.current = renderer;

    let game: PinballGame;
    let seed = (Math.random() * 1e9) >>> 0;

    const start = (s?: number, t?: TableConfig) => {
      const conf = t ?? cfg;
      seed = s ?? seed;
      renderer.setConfig(conf);
      game = new PinballGame(conf, { seed, autoPlay: film, emitEvents: true });
      gameRef.current = game;
    };
    restartRef.current = start;
    start(seed, cfg);

    let last = performance.now();
    let raf = 0;
    let hudTick = 0;
    let overTimer = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const g = gameRef.current!;
      g.update(dt);
      const evs = g.drainEvents();
      renderer.processEvents(evs);
      audioRef.current?.handleEvents(evs);
      renderer.draw(g, dt);

      hudTick += dt;
      if (hudTick > 0.12) {
        hudTick = 0;
        const s = g.snapshot();
        setHud((prev) =>
          prev.score !== s.score ||
          prev.ballsLeft !== s.ballsLeft ||
          prev.multiplier !== s.multiplier ||
          prev.gameOver !== s.gameOver ||
          prev.tableName !== s.table
            ? {
                score: s.score,
                ballsLeft: s.ballsLeft,
                multiplier: s.multiplier,
                gameOver: s.gameOver,
                tableName: s.table,
                ballSave: g.ballSaveTimer > 0,
              }
            : prev
        );
      }

      if (g.gameOver) {
        overTimer += dt;
        if (film && overTimer > 2.2) {
          overTimer = 0;
          const idx = TABLES.findIndex((t) => t.id === cfg.id);
          const next = TABLES[(idx + 1) % TABLES.length];
          start((Math.random() * 1e9) >>> 0, next);
        }
      } else {
        overTimer = 0;
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // audio: try to start immediately; retry on any gesture (autoplay policy)
    const audio = audioRef.current!;
    audio.init();
    const gesture = () => audio.init();
    window.addEventListener('pointerdown', gesture);
    window.addEventListener('keydown', gesture);
    const audioRetry = window.setInterval(() => audio.init(), 1000);

    const onResize = () => renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    onResize();
    window.addEventListener('resize', onResize);

    const down = (e: KeyboardEvent) => {
      const g2 = gameRef.current;
      if (!g2) return;
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyZ':
          g2.setFlipper('left', true);
          break;
        case 'ArrowRight':
        case 'Slash':
          g2.setFlipper('right', true);
          break;
        case 'Space':
        case 'Enter':
          g2.pressLaunch();
          e.preventDefault();
          break;
      }
    };
    const up = (e: KeyboardEvent) => {
      const g2 = gameRef.current;
      if (!g2) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyZ':
          g2.setFlipper('left', false);
          break;
        case 'ArrowRight':
        case 'Slash':
          g2.setFlipper('right', false);
          break;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerdown', gesture);
      window.removeEventListener('keydown', gesture);
      window.clearInterval(audioRetry);
    };
  }, [tableId, film]);

  // test/grading API
  useEffect(() => {
    installApi({
      restart: (seed, cfg) => {
        restartRef.current(seed, cfg);
        setMenu(false);
      },
      getState: () => {
        const g = gameRef.current;
        if (!g) return null;
        return {
          ...g.snapshot(),
          autoPlay: film,
          ballState: g.ballState,
          audioState: audioRef.current?.ctx?.state ?? 'none',
        };
      },
      getCurrentTableId: () => tableId,
    });
  }, [tableId, film]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06010f]">
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* HUD */}
      {!menu && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 font-mono">
          <div className="rounded-lg border border-fuchsia-500/30 bg-black/40 px-4 py-2 backdrop-blur">
            <div className="text-[10px] uppercase tracking-widest text-fuchsia-300/70">Score</div>
            <div className="text-3xl font-bold text-white tabular-nums">{hud.score.toLocaleString()}</div>
            <div className="text-xs text-cyan-300">x{hud.multiplier}</div>
          </div>
          <div className="rounded-lg border border-cyan-500/30 bg-black/40 px-4 py-2 text-right backdrop-blur">
            <div className="text-[10px] uppercase tracking-widest text-cyan-300/70">Ball</div>
            <div className="text-2xl font-bold text-white">{hud.ballsLeft}</div>
            {hud.ballSave && <div className="text-xs text-emerald-300">SAVE</div>}
          </div>
        </div>
      )}

      {/* Menu */}
      {menu && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur">
          <div className="w-[420px] rounded-2xl border border-fuchsia-500/40 bg-[#12082a]/90 p-8 font-mono text-white shadow-2xl">
            <h1 className="mb-1 text-3xl font-bold tracking-tight text-fuchsia-400">PINBALL FORGE</h1>
            <p className="mb-6 text-xs text-cyan-300/80">a configurable canvas pinball machine</p>
            <div className="mb-6 space-y-2">
              {TABLES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTableId(t.id)}
                  className={`w-full rounded-lg border px-4 py-3 text-left transition ${
                    t.id === tableId
                      ? 'border-fuchsia-400 bg-fuchsia-500/20'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="font-bold">{t.name}</div>
                  <div className="text-xs text-white/50">
                    {t.bumpers.length} bumpers · {t.flippers.length} flippers · {t.balls} balls
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setMenu(false);
                restartRef.current((Math.random() * 1e9) >>> 0, getTable(tableId));
              }}
              className="w-full rounded-lg bg-fuchsia-500 px-4 py-3 font-bold text-black transition hover:bg-fuchsia-400"
            >
              PLAY
            </button>
            <p className="mt-4 text-center text-[10px] text-white/40">
              ← / Z left flipper · → / Slash right flipper · Space launch
            </p>
          </div>
        </div>
      )}

      {/* mute toggle */}
      {!menu && (
        <button
          onClick={() => {
            const a = audioRef.current!;
            a.setMuted(!a.isMuted);
            setMuted(a.isMuted);
          }}
          className="absolute bottom-3 right-3 rounded-md border border-white/15 bg-black/40 px-2 py-1 font-mono text-xs text-white/70 backdrop-blur hover:bg-black/60"
        >
          {muted ? 'sound: off' : 'sound: on'}
        </button>
      )}

      {hud.gameOver && !film && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="rounded-2xl border border-fuchsia-500/40 bg-[#12082a]/90 p-8 text-center font-mono text-white">
            <div className="text-2xl font-bold text-fuchsia-400">GAME OVER</div>
            <div className="my-2 text-3xl font-bold">{hud.score.toLocaleString()}</div>
            <button
              onClick={() => restartRef.current((Math.random() * 1e9) >>> 0)}
              className="mt-4 rounded-lg bg-fuchsia-500 px-6 py-2 font-bold text-black hover:bg-fuchsia-400"
            >
              PLAY AGAIN
            </button>
          </div>
        </div>
      )}
    </div>
  );
}