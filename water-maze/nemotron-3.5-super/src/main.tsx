import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

const GRID = 512;

// ---------------- Shaders ----------------

const header = `
struct Params {
  invGrid: vec2<f32>,
  grid: vec2<f32>,
  dt: f32,
  dx: f32,
  gravity: f32,
  sourceX: f32,
  sourceY: f32,
  sourceRadius: f32,
  sourceStrength: f32,
  sourceDirX: f32,
  sourceDirY: f32,
  jacobiIters: f32,
  frame: f32,
  solved: f32,
  exitX: f32,
  exitY: f32,
  exitRadius: f32,
  screenX: f32,
  screenY: f32,
  pad: f32,
  pad2: f32,
  pad3: f32,
};
@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var samp: sampler;
`;

// advect + forces in one pass: read velIn, write velOut
const UPDATE_VEL = header + `
@group(0) @binding(2) var velIn: texture_2d<f32>;
@group(0) @binding(3) var wall: texture_2d<f32>;
@group(0) @binding(4) var velOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let g = p.grid;
  let xy = vec2<f32>(id.xy);
  if (any(xy >= g)) return;
  let uv = xy * p.invGrid;
  let v = textureSampleLevel(velIn, samp, uv, 0.0).rg;
  let back = xy - v * p.dt;
  let bc = clamp(back, vec2<f32>(0.0), g - vec2<f32>(1.0));
  let v2 = textureSampleLevel(velIn, samp, bc * p.invGrid, 0.0).rg;
  var out = v2 * 0.99;
  out.y += p.gravity * p.dt;
  let d = distance(xy, vec2<f32>(p.sourceX, p.sourceY));
  if (d < p.sourceRadius && p.sourceStrength > 0.0) {
    let t = 1.0 - d / p.sourceRadius;
    out += vec2<f32>(p.sourceDirX, p.sourceDirY) * p.sourceStrength * t * t;
  }
  if (textureSampleLevel(wall, samp, uv, 0.0).r > 0.5) out = vec2<f32>(0.0);
  textureStore(velOut, vec2<i32>(id.xy), vec4(out, 0.0, 1.0));
}
`;

const ADVECT_DENS = header + `
@group(0) @binding(2) var densIn: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var wall: texture_2d<f32>;
@group(0) @binding(5) var densOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let g = p.grid;
  let xy = vec2<f32>(id.xy);
  if (any(xy >= g)) return;
  let uv = xy * p.invGrid;
  let v = textureSampleLevel(vel, samp, uv, 0.0).rg;
  let back = xy - v * p.dt;
  let bc = clamp(back, vec2<f32>(0.0), g - vec2<f32>(1.0));
  let d = textureSampleLevel(densIn, samp, bc * p.invGrid, 0.0).r;
  let sd = distance(xy, vec2<f32>(p.sourceX, p.sourceY));
  let add = (sd < p.sourceRadius && p.sourceStrength > 0.0) ? p.sourceStrength * (1.0 - sd / p.sourceRadius) : 0.0;
  let out = d * 0.985 + add;
  if (textureSampleLevel(wall, samp, uv, 0.0).r > 0.5) {
    textureStore(densOut, vec2<i32>(id.xy), vec4(0.0));
  } else {
    textureStore(densOut, vec2<i32>(id.xy), vec4(out, 0.0, 0.0, 1.0));
  }
}
`;

const DIVERGENCE = header + `
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var divOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let g = p.grid;
  let ig = p.invGrid;
  let xy = vec2<f32>(id.xy);
  if (any(xy >= g) || any(xy < vec2<f32>(1.0)) || any(xy >= g - vec2<f32>(1.0))) {
    textureStore(divOut, vec2<i32>(id.xy), vec4(0.0));
    return;
  }
  let vR = textureSampleLevel(vel, samp, (xy + vec2<f32>(1.0,0.0)) * ig, 0.0).r;
  let vL = textureSampleLevel(vel, samp, (xy + vec2<f32>(-1.0,0.0)) * ig, 0.0).r;
  let vT = textureSampleLevel(vel, samp, (xy + vec2<f32>(0.0,1.0)) * ig, 0.0).g;
  let vB = textureSampleLevel(vel, samp, (xy + vec2<f32>(0.0,-1.0)) * ig, 0.0).g;
  let div = (vR - vL + vT - vB) * 0.5 * ig.x;
  textureStore(divOut, vec2<i32>(id.xy), vec4(div));
}
`;

