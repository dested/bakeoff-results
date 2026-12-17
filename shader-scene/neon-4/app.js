// Midnight Crossing — Minimal WebGL2 single-shader host.
// Compiles scene.glsl onto one full-screen triangle and feeds u_resolution,
// u_time, and u_mouse. Zero overlays, zero textures, zero external assets.

import { createAudioEngine } from "./audio.js";

const VERT_SRC = `#version 300 es
precision highp float;
// Full-screen triangle with zero vertex buffers needed.
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

const params = new URLSearchParams(window.location.search);
const isFilm = params.get("film") === "1";
const fixedTime = params.has("t") ? parseFloat(params.get("t")) : null;
const forcedScale = params.has("scale") ? parseFloat(params.get("scale")) : null;

if (isFilm) {
  document.documentElement.style.cursor = "none";
}

const canvas = document.getElementById("gl");
const gl = canvas.getContext("webgl2", {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: fixedTime !== null,
});

if (!gl) {
  console.error("WebGL2 is not available.");
  throw new Error("WebGL2 unavailable");
}

function compileShader(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || "Unknown shader error";
    console.error("Shader compile error:\n" + log);
    window.__SHADER_ERROR = log;
    throw new Error(log);
  }
  return sh;
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Poetic virtual pointer choreography for ?film=1 autopilot mode.
// Returns normalized [nx, ny, active, boost] in [0..1].
function filmPointer(t) {
  // Base subtle breathing near center-right
  let nx = 0.54 + 0.02 * Math.sin(t * 0.35);
  let ny = 0.44 + 0.015 * Math.cos(t * 0.28);
  let active = 0.28;
  let boost = 0.0;

  if (t < 7.0) {
    // Opening dusk & crossing alarm waking up on the right
    const k = smoothstep(2.0, 6.5, t);
    nx = 0.50 + 0.14 * k;
    ny = 0.42 + 0.08 * k;
    active = 0.25 + 0.25 * k;
  } else if (t < 14.0) {
    // Turn gaze left toward the headlights emerging from the snowy pine curve
    const k = smoothstep(7.0, 12.0, t);
    nx = 0.64 - 0.36 * k;
    ny = 0.50 - 0.04 * k;
    active = 0.50 - 0.15 * k;
  } else if (t < 24.5) {
    // Follow the glowing night train sweeping left-to-right across the crossing
    const k = smoothstep(13.5, 22.5, t);
    nx = 0.28 + 0.40 * k;
    ny = 0.46 + 0.05 * Math.sin(k * Math.PI);
    active = 0.35;
  } else if (t < 30.5) {
    // Watch taillights fade, gate lift, and shooting star in upper twilight sky
    const k = smoothstep(24.5, 29.0, t);
    nx = 0.68 - 0.22 * k;
    ny = 0.46 + 0.22 * k;
    active = 0.30;
  } else if (t < 40.5) {
    // Calm interlude: sweeping handheld lantern across snowdrifts, steel rails & frosted crossbuck
    const u = (t - 30.5) / 10.0; // 0..1
    const rise = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u));
    nx = 0.48 + 0.28 * Math.sin(u * Math.PI * 2.0 + 0.35);
    ny = 0.34 + 0.18 * Math.sin(u * Math.PI * 1.5 + 0.4);
    active = 0.30 + 0.70 * rise;
    boost = 0.65 * smoothstep(0.16, 0.38, u) * (1.0 - smoothstep(0.70, 0.90, u));
  } else {
    // Second act (Cycle 1, R->L): express bursts from the right pines and recedes deep left
    const u = Math.min(1.0, (t - 40.5) / 19.5);
    const lookRight = smoothstep(0.0, 0.20, u);
    const followLeft = smoothstep(0.32, 0.88, u);
    nx = 0.52 + 0.22 * lookRight - 0.50 * followLeft;
    ny = 0.43 + 0.05 * Math.sin(u * Math.PI);
    active = 0.35 - 0.12 * followLeft;
  }
  return [nx, ny, active, boost];
}

async function main() {
  const fragRes = await fetch("/scene.glsl", { cache: "no-store" });
  if (!fragRes.ok) throw new Error(`Failed to fetch scene.glsl: ${fragRes.status}`);
  const fragSrc = await fragRes.text();

  const vert = compileShader(gl.VERTEX_SHADER, VERT_SRC);
  const frag = compileShader(gl.FRAGMENT_SHADER, fragSrc);

  const prog = gl.createProgram();
  gl.attachShader(prog, vert);
  gl.attachShader(prog, frag);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || "Program link error";
    console.error("Program link error:\n" + log);
    window.__SHADER_ERROR = log;
    throw new Error(log);
  }
  gl.useProgram(prog);

  const uRes = gl.getUniformLocation(prog, "u_resolution");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uMouse = gl.getUniformLocation(prog, "u_mouse");

  // Empty VAO required by WebGL2 core profile
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  let width = 1;
  let height = 1;
  function resize() {
    const dpr = forcedScale !== null ? forcedScale : Math.min(window.devicePixelRatio || 1, 1.0);
    width = Math.max(1, Math.floor(window.innerWidth * dpr));
    height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  }
  window.addEventListener("resize", resize);
  resize();

  // Pointer state (normalized 0..1, GL y-up)
  let userMoved = false;
  let targetX = params.has("mx") ? parseFloat(params.get("mx")) : 0.56;
  let targetY = params.has("my") ? parseFloat(params.get("my")) : 0.44;
  let targetActive = params.has("mz") ? parseFloat(params.get("mz")) : 0.35;
  let targetBoost = params.has("mw") ? parseFloat(params.get("mw")) : 0.0;

  let curX = targetX;
  let curY = targetY;
  let curActive = targetActive;
  let curBoost = targetBoost;

  const audio = createAudioEngine();

  function unlockAudio() {
    audio.start();
  }

  if (isFilm && fixedTime === null) {
    // Film capture runs unattended: start audio immediately on load.
    audio.start();
  }

  window.addEventListener("pointermove", (e) => {
    userMoved = true;
    targetX = Math.max(0, Math.min(1, e.clientX / Math.max(1, window.innerWidth)));
    targetY = Math.max(0, Math.min(1, 1.0 - e.clientY / Math.max(1, window.innerHeight)));
    targetActive = 1.0;
    if (isFilm) document.documentElement.style.cursor = "";
    unlockAudio();
  });

  window.addEventListener("pointerdown", (e) => {
    userMoved = true;
    targetX = Math.max(0, Math.min(1, e.clientX / Math.max(1, window.innerWidth)));
    targetY = Math.max(0, Math.min(1, 1.0 - e.clientY / Math.max(1, window.innerHeight)));
    targetActive = 1.0;
    targetBoost = 1.0;
    unlockAudio();
  });

  window.addEventListener("pointerup", () => {
    targetBoost = 0.0;
  });

  window.addEventListener("pointerleave", () => {
    targetBoost = 0.0;
  });

  window.addEventListener("keydown", unlockAudio);

  // Static frame mode (?t=...) for deterministic visual inspection
  if (fixedTime !== null && Number.isFinite(fixedTime)) {
    let mx = targetX;
    let my = targetY;
    let mz = targetActive;
    let mw = targetBoost;
    if (isFilm && !params.has("mx")) {
      [mx, my, mz, mw] = filmPointer(fixedTime);
    }
    gl.uniform2f(uRes, width, height);
    gl.uniform1f(uTime, fixedTime);
    gl.uniform4f(uMouse, mx * width, my * height, mz, mw);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
    window.__RENDER_DONE = true;
    return;
  }

  let startMs = null;
  let lastMs = null;

  function frame(nowMs) {
    if (startMs === null) {
      startMs = nowMs;
      lastMs = nowMs;
    }
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;
    const t = (nowMs - startMs) * 0.001;

    if (isFilm && !userMoved) {
      const [fx, fy, fa, fb] = filmPointer(t);
      targetX = fx;
      targetY = fy;
      targetActive = fa;
      targetBoost = fb;
    }

    // Exponentially damped pointer tracking (framerate-independent)
    const kPos = 1.0 - Math.exp(-dt * 8.5);
    const kAct = 1.0 - Math.exp(-dt * 4.5);
    curX += (targetX - curX) * kPos;
    curY += (targetY - curY) * kPos;
    curActive += (targetActive - curActive) * kAct;
    curBoost += (targetBoost - curBoost) * kPos;

    resize();
    gl.uniform2f(uRes, width, height);
    gl.uniform1f(uTime, t);
    gl.uniform4f(uMouse, curX * width, curY * height, curActive, curBoost);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    audio.update(t, curX, curY, curBoost);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main().catch((err) => {
  console.error(err);
});
