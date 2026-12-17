import React, { useRef, useEffect, useState, useCallback } from "react";
import { generateMaze, computeSDF, drawMazeToImageData } from "../sim/maze.js";
import { FluidSim } from "../sim/fluid.js";
import { WaterAudio } from "../audio/waterAudio.js";

const isFilmMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("film");

function defaultConfig(worldW, worldH) {
  return {
    numParticles: isFilmMode ? 1000000 : 600000,
    worldW,
    worldH,
    h: 7.5,
    particleRadius: 2.0,
    restDensity: 0.32,
    relaxationEps: 80.0,
    gravityX: 0,
    gravityY: 1400,
    viscosityStrength: 0.1,
    wallThickness: 2.0,
    corrK: 0.001,
    corrQ: 0.22,
    emitRate: isFilmMode ? 350 : 250,
    emitCount: isFilmMode ? 1000000 : 600000,
    solverIters: 4,
    splatRadius: 6.0,
    surfaceTension: 0.0,
  };
}

export default function App() {
  const canvasRef = useRef(null);
  const simRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const fpsRef = useRef({ frames: 0, lastTime: 0, fps: 0 });
  const solveTimeRef = useRef(0);
  const solvedRef = useRef(false);
  const [fps, setFps] = useState(0);
  const [particleCount, setParticleCount] = useState(0);
  const [error, setError] = useState(null);
  const [solved, setSolved] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let destroyed = false;
    let sim = null;
    let device = null;
    let ctx = null;

    async function init() {
      const canvas = canvasRef.current;
      if (!canvas) return;

      try {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
        if (!adapter) {
          setError("WebGPU not available. Requires Chrome with WebGPU support.");
          return;
        }
        device = await adapter.requestDevice({
          requiredLimits: {
            maxStorageBufferBindingSize: Math.min(adapter.limits.maxStorageBufferBindingSize, 512 * 1024 * 1024),
            maxBufferSize: Math.min(adapter.limits.maxBufferSize, 512 * 1024 * 1024),
          },
        });
        device.addEventListener("uncapturederror", (e) => {
          console.error("WebGPU error:", e.error?.message || e.error);
        });

        ctx = canvas.getContext("webgpu");
        const format = navigator.gpu.getPreferredCanvasFormat();
        ctx.configure({ device, format, alphaMode: "opaque" });

        const W = isFilmMode ? 1920 : 1600;
        const H = isFilmMode ? 1080 : 900;
        canvas.width = W;
        canvas.height = H;
        canvas.style.width = "100%";
        canvas.style.height = "100%";

        const cellSize = isFilmMode ? 40 : 36;
        const cols = Math.floor(W / cellSize);
        const rows = Math.floor(H / cellSize);
        const maze = generateMaze(cols, rows, isFilmMode ? 2024 : 42);
        const sdf = computeSDF(maze, cellSize, 8);
        const mazeImageData = drawMazeToImageData(maze, cellSize, W, H);

        const config = defaultConfig(W, H);
        config.sdf = sdf;

        sim = new FluidSim(device, canvas, config, format);
        sim.uploadMaze(new Uint8Array(mazeImageData.buffer));
        simRef.current = sim;

        audioRef.current = new WaterAudio();

        // Film mode: auto-init audio
        if (isFilmMode) {
          setTimeout(() => audioRef.current?.init(), 200);
        }

        let lastTime = performance.now();
        let solveTimer = 0;

        const loop = (now) => {
          if (destroyed) return;
          const dt = Math.min((now - lastTime) / 1000, 1 / 30);
          lastTime = now;

          if (sim && device && ctx) {
            const substeps = 2;
            const sdt = dt / substeps;
            for (let s = 0; s < substeps; s++) {
              sim.step(sdt);
            }

            const encoder = device.createCommandEncoder();
            sim.render(encoder, ctx.getCurrentTexture().createView());
            device.queue.submit([encoder.finish()]);

            fpsRef.current.frames++;
            if (now - fpsRef.current.lastTime > 500) {
              fpsRef.current.fps = Math.round((fpsRef.current.frames * 1000) / (now - fpsRef.current.lastTime));
              fpsRef.current.frames = 0;
              fpsRef.current.lastTime = now;
              setFps(fpsRef.current.fps);
              setParticleCount(sim.getActiveCount());
              setElapsed(Math.floor(sim.time));
            }

            if (audioRef.current?.initialized) {
              audioRef.current.setIntensity(Math.min(1, sim.getActiveCount() / 300000));
            }

            if (!solvedRef.current) {
              solveTimer += dt;
              if (sim.getActiveCount() > config.numParticles * 0.35 && solveTimer > 20) {
                solvedRef.current = true;
                setSolved(true);
                solveTimeRef.current = solveTimer;
                audioRef.current?.playSuccess();
              }
            }
          }

          rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch (e) {
        console.error(e);
        if (!destroyed) setError("WebGPU initialization failed: " + e.message);
      }
    }

    init();

    return () => {
      destroyed = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleReset = useCallback(() => {
    if (simRef.current) {
      simRef.current.reset();
      setSolved(false);
      solvedRef.current = false;
    }
    audioRef.current?.playSplash();
  }, []);

  const handleAudio = useCallback(async () => {
    if (audioRef.current && !audioRef.current.initialized) {
      await audioRef.current.init();
      audioRef.current.playSplash();
    }
  }, []);

  const handlePour = useCallback(() => {
    audioRef.current?.playSplash();
    if (simRef.current) {
      simRef.current.config.emitRate = 600;
      setTimeout(() => {
        if (simRef.current) simRef.current.config.emitRate = isFilmMode ? 350 : 250;
      }, 2000);
    }
  }, []);

  if (error) {
    return (
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        height: "100vh", background: "#0a0a0f", color: "#ff6b6b",
        fontSize: 18, textAlign: "center", padding: 40,
      }}>
        <div>
          <h2 style={{ marginBottom: 16, color: "#e0e0e8" }}>WebGPU Required</h2>
          <p>{error}</p>
          <p style={{ marginTop: 12, color: "#888", fontSize: 14 }}>
            Use Chrome 113+ with WebGPU enabled.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      width: "100%", height: "100vh", background: "#06060a",
      display: "flex", flexDirection: "column", position: "relative", overflow: "hidden",
    }}>
      <canvas
        ref={canvasRef}
        style={{ flex: 1, width: "100%", height: "100%", cursor: "crosshair" }}
        onClick={handlePour}
      />

      {/* Vignette overlay */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.4) 100%)",
      }} />

      {/* HUD */}
      {!isFilmMode && (
        <div style={{
          position: "absolute", top: 16, left: 16,
          color: "#7788aa", fontSize: 12, fontFamily: "monospace",
          pointerEvents: "none", opacity: 0.7,
          textShadow: "0 1px 4px rgba(0,0,0,0.9)",
        }}>
          <div style={{ color: "#aabbdd", letterSpacing: 3, fontSize: 13 }}>FLUID MAZE SOLVER</div>
          <div>{fps} fps · {(particleCount / 1000).toFixed(0)}K particles · {elapsed}s</div>
          {solved && <div style={{ color: "#6bffb0", marginTop: 4 }}>PATH FOUND</div>}
        </div>
      )}

      {/* Controls */}
      {!isFilmMode && (
        <div style={{
          position: "absolute", bottom: 16, right: 16,
          display: "flex", gap: 8,
        }}>
          <button onClick={handleAudio} style={btnStyle}>Sound</button>
          <button onClick={handlePour} style={btnStyle}>Pour</button>
          <button onClick={handleReset} style={btnStyle}>Reset</button>
        </div>
      )}

      {/* Film title */}
      {isFilmMode && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "flex-start", paddingTop: 32,
          pointerEvents: "none",
        }}>
          <div style={{
            color: "rgba(170,190,230,0.6)", fontSize: 13, fontFamily: "monospace",
            letterSpacing: 8, textShadow: "0 2px 12px rgba(0,0,0,0.9)",
          }}>
            FLUID MAZE SOLVER
          </div>
          <div style={{
            color: "rgba(120,140,180,0.35)", fontSize: 11, fontFamily: "monospace",
            letterSpacing: 4, marginTop: 6, textShadow: "0 1px 8px rgba(0,0,0,0.9)",
          }}>
            {particleCount > 0 ? `${(particleCount / 1000).toFixed(0)}K PARTICLES` : ""}
          </div>
        </div>
      )}
    </div>
  );
}

const btnStyle = {
  background: "rgba(25,30,50,0.85)",
  color: "#8899bb",
  border: "1px solid rgba(60,80,120,0.3)",
  borderRadius: 6,
  padding: "8px 16px",
  fontSize: 12,
  fontFamily: "monospace",
  cursor: "pointer",
  backdropFilter: "blur(8px)",
  letterSpacing: 1,
};