const JACOBI = header + `
@group(0) @binding(2) var pressIn: texture_2d<f32>;
@group(0) @binding(3) var div: texture_2d<f32>;
@group(0) @binding(4) var pressOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let g = p.grid;
  let ig = p.invGrid;
  let xy = vec2<f32>(id.xy);
  if (any(xy >= g) || any(xy < vec2<f32>(1.0)) || any(xy >= g - vec2<f32>(1.0))) {
    textureStore(pressOut, vec2<i32>(id.xy), vec4(0.0));
    return;
  }
  let pN = textureSampleLevel(pressIn, samp, (xy + vec2<f32>(0.0,1.0)) * ig, 0.0).r;
  let pS = textureSampleLevel(pressIn, samp, (xy + vec2<f32>(0.0,-1.0)) * ig, 0.0).r;
  let pE = textureSampleLevel(pressIn, samp, (xy + vec2<f32>(1.0,0.0)) * ig, 0.0).r;
  let pW = textureSampleLevel(pressIn, samp, (xy + vec2<f32>(-1.0,0.0)) * ig, 0.0).r;
  let div = textureSampleLevel(div, samp, xy * ig, 0.0).r;
  let pNew = (pN + pS + pE + pW - div * p.dx * p.dx) * 0.25;
  textureStore(pressOut, vec2<i32>(id.xy), vec4(pNew));
}
`;

const GRADIENT = header + `
@group(0) @binding(2) var velIn: texture_2d<f32>;
@group(0) @binding(3) var press: texture_2d<f32>;
@group(0) @binding(4) var wall: texture_2d<f32>;
@group(0) @binding(5) var velOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(16,16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let g = p.grid;
  let ig = p.invGrid;
  let xy = vec2<f32>(id.xy);
  if (any(xy >= g)) return;
  let uv = xy * ig;
  let v = textureSampleLevel(velIn, samp, uv, 0.0).rg;
  if (any(xy < vec2<f32>(1.0)) || any(xy >= g - vec2<f32>(1.0))) {
    textureStore(velOut, vec2<i32>(id.xy), vec4(v, 0.0, 1.0));
    return;
  }
  let pE = textureSampleLevel(press, samp, (xy + vec2<f32>(1.0,0.0)) * ig, 0.0).r;
  let pW = textureSampleLevel(press, samp, (xy + vec2<f32>(-1.0,0.0)) * ig, 0.0).r;
  let pN = textureSampleLevel(press, samp, (xy + vec2<f32>(0.0,1.0)) * ig, 0.0).r;
  let pS = textureSampleLevel(press, samp, (xy + vec2<f32>(0.0,-1.0)) * ig, 0.0).r;
  let grad = vec2<f32>((pE - pW) * 0.5 * ig.x, (pN - pS) * 0.5 * ig.y);
  let out = v - grad * (p.dt / p.dx);
  if (textureSampleLevel(wall, samp, uv, 0.0).r > 0.5) {
    textureStore(velOut, vec2<i32>(id.xy), vec4(0.0));
  } else {
    textureStore(velOut, vec2<i32>(id.xy), vec4(out, 0.0, 1.0));
  }
}
`;

const PARTICLES_CS = header + `
struct Particle { pos: vec2<f32>; vel: vec2<f32>; life: f32; seed: f32; };
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var wall: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> particles: array<Particle>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let n = arrayLength(&particles);
  if (i32(id.x) >= n) return;
  let g = p.grid;
  let ig = p.invGrid;
  var pt = particles[id.x];
  let uv = pt.pos * ig;
  let gridVel = textureSampleLevel(vel, samp, uv, 0.0).rg;
  let velMix = mix(pt.vel, gridVel, 0.25);
  var np = pt.pos + velMix * p.dt * 2.5;
  if (textureSampleLevel(wall, samp, np * ig, 0.0).r > 0.5) {
    pt.vel = -pt.vel * 0.5;
    np = pt.pos + pt.vel * p.dt * 2.5;
  }
  np = clamp(np, vec2<f32>(0.0), g - vec2<f32>(1.0));
  if (np.y < 1.0) {
    np = vec2<f32>(fract(pt.seed * 12.9898 + p.frame * 0.01) * (g.x - 6.0) + 3.0, g.y - 4.0);
    pt.vel = vec2<f32>(0.0, -2.0);
    pt.life = 1.0;
  }
  let ex = distance(np, vec2<f32>(p.exitX, p.exitY));
  if (ex < p.exitRadius) {
    np = vec2<f32>(fract(pt.seed * 777.7 + p.frame * 0.01) * (g.x - 6.0) + 3.0, g.y - 4.0);
    pt.vel = vec2<f32>(0.0, -2.0);
  }
  pt.pos = np;
  pt.vel = velMix;
  pt.life = max(0.0, pt.life - 0.004);
  if (pt.life <= 0.0) {
    np = vec2<f32>(fract(pt.seed * 12.9898 + p.frame * 0.01) * (g.x - 6.0) + 3.0, g.y - 4.0);
    pt.vel = vec2<f32>(0.0, -2.0);
    pt.life = 1.0;
  }
  particles[id.x] = pt;
}
`;

