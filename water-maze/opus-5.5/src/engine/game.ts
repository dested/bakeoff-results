import { WaterAudio } from '../audio/WaterAudio.ts';
import { compileSim, FluidSim, type Emitter, type SimStats } from './sim.ts';
import { compileRenderer, Renderer, type Camera, type RenderPipes } from './render.ts';
import { TREE_BYTES } from './simShaders.ts';
import { pickMaze, PITCH, SIZES, TOP_ROWS, type Maze, type SizePreset } from './maze.ts';

export type Tool = 'pour' | 'ink' | 'stir' | 'chisel';
export type Phase = 'ready' | 'searching' | 'solved' | 'traced';

/** What React sees. Replaced, never mutated. */
export interface Snapshot {
  status: 'loading' | 'running' | 'unsupported' | 'lost';
  phase: Phase;
  size: string;
  seed: number;
  tap: boolean;
  tool: Tool;
  speed: number;
  paused: boolean;
  sound: boolean;
  soundRunning: boolean;
  particles: number;
  cellsWet: number;
  cellsTotal: number;
  /** simulated seconds since the first drop */
  time: number;
  solvedAt: number;
  solvedWith: number;
  fps: number;
  stepsPerFrame: number;
  zoomed: boolean;
}

/** Fluid steps per simulated second. */
const RATE = 180;
const MAX_STEPS = 6;

export interface GameOptions {
  size?: string;
  seed?: number;
  film?: boolean;
}

