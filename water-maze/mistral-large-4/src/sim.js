// FluidSim: GPU water simulation on WebGL2.
//
// Two coupled layers, both fully on the GPU:
//  1. A stable-fluids solver on a sim grid (velocity + water-amount advected
//     semi-Lagrangian, pressure projection with Jacobi iterations, maze walls
//     as a collision mask). This is what makes the water behave like water:
//     incompressible, pooling, pressure-driven -- so it naturally pushes
//     through the unique path of the maze and out the drain.
//  2. Millions of particles advected through that velocity field via transform
//     feedback, colliding with the walls, respawning at the spout when they
//     drain out. They are rendered as screen-space fluid splats (thickness ->
//     refraction, lighting, foam) so the particle cloud IS the visible water.
import { genMaze, computeLayout, renderBackground, buildMask } from './maze.js';

// ---------------------------------------------------------------- shaders
const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// pass A: advect velocity, apply gravity + turbulence (scaled by water amount)
const STEP_FS = `#version 300 es
precision highp float;
uniform sampler2D uVel, uW, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
uniform float uDt, uTime, uGravity, uTurb;
out vec4 oVel;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y); // world cell, y-down
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  vec2 v = texture(uVel, uv).rg;      // cells/s
  float w = texture(uW, uv).r;
  float s = texture(uSolid, uv).r;
  vec2 back = p - v * uCell * uDt;    // semi-Lagrangian traceback (px)
  vec2 buv = uvW(back);
  vec2 vN = texture(uVel, buv).rg;
  vN.y += uGravity * uDt;
  float n = sin(p.x * 0.23 + uTime * 2.1) * sin(p.y * 0.19 - uTime * 1.7)
          + 0.5 * sin(p.x * 0.53 - uTime * 2.9 + p.y * 0.11);
  vN += vec2(n, 0.6 * n) * uTurb * uDt * clamp(w, 0.0, 1.0);
  if (s > 0.5) { vN = vec2(0.0); }
  oVel = vec4(vN, 0.0, 1.0);
}
`;

// pass B: advect water amount, spout source, drain sink
const W_FS = `#version 300 es
precision highp float;
uniform sampler2D uW, uVel, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
uniform float uDt, uEmitOn, uEmitRate, uExitY;
uniform vec4 uEmitter;
out vec4 oW;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  vec2 v = texture(uVel, uv).rg;
  float s = texture(uSolid, uv).r;
  vec2 back = p - v * uCell * uDt;
  float wN = texture(uW, uvW(back)).r;
  if (uEmitOn > 0.5 && p.x >= uEmitter.x && p.x <= uEmitter.x + uEmitter.z &&
      p.y >= uEmitter.y && p.y <= uEmitter.y + uEmitter.w) {
    wN += uEmitRate * uDt;
  }
  if (p.y > uExitY) wN = 0.0;
  wN *= 0.9985;
  if (s > 0.5) wN = 0.0;
  oW = vec4(wN, 0.0, 0.0, 1.0);
}
`;

// pass E: post-projection velocity sources: spout jet, drain, walls, clamp
const SOURCE_FS = `#version 300 es
precision highp float;
uniform sampler2D uVel, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
uniform float uEmitOn, uEmitSpeed, uExitY;
uniform vec4 uEmitter;
out vec4 oVel;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  float s = texture(uSolid, uv).r;
  vec2 v = texture(uVel, uv).rg;
  if (s > 0.5) { oVel = vec4(0.0); return; }
  if (uEmitOn > 0.5 && p.x >= uEmitter.x && p.x <= uEmitter.x + uEmitter.z &&
      p.y >= uEmitter.y && p.y <= uEmitter.y + uEmitter.w) {
    v = mix(v, vec2(0.0, uEmitSpeed), 0.9);
  }
  if (p.y > uExitY) v = vec2(v.x * 0.3, 24.0);
  float sp = length(v);
  if (sp > 150.0) v *= 150.0 / sp;
  v *= 0.999;
  oVel = vec4(v, 0.0, 1.0);
}
`;

const DIV_FS = `#version 300 es
precision highp float;
uniform sampler2D uVel, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
out vec4 oDiv;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  float s = texture(uSolid, uv).r;
  if (s > 0.5) { oDiv = vec4(0.0, 1.0, 0.0, 1.0); return; }
  vec2 vR = texture(uVel, uvW(p + vec2(uCell.x, 0.0))).rg;
  vec2 vL = texture(uVel, uvW(p - vec2(uCell.x, 0.0))).rg;
  vec2 vT = texture(uVel, uvW(p + vec2(0.0, uCell.y))).rg;
  vec2 vB = texture(uVel, uvW(p - vec2(0.0, uCell.y))).rg;
  oDiv = vec4(0.5 * (vR.x - vL.x + vT.y - vB.y), 0.0, 0.0, 1.0);
}
`;

