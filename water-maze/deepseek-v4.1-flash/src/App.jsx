import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FluidEngine } from './engine/FluidEngine.js';
import { SoundEngine } from './audio/SoundEngine.js';

const Icon = ({ name, size = 18, strokeWidth = 1.7 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (name) {
    case 'play':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M8 5.3v13.4a.8.8 0 0 0 1.22.68l10.3-6.7a.8.8 0 0 0 0-1.36L9.22 4.62A.8.8 0 0 0 8 5.3Z" />
        </svg>
      );
    case 'pause':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="6" y="5" width="4.2" height="14" rx="1.2" />
          <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...common}>
          <path d="M4 12a8 8 0 1 0 2.5-5.8" />
          <path d="M4 4v4.6h4.6" />
        </svg>
      );
    case 'next':
      return (
        <svg {...common}>
          <path d="M5 6.2v11.6a.7.7 0 0 0 1.08.6l8.8-5.8a.7.7 0 0 0 0-1.2L6.08 5.6A.7.7 0 0 0 5 6.2Z" fill="currentColor" stroke="none" />
          <path d="M18.5 5.5v13" />
        </svg>
      );
    case 'shuffle':
      return (
        <svg {...common}>
          <path d="M4 7h2.6c1.6 0 2.6.7 3.5 2l3.8 6c.9 1.3 1.9 2 3.5 2H20" />
          <path d="M4 17h2.6c1.6 0 2.6-.7 3.5-2l3.8-6c.9-1.3 1.9-2 3.5-2H20" />
          <path d="m17 4 3 3-3 3M17 14l3 3-3 3" />
        </svg>
      );
    case 'sound':
      return (
        <svg {...common}>
          <path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5H4Z" />
          <path d="M15.5 9a4.4 4.4 0 0 1 0 6" />
          <path d="M18 6.5a7.8 7.8 0 0 1 0 11" />
        </svg>
      );
    case 'mute':
      return (
        <svg {...common}>
          <path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5H4Z" />
          <path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5" />
        </svg>
      );
    case 'drop':
      return (
        <svg {...common}>
          <path d="M12 3.5c3.4 4.4 5.7 7.5 5.7 10.6A5.7 5.7 0 0 1 12 19.8a5.7 5.7 0 0 1-5.7-5.7c0-3.1 2.3-6.2 5.7-10.6Z" />
        </svg>
      );
    default:
      return null;
  }
};

const fmtInt = (n) => {
  if (n == null || Number.isNaN(n)) return '—';
  return Math.round(n).toLocaleString('en-US');
};

const fmtClock = (s) => {
  const v = Math.max(0, s || 0);
  const m = Math.floor(v / 60);
  const sec = v - m * 60;
  return `${String(m).padStart(2, '0')}:${sec < 10 ? '0' : ''}${sec.toFixed(2)}`;
};

const fmtShort = (s) => (s == null ? '—' : `${(s || 0).toFixed(2)}s`);

const PHASE_LABEL = {
  idle: 'Standing by',
  standby: 'Standing by',
  flow: 'Current flowing',
  paused: 'Pour paused',
  won: 'Current complete',
};

function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <div className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="28" height="28">
          <circle cx="16" cy="16" r="13.5" fill="none" stroke="currentColor" strokeOpacity="0.32" />
          <path d="M3.2 16c3.4 0 4.2-6.4 7.6-6.4s4.2 12.8 7.6 12.8 4.2-9.6 7.6-9.6c1.6 0 2.4 1.6 2.9 3.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="22" cy="16" r="1.7" fill="currentColor" />
        </svg>
      </div>
      <div className="brand-text">
        <span className="brand-name">ABYSSAL</span>
        {!compact && <span className="brand-sub">Fluid maze lab</span>}
      </div>
    </div>
  );
}

