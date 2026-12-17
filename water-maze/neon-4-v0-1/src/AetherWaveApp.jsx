import React, { useEffect, useRef, useState, useCallback } from "react";
import { AetherEngine, AETHER_CAPACITIES } from "./aether/AetherEngine.js";
import { AETHER_PRESETS, WAVE_W, WAVE_H } from "./aether/presets.js";
import { HarmonicAudio } from "./aether/audio.js";

const PRESET_LIST = Object.entries(AETHER_PRESETS);

const TOOL_LIST = [
  { key: "tractor", label: "Focus / Tap", cls: "active" },
  { key: "shockwave", label: "Shockwave", cls: "active-magenta" },
  { key: "mirror", label: "Gold Mirror", cls: "active-amber" },
  { key: "lens", label: "Glass Lens", cls: "active-emerald" },
  { key: "erase", label: "Erase Optics", cls: "active-rose", full: true },
];

const PALETTES = [
  { id: 0, label: "Solar Gold" },
  { id: 1, label: "Abyss" },
  { id: 2, label: "Prism" },
];

export default function AetherWaveApp({ onSwitchApp }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const audioRef = useRef(null);

  const [error, setError] = useState(null);
  const [presetKey, setPresetKey] = useState("chladni");
  const [capacityKey, setCapacityKey] = useState("1m");
  const [freqNorm, setFreqNorm] = useState(AETHER_PRESETS.chladni.defaultFreq);
  const [autoMorph, setAutoMorph] = useState(false);
  const [vortexSpin, setVortexSpin] = useState(false);
  const [invertTrap, setInvertTrap] = useState(false);
  const [waveVis, setWaveVis] = useState(0.36);
  const [palette, setPalette] = useState(0);
  const [tool, setTool] = useState("tractor");
  const [brushRadius, setBrushRadius] = useState(11);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  const [hud, setHud] = useState({
    particles: AETHER_CAPACITIES["1m"].count,
    fps: 60,
    hz: 297,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const audio = new HarmonicAudio();
    audioRef.current = audio;

    let engine;
    try {
      engine = new AetherEngine(canvas, {
        presetKey: "chladni",
        capacityKey: "1m",
      });
      engineRef.current = engine;
    } catch (err) {
      setError(err?.message || "WebGL2 initialization failed.");
      return;
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(WAVE_W, Math.round(rect.width * dpr));
      const h = Math.max(WAVE_H, Math.round(rect.height * dpr));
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
    let lastHud = 0;

    const tick = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      if (dt > 0.001 && dt < 0.25) {
        fpsEma = fpsEma * 0.9 + (1 / dt) * 0.1;
      }

      engine.step(dt);

      if (audio.enabled) {
        audio.update(engine.getDisplayHz(), engine.amplitude);
      }

      if (now - lastHud > 85) {
        lastHud = now;
        setHud({
          particles: engine.particleCount,
          fps: Math.round(fpsEma),
          hz: engine.getDisplayHz(),
        });
        if (engine.autoMorph) {
          setFreqNorm(engine.freqNorm);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Sync interactive settings -> engine
  useEffect(() => {
    const e = engineRef.current;
    if (e && !e.autoMorph) e.freqNorm = freqNorm;
  }, [freqNorm]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.autoMorph = autoMorph;
  }, [autoMorph]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.vortexSpin = vortexSpin;
  }, [vortexSpin]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const base = AETHER_PRESETS[e.presetKey]?.gorkovSign ?? 1.0;
    e.gorkovSign = invertTrap ? -base : base;
  }, [invertTrap]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.waveVis = waveVis;
  }, [waveVis]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.palette = palette;
  }, [palette]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.pointer.tool = tool;
  }, [tool]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.pointer.brushRadius = brushRadius;
  }, [brushRadius]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.paused = paused;
  }, [paused]);

  const handlePreset = useCallback((key) => {
    const cfg = AETHER_PRESETS[key];
    if (!cfg) return;
    setPresetKey(key);
    setFreqNorm(cfg.defaultFreq);
    setInvertTrap(false);
    setAutoMorph(false);
    if (key === "tractor") setTool("tractor");
    engineRef.current?.loadPreset(key);
  }, []);

  const handleCapacity = useCallback((key) => {
    setCapacityKey(key);
    engineRef.current?.setCapacity(key);
  }, []);

  const handleShockwave = useCallback(() => {
    const e = engineRef.current;
    if (!e) return;
    e.triggerShockwave(WAVE_W * 0.5, WAVE_H * 0.5, 3.6);
    audioRef.current?.pulse();
  }, []);

  const handleScatter = useCallback(() => {
    engineRef.current?.scatterParticles(Math.random() * 100);
  }, []);

  const handleToggleSound = useCallback(() => {
    const a = audioRef.current;
    const e = engineRef.current;
    if (!a) return;
    if (soundOn) {
      a.disable();
      setSoundOn(false);
    } else {
      a.enable(e ? e.getDisplayHz() : 280);
      setSoundOn(true);
    }
  }, [soundOn]);

  const onPointerDown = useCallback((ev) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    engineRef.current?.updatePointer(ev.clientX, ev.clientY, true, true);
    if (tool === "shockwave" || (tool === "tractor" && presetKey !== "tractor")) {
      audioRef.current?.pulse();
    }
  }, [tool, presetKey]);

  const onPointerMove = useCallback((ev) => {
    const isDown = (ev.buttons & 1) === 1;
    engineRef.current?.updatePointer(ev.clientX, ev.clientY, isDown, false);
  }, []);

  const onPointerUp = useCallback(() => {
    engineRef.current?.endPointer();
  }, []);

  const onPointerLeave = useCallback(() => {
    engineRef.current?.leavePointer();
  }, []);

  const activePreset = AETHER_PRESETS[presetKey];

  return (
    <div className="app-shell">
      <div className="stage-column">
        <header className="hud-bar aether-hud">
          <div className="brand-group">
            <div className="brand-dot gold" />
            <div>
              <div className="brand-title">AetherWave</div>
              <div className="brand-sub">{activePreset.tagline}</div>
            </div>
          </div>

          <div className="telemetry-strip">
            <div className="stat-chip">
              <span className="stat-label">Particles</span>
              <span className="stat-value gold">
                {(hud.particles / 1_000_000).toFixed(2)}M
              </span>
            </div>

            <div className="stat-chip">
              <span className="stat-label">Harmonic</span>
              <span className="stat-value aqua">{hud.hz} Hz</span>
            </div>

            <div className="stat-chip">
              <span className="stat-label">FPS</span>
              <span className="stat-value">{hud.fps}</span>
            </div>

            <button
              type="button"
              className={`btn mini-pill ${soundOn ? "active-emerald" : ""}`}
              onClick={handleToggleSound}
            >
              {soundOn ? "Audio ON" : "Audio OFF"}
            </button>

            <button
              type="button"
              className="btn mini-pill switch-app-btn"
              onClick={onSwitchApp}
            >
              HydroMaze →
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
            <div className="canvas-wrapper aether-aspect">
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
                {tool === "tractor" && presetKey === "tractor" &&
                  "Move cursor to steer 32-emitter Phased-Array Acoustic Tractor Beam"}
                {tool === "tractor" && presetKey !== "tractor" &&
                  "Click anywhere to fire a resonant acoustic ripple — or try Phased Tractor Beam!"}
                {tool === "shockwave" && "Click & drag to detonate acoustic shockwaves"}
                {tool === "mirror" && "Paint rigid obsidian-gold acoustic mirrors (reflects sound live!)"}
                {tool === "lens" && "Paint refractive metamaterial glass lenses (bends sound via Snell's law!)"}
                {tool === "erase" && "Erase acoustic mirrors and glass lenses"}
              </div>
            </div>
          )}
        </main>
      </div>

      <aside className="control-dock">
        {/* Acoustic Chambers */}
        <section className="panel-section">
          <div className="section-header">
            <span>Acoustic Chamber</span>
            <span className="section-badge gold">FDTD WAVE</span>
          </div>
          <div className="style-grid">
            {PRESET_LIST.map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                className={`btn ${presetKey === key ? "active-amber" : ""}`}
                onClick={() => handlePreset(key)}
              >
                {cfg.name}
              </button>
            ))}
          </div>
        </section>

        {/* Frequency & Resonance */}
        <section className="panel-section">
          <div className="section-header">
            <span>Harmonic Drive</span>
            <span className="section-badge">{hud.hz} HZ</span>
          </div>
          <div className="slider-group">
            <div className="slider-label">
              <span>Resonant Frequency</span>
              <strong>{hud.hz} Hz</strong>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.005"
              value={freqNorm}
              onChange={(e) => {
                setAutoMorph(false);
                setFreqNorm(parseFloat(e.target.value));
              }}
            />
          </div>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${autoMorph ? "primary-gold" : ""}`}
              onClick={() => setAutoMorph((v) => !v)}
            >
              {autoMorph ? "Morphing..." : "Auto Morph"}
            </button>
            <button
              type="button"
              className={`btn ${vortexSpin ? "active" : ""}`}
              onClick={() => setVortexSpin((v) => !v)}
            >
              {vortexSpin ? "Vortex ON" : "Vortex Spin"}
            </button>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className={`btn ${invertTrap ? "active-magenta" : ""}`}
              onClick={() => setInvertTrap((v) => !v)}
            >
              {invertTrap ? "Antinode Trap" : "Nodal Crystal"}
            </button>
            <button
              type="button"
              className={`btn ${paused ? "active-amber" : ""}`}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? "Resume" : "Pause"}
            </button>
          </div>
        </section>

        {/* Particle Pool & Impulse */}
        <section className="panel-section">
          <div className="section-header">
            <span>Levitating Dust Pool</span>
            <span className="section-badge">GOR&apos;KOV GPU</span>
          </div>
          <div className="btn-row three">
            {Object.entries(AETHER_CAPACITIES).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                className={`btn ${capacityKey === key ? "active-amber" : ""}`}
                onClick={() => handleCapacity(key)}
              >
                {cfg.label}
              </button>
            ))}
          </div>
          <div className="btn-row">
            <button type="button" className="btn primary-gold" onClick={handleShockwave}>
              Shockwave Pulse
            </button>
            <button type="button" className="btn" onClick={handleScatter}>
              Scatter Dust
            </button>
          </div>
        </section>

        {/* Optical Sculpting Tools */}
        <section className="panel-section">
          <div className="section-header">
            <span>Acoustic Optics Tool</span>
            <span className="section-badge">{tool.toUpperCase()}</span>
          </div>
          <div className="style-grid">
            {TOOL_LIST.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`btn ${t.full ? "full" : ""} ${tool === t.key ? t.cls : ""}`}
                onClick={() => setTool(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="slider-group">
            <div className="slider-label">
              <span>Optics Brush</span>
              <strong>{brushRadius}px</strong>
            </div>
            <input
              type="range"
              min="5"
              max="28"
              step="1"
              value={brushRadius}
              onChange={(e) => setBrushRadius(parseInt(e.target.value, 10))}
            />
          </div>
        </section>

        {/* Optics & Palette */}
        <section className="panel-section">
          <div className="section-header">
            <span>HDR Optics & Palette</span>
            <span className="section-badge">ACES BLOOM</span>
          </div>
          <div className="btn-row three">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn ${palette === p.id ? "active" : ""}`}
                onClick={() => setPalette(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="slider-group">
            <div className="slider-label">
              <span>Live Wavefield Overlay</span>
              <strong>{Math.round(waveVis * 100)}%</strong>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={waveVis}
              onChange={(e) => setWaveVis(parseFloat(e.target.value))}
            />
          </div>
        </section>
      </aside>
    </div>
  );
}