const JACOBI_FS = `#version 300 es
precision highp float;
uniform sampler2D uPress, uDiv, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
out vec4 oP;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  vec4 d = texture(uDiv, uv);
  if (d.g > 0.5) { oP = vec4(0.0); return; }
  float pc = texture(uPress, uv).r;
  // Neumann boundary at walls: solid neighbor mirrors center pressure
  float pL = texture(uSolid, uvW(p - vec2(uCell.x, 0.0))).r > 0.5 ? pc : texture(uPress, uvW(p - vec2(uCell.x, 0.0))).r;
  float pR = texture(uSolid, uvW(p + vec2(uCell.x, 0.0))).r > 0.5 ? pc : texture(uPress, uvW(p + vec2(uCell.x, 0.0))).r;
  float pB = texture(uSolid, uvW(p - vec2(0.0, uCell.y))).r > 0.5 ? pc : texture(uPress, uvW(p - vec2(0.0, uCell.y))).r;
  float pT = texture(uSolid, uvW(p + vec2(0.0, uCell.y))).r > 0.5 ? pc : texture(uPress, uvW(p + vec2(0.0, uCell.y))).r;
  oP = vec4(clamp((pL + pR + pT + pB - d.r) * 0.25, -80.0, 80.0));
}
`;

const GRAD_FS = `#version 300 es
precision highp float;
uniform sampler2D uPress, uVel, uSolid;
uniform vec2 uCanvas, uGrid, uCell;
out vec4 oVel;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 cell = vec2(gl_FragCoord.x, uGrid.y - gl_FragCoord.y);
  vec2 p = cell * uCell;
  vec2 uv = uvW(p);
  float s = texture(uSolid, uv).r;
  vec2 v = texture(uVel, uv).rg;
  if (s > 0.5) { oVel = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float pc = texture(uPress, uv).r;
  float pR = texture(uSolid, uvW(p + vec2(uCell.x, 0.0))).r > 0.5 ? pc : texture(uPress, uvW(p + vec2(uCell.x, 0.0))).r;
  float pL = texture(uSolid, uvW(p - vec2(uCell.x, 0.0))).r > 0.5 ? pc : texture(uPress, uvW(p - vec2(uCell.x, 0.0))).r;
  float pT = texture(uSolid, uvW(p + vec2(0.0, uCell.y))).r > 0.5 ? pc : texture(uPress, uvW(p + vec2(0.0, uCell.y))).r;
  float pB = texture(uSolid, uvW(p - vec2(0.0, uCell.y))).r > 0.5 ? pc : texture(uPress, uvW(p - vec2(0.0, uCell.y))).r;
  v -= 0.5 * vec2(pR - pL, pT - pB);
  oVel = vec4(v, 0.0, 1.0);
}
`;

// particle advection via transform feedback
const PART_VS = `#version 300 es
layout(location=0) in vec4 aData; // xy = pos (px, y-down), z = age, w = escaped
out vec4 vData;
uniform sampler2D uVel, uSolid;
uniform vec2 uCanvas, uCell;
uniform float uDt, uTime, uMaxAge, uExitY, uEmitOn;
uniform vec4 uEmitter;
float hash21(vec2 q){ q = fract(q * vec2(234.34, 435.345)); q += dot(q, q + 34.23); return fract(q.x * q.y); }
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 p = aData.xy;
  float age = aData.z + uDt;
  float esc = aData.w;
  vec2 v = texture(uVel, uvW(p)).rg * uCell; // px/s
  vec2 np = p + v * uDt;
  np += (vec2(hash21(p + uTime), hash21(p.yx - uTime)) - 0.5) * 0.9;
  if (texture(uSolid, uvW(np)).r > 0.5) {
    vec2 t1 = vec2(p.x, np.y);
    vec2 t2 = vec2(np.x, p.y);
    if (texture(uSolid, uvW(t1)).r < 0.5) np = t1;
    else if (texture(uSolid, uvW(t2)).r < 0.5) np = t2;
    else np = p;
  }
  np = clamp(np, vec2(2.0), uCanvas - 2.0);
  if (np.y > uExitY || age > uMaxAge) {
    float r1 = hash21(vec2(aData.x * 0.713, uTime * 61.7));
    float r2 = hash21(vec2(aData.y * 0.377, uTime * 37.3));
    if (uEmitOn > 0.5) np = uEmitter.xy + vec2(r1 * uEmitter.z, r2 * uEmitter.w * 0.55);
    else np = vec2(uCanvas.x * (0.15 + 0.7 * r1), 3.0);
    age = 0.0; esc = 1.0;
  }
  vData = vec4(np, age, esc);
  gl_Position = vec4(np.x / uCanvas.x * 2.0 - 1.0, 1.0 - np.y / uCanvas.y * 2.0, 0.0, 1.0);
}
`;