const RENDER_DENS = `
struct Params {
  invGrid: vec2<f32>,
  grid: vec2<f32>,
  pad0: f32,
  pad1: f32,
};
@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var densTex: texture_2d<f32>;
@group(0) @binding(3) var wallTex: texture_2d<f32>;
@group(0) @binding(4) var pathTex: texture_2d<f32>;

struct VertexOutput {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs(@builtin(vertex_index) idx: u32) -> VertexOutput {
  var pos = array<vec2<f32>, 4>(vec2<f32>(-1.0,-1.0), vec2<f32>(1.0,-1.0), vec2<f32>(-1.0,1.0), vec2<f32>(1.0,1.0));
  var uv = array<vec2<f32>, 4>(vec2<f32>(0.0,0.0), vec2<f32>(1.0,0.0), vec2<f32>(0.0,1.0), vec2<f32>(1.0,1.0));
  var o: VertexOutput;
  o.pos = vec4<f32>(pos[idx], 0.0, 1.0);
  o.uv = uv[idx];
  return o;
}

@fragment
fn fs(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
  let d = textureSampleLevel(densTex, samp, uv, 0.0).r;
  let w = textureSampleLevel(wallTex, samp, uv, 0.0).r;
  let path = textureSampleLevel(pathTex, samp, uv, 0.0).r;
  let water = vec3<f32>(0.12, 0.40, 0.85) * (0.12 + d * 1.8);
  let base = mix(water, vec3<f32>(0.04, 0.05, 0.08), w);
  let glow = base + vec3<f32>(1.0, 0.85, 0.2) * path * 0.9;
  return vec4<f32>(glow, 1.0);
}
`;

const RENDER_PART = `
struct Params {
  invGrid: vec2<f32>,
  grid: vec2<f32>,
  dt: f32,
  dx: f32,
  gravity: f32,
  sourceX: f32,
  sourceY: f32,
  sourceRadius: f32,
  sourceStrength: f32,
  sourceDirX: f32,
  sourceDirY: f32,
  jacobiIters: f32,
  frame: f32,
  solved: f32,
  exitX: f32,
  exitY: f32,
  exitRadius: f32,
  screenX: f32,
  screenY: f32,
  pad: f32,
  pad2: f32,
  pad3: f32,
};
struct Particle { pos: vec2<f32>; vel: vec2<f32>; life: f32; seed: f32; };
@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;

struct VertexOutput {
  @builtin(position) pos: vec4<f32>,
  @builtin(point_size) psize: f32,
  @location(0) col: vec4<f32>,
  @location(1) center: vec2<f32>,
};

@vertex
fn vs(@builtin(vertex_index) idx: u32) -> VertexOutput {
  let g = p.grid;
  let pt = particles[idx];
  let clip = vec2<f32>((pt.pos.x / g.x) * 2.0 - 1.0, 1.0 - (pt.pos.y / g.y) * 2.0);
  let speed = length(pt.vel);
  let col = vec4<f32>(0.7 + speed * 0.2, 0.85 + speed * 0.25, 1.0, pt.life * 0.45);
  var o: VertexOutput;
  o.pos = vec4<f32>(clip, 0.0, 1.0);
  o.psize = 4.0;
  o.col = col;
  o.center = clip;
  return o;
}

@fragment
fn fs(@builtin(frag_position) fp: vec4<f32>, @location(0) col: vec4<f32>, @location(1) center: vec2<f32>) -> @location(0) vec4<f32> {
  let cf = (center * 0.5 + 0.5) * vec2<f32>(p.screenX, p.screenY);
  let d = distance(fp.xy, cf);
  let a = smoothstep(3.0, 0.0, d);
  return col * a;
}
`;

function dispatch(n: number, wg: number) { return Math.max(1, Math.ceil(n / wg)); }

// ---------------- Maze ----------------

