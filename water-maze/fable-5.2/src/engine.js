import { Sim } from './gpu/Sim.js';
import { Renderer } from './gpu/Renderer.js';
import { WaterAudio } from './audio/WaterAudio.js';
import { makeMaze, solution, floodEstimate, CUP, MAZE } from './maze.js';

export const SIZES = {
  small: { N: 12, pitch: 64, wander: 0.55 },
  medium: { N: 18, pitch: 48, wander: 0.65 },
  large: { N: 27, pitch: 32, wander: 0.6 },
};
// particles per grid cell; the buffer holds a completely full board
export const DETAIL = { light: 4, normal: 9, heavy: 16 };

const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// The most interesting of a handful: a long route that still needs a sensible amount of water.
function pickMaze(M, N, wander) {
  let best = -1e9, maze;
  for (let k = 0; k < 60; k++) {
    const m = makeMaze({ M, N, seed: 1 + Math.floor(Math.random() * 1e6), wander });
    const f = floodEstimate(m) / m.cells, score = solution(m).length / m.cells - Math.abs(f - 0.24) * 2;
    if (score > best) { best = score; maze = m; }
  }
  return maze;
}

export class Engine {
  constructor(canvas, { film = false, params } = {}) {
    this.canvas = canvas; this.film = film; this.params = params ?? new URLSearchParams();
    this.listeners = new Set();
    this.audio = new WaterAudio();
    this.size = 'medium'; this.detail = 'normal'; this.speed = 1; this.tool = 'pour'; this.auto = film;
    this.tap = false; this.paused = false; this.level = 0; this.maxSub = 3; this.volume = 0.8;
    this.pointer = { x: 0, y: 0, down: false, over: false, vx: 0, vy: 0 };
    this.fixed = Number(this.params.get('fixed')) || 0; // test aid: advance by exactly this much per frame
    this.time = 0; this.phase = 'idle'; this.phaseT = 0;
    this.ui = { ready: false, error: null };
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const f of this.listeners) f(); }

  async init() {
    if (!navigator.gpu) throw new Error('This page needs WebGPU. Any recent desktop Chrome or Edge has it.');
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('No WebGPU adapter was found. Check that hardware acceleration is switched on in the browser settings.');
    const lim = adapter.limits;
    const device = await adapter.requestDevice({
      requiredFeatures: ['timestamp-query'].filter((f) => adapter.features.has(f)),
      requiredLimits: {
        maxBufferSize: Math.min(lim.maxBufferSize, 1 << 30),
        maxStorageBufferBindingSize: Math.min(lim.maxStorageBufferBindingSize, 1 << 30),
        maxStorageBuffersPerShaderStage: Math.min(lim.maxStorageBuffersPerShaderStage, 10),
      },
    });
    this.device = device;
    device.lost.then((i) => { if (i.reason !== 'destroyed') { this.ui.error = 'The graphics device was lost. Reload the page to start again.'; this.dead = true; this.emit(); } });
    device.addEventListener('uncapturederror', (e) => console.error('WebGPU:', e.error.message));
    const format = navigator.gpu.getPreferredCanvasFormat();
    this.ctx = this.canvas.getContext('webgpu');
    this.ctx.configure({ device, format, alphaMode: 'opaque' });
    this.renderer = new Renderer(device, format);
    await Promise.all([Sim.prepare(device), this.renderer.ready]);
    if (this.dead) return;
    this.maxCap = Math.floor(device.limits.maxStorageBufferBindingSize / 16);
    this.resize();
    this.newMaze(this.film ? FILM_SEED : undefined);
    this.ui.ready = true;
    this.emit();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    let w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    const k = Math.min(1, 2560 / w) * (this.level >= 2 ? 0.75 : 1);
    w = Math.max(64, Math.round(w * k)); h = Math.max(64, Math.round(h * k));
    if (w === this.canvas.width && h === this.canvas.height && this.renderer.W) return;
    this.canvas.width = w; this.canvas.height = h; this.px = w / this.canvas.clientWidth;
    this.renderer.resize(w, h);
  }

  // ---- board ------------------------------------------------------------------------------------------------
  newMaze(seed) {
    const { N, pitch, wander } = SIZES[this.size];
    const aspect = clamp(this.canvas.width / this.canvas.height, 0.6, 3);
    const M = Math.max(8, Math.round(aspect * N));
    const ppc = DETAIL[this.detail];
    if (!this.sim || this.sim.M !== M || this.sim.N !== N || this.sim.pitch !== pitch || this.sim.ppc !== ppc) {
      this.sim?.destroy();
      const open = (M - 2) * (N - 1) * pitch * pitch * 0.82;
      const cap = Math.min(this.maxCap, Math.ceil((open * ppc * 1.1) / 65536) * 65536);
      this.sim = new Sim(this.device, { M, N, pitch, ppc, cap });
      this.renderer.attach(this.sim);
    } else this.sim.clearWater();
    this.applyLevel();
    const maze = seed !== undefined ? makeMaze({ M, N, seed, wander }) : pickMaze(M, N, wander);
    this.setMaze(maze);
    this.heights = new Float32Array(M * N * 4);
    this.targets = new Float32Array(M * N * 4);
    this.writeTargets();
    this.heights.set(this.targets);
    this.anim = null;
    this.sim.setWalls(this.heights); this.renderer.wallsDirty = true;
    this.resetRun();
  }

  setMaze(maze) {
    this.maze = maze;
    this.sim.setProgram(Sim.compileFor(maze));
  }

  resetRun() {
    const n = this.maze.M * this.maze.N;
    this.wet = new Uint8Array(n); this.wetCount = 0; this.runT = 0; this.pouredAt = null; this.solvedAt = null;
    this.drained0 = this.sim.stats.drained; this.hot0 = this.sim.stats.hot;
    this.phase = 'search'; this.phaseT = 0; this.drainRate = 0; this.lastDrained = this.drained0;
    this.skipStats = 4; // measurements of the old water are still in flight
  }

  clearWater() { this.sim.clearWater(); this.resetRun(); this.emit(); }

  writeTargets() {
    const { M, N, right, down, open, sky } = this.maze, t = this.targets;
    for (let i = 0; i < M * N; i++) { t[i * 4] = right[i]; t[i * 4 + 1] = down[i]; t[i * 4 + 2] = open[i]; t[i * 4 + 3] = i < M ? sky[i] : 0; }
  }

  // Walls move as a ripple that starts at (cx, cy), in maze cells.
  animate(cx, cy, { speed = 26, time = 0.55, done } = {}) {
    this.anim = { t: 0, cx, cy, speed, time, from: this.heights.slice(), done };
    this.sim.setProgram(null);
  }

  dropWalls() {
    if (this.phase === 'drop' || this.phase === 'flush') return;
    const { M, N, open, outX, y1 } = this.maze, t = this.targets;
    for (let c = 0; c < M * N; c++) {          // everything that stands between two carved cells
      if (!open[c]) continue;
      if ((c % M) + 1 < M && open[c + 1]) t[c * 4] = 0;
      if (c + M < M * N && open[c + M]) t[c * 4 + 1] = 0;
    }
    t[(outX + y1 * M) * 4 + 1] = 1;            // and a plug in the exit: the wave should stay in the tank
    this.animate(outX, y1, { speed: 34, time: 0.5 });
    this.audio.wallsDown();
    this.setPhase('drop');
  }

  // Open the whole floor, let the water fall out, then raise the next maze.
  flush() {
    if (this.phase === 'flush') return;
    if (this.phase !== 'drop') this.dropWalls();
    const { M, N, x0, x1, y1 } = this.maze, t = this.targets;
    for (let i = x0; i <= x1; i++) { t[(i + y1 * M) * 4 + 1] = 0; const c = (i + (N - 1) * M) * 4; t[c + 2] = 1; t[c + 1] = 0; if (i < x1) t[c] = 0; }
    this.animate(M / 2, N, { speed: 40, time: 0.45 });
    this.setPhase('flush');
  }

  raise() {
    const { M, N } = this.maze, maze = pickMaze(M, N, SIZES[this.size].wander);
    this.maze = maze;
    this.writeTargets();
    this.resetRun();
    this.setPhase('rise');
    this.audio.wallsUp();
    const rise = maze;
    this.animate(maze.inX, 0, { speed: 24, time: 0.6, done: () => { if (this.maze === rise) { this.setMaze(rise); this.setPhase('search'); } } });
  }

  setPhase(p) { this.phase = p; this.phaseT = 0; this.emit(); }

  stepWalls(dt) {
    const a = this.anim;
    if (!a) return;
    a.t += dt;
    const { M, N } = this.maze, h = this.heights, g = this.targets;
    let busy = false;
    for (let c = 0; c < M * N; c++) {
      const d = Math.hypot((c % M) - a.cx, ((c / M) | 0) - a.cy) / a.speed;
      const k = clamp((a.t - d) / a.time), e = ease(k);
      if (k < 1) busy = true;
      for (let q = 0; q < 4; q++) h[c * 4 + q] = a.from[c * 4 + q] + (g[c * 4 + q] - a.from[c * 4 + q]) * e;
    }
    this.sim.setWalls(h); this.renderer.wallsDirty = true;
    if (!busy) { this.anim = null; a.done?.(); }
  }

  // ---- input --------------------------------------------------------------------------------------------------
  pointerAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return this.renderer.toGrid((clientX - r.left) * this.px, (clientY - r.top) * this.px);
  }
  move(clientX, clientY) {
    const [x, y] = this.pointerAt(clientX, clientY), p = this.pointer, now = performance.now();
    const dt = Math.max(4, now - (p.t ?? now - 16)) / 1000;
    p.vx += ((x - p.x) / dt - p.vx) * 0.5; p.vy += ((y - p.y) / dt - p.vy) * 0.5;
    p.x = x; p.y = y; p.t = now; p.over = true;
    this.hover = this.tool === 'walls' ? this.wallAt(x, y) : null;
  }
  press(clientX, clientY) {
    this.audio.start();
    this.move(clientX, clientY);
    this.pointer.down = true; this.pointer.vx = this.pointer.vy = 0;
    if (this.tool === 'walls' && this.hover) this.toggleWall(this.hover);
  }
  release() { this.pointer.down = false; }

  wallAt(x, y) {
    if (this.phase !== 'search' && this.phase !== 'solved') return null;
    const { M, N, kind } = this.maze, p = this.sim.pitch;
    const u = x / p, v = y / p, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
    const o = [[fx, i - 1, j, 0], [1 - fx, i, j, 0], [fy, i, j - 1, 1], [1 - fy, i, j, 1]].sort((a, b) => a[0] - b[0])[0];
    const [, a, b, dir] = o;
    if (o[0] > 0.34) return null;
    const c = a + b * M, e = c + (dir ? M : 1), ok = (k) => k === MAZE || k === CUP;
    if (a < 0 || b < 0 || b >= N - 1 || !ok(kind[c]) || !ok(kind[e]) || (kind[c] === CUP && kind[e] === CUP)) return null;
    return { i: a, j: b, dir, c: a + b * M };
  }
  toggleWall(w) {
    const list = w.dir === 0 ? this.maze.right : this.maze.down;
    list[w.c] = list[w.c] ? 0 : 1;
    this.targets[w.c * 4 + w.dir] = list[w.c];
    this.sim.setProgram(Sim.compileFor(this.maze));
    this.anim = { t: 0, cx: w.i, cy: w.j, speed: 1e9, time: 0.22, from: this.heights.slice() };
    this.audio.click(w.i / this.maze.M);
    this.emit();
  }

  setTool(t) { this.tool = t; this.hover = null; this.emit(); }
  setTap(v) { this.tap = v; this.audio.start(); this.emit(); }
  setSpeed(v) { this.speed = v; this.emit(); }
  setVolume(v) { this.volume = v; this.audio.setVolume(v); this.audio.start(); this.emit(); }
  setSize(s) { this.size = s; this.newMaze(); this.emit(); }
  setDetail(s) { this.detail = s; this.newMaze(this.maze.seed); this.emit(); }

  // ---- the hand that plays it ------------------------------------------------------------------------------------
  direct() {
    const T = this.phaseT;
    if (this.phase === 'search') this.tap = T > (this.time < 2 ? 0.5 : 0.2);
    else if (this.phase === 'solved') { if (T > 30 || (this.film && T > 23) || this.sim.stats.hot - this.hot0 > 90000 * (this.sim.ppc / 9)) this.dropWalls(); }
    else if (this.phase === 'drop') { this.tap = false; if (T > (this.film ? 14 : 9.5)) this.flush(); }
    else if (this.phase === 'flush') { this.tap = false; if (T > 2.4) { this.sim.clearWater(); this.raise(); } }
  }

  cupLevel() {
    const { M, c0, c1 } = this.maze, q = this.sim.stats.cells; let b = 0;
    for (let i = c0; i <= c1; i++) b += q[i] + q[i + M];
    return b / (2 * (c1 - c0 + 1));
  }

  pour() {
    const e = this.sim.emitter, m = this.maze, pitch = this.sim.pitch, p = this.pointer;
    e.on = false; e.ink = this.ink();
    if (this.phase === 'flush' || this.phase === 'rise') this.valve = 0;
    else if (p.down && this.tool === 'pour') {
      e.on = true; e.x = clamp(p.x, pitch * 1.2, this.sim.nx - pitch * 1.2); e.y = Math.max(2, p.y - pitch * 0.1);
      e.half = pitch * 0.3; e.speed = pitch * 16; this.pourX = e.x / this.sim.nx;
    } else if (this.tap) {
      // Keep the cup topped up without letting it overflow.
      this.valve = (this.valve ?? 0) + (clamp((0.80 - this.cupLevel()) / 0.16) - (this.valve ?? 0)) * 0.12;
      if (this.valve > 0.03) {
        const side = m.inX > (m.c0 + m.c1) / 2 ? -1 : 1, half = pitch * 0.62 * Math.sqrt(this.valve);
        e.on = true; e.y = 2; e.speed = pitch * 17; e.half = half;
        e.x = clamp((m.inX + 0.5 + side * 2.6 + Math.sin(this.time * 0.37) * 0.7) * pitch, m.c0 * pitch + half * 1.25, (m.c1 + 1) * pitch - half * 1.25); this.pourX = e.x / this.sim.nx;
      }
    } else this.valve = 0;
    this.pouring = e.on ? e.half / (pitch * 0.62) : 0;
  }
  // Water is coloured by when it was poured; once the maze is solved the tap runs dyed water, and only the
  // corridors that really carry flow from the entrance to the exit can pick it up.
  ink() {
    if (this.solvedAt === null) return (0.5 - 0.5 * Math.cos(this.time * 0.42)) * 0.74;
    return 0.90 + 0.08 * Math.sin((this.runT - this.solvedAt) * 0.9);
  }

  stirring() {
    const p = this.pointer, pitch = this.sim.pitch;
    if (!(p.down && this.tool === 'stir')) return null;
    p.vx *= 0.9; p.vy *= 0.9;
    const c = (v) => clamp(v, -pitch * 60, pitch * 60);
    return { x: p.x, y: p.y, vx: c(p.vx), vy: c(p.vy), r: pitch * 1.1 };
  }

  // ---- reading the water -------------------------------------------------------------------------------------------
  observe(dt) {
    const s = this.sim.stats, { M, N, kind, cells } = this.maze;
    if (this.skipStats > 0) { this.skipStats--; this.drained0 = s.drained; this.hot0 = s.hot; this.lastDrained = s.drained; return; }
    const bands = (this.bands ??= new Float32Array(8)), heights = (this.bandsY ??= new Float32Array(4));
    bands.fill(0); heights.fill(0);
    let ke = 0, mass = 0;
    for (let c = 0; c < M * N; c++) {
      const i = c % M, j = (c / M) | 0, k = s.ke[c];
      ke += k; if (kind[c] === MAZE) mass += s.cells[c];
      bands[Math.min(7, ((i / M) * 8) | 0)] += k; heights[Math.min(3, ((j / N) * 4) | 0)] += k;
      if (kind[c] === MAZE && !this.wet[c] && s.cells[c] > 0.07) {
        this.wet[c] = 1; this.wetCount++;
        if (this.phase === 'search') this.audio.cell((i + 0.5) / M, (j + 0.5) / N, this.wetCount);
      }
    }
    const norm = (v, k) => 1 - Math.exp(-v / k);
    for (let i = 0; i < 8; i++) bands[i] = norm(bands[i], 700);
    for (let i = 0; i < 4; i++) heights[i] = norm(heights[i], 1200);
    const d = s.drained - this.lastDrained; this.lastDrained = s.drained;
    const full = this.sim.ppc * (this.sim.pitch * 26 / 32) ** 2;
    this.drainRate += (clamp(d / dt / (full * 9)) - this.drainRate) * 0.1;
    this.fill = mass / cells;
    this.energy = norm(ke, 6000);
    if (this.phase === 'search' && s.drained - this.drained0 > 400 * (this.sim.ppc / 9)) {
      this.solvedAt = this.runT; this.audio.solved(this.maze.outX / M); this.hot0 = s.hot; this.setPhase('solved');
    }
  }

  applyLevel() { const s = this.sim, l = this.level; s.iters = l >= 1 ? 3 : 4; s.sortEvery = 5; this.perSec = l >= 2 ? 85 : l >= 1 ? 125 : 180; this.renderer.view.samples = l >= 2 ? 1 : 4; }

  // ---- frame ---------------------------------------------------------------------------------------------------------
  frame = (now) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.inflight > 2) return;             // the GPU is behind, let it catch up
    const real = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (real <= 0) return;
    this.fps = (this.fps ?? 60) + (1 / real - (this.fps ?? 60)) * 0.04;
    this.resize();
    // Never take steps the solver cannot resolve: on a slow machine the water slows down instead of misbehaving.
    const dt = this.paused ? 0 : this.fixed ? this.fixed : Math.min(real * this.speed, this.maxSub / 85);
    this.govern(now, dt);
    this.time += dt; this.phaseT += dt; this.runT += dt;

    if (this.auto) this.direct();
    else if (this.phase === 'flush' && this.phaseT > 2.4) { this.sim.clearWater(); this.raise(); }
    else if (!this.touched && this.time > 5 && !this.tap && this.sim.stats.count === 0) { this.touched = true; this.tap = true; this.emit(); }
    this.stepWalls(dt);
    this.pour();
    if (this.pouring && this.pouredAt === null) { this.pouredAt = this.time; this.runT = 0; }

    const device = this.device, sim = this.sim, enc = device.createCommandEncoder();
    const prof = this.profiler;
    prof?.begin();
    const pass = (label, fn, rp) => {
      const ts = prof?.slot(label);
      const q = rp ? enc.beginRenderPass({ label, ...rp, timestampWrites: ts }) : enc.beginComputePass({ label, timestampWrites: ts });
      fn(q); q.end();
    };
    if (dt > 0) { sim.stir = this.stirring(); sim.step(enc, dt, Math.min(this.maxSub, Math.max(1, Math.ceil(dt * this.perSec - 0.3))), this.time, pass); }
    const read = sim.measure(enc, pass);
    const v = this.renderer.view, t = this.time;
    v.eye[0] += ((this.auto ? Math.sin(t * 0.21) * 0.16 : (this.pointer.over ? (this.pointer.x / sim.nx - 0.5) * 0.16 : 0)) - v.eye[0]) * 0.03;
    v.eye[1] += ((this.auto ? Math.cos(t * 0.17) * 0.12 : (this.pointer.over ? (this.pointer.y / sim.ny - 0.5) * 0.12 : 0)) - v.eye[1]) * 0.03;
    const h = this.hover;
    v.hover = h ? [h.i, h.j, h.dir, 1] : [0, 0, 0, 0];
    v.shutter = dt > 0 ? 1 / 100 : 0;
    this.renderer.render(enc, this.ctx.getCurrentTexture().createView(), t, pass);
    prof?.end(enc);
    device.queue.submit([enc.finish()]);
    this.inflight = (this.inflight ?? 0) + 1;
    device.queue.onSubmittedWorkDone().then(() => { this.inflight--; });
    prof?.read();
    read?.()?.then((s) => { if (s && this.sim === sim) this.observe(dt || real); });

    this.audio.update({
      dt, time: t, pour: this.paused ? 0 : this.pouring, pourX: this.pourX ?? 0.5, energy: this.paused ? 0 : this.energy ?? 0,
      bands: this.bands ?? new Float32Array(8), heights: this.bandsY ?? new Float32Array(4), drain: this.drainRate ?? 0, drainX: this.maze.outX / this.maze.M, fill: clamp(this.fill ?? 0),
    });
    if (now - (this.uiT ?? 0) > 120) { this.uiT = now; this.emit(); }
  };

  // If the machine cannot hold the frame rate, give up a solver iteration first, then a substep and resolution.
  // Twice a second or so: is the water keeping up with the clock, and is the picture smooth? When frames come slowly,
  // first see whether more substeps per frame bring the water back to real time (they do when the display is the
  // bottleneck, not the GPU). If not, spend less on every substep, then take fewer of them.
  govern(now, dt) {
    if (document.hidden || this.fixed || this.paused || this.time < 1) { this.win = null; return; }
    const w = this.win ??= { t: now, sim: 0, n: 0 };
    w.sim += dt / this.speed; w.n++;
    const el = (now - w.t) / 1000;
    if (el < 1.2) return;
    const rate = w.sim / el, fps = w.n / el;
    this.rate = rate; this.win = null;
    if (this.trial) {
      const { from, was, fps0 } = this.trial;
      if (this.trial.skip-- > 0) return;       // frames already under way were built with the old setting
      this.trial = null;
      if (rate < was * 1.1 || fps < fps0 * 0.65) { this.maxSub = from; this.retry = now + 7000; }
      return;
    }
    if (fps > 42) return;
    if (rate < 0.93 && this.maxSub < 8 && now > (this.retry ?? 0)) { this.trial = { from: this.maxSub, was: rate, fps0: fps, skip: 1 }; this.maxSub = this.maxSub < 5 ? 5 : 8; return; }
    if (this.level < (rate < 0.93 ? 2 : 1)) { this.level++; this.applyLevel(); }
  }

  reached() { return this.wetCount / this.maze.cells; }

  destroy() { cancelAnimationFrame(this.raf); this.dead = true; this.audio.dispose(); this.device?.destroy(); }
}

export const FILM_SEED = 2211;
