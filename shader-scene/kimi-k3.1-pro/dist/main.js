import { Soundscape } from './audio.js';

const canvas = document.querySelector('#scene');
const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
if (film) document.body.classList.add('film');

const gl = canvas.getContext('webgl2', {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false
});
if (!gl) throw new Error('This scene requires WebGL2.');

const vertexSource = `#version 300 es
precision highp float;
const vec2 POSITIONS[4] = vec2[4](
  vec2(-1.0, -1.0), vec2(1.0, -1.0),
  vec2(-1.0,  1.0), vec2(1.0,  1.0)
);
void main() { gl_Position = vec4(POSITIONS[gl_VertexID], 0.0, 1.0); }
`;

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || 'Shader compilation failed');
  }
  return shader;
}

const fragmentSource = await fetch('./scene.glsl').then(response => {
  if (!response.ok) throw new Error(`Could not load scene.glsl (${response.status})`);
  return response.text();
});
const vertex = compile(gl.VERTEX_SHADER, vertexSource);
const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
const program = gl.createProgram();
gl.attachShader(program, vertex);
gl.attachShader(program, fragment);
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
  throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
}
gl.deleteShader(vertex);
gl.deleteShader(fragment);
gl.useProgram(program);
gl.bindVertexArray(gl.createVertexArray());

const uniforms = {
  resolution: gl.getUniformLocation(program, 'u_resolution'),
  time: gl.getUniformLocation(program, 'u_time'),
  pointer: gl.getUniformLocation(program, 'u_pointer')
};

let pointer = { x: 0.55, y: 0.15 };
let desired = { ...pointer };
let lastManual = -Infinity;
let start = performance.now();
let sound = new Soundscape();

// This is choreography, not a replacement rendering: film mode simply moves
// the same pointer uniform that a visitor controls with their mouse.
function smooth(a, b, x) {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

function autopilot(t) {
  const c = (t + 7) % 32;
  if (c < 4) {
    // After the dive, the keeper searches the dark water for another glow.
    // End exactly where the rise begins so the 32-second loop has no lamp jump.
    const u = smooth(0, 4, c);
    return {
      x: 0.95 - 0.75 * u + 0.18 * Math.sin(u * Math.PI),
      y: -0.04 - 0.24 * u + 0.09 * Math.sin(u * Math.PI)
    };
  }
  if (c < 10.5) {
    const u = smooth(4, 10.5, c);
    return { x: 0.20 + 0.37 * u, y: -0.28 + 0.58 * u };
  }
  if (c < 13) {
    const u = smooth(10.5, 13, c);
    return { x: 0.57 + 0.24 * u, y: 0.30 + 0.19 * u };
  }
  if (c < 20) {
    const u = smooth(13, 20, c);
    return { x: 0.81 - 0.25 * u, y: 0.49 - 0.55 * u };
  }
  const u = (c - 20) / 12;
  const eased = smooth(0, 1, u);
  return {
    x: 0.56 + 0.39 * eased + 0.18 * Math.sin(u * Math.PI * 2),
    y: -0.06 + 0.02 * eased + 0.08 * Math.sin(u * Math.PI * 2)
  };
}

function setManual(event) {
  if (film) return;
  const rect = canvas.getBoundingClientRect();
  desired = {
    x: (2 * (event.clientX - rect.left) - rect.width) / rect.height,
    y: (rect.height - 2 * (event.clientY - rect.top)) / rect.height
  };
  lastManual = performance.now() * 0.001;
}

canvas.addEventListener('pointermove', setManual);
canvas.addEventListener('pointerdown', event => {
  setManual(event);
  sound.start();
});
window.addEventListener('keydown', event => {
  if (event.key.toLowerCase() === 'm') sound.toggleMute();
  else sound.start();
});

// Chrome's autoplay policy decides whether this first attempt is allowed. A
// pointer/key gesture retries it; film capture normally enables autoplay.
sound.start();

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const t = (now - start) * 0.001;
  const manual = !film && now * 0.001 - lastManual < 12;
  if (film || !manual) desired = autopilot(t);
  // Critically damped-looking motion without making the lamp lag far behind.
  const follow = 1 - Math.exp(-Math.min(0.05, (now - (frame.previous || now - 16.67)) * 0.001) * 7);
  pointer.x += (desired.x - pointer.x) * follow;
  pointer.y += (desired.y - pointer.y) * follow;
  frame.previous = now;

  resize();
  gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
  gl.uniform1f(uniforms.time, t);
  gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  sound.update(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A lost context should recover cleanly without introducing any DOM overlay.
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  location.reload();
});