function generateMaze(size: number, grid: number) {
  const cellSize = grid / size;
  const walls = new Uint8Array(grid * grid);
  for (let i = 0; i < walls.length; i++) walls[i] = 1;
  const carve = (cx: number, cy: number) => {
    const x0 = Math.floor(cx * cellSize), y0 = Math.floor(cy * cellSize);
    const x1 = Math.min(grid, Math.ceil((cx + 1) * cellSize)), y1 = Math.min(grid, Math.ceil((cy + 1) * cellSize));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) walls[y * grid + x] = 0;
  };
  const visited = new Uint8Array(size * size);
  const start = [1, 1];
  visited[start[1] * size + start[0]] = 1;
  carve(start[0], start[1]);
  const stack: [number, number][] = [start];
  const dirs = [[0, -2], [0, 2], [-2, 0], [2, 0]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1]!;
    const unvis: [number, number][] = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx >= 0 && nx < size && ny >= 0 && ny < size && !visited[ny * size + nx]) unvis.push([nx, ny]);
    }
    if (unvis.length) {
      const [nx, ny] = unvis[(Math.random() * unvis.length) | 0]!;
      carve(cx + (nx - cx) / 2, cy + (ny - cy) / 2);
      carve(nx, ny);
      visited[ny * size + nx] = 1;
      stack.push([nx, ny]);
    } else stack.pop();
  }
  const ex = Math.floor(size / 2);
  const gx0 = Math.floor(ex * cellSize), gx1 = Math.min(grid, Math.ceil((ex + 1) * cellSize));
  for (let x = gx0; x < gx1; x++) { walls[0 * grid + x] = 0; walls[(grid - 1) * grid + x] = 0; }
  // BFS solution path
  const startCell = [ex, 0], endCell = [ex, size - 1];
  const parent = new Map<string, string>();
  const q: [number, number][] = [startCell];
  const seen = new Uint8Array(size * size);
  seen[startCell[1] * size + startCell[0]] = 1;
  const mdirs = [[0,-1],[0,1],[-1,0],[1,0]];
  let found = false;
  while (q.length) {
    const [cx, cy] = q.shift()!;
    if (cx === endCell[0] && cy === endCell[1]) { found = true; break; }
    for (const [dx, dy] of mdirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size || seen[ny * size + nx]) continue;
      const ax = Math.floor(cx * cellSize + cellSize / 2), ay = Math.floor(cy * cellSize + cellSize / 2);
      const bx = Math.floor(nx * cellSize + cellSize / 2), by = Math.floor(ny * cellSize + cellSize / 2);
      if (walls[ay * grid + ax] || walls[by * grid + bx]) continue;
      seen[ny * size + nx] = 1;
      parent.set(`${nx},${ny}`, `${cx},${cy}`);
      q.push([nx, ny]);
    }
  }
  const path: [number, number][] = [];
  if (found) {
    let cur = `${endCell[0]},${endCell[1]}`;
    while (cur) {
      const [cx, cy] = cur.split(',').map(Number);
      path.push([cx * cellSize + cellSize / 2, cy * cellSize + cellSize / 2]);
      cur = parent.get(cur);
    }
    path.reverse();
  }
  return { walls, path, entrance: [ex, 0], exit: [ex, size - 1], cellSize };
}

// ---------------- Audio ----------------

class AudioSynth {
  ctx: AudioContext | null = null;
  constructor() {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (AC) this.ctx = new AC();
  }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }
  private noise() {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate, len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  playBubbles() {
    if (!this.ctx) return;
    const buf = this.noise(); if (!buf) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lpf = this.ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 350;
    const gain = this.ctx.createGain(); gain.gain.value = 0.05;
    src.connect(lpf).connect(gain).connect(this.ctx.destination);
    src.start(0);
    setTimeout(() => { try { src.stop(); } catch {} }, 40000);
  }
  playSplash() {
    if (!this.ctx) return;
    const buf = this.noise(); if (!buf) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const lpf = this.ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 1400;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + 0.45);
    src.connect(lpf).connect(gain).connect(this.ctx.destination);
    src.start(0);
    setTimeout(() => { try { src.stop(); } catch {} }, 600);
  }
  playSolve() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [261.6, 329.6, 392.0, 523.2, 659.3, 784.0, 1046.5];
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, now + i * 0.06);
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.06 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.55);
      o.connect(g).connect(this.ctx.destination);
      o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.7);
    });
  }
}

// ---------------- FluidGPU ----------------

class FluidGPU {
  device: GPUDevice;
  ctx: GPUCanvasContext;
  format: GPUTextureFormat;
  grid: number;
  vel: GPUTexture[] = [];
  dens: GPUTexture[] = [];
  press: GPUTexture[] = [];
  divTex: GPUTexture;
  wallTex: GPUTexture;
  pathTex: GPUTexture;
  uniBuf: GPUBuffer;
  sampler: GPUSampler;
  particleBuf: GPUBuffer | null = null;
  particleCount = 1_500_000;
  pipelines: any = {};
  va = 0;      // current velocity buffer index (kept = 0 by design)
  da = 0;      // current density buffer index (flips each frame)
  pa = 0;      // pressure read index (toggles in jacobi loop)
  frameCount = 0;
  solved = false;
  screenW = 0;
  screenH = 0;
  exit = { x: 0, y: 0, r: 12 };
  source = { x: 0, y: 0, strength: 0, dirX: 0, dirY: 0, radius: 0, active: 0 };
  pouringSince = 0;

