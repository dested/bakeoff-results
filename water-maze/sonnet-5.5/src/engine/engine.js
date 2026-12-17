// Ties the simulation, renderer, sound and camera together and runs the loop.
import { initGPU } from './gpu.js';
import { Simulation } from './simulation.js';
import { Renderer } from './renderer.js';
import { Sound } from './audio.js';
import { Director } from './director.js';
import { generateMaze, makeLayout, MAZE_SIZES } from './maze.js';

const STATE_BYTES = 48;
const FRONT_OFFSET = 32;
const SUB_DT = 1 / 120;

export async function createEngine(canvas, opts) {
  const gpu = await initGPU();
  const engine = new Engine(canvas, gpu, opts);
  await engine.init();
  return engine;
}

class Engine {
  constructor(canvas, gpu, opts) {
    this.canvas = canvas;
    this.gpu = gpu;
    this.device = gpu.device;
    this.opts = opts;
    this.settings = {
      size: opts.size && MAZE_SIZES[opts.size] ? opts.size : 'large',
      scale: opts.scale || 1,
      ppc: opts.ppc || 0, // 0 = choose from a quick benchmark
      pouring: true,
      glow: true,
      paused: false,
      muted: !!opts.muted,
    };
    this.ppc = opts.ppc || 6;
    this.seed = opts.seed ?? (opts.film ? 11 : (Math.random() * 1e6) | 0);
    this.listeners = new Set();
    this.sound = new Sound();
    this.sound.muted = this.settings.muted;
    this.pointer = { x: 0, y: 0, vx: 0, vy: 0, mode: null, inside: false };
    this.stats = { particles: 0, fps: 0, gpuMs: 0, solvedAt: 0, time: 0, exited: 0, routeCells: 0 };
    this.error = null;
    gpu.device.lost.then((info) => {
      if (info.reason !== 'destroyed') this._fail(`GPU device lost: ${info.message}`);
    });
    gpu.device.addEventListener('uncapturederror', (e) => {
      console.error(e.error.message);
      this.gpuErrors = (this.gpuErrors || 0) + 1;
    });
  }

  _fail(message) {
    this.error = message;
    this.stop();
    this._emit();
  }

