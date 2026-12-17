import React, { useEffect, useRef, useState, useCallback } from "react";
import { FluidEngine, CAPACITY_PRESETS } from "./sim/FluidEngine.js";
import { GRID_W, GRID_H } from "./sim/maze.js";

const MAZE_STYLE_OPTIONS = [
  { key: "classic", label: "Classic" },
  { key: "ubend", label: "U-Bend Siphon" },
  { key: "braided", label: "Braided Paths" },
  { key: "cascade", label: "Cascade" },
  { key: "open", label: "Open Sandbox Tank", full: true },
];

const MAZE_SIZE_OPTIONS = [
  { key: "small", label: "Small" },
  { key: "medium", label: "Medium" },
  { key: "large", label: "Large" },
];

const TOOL_OPTIONS = [
  { key: "pour", label: "Pour Hose", activeClass: "active" },
  { key: "wall", label: "Build Wall", activeClass: "active-amber" },
  { key: "erase", label: "Erase Wall", activeClass: "active-rose" },
  { key: "stir", label: "Stir Water", activeClass: "active-emerald" },
];

function formatParticles(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000).toLocaleString()}K`;
  return n.toLocaleString();
}

export default function HydroMazeApp({ onSwitchApp }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);

  const [error, setError] = useState(null);
  const [faucetOn, setFaucetOn] = useState(true);
  const [paused, setPaused] = useState(false);
  const [flowRate, setFlowRate] = useState(1.4);
  const [gravityMode, setGravityMode] = useState("gravity");
  const [capacityKey, setCapacityKey] = useState("1m");
  const [mazeStyle, setMazeStyle] = useState("classic");
  const [mazeSize, setMazeSize] = useState("medium");
  const [tool, setTool] = useState("pour");
  const [brushRadius, setBrushRadius] = useState(6);
  const [showPath, setShowPath] = useState(true);
  const [visualMode, setVisualMode] = useState(0);

  const [hud, setHud] = useState({
    activeParticles: 0,
    maxParticles: CAPACITY_PRESETS["1m"].maxParticles,
    fps: 60,
    solved: false,
    solveElapsed: 0,
    simElapsed: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine;
    try {
      engine = new FluidEngine(canvas, {
        capacityKey: "1m",
        mazeSize: "medium",
        mazeStyle: "classic",
        gravityMode: "gravity",
        faucetOn: true,
        flowRate: 1.4,
        showPath: true,
        visualMode: 0,
      });
      engineRef.current = engine;
    } catch (err) {
      setError(err?.message || "Failed to initialize WebGL2 fluid simulation.");
      return;
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(GRID_W, Math.round(rect.width * dpr));
      const h = Math.max(GRID_H, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let fpsEma = 60;
    let lastHudUpdate = 0;

    const tick = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (dt > 0.001 && dt < 0.25) {
        fpsEma = fpsEma * 0.9 + (1 / dt) * 0.1;
      }

      engine.step(dt);

      if (now - lastHudUpdate > 90) {
        lastHudUpdate = now;
        const st = engine.getStats();
        setHud({
          activeParticles: st.activeParticles,
          maxParticles: st.maxParticles,
          fps: Math.round(fpsEma),
          solved: st.solved,
          solveElapsed: st.solveElapsed,
          simElapsed: st.simElapsed,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => { if (engineRef.current) engineRef.current.faucetOn = faucetOn; }, [faucetOn]);
  useEffect(() => { if (engineRef.current) engineRef.current.paused = paused; }, [paused]);
  useEffect(() => { if (engineRef.current) engineRef.current.flowRate = flowRate; }, [flowRate]);
  useEffect(() => { if (engineRef.current) engineRef.current.gravityMode = gravityMode; }, [gravityMode]);
  useEffect(() => { if (engineRef.current) engineRef.current.pointer.tool = tool; }, [tool]);
  useEffect(() => { if (engineRef.current) engineRef.current.pointer.brushRadius = brushRadius; }, [brushRadius]);
  useEffect(() => { if (engineRef.current) engineRef.current.showPath = showPath; }, [showPath]);
  useEffect(() => { if (engineRef.current) engineRef.current.visualMode = visualMode; }, [visualMode]);

  const handleCapacityChange = useCallback((key) => {
    setCapacityKey(key);
    engineRef.current?.setCapacity(key);
  }, []);

  const handleMazeGenerate = useCallback((nextSize, nextStyle) => {
    const e = engineRef.current;
    const resolvedSize = nextSize ?? e?.mazeSize ?? "medium";
    const resolvedStyle = nextStyle ?? e?.mazeStyle ?? "classic";
    setMazeSize(resolvedSize);
    setMazeStyle(resolvedStyle);
    e?.generateNewMaze(resolvedSize, resolvedStyle, Date.now());
    setFaucetOn(true);
    setPaused(false);
  }, []);

  const handleClearWater = useCallback(() => {
    engineRef.current?.clearWater();
  }, []);

  const onPointerDown = useCallback((ev) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    engineRef.current?.updatePointer(ev.clientX, ev.clientY, true);
  }, []);

  const onPointerMove = useCallback((ev) => {
    const isDown = (ev.buttons & 1) === 1;
    engineRef.current?.updatePointer(ev.clientX, ev.clientY, isDown);
  }, []);

  const onPointerUp = useCallback(() => {
    engineRef.current?.endPointer();
  }, []);

  const onPointerLeave = useCallback(() => {
    engineRef.current?.leavePointer();
  }, []);

  const fillPct = Math.min(100, (hud.activeParticles / Math.max(1, hud.maxParticles)) * 100);

  return (
    <div className="app-shell">
      <div className="stage-column">
        <header className="hud-bar">
          <div className="brand-group">
            <div className="brand-dot" />
            <div>
              <div className="brand-title">HydroMaze</div>
              <div className="brand-sub">GPU FLIP Million-Particle Fluid Solver</div>
            </div>
          </div>

          <div className="telemetry-strip">
            <div className="particle-meter">
              <div className="particle-meter-row">
                <span className="stat-label">Particles</span>
                <span className="stat-value aqua">
                  {formatParticles(hud.activeParticles)} / {CAPACITY_PRESETS[capacityKey].label}
                </span>
              </div>
              <div className="meter-track">
                <div className="meter-fill" style={{ width: `${fillPct}%` }} />
              </div>
            </div>

            <div className="stat-chip">
              <span className="stat-label">FPS</span>
              <span className="stat-value">{hud.fps}</span>
            </div>

            <div className={`status-badge ${hud.solved ? "solved" : ""}`}>
              <span className="status-pulse" />
              {hud.solved
                ? `SOLVED · ${hud.solveElapsed.toFixed(1)}s`
                : `FLOWING · ${hud.simElapsed.toFixed(1)}s`}
            </div>

            <button
              type="button"
              className="btn mini-pill switch-app-btn gold-pill"
              onClick={onSwitchApp}
            >
              AetherWave →
            </button>
          </div>
        </header>

        <main className="canvas-stage">
          {error ? (
            <div className="error-overlay">
              <h3>WebGL2 Unavailable</h3>
              <p>{error}</p>
            </div>
          ) : (
            <div className="canvas-wrapper">
              <canvas
                ref={canvasRef}
                className="fluid-canvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={onPointerLeave}
              />
              <div className="canvas-hint">
                {tool === "pour" && "Click & drag anywhere to pour extra water"}
                {tool === "wall" && "Click & drag to sculpt live maze walls"}
                {tool === "erase" && "Click & drag to carve shortcuts through walls"}
                {tool === "stir" && "Click & drag to push and swirl water currents"}
              </div>
            </div>
          )}
        </main>
      </div>

      <aside className="control-dock">
        <section className="panel-section">
          <div className="section-header">
            <span>Water Faucet</span>
            <span className="section-badge">{faucetOn ? "OPEN" : "CLOSED"}</span>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${faucetOn ? "primary" : ""}`}
              onClick={() => setFaucetOn((v) => !v)}
            >
              {faucetOn ? "Stop Faucet" : "Open Faucet"}
            </button>
            <button
              type="button"
              className={`btn ${paused ? "active-amber" : ""}`}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? "Resume Sim" : "Pause Sim"}
            </button>
          </div>
          <div className="slider-group">
            <div className="slider-label">
              <span>Flow Rate</span>
              <strong>{flowRate.toFixed(2)}×</strong>
            </div>
            <input
              type="range"
              min="0.4"
              max="3.0"
              step="0.05"
              value={flowRate}
              onChange={(e) => setFlowRate(parseFloat(e.target.value))}
            />
          </div>
          <button type="button" className="btn danger" onClick={handleClearWater}>
            Drain All Water
          </button>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <span>Hydraulic Physics</span>
            <span className="section-badge">
              {gravityMode === "gravity" ? "9.8 m/s²" : "0G PUMP"}
            </span>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${gravityMode === "gravity" ? "active" : ""}`}
              onClick={() => setGravityMode("gravity")}
            >
              Vertical Gravity
            </button>
            <button
              type="button"
              className={`btn ${gravityMode === "zerog" ? "active" : ""}`}
              onClick={() => setGravityMode("zerog")}
            >
              Zero-G Flood
            </button>
          </div>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <span>Particle Pool</span>
            <span className="section-badge">GPU RGBA32F</span>
          </div>
          <div className="btn-row three">
            {Object.entries(CAPACITY_PRESETS).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                className={`btn ${capacityKey === key ? "active" : ""}`}
                onClick={() => handleCapacityChange(key)}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <span>Canvas Tool</span>
            <span className="section-badge">{tool.toUpperCase()}</span>
          </div>
          <div className="btn-row four">
            {TOOL_OPTIONS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`btn ${tool === t.key ? t.activeClass : ""}`}
                onClick={() => setTool(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="slider-group">
            <div className="slider-label">
              <span>Brush Size</span>
              <strong>{brushRadius}px</strong>
            </div>
            <input
              type="range"
              min="3"
              max="16"
              step="1"
              value={brushRadius}
              onChange={(e) => setBrushRadius(parseInt(e.target.value, 10))}
            />
          </div>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <span>Maze Architecture</span>
            <span className="section-badge">{mazeSize.toUpperCase()}</span>
          </div>
          <div className="btn-row three">
            {MAZE_SIZE_OPTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                className={`btn ${mazeSize === s.key ? "active" : ""}`}
                onClick={() => handleMazeGenerate(s.key, undefined)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="style-grid">
            {MAZE_STYLE_OPTIONS.map((st) => (
              <button
                key={st.key}
                type="button"
                className={`btn ${st.full ? "full" : ""} ${mazeStyle === st.key ? "active" : ""}`}
                onClick={() => handleMazeGenerate(undefined, st.key)}
              >
                {st.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn primary"
            onClick={() => handleMazeGenerate(undefined, undefined)}
          >
            Generate New Maze
          </button>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <span>Optics & Path Tracer</span>
          </div>
          <div className="toggle-row">
            <span>Solved-Path Current Glow</span>
            <button
              type="button"
              className={`switch ${showPath ? "on" : ""}`}
              onClick={() => setShowPath((v) => !v)}
              aria-label="Toggle solved path highlight"
            >
              <span className="switch-knob" />
            </button>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${visualMode === 0 ? "active" : ""}`}
              onClick={() => setVisualMode(0)}
            >
              Luminous Water
            </button>
            <button
              type="button"
              className={`btn ${visualMode === 1 ? "active-amber" : ""}`}
              onClick={() => setVisualMode(1)}
            >
              Pressure Lens
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}