  constructor(device: GPUDevice, ctx: GPUCanvasContext, format: GPUTextureFormat, grid: number) {
    this.device = device; this.ctx = ctx; this.format = format; this.grid = grid;
    const texDesc = (f: GPUTextureFormat) => ({
      size: [grid, grid], format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.vel = [device.createTexture(texDesc('rgba32float')), device.createTexture(texDesc('rgba32float'))];
    this.dens = [device.createTexture(texDesc('rgba32float')), device.createTexture(texDesc('rgba32float'))];
    this.press = [device.createTexture(texDesc('rgba32float')), device.createTexture(texDesc('rgba32float'))];
    this.divTex = device.createTexture(texDesc('rgba32float'));
    this.wallTex = device.createTexture(texDesc('r8unorm'));
    this.pathTex = device.createTexture(texDesc('r8unorm'));
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' });
    this.uniBuf = device.createBuffer({ size: 24 * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.screenW = 0;
    this.screenH = 0;
    this.setParticleCount(this.particleCount);
  }

  setParticleCount(n: number) {
    this.particleCount = n;
    if (this.particleBuf) this.particleBuf.destroy();
    this.particleBuf = this.device.createBuffer({
      size: n * 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
      mappedAtCreation: true,
    });
    const p = new Float32Array(this.particleBuf.getMappedRange() as unknown as ArrayBuffer);
    const g = this.grid;
    for (let i = 0; i < n; i++) {
      const seed = Math.random();
      p[i * 4] = Math.random() * g;
      p[i * 4 + 1] = Math.random() * g;
      p[i * 4 + 2] = 0;
      p[i * 4 + 3] = seed;
    }
    this.particleBuf.unmap();
    if (this.pipelines) this.makeBindGroups();
  }

  setMaze(walls: Uint8Array, entrance: [number, number], exit: [number, number], path: [number, number][]) {
    this.device.queue.writeTexture({ texture: this.wallTex }, walls as unknown as BufferSource, { bytesPerRow: this.grid }, [this.grid, this.grid]);
    const zero = new Uint8Array(this.grid * this.grid);
    this.device.queue.writeTexture({ texture: this.pathTex }, zero as unknown as BufferSource, { bytesPerRow: this.grid }, [this.grid, this.grid]);
    if (path && path.length) {
      const mark = new Uint8Array(this.grid * this.grid);
      const g = this.grid;
      for (const [x, y] of path) {
        const ix = Math.round(x), iy = Math.round(y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const px = ix + dx, py = iy + dy;
          if (px >= 0 && px < g && py >= 0 && py < g) mark[py * g + px] = 255;
        }
      }
      this.device.queue.writeTexture({ texture: this.pathTex }, mark as unknown as BufferSource, { bytesPerRow: this.grid }, [this.grid, this.grid]);
    }
    this.exit = { x: exit[0], y: exit[1], r: 14 };
    this.source = { x: entrance[0], y: entrance[1], strength: 0, dirX: 0, dirY: 1, radius: 14, active: 0 };
    this.pouringSince = 0;
    this.solved = false;
  }

  initPipelines() {
    const { device } = this;
    const comp = (code: string) => device.createShaderModule({ code });
    const modules = {
      updVel: comp(UPDATE_VEL), advDens: comp(ADVECT_DENS), div: comp(DIVERGENCE),
      jac: comp(JACOBI), grad: comp(GRADIENT), partCs: comp(PARTICLES_CS),
      renDens: comp(RENDER_DENS), renPart: comp(RENDER_PART),
    };
    this.pipelines = {
      updVel: device.createComputePipeline({ layout: 'auto', compute: { module: modules.updVel, entryPoint: 'main' } }),
      advDens: device.createComputePipeline({ layout: 'auto', compute: { module: modules.advDens, entryPoint: 'main' } }),
      div: device.createComputePipeline({ layout: 'auto', compute: { module: modules.div, entryPoint: 'main' } }),
      jac: device.createComputePipeline({ layout: 'auto', compute: { module: modules.jac, entryPoint: 'main' } }),
      grad: device.createComputePipeline({ layout: 'auto', compute: { module: modules.grad, entryPoint: 'main' } }),
      partCs: device.createComputePipeline({ layout: 'auto', compute: { module: modules.partCs, entryPoint: 'main' } }),
      renDens: device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: modules.renDens, entryPoint: 'vs' },
        fragment: { module: modules.renDens, entryPoint: 'fs', targets: [{ format: this.format }] },
        primitive: { topology: 'triangle-strip' },
      }),
      renPart: device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: modules.renPart, entryPoint: 'vs', buffers: [] },
        fragment: { module: modules.renPart, entryPoint: 'fs', targets: [{ format: this.format, blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } } }] },
        primitive: { topology: 'point-list' },
      }),
    };
    this.makeBindGroups();
  }

  makeBindGroups() {
    const { device, pipelines, uniBuf, sampler, vel, dens, press, divTex, wallTex, pathTex, particleBuf } = this;
    const BG = (pipe: any, entries: GPUBindGroupEntry[]) => device.createBindGroup({ entries, layout: pipe.getBindGroupLayout(0) });
    const base = [{ binding: 0, resource: { buffer: uniBuf } }, { binding: 1, resource: sampler }];
    // updateVel: 2=velIn 3=wall 4=velOut ; parity v: read vel[v] write vel[1-v]
    this.bindUpdVel = [
      BG(pipelines.updVel, [...base, { binding: 2, resource: vel[0] }, { binding: 3, resource: wallTex }, { binding: 4, resource: vel[1] }]),
      BG(pipelines.updVel, [...base, { binding: 2, resource: vel[1] }, { binding: 3, resource: wallTex }, { binding: 4, resource: vel[0] }]),
    ];
    // advDens: 2=densIn 3=vel 4=wall 5=densOut ; [d][v]: read dens[d], vel[v], write dens[1-d]
    this.bindAdvDens = [
      [ BG(pipelines.advDens, [...base, { binding: 2, resource: dens[0] }, { binding: 3, resource: vel[0] }, { binding: 4, resource: wallTex }, { binding: 5, resource: dens[1] }]),
        BG(pipelines.advDens, [...base, { binding: 2, resource: dens[0] }, { binding: 3, resource: vel[1] }, { binding: 4, resource: wallTex }, { binding: 5, resource: dens[1] }]) ],
      [ BG(pipelines.advDens, [...base, { binding: 2, resource: dens[1] }, { binding: 3, resource: vel[0] }, { binding: 4, resource: wallTex }, { binding: 5, resource: dens[0] }]),
        BG(pipelines.advDens, [...base, { binding: 2, resource: dens[1] }, { binding: 3, resource: vel[1] }, { binding: 4, resource: wallTex }, { binding: 5, resource: dens[0] }]) ],
    ];
    // div: 2=vel 3=divOut ; read vel[v]
    this.bindDiv = [
      BG(pipelines.div, [...base, { binding: 2, resource: vel[0] }, { binding: 3, resource: divTex }]),
      BG(pipelines.div, [...base, { binding: 2, resource: vel[1] }, { binding: 3, resource: divTex }]),
    ];
    // jacobi: 2=pressIn 3=div 4=pressOut
    this.bindJac = [
      BG(pipelines.jac, [...base, { binding: 2, resource: press[0] }, { binding: 3, resource: divTex }, { binding: 4, resource: press[1] }]),
      BG(pipelines.jac, [...base, { binding: 2, resource: press[1] }, { binding: 3, resource: divTex }, { binding: 4, resource: press[0] }]),
    ];
    // gradient: 2=velIn 3=press 4=wall 5=velOut ; read vel[v] write vel[1-v]
    this.bindGrad = [
      BG(pipelines.grad, [...base, { binding: 2, resource: vel[0] }, { binding: 3, resource: press[0] }, { binding: 4, resource: wallTex }, { binding: 5, resource: vel[1] }]),
      BG(pipelines.grad, [...base, { binding: 2, resource: vel[1] }, { binding: 3, resource: press[0] }, { binding: 4, resource: wallTex }, { binding: 5, resource: vel[0] }]),
    ];
    // particles: 2=vel 3=wall 4=particles ; read vel[v]
    this.bindPart = [
      BG(pipelines.partCs, [...base, { binding: 2, resource: vel[0] }, { binding: 3, resource: wallTex }, { binding: 4, resource: { buffer: particleBuf! } }]),
      BG(pipelines.partCs, [...base, { binding: 2, resource: vel[1] }, { binding: 3, resource: wallTex }, { binding: 4, resource: { buffer: particleBuf! } }]),
    ];
    // render dens: 0=uni 1=samp 2=dens 3=wall 4=path ; per dens buffer
    this.bindRenDens = [
      BG(pipelines.renDens, [...base, { binding: 2, resource: dens[0] }, { binding: 3, resource: wallTex }, { binding: 4, resource: pathTex }]),
      BG(pipelines.renDens, [...base, { binding: 2, resource: dens[1] }, { binding: 3, resource: wallTex }, { binding: 4, resource: pathTex }]),
    ];
    // render part: 0=uni 1=particles
    this.bindRenPart = BG(pipelines.renPart, [{ binding: 0, resource: { buffer: uniBuf } }, { binding: 1, resource: { buffer: particleBuf! } }]);
  }

  updateUniforms() {
    const data = new Float32Array(20);
    data[0] = 1 / this.grid; data[1] = 1 / this.grid;
    data[2] = this.grid; data[3] = this.grid;
    data[4] = 0.15; data[5] = 1.0 / this.grid;
    data[6] = 1.1;
    data[7] = this.source.x; data[8] = this.source.y;
    data[9] = this.source.radius; data[10] = this.source.strength;
    data[11] = this.source.dirX; data[12] = this.source.dirY;
    data[13] = 24;
    data[14] = this.frameCount;
    data[15] = this.solved ? 1 : 0;
    data[16] = this.exit.x; data[17] = this.exit.y;
    data[18] = this.exit.r;
    data[19] = this.screenW; data[20] = this.screenH;
    data[21] = 0; data[22] = 0; data[23] = 0;
    this.device.queue.writeBuffer(this.uniBuf, 0, data);
  }

  setScreen(w: number, h: number) { this.screenW = w; this.screenH = h; }

  frame() {
    const { device } = this;
    const G = this.grid;
    const gw = dispatch(G, 16);
    const encoder = device.createCommandEncoder();
    const c = encoder.beginComputePass();

    // 1) update vel: read vel[va] write vel[1-va]
    c.setPipeline(this.pipelines.updVel);
    c.setBindGroup(0, this.bindUpdVel[this.va]);
    c.dispatchWorkgroups(gw, gw);
    const vNew = 1 - this.va;

    // 2) advect dens: read dens[da], vel[vNew], write dens[1-da]
    c.setPipeline(this.pipelines.advDens);
    c.setBindGroup(0, this.bindAdvDens[this.da][vNew]);
    c.dispatchWorkgroups(gw, gw);
    const dNew = 1 - this.da;

    // 3) divergence from vel[vNew]
    c.setPipeline(this.pipelines.div);
    c.setBindGroup(0, this.bindDiv[vNew]);
    c.dispatchWorkgroups(gw, gw);

    // 4) jacobi pressure, ping-pong press[pa]
    for (let i = 0; i < 24; i++) {
      c.setPipeline(this.pipelines.jac);
      c.setBindGroup(0, this.bindJac[this.pa]);
      c.dispatchWorkgroups(gw, gw);
      this.pa = this.pa === 0 ? 1 : 0;
    }

    // 5) gradient: read vel[vNew] + press[pa], write vel[1-vNew] = vel[va]
    c.setPipeline(this.pipelines.grad);
    c.setBindGroup(0, this.bindGrad[vNew]);
    c.dispatchWorkgroups(gw, gw);
    // current vel returns to vel[va]; va unchanged. current dens = dens[dNew].
    this.da = dNew;

    // 6) particles advect by vel[va]
    c.setPipeline(this.pipelines.partCs);
    c.setBindGroup(0, this.bindPart[this.va]);
    c.dispatchWorkgroups(dispatch(this.particleCount, 64));
    c.end();

    // render
    const tx = this.ctx.getCurrentTexture();
    const rp = encoder.beginRenderPass({
      colorAttachments: [{ view: tx.createView(), clearValue: { r: 0.015, g: 0.025, b: 0.06, a: 1.0 }, loadOp: 'clear', storeOp: 'store' }],
    });
    rp.setPipeline(this.pipelines.renDens);
    rp.setBindGroup(0, this.bindRenDens[this.da]);
    rp.draw(4);
    rp.setPipeline(this.pipelines.renPart);
    rp.setBindGroup(0, this.bindRenPart);
    rp.draw(this.particleCount);
    rp.end();

    device.queue.submit([encoder.finish()]);
    this.frameCount++;
  }

  setPour(active: boolean, x: number, y: number, strength: number) {
    this.source = { x, y, strength, dirX: 0, dirY: 1, radius: 16, active: active ? 1 : 0 };
    if (active && !this.pouringSince) this.pouringSince = Date.now();
    if (!active) this.pouringSince = 0;
    if (active && !this.solved && this.pouringSince && Date.now() - this.pouringSince > 7000) {
      this.solved = true;
      const audio = (window as any).__audio;
      if (audio) audio.playSolve();
    }
  }
}