const SPLAT_VS = `#version 300 es
layout(location=0) in vec4 aData;
out float vFoam;
out float vDrain;
uniform sampler2D uVel;
uniform vec2 uCanvas, uCell;
uniform float uPointSize, uFluidScale, uDrainY;
vec2 uvW(vec2 p){ return vec2(p.x / uCanvas.x, 1.0 - p.y / uCanvas.y); }
void main(){
  vec2 p = aData.xy;
  vec2 v = texture(uVel, uvW(p)).rg * uCell;
  vFoam = clamp((length(v) - 260.0) * 0.010, 0.0, 1.0);
  vDrain = p.y > uDrainY ? 1.0 : 0.0;
  gl_Position = vec4(p.x / uCanvas.x * 2.0 - 1.0, 1.0 - p.y / uCanvas.y * 2.0, 0.0, 1.0);
  gl_PointSize = max(uPointSize * uFluidScale, 1.0);
}
`;

// count particles currently in the drain strip (accumulated into a 1x1 buffer)
const COUNT_VS = `#version 300 es
layout(location=0) in vec4 aData;
out float vDrain;
uniform vec2 uCanvas;
uniform float uDrainY;
void main(){
  vec2 p = aData.xy;
  vDrain = p.y > uDrainY ? 1.0 : 0.0;
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`;

const COUNT_FS = `#version 300 es
precision highp float;
in float vDrain;
out vec4 o;
void main(){
  if (vDrain < 0.5) discard;
  o = vec4(0.001, 0.0, 0.0, 0.0);
}
`;

const SPLAT_FS = `#version 300 es
precision highp float;
in float vFoam;
out vec4 o;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  float f = 1.0 - r2; f *= f;
  o = vec4(f * 0.030, f * vFoam * 0.25, 0.0, 1.0);
}
`;