function ProgressRail({ value, thin = false }) {
  return (
    <div className={`rail ${thin ? 'rail-thin' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((value || 0) * 100)}>
      <div className="rail-fill" style={{ transform: `scaleX(${Math.min(1, Math.max(0, value || 0))})` }} />
      <div className="rail-head" style={{ left: `${Math.min(100, Math.max(0, (value || 0) * 100))}%` }} />
    </div>
  );
}

export default function App() {
  const isFilm = useMemo(() => new URLSearchParams(window.location.search).get('film') === '1', []);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const soundRef = useRef(null);
  const mutedRef = useRef(false);
  const audioStartingRef = useRef(false);
  const lastFilmStageRef = useRef('intro');
  const lastPaletteRef = useRef(-1);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [muted, setMuted] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [engineReady, setEngineReady] = useState(false);

  const syncAudio = useCallback((snd, eng) => {
    if (!snd || !eng || !snd.ready) return;
    const s = eng.getStats();
    snd.setMuted(mutedRef.current);
    snd.startAmbient(s.paletteIndex ?? 0, s.isFilm);
    snd.setPour(s.pouring);
    if (s.isFilm) {
      snd.setPalette(s.paletteIndex ?? 0, true);
      if (s.filmIntro) snd.filmCue('intro');
      else if (s.filmStage === 'inter') {
        snd.setPalette(1);
        snd.filmCue('inter');
      } else if (s.filmStage === 'outro') snd.filmCue('outro');
      else if (s.filmStage === 'hold1' || s.filmStage === 'hold2') {
        if (s.winInfo) snd.win(s.levelIndex, s.paletteIndex);
      }
    }
  }, []);

  const ensureAudio = useCallback(async () => {
    const snd = soundRef.current;
    const eng = engineRef.current;
    if (!snd || !eng || !snd.supported) return false;
    if (audioStartingRef.current) return !!(snd.ctx && snd.ctx.state === 'running');
    audioStartingRef.current = true;
    try {
      const wasReady = snd.ready;
      const ok = await snd.unlock();
      if (ok) {
        if (!wasReady) syncAudio(snd, eng);
        setAudioOn(true);
        return true;
      }
    } catch (e) {
      /* autoplay may be blocked until a gesture */
    } finally {
      audioStartingRef.current = false;
    }
    return false;
  }, [syncAudio]);

  useEffect(() => {
    let engine;
    const sound = new SoundEngine();
    soundRef.current = sound;

    const handleEvent = (e) => {
      const snd = soundRef.current;
      if (!snd) return;
      if (e.type === 'pour') {
        snd.setPour(e.on);
      } else if (e.type === 'progress') {
        snd.ping(e.progress, engineRef.current?.paletteIndex ?? 0);
      } else if (e.type === 'win') {
        snd.setPour(false);
        snd.win(e.levelIndex ?? 0, engineRef.current?.paletteIndex ?? 0);
      } else if (e.type === 'filmStage') {
        if (e.stage === 'hold1' || e.stage === 'hold2') snd.setPour(false);
        if (e.stage === 'outro') snd.filmCue('outro');
      }
    };

    const handleStats = (s) => {
      setStats(s);
      const snd = soundRef.current;
      if (!snd || !snd.ready) return;
      if (s.isFilm) {
        snd.filmFade(s.filmT);
        if (lastFilmStageRef.current !== s.filmStage) {
          lastFilmStageRef.current = s.filmStage;
          if (s.filmStage === 'inter') {
            snd.setPalette(s.paletteIndex ?? 1);
            snd.filmCue('inter');
          } else if (s.filmStage === 'outro') {
            snd.filmCue('outro');
          }
        }
      } else if (lastPaletteRef.current !== s.paletteIndex) {
        lastPaletteRef.current = s.paletteIndex;
        snd.setPalette(s.paletteIndex);
      }
    };

    try {
      engine = new FluidEngine(canvasRef.current, {
        film: isFilm,
        callbacks: { onStats: handleStats, onEvent: handleEvent },
      });
      engineRef.current = engine;
      window.__fluidEngine = engine;
      setEngineReady(true);
    } catch (e) {
      console.error(e);
      setError(e.message || 'Unable to start the simulation.');
    }

    const onGesture = (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el && el.closest('.audio-chip, .btn-mute')) return;
      ensureAudio();
    };
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    if (isFilm) {
      let cancelled = false;
      const tryFilmAudio = async () => {
        for (let i = 0; i < 3 && !cancelled; i++) {
          const ok = await ensureAudio();
          if (ok) break;
          await new Promise((r) => setTimeout(r, 350));
        }
      };
      tryFilmAudio();
      return () => {
        cancelled = true;
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
        if (engine) engine.dispose();
        sound.dispose();
        engineRef.current = null;
        soundRef.current = null;
      };
    }

    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      if (engine) engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [isFilm, ensureAudio]);

  const toggleMute = useCallback(async () => {
    const snd = soundRef.current;
    if (!snd) return;
    const wasReady = snd.ready;
    const ok = await ensureAudio();
    if (!ok) return;
    if (!wasReady) {
      mutedRef.current = false;
      setMuted(false);
      snd.setMuted(false);
      return;
    }
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    snd.setMuted(next);
  }, [ensureAudio]);

  const action = useCallback((name) => {
    const eng = engineRef.current;
    if (!eng || isFilm) return;
    if (name === 'pour') eng.togglePour();
    else if (name === 'reset') eng.resetLevel();
    else if (name === 'next') eng.nextLevel();
  }, [isFilm]);

  useEffect(() => {
    if (isFilm) return undefined;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        action('pour');
      } else if (key === 'n') {
        e.preventDefault();
        action('next');
      } else if (key === 'r') {
        e.preventDefault();
        action('reset');
      } else if (key === 'm') {
        e.preventDefault();
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFilm, action, toggleMute]);

  const onPointerDown = (e) => {
    if (isFilm) return;
    const eng = engineRef.current;
    if (!eng) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {
      /* noop */
    }
    eng.pointerDown(e.clientX, e.clientY);
  };
  const onPointerMove = (e) => {
    if (isFilm) return;
    engineRef.current?.pointerMove(e.clientX, e.clientY);
  };
  const onPointerUp = (e) => {
    if (isFilm) return;
    engineRef.current?.pointerUp();
  };
  const onPointerLeave = () => {
    if (isFilm) return;
    engineRef.current?.pointerLeave();
  };

  const paletteIndex = stats?.paletteIndex ?? 0;
  const progress = stats?.progress ?? 0;
  const win = stats?.winInfo;
  const filmT = stats?.filmT ?? 0;
  const showIntro = isFilm && (!stats || filmT < 4.35);
  const showInter = isFilm && stats?.filmStage === 'inter';
  const showOutro = isFilm && !!stats?.filmOutro;
  const showFilmHud = isFilm && stats && filmT > 4.0 && !showOutro && !showInter;
  const filmWinVisible = isFilm && stats?.phase === 'won' && (stats.winAge >= 0 && stats.winAge < 2.9) && !showOutro;
  const interactiveWin = !isFilm && stats?.phase === 'won';
  const phaseLabel = PHASE_LABEL[stats?.phase] || 'Calibrating';
  const cellsDone = stats ? Math.round((stats.progressTarget || 0) * (stats.pathLen || 0)) : 0;
  const autoNext = stats?.autoNextIn;

  return (
    <div className={`app ${isFilm ? 'mode-film' : 'mode-live'}`} data-palette={paletteIndex} data-phase={stats?.phase || 'loading'}>
      <div className="stage">
        <canvas
          ref={canvasRef}
          className="gl-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerLeave}
        />
        <div className="stage-frame" aria-hidden="true">
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
        </div>

        {error && (
          <div className="error-screen">
            <Brand />
            <div className="error-card">
              <span className="kicker">SIMULATION UNAVAILABLE</span>
              <h1>WebGL2 could not start</h1>
              <p>{error}</p>
              <p className="error-hint">This piece needs a desktop browser with WebGL2 and floating-point render targets enabled. Try a recent version of Chrome, Edge, or Firefox with hardware acceleration turned on.</p>
            </div>
          </div>
        )}

        {!error && !isFilm && (
          <>
            <header className="topbar">
              <Brand />
              <div className="top-actions">
                <span className={`status-chip phase-${stats?.phase || 'idle'}`}>
                  <i />
                  {phaseLabel}
                </span>
                <button type="button" className={`audio-chip ${audioOn && !muted ? 'is-on' : ''}`} onClick={toggleMute} aria-label={muted || !audioOn ? 'Enable sound' : 'Mute sound'}>
                  <Icon name={audioOn && !muted ? 'sound' : 'mute'} size={15} />
                  <span>{!audioOn ? 'Sound off · tap' : muted ? 'Muted' : 'Sound on'}</span>
                </button>
              </div>
            </header>

            <aside className="panel level-panel">
              <div className="panel-kicker">
                <span>Maze {String(stats?.levelNumber ?? 1).padStart(2, '0')}</span>
                <span className="dot" />
                <span>{stats?.paletteName || 'TIDAL'}</span>
              </div>
              <div className="level-headline">
                <span className="big-number">{Math.round(progress * 100)}</span>
                <span className="big-unit">%</span>
              </div>
              <ProgressRail value={progress} />
              <div className="level-meta">
                <span>
                  <b>{cellsDone}</b> / {stats?.pathLen ?? '—'} cells lit
                </span>
                <span className="mono">{fmtClock(stats?.elapsed || 0)}</span>
              </div>
              <p className="level-note">{stats?.paletteSubtitle || 'Cold light through still water'}</p>
              <div className="stat-strip">
                <div>
                  <label>Boost</label>
                  <b className="mono">{(stats?.boost ?? 1).toFixed(2)}×</b>
                </div>
                <div>
                  <label>Solved</label>
                  <b className="mono">{stats?.solveCount ?? 0}</b>
                </div>
                <div>
                  <label>Last</label>
                  <b className="mono">{stats?.lastSolveTime ? fmtShort(stats.lastSolveTime) : '—'}</b>
                </div>
              </div>
            </aside>

            <aside className="panel telemetry-panel">
              <div className="panel-kicker">
                <span>Live solver</span>
                <span className="live-dot" />
              </div>
              <dl className="telemetry">
                <div>
                  <dt>Fluid tracers</dt>
                  <dd className="mono">{fmtInt(stats?.particles)}</dd>
                </div>
                <div>
                  <dt>Shallow-water grid</dt>
                  <dd className="mono">{stats ? `${stats.simW} × ${stats.simH}` : '—'}</dd>
                </div>
                <div>
                  <dt>Render surface</dt>
                  <dd className="mono">{stats ? `${stats.drawW} × ${stats.drawH}` : '—'}</dd>
                </div>
                <div>
                  <dt>Frame rate</dt>
                  <dd className="mono">{stats ? `${Math.round(stats.fps || 0)} fps` : '—'}</dd>
                </div>
                <div>
                  <dt>Basin level</dt>
                  <dd className="mono">{stats ? `${Math.round((stats.basinH || 0) * 100)}%` : '—'}</dd>
                </div>
                <div>
                  <dt>Maze seed</dt>
                  <dd className="mono">{stats?.seed ?? '—'}</dd>
                </div>
              </dl>
              <div className="telemetry-foot">
                <Icon name="drop" size={15} />
                <span>Drag anywhere in the maze to pour a second stream by hand.</span>
              </div>
            </aside>

            <div className="pointer-hint" aria-hidden="true">
              <span>Click + drag to pour</span>
            </div>

            {interactiveWin && (
              <div className="win-card">
                <div className="win-glow" aria-hidden="true" />
                <span className="kicker">Current complete</span>
                <div className="win-title">
                  <span className="win-time mono">{fmtShort(win?.time ?? stats?.lastSolveTime)}</span>
                  <span className="win-label">flow time</span>
                </div>
                <p className="win-sub">
                  Maze {String(stats?.levelNumber ?? 1).padStart(2, '0')} · {stats?.paletteName} · {stats?.pathLen} cells lit
                </p>
                <div className="win-actions">
                  <button type="button" className="btn btn-primary" onClick={() => action('next')}>
                    Next maze
                    <Icon name="next" size={16} />
                  </button>
                  <span className="win-count">
                    {autoNext != null ? `Auto-advance in ${Math.max(0, autoNext).toFixed(1)}s` : 'Ready for the next current'}
                  </span>
                </div>
              </div>
            )}

            <footer className="dock">
              <button type="button" className="btn btn-primary btn-pour" onClick={() => action('pour')}>
                <Icon name={stats?.phase === 'flow' ? 'pause' : 'play'} size={17} />
                <span>{stats?.phase === 'flow' ? 'Pause pour' : stats?.phase === 'paused' ? 'Resume pour' : stats?.phase === 'won' ? 'Next maze' : 'Pour water'}</span>
                <kbd>Space</kbd>
              </button>
              <button type="button" className="btn" onClick={() => action('reset')}>
                <Icon name="reset" size={16} />
                <span>Reset</span>
                <kbd>R</kbd>
              </button>
              <button type="button" className="btn" onClick={() => action('next')}>
                <Icon name="shuffle" size={16} />
                <span>New maze</span>
                <kbd>N</kbd>
              </button>
              <button type="button" className="btn btn-icon btn-mute" onClick={toggleMute} aria-label={audioOn && !muted ? 'Mute sound' : 'Enable sound'}>
                <Icon name={audioOn && !muted ? 'sound' : 'mute'} size={16} />
                <kbd>M</kbd>
              </button>
            </footer>
          </>
        )}

        {!error && isFilm && (
          <>
            <div className={`film-chrome ${showIntro || showOutro ? 'is-quiet' : ''}`}>
              <Brand compact />
              <div className="film-chrome-right">
                <span className="film-tag">A film in sixty seconds</span>
                <button type="button" className={`audio-chip ${audioOn && !muted ? 'is-on' : ''}`} onClick={toggleMute} aria-label={muted || !audioOn ? 'Enable sound' : 'Mute sound'}>
                  <Icon name={audioOn && !muted ? 'sound' : 'mute'} size={15} />
                  <span>{!audioOn ? 'Sound off' : muted ? 'Muted' : 'Sound on'}</span>
                </button>
              </div>
            </div>

            {showFilmHud && (
              <div className="film-hud">
                <div className="film-hud-left">
                  <span className="film-step">Level {String((stats?.levelIndex ?? 0) + 1).padStart(2, '0')} / 02</span>
                  <span className="film-palette">{stats?.paletteName}</span>
                </div>
                <div className="film-hud-center">
                  <ProgressRail value={progress} thin />
                  <div className="film-hud-meta">
                    <span className="mono">{String(Math.round(progress * 100)).padStart(2, '0')}%</span>
                    <span className="dot" />
                    <span className="mono">{cellsDone} / {stats?.pathLen} cells</span>
                    <span className="dot" />
                    <span>{stats?.phase === 'won' ? 'Current complete' : stats?.pouring ? 'Pouring' : 'In motion'}</span>
                  </div>
                </div>
                <div className="film-hud-right">
                  <span className="film-clock mono">{fmtClock(stats?.elapsed || 0)}</span>
                  <span className="film-clock-label">flow time</span>
                </div>
              </div>
            )}

            {showInter && (
              <div className="film-level-card" key={`inter-${stats?.seed}`}>
                <span className="kicker">Maze 02 / 02</span>
                <h2>{stats?.paletteName || 'ABYSSAL'}</h2>
                <p>{stats?.paletteSubtitle || 'Pressure and electric blue'}</p>
                <div className="film-card-meta">
                  <span>Seed {stats?.seed}</span>
                  <span className="dot" />
                  <span>{stats?.pathLen} path cells</span>
                  <span className="dot" />
                  <span>10 × 6 lattice</span>
                </div>
              </div>
            )}

            {showIntro && (
              <div className={`film-intro ${stats && filmT > 2.85 ? 'is-leaving' : ''}`}>
                <div className="intro-inner">
                  <span className="kicker">A liquid maze in sixty seconds</span>
                  <h1 className="film-title">
                    <span>A</span><span>B</span><span>Y</span><span>S</span><span>S</span><span>A</span><span>L</span>
                  </h1>
                  <div className="film-rule" aria-hidden="true" />
                  <p className="film-tagline">Two mazes. One current.</p>
                  <div className="intro-meta">
                    <span>Level 01 · Tidal</span>
                    <span className="dot" />
                    <span>GPU shallow-water simulation</span>
                    <span className="dot" />
                    <span>Procedural sound</span>
                  </div>
                </div>
                <div className="intro-foot">
                  <span className="mono">01 / 02</span>
                  <span>Pour begins shortly · no input required</span>
                </div>
              </div>
            )}

            {filmWinVisible && (
              <div className="film-win" key={`win-${stats?.levelIndex}-${stats?.winInfo?.at ?? 0}`}>
                <span className="kicker">Current complete</span>
                <div className="film-win-line">
                  <span className="film-win-time mono">{fmtShort(win?.time ?? stats?.lastSolveTime)}</span>
                  <span className="film-win-meta">
                    Level {String((stats?.levelIndex ?? 0) + 1).padStart(2, '0')} · {stats?.paletteName}
                  </span>
                </div>
              </div>
            )}

            {showOutro && (
              <div className="film-outro">
                <div className={`outro-inner ${filmT > 58.45 ? 'is-dim' : ''}`}>
                  <span className="kicker">The current never ends</span>
                  <h2 className="outro-title">ABYSSAL</h2>
                  <p className="outro-tagline">Two mazes. One current.</p>
                  <div className="outro-runs">
                    <div className="run-card">
                      <span className="run-label">Level 01 · Tidal</span>
                      <span className="run-time mono">{stats?.filmWinTimes?.[0] != null ? fmtShort(stats.filmWinTimes[0]) : '—'}</span>
                      <span className="run-note">Seed 1171 · 42 path cells</span>
                    </div>
                    <div className="run-sep" aria-hidden="true" />
                    <div className="run-card">
                      <span className="run-label">Level 02 · Abyssal</span>
                      <span className="run-time mono">{stats?.filmWinTimes?.[1] != null ? fmtShort(stats.filmWinTimes[1]) : '—'}</span>
                      <span className="run-note">Seed 4093 · 45 path cells</span>
                    </div>
                  </div>
                  <div className="outro-credits">
                    <div>
                      <label>Fluid</label>
                      <span>{fmtInt(stats?.particles)} tracers over an 800 × 450 shallow-water solver</span>
                    </div>
                    <div>
                      <label>Engine</label>
                      <span>WebGL2 · React · procedural WebAudio soundscape</span>
                    </div>
                  </div>
                  <div className="outro-sound">
                    <Icon name="sound" size={15} />
                    <span>Best experienced with sound on</span>
                  </div>
                </div>
                <div className={`film-blackout ${filmT > 58.45 ? 'is-on' : ''}`} aria-hidden="true" />
              </div>
            )}
          </>
        )}

        {!error && (!stats || !engineReady) && (
          <div className="loading-veil">
            <div className="loading-inner">
              <span className="kicker">{isFilm ? 'Preparing the current' : 'Calibrating current'}</span>
              <div className="loading-bar"><i /></div>
              <span className="loading-note">Building maze geometry · warming GPU solver</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
