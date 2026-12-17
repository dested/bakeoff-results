import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import FeaturePanel, { type FeedItem } from './components/FeaturePanel';
import ScorePanel from './components/ScorePanel';
import TableLab from './components/TableLab';
import { SkilledAI } from './game/ai';
import type { NewGameResult, PinballAPI } from './game/api';
import { GameAudio } from './game/audio';
import { PinballEngine, STEP_DT, type FlipperSide, type GameEvent, type GameSnapshot } from './game/engine';
import { formatScore, formatTime } from './game/format';
import { PinballRenderer } from './game/renderer';
import { simulateGame } from './game/simulate';
import {
  BUILT_IN_TABLES,
  DEFAULT_TABLE_ID,
  loadCustomTables,
  loadHighScores,
  saveCustomTables,
  saveHighScores,
} from './game/tables';
import type { Seed, TableConfig, ThemeColors } from './game/types';

const DEFAULT_BALLS = 3;
const FILM_BALLS = 5;
const FILM_SEED: Seed = 1;
const MAX_FEED = 10;

const FEED_TYPES = new Set<GameEvent['type']>([
  'bumper',
  'slingshot',
  'standup',
  'dropTarget',
  'bankComplete',
  'lane',
  'lanesComplete',
  'saucer',
  'saucerEject',
  'jackpot',
  'launch',
  'drain',
  'nextBall',
  'bonus',
  'gameOver',
  'escape',
]);

function randomSeed(): number {
  return (Math.floor(Math.random() * 900000) + 100000) >>> 0;
}

function feedItemFromEvent(ev: GameEvent, epoch: number, colors: ThemeColors): FeedItem | null {
  if (!FEED_TYPES.has(ev.type)) return null;
  let text = ev.text ?? ev.type;
  if (ev.type === 'bonus') text = 'END-OF-BALL BONUS';
  const points = typeof ev.points === 'number' && ev.points > 0 ? ev.points : undefined;
  return {
    key: `${epoch}-${ev.id}`,
    text,
    points,
    color: ev.color ?? colors.primary,
  };
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="brandGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="17" fill="none" stroke="url(#brandGrad)" strokeWidth="2.4" />
      <circle cx="20" cy="15" r="5.2" fill="url(#brandGrad)" />
      <path d="M8 31 L20 20.5 L32 31" fill="none" stroke="var(--secondary)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="31" r="2.1" fill="var(--secondary)" />
      <circle cx="32" cy="31" r="2.1" fill="var(--secondary)" />
    </svg>
  );
}