export class Game {
  private snap: Snapshot;
  private listeners = new Set<() => void>();
  private device!: GPUDevice;
  private ctx!: GPUCanvasContext;
  private simPipes!: Record<string, GPUComputePipeline>;
  private renPipes!: RenderPipes;
  private sim!: FluidSim;
  private ren!: Renderer;
  private maze!: Maze;
  private audio = new WaterAudio();
  private raf = 0;
  private last = 0;
  private acc = 0;
  private inFlight = 0;
  private dead = false;
  private reached!: Uint8Array;
  private reachedCount = 0;
  private cam: Camera = { x: 0, y: 0, zoom: 1 };
  private goal: Camera = { x: 0, y: 0, zoom: 1 };
  private camV = { x: 0, y: 0, zoom: 0 };
  private view = { zoom: 1, x: 0.5, y: 0.5 };
  private ptr = { x: 0, y: 0, px: 0, py: 0, inside: false, down: false, pan: false, vx: 0, vy: 0 };
  private smooth = { flow: 0, splash: 0, pan: 0, exit: 0, fill: 0, tap: 1 };
  private latest: SimStats | null = null;
  private frames = 0;
  private fpsAt = 0;
  private uiAt = 0;
  private clock = 0;
  private film: boolean;
  private filmT = 0;
  private filmPhase: Phase = 'ready';
  private filmMark = 0;
  private front = { x: 0.5, y: 0.2 };
  private ringA = 0;
  private strain = 0;
  private skipped = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: GameOptions,
  ) {
    this.film = !!opts.film;
    this.snap = {
      status: 'loading',
      phase: 'ready',
      size: SIZES.some((s) => s.id === opts.size) ? opts.size! : 'medium',
      seed: opts.seed ?? 1,
      tap: false,
      tool: 'pour',
      speed: 1,
      paused: false,
      sound: true,
      soundRunning: false,
      particles: 0,
      cellsWet: 0,
      cellsTotal: 1,
      time: 0,
      solvedAt: 0,
      solvedWith: 0,
      fps: 60,
      stepsPerFrame: 3,
      zoomed: false,
    };
    document.addEventListener('visibilitychange', this.hush);
    void this.boot();
  }

  // --- React store -------------------------------------------------------
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
  getSnapshot = () => this.snap;
  private set(p: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...p };
    this.listeners.forEach((f) => f());
  }

  // --- start-up ----------------------------------------------------------
  private async boot() {
    void this.startAudio();
    try {
      const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) throw new Error('no adapter');
      const L = adapter.limits;
      this.device = await adapter.requestDevice({
        requiredLimits: {
          maxStorageBufferBindingSize: Math.min(L.maxStorageBufferBindingSize, 1 << 30),
          maxBufferSize: Math.min(L.maxBufferSize, 1 << 30),
          maxComputeWorkgroupStorageSize: Math.min(L.maxComputeWorkgroupStorageSize, 32768),
        },
      });
      if (this.dead) return this.device.destroy();
      void this.device.lost.then((i) => {
        if (!this.dead && i.reason !== 'destroyed') this.set({ status: 'lost' });
      });
      const format = navigator.gpu.getPreferredCanvasFormat();
      this.ctx = this.canvas.getContext('webgpu')!;
      this.ctx.configure({ device: this.device, format, alphaMode: 'opaque' });
      [this.simPipes, this.renPipes] = await Promise.all([compileSim(this.device), compileRenderer(this.device, format)]);
    } catch (e) {
      console.warn('WebGPU start failed:', e);
      if (!this.dead) this.set({ status: 'unsupported' });
      return;
    }
    if (this.dead) return this.device.destroy();
    this.load(this.snap.size, this.snap.seed);
    this.set({ status: 'running' });
    if (this.film) this.set({ tap: true, phase: 'searching' });
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  async startAudio() {
    const ok = await this.audio.start().catch(() => false);
    if (ok !== this.snap.soundRunning) this.set({ soundRunning: ok });
  }

  private load(size: string, seed: number) {
    // the largest maze needs more workgroup memory than the minimum WebGPU guarantees
    if (size === 'huge' && this.device.limits.maxComputeWorkgroupStorageSize < 2304 * TREE_BYTES) size = 'large';
    const preset: SizePreset = SIZES.find((s) => s.id === size)!;
    this.maze = pickMaze(preset, seed);
    this.sim?.destroy();
    this.ren?.destroy();
    this.sim = new FluidSim(this.device, this.simPipes, this.maze);
    this.strain = 0;
    this.sim.onStats = this.onStats;
    this.ren = new Renderer(this.device, this.sim, this.renPipes);
    const n = this.maze.cols * this.maze.rows;
    this.reached = new Uint8Array(n);
    this.reachedCount = 0;
    this.latest = null;
    this.clock = 0;
    this.acc = 0;
    this.view = { zoom: 1, x: 0.5, y: 0.5 };
    this.resize();
    this.aim();
    this.cam = { ...this.goal };
    this.camV = { x: 0, y: 0, zoom: 0 };
    this.audio.reset();
    // keep the address shareable
    if (!this.film) history.replaceState(null, '', `?size=${size}&seed=${seed}`);
    this.set({ size, seed, phase: 'ready', cellsTotal: n, cellsWet: 0, particles: 0, time: 0, solvedAt: 0, solvedWith: 0, zoomed: false });
  }

  // --- controls ----------------------------------------------------------
  newMaze = (size = this.snap.size, seed = 1 + Math.floor(Math.random() * 9999)) => {
    if (this.snap.status !== 'running') return;
    this.load(size, seed);
    this.set({ tap: false, paused: false });
  };
  empty = () => this.newMaze(this.snap.size, this.snap.seed);
  setTap = (tap: boolean) => {
    this.set({ tap, phase: tap && this.snap.phase === 'ready' ? 'searching' : this.snap.phase });
    void this.startAudio();
  };
  setTool = (tool: Tool) => this.set({ tool });
  setSpeed = (speed: number) => this.set({ speed });
  setPaused = (paused: boolean) => {
    this.set({ paused });
    this.hush();
  };
  /** Silence follows both the pause button and a hidden tab. */
  private hush = () => this.audio.setPaused(this.snap.paused || document.hidden);
  setSound = (sound: boolean) => {
    this.set({ sound });
    this.audio.setVolume(sound ? 1 : 0);
    void this.startAudio();
  };
  resetView = () => {
    this.view = { zoom: 1, x: 0.5, y: 0.5 };
    this.set({ zoomed: false });
  };

  pointer = (type: 'down' | 'move' | 'up' | 'leave', e: { clientX: number; clientY: number; button: number }) => {
    if (this.snap.status !== 'running') return;
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.canvas.width;
    const y = ((e.clientY - r.top) / r.height) * this.canvas.height;
    const p = this.ptr;
    if (type === 'move' && p.pan && p.down) {
      const s = this.scale(this.view.zoom);
      this.view.x -= (x - p.px) / s.zoom / this.sim.W;
      this.view.y -= (y - p.py) / s.zoom / this.maze.preset.viewH;
      this.clampView();
    }
    p.px = x;
    p.py = y;
    p.inside = type !== 'leave';
    if (type === 'down') {
      p.down = true;
      p.pan = e.button !== 0;
      void this.startAudio();
    }
    if (type === 'up' || type === 'leave') p.down = false;
  };

  wheel = (e: { clientX: number; clientY: number; deltaY: number }) => {
    if (this.snap.status !== 'running') return;
    const r = this.canvas.getBoundingClientRect();
    const dx = (e.clientX - r.left) * (this.canvas.width / r.width) - this.canvas.width / 2;
    const dy = (e.clientY - r.top) * (this.canvas.height / r.height) - this.canvas.height / 2;
    const a = this.scale(this.view.zoom).zoom;
    this.view.zoom = Math.min(8, Math.max(1, this.view.zoom * Math.exp(-e.deltaY * 0.0014)));
    const b = this.scale(this.view.zoom).zoom;
    this.view.x += (dx / a - dx / b) / this.sim.W;
    this.view.y += (dy / a - dy / b) / this.maze.preset.viewH;
    this.clampView();
    const zoomed = this.view.zoom > 1.02;
    if (zoomed !== this.snap.zoomed) this.set({ zoomed });
  };

  resize = () => {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.max(320, Math.round(c.clientWidth * dpr));
    let h = Math.max(240, Math.round(c.clientHeight * dpr));
    // the picture is drawn per pixel from the particles; past this it only costs time
    const k = Math.min(1, Math.sqrt((2560 * 1440) / (w * h)));
    w = Math.round(w * k);
    h = Math.round(h * k);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    this.ren?.resize(w, h);
  };

  // --- camera ------------------------------------------------------------
  private scale(z: number) {
    const { viewH } = this.maze.preset;
    const fit = Math.min(this.canvas.width / this.sim.W, this.canvas.height / viewH);
    return { zoom: fit * z };
  }
  private clampView() {
    const v = this.view;
    const { viewH } = this.maze.preset;
    const s = this.scale(v.zoom).zoom;
    const hw = Math.min(0.5, this.canvas.width / 2 / s / this.sim.W);
    const hh = Math.min(0.5, this.canvas.height / 2 / s / viewH);
    v.x = Math.min(1 - hw, Math.max(hw, v.x));
    v.y = Math.min(1 - hh, Math.max(hh, v.y));
  }
  private aim() {
    this.clampView();
    const { viewH, viewY } = this.maze.preset;
    this.goal = { x: this.view.x * this.sim.W, y: viewY + this.view.y * viewH, zoom: this.scale(this.view.zoom).zoom };
  }

  /** A critically damped spring: no jerk when the goal jumps, no overshoot when it arrives. */
  private moveCamera(dt: number) {
    const w = this.film ? 2.1 : 16;
    const c = this.cam;
    const v = this.camV;
    const steps = Math.ceil(dt / 0.008);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      v.x += (w * w * (this.goal.x - c.x) - 2 * w * v.x) * h;
      v.y += (w * w * (this.goal.y - c.y) - 2 * w * v.y) * h;
      v.zoom += (w * w * Math.log(this.goal.zoom / c.zoom) - 2 * w * v.zoom) * h;
      c.x += v.x * h;
      c.y += v.y * h;
      c.zoom *= Math.exp(v.zoom * h);
    }
  }

  /** Where the cursor is in the world, in cells. */
  private world(px: number, py: number): [number, number] {
    return [(px - this.canvas.width / 2) / this.cam.zoom + this.cam.x, (py - this.canvas.height / 2) / this.cam.zoom + this.cam.y];
  }

  // --- what the water tells us -------------------------------------------
  private onStats = (s: SimStats) => {
    if (this.dead) return;
    const { cols, rows, exit } = this.maze;
    const { cw } = this.sim.world;
    this.latest = s;
    let wetter = 0;
    let fx = 0;
    let fy = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (this.reached[i]) continue;
        if (s.occ[(r + TOP_ROWS) * cw + c + 1] > 0.06) {
          this.reached[i] = 1;
          this.reachedCount++;
          wetter++;
          fx += (c + 0.5) / cols;
          fy += (r + 0.5) / rows;
          this.audio.cellReached((c + 0.5) / cols, (r + 0.5) / rows);
        }
      }
    if (wetter) {
      const k = Math.min(0.2, wetter * 0.05);
      this.front.x += (fx / wetter - this.front.x) * k;
      this.front.y += (fy / wetter - this.front.y) * k;
    }
    let ke = 0;
    let foam = 0;
    let mx = 0;
    let occ = 0;
    // the ear is where the eye is: water outside the picture is heard from further away
    const halfW = this.canvas.width / 2 / this.cam.zoom;
    const halfH = this.canvas.height / 2 / this.cam.zoom;
    const across = (x: number) => ((x + 0.5) * PITCH - this.cam.x) / halfW;
    const heard = (x: number, y: number) => {
      const off = Math.max(0, Math.abs(across(x)) - 1, Math.abs((y + 0.5) * PITCH - this.cam.y) / halfH - 1);
      return 0.3 + 0.7 / (1 + 6 * off * off);
    };
    for (let i = 0; i < s.ke.length; i++) {
      occ += s.occ[i];
      if (!s.occ[i]) continue;
      const x = i % cw;
      const k = heard(x, (i / cw) | 0);
      ke += s.ke[i] * k;
      foam += s.foam[i] * k;
      mx += s.ke[i] * k * Math.max(-1, Math.min(1, across(x)));
    }
    const open = cols * rows * 0.85;
    const out = (rows + TOP_ROWS) * cw + exit + 1;
    const m = this.smooth;
    const ease = (a: number, b: number) => a + (b - a) * 0.12;
    m.flow = ease(m.flow, 1 - Math.exp(-ke / 90));
    m.splash = ease(m.splash, 1 - Math.exp(-foam / 13));
    m.pan = ease(m.pan, ke > 0.01 ? mx / ke : 0);
    m.exit = ease(m.exit, Math.min(1, s.occ[out] * 3) * heard(exit + 1, rows + TOP_ROWS));
    m.tap = ease(m.tap, heard(this.maze.entrance + 1, 1));
    m.fill = ease(m.fill, Math.min(1, occ / open));
    if (this.snap.phase === 'searching' && s.occ[out] > 0.03) {
      this.audio.solved();
      this.set({ phase: 'solved', solvedAt: this.clock, solvedWith: s.particles });
    } else if (this.snap.phase === 'solved' && s.dye[out] > 0.012) {
      this.audio.inkArrived();
      this.set({ phase: 'traced' });
    }
  };

  // --- main loop ---------------------------------------------------------
  private emitters(): Emitter[] {
    const out: Emitter[] = [];
    const { tap, phase, tool } = this.snap;
    const { preset, entrance } = this.maze;
    if (tap)
      out.push({
        x: (entrance + 1.5) * PITCH,
        y: 5.5,
        halfWidth: preset.tapWidth / 2,
        vx: 0,
        vy: 2.4,
        // once the water has found the way, ink the source: only moving water carries it
        dye: phase === 'solved' || phase === 'traced' ? 1 : 0,
        spread: 0.1,
      });
    else this.sim.skipEmitter(0);
    const p = this.ptr;
    if (p.down && !p.pan && (tool === 'pour' || tool === 'ink'))
      out.push({ x: p.x, y: p.y, halfWidth: 9, vx: 0, vy: 2, dye: tool === 'ink' ? 1 : 0, spread: 0.25 });
    return out;
  }

  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    // never queue more than two frames: fall behind in sim time, not in latency
    if (this.inFlight >= 2) {
      this.skipped++;
      return;
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.frames++;

    const { speed, paused, tool, status } = this.snap;
    if (status !== 'running') return;
    this.acc += paused ? 0 : dt * RATE * speed;
    const cap = Math.max(MAX_STEPS, 3 * speed);
    let sub = Math.floor(this.acc);
    if (sub > cap) {
      sub = cap;
      this.acc = 0;
    } else this.acc -= sub;

    if (this.film) this.direct(dt);
    else this.aim();
    this.moveCamera(dt);

    // pointer, in world cells per fluid step
    const p = this.ptr;
    const [wx, wy] = this.world(p.px, p.py);
    const steps = Math.max(1, dt * RATE * speed);
    p.vx += ((wx - p.x) / steps - p.vx) * 0.5;
    p.vy += ((wy - p.y) / steps - p.vy) * 0.5;
    const from = [p.x, p.y];
    p.x = wx;
    p.y = wy;
    const busy = p.down && !p.pan;
    if (busy && tool === 'chisel') this.chisel(from[0], from[1], wx, wy);
    const clampV = (v: number) => Math.max(-3, Math.min(3, v));
    this.sim.stir = busy && tool === 'stir' ? { x: wx, y: wy, vx: clampV(p.vx), vy: clampV(p.vy), r: 16 } : null;
    this.ringA += ((p.inside && !this.film ? 1 : 0) - this.ringA) * 0.2;
    const ring = { pour: 9, ink: 9, stir: 16, chisel: 5 }[tool];
    this.ren.pointer = [p.px, p.py, this.ringA > 0.02 ? ring * this.cam.zoom : 0, this.ringA * (p.down ? 1 : 0.6)];

    const em = paused ? [] : this.emitters();
    if (em.length && this.snap.phase === 'ready' && sub > 0) this.set({ phase: 'searching' });
    if (this.snap.phase !== 'ready' && this.snap.phase !== 'traced') this.clock += sub / RATE;

    const enc = this.device.createCommandEncoder();
    this.sim.encode(enc, em, sub);
    this.ren.encode(enc, this.ctx.getCurrentTexture().createView(), this.cam, now / 1000);
    this.device.queue.submit([enc.finish()]);
    this.sim.afterSubmit();
    this.inFlight++;
    void this.device.queue.onSubmittedWorkDone().then(
      () => this.inFlight--,
      () => {},
    );

    const m = this.smooth;
    this.audio.update({
      pour: em.length ? (p.down ? 1 : m.tap) : 0,
      flow: paused ? 0 : m.flow,
      splash: paused ? 0 : m.splash,
      fill: m.fill,
      pan: m.pan,
      exit: m.exit,
    });
    if (now - this.uiAt > 120) {
      const span = now - this.fpsAt;
      const patch: Partial<Snapshot> = {
        particles: this.latest?.particles ?? 0,
        cellsWet: this.reachedCount,
        time: this.clock,
        stepsPerFrame: sub,
      };
      if (span > 500) {
        patch.fps = (this.frames * 1000) / span;
        this.fpsAt = now;
        this.govern();
        this.frames = 0;
      }
      this.uiAt = now;
      this.set(patch);
    }
  };

  /**
   * If the graphics card keeps us waiting, give up a little pressure accuracy. Frame rate
   * alone is no evidence: a 30 Hz screen is not a slow card, an overfull queue is.
   */
  private govern() {
    const late = this.skipped > 0.3 * (this.frames + this.skipped);
    this.skipped = 0;
    this.strain = late && !document.hidden ? this.strain + 1 : 0;
    if (this.strain >= 4) this.sim.tuning.cycles = 2;
  }

  private chisel(x0: number, y0: number, x1: number, y1: number) {
    const R = 5;
    const n = Math.min(24, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3)));
    let hit = false;
    for (let i = 1; i <= n; i++) hit = this.sim.carve(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, R) || hit;
    if (hit)
      this.ren.updateGeometry(
        Math.max(0, Math.floor(Math.min(x0, x1) - R)),
        Math.max(0, Math.floor(Math.min(y0, y1) - R)),
        Math.min(this.sim.W, Math.ceil(Math.max(x0, x1) + R)),
        Math.min(this.sim.H, Math.ceil(Math.max(y0, y1) + R)),
      );
  }

  /** The film: a camera following the water. Nothing about the water itself is scripted. */
  private direct(dt: number) {
    this.filmT += dt;
    const t = this.filmT;
    const { viewH, viewY } = this.maze.preset;
    const { phase } = this.snap;
    const W = this.sim.W;
    const at = (x: number, y: number, z: number) => {
      const v = this.view;
      v.zoom = z;
      v.x = x;
      v.y = y;
      this.clampView();
      this.goal = { x: v.x * W, y: viewY + v.y * viewH, zoom: this.scale(z).zoom };
    };
    const mazeX = (f: number) => (f * this.maze.cols + 1) / this.sim.world.cw;
    const mazeY = (f: number) => ((f * this.maze.rows + TOP_ROWS) * PITCH - viewY) / viewH;
    const { cols, path, entrance, exit } = this.maze;
    const { cw } = this.sim.world;
    if (phase !== this.filmPhase) {
      this.filmPhase = phase;
      this.filmMark = t;
    }
    const since = t - this.filmMark;
    if (phase === 'searching') {
      if (t < 1) at(0.5, 0.5, 1);
      else if (t < 7) at((entrance + 1.5) / cw, 0.1, 2.4);
      else if (t < 13) at(mazeX(this.front.x), mazeY(this.front.y), 2);
      else if (t < 20) at(0.5, 0.5, 1);
      else if (t < 26) at(mazeX(this.front.x), mazeY(this.front.y), 2.2);
      else at(0.5, 0.5, 1);
    } else if (phase === 'solved') {
      // the water breaks through, then step back and watch the ink find its way down
      if (since < 4) at((exit + 1.5) / cw, 0.86, 2.2);
      else at(0.5, 0.5, 1);
    } else if (since < 3) at(0.5, 0.5, 1);
    else if (since < 13) {
      // ride the red river from the tap to the exit
      const u = ((since - 3) / 10) * (path.length - 1);
      const i = Math.floor(u);
      const p = path[i];
      const q = path[Math.min(path.length - 1, i + 1)];
      const x = (p % cols) + ((q % cols) - (p % cols)) * (u - i) + 0.5;
      const y = Math.floor(p / cols) + (Math.floor(q / cols) - Math.floor(p / cols)) * (u - i) + 0.5;
      at(mazeX(x / cols), mazeY(y / this.maze.rows), 2.5);
    } else at(0.5, 0.5, 1);
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.hush);
    this.audio.setPaused(true);
    this.sim?.destroy();
    this.ren?.destroy();
    this.device?.destroy();
  }
}