  async init() {
    this.renderer = new Renderer(this.device, this.canvas, this.gpu.format);
    this._resize();
    this._makeQueries();
    this.build();
    if (!this.settings.ppc && !this.gpu.software) await this._calibrate();
    else if (!this.settings.ppc) this.ppc = 2.5;
    this.restart();
    if (this.opts.film) this.director = new Director(this);
    if (!this.opts.manual) this.start();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  snapshot() {
    return { ...this.stats, ...this.settings, error: this.error, seed: this.seed, ppc: this.ppc, software: this.gpu.software };
  }

  _emit() {
    const s = this.snapshot();
    this.listeners.forEach((f) => f(s));
  }

  // (Re)create buffers for the current maze size.
  build() {
    const layout = makeLayout(this.settings.size, this.settings.scale);
    const P = layout.P;
    const open = layout.cols * layout.rows * ((P - layout.T) ** 2 + layout.T * (P - layout.T));
    // Room for a completely full maze plus some, bounded for memory.
    const maxPpc = this.settings.ppc || 9;
    const capacity = Math.min(6_000_000, Math.ceil((open + layout.W * (layout.H - layout.oy - layout.rows * P)) * maxPpc));
    this.sim?.destroy();
    this.layout = layout;
    this.openCells = open;
    this.sim = new Simulation(this.device, layout, capacity);
    this.renderer.setSimulation(this.sim);
    this._makeMaze();
  }

  _makeMaze() {
    this.maze = generateMaze(this.layout.cols, this.layout.rows, this.seed);
    this.sim.setMaze(this.maze);
    this.stats.routeCells = this.maze.path.length;
  }

  setSize(size) {
    if (size === this.settings.size) return;
    this.settings.size = size;
    this.build();
    this.restart();
  }

  setPpc(ppc) {
    this.settings.ppc = ppc;
    this.ppc = ppc;
    this.build();
    this.restart();
  }

  newMaze() {
    this.seed = (Math.random() * 1e6) | 0;
    this._makeMaze();
    this.restart();
  }

  restart() {
    this.sim.reset();
    this.simTime = 0;
    this.acc = 0;
    this.maxAlive = this.sim.capacity;
    this.emitCarry = 0;
    this.pourCarry = 0;
    this.dissolve = -1;
    this.dissolved = false;
    this.sim.useTree = true;
    this.sim.device.queue.writeBuffer(this.sim.sdf, 0, this.sim._pad(this.sim.geometry.sdf, Float32Array, -1));
    this.sim.device.queue.writeBuffer(this.sim.solid, 0, this.sim._pad(this.sim.geometry.solid, Uint32Array, 1));
    this.stats = { ...this.stats, particles: 0, solvedAt: 0, time: 0, exited: 0 };
    this.base = null;
    this.epoch = (this.epoch || 0) + 1;
    this.glowLevel = 0;
    this.nozzleSpeed = 0.58; // fraction of the grid height per second
    this.cam = this.fitCamera();
    this.camTarget = null;
    this.sound.reset();
    this._emit();
  }

  dissolveWalls() {
    if (this.dissolve >= 0 || this.dissolved) return;
    this.dissolve = 0;
    this.sound.crash();
  }

  fitCamera() {
    const l = this.layout;
    const [w, h] = this.renderer.size;
    return { x: l.W / 2, y: l.H / 2, zoom: Math.min(w / l.W, h / l.H) };
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(this.canvas.clientWidth * dpr) || window.innerWidth;
    let h = Math.round(this.canvas.clientHeight * dpr) || window.innerHeight;
    const k = Math.min(1, 2560 / w, 1440 / h);
    this.renderer.resize(Math.round(w * k) & ~3, Math.round(h * k) & ~3);
  }

  // Time a few substeps with about two million particles (the load a solved maze
  // reaches) to pick the particle density for this GPU.
  async _calibrate() {
    const l = this.layout;
    const q = this.device.queue;
    this.restart();
    const fill = this._params({ emitA: 2_700_000, emitB: 0 });
    fill.ppc = 8;
    fill.nozzle = [2, 2, l.W - 4, (l.H - 4) / SUB_DT];
    this.sim.writeParams(fill);
    let enc = this.device.createCommandEncoder();
    this.sim.encodeSubstep(enc);
    q.submit([enc.finish()]);
    const step = this._params({ emitA: 0, emitB: 0 });
    this.sim.writeParams(step);
    enc = this.device.createCommandEncoder();
    this.sim.encodeSubstep(enc);
    q.submit([enc.finish()]);
    await q.onSubmittedWorkDone();
    const t0 = performance.now();
    enc = this.device.createCommandEncoder();
    for (let i = 0; i < 8; i++) this.sim.encodeSubstep(enc);
    q.submit([enc.finish()]);
    await q.onSubmittedWorkDone();
    const ms = (performance.now() - t0) / 8;
    this.benchMs = ms;
    // A frame is two substeps plus drawing, and has 16.7 ms.
    this.ppc = ms < 3.5 ? 9 : ms < 5.8 ? 7 : ms < 7.5 ? 5 : ms < 10 ? 3.5 : 2.5;
    console.info(`calibration: ${ms.toFixed(2)} ms per substep -> ${this.ppc} particles per cell`);
  }

  _makeQueries() {
    if (!this.device.features.has('timestamp-query')) return;
    this.query = this.device.createQuerySet({ type: 'timestamp', count: 2 });
    this.queryResolve = this.device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
    this.queryBusy = false;
    this.queryRead = this.device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.inFlight = 0;
    this.last = performance.now();
    this.frames = 0;
    this.fpsTime = this.last;
    const tick = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(tick);
      if (this.inFlight >= 2) return;
      const real = Math.min(Math.max(now - this.last, 0) / 1000, 0.1);
      this.last = now;
      this.frame(real, now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this.sim?.destroy();
    this.sound.ctx?.close();
    this.device.destroy();
  }

  nozzle() {
    const l = this.layout;
    const width = (l.P - l.T) * 0.8;
    const x = l.ox + (this.maze.entrance + 0.5) * l.P - width / 2;
    return [x, 3, width, this.nozzleSpeed * l.H];
  }

  _params({ emitA, emitB }) {
    const l = this.layout;
    const scale = l.H / 720;
    const p = this.pointer;
    const stir = p.mode === 'stir';
    return {
      dt: SUB_DT,
      gravity: 1500 * scale,
      ppc: this.ppc,
      stiffness: 0.4 / SUB_DT,
      emitA,
      emitB,
      maxAlive: this.maxAlive,
      nozzle: this.nozzle(),
      pour: [p.x, p.y, Math.max(4, (l.P - l.T) * 0.3), 180 * scale],
      mouse: [p.x, p.y, p.vx, p.vy],
      mouseRadius: stir ? (this.dissolved ? 90 * scale : l.P * 0.9) : 0,
      // Same speed limit relative to the maze at every resolution. At 1280x720
      // this is 5.5 cells per step; collisions take it in two halves.
      vmax: 0.92 * l.H,
      time: this.simTime,
      // Once the walls are gone the basin drains are shut, so the pool stays.
      basinY: this.dissolve >= 0 ? 1e6 : l.oy + l.rows * l.P,
      fluxAlpha: 1 / 150,
      dissolveR: this.dissolve < 0 ? 0 : this.dissolve,
      dissolveX: l.W / 2,
      dissolveY: l.oy + l.rows * l.P,
    };
  }

  // Advance `substeps` steps of the fluid and record them into `enc`.
  _simulate(enc, substeps, timestamps) {
    const scale = this.layout.H / 720;
    let emitA = 0;
    let emitB = 0;
    const nz = this.nozzle();
    if (this.settings.pouring && !this.dissolved) {
      this.emitCarry += nz[2] * nz[3] * this.ppc * SUB_DT;
      emitA = Math.floor(this.emitCarry);
      this.emitCarry -= emitA;
    }
    if (this.pointer.mode === 'pour') {
      const r = Math.max(4, (this.layout.P - this.layout.T) * 0.3);
      this.pourCarry += 2 * r * 260 * scale * this.ppc * SUB_DT;
      emitB = Math.floor(this.pourCarry);
      this.pourCarry -= emitB;
    }
    this.sim.writeParams(this._params({ emitA, emitB }));
    if (this.dissolve >= 0 && !this.dissolved) {
      const pass = enc.beginComputePass();
      this.sim.encodeDissolve(pass);
      pass.end();
    }
    for (let i = 0; i < substeps; i++) {
      this.sim.encodeSubstep(enc, i === 0 && timestamps ? { querySet: this.query, beginningOfPassWriteIndex: 0 } : null);
      this.simTime += SUB_DT;
    }
  }

  frame(real, now) {
    this._resize();
    const playing = !this.settings.paused;
    this.director?.update(real);

    let substeps = 0;
    if (playing) {
      this.acc = Math.min(this.acc + real, 4 * SUB_DT);
      // When the GPU falls behind, run in slow motion rather than piling on work.
      substeps = Math.min(this.stats.fps && this.stats.fps < 55 ? 2 : 3, Math.floor(this.acc / SUB_DT + 0.2));
      // Keep the (possibly negative) remainder so 120/144 Hz screens stay in
      // real time, but never carry a backlog.
      this.acc = Math.min(this.acc - substeps * SUB_DT, SUB_DT);
    }
    if (this.dissolve >= 0 && !this.dissolved) {
      this.dissolve += real * this.layout.H * 0.62;
      if (this.dissolve > Math.hypot(this.layout.W / 2, this.layout.H) + 60) {
        this.dissolved = true;
        this.sim.useTree = false;
      }
    }
    this._updateCamera(real);
    const solved = this.stats.solvedAt ? 1 : 0;
    const glowTarget = this.settings.glow && this.dissolve < 0 ? this.director?.glow ?? solved : 0;
    this.glowLevel += (glowTarget - this.glowLevel) * Math.min(1, real * 1.6);

    const q = this.device.queue;
    const epoch = this.epoch;
    const timed = this.query && !this.queryBusy && substeps > 0;
    q.writeBuffer(this.sim.state, FRONT_OFFSET, new Uint32Array(1));
    const enc = this.device.createCommandEncoder();
    if (substeps > 0) {
      this._simulate(enc, substeps, timed);
      const pass = enc.beginComputePass();
      this.sim.encodeFlux(pass);
      pass.end();
    }
    this._render(enc, timed);
    if (timed) {
      this.queryBusy = true;
      enc.resolveQuerySet(this.query, 0, 2, this.queryResolve, 0);
      enc.copyBufferToBuffer(this.queryResolve, 0, this.queryRead, 0, 16);
    }
    const read = substeps > 0 ? this._stagingBuffer() : null;
    if (read) enc.copyBufferToBuffer(this.sim.state, 0, read.buffer, 0, STATE_BYTES);
    q.submit([enc.finish()]);

    this.inFlight++;
    q.onSubmittedWorkDone().then(() => this.inFlight--);
    if (read) this._readStats(read, epoch, substeps);
    if (timed) {
      this.queryRead.mapAsync(GPUMapMode.READ).then(() => {
        const t = new BigUint64Array(this.queryRead.getMappedRange());
        const ms = Number(t[1] - t[0]) / 1e6;
        if (ms > 0 && ms < 1000) this.stats.gpuMs += (ms - this.stats.gpuMs) * 0.1;
        this.queryRead.unmap();
        this.queryBusy = false;
      }, () => {});
    }

    this.frames++;
    if (now - this.fpsTime > 500) {
      this.stats.fps = (this.frames * 1000) / (now - this.fpsTime);
      this.frames = 0;
      this.fpsTime = now;
      this._govern();
      this._emit();
    }
  }

  // If the GPU cannot keep up, stop adding water rather than dropping frames.
  _govern() {
    this.slow = this.stats.fps < 45 ? (this.slow || 0) + 1 : 0;
    // Never cap below what this maze needs before water can get out of it.
    const floor = Math.max(1_200_000, this.maze.fill * this.openCells * this.ppc * 1.4);
    if (this.slow >= 6 && !this.gpu.software && this.stats.particles > floor && this.maxAlive > this.stats.particles) {
      this.maxAlive = Math.round(this.stats.particles * 1.05);
      console.info('frame rate low: capping particles at', this.maxAlive);
    }
  }

  _render(enc, timed, target) {
    const zoom = this.cam.zoom;
    const radius = Math.max(0.92, 1.35 / zoom);
    const p = this.pointer;
    this.renderer.setCamera({
      x: this.cam.x,
      y: this.cam.y,
      zoom,
      time: this.simTime,
      radius,
      d0: (this.ppc * Math.PI * radius * radius) / 3,
      vref: 0.46 * this.layout.H,
      glow: this.glowLevel,
      fade: this.director?.fade ?? 1,
      pointerX: p.x,
      pointerY: p.y,
      pointerR: !this.director && p.inside ? (p.mode === 'stir' ? this.layout.P * 0.9 : (this.layout.P - this.layout.T) * 0.3) : 0,
    });
    this.renderer.encode(enc, this.glowLevel > 0.001, timed ? { querySet: this.query, endOfPassWriteIndex: 1 } : null, target);
  }

  _updateCamera(real) {
    const fit = this.fitCamera();
    const t = this.camTarget || (this.userCam ?? fit);
    const k = 1 - Math.exp(-real * 2.6);
    this.cam.x += (t.x - this.cam.x) * k;
    this.cam.y += (t.y - this.cam.y) * k;
    this.cam.zoom += (t.zoom - this.cam.zoom) * k;
  }

  _stagingBuffer() {
    this.staging ??= [0, 1, 2].map(() => ({
      buffer: this.device.createBuffer({ size: STATE_BYTES, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
      busy: false,
    }));
    const free = this.staging.find((s) => !s.busy);
    if (free) free.busy = true;
    return free;
  }

  _readStats(read, epoch, substeps) {
    const at = this.simTime;
    read.buffer.mapAsync(GPUMapMode.READ).then(() => {
      const u = new Uint32Array(read.buffer.getMappedRange().slice(0));
      read.buffer.unmap();
      read.busy = false;
      if (epoch !== this.epoch) return;
      const [highWater, drained, exited, kinetic, impacts, impactX, , alive, front] = u;
      const prev = this.base || { drained, exited, kinetic, impacts, impactX, at: at - substeps * SUB_DT };
      this.base = { drained, exited, kinetic, impacts, impactX, at };
      const dt = Math.max(at - prev.at, SUB_DT);
      const dImpacts = (impacts - prev.impacts) >>> 0;
      const dKinetic = (kinetic - prev.kinetic) >>> 0;
      const n = Math.min(highWater, this.sim.capacity);
      this.stats.particles = n;
      this.stats.alive = alive;
      this.stats.time = at;
      this.stats.exited = exited;
      this.stats.drained = drained;
      this.stats.front = front ? { x: front & 0xffff, y: front >>> 16 } : null;
      const l = this.layout;
      if (!this.stats.solvedAt && exited > l.P * l.P * this.ppc * 0.25) {
        this.stats.solvedAt = at;
        this.sound.solvedChime();
        this._emit();
      }
      const meanSpeed = (dKinetic * 128) / (dt / SUB_DT) / Math.max(n, 1);
      const impactRate = (dImpacts * 16) / dt / Math.max(this.ppc, 1) / 4;
      this.sound.update({
        flow: Math.min(1, (meanSpeed / (0.3 * l.H)) * Math.min(1, n / 600_000)),
        pour: this.settings.pouring && !this.dissolved && !this.settings.paused ? 0.6 : 0,
        pourPan: (this.nozzle()[0] / l.W) * 1.2 - 0.6,
        impacts: impactRate,
        pan: dImpacts ? (((impactX - prev.impactX) >>> 0) / dImpacts / l.W) * 1.4 - 0.7 : 0,
        fill: n / (this.openCells * this.ppc),
      });
    }, () => {
      read.busy = false;
    });
  }

  // ---- pointer input, in canvas CSS pixels
  pointerTo(cssX, cssY, mode) {
    const r = this.canvas.getBoundingClientRect();
    const [w, h] = this.renderer.size;
    const px = ((cssX - r.left) / r.width) * w;
    const py = ((cssY - r.top) / r.height) * h;
    const x = this.cam.x + (px - w / 2) / this.cam.zoom;
    const y = this.cam.y + (py - h / 2) / this.cam.zoom;
    const now = performance.now();
    const p = this.pointer;
    const dt = Math.max((now - (p.at || now)) / 1000, 1 / 240);
    const limit = this.layout.H;
    p.vx = Math.max(-limit, Math.min(limit, (x - p.x) / dt));
    p.vy = Math.max(-limit, Math.min(limit, (y - p.y) / dt));
    p.x = x;
    p.y = y;
    p.at = now;
    p.mode = mode;
    p.inside = true;
  }

  zoomAt(cssX, cssY, factor) {
    const r = this.canvas.getBoundingClientRect();
    const [w, h] = this.renderer.size;
    const fit = this.fitCamera();
    const c = this.userCam ?? { ...fit };
    const px = ((cssX - r.left) / r.width) * w - w / 2;
    const py = ((cssY - r.top) / r.height) * h - h / 2;
    const zoom = Math.max(fit.zoom, Math.min(fit.zoom * 6, c.zoom * factor));
    c.x += px / c.zoom - px / zoom;
    c.y += py / c.zoom - py / zoom;
    c.zoom = zoom;
    this.userCam = zoom <= fit.zoom * 1.001 ? null : c;
  }

  // Test hooks: advance without the animation loop and wait for the GPU.
  async advance(seconds, perSubmit = 8) {
    let n = Math.round(seconds / SUB_DT);
    while (n > 0) {
      const k = Math.min(n, perSubmit);
      this.director?.update(k * SUB_DT);
      if (this.dissolve >= 0 && !this.dissolved) {
        this.dissolve += k * SUB_DT * this.layout.H * 0.62;
        if (this.dissolve > Math.hypot(this.layout.W / 2, this.layout.H) + 60) {
          this.dissolved = true;
          this.sim.useTree = false;
        }
      }
      this._updateCamera(k * SUB_DT);
      const epoch = this.epoch;
      this.device.queue.writeBuffer(this.sim.state, FRONT_OFFSET, new Uint32Array(1));
      const enc = this.device.createCommandEncoder();
      this._simulate(enc, k, false);
      const pass = enc.beginComputePass();
      for (let i = 0; i < Math.ceil(k / 2); i++) this.sim.encodeFlux(pass);
      pass.end();
      const read = this._stagingBuffer();
      if (read) enc.copyBufferToBuffer(this.sim.state, 0, read.buffer, 0, STATE_BYTES);
      this.device.queue.submit([enc.finish()]);
      if (read) this._readStats(read, epoch, k);
      await this.device.queue.onSubmittedWorkDone();
      n -= k;
    }
  }

  // Test hook: render one frame off screen and return it as a PNG data URL.
  async capture(glow) {
    this._resize();
    this.glowLevel = glow ?? (this.director ? this.director.glow : this.stats.solvedAt ? 1 : 0);
    const [w, h] = this.renderer.size;
    const d = this.device;
    const target = d.createTexture({ size: [w, h], format: this.gpu.format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const row = Math.ceil((w * 4) / 256) * 256;
    const buffer = d.createBuffer({ size: row * h, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const enc = d.createCommandEncoder();
    this._render(enc, false, target.createView());
    enc.copyTextureToBuffer({ texture: target }, { buffer, bytesPerRow: row }, [w, h]);
    d.queue.submit([enc.finish()]);
    await buffer.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(buffer.getMappedRange());
    const image = new ImageData(w, h);
    const bgr = this.gpu.format.startsWith('bgra');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = y * row + x * 4;
        const b = (y * w + x) * 4;
        image.data[b] = src[a + (bgr ? 2 : 0)];
        image.data[b + 1] = src[a + 1];
        image.data[b + 2] = src[a + (bgr ? 0 : 2)];
        image.data[b + 3] = 255;
      }
    }
    buffer.destroy();
    target.destroy();
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }
}
