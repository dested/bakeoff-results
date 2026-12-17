import { useEffect, useMemo, useRef, useState } from 'react';
import type { TableDef } from '../engine/table';
import { allTables, upsertCustom } from '../tables';
import type { TableEntry } from '../tables';
import { GameCanvas } from './GameCanvas';
import { drawTablePreview } from './preview';
import { Sim } from '../engine/sim';
import { audio } from '../engine/audio';

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const FILM = params.get('film') === '1';

type Screen = 'menu' | 'game';

function TableCard({
  entry,
  active,
  onPick,
}: {
  entry: TableEntry;
  active: boolean;
  onPick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawTablePreview(ref.current, entry.def);
  }, [entry]);
  return (
    <button
      onClick={onPick}
      className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-200 ${
        active
          ? 'border-fuchsia-400/80 shadow-[0_0_28px_-6px] shadow-fuchsia-400/70'
          : 'border-white/10 hover:border-cyan-300/60'
      } bg-black/40`}
    >
      <div className="relative mx-auto h-56 w-full">
        <canvas ref={ref} className="h-full w-full" />
      </div>
      <div className="border-t border-white/10 bg-black/60 px-4 py-3">
        <div className="font-display text-[11px] tracking-widest text-fuchsia-200">
          {entry.def.name}
        </div>
        <div className="mt-1 text-[11px] leading-snug text-white/50">{entry.def.subtitle}</div>
        {entry.error && <div className="mt-1 text-[10px] text-red-400">invalid: {entry.error}</div>}
        {entry.custom && <div className="mt-1 text-[10px] text-cyan-300">custom table</div>}
      </div>
    </button>
  );
}

function Forge({
  onLoaded,
  onClose,
}: {
  onLoaded: (t: TableDef) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const raw = localStorage.getItem('pinball.lastDraft');
    if (raw) setText(raw);
    else
      setText(
        JSON.stringify(
          {
            id: 'my-table',
            name: 'MY TABLE',
            subtitle: 'hand made',
            width: 920,
            height: 1120,
            theme: {
              bg: '#0b0716',
              bg2: '#1d1040',
              accent: '#ff3d9a',
              accent2: '#39e6ff',
              accent3: '#ffd447',
              metal: '#dfe7f2',
              rail: '#a9bdd4',
            },
            drain: { x: 40, y: 1068, w: 750, h: 52 },
            plunger: { x: 830, y: 1030, len: 78, power: 1950, min: 420, max: 1950 },
            flippers: {
              left: { x: 320, y: 995, len: 84, rest: 30, active: -30, rad: 9, kick: 17 },
              right: { x: 600, y: 995, len: 84, rest: 150, active: 210, rad: 9, kick: 17 },
            },
            walls: [{ pts: [[55, 430], [55, 900]], style: 'rail' }],
            bumpers: [{ x: 460, y: 600, r: 40, power: 880, points: 520 }],
            lanes: [{ x: 460, y: 300, angle: 0, len: 80, width: 40, points: 1200 }],
            rules: { ballSaver: 6, bonusTiers: [1, 2, 3, 4, 6, 8, 10], comboWindow: 2.2, maxMult: 12 },
          },
          null,
          2,
        ),
      );
  }, []);

  const apply = () => {
    localStorage.setItem('pinball.lastDraft', text);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      setMsg('JSON parse error: ' + String(e));
      return;
    }
    const e = upsertCustom(parsed);
    if (e.error) {
      setMsg('Invalid table: ' + e.error);
      return;
    }
    setMsg('Loaded ' + e.def.name);
    onLoaded(e.def);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm">
      <div className="flex h-[85vh] w-[min(1100px,95vw)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/80 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <div>
            <div className="font-display text-xs tracking-[0.3em] text-fuchsia-300">TABLE FORGE</div>
            <div className="mt-1 text-[11px] text-white/40">
              Paste a table JSON document. It is validated, stored locally and played immediately.
            </div>
          </div>
          <button onClick={onClose} className="rounded border border-white/15 px-3 py-1 text-xs hover:bg-white/10">
            close
          </button>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="flex-1 resize-none bg-black/60 p-4 font-mono text-[12px] leading-relaxed text-emerald-200/90 outline-none"
        />
        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
          <div className="text-[12px] text-cyan-300">{msg}</div>
          <button
            onClick={apply}
            className="rounded bg-fuchsia-500/80 px-5 py-2 font-display text-[11px] tracking-widest text-white hover:bg-fuchsia-400"
          >
            BUILD &amp; PLAY
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [tables, setTables] = useState<TableEntry[]>(() => allTables());
  const [tableId, setTableId] = useState<string>(() => {
    const fromUrl = params.get('table');
    if (fromUrl) return fromUrl;
    return 'requiem';
  });
  const [seed, setSeed] = useState<number>(() => {
    const s = params.get('seed');
    return s ? Number(s) >>> 0 : 20240617;
  });
  const [balls, setBalls] = useState<number>(3);
  const [screen, setScreen] = useState<Screen>(FILM ? 'game' : 'menu');
  const [forge, setForge] = useState(false);
  const [muted, setMuted] = useState(false);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const simRef = useRef<Sim | null>(null);

  const entry = useMemo(() => tables.find((t) => t.def.id === tableId) ?? tables[0], [tables, tableId]);
  const table = entry.def;

  // The film mode starts immediately and plays itself.
  useEffect(() => {
    if (FILM) setScreen('game');
    let musicStarted = false;
    const tryStart = () => {
      audio.unlock();
      if (!audio.ready) return;
      setSoundOn(true);
      if (!musicStarted) {
        musicStarted = true;
        audio.startMusic(45);
      }
    };
    const t = setInterval(tryStart, 250);
    const onVis = () => tryStart();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    // Any gesture anywhere unlocks the audio context (browsers block autoplay).
    const onGesture = () => tryStart();
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    window.addEventListener('touchstart', onGesture);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      window.removeEventListener('touchstart', onGesture);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'n') {
        setSeed((s) => (s + 1) >>> 0);
        setScreen('game');
      }
      if (k === 'p') setPaused((p) => !p);
      if (k === 'm') {
        setMuted((m) => {
          audio.setMuted(!m);
          return !m;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // public API
  useEffect(() => {
    const api = {
      newGame: (s: number) => {
        const ns = Number(s) >>> 0;
        setSeed(ns);
        setScreen('game');
      },
      play: async (s: number, b: number) => {
        const { playGame } = await import('../engine/headless');
        return playGame(table, Number(s) >>> 0, Math.max(1, Number(b) | 0));
      },
      tables: () => tables.map((t) => t.def.id),
      selectTable: (id: string) => {
        setTableId(id);
        setScreen('game');
      },
      get state() {
        const sim = simRef.current;
        return sim
          ? {
              score: sim.score,
              ball: sim.ballNumber,
              phase: sim.phase,
              time: sim.time,
              drained: sim.drained,
              escaped: sim.escaped,
              seed: sim.seed,
              table: sim.table.id,
            }
          : null;
      },
    };
    (window as unknown as { __pinball: typeof api }).__pinball = api;
  }, [table, tables]);

  const start = (id: string) => {
    setTableId(id);
    setScreen('game');
    audio.unlock();
    audio.startMusic(45);
    if (audio.ready) setSoundOn(true);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black text-white">
      {screen === 'game' && (
        <GameCanvas
          table={table}
          seed={seed}
          balls={balls}
          auto={FILM}
          film={FILM}
          paused={paused}
          soundOn={soundOn}
          onSim={(s) => {
            simRef.current = s;
          }}
          onGameOver={(s) => {
            setLastScore(s);
            if (!FILM) {
              audio.sfx('gameover');
              return;
            }
            // film mode: roll straight into the next game so the reel keeps running
            window.setTimeout(() => {
              setSeed((v) => (v + 7919) >>> 0);
            }, 2600);
          }}
        />
      )}

      {screen === 'game' && !FILM && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-4">
          <div className="pointer-events-auto flex items-end justify-between gap-4">
            <div className="rounded-lg border border-white/10 bg-black/70 px-4 py-2 text-[10px] leading-relaxed text-white/50 backdrop-blur">
              <div>
                <span className="text-white/80">SHIFT</span> / <span className="text-white/80">←</span> left flipper ·{' '}
                <span className="text-white/80">→</span> right flipper · <span className="text-white/80">SPACE</span> plunge ·{' '}
                <span className="text-white/80">N</span> new ball · <span className="text-white/80">P</span> pause
              </div>
              {lastScore !== null && <div className="mt-1 text-white/35">last game {String(lastScore).padStart(9, '0')}</div>}
            </div>
            <div className="pointer-events-auto flex gap-2">
              <button
                onClick={() => start(table.id)}
                className="rounded border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] backdrop-blur hover:border-fuchsia-300/60 hover:bg-fuchsia-500/20"
              >
                restart
              </button>
              <button
                onClick={() => setPaused((p) => !p)}
                className="rounded border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] backdrop-blur hover:border-white/30"
              >
                {paused ? 'resume' : 'pause'}
              </button>
              <button
                onClick={() => {
                  audio.setMuted(!muted);
                  setMuted(!muted);
                }}
                className="rounded border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] backdrop-blur hover:border-white/30"
              >
                {muted ? 'sound on' : 'mute'}
              </button>
              <button
                onClick={() => setScreen('menu')}
                className="rounded border border-white/15 bg-black/70 px-3 py-1.5 text-[11px] backdrop-blur hover:border-white/30"
              >
                tables
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'menu' && (
        <div className="absolute inset-0 overflow-y-auto bg-gradient-to-b from-[#0b0716] via-black to-[#07050f]">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <div className="mb-2 font-display text-[10px] tracking-[0.5em] text-cyan-300/70">OPENCODE PRESENTS</div>
            <h1 className="font-display bg-clip-text text-4xl tracking-wider text-transparent bg-[linear-gradient(100deg,#ff3d9a,#39e6ff)] sm:text-6xl">
              NEON REQUIEM
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
              A deterministic pinball simulator with a real impulse-based physics engine, four playable tables and
              a JSON table format you can edit in the browser. Every table is a single JSON document: geometry,
              rules, colours and scoring.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => start(table.id)}
                className="rounded-lg bg-fuchsia-500/90 px-6 py-3 font-display text-xs tracking-[0.2em] text-white shadow-[0_0_30px_-6px] shadow-fuchsia-500 hover:bg-fuchsia-400"
              >
                PLAY {table.name}
              </button>
              <button
                onClick={() => setForge(true)}
                className="rounded-lg border border-cyan-300/40 px-6 py-3 font-display text-xs tracking-[0.2em] text-cyan-200 hover:bg-cyan-400/10"
              >
                TABLE FORGE
              </button>
              <label className="flex items-center gap-2 text-xs text-white/50">
                seed
                <input
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value) >>> 0)}
                  className="w-28 rounded border border-white/15 bg-black/60 px-3 py-2 font-mono text-xs text-emerald-200 outline-none focus:border-fuchsia-300"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-white/50">
                balls
                <input
                  type="number"
                  min={1}
                  max={9}
                  value={balls}
                  onChange={(e) => setBalls(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
                  className="w-16 rounded border border-white/15 bg-black/60 px-3 py-2 font-mono text-xs text-emerald-200 outline-none focus:border-fuchsia-300"
                />
              </label>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {tables.map((t) => (
                <TableCard
                  key={t.def.id}
                  entry={t}
                  active={t.def.id === table.id}
                  onPick={() => start(t.def.id)}
                />
              ))}
            </div>

            <div className="mt-14 grid gap-6 border-t border-white/10 pt-8 text-xs leading-relaxed text-white/45 sm:grid-cols-3">
              <div>
                <div className="mb-2 font-display text-[10px] tracking-widest text-fuchsia-300">CONTROLS</div>
                Left Shift / ← left flipper, → right flipper, Space charges and releases the plunger, N starts a new
                ball, P pauses, M mutes.
              </div>
              <div>
                <div className="mb-2 font-display text-[10px] tracking-widest text-fuchsia-300">SCRIPTING</div>
                <code className="font-mono text-[11px] text-emerald-300/80">
                  window.__pinball.newGame(seed)
                  <br />
                  window.__pinball.play(seed, balls)
                </code>
                <div className="mt-2">
                  play() runs a complete game head-less and returns{' '}
                  <code className="font-mono text-[11px] text-emerald-300/80">
                    {'{score, drained, escaped, seconds}'}
                  </code>
                  . The same seed always gives the same score.
                </div>
              </div>
              <div>
                <div className="mb-2 font-display text-[10px] tracking-widest text-fuchsia-300">TABLES</div>
                Every table is one JSON file in <code className="font-mono text-[11px]">src/tables/</code>. Copy one,
                change the geometry and the colours, drop it in, and it shows up in the picker.
              </div>
            </div>
          </div>
        </div>
      )}

      {forge && (
        <Forge
          onClose={() => setForge(false)}
          onLoaded={(t) => {
            setTables(allTables());
            setTableId(t.id);
            setForge(false);
            setScreen('game');
          }}
        />
      )}
    </div>
  );
}
