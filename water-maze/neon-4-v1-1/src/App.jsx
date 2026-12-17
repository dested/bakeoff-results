import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  NX, NY, FIXED_DT, VIEW_MODES, PARTICLE_TIERS, MAZE_PRESETS, TOOLS,
} from './sim/constants.js';
import { generateMaze, editMazeBrush } from './sim/maze.js';
import { WebGPUFluidEngine } from './sim/webgpuEngine.js';
import { WebGL2FluidEngine } from './sim/webgl2Engine.js';
import { HydroAudioEngine } from './audio/hydroAudio.js';
import { FilmDirector } from './sim/filmDirector.js';

function formatCount(n) {
  return Math.round(n).toLocaleString('en-US');
}

function formatCompact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isFilmMode = params.get('film') === '1';
  const urlParticles = parseInt(params.get('particles') || '0', 10) || 0;
  const forceBackend = params.get('backend') || '';

  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const audioRef = useRef(null);
  const mazeRef = useRef(null);
  const filmRef = useRef(null);
  const lastSdfUpdateRef = useRef(0);
  const lastSolvedRef = useRef(false);
  const pointerRef = useRef({ down: false, button: 0, gx: 0, gy: 0, prevGx: 0, prevGy: 0, inside: false });

  // UI state
  const [presetId, setPresetId] = useState(params.get('preset') || 'labyrinth');
  const [viewMode, setViewMode] = useState(0);
  const [tool, setTool] = useState('pour');
  const [faucetOn, setFaucetOn] = useState(true);
  const [faucetRate, setFaucetRate] = useState(isFilmMode ? 1.90 : 1.30);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pressurizedMode, setPressurizedMode] = useState(false);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [showBfs, setShowBfs] = useState(false);
  const [dockVisible, setDockVisible] = useState(!isFilmMode);
  const [particleTierId, setParticleTierId] = useState('2.5m');
  const [backendLabel, setBackendLabel] = useState('INIT');
  const [initError, setInitError] = useState(null);
  const [bfsPolyline, setBfsPolyline] = useState('');

  const [hudStats, setHudStats] = useState({
    liveParticles: 0,
    maxParticles: 2621440,
    exitedPerSec: 0,
    progressPct: 0,
    solved: false,
    solveTimeSec: null,
    fps: 60,
  });

  // Refs mirroring interactive UI flags for the rAF loop
  const stateRef = useRef({
    tool: 'pour',
    paused: false,
    faucetOn: true,
    faucetRate: isFilmMode ? 1.90 : 1.30,
    pressurizedMode: false,
    tiltDeg: 0,
    viewMode: 0,
  });
  stateRef.current = { tool, paused, faucetOn, faucetRate, pressurizedMode, tiltDeg, viewMode };

  const syncBfsOverlay = useCallback((maze) => {
    if (!maze?.solutionPoints?.length) {
      setBfsPolyline('');
      return;
    }
    const pts = [
      `${maze.inlet.cx.toFixed(1)},${(maze.y0 * 0.5).toFixed(1)}`,
      ...maze.solutionPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`),
      `${maze.exit.cx.toFixed(1)},${(NY - 2).toFixed(1)}`,
    ].join(' ');
    setBfsPolyline(pts);
  }, []);

  const loadMazePreset = useCallback((nextPresetId, customSeed = null) => {
    const m = generateMaze(nextPresetId, customSeed);
    mazeRef.current = m;
    setPresetId(nextPresetId);
    lastSolvedRef.current = false;
    syncBfsOverlay(m);
    if (engineRef.current) {
      engineRef.current.uploadMaze(m, true);
    }
  }, [syncBfsOverlay]);

  const handleDyePulse = useCallback((dur = 2.8) => {
    engineRef.current?.triggerDyePulse(dur);
    audioRef.current?.playDyePulseCue();
  }, []);

  const handleReset = useCallback(() => {
    lastSolvedRef.current = false;
    engineRef.current?.resetFluid();
  }, []);

  const handleNewSeed = useCallback(() => {
    const newSeed = ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) % 999999;
    loadMazePreset(presetId, newSeed);
  }, [presetId, loadMazePreset]);

  const handleTierChange = useCallback((tierId) => {
    const tier = PARTICLE_TIERS.find((t) => t.id === tierId);
    if (!tier || !engineRef.current) return;
    setParticleTierId(tierId);
    lastSolvedRef.current = false;
    engineRef.current.setParticleTier(tier);
  }, []);

  // Main GPU Engine + Audio + rAF Lifecycle
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const initMaze = generateMaze(params.get('preset') || 'labyrinth');
    mazeRef.current = initMaze;
    syncBfsOverlay(initMaze);

    const audio = new HydroAudioEngine();
    audioRef.current = audio;

    // Auto-start Web Audio immediately (succeeds automatically in film recorder, or unlocks on first interaction)
    audio.start().catch(() => {});
    const unlockAudio = () => { audio.start().catch(() => {}); };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    const updateCanvasSize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(2, Math.round(rect.width * dpr));
      const h = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        engineRef.current?.resize(w, h);
      }
    };
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    (async () => {
      try {
        let engine = null;
        if (forceBackend !== 'webgl2') {
          engine = await WebGPUFluidEngine.create(canvas, initMaze, {
            maxParticles: urlParticles || undefined,
          });
        }
        if (!engine) {
          engine = await WebGL2FluidEngine.create(canvas, initMaze, {});
        }
        if (cancelled) {
          engine?.destroy();
          return;
        }
        if (!engine) {
          setInitError('Neither WebGPU nor WebGL2 with float textures is available in this browser.');
          return;
        }

        engineRef.current = engine;
        setBackendLabel(
          engine.backend === 'webgpu'
            ? (engine.isFallbackAdapter ? 'WebGPU·SW' : 'WebGPU')
            : 'WebGL2',
        );

        const matchedTier = PARTICLE_TIERS.find((t) => t.count === engine.maxParticles);
        if (matchedTier) setParticleTierId(matchedTier.id);

        // Expose lightweight debug handle on window for automated verification (strictly read/control hooks)
        window.__AQUA__ = {
          getStats: () => ({ ...engine.stats, backend: engine.backend, viewMode: engine.viewMode, preset: mazeRef.current?.presetId }),
          setViewMode: (m) => { setViewMode(m); engine.viewMode = m; },
          setPreset: (id) => loadMazePreset(id),
          triggerDye: (d) => handleDyePulse(d),
        };

        // Setup Autonomous Film Director when ?film=1
        if (isFilmMode) {
          const director = new FilmDirector({
            setPreset: (id) => loadMazePreset(id),
            setViewMode: (m) => { setViewMode(m); },
            setFaucetRate: (r) => { setFaucetRate(r); },
            triggerDyePulse: (d) => handleDyePulse(d),
            carveAt: (gx, gy, rad) => {
              if (!mazeRef.current) return;
              const now = performance.now();
              if (now - lastSdfUpdateRef.current > 45) {
                lastSdfUpdateRef.current = now;
                if (editMazeBrush(mazeRef.current, gx, gy, rad, false)) {
                  engine.uploadWallData(mazeRef.current);
                  audio.playBreachCue();
                }
              }
            },
            setHoverBrush: (gx, gy, rad, toolCode) => {
              engine.setBrush({ x: gx, y: gy, radius: rad, hoverTool: toolCode, active: false, mode: 0 });
            },
          });
          director.start();
          filmRef.current = director;
        }

        let lastTs = performance.now();
        let accum = 0;
        let fpsFrames = 0;
        let fpsLast = performance.now();
        let smoothedFps = 60;
        let hudLast = 0;

        const loop = (now) => {
          if (cancelled) return;
          rafId = requestAnimationFrame(loop);

          const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
          lastTs = now;

          // Sync React controls -> engine
          const st = stateRef.current;
          engine.faucetOn = st.faucetOn;
          engine.faucetRate = st.faucetRate;
          engine.pressurizedMode = st.pressurizedMode;
          engine.gravityAngle = Math.PI * 0.5 + (st.tiltDeg * Math.PI) / 180;
          engine.viewMode = st.viewMode;

          // Interactive pointer tool sync (ignored during film mode unless director sets brush)
          if (!isFilmMode) {
            const ptr = pointerRef.current;
            const toolIdx = st.tool === 'pour' ? 1 : st.tool === 'dye' ? 2 : st.tool === 'carve' ? 3 : 4;
            const activeMode = !ptr.down ? 0 : (ptr.button === 2 ? 3 : toolIdx);
            const brushRad = (activeMode === 3 || activeMode === 4 || toolIdx === 3 || toolIdx === 4) ? 10 : 14;
            engine.setBrush({
              active: ptr.down && (activeMode === 1 || activeMode === 2),
              x: ptr.gx,
              y: ptr.gy,
              vx: (ptr.gx - ptr.prevGx) * 45,
              vy: (ptr.gy - ptr.prevGy) * 45,
              radius: brushRad,
              mode: activeMode,
              hoverTool: ptr.inside ? (ptr.down && ptr.button === 2 ? 3 : toolIdx) : 0,
            });
            ptr.prevGx = ptr.gx;
            ptr.prevGy = ptr.gy;

            // Live wall carve/build editing
            if (ptr.down && (activeMode === 3 || activeMode === 4) && mazeRef.current) {
              if (now - lastSdfUpdateRef.current > 36) {
                lastSdfUpdateRef.current = now;
                const isWall = activeMode === 4;
                if (editMazeBrush(mazeRef.current, ptr.gx, ptr.gy, brushRad * 0.85, isWall)) {
                  engine.uploadWallData(mazeRef.current);
                  if (!isWall) audio.playBreachCue();
                }
              }
            }
          }

          // Fixed 60Hz simulation cadence (consistent on 60Hz, 120Hz, 144Hz monitors; 1 step minimum when running slowly)
          accum += rawDt;
          let steps = 0;
          const maxSteps = engine.isFallbackAdapter ? 1 : 2;
          while (accum >= FIXED_DT * 0.85 && steps < maxSteps) {
            engine.step(st.paused);
            accum = Math.max(0, accum - FIXED_DT);
            steps++;
          }
          if (steps === 0) {
            // Still render smoothly on 144Hz interpolated frames
            engine.step(true);
          }

          // Breakthrough acoustic celebration cue (once per solve!)
          if (engine.stats.solved && !lastSolvedRef.current) {
            lastSolvedRef.current = true;
            audio.playBreakthroughChime();
          }

          // Update procedural hydro-acoustics
          audio.update(engine.stats, st.faucetOn, st.paused);

          // Update Autonomous Film Director if active
          if (filmRef.current && !st.paused && mazeRef.current) {
            filmRef.current.update(rawDt, engine.stats, mazeRef.current);
          }

          // Measure FPS & throttle React HUD updates to 12 Hz (zero React overhead on GPU loop!)
          fpsFrames++;
          if (now - fpsLast >= 500) {
            const instFps = (fpsFrames * 1000) / (now - fpsLast);
            smoothedFps = smoothedFps * 0.5 + instFps * 0.5;
            fpsFrames = 0;
            fpsLast = now;
          }
          if (now - hudLast >= 85) {
            hudLast = now;
            setHudStats({
              liveParticles: engine.stats.liveParticles,
              maxParticles: engine.stats.maxParticles,
              exitedPerSec: engine.stats.exitedPerSec,
              progressPct: engine.stats.progressPct,
              solved: engine.stats.solved,
              solveTimeSec: engine.stats.solveTimeSec,
              fps: Math.round(smoothedFps),
            });
          }
        };

        rafId = requestAnimationFrame(loop);
      } catch (err) {
        console.error(err);
        if (!cancelled) setInitError(String(err?.message || err));
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateCanvasSize);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      engineRef.current?.destroy();
      engineRef.current = null;
      audio.destroy();
    };
  }, [isFilmMode, urlParticles, forceBackend, loadMazePreset, handleDyePulse, syncBfsOverlay]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === '1') setTool('pour');
      else if (k === '2') setTool('dye');
      else if (k === '3') setTool('carve');
      else if (k === '4') setTool('wall');
      else if (k === ' ') { e.preventDefault(); setFaucetOn((v) => !v); }
      else if (k === 't') handleDyePulse(2.8);
      else if (k === 'v') setViewMode((m) => (m + 1) % VIEW_MODES.length);
      else if (k === 'p') setPaused((v) => !v);
      else if (k === 'r') handleReset();
      else if (k === 'n') handleNewSeed();
      else if (k === 'b') setShowBfs((v) => !v);
      else if (k === 'h') setDockVisible((v) => !v);
      else if (k === 'm') {
        setMuted((prev) => {
          const next = !prev;
          audioRef.current?.setMuted(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDyePulse, handleReset, handleNewSeed]);

  // Pointer mapping from viewport canvas coords -> exact 512x288 grid coords
  const mapPointer = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { gx: 0, gy: 0 };
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { gx: u * NX, gy: v * NY };
  };

  const onPointerDown = (e) => {
    if (isFilmMode) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { gx, gy } = mapPointer(e);
    pointerRef.current = { down: true, button: e.button, gx, gy, prevGx: gx, prevGy: gy, inside: true };
  };

  const onPointerMove = (e) => {
    if (isFilmMode) return;
    const { gx, gy } = mapPointer(e);
    pointerRef.current.gx = gx;
    pointerRef.current.gy = gy;
    pointerRef.current.inside = true;
  };

  const onPointerUp = () => {
    pointerRef.current.down = false;
  };

  const onPointerLeave = () => {
    pointerRef.current.down = false;
    pointerRef.current.inside = false;
  };

  const fillRatioPct = Math.min(100, (hudStats.liveParticles / Math.max(1, hudStats.maxParticles)) * 100);
  const currentPreset = MAZE_PRESETS.find((p) => p.id === presetId) || MAZE_PRESETS[0];

  return (
    <div className="app-shell">
      <div
        className="canvas-stage"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerLeave}
      >
        <canvas ref={canvasRef} className="fluid-canvas" />

        {showBfs && bfsPolyline && (
          <svg className="bfs-overlay" viewBox={`0 0 ${NX} ${NY}`} preserveAspectRatio="none">
            <polyline
              points={bfsPolyline}
              fill="none"
              stroke="rgba(255, 224, 96, 0.85)"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      {/* Top-Left Live Hydraulic Telemetry Pill */}
      <div className="hud-telemetry">
        <div className="brand-mark">
          <svg className="brand-drop" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2.2C12 2.2 5.2 10.2 5.2 14.8C5.2 18.6 8.2 21.8 12 21.8C15.8 21.8 18.8 18.6 18.8 14.8C18.8 10.2 12 2.2 12 2.2Z"
              fill="url(#dropGrad)"
              stroke="#8ceeff"
              strokeWidth="1.2"
            />
            <path d="M9.3 15.2C9.3 16.9 10.5 18.2 12.1 18.4" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
            <defs>
              <linearGradient id="dropGrad" x1="5" y1="3" x2="19" y2="21" gradientUnits="userSpaceOnUse">
                <stop stopColor="#48f0ff" />
                <stop offset="1" stopColor="#0e5eb8" />
              </linearGradient>
            </defs>
          </svg>
          <div>
            <div className="brand-title">AQUA LABYRINTH</div>
            <div className="brand-sub">{currentPreset.name}</div>
          </div>
        </div>

        <div className="stat-group">
          <div className="stat-item">
            <span className="stat-label">Water Particles</span>
            <span className="stat-val">
              {formatCount(hudStats.liveParticles)}
              <span className="stat-dim">/ {formatCompact(hudStats.maxParticles)}</span>
            </span>
            <div className="particle-bar">
              <div className="particle-bar-fill" style={{ width: `${fillRatioPct}%` }} />
            </div>
          </div>

          <div className="stat-item">
            <span className="stat-label">Rate</span>
            <span className="stat-val">
              {hudStats.fps}
              <span className="stat-dim">FPS</span>
            </span>
          </div>

          <div className={`status-badge ${hudStats.solved ? 'solved' : ''}`}>
            <span className="status-dot" />
            {hudStats.solved
              ? `SOLVED · ${(hudStats.solveTimeSec ?? 0).toFixed(1)}s`
              : `FLOWING · ${Math.round(hudStats.progressPct)}%`}
          </div>

          <span className="backend-chip">{backendLabel}</span>
        </div>
      </div>

      {/* Top-Right Compact Controls (Hidden in Film Mode for Pure Frame) */}
      {!isFilmMode && (
        <div className="hud-top-right">
          <button
            className={`icon-btn ${!muted ? 'active' : ''}`}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              audioRef.current?.start().catch(() => {});
              audioRef.current?.setMuted(next);
            }}
            title="Toggle Hydro-Acoustic Sound (M)"
          >
            {muted ? 'Sound Off' : 'Audio On'}
          </button>
          <button
            className={`icon-btn ${showBfs ? 'active' : ''}`}
            onClick={() => setShowBfs((v) => !v)}
            title="Verify fluid solution against graph BFS (B)"
          >
            Verify BFS
          </button>
          <button
            className="icon-btn"
            onClick={() => setDockVisible((v) => !v)}
            title="Toggle Control Dock (H)"
          >
            {dockVisible ? 'Hide Controls' : 'Controls'}
          </button>
        </div>
      )}

      {/* Bottom Floating Control Dock */}
      {dockVisible && !isFilmMode && (
        <div className="control-dock">
          <div className="dock-row">
            {/* Interactive Mouse Tools */}
            <div className="seg-group" title="Left-click drag on canvas; right-click always carves walls">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  className={`seg-btn ${t.id} ${tool === t.id ? 'active' : ''}`}
                  onClick={() => setTool(t.id)}
                >
                  {t.label} <span className="kbd">{t.shortcut}</span>
                </button>
              ))}
            </div>

            <div className="dock-sep" />

            <button
              className={`dock-btn ${faucetOn ? 'primary' : ''}`}
              onClick={() => setFaucetOn((v) => !v)}
              title="Toggle Top Inlet Spout (Space)"
            >
              {faucetOn ? 'Spout Open' : 'Spout Closed'}
            </button>

            <button
              className="dock-btn pulse"
              onClick={() => handleDyePulse(2.8)}
              title="Inject Bioluminescent Fluorescein Tracer Wave into Inlet (T)"
            >
              Tracer Pulse <span className="kbd">T</span>
            </button>

            <button className="dock-btn" onClick={handleNewSeed} title="Generate New Random Seed (N)">
              New Maze <span className="kbd">N</span>
            </button>

            <button className="dock-btn" onClick={handleReset} title="Drain Tank & Restart (R)">
              Drain <span className="kbd">R</span>
            </button>

            <button className="dock-btn" onClick={() => setPaused((v) => !v)} title="Pause / Resume (P)">
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>

          <div className="dock-row">
            {/* Maze Preset Selector */}
            <select
              className="dock-select"
              value={presetId}
              onChange={(e) => loadMazePreset(e.target.value)}
              title="Maze Architecture"
            >
              {MAZE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.subtitle})
                </option>
              ))}
            </select>

            {/* Optical Render Mode */}
            <div className="seg-group" title="Switch Optical Shader Mode (V)">
              {VIEW_MODES.map((m) => (
                <button
                  key={m.key}
                  className={`seg-btn ${viewMode === m.id ? 'active' : ''}`}
                  onClick={() => setViewMode(m.id)}
                  title={m.desc}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Particle Pool Tier (WebGPU) */}
            {backendLabel.startsWith('WebGPU') && (
              <div className="seg-group" title="Maximum Simulated Water Particles">
                {PARTICLE_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    className={`seg-btn ${particleTierId === tier.id ? 'active' : ''}`}
                    onClick={() => handleTierChange(tier.id)}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            )}

            <div className="dock-sep" />

            {/* Gravity vs Pressurized Hydraulic Mode */}
            <div className="seg-group" title="Gravity U-Bend Hydraulics vs Zero-G Pressurized Flow">
              <button
                className={`seg-btn ${!pressurizedMode ? 'active' : ''}`}
                onClick={() => setPressurizedMode(false)}
              >
                Gravity
              </button>
              <button
                className={`seg-btn ${pressurizedMode ? 'active' : ''}`}
                onClick={() => setPressurizedMode(true)}
              >
                0G Pressurized
              </button>
            </div>

            {!pressurizedMode && (
              <label className="slider-wrap" title="Tilt Gravity Direction">
                Tilt {tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}
                <input
                  type="range"
                  min="-45"
                  max="45"
                  step="1"
                  value={tiltDeg}
                  onChange={(e) => setTiltDeg(Number(e.target.value))}
                />
              </label>
            )}

            <label className="slider-wrap" title="Top Spout Pour Pressure">
              Flow
              <input
                type="range"
                min="0.4"
                max="2.0"
                step="0.05"
                value={faucetRate}
                onChange={(e) => setFaucetRate(Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      )}

      {initError && (
        <div className="error-banner">
          <h2>Graphics Initialization Error</h2>
          <p>{initError}</p>
        </div>
      )}
    </div>
  );
}