// screen-space fluid shading: thickness -> normals -> refraction + lighting + foam
const SHADE_FS = `#version 300 es
precision highp float;
uniform sampler2D uFluid, uBg;
uniform vec2 uRes, uFluidRes;
uniform float uTime, uGlow;
uniform vec3 uTint;
out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 fuv = gl_FragCoord.xy / uFluidRes;
  vec2 e = vec2(1.6, 1.6) / uFluidRes;
  float c  = texture(uFluid, fuv).r;
  float cl = texture(uFluid, fuv - vec2(e.x, 0.0)).r;
  float cr = texture(uFluid, fuv + vec2(e.x, 0.0)).r;
  float cb = texture(uFluid, fuv - vec2(0.0, e.y)).r;
  float ct = texture(uFluid, fuv + vec2(0.0, e.y)).r;
  float foam = texture(uFluid, fuv).g;
  vec3 n = normalize(vec3(-(cr - cl) * 3.5, -(ct - cb) * 3.5, 1.0));
  float depth = clamp(c * 0.55, 0.0, 1.0);
  vec2 ruv = uv + n.xy * c * 0.012;
  vec3 bgR = texture(uBg, clamp(ruv, 0.002, 0.998)).rgb;
  vec3 bg = texture(uBg, uv).rgb;
  vec3 shallow = uTint * 0.95 + vec3(0.02);
  vec3 deep = uTint * 0.10 + vec3(0.004);
  vec3 water = mix(shallow, deep, pow(depth, 0.75));
  vec3 L = normalize(vec3(-0.35, 0.5, 0.78));
  float dif = max(dot(n, L), 0.0);
  vec3 V = vec3(0.0, 0.0, 1.0);
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 220.0) * 0.15;
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  float alpha = clamp(c * 0.85, 0.0, 0.95);
  vec3 col = bg * (1.0 - 0.35 * depth);
  col = mix(col, water * (0.55 + 0.45 * dif) + bgR * 0.18, alpha);
  col += spec * alpha;
  col += fres * vec3(0.22, 0.42, 0.52) * 0.25 * alpha;
  col += foam * vec3(0.75, 0.88, 1.0) * 0.25 * smoothstep(0.02, 0.3, c);
  col += uGlow * vec3(0.25, 0.65, 1.0) * alpha * (0.6 + 0.4 * sin(uTime * 4.0));
  o = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------- GL helpers
function halfToFloat(h) {
  const s = (h & 0x8000) >> 15, e = (h & 0x7c00) >> 10, f = h & 0x03ff;
  if (e === 0) return (s ? -1 : 1) * Math.pow(2, -14) * (f / 1024);
  if (e === 0x1f) return f ? NaN : (s ? -Infinity : Infinity);
  return (s ? -1 : 1) * Math.pow(2, e - 15) * (1 + f / 1024);
}
const _locs = new WeakMap();
function U(gl, prog, name) {
  let m = _locs.get(prog);
  if (!m) { m = new Map(); _locs.set(prog, m); }
  if (!m.has(name)) m.set(name, gl.getUniformLocation(prog, name));
  return m.get(name);
}
function sh(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error('shader: ' + gl.getShaderInfoLog(s) + '\n' + src);
  }
  return s;
}
function prog(gl, vs, fs, tf) {
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
  if (tf) gl.transformFeedbackVaryings(p, tf, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  return p;
}
function makeTex(gl, w, h, o = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  const filter = typeof (o.filter || 'LINEAR') === 'string' ? gl[o.filter || 'LINEAR'] : (o.filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip);
  if (o.r8) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, o.data || null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, o.internal, w, h, 0, o.format, o.type, o.data || null);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  return t;
}
function makeFBO(gl, texs) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (texs.length > 1) gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo: f, ok };
}

// ---------------------------------------------------------------- sim
export class FluidSim {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL2 not available');
    this.gl = gl;
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('EXT_color_buffer_half_float');
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    // half-float is always linearly filterable (RGBA32F needs OES_texture_float_linear)
    this.FMT = { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };

    this.pStep = prog(gl, QUAD_VS, STEP_FS);
    this.pW = prog(gl, QUAD_VS, W_FS);
    this.pSrc = prog(gl, QUAD_VS, SOURCE_FS);
    this.pDiv = prog(gl, QUAD_VS, DIV_FS);
    this.pJac = prog(gl, QUAD_VS, JACOBI_FS);
    this.pGrad = prog(gl, QUAD_VS, GRAD_FS);
    this.pPart = prog(gl, PART_VS, `#version 300 es\nprecision highp float;\nin vec4 vData;\nout vec4 o;\nvoid main(){ o = vData; }`, ['vData']);
    this.pSplat = prog(gl, SPLAT_VS, SPLAT_FS);
    this.pCount = prog(gl, COUNT_VS, COUNT_FS);
    this.pShade = prog(gl, QUAD_VS, SHADE_FS);

    // fullscreen triangle VAO + particle VAO
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vaoPart = gl.createVertexArray();
    gl.bindVertexArray(null);

    this.onSolved = opts.onSolved || (() => {});
    this.onFrame = opts.onFrame || (() => {});
    this.onMaze = opts.onMaze || (() => {});

    this.particles = opts.particles || 3000000;
    this.fluidScale = opts.quality != null ? opts.quality : 0.5;
    this.jacobiIters = opts.jacobi || 48;
    this.substeps = 2;
    this.pointSize = opts.pointSize || 13;

    this.time = 0; this.frame = 0; this.running = true;
    this.solved = false; this.solveAcc = 0; this.flow = 0; this.glow = 0;
    this.SOLVE_T = 250;
    this.maxAge = 25;
    this.pointer = null;
    this.autoPour = true;
    this.emitter = { x: 0, y: 2, w: 150, h: 80, speed: 34, rate: 16 };
    this.gravity = 110; this.turb = 9;
    this.rbOK = true;
    this._rbBuf = new Float32Array(8 * 4);
    this._fps = 60;
    this.warp = opts.warp || 1;
    this.noRender = !!opts.noRender;

    this.resize();
    this.newMaze(opts.seed != null ? opts.seed : (Math.random() * 1e9) | 0, opts.cols || 21, opts.rows || 13);
    this.setParticles(this.particles);
    this.start();

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  resize() {
    const gl = this.gl, cv = this.canvas;
    const W = Math.max(320, cv.clientWidth || window.innerWidth);
    const H = Math.max(240, cv.clientHeight || window.innerHeight);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    this.W = W; this.H = H;
    this.SW = Math.max(160, Math.round(W / 4));
    this.SH = Math.max(90, Math.round(H / 4));
    this.cell = [W / this.SW, H / this.SH];
    this.fluidW = Math.max(2, Math.round(W * this.fluidScale));
    this.fluidH = Math.max(2, Math.round(H * this.fluidScale));

    const F = this.FMT;
    const mk = () => makeTex(gl, this.SW, this.SH, { internal: F.internal, format: F.format, type: F.type });
    this.vel = [mk(), mk()];
    this.w = [mk(), mk()];
    this.press = [mk(), mk()];
    this.div = mk();
    this.fboStep = [makeFBO(gl, [this.vel[0], this.w[0]]), makeFBO(gl, [this.vel[1], this.w[1]])];
    this.fboVel = [makeFBO(gl, [this.vel[0]]), makeFBO(gl, [this.vel[1]])];
    this.fboW = [makeFBO(gl, [this.w[0]]), makeFBO(gl, [this.w[1]])];
    this.fboDiv = makeFBO(gl, [this.div]);
    this.fboPress = [makeFBO(gl, [this.press[0]]), makeFBO(gl, [this.press[1]])];

    this.fluidTex = makeTex(gl, this.fluidW, this.fluidH, { internal: F.internal, format: F.format, type: F.type });
    this.fboFluid = makeFBO(gl, [this.fluidTex]);
    this.bgTex = makeTex(gl, W, H, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: 'LINEAR' });
    this.countTex = makeTex(gl, 1, 1, { internal: this.FMT.internal, format: this.FMT.format, type: this.FMT.type });
    this.fboCount = makeFBO(gl, [this.countTex]);
    this.solidTex = makeTex(gl, this.SW, this.SH, { r8: true, filter: 'NEAREST' });
    this.cur = 0;

    if (this.maze) this.applyMaze(); // re-render bg + mask at new size
  }

  newMaze(seed, cols, rows) {
    this.maze = genMaze(cols, rows, seed);
    this.mazeCols = cols; this.mazeRows = rows;
    this.applyMaze();
    this.clearSim();
    this.solved = false; this.solveAcc = 0; this.glow = 0;
    if (this.pbuf) this.setParticles(this.particles);
    this.onMaze({ seed, cols, rows });
  }

  applyMaze() {
    const gl = this.gl, m = this.maze;
    this.layout = computeLayout(m, this.W, this.H);
    const bg = renderBackground(this.W, this.H, m, this.layout);
    gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bg);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const mask = buildMask(this.layout.rects, this.SW, this.SH, this.W, this.H);
    gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, this.SW, this.SH, 0, gl.RED, gl.UNSIGNED_BYTE, mask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    // spout emitter sits over the entrance gap
    this.emitter.w = Math.max(80, this.layout.entranceGapW * 1.5);
    this.emitter.h = Math.max(50, this.layout.ay - 6);
    this.emitter.x = this.layout.entranceX - this.emitter.w / 2;
    this.emitter.y = 2;
    this.exitY = this.H - 6;           // world y where particles drain/respawn
    this.exitReadY = this.layout.mazeBottom - this.layout.t * 0.75;
    this.exitReadX = this.layout.exitX;
  }

  clearSim() {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    for (const f of [...this.fboStep, ...this.fboVel, ...this.fboW, this.fboDiv, ...this.fboPress]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  setParticles(n) {
    const gl = this.gl;
    this.particles = n;
    if (this.pbuf) { gl.deleteBuffer(this.pbuf[0]); gl.deleteBuffer(this.pbuf[1]); }
    const data = new Float32Array(n * 4 + 256);
    const e = this.emitter;
    for (let i = 0; i < n; i++) {
      data[i * 4 + 0] = e.x + Math.random() * e.w;
      data[i * 4 + 1] = e.y + Math.random() * e.h * 0.5;
      data[i * 4 + 2] = Math.random() * this.maxAge;
      data[i * 4 + 3] = 0;
    }
    this.pbuf = [gl.createBuffer(), gl.createBuffer()];
    for (const b of this.pbuf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    }
    this.pcur = 0;
  }

  setQuality(scale, jacobi) {
    this.fluidScale = scale;
    if (jacobi) this.jacobiIters = jacobi;
    this.fluidW = Math.max(2, Math.round(this.W * scale));
    this.fluidH = Math.max(2, Math.round(this.H * scale));
    const gl = this.gl, F = this.FMT;
    gl.deleteTexture(this.fluidTex); gl.deleteFramebuffer(this.fboFluid.fbo);
    this.fluidTex = makeTex(gl, this.fluidW, this.fluidH, { internal: F.internal, format: F.format, type: F.type });
    this.fboFluid = makeFBO(gl, [this.fluidTex]);
  }

  setPointer(x, y, down) { this.pointer = down ? { x, y } : null; }

  debugMap() {
    const gl = this.gl;
    const all = new Uint16Array(this.SW * this.SH * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboW[this.cur].fbo);
    gl.readPixels(0, 0, this.SW, this.SH, gl.RGBA, gl.HALF_FLOAT, all);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const sol = new Uint8Array(this.SW * this.SH);
    gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    // read solid via a temp fbo? solid is R8 uploaded; read via fbo not possible -> skip, use w only
    const cols = 64, rows = Math.round(cols * this.SH / this.SW / 2);
    const lines = [];
    for (let r = 0; r < rows; r++) {
      let line = '';
      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor(c * this.SW / cols), x1 = Math.max(x0 + 1, Math.floor((c + 1) * this.SW / cols));
        const y0 = Math.floor(r * this.SH / rows), y1 = Math.max(y0 + 1, Math.floor((r + 1) * this.SH / rows));
        let m = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m = Math.max(m, halfToFloat(all[(y * this.SW + x) * 4]));
        line += m > 20 ? '#' : m > 5 ? '+' : m > 0.5 ? '.' : ' ';
      }
      lines.push(line);
    }
    return lines.join('\n');
  }

  debugCol(cx) {
    const gl = this.gl;
    const w = new Uint16Array(this.SH * 4), v = new Uint16Array(this.SH * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboW[this.cur].fbo);
    gl.readPixels(cx, 0, 1, this.SH, gl.RGBA, gl.HALF_FLOAT, w);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboVel[this.cur].fbo);
    gl.readPixels(cx, 0, 1, this.SH, gl.RGBA, gl.HALF_FLOAT, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const lines = [];
    for (let r = 0; r < this.SH; r += 2) {
      const wy = this.SH - 1 - r; // world row
      lines.push(`y=${Math.round(wy * this.cell[1])}: w=${halfToFloat(w[r * 4]).toFixed(1)} vy=${halfToFloat(v[r * 4 + 1]).toFixed(1)}`);
    }
    return lines.join('\n');
  }

  debugInfo() {
    const gl = this.gl;
    const errs = [];
    let e; while ((e = gl.getError()) !== gl.NO_ERROR) errs.push(e);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf[this.pcur]);
    const buf = new Float32Array(8 * 4);
    gl.getBufferSubData(gl.ARRAY_BUFFER, 0, buf);
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push([Math.round(buf[i * 4]), Math.round(buf[i * 4 + 1])]);
    let hist = null;
    if (this.particles <= 200000) {
      const all = new Float32Array(this.particles * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf[this.pcur]);
      gl.getBufferSubData(gl.ARRAY_BUFFER, 0, all);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      hist = new Array(12).fill(0);
      for (let i = 0; i < this.particles; i++) {
        const b = Math.min(11, Math.floor(all[i * 4 + 1] / this.H * 12));
        hist[b]++;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const read1 = (fbo, cx, cy) => {
      const b = new Uint16Array(4);
      const bf = new Float32Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fbo);
      gl.readPixels(Math.max(0, Math.min(this.SW - 1, cx)), Math.max(0, Math.min(this.SH - 1, this.SH - 1 - cy)), 1, 1, gl.RGBA, gl.HALF_FLOAT, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (let i = 0; i < 4; i++) bf[i] = halfToFloat(b[i]);
      return [+bf[0].toFixed(3), +bf[1].toFixed(3), +bf[2].toFixed(3), +bf[3].toFixed(3)];
    };
    const ecx = Math.floor((this.emitter.x + this.emitter.w / 2) / this.cell[0]);
    const ecy = Math.floor((this.emitter.y + this.emitter.h / 2) / this.cell[1]);
    const vEm = read1(this.fboVel[this.cur], ecx, ecy);
    const wEm = read1(this.fboW[this.cur], ecx, ecy);
    const vPre = read1(this.fboVel[this.cur ^ 1], ecx, ecy);
    const sEm = read1({ fbo: this.fboDiv.fbo }, ecx, ecy);
    const vMid = read1(this.fboVel[this.cur], Math.floor(this.SW / 2), Math.floor(this.SH / 2));
    const wMid = read1(this.fboW[this.cur], Math.floor(this.SW / 2), Math.floor(this.SH / 2));
    let wTotal = 0;
    try {
      const all = new Uint16Array(this.SW * this.SH * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboW[this.cur].fbo);
      gl.readPixels(0, 0, this.SW, this.SH, gl.RGBA, gl.HALF_FLOAT, all);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (let i = 0; i < this.SW * this.SH; i++) wTotal += halfToFloat(all[i * 4]);
    } catch (e) {}
    return { wTotal: Math.round(wTotal), time: +this.time.toFixed(2), flow: +this.flow.toFixed(3), solveAcc: +this.solveAcc.toFixed(2), solved: this.solved, pts, hist, W: this.W, H: this.H, vEm, wEm, vPre, sEm, vMid, wMid, emitter: this.emitterRect(), ecx, ecy, errs, errLog: this._errLog, pcur: this.pcur, n: this.particles };
  }

  emitterRect() {
    if (this.pointer) {
      return { x: this.pointer.x - 55, y: Math.max(2, this.pointer.y - 70), w: 110, h: 70 };
    }
    return this.emitter;
  }

  gridSubstep(dt) {
    const gl = this.gl;
    const cur = this.cur, nxt = cur ^ 1;
    const e = this.emitterRect();
    gl.viewport(0, 0, this.SW, this.SH);
    gl.bindVertexArray(this.vao);

    // A: advect velocity + gravity + turbulence  (vel[cur] -> vel[nxt])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboVel[nxt].fbo);
    gl.useProgram(this.pStep);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vel[cur]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.w[cur]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pStep, 'uVel'), 0);
    gl.uniform1i(U(gl, this.pStep, 'uW'), 1);
    gl.uniform1i(U(gl, this.pStep, 'uSolid'), 2);
    gl.uniform2f(U(gl, this.pStep, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pStep, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pStep, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1f(U(gl, this.pStep, 'uDt'), dt);
    gl.uniform1f(U(gl, this.pStep, 'uTime'), this.time);
    gl.uniform1f(U(gl, this.pStep, 'uGravity'), this.gravity);
    gl.uniform1f(U(gl, this.pStep, 'uTurb'), this.turb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // B: advect water amount + source + drain  (w[cur] -> w[nxt])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboW[nxt].fbo);
    gl.useProgram(this.pW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.w[cur]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.vel[cur]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pW, 'uW'), 0);
    gl.uniform1i(U(gl, this.pW, 'uVel'), 1);
    gl.uniform1i(U(gl, this.pW, 'uSolid'), 2);
    gl.uniform2f(U(gl, this.pW, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pW, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pW, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1f(U(gl, this.pW, 'uDt'), dt);
    gl.uniform1f(U(gl, this.pW, 'uEmitOn'), this.running && this.autoPour ? 1 : 0);
    gl.uniform1f(U(gl, this.pW, 'uEmitRate'), this.emitter.rate);
    gl.uniform1f(U(gl, this.pW, 'uExitY'), this.layout.drainY);
    gl.uniform4f(U(gl, this.pW, 'uEmitter'), e.x, e.y, e.w, e.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // divergence (from advected vel[nxt])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboDiv.fbo);
    gl.useProgram(this.pDiv);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vel[nxt]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pDiv, 'uVel'), 0);
    gl.uniform1i(U(gl, this.pDiv, 'uSolid'), 1);
    gl.uniform2f(U(gl, this.pDiv, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pDiv, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pDiv, 'uCell'), this.cell[0], this.cell[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // pressure jacobi
    let a = 0;
    gl.useProgram(this.pJac);
    gl.uniform2f(U(gl, this.pJac, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pJac, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pJac, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1i(U(gl, this.pJac, 'uDiv'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pJac, 'uSolid'), 2);
    for (let i = 0; i < this.jacobiIters; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboPress[a ^ 1].fbo);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.press[a]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.div);
      gl.uniform1i(U(gl, this.pJac, 'uPress'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      a ^= 1;
    }

    // subtract pressure gradient (vel[nxt] -> vel[cur])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboVel[cur].fbo);
    gl.useProgram(this.pGrad);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.press[a]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.vel[nxt]);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pGrad, 'uPress'), 0);
    gl.uniform1i(U(gl, this.pGrad, 'uVel'), 1);
    gl.uniform1i(U(gl, this.pGrad, 'uSolid'), 2);
    gl.uniform2f(U(gl, this.pGrad, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pGrad, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pGrad, 'uCell'), this.cell[0], this.cell[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // E: post-projection velocity sources (vel[cur] -> vel[nxt])
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboVel[nxt].fbo);
    gl.useProgram(this.pSrc);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vel[cur]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pSrc, 'uVel'), 0);
    gl.uniform1i(U(gl, this.pSrc, 'uSolid'), 1);
    gl.uniform2f(U(gl, this.pSrc, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pSrc, 'uGrid'), this.SW, this.SH);
    gl.uniform2f(U(gl, this.pSrc, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1f(U(gl, this.pSrc, 'uEmitOn'), this.running && this.autoPour ? 1 : 0);
    gl.uniform1f(U(gl, this.pSrc, 'uEmitSpeed'), e.speed || this.emitter.speed);
    gl.uniform1f(U(gl, this.pSrc, 'uExitY'), this.layout.drainY);
    gl.uniform4f(U(gl, this.pSrc, 'uEmitter'), e.x, e.y, e.w, e.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.cur = nxt; // invariant: vel[this.cur] and w[this.cur] are both current
  }

  _chk(label) {
    const gl = this.gl;
    const e = gl.getError();
    if (e !== gl.NO_ERROR && !(this._errSeen || (this._errSeen = new Set())).has(label + e)) {
      this._errSeen.add(label + e);
      (this._errLog || (this._errLog = [])).push(label + ':' + e);
    }
  }

  particleAdvect(dt) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); // avoid sampling a texture attached to the bound FBO
    this._chk('preTF');
    const e = this.emitterRect();
    gl.useProgram(this.pPart);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vel[this.cur]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.solidTex);
    gl.uniform1i(U(gl, this.pPart, 'uVel'), 0);
    gl.uniform1i(U(gl, this.pPart, 'uSolid'), 1);
    gl.uniform2f(U(gl, this.pPart, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pPart, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1f(U(gl, this.pPart, 'uDt'), dt);
    gl.uniform1f(U(gl, this.pPart, 'uTime'), this.time);
    gl.uniform1f(U(gl, this.pPart, 'uMaxAge'), this.maxAge);
    gl.uniform1f(U(gl, this.pPart, 'uExitY'), this.exitY);
    gl.uniform1f(U(gl, this.pPart, 'uEmitOn'), this.running && this.autoPour ? 1 : 0);
    gl.uniform4f(U(gl, this.pPart, 'uEmitter'), e.x, e.y, e.w, e.h);
    gl.bindVertexArray(this.vaoPart);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf[this.pcur]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    this._chk('tfAttrib');
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.pbuf[this.pcur ^ 1]);
    this._chk('tfBindBase');
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    this._chk('tfBegin');
    gl.drawArrays(gl.POINTS, 0, this.particles);
    this._chk('tfDraw');
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    this._chk('postTF');
    this.pcur ^= 1;
  }

  render() {
    const gl = this.gl;
    // splat particles into fluid buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboFluid.fbo);
    gl.viewport(0, 0, this.fluidW, this.fluidH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.pSplat);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vel[this.cur]);
    gl.uniform1i(U(gl, this.pSplat, 'uVel'), 0);
    gl.uniform2f(U(gl, this.pSplat, 'uCanvas'), this.W, this.H);
    gl.uniform2f(U(gl, this.pSplat, 'uCell'), this.cell[0], this.cell[1]);
    gl.uniform1f(U(gl, this.pSplat, 'uPointSize'), this.pointSize);
    gl.uniform1f(U(gl, this.pSplat, 'uFluidScale'), this.fluidW / this.W);
    gl.uniform1f(U(gl, this.pSplat, 'uDrainY'), this.layout.drainY);
    gl.bindVertexArray(this.vaoPart);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf[this.pcur]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.drawArrays(gl.POINTS, 0, this.particles);
    this._chk('splat');
    // count drained particles into 1x1
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCount.fbo);
    gl.viewport(0, 0, 1, 1);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.pCount);
    gl.uniform2f(U(gl, this.pCount, 'uCanvas'), this.W, this.H);
    gl.uniform1f(U(gl, this.pCount, 'uDrainY'), this.layout.drainY);
    gl.drawArrays(gl.POINTS, 0, this.particles);
    gl.disable(gl.BLEND);

    // shade to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.W, this.H);
    gl.useProgram(this.pShade);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fluidTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
    gl.uniform1i(U(gl, this.pShade, 'uFluid'), 0);
    gl.uniform1i(U(gl, this.pShade, 'uBg'), 1);
    gl.uniform2f(U(gl, this.pShade, 'uRes'), this.W, this.H);
    gl.uniform2f(U(gl, this.pShade, 'uFluidRes'), this.fluidW, this.fluidH);
    gl.uniform1f(U(gl, this.pShade, 'uTime'), this.time);
    gl.uniform1f(U(gl, this.pShade, 'uGlow'), this.glow);
    gl.uniform3f(U(gl, this.pShade, 'uTint'), 0.12, 0.50, 0.72);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this._chk('shade');
  }

  readback(dt) {
    if (!this.rbOK) return;
    const gl = this.gl;
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboCount.fbo);
      if (!this._rbHalf) {
        try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, this._rbBuf); }
        catch (e) {
          this._rbHalf = new Uint16Array(4);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, this._rbHalf);
          for (let i = 0; i < 4; i++) this._rbBuf[i] = halfToFloat(this._rbHalf[i]);
        }
      } else {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, this._rbHalf);
        for (let i = 0; i < 4; i++) this._rbBuf[i] = halfToFloat(this._rbHalf[i]);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    } catch (err) {
      this.rbOK = false;
      return;
    }
    this._chk('readback');
    const count = this._rbBuf[0] / 0.001;
    this.flow = count;
    if (!this.solved && count > Math.max(1500, this.particles * 0.0025)) {
      this.solved = true;
      this.glow = 1;
      this.onSolved();
    }
  }

  step(dt) {
    const h = dt / this.substeps;
    for (let i = 0; i < this.substeps; i++) {
      this.gridSubstep(h);
      this.particleAdvect(h);
    }
    this.time += dt;
    this.glow = Math.max(0, this.glow - dt * 0.35);
  }

  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      if (this.running) {
        if (this.warp > 1) { for (let i = 0; i < this.warp; i++) this.step(1 / 60); }
        else this.step(dt);
      }
      this.render();
      this._fps += (1 / Math.max(dt, 1e-4) - this._fps) * 0.05;
      this.frame++;
      if (this.frame % 12 === 0) this.readback(this.warp > 1 ? this.warp / 60 : dt);
      this.onFrame({ fps: this._fps, flow: this.flow, time: this.time, solved: this.solved, particles: this.particles });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
