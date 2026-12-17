import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AutoPilot, runAutoGame } from './engine/autopilot';
import { audio } from './engine/audio';
import { FIXED_DT, PinballGame } from './engine/game';
import type { TableDef } from './engine/types';
import { Renderer } from './render/renderer';
import { getTableOrDefault, tables } from './tables';

export interface PlayResult {
  score: number;
  drained: number;
  escaped: number;
  seconds: number;
}

declare global {
  interface Window {
    __pinball?: {
      newGame: (seed: number, tableId?: string) => Record<string, unknown>;
      play: (seed: number, balls: number, tableId?: string) => PlayResult;
      tables: string[];
      getState: () => Record<string, unknown>;
      setTable: (id: string) => boolean;
      /** debug: sample ball state over a simulated span */
      trace: (seed: number, seconds: number, tableId?: string) => Array<Record<string, number>>;
      /** audio context status (for autoplay diagnostics) */
      audioState: () => { state: string; ready: boolean; muted: boolean };
      version: string;
    };
  }
}

const FILM_SEED = 20261217;
const FILM_BALLS = 5;

function randomSeed(): number {
  return (Math.random() * 0xffffffff) >>> 0;
}

export default function App(): React.ReactElement {
  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const isFilm = params.get('film') === '1';
  const filmTableId = params.get('table');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<PinballGame | null>(null);
  const renderRef = useRef<Renderer | null>(null);
  const pilotRef = useRef<AutoPilot | null>(null);
  const chargeRef = useRef(0);
  const chargingRef = useRef(false);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const accRef = useRef(0);
  const lastTsRef = useRef(0);
  const autoPlayRef = useRef(isFilm);
  const filmGameRef = useRef(0);

  const [tableId, setTableId] = useState<string>(() =>
    isFilm ? getTableOrDefault(filmTableId).id : getTableOrDefault('neon-classic').id,
  );
  const [score, setScore] = useState(0);
  const [ballNumber, setBallNumber] = useState(1);
  const [gameState, setGameState] = useState('ready');
  const [seedInput, setSeedInput] = useState('');
  const [autoPlay, setAutoPlay] = useState(isFilm);
  const [muted, setMuted] = useState(false);
  const [lastResult, setLastResult] = useState<PlayResult | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const table: TableDef = getTableOrDefault(tableId);

  const newGame = useCallback((seed: number, tbl?: TableDef) => {
    const t = tbl ?? getTableOrDefault(tableId);
    const g = new PinballGame(t, seed, isFilm ? FILM_BALLS : 3);
    gameRef.current = g;
    pilotRef.current = autoPlayRef.current ? new AutoPilot(g, isFilm ? 0.9 : 1.15) : null;
    chargeRef.current = 0;
    chargingRef.current = false;
    setScore(0);
    setBallNumber(1);
    setGameState('ready');
    return snapshot(g);
  }, [tableId, isFilm]);

  // ---------------------------------------------------------------- effects
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderRef.current = new Renderer(canvas, isFilm);
    newGame(isFilm ? FILM_SEED : randomSeed());

    let raf = 0;
    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      const g = gameRef.current;
      const renderer = renderRef.current;
      if (!g || !renderer) return;
      const dt = lastTsRef.current ? Math.min(0.05, (ts - lastTsRef.current) / 1000) : 1 / 60;
      lastTsRef.current = ts;

      // audio unlock attempts (autoplay policies)
      if (!audio.ready && ts < 4000) audio.resume();

      // input
      const keys = keysRef.current;
      g.setFlipper('left', keys.left);
      g.setFlipper('right', keys.right);

      if (chargingRef.current && g.state === 'ready') {
        chargeRef.current = Math.min(1, chargeRef.current + dt * 1.15);
      }

      const pilot = pilotRef.current;
      if (pilot) pilot.update(dt);

      // film mode keeps rolling: chain games so the 60s take never goes static
      if (isFilm && g.state === 'gameover' && g.stateTime > 1.1) {
        filmGameRef.current += 1;
        const ng = new PinballGame(g.table, (FILM_SEED + filmGameRef.current * 7919) >>> 0, FILM_BALLS);
        gameRef.current = ng;
        pilotRef.current = new AutoPilot(ng, 0.9);
      }

      // fixed-step physics
      accRef.current += dt;
      let steps = 0;
      while (accRef.current >= FIXED_DT && steps < 12 * 8) {
        g.step(FIXED_DT);
        accRef.current -= FIXED_DT;
        steps++;
      }

      const events = g.takeEvents();
      for (const e of events) audio.handle(e);
      renderer.handleEvents(events, g);
      renderer.draw(g, dt);

      // throttled react state sync
      if (Math.floor(ts / 120) !== Math.floor((ts - dt * 1000) / 120)) {
        setScore(g.score);
        setBallNumber(g.ballNumber);
        setGameState(g.state);
      }
    };
    raf = requestAnimationFrame(frame);

    const onKeyDown = (e: KeyboardEvent) => {
      audio.resume();
      const g = gameRef.current;
      if (!g) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a' || k === 'shift') {
        keysRef.current.left = true;
        e.preventDefault();
      } else if (k === 'arrowright' || k === 'd' || k === 'control') {
        keysRef.current.right = true;
        e.preventDefault();
      } else if (k === ' ' || k === 'spacebar') {
        if (g.state === 'ready' && !pilotRef.current) {
          if (!chargingRef.current) {
            chargingRef.current = true;
            chargeRef.current = 0;
          }
        } else if (g.state === 'gameover' && !pilotRef.current) {
          newGame(randomSeed());
        }
        e.preventDefault();
      } else if (k === 'n') {
        newGame(randomSeed());
      } else if (k === 'm') {
        setMuted((m) => {
          audio.setMuted(!m);
          return !m;
        });
      } else if (k === 't') {
        setAutoPlay((a) => {
          const next = !a;
          autoPlayRef.current = next;
          pilotRef.current = next ? new AutoPilot(g, 1.15) : null;
          return next;
        });
      } else if (k === 'f') {
        window.open(location.pathname + '?film=1', '_blank');
      } else if (k === '?') {
        setHelpOpen((h) => !h);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const g = gameRef.current;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a' || k === 'shift') keysRef.current.left = false;
      if (k === 'arrowright' || k === 'd' || k === 'control') keysRef.current.right = false;
      if ((k === ' ' || k === 'spacebar') && g && g.state === 'ready' && !pilotRef.current) {
        if (chargingRef.current) {
          chargingRef.current = false;
          const pl = g.table.plunger;
          const power = pl.minPower + (pl.maxPower - pl.minPower) * Math.max(0.18, chargeRef.current);
          g.launch(power);
          chargeRef.current = 0;
        }
      }
    };
    const onPointer = () => audio.resume();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('pointerup', onPointer);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('pointerup', onPointer);
    };
  }, [newGame, isFilm]);

  // audio unlock on any interaction + load
  useEffect(() => {
    audio.init();
    const id = window.setInterval(() => audio.resume(), 900);
    const kick = () => {
      audio.resume();
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
  }, []);

  // ------------------------------------------------------------- public API
  useEffect(() => {
    window.__pinball = {
      version: '1.0.0',
      tables: tables.map((t) => t.id),
      newGame: (seed: number, tableIdArg?: string) => {
        const t = tableIdArg ? getTableOrDefault(tableIdArg) : getTableOrDefault(tableId);
        if (tableIdArg && tableIdArg !== tableId) setTableId(tableIdArg);
        return newGame(seed >>> 0, t);
      },
      play: (seed: number, balls: number, tableIdArg?: string): PlayResult => {
        const t = tableIdArg ? getTableOrDefault(tableIdArg) : getTableOrDefault(tableId);
        const g = new PinballGame(t, seed >>> 0, balls);
        const t0 = performance.now();
        const res = runAutoGame(g, balls, FIXED_DT);
        const seconds = (performance.now() - t0) / 1000;
        return { score: res.score, drained: res.drained, escaped: res.escaped, seconds };
      },
      getState: () => {
        const g = gameRef.current;
        return g ? snapshot(g) : {};
      },
      setTable: (id: string) => {
        const t = tables.find((x) => x.id === id);
        if (!t) return false;
        setTableId(t.id);
        newGame(randomSeed(), t);
        return true;
      },
      trace: (seed: number, seconds: number, tableIdArg?: string) => {
        const t = tableIdArg ? getTableOrDefault(tableIdArg) : getTableOrDefault(tableId);
        const g = new PinballGame(t, seed >>> 0, 3);
        const pilot = new AutoPilot(g);
        const out: Array<Record<string, number>> = [];
        const n = Math.round(seconds / FIXED_DT);
        for (let i = 0; i < n; i++) {
          pilot.update(FIXED_DT);
          g.step(FIXED_DT);
          if (i % 48 === 0) {
            out.push({
              t: g.simTime,
              x: g.ball ? g.ball.x : -1,
              y: g.ball ? g.ball.y : -1,
              vx: g.ball ? g.ball.vx : 0,
              vy: g.ball ? g.ball.vy : 0,
              state: g.state === 'ready' ? 0 : g.state === 'playing' ? 1 : g.state === 'balllost' ? 2 : 3,
              score: g.score,
              drained: g.drained,
              escaped: g.escaped,
            });
          }
        }
        return out;
      },
      audioState: () => ({
        state: audio.ctx ? audio.ctx.state : 'none',
        ready: audio.ready,
        muted: audio.muted,
      }),
    };
    return () => {
      delete window.__pinball;
    };
  }, [newGame, tableId]);

  // ---------------------------------------------------------------- film UI
  if (isFilm) {
    return (
      <div className="fixed inset-0 bg-black">
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>
    );
  }

  // -------------------------------------------------------------- normal UI
  return (
    <div className="flex h-full w-full flex-col bg-[#05060c] text-slate-100">
      <header className="flex items-center gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-full bg-gradient-to-br from-cyan-300 via-fuchsia-400 to-indigo-500 shadow-[0_0_18px_rgba(102,242,255,0.55)]" />
          <h1 className="text-[15px] font-extrabold tracking-[0.22em] text-cyan-100">NEON PINBALL</h1>
        </div>
        <div className="ml-2 flex items-center gap-2 text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <span className="text-slate-400">TABLE</span>
            <select
              value={table.id}
              onChange={(e) => {
                setTableId(e.target.value);
                const t = getTableOrDefault(e.target.value);
                window.setTimeout(() => newGame(randomSeed(), t), 0);
              }}
              className="rounded-md border border-white/10 bg-[#0b1226] px-2.5 py-1.5 font-medium text-cyan-100 outline-none focus:border-cyan-400/60"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <button
            className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            onClick={() => newGame(randomSeed())}
          >
            NEW GAME
          </button>
          <button
            className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            onClick={() => {
              const s = seedInput.trim() === '' ? randomSeed() : Number(seedInput) >>> 0;
              newGame(s);
            }}
          >
            PLAY SEED
          </button>
          <input
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="seed"
            className="w-24 rounded-md border border-white/10 bg-[#0b1226] px-2.5 py-1.5 text-xs outline-none focus:border-cyan-400/60"
          />
          <button
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              autoPlay ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200' : 'border-white/10 bg-white/5 text-slate-200'
            }`}
            onClick={() => {
              const g = gameRef.current;
              const next = !autoPlay;
              setAutoPlay(next);
              autoPlayRef.current = next;
              if (g) pilotRef.current = next ? new AutoPilot(g, 1.15) : null;
            }}
          >
            AUTO {autoPlay ? 'ON' : 'OFF'}
          </button>
          <button
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              muted ? 'border-rose-400/40 bg-rose-400/10 text-rose-200' : 'border-white/10 bg-white/5 text-slate-200'
            }`}
            onClick={() => {
              audio.resume();
              audio.setMuted(!muted);
              setMuted(!muted);
            }}
          >
            SOUND {muted ? 'OFF' : 'ON'}
          </button>
          <a
            href="?film=1"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-fuchsia-400/40 bg-fuchsia-400/10 px-3 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-400/20"
          >
            FILM MODE
          </a>
          <button
            className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            onClick={() => setHelpOpen((h) => !h)}
          >
            ?
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1">
        <canvas ref={canvasRef} className="h-full w-full" />
        {helpOpen && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-6">
            <div className="max-w-xl rounded-2xl border border-white/10 bg-[#0b1226] p-7 text-sm leading-relaxed text-slate-200">
              <h2 className="mb-3 text-lg font-bold text-cyan-100">How to play</h2>
              <ul className="space-y-2">
                <li>
                  <b className="text-cyan-200">Left flipper</b> — A / ← / Shift  ·  <b className="text-cyan-200">Right flipper</b> — D / → / Ctrl
                </li>
                <li>
                  <b className="text-cyan-200">Plunger</b> — hold Space to charge, release to launch
                </li>
                <li>
                  <b className="text-cyan-200">N</b> new game  ·  <b className="text-cyan-200">T</b> toggle auto-play  · {' '}
                  <b className="text-cyan-200">M</b> mute  ·  <b className="text-cyan-200">F</b> film mode
                </li>
              </ul>
              <h2 className="mb-2 mt-5 text-lg font-bold text-cyan-100">{table.name}</h2>
              <p className="text-slate-300">{table.description}</p>
              <h2 className="mb-2 mt-5 text-lg font-bold text-cyan-100">Determinism / test API</h2>
              <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-3 text-[11px] text-cyan-100">
{`window.__pinball.newGame(seed)          // start a game with a seed
window.__pinball.play(seed, balls)      // -> {score, drained, escaped, seconds}
// same seed + same table -> same score, every time.`}
              </pre>
              <p className="mt-3 text-xs text-slate-400">
                Tables are plain JSON in <code className="text-cyan-200">src/tables/*.json</code> — drop in a new file (or ask for one) and it appears in
                the picker.
              </p>
              <button
                className="mt-5 rounded-md border border-white/10 bg-white/10 px-4 py-2 text-sm font-semibold"
                onClick={() => setHelpOpen(false)}
              >
                CLOSE
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="flex items-center gap-5 border-t border-white/10 bg-white/[0.03] px-5 py-2 text-[11px] text-slate-400">
        <span>
          SCORE <b className="text-cyan-100">{score.toLocaleString('en-US')}</b>
        </span>
        <span>
          BALL <b className="text-cyan-100">{ballNumber}</b>
        </span>
        <span>
          STATUS <b className="text-slate-200">{gameState.toUpperCase()}</b>
        </span>
        <span className="hidden sm:inline">SPACE launch · A/D flippers · N new game · T auto · M mute</span>
        <div className="flex-1" />
        {lastResult && (
          <span className="text-slate-500">
            last play(): score {lastResult.score} · drained {lastResult.drained} · escaped {lastResult.escaped} ·{' '}
            {lastResult.seconds.toFixed(3)}s
          </span>
        )}
        <button
          className="rounded border border-white/10 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
          onClick={() => {
            const s = randomSeed();
            const res = window.__pinball!.play(s, 3);
            setLastResult(res);
          }}
        >
          RUN play()
        </button>
      </footer>
    </div>
  );
}

function snapshot(g: PinballGame): Record<string, unknown> {
  return {
    seed: g.seed,
    table: g.table.id,
    score: g.score,
    ballNumber: g.ballNumber,
    ballsTotal: g.ballsTotal,
    state: g.state,
    drained: g.drained,
    escaped: g.escaped,
    simTime: g.simTime,
  };
}