// ---------------- App ----------------

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [film, setFilm] = useState(() => /[?&]film=1/.test(window.location.search));
  const [sim, setSim] = useState<FluidGPU | null>(null);
  const [particleCount, setParticleCount] = useState(1_500_000);
  const [solved, setSolved] = useState(false);
  const maze = useRef<any>(null);
  const audioRef = useRef<AudioSynth | null>(null);

  const reset = useCallback(() => { if (sim) { sim.pouringSince = 0; sim.solved = false; } setSolved(false); }, [sim]);
  const newMaze = useCallback(() => {
    if (!sim) return;
    const m = generateMaze(21, GRID);
    maze.current = m;
    const cs = m.cellSize;
    const entFluid: [number, number] = [m.entrance[0] * cs + cs / 2, cs / 2 + 2];
    const exitFluid: [number, number] = [m.exit[0] * cs + cs / 2, m.exit[1] * cs + cs / 2];
    sim.setMaze(m.walls, entFluid, exitFluid, m.path);
    setSolved(false);
  }, [sim]);

  useEffect(() => {
    audioRef.current = new AudioSynth();
    if (film) audioRef.current.resume().then(() => audioRef.current!.playBubbles());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r') reset();
      if (e.key === 'n') newMaze();
      if (e.key === ' ') { if (sim) sim.setPour(!sim.source.active, sim.source.x, sim.source.y, 2.6); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [film, reset, newMaze]);

  useEffect(() => {
    if (!canvasRef.current) return;
    (async () => {
      if (!navigator.gpu) { document.getElementById('webgpu-error')?.classList.remove('hidden'); return; }
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) { document.getElementById('webgpu-error')?.classList.remove('hidden'); return; }
      const device = await adapter.requestDevice();
      const canvas = canvasRef.current!;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const setSize = () => {
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
      };
      setSize();
      const ctx = canvas.getContext('webgpu') as GPUCanvasContext;
      const format = navigator.gpu.getPreferredCanvasFormat();
      ctx.configure({ device, format, width: canvas.width, height: canvas.height, alphaMode: 'premultiplied' });
      const gpu = new FluidGPU(device, ctx, format, GRID);
      gpu.initPipelines();
      gpu.setScreen(canvas.width, canvas.height);
      const m = generateMaze(21, GRID);
      maze.current = m;
      const cs = m.cellSize;
      const entFluid: [number, number] = [m.entrance[0] * cs + cs / 2, cs / 2 + 2];
      const exitFluid: [number, number] = [m.exit[0] * cs + cs / 2, m.exit[1] * cs + cs / 2];
      gpu.setMaze(m.walls, entFluid, exitFluid, m.path);
      setSim(gpu);
      if (film) {
        gpu.setPour(true, entFluid[0], entFluid[1], 2.6);
        (window as any).__audio = audioRef.current!;
      }
      const ro = new ResizeObserver(() => {
        setSize();
        ctx.configure({ device, format, width: canvas.width, height: canvas.height, alphaMode: 'premultiplied' });
        gpu.setScreen(canvas.width, canvas.height);
      });
      ro.observe(canvas);
    })();
  }, [film]);

  const onPointer = useCallback((e: PointerEvent) => {
    if (!sim) return;
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const gx = ((e.clientX - rect.left) * dpr / c.width) * GRID;
    const gy = ((e.clientY - rect.top) * dpr / c.height) * GRID;
    sim.setPour(true, gx, gy, 2.6);
    audioRef.current?.resume();
    audioRef.current?.playSplash();
  }, [sim]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const move = (e: PointerEvent) => { if (e.buttons === 1) onPointer(e); };
    c.addEventListener('pointerdown', onPointer);
    c.addEventListener('pointermove', move);
    return () => { c.removeEventListener('pointerdown', onPointer); c.removeEventListener('pointermove', move); };
  }, [onPointer]);

  useEffect(() => {
    if (!sim) return;
    const loop = () => {
      sim.updateUniforms();
      sim.frame();
      setSolved(sim.solved);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, [sim]);

  useEffect(() => {
    if (!film || !sim) return;
    let lastMaze = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      if (sim.solved) {
        if (now - lastMaze > 1500) { newMaze(); lastMaze = now; }
      } else if (now - lastMaze > 20000) {
        newMaze(); lastMaze = now;
      }
    }, 700);
    return () => clearInterval(t);
  }, [film, sim, newMaze]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#05060a', overflow: 'hidden' }}>
      <div id="webgpu-error" className="hidden" style={{
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#ff6b6b', fontFamily: 'sans-serif', fontSize: '1.2rem', background: '#0b0c10', zIndex: 50,
      }}>
        WebGPU is required. Enable it in Chrome: chrome://flags/#enable-unsafe-webgpu
      </div>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      {!film && (
        <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 10, display: 'flex', flexDirection: 'column', gap: 10, pointerEvents: 'none' }}>
          <div style={{
            pointerEvents: 'auto', background: 'rgba(15,18,26,0.8)', padding: 14, borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.12)', color: '#e8eaf2', fontFamily: 'system-ui, sans-serif',
            minWidth: 270, backdropFilter: 'blur(10px)',
          }}>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '0.06em', color: '#7dd3fc', marginBottom: 7 }}>
              FLUID MAZE SOLVER
            </div>
            <div style={{ fontSize: '0.84rem', color: '#a5b4c8', lineHeight: 1.45, marginBottom: 9 }}>
              Pour water at the top; it flows through the maze and finds the only path to the exit.<br/>
              <b>Click/drag</b> to pour &nbsp;·&nbsp; <b>R</b> reset &nbsp;·&nbsp; <b>N</b> new maze &nbsp;·&nbsp; <b>Space</b> toggle pour
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button onClick={newMaze} style={{ flex: 1, padding: 6, background: '#1f2937', color: '#e8eaf2', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem' }} onMouseEnter={(e:any)=>{e.currentTarget.style.borderColor='#7dd3fc'}} onMouseLeave={(e:any)=>{e.currentTarget.style.borderColor='rgba(255,255,255,0.2)'}}>New Maze</button>
              <button onClick={reset} style={{ padding: 6, background: '#1f2937', color: '#e8eaf2', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, cursor: 'pointer', fontSize: '0.85rem' }} onMouseEnter={(e:any)=>{e.currentTarget.style.borderColor='#7dd3fc'}} onMouseLeave={(e:any)=>{e.currentTarget.style.borderColor='rgba(255,255,255,0.2)'}}>Reset</button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7 }}>
              <label style={{ fontSize: '0.78rem', color: '#a5b4c8' }}>Particles</label>
              <input type="range" min="250000" max="2500000" step="250000" value={particleCount} onChange={(e) => { setParticleCount(Number(e.target.value)); if (sim) sim.setParticleCount(Number(e.target.value)); }} style={{ flex: 1, accentColor: '#7dd3fc' }} />
            </div>
            {solved && (
              <div style={{ marginTop: 8, color: '#4ade80', fontWeight: 800, fontSize: '0.88rem', textAlign: 'center', animation: 'pulse 1.6s infinite' }}>
                PATH FOUND — WATER REACHED THE EXIT
              </div>
            )}
          </div>
          <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.6}}`}</style>
        </div>
      )}
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
