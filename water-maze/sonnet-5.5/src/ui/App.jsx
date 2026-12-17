import { useCallback, useEffect, useRef, useState } from 'react';
import { createEngine } from '../engine/engine.js';
import { MAZE_SIZES } from '../engine/maze.js';

function readOptions() {
  const q = new URLSearchParams(window.location.search);
  const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined);
  return {
    film: q.get('film') === '1',
    manual: q.has('manual'),
    size: q.get('size') || undefined,
    scale: num('scale'),
    ppc: num('ppc'),
    seed: num('seed'),
    muted: q.has('mute'),
  };
}

const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(n));

export default function App() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [opts] = useState(readOptions);
  const [state, setState] = useState(null);
  const [failure, setFailure] = useState('');
  const [panel, setPanel] = useState(true);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    let dead = false;
    let engine;
    createEngine(canvasRef.current, opts).then(
      (e) => {
        if (dead) return e.destroy();
        engine = e;
        engineRef.current = e;
        window.__engine = e;
        e.subscribe(setState);
        // Film mode has nobody to click, so try to start sound right away.
        e.sound.start();
        setSoundOn(e.sound.ctx?.state === 'running');
      },
      (err) => {
        console.error(err);
        setFailure(err.message);
      },
    );
    return () => {
      dead = true;
      engine?.destroy();
    };
  }, [opts]);

  const act = useCallback((fn) => {
    const e = engineRef.current;
    if (!e) return;
    fn(e);
    e._emit();
  }, []);

  useEffect(() => {
    const unlock = () => {
      const e = engineRef.current;
      if (!e) return;
      e.sound.start();
      setTimeout(() => setSoundOn(e.sound.ctx?.state === 'running'), 100);
    };
    const key = (ev) => {
      unlock();
      if (opts.film) return;
      const k = ev.key.toLowerCase();
      if (k === ' ') act((e) => (e.settings.paused = !e.settings.paused));
      else if (k === 'p') act((e) => (e.settings.pouring = !e.settings.pouring));
      else if (k === 'n') act((e) => e.newMaze());
      else if (k === 'r') act((e) => e.restart());
      else if (k === 'g') act((e) => (e.settings.glow = !e.settings.glow));
      else if (k === 'f') act((e) => e.dissolveWalls());
      else if (k === 'm') act((e) => e.sound.setMuted((e.settings.muted = !e.settings.muted)));
      else if (k === 'h') setPanel((v) => !v);
      else if (k === '0') act((e) => (e.userCam = null));
      else return;
      ev.preventDefault();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', key);
    };
  }, [act, opts.film]);

  // Left drag pours, right drag (or shift) stirs, wheel zooms.
  useEffect(() => {
    const c = canvasRef.current;
    if (opts.film) return undefined;
    let mode = null;
    const move = (ev) => engineRef.current?.pointerTo(ev.clientX, ev.clientY, mode);
    const down = (ev) => {
      mode = ev.button === 2 || ev.shiftKey ? 'stir' : 'pour';
      c.setPointerCapture(ev.pointerId);
      move(ev);
    };
    const up = () => {
      mode = null;
      const e = engineRef.current;
      if (e) e.pointer.mode = null;
    };
    const leave = () => {
      const e = engineRef.current;
      if (e) e.pointer.inside = false;
    };
    const wheel = (ev) => {
      ev.preventDefault();
      engineRef.current?.zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0012));
    };
    const menu = (ev) => ev.preventDefault();
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', leave);
    c.addEventListener('wheel', wheel, { passive: false });
    c.addEventListener('contextmenu', menu);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
      c.removeEventListener('pointerleave', leave);
      c.removeEventListener('wheel', wheel);
      c.removeEventListener('contextmenu', menu);
    };
  }, [opts.film]);

  const error = failure || state?.error;
  return (
    <div className={opts.film ? 'app film' : 'app'}>
      <canvas ref={canvasRef} />
      {error && (
        <div className="error">
          <h2>Deluge can't start</h2>
          <p>{error}</p>
        </div>
      )}
      {!state && !error && <div className="loading">Filling the reservoir…</div>}
      {state && !error && (
        <div className="hud">
          <span className="brand">DELUGE</span>
          <span className="count">
            <b>{fmt(state.particles)}</b> water particles
          </span>
          {state.solvedAt > 0 ? (
            <span className="solved">route found · {state.solvedAt.toFixed(1)} s</span>
          ) : (
            <span className="seeking">{state.particles > 0 ? 'water is searching' : 'ready'}</span>
          )}
          {!opts.film && (
            <span className="perf">
              {Math.round(state.fps)} fps{state.gpuMs > 0 ? ` · ${state.gpuMs.toFixed(1)} ms GPU` : ''}
            </span>
          )}
        </div>
      )}
      {state && !error && !opts.film && (
        <>
          <button className="toggle" onClick={() => setPanel((v) => !v)} title="Show or hide controls (H)">
            {panel ? '×' : '☰'}
          </button>
          {panel && (
            <div className="panel">
              <div className="row">
                <button className={state.pouring ? 'on' : ''} onClick={() => act((e) => (e.settings.pouring = !e.settings.pouring))}>
                  {state.pouring ? 'Stop the tap' : 'Open the tap'} <kbd>P</kbd>
                </button>
              </div>
              <div className="row two">
                <button onClick={() => act((e) => e.newMaze())}>
                  New maze <kbd>N</kbd>
                </button>
                <button onClick={() => act((e) => e.restart())}>
                  Empty <kbd>R</kbd>
                </button>
              </div>
              <div className="row two">
                <button onClick={() => act((e) => e.dissolveWalls())}>
                  Break walls <kbd>F</kbd>
                </button>
                <button onClick={() => act((e) => (e.settings.paused = !e.settings.paused))}>
                  {state.paused ? 'Resume' : 'Pause'} <kbd>␣</kbd>
                </button>
              </div>
              <label>
                Maze
                <select value={state.size} onChange={(ev) => act((e) => e.setSize(ev.target.value))}>
                  {Object.entries(MAZE_SIZES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Water detail
                <select value={state.ppc} onChange={(ev) => act((e) => e.setPpc(Number(ev.target.value)))}>
                  {[...new Set([2.5, 4, 5.5, 7, 9, state.ppc])]
                    .sort((a, b) => a - b)
                    .map((v) => (
                      <option key={v} value={v}>
                        {v} particles per cell
                      </option>
                    ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={state.glow} onChange={() => act((e) => (e.settings.glow = !e.settings.glow))} />
                Light up the found route <kbd>G</kbd>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!state.muted}
                  onChange={() => act((e) => e.sound.setMuted((e.settings.muted = !e.settings.muted)))}
                />
                Sound <kbd>M</kbd>
                {!soundOn && !state.muted && <em>click anywhere</em>}
              </label>
              <p className="help">
                Drag to pour water. Right-drag or shift-drag to stir. Wheel to zoom, <kbd>0</kbd> to reset the view.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