export default function App() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const film = params.get('film') === '1';
  const filmBalls = useMemo(() => {
    if (!film) return FILM_BALLS;
    const n = Math.floor(Number(params.get('balls')));
    return Number.isFinite(n) && n >= 1 && n <= 9 ? n : FILM_BALLS;
  }, [film, params]);

  const [customTables, setCustomTables] = useState<TableConfig[]>(() => loadCustomTables());
  const [tableId, setTableId] = useState<string>(() => {
    const wanted = params.get('table');
    if (wanted && (BUILT_IN_TABLES.some((t) => t.id === wanted) || customTables.some((t) => t.id === wanted))) return wanted;
    return DEFAULT_TABLE_ID;
  });

  const allTables = useMemo(() => [...BUILT_IN_TABLES, ...customTables], [customTables]);
  const table = allTables.find((t) => t.id === tableId) ?? BUILT_IN_TABLES[0];
  const tableIndex = allTables.findIndex((t) => t.id === table.id);

  const [highScores, setHighScores] = useState<Record<string, number>>(() => loadHighScores());
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [aiEnabled, setAiEnabled] = useState<boolean>(film);
  const [soundOn, setSoundOn] = useState(true);
  const [labOpen, setLabOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [newHighScore, setNewHighScore] = useState<number | null>(null);

  const highScore = highScores[table.id] ?? 0;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PinballEngine | null>(null);
  const rendererRef = useRef<PinballRenderer | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const aiRef = useRef<SkilledAI | null>(null);

  const tableRef = useRef(table);
  tableRef.current = table;
  const allTablesRef = useRef(allTables);
  allTablesRef.current = allTables;
  const tableIdRef = useRef(tableId);
  tableIdRef.current = tableId;
  const customTablesRef = useRef(customTables);
  customTablesRef.current = customTables;
  const highScoresRef = useRef(highScores);
  highScoresRef.current = highScores;
  const aiActiveRef = useRef(film);
  const labOpenRef = useRef(labOpen);
  labOpenRef.current = labOpen;

  const feedEpochRef = useRef(0);
  const filmGameIndexRef = useRef(0);
  const filmBaseSeedRef = useRef<Seed>(FILM_SEED);
  const filmRestartAtRef = useRef<number | null>(null);
  const humanInputRef = useRef({ left: false, right: false });
  const pointersRef = useRef<Map<number, FlipperSide>>(new Map());
  const toastSeqRef = useRef(0);

  const showToast = useCallback((text: string) => {
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, text });
  }, []);

  const beginGame = useCallback((t: TableConfig, seed: Seed, balls: number) => {
    const engine = new PinballEngine(t, { seed, balls, collectEvents: true });
    engineRef.current = engine;
    aiRef.current = new SkilledAI(seed);
    humanInputRef.current.left = false;
    humanInputRef.current.right = false;
    pointersRef.current.clear();
    feedEpochRef.current += 1;
    filmRestartAtRef.current = null;
    rendererRef.current?.setTable(t);
    audioRef.current?.setTheme(t.theme, true);
    setFeed([]);
    setNewHighScore(null);
    setSnap(engine.getSnapshot());
  }, []);

  const startNewGame = useCallback(
    (seed?: Seed, id?: string) => {
      const wanted = id ?? tableIdRef.current;
      const t = allTablesRef.current.find((x) => x.id === wanted) ?? BUILT_IN_TABLES[0];
      setTableId(t.id);
      beginGame(t, seed ?? randomSeed(), film ? filmBalls : DEFAULT_BALLS);
    },
    [film, beginGame]
  );

  const selectTable = useCallback(
    (id: string) => {
      const t = allTablesRef.current.find((x) => x.id === id);
      if (!t) return;
      setTableId(t.id);
      const engine = engineRef.current;
      if (engine && engine.table.id === t.id && !engine.gameOver) return;
      beginGame(t, film ? filmBaseSeedRef.current : randomSeed(), film ? filmBalls : DEFAULT_BALLS);
    },
    [film, beginGame]
  );

  const startNewGameRef = useRef<() => void>(() => undefined);
  startNewGameRef.current = () => startNewGame();
  const beginGameRef = useRef(beginGame);
  beginGameRef.current = beginGame;

  const saveCustom = useCallback((t: TableConfig) => {
    const next = [...customTablesRef.current.filter((x) => x.id !== t.id), t];
    customTablesRef.current = next;
    setCustomTables(next);
    saveCustomTables(next);
  }, []);

  const handleLabPlay = useCallback(
    (t: TableConfig) => {
      if (!BUILT_IN_TABLES.some((b) => b.id === t.id)) saveCustom(t);
      allTablesRef.current = [...BUILT_IN_TABLES, ...customTablesRef.current];
      setTableId(t.id);
      beginGame(t, randomSeed(), DEFAULT_BALLS);
      setLabOpen(false);
      showToast(`Now playing ${t.name}`);
    },
    [saveCustom, beginGame, showToast]
  );

  const handleLabSave = useCallback(
    (t: TableConfig) => {
      saveCustom(t);
      showToast(`Saved "${t.name}" to My Tables`);
    },
    [saveCustom, showToast]
  );

  const handleLabDelete = useCallback(
    (id: string) => {
      if (BUILT_IN_TABLES.some((b) => b.id === id)) return;
      const next = customTablesRef.current.filter((x) => x.id !== id);
      customTablesRef.current = next;
      setCustomTables(next);
      saveCustomTables(next);
      allTablesRef.current = [...BUILT_IN_TABLES, ...next];
      if (tableIdRef.current === id) {
        setTableId(DEFAULT_TABLE_ID);
        beginGame(BUILT_IN_TABLES[0], film ? filmBaseSeedRef.current : randomSeed(), film ? filmBalls : DEFAULT_BALLS);
      }
      showToast('Custom table deleted');
    },
    [film, beginGame, showToast]
  );

  // Create the renderer, audio, first game, public API and the fixed-step game loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialTable = tableRef.current;
    const renderer = new PinballRenderer(canvas, initialTable);
    const audio = new GameAudio();
    rendererRef.current = renderer;
    audioRef.current = audio;

    audio.setEnabled(true);
    audio.startMusic(initialTable.theme);

    const unlock = () => audio.unlock();
    const unlockEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'mousedown', 'touchstart'];
    unlockEvents.forEach((name) => window.addEventListener(name, unlock, { passive: true }));
    const onVisibility = () => {
      if (!document.hidden) unlock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const unlockTimers = [60, 250, 700, 1600, 3200].map((ms) => window.setTimeout(unlock, ms));

    let fontRebuild = 0;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready
        .then(() => {
          fontRebuild = window.setTimeout(() => rendererRef.current?.rebuildBackground(), 0);
        })
        .catch(() => undefined);
    }

    const initialSeed: Seed = film ? (params.get('seed') ?? FILM_SEED) : randomSeed();
    filmBaseSeedRef.current = initialSeed;
    filmGameIndexRef.current = 0;
    beginGameRef.current(initialTable, initialSeed, film ? filmBalls : DEFAULT_BALLS);

    // The live engine is the source of truth for the active table, so API calls
    // made in the same tick as setTable()/newGame() always see the fresh table.
    const activeTable = (): TableConfig => engineRef.current?.table ?? tableRef.current;

    const api: PinballAPI = {
      version: '1.0.0',
      ready: true,
      newGame(seed?: Seed): NewGameResult {
        const t = activeTable();
        const s = seed === undefined ? randomSeed() : seed;
        beginGameRef.current(t, s, film ? filmBalls : DEFAULT_BALLS);
        const e = engineRef.current;
        return {
          tableId: t.id,
          seed: String(s),
          balls: e?.ballsTotal ?? (film ? filmBalls : DEFAULT_BALLS),
          ball: e?.ballNumber ?? 1,
          score: e?.score ?? 0,
          phase: e ? e.getSnapshot().phase : 'ready',
        };
      },
      play(seed?: Seed, balls?: number) {
        return simulateGame(activeTable(), seed ?? 1, balls ?? DEFAULT_BALLS);
      },
      getState() {
        return engineRef.current ? engineRef.current.getSnapshot() : null;
      },
      getTable() {
        return JSON.parse(JSON.stringify(activeTable())) as TableConfig;
      },
      setTable(id: string) {
        const t = allTablesRef.current.find((x) => x.id === id);
        if (!t) return false;
        setTableId(t.id);
        beginGameRef.current(
          t,
          film ? filmBaseSeedRef.current : randomSeed(),
          film ? filmBalls : DEFAULT_BALLS
        );
        return true;
      },
      listTables() {
        return allTablesRef.current.map((t) => ({
          id: t.id,
          name: t.name,
          builtIn: BUILT_IN_TABLES.some((b) => b.id === t.id),
        }));
      },
      getAudioState() {
        const a = audioRef.current;
        return {
          context: a ? a.contextState : 'none',
          playing: a ? a.playing : false,
          enabled: a ? a.enabled : false,
        };
      },
    };
    window.__pinball = api;

    const handleGameOver = (engine: PinballEngine, now: number) => {
      if (film) {
        filmRestartAtRef.current = now + 2800;
        return;
      }
      const id = engine.table.id;
      const prev = highScoresRef.current[id] ?? 0;
      if (engine.score > prev) {
        const next = { ...highScoresRef.current, [id]: engine.score };
        highScoresRef.current = next;
        setHighScores(next);
        saveHighScores(next);
        setNewHighScore(engine.score);
      } else {
        setNewHighScore(null);
      }
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastUi = 0;
    let frameCount = 0;
    let slowFrames = 0;
    let lowFx = false;

    const frame = (now: number) => {
      raf = window.requestAnimationFrame(frame);
      const engine = engineRef.current;
      const r = rendererRef.current;
      if (!engine || !r) return;

      const elapsed = (now - last) / 1000;
      last = now;

      // Adaptive quality: if frames are consistently slower than ~32 fps (common
      // under software rendering), drop canvas shadow blurs once.
      frameCount += 1;
      if (!lowFx && frameCount > 24) {
        if (elapsed > 0.031) slowFrames += 1;
        else slowFrames = Math.max(0, slowFrames - 1);
        if (slowFrames >= 20) {
          lowFx = true;
          r.enableLowFx();
        }
      }
      // Allow the simulation to catch up across slow frames so wall-clock time and
      // table time stay in sync even on software-rendered browsers.
      const dt = Math.min(0.25, Math.max(0, elapsed));
      acc += dt;

      let steps = 0;
      while (acc >= STEP_DT && steps < 100) {
        if (!engine.gameOver) {
          const ai = aiRef.current;
          if (ai && aiActiveRef.current) ai.update(engine, STEP_DT);
          engine.step(STEP_DT);
        }
        acc -= STEP_DT;
        steps += 1;
      }
      if (acc > STEP_DT * 2) acc = 0;

      const events = engine.drainEvents();
      if (events.length > 0) {
        r.handleEvents(events);
        audioRef.current?.playEvents(events);
        const epoch = feedEpochRef.current;
        const items: FeedItem[] = [];
        for (const ev of events) {
          const item = feedItemFromEvent(ev, epoch, r.colors);
          if (item) items.push(item);
        }
        if (items.length > 0) {
          items.reverse();
          setFeed((prev) => [...items, ...prev].slice(0, MAX_FEED));
        }
        if (events.some((e) => e.type === 'gameOver')) handleGameOver(engine, now);
      }

      r.render(engine, dt);

      if (now - lastUi >= 62) {
        lastUi = now;
        setSnap(engine.getSnapshot());
      }

      if (film && engine.gameOver && filmRestartAtRef.current !== null && now >= filmRestartAtRef.current) {
        filmRestartAtRef.current = null;
        filmGameIndexRef.current += 1;
        const idx = filmGameIndexRef.current;
        const seed: Seed = `${String(filmBaseSeedRef.current)}-${idx}`;
        beginGameRef.current(tableRef.current, seed, filmBalls);
      }
    };
    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(fontRebuild);
      unlockTimers.forEach((t) => window.clearTimeout(t));
      unlockEvents.forEach((name) => window.removeEventListener(name, unlock));
      document.removeEventListener('visibilitychange', onVisibility);
      audio.stopMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard controls for human play.
  useEffect(() => {
    if (film) return;
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el || !el.tagName) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };
    const releaseFlipper = (side: FlipperSide) => {
      humanInputRef.current[side] = false;
      if (!aiActiveRef.current) engineRef.current?.setFlipper(side, false);
    };
    const releaseAll = () => {
      humanInputRef.current.left = false;
      humanInputRef.current.right = false;
      pointersRef.current.clear();
      if (!aiActiveRef.current) engineRef.current?.setFlippers(false, false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (labOpenRef.current || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key;
      const engine = engineRef.current;
      if (!engine) return;
      if (key === 'a' || key === 'A' || key === 'ArrowLeft') {
        e.preventDefault();
        if (aiActiveRef.current) return;
        humanInputRef.current.left = true;
        engine.setFlipper('left', true);
      } else if (key === 'l' || key === 'L' || key === 'ArrowRight' || key === '/') {
        e.preventDefault();
        if (aiActiveRef.current) return;
        humanInputRef.current.right = true;
        engine.setFlipper('right', true);
      } else if (key === ' ' || key === 'Spacebar') {
        e.preventDefault();
        if (e.repeat) return;
        if (engine.gameOver) {
          startNewGameRef.current();
        } else if (!aiActiveRef.current && engine.ball.state === 'ready') {
          engine.launch();
        }
      } else if (key === 'n' || key === 'N') {
        if (!e.repeat) startNewGameRef.current();
      } else if (key === 'm' || key === 'M') {
        if (!e.repeat) setSoundOn((v) => !v);
      } else if (key === 'p' || key === 'P') {
        if (!e.repeat) setAiEnabled((v) => !v);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key;
      if (key === 'a' || key === 'A' || key === 'ArrowLeft') releaseFlipper('left');
      else if (key === 'l' || key === 'L' || key === 'ArrowRight' || key === '/') releaseFlipper('right');
    };
    const onBlur = () => releaseAll();
    const onVis = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [film]);

  // AI toggle: release human-held flippers when the bot takes over or steps down.
  useEffect(() => {
    aiActiveRef.current = film || aiEnabled;
    if (!film && !aiEnabled) {
      humanInputRef.current.left = false;
      humanInputRef.current.right = false;
      pointersRef.current.clear();
      engineRef.current?.setFlippers(false, false);
    }
  }, [aiEnabled, film]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    document.title = film ? `${table.name} \u00b7 Neon Arcade Film` : `${table.name} \u00b7 Neon Arcade Pinball`;
  }, [table.name, film]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => {
      setToast((cur) => (cur && cur.id === toast.id ? null : cur));
    }, 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const themeVars = useMemo(() => {
    const c = table.theme.colors;
    return {
      '--bg-top': c.bgTop,
      '--bg-bottom': c.bgBottom,
      '--primary': c.primary,
      '--secondary': c.secondary,
      '--accent': c.accent,
      '--danger': c.danger,
      '--wall': c.wall,
      '--text': c.text,
      '--muted': c.muted,
      '--panel': c.panel,
      '--panel-border': c.panelBorder,
      '--surface': c.surface,
      '--surface-alt': c.surfaceAlt,
      '--ball': c.ball,
    } as CSSProperties;
  }, [table]);

  const releasePointer = (pointerId: number) => {
    const side = pointersRef.current.get(pointerId);
    if (!side) return;
    pointersRef.current.delete(pointerId);
    if (Array.from(pointersRef.current.values()).includes(side)) return;
    humanInputRef.current[side] = false;
    if (!aiActiveRef.current) engineRef.current?.setFlipper(side, false);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (film) return;
    const engine = engineRef.current;
    if (!engine || engine.gameOver || aiActiveRef.current) return;
    e.preventDefault();
    if (engine.ball.state === 'ready') {
      engine.launch();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const side: FlipperSide = e.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
    pointersRef.current.set(e.pointerId, side);
    humanInputRef.current[side] = true;
    engine.setFlipper(side, true);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    releasePointer(e.pointerId);
  };

  const toggleAi = () => setAiEnabled((v) => !v);
  const closeLab = useCallback(() => setLabOpen(false), []);

  const canvas = (
    <canvas
      ref={canvasRef}
      aria-label={`${table.name} pinball table`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={(e) => e.preventDefault()}
    />
  );

  const eyebrow = film
    ? `Neon Arcade \u00b7 Live table ${String(Math.max(0, tableIndex) + 1).padStart(2, '0')}`
    : `Table ${String(Math.max(0, tableIndex) + 1).padStart(2, '0')} \u00b7 ${table.theme.art}`;

  const isReadyHint = !film && !!snap && snap.phase === 'ready' && !aiEnabled && !snap.gameOver;
  const isLostHint = !film && !!snap && snap.phase === 'ballLost' && !snap.gameOver;

  return (
    <div className="app-root" style={themeVars}>
      <div className="aurora aurora-a" />
      <div className="aurora aurora-b" />
      <div className="aurora aurora-c" />

      {film ? (
        <div className="game-screen film-screen">
          <main className="game-main film">
            <aside className="side-panel film-left">
              <ScorePanel film snap={snap} table={table} highScore={highScore} eyebrow={eyebrow} />
            </aside>

            <section className="table-column">
              <div className="table-frame">
                {canvas}
                <div className="scanlines" />
                <div className="ai-badge">
                  <span className="live-dot" /> Live &middot; AI demo
                </div>
                {snap?.gameOver ? (
                  <div className="ai-badge" style={{ left: 'auto', right: 14 }}>
                    <span className="live-dot amber" /> Next game starting
                  </div>
                ) : null}
              </div>
            </section>

            <aside className="side-panel film-right">
              <FeaturePanel film snap={snap} feed={feed} table={table} />
            </aside>
          </main>
          <div className="film-watermark">Neon Arcade Pinball &middot; real-time AI demo</div>
        </div>
      ) : (
        <div className="game-screen">
          <header className="topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <BrandMark />
              <div>
                <div className="brand-name">NEON ARCADE</div>
                <div className="brand-sub">Pinball Atelier</div>
              </div>
            </div>

            <nav aria-label="Tables" style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 8, flexWrap: 'wrap' }}>
              {allTables.map((t) => (
                <button
                  key={t.id}
                  className={`table-tab${t.id === table.id ? ' active' : ''}`}
                  onClick={() => selectTable(t.id)}
                  title={t.tagline || t.name}
                  aria-pressed={t.id === table.id}
                >
                  <span className="tab-dot" />
                  <span>{t.name}</span>
                </button>
              ))}
            </nav>

            <div style={{ flex: '1 1 auto' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                className={`btn btn-sm ${aiEnabled ? 'btn-live' : 'btn-ghost'}`}
                onClick={toggleAi}
                title="Toggle the AI demo player (P)"
                aria-pressed={aiEnabled}
              >
                <span className={`live-dot${aiEnabled ? '' : ' amber'}`} />
                {aiEnabled ? 'AI playing' : 'AI demo'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSoundOn((v) => !v)}
                title="Toggle sound (M)"
                aria-pressed={soundOn}
              >
                {soundOn ? 'Sound on' : 'Muted'}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setLabOpen(true)} title="Design custom tables">
                Table lab
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => startNewGame()} title="Start a new game (N)">
                New game <span className="keycap">N</span>
              </button>
            </div>
          </header>

          <main className="game-main">
            <aside className="side-panel">
              <ScorePanel film={false} snap={snap} table={table} highScore={highScore} eyebrow={eyebrow} />
            </aside>

            <section className="table-column">
              <div className="table-frame">
                {canvas}
                <div className="scanlines" />
                {aiEnabled ? (
                  <div className="ai-badge">
                    <span className="live-dot" /> AI demo playing
                  </div>
                ) : null}
                {isReadyHint ? (
                  <div className="ig-frame">
                    <span className="keycap">Space</span> Press space or tap to launch
                  </div>
                ) : null}
                {isLostHint ? (
                  <div className="ig-frame">
                    <span className="live-dot red" /> Ball drained &mdash; next ball incoming
                  </div>
                ) : null}
                {snap?.gameOver ? (
                  <div className="gameover-overlay">
                    <div className="gameover-card">
                      <div className="section-label">Final score</div>
                      <div className="gameover-title">GAME OVER</div>
                      <div className="gameover-score">{formatScore(snap.score)}</div>
                      <div
                        className="stat-sub"
                        style={{ marginTop: 10, color: newHighScore !== null ? 'var(--accent)' : undefined }}
                      >
                        {newHighScore !== null
                          ? 'New high score!'
                          : `High score ${highScore > 0 ? formatScore(highScore) : '\u2014'}`}
                      </div>
                      <div className="stat-sub" style={{ marginTop: 6 }}>
                        Best combo {snap.maxCombo} hit{snap.maxCombo === 1 ? '' : 's'} &middot; Time {formatTime(snap.time)}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                        <button className="btn btn-primary btn-sm" onClick={() => startNewGame()}>
                          <span className="keycap">N</span> Play again
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setLabOpen(true)}>
                          Table lab
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            <aside className="side-panel">
              <FeaturePanel film={false} snap={snap} feed={feed} table={table} />
            </aside>
          </main>
        </div>
      )}

      {!film ? (
        <TableLab
          open={labOpen}
          tables={allTables}
          currentId={table.id}
          onClose={closeLab}
          onPlay={handleLabPlay}
          onSave={handleLabSave}
          onDelete={handleLabDelete}
          onToast={showToast}
        />
      ) : null}

      {toast ? (
        <div className="toast" key={toast.id} role="status">
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
