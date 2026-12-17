import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Fluid, DEFAULTS } from './gl/fluid.js';
import { Audio } from './audio.js';
import { Director } from './film.js';

const qs = new URLSearchParams(window.location.search);
const FILM = qs.get('film') === '1';

function num(k, d) {
  const v = parseFloat(qs.get(k));
  return Number.isFinite(v) ? v : d;
}

const MODES = [
  { id: 'pour', label: 'Pour', hint: 'drag to move the source' },
  { id: 'wall', label: 'Wall', hint: 'drag to build walls' },
  { id: 'erase', label: 'Erase', hint: 'drag to carve walls away' },
];

export default function App() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const fluidRef = useRef(null);
  const audioRef = useRef(null);
  const dirRef = useRef(null);
  const hudRef = useRef({});
  const fadeRef = useRef(null);
  const stateRef = useRef({
    mode: 'pour',
    painting: false,
    lastPaint: null,
    lastRebuild: 0,
    solvedFlash: 0,
  });

  const [mode, setMode] = useState('pour');
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pool, setPool] = useState(Math.round(num('p', DEFAULTS.pool)));
  const [substeps, setSubsteps] = useState(Math.round(num('sub', DEFAULTS.substeps)));
  const [solved, setSolved] = useState(false);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => { stateRef.current.mode = mode; }, [mode]);
  useEffect(() => { if (fluidRef.current) fluidRef.current.paused = paused; }, [paused]);
  useEffect(() => {
    if (fluidRef.current) {
      fluidRef.current.cfg.substeps = substeps;
      fluidRef.current.substeps = substeps;
    }
  }, [substeps]);
  useEffect(() => { if (audioRef.current) audioRef.current.setMuted(muted); }, [muted]);

  const doNewMaze = useCallback((seed) => {
    const f = fluidRef.current;
    if (!f) return;
    f.setMaze(seed ?? (1000 + Math.floor(Math.random() * 99999)));
    setSolved(false);
    if (audioRef.current) audioRef.current.whoosh(1.1);
  }, []);

  const doReset = useCallback(() => {
    const f = fluidRef.current;
    if (!f) return;
    f.resetWater();
    f.release = 0;
    f.solved = false;
    f.solveHold = 0;
    f.pathAmount = 0;
    setSolved(false);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let fluid;
    try {
      fluid = new Fluid(canvas, {
        pool: Math.round(num('p', DEFAULTS.pool)),
        substeps: Math.round(num('sub', DEFAULTS.substeps)),
        fillTime: num('fill', DEFAULTS.fillTime),
        K: num('k', DEFAULTS.K),
        aMax: num('amax', DEFAULTS.aMax),
        visc: num('visc', DEFAULTS.visc),
        gravity: num('grav', DEFAULTS.gravity),
        H: num('h', DEFAULTS.H),
        spacing: num('sp', DEFAULTS.spacing),
        particleR: num('pr', DEFAULTS.particleR),
        collectY: qs.has('cy') ? num('cy', 0) : null,
      });
      fluid.maxSteps = Math.round(num('maxsteps', 4));
      fluid._debug = qs.get('debug') === '1';
      fluid.soloPass = qs.get('solo') || 'all';
      if (fluid._debug) {
        window.__dbg = () => ({ px: fluid.lastPx, err: fluid.lastErr, fps: fluid.fps });
        window.__stats = () => fluid.debugStats();
        window.__solo = (v) => { fluid.soloPass = v; };
      }
      if (qs.get('seed')) fluid.setMaze(parseInt(qs.get('seed'), 10) || 1);
    } catch (e) {
      console.error(e);
      setError(String(e && e.message ? e.message : e));
      return;
    }
    fluidRef.current = fluid;
    const audio = new Audio();
    audioRef.current = audio;
    audio.start();
    audio.resume();

    fluid.onSolve = () => {
      setSolved(true);
      stateRef.current.solvedFlash = 1;
      if (!FILM) audio.solve();
    };

    let director = null;
    if (FILM) {
      director = new Director(fluid, audio);
      dirRef.current = director;
    }

    const unlock = () => { audio.resume(); audio.start(); };
    window.addEventListener('pointerdown', unlock, { once: false });
    window.addEventListener('keydown', unlock, { once: false });

    const ro = new ResizeObserver(() => {
      const r = wrapRef.current.getBoundingClientRect();
      fluid.resize(r.width, r.height);
    });
    ro.observe(wrapRef.current);
    const r0 = wrapRef.current.getBoundingClientRect();
    fluid.resize(r0.width, r0.height);

    let raf = 0;
    let last = performance.now();
    let frames = 0;
    let fpsT = last;
    let fps = 60;
    let hudT = 0;
    let acc = 0;

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
      last = now;
      frames++;
      if (now - fpsT >= 500) {
        fps = (frames * 1000) / (now - fpsT);
        frames = 0;
        fpsT = now;
        fluid.fps = fps;
      }

      if (director) director.update(dt);
      fluid.update(dt);
      fluid.flushWall();
      fluid.render();

      if (fadeRef.current && director) {
        fadeRef.current.style.opacity = String(director.fade);
      }
      if (fadeRef.current && !director) {
        fadeRef.current.style.opacity = '0';
      }

      hudT += dt;
      acc += dt;
      if (hudT > 0.12) {
        hudT = 0;
        const h = hudRef.current;
        if (h.fps) h.fps.textContent = fps.toFixed(0);
        if (h.parts) h.parts.textContent = fmtCount(fluid.active);
        if (h.rho) h.rho.textContent = fluid.cfg.rho0.toFixed(1);
        if (h.flow) {
          const v = Math.min(1, fluid.flowSmooth / (fluid.cfg.rho0 * 0.3));
          h.flow.style.width = (v * 100).toFixed(1) + '%';
        }
        if (h.state) {
          h.state.textContent = fluid.paused
            ? 'PAUSED'
            : fluid.solved
              ? 'PATH FOUND'
              : fluid.release < 1
                ? 'POURING ' + Math.round(fluid.release * 100) + '%'
                : 'FLOWING';
        }
        if (h.maze) h.maze.textContent = '#' + (director ? director.mazeNo : fluid.mazeIndex);
        if (h.rel) h.rel.style.width = (fluid.release * 100).toFixed(1) + '%';
      }
    };
    raf = requestAnimationFrame(loop);
    setReady(true);

    const onKey = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key === 'n' || e.key === 'N') doNewMaze();
      else if (e.key === 'r' || e.key === 'R') doReset();
      else if (e.key === '1') setMode('pour');
      else if (e.key === '2') setMode('wall');
      else if (e.key === '3') setMode('erase');
      else if (e.key === 'm' || e.key === 'M') setMuted((m) => !m);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      fluid.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- pointer ---------------- */

  const toWorld = useCallback((e) => {
    const f = fluidRef.current;
    const canvas = canvasRef.current;
    if (!f || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width;
    const sy = 1 - (e.clientY - rect.top) / rect.height;
    const wx = (sx - 0.5) * f.view[0] + f.cam.x;
    const wy = (sy - 0.5) * f.view[1] + f.cam.y;
    return [wx, wy];
  }, []);

  const onPointerDown = useCallback((e) => {
    const f = fluidRef.current;
    if (!f || FILM) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toWorld(e);
    if (!p) return;
    const st = stateRef.current;
    st.painting = true;
    if (st.mode === 'pour') {
      const [x, y] = f.nearestOpen(p[0], p[1]);
      f.emitter.x = x;
      f.emitter.y = y;
    } else {
      const v = st.mode === 'wall' ? 1 : 0;
      f.paint(p[0], p[1], st.mode === 'wall' ? 16 : 20, v);
      st.lastPaint = p;
      st.lastRebuild = performance.now();
    }
    audioRef.current?.click();
  }, [toWorld]);

  const onPointerMove = useCallback((e) => {
    const f = fluidRef.current;
    const st = stateRef.current;
    if (!f || !st.painting || FILM) return;
    const p = toWorld(e);
    if (!p) return;
    if (st.mode === 'pour') {
      const [x, y] = f.nearestOpen(p[0], p[1]);
      f.emitter.x = x;
      f.emitter.y = y;
    } else {
      const v = st.mode === 'wall' ? 1 : 0;
      const a = st.lastPaint || p;
      const dx = p[0] - a[0], dy = p[1] - a[1];
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / 8));
      for (let i = 1; i <= steps; i++) {
        f.paint(a[0] + (dx * i) / steps, a[1] + (dy * i) / steps, st.mode === 'wall' ? 16 : 20, v);
      }
      st.lastPaint = p;
      const now = performance.now();
      if (now - st.lastRebuild > 110) {
        st.lastRebuild = now;
        f.flushWall();
      }
    }
  }, [toWorld]);

  const onPointerUp = useCallback((e) => {
    const st = stateRef.current;
    st.painting = false;
    st.lastPaint = null;
    fluidRef.current?.flushWall();
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) { void err; }
  }, []);

  /* ---------------- render ---------------- */

  if (error) {
    return (
      <div className="err">
        <h1>WebGL2 unavailable</h1>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="app" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="gl"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="fade" ref={fadeRef} />

      {!FILM && (
        <>
          <header className="hud top">
            <div className="brand">
              <div className="title">FLUIDIC</div>
              <div className="sub">GPU particle fluid dynamics · maze solver</div>
            </div>
            <div className="stats">
              <div className="stat"><span ref={(h) => (hudRef.current.fps = h)}>60</span><label>fps</label></div>
              <div className="stat"><span ref={(h) => (hudRef.current.parts = h)}>0</span><label>particles</label></div>
              <div className="stat"><span ref={(h) => (hudRef.current.maze = h)}>#1</span><label>maze</label></div>
              <div className="stat"><span ref={(h) => (hudRef.current.state = h)}>—</span><label>state</label></div>
            </div>
          </header>

          <div className="meters">
            <div className="meter">
              <label>drain flow</label>
              <div className="bar"><i ref={(h) => (hudRef.current.flow = h)} /></div>
            </div>
            <div className="meter">
              <label>source charge</label>
              <div className="bar"><i ref={(h) => (hudRef.current.rel = h)} /></div>
            </div>
          </div>

          <footer className="hud bottom">
            <div className="modes">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  className={mode === m.id ? 'on' : ''}
                  onClick={() => { setMode(m.id); audioRef.current?.click(); }}
                  title={m.hint}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="sliders">
              <div className="slider">
                <label>particles</label>
                <input
                  type="range" min={60000} max={3000000} step={20000}
                  value={pool}
                  onChange={(e) => setPool(+e.target.value)}
                  onMouseUp={() => fluidRef.current?.setPool(pool)}
                />
                <b>{fmtCount(pool)}</b>
              </div>
              <div className="slider">
                <label>substeps</label>
                <input
                  type="range" min={1} max={5} step={1}
                  value={substeps}
                  onChange={(e) => setSubsteps(+e.target.value)}
                />
                <b>{substeps}</b>
              </div>
            </div>
            <div className="actions">
              <button onClick={() => { doNewMaze(); audioRef.current?.click(); }}>New maze</button>
              <button onClick={() => { doReset(); audioRef.current?.click(); }}>Reset water</button>
              <button className={paused ? 'on' : ''} onClick={() => { setPaused((p) => !p); audioRef.current?.click(); }}>
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button className={muted ? 'on' : ''} onClick={() => setMuted((m) => !m)}>
                {muted ? 'Sound off' : 'Sound on'}
              </button>
            </div>
          </footer>

          <div className="hint">
            drag on the maze to move the source{mode !== 'pour' ? ' · paint walls' : ''} · space pauses · N new maze
          </div>

          {solved && (
            <div className="solved">
              <div className="solved-in">
                <b>PATH FOUND</b>
                <span>water reached the drain</span>
              </div>
            </div>
          )}
        </>
      )}

      {FILM && (
        <div className="filmhud">
          <div className="fh-row">
            <span className="fh-title">FLUIDIC</span>
            <span ref={(h) => (hudRef.current.maze = h)}>#1</span>
            <span ref={(h) => (hudRef.current.state = h)}>—</span>
          </div>
          <div className="fh-row dim">
            <span ref={(h) => (hudRef.current.parts = h)}>0</span>
            <span>particles</span>
            <span ref={(h) => (hudRef.current.fps = h)}>60</span>
            <span>fps</span>
          </div>
        </div>
      )}

      {!ready && !error && <div className="loading">compiling shaders…</div>}
    </div>
  );
}

function fmtCount(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(0) + 'k';
  return String(n);
}