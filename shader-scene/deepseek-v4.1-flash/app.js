import { Soundtrack } from './audio.js';

const canvas = document.getElementById('c');
const params = new URLSearchParams(location.search);
const filmMode = params.get('film') === '1' || params.has('film');

const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  depth: false,
  stencil: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});

const debug = {
  error: null,
  frozen: false,
  time: 0,
  pointer: null,
};
window.__lamplighter = {
  get error() { return debug.error; },
  get film() { return filmMode; },
  setTime(t, u = null, v = null) {
    debug.frozen = true;
    debug.time = t;
    debug.pointer = (u === null) ? null : [u, v];
  },
  release() { debug.frozen = false; debug.pointer = null; },
  get time() { return currentTime; },
  get audio() {
    return {
      started: soundtrack.started,
      state: soundtrack.ctx ? soundtrack.ctx.state : 'none',
      time: currentTime,
    };
  },
};

// -----------------------------------------------------------------------------
//  Film pointer choreography: a looping, smooth cubic Hermite path through the
//  scene. Keys are [time, x, y] in normalised screen space (y up). The path is
//  periodic over 60 s and is shared with the lighthouse beam inside the shader.
// -----------------------------------------------------------------------------
const FILM_KEYS = [
  [0.0, 0.055, 0.555],
  [3.0, 0.080, 0.640],
  [5.0, 0.062, 0.760],
  [7.0, 0.225, 0.890],
  [10.0, 0.500, 0.875],
  [13.0, 0.765, 0.800],
  [15.5, 0.840, 0.735],
  [18.0, 0.765, 0.875],
  [20.0, 0.520, 0.870],
  [22.4, 0.545, 0.655],
  [25.0, 0.400, 0.715],
  [28.0, 0.300, 0.840],
  [31.0, 0.245, 0.790],
  [34.0, 0.360, 0.820],
  [37.0, 0.560, 0.900],
  [40.0, 0.760, 0.860],
  [42.0, 0.660, 0.800],
  [44.0, 0.470, 0.435],
  [45.6, 0.430, 0.620],
  [46.5, 0.530, 0.790],
  [48.0, 0.680, 0.880],
  [50.0, 0.800, 0.800],
  [52.0, 0.700, 0.730],
  [55.0, 0.450, 0.810],
  [57.6, 0.230, 0.700],
];
const LOOP = 60.0;
const FILM_CLICKS = [22.4, 46.5];

function filmPointer(tRaw) {
  const t = ((tRaw % LOOP) + LOOP) % LOOP;
  const n = FILM_KEYS.length;
  let i = n - 1;
  for (let k = 0; k < n; k++) {
    if (FILM_KEYS[k][0] > t) { i = k - 1; break; }
  }
  const idx = (j) => ((j % n) + n) % n;
  const keyT = (j) => {
    const k = idx(j);
    return FILM_KEYS[k][0] + (j < 0 ? -LOOP : j >= n ? LOOP : 0);
  };
  const keyP = (j) => { const k = idx(j); return [FILM_KEYS[k][1], FILM_KEYS[k][2]]; };
  let i0 = i, i1 = i + 1;
  if (i0 < 0) { i0 += n; i1 += n; }
  // wrap interval 57.6 -> 60.0 (same as key 0 next loop)
  const tA = keyT(i0), tB = keyT(i1);
  const pA = keyP(i0), pB = keyP(i1);
  const pPrev = keyP(i0 - 1), pNext = keyP(i1 + 1);
  const tPrev = keyT(i0 - 1), tNext = keyT(i1 + 1);
  const dt = tB - tA;
  const s = Math.min(1, Math.max(0, (t - tA) / dt));
  const s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  const m0 = [(pB[0] - pPrev[0]) / (tB - tPrev), (pB[1] - pPrev[1]) / (tB - tPrev)];
  const m1 = [(pNext[0] - pA[0]) / (tNext - tA), (pNext[1] - pA[1]) / (tNext - tA)];
  let x = h00 * pA[0] + h10 * dt * m0[0] + h01 * pB[0] + h11 * dt * m1[0];
  let y = h00 * pA[1] + h10 * dt * m0[1] + h01 * pB[1] + h11 * dt * m1[1];
  x = Math.min(0.955, Math.max(0.045, x));
  y = Math.min(0.945, Math.max(0.07, y));
  return [x, y];
}

function filmPress(t) {
  let p = 0;
  for (const c of FILM_CLICKS) {
    const x = t - c;
    if (x < 0) p = Math.max(p, Math.exp(-Math.pow(x / 0.20, 2)));
    else p = Math.max(p, Math.exp(-x / 0.34));
  }
  return Math.min(1, p);
}

// -----------------------------------------------------------------------------
//  WebGL bootstrap
// -----------------------------------------------------------------------------
const SPRITE_VS = `#version 300 es
in vec2 a_pos;
void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;

let program = null;
let uRes, uTime, uPointer, uPress;

async function initGL() {
  if (!gl) throw new Error('WebGL2 is not available');
  const fragSrc = await (await fetch('./scene.glsl', { cache: 'no-store' })).text();
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
      throw new Error(log);
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, SPRITE_VS);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'a_pos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'link error');
  }
  gl.useProgram(program);

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  // One full-screen rectangle (two triangles / TRIANGLE_STRIP)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  uRes = gl.getUniformLocation(program, 'u_res');
  uTime = gl.getUniformLocation(program, 'u_time');
  uPointer = gl.getUniformLocation(program, 'u_pointer');
  uPress = gl.getUniformLocation(program, 'u_press');
}

function resize() {
  const cssW = Math.max(1, window.innerWidth);
  const cssH = Math.max(1, window.innerHeight);
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  const maxPixels = 5.6e6;
  if (cssW * cssH * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (cssW * cssH));
  const w = Math.max(1, Math.round(cssW * dpr));
  const h = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}
window.addEventListener('resize', resize);

// -----------------------------------------------------------------------------
//  Pointer + timeline
// -----------------------------------------------------------------------------
const pointer = {
  x: 0.20, y: 0.66,      // smoothed, normalised, y up
  tx: 0.20, ty: 0.66,
  press: 0.0,
  touched: false,
};
let currentTime = 0;

function onPointerMove(e) {
  if (filmMode) return;
  const nx = e.clientX / Math.max(1, window.innerWidth);
  const ny = 1.0 - e.clientY / Math.max(1, window.innerHeight);
  pointer.tx = Math.min(1, Math.max(0, nx));
  pointer.ty = Math.min(1, Math.max(0, ny));
  pointer.touched = true;
}
function onPointerDown(e) {
  if (filmMode) return;
  onPointerMove(e);
  pointer.press = 1.0;
  pointer.touched = true;
  soundtrack.gesture();
}
window.addEventListener('pointermove', onPointerMove, { passive: true });
window.addEventListener('pointerdown', onPointerDown, { passive: true });
window.addEventListener('touchmove', (e) => { if (e.touches[0]) onPointerMove(e.touches[0]); }, { passive: true });
window.addEventListener('keydown', () => soundtrack.gesture());

// -----------------------------------------------------------------------------
//  Audio + start
// -----------------------------------------------------------------------------
const soundtrack = new Soundtrack({ film: filmMode, getTime: () => currentTime });

let startMs = null;
let lastMs = null;

function frame(now) {
  requestAnimationFrame(frame);
  if (startMs === null) return;
  let dt = (now - lastMs) / 1000;
  lastMs = now;
  dt = Math.min(0.05, Math.max(0.0, dt));

  let t;
  if (debug.frozen) {
    t = debug.time;
    dt = 0;
  } else {
    t = (now - startMs) / 1000;
  }
  currentTime = t;

  let px, py, press;
  if (debug.frozen) {
    if (debug.pointer) { px = debug.pointer[0]; py = debug.pointer[1]; press = 0.0; }
    else if (filmMode) { [px, py] = filmPointer(t); press = filmPress(t); }
    else { px = pointer.x; py = pointer.y; press = pointer.press; }
  } else if (filmMode) {
    [px, py] = filmPointer(t);
    press = filmPress(t);
  } else {
    // smooth pointer following
    const k = 1.0 - Math.exp(-dt * 11.0);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    pointer.press *= Math.exp(-dt * 3.6);
    if (pointer.press < 0.002) pointer.press = 0.0;
    const idle = pointer.touched ? 0.0 : 1.0;
    px = pointer.x + idle * 0.008 * Math.sin(t * 0.47);
    py = pointer.y + idle * 0.006 * Math.sin(t * 0.71 + 1.0);
    press = pointer.press;
  }

  draw(t, px, py, press);
}

function draw(t, px, py, press) {
  gl.uniform2f(uRes, canvas.width, canvas.height);
  gl.uniform1f(uTime, t);
  gl.uniform2f(uPointer, px, py);
  gl.uniform1f(uPress, press);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function stop() {}

async function boot() {
  try {
    await initGL();
    resize();
    if (filmMode) {
      await soundtrack.start(0.0, true);
    }
    // Start the 60 s film clock only after the shader is ready so that the film
    // captures the whole arc from its first calm frame.
    startMs = performance.now();
    lastMs = startMs;
    requestAnimationFrame(frame);
    if (!filmMode) soundtrack.armGesture();
  } catch (err) {
    debug.error = String(err && err.stack ? err.stack : err);
    console.error('Lamplighter failed to start:', debug.error);
    // Still keep the page alive so the error is inspectable.
  }
}

boot();
