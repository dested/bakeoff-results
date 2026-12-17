import { Gpu } from './gpu.ts';
import * as S from './simShaders.ts';
import { buildWorld, coarseTree, GRAVITY, PITCH, restField, SINK, SOLID, type Maze, type World } from './maze.ts';

export interface Emitter {
  x: number;
  y: number;
  halfWidth: number;
  vx: number;
  vy: number;
  dye: number;
  spread: number;
}

export interface SimStats {
  particles: number;
  /** per coarse cell: wet fine cells, kinetic energy, dye, foam */
  occ: Float32Array;
  ke: Float32Array;
  dye: Float32Array;
  foam: Float32Array;
  /** substep counter at the time of the snapshot */
  at: number;
}

export interface Tuning {
  gravity: number;
  flip: number;
  kOver: number;
  kUnder: number;
  threshold: number;
  vmax: number;
  /** conjugate gradient iterations per substep */
  cycles: number;
  /** smoothing sweeps on the finest level */
  sweeps: number;
  coarseSweeps: number;
}

export const TUNING: Tuning = {
  gravity: GRAVITY,
  flip: 0.6,
  kOver: 0.35,
  kUnder: 0.1,
  threshold: 0.4,
  vmax: 3.6,
  cycles: 3,
  sweeps: 1,
  coarseSweeps: 1,
};

const LEVELS = 5;
const MAX_EMITTERS = 3;

/** Compiled once per device, in parallel, and shared by every maze. */
export async function compileSim(device: GPUDevice): Promise<Record<string, GPUComputePipeline>> {
  const gpu = new Gpu(device);
  const nodes = Math.min(2304, Math.floor(device.limits.maxComputeWorkgroupStorageSize / S.TREE_BYTES) & ~1);
  const list: [string, string][] = [
    ['emit', S.EMIT],
    ['add', S.COUNT_ADD],
    ['set', S.COUNT_SET],
    ['count', S.SORT_COUNT],
    ['scatter', S.SORT_SCATTER],
    ['up', S.SCAN_UP],
    ['down', S.SCAN_DOWN],
    ['p2g', S.P2G],
    ['grid', S.GRID],
    ['setup', S.MG_SETUP],
    ['coarsen0', S.mgCoarsen(true)],
    ['coarsen', S.mgCoarsen(false)],
    ['smooth0', S.MG_SMOOTH0],
    ['restrict0', S.MG_RESTRICT0],
    ['prolong0', S.MG_PROLONG0],
    ['smooth', S.MG_SMOOTH],
    ['restrict', S.MG_RESTRICT],
    ['prolong', S.MG_PROLONG],
    ['tree', S.mgTree(nodes)],
    ['cgDot', S.CG_DOT],
    ['cgReduce', S.CG_REDUCE],
    ['cgDir', S.CG_DIR],
    ['cgApply', S.CG_APPLY],
    ['cgStep', S.CG_STEP],
    ['project', S.PROJECT],
    ['g2p', S.G2P],
    ['stats', S.STATS],
  ];
  const done = await Promise.all(list.map(([k, code]) => gpu.compute(k, code)));
  return Object.fromEntries(list.map(([k], i) => [k, done[i]]));
}

export class FluidSim {
  readonly world: World;
  readonly W: number;
  readonly H: number;
  readonly maxParticles: number;
  tuning: Tuning = { ...TUNING };
  gravityDir: [number, number] = [0, 1];
  stir: { x: number; y: number; vx: number; vy: number; r: number } | null = null;
  dyeFade = 1;
  substeps = 0;
  frame = 0;

  pa: [GPUBuffer, GPUBuffer];
  pb: [GPUBuffer, GPUBuffer];
  counts: GPUBuffer;
  geo: GPUBuffer;
  vel: GPUBuffer;
  rho: GPUBuffer;
  params: GPUBuffer;
  mA: GPUBuffer;
  mask: GPUBuffer;
  mB: GPUBuffer;
  mP: GPUBuffer;
  X: GPUBuffer;
  private D: GPUBuffer;
  private Q: GPUBuffer;
  private tiles: GPUBuffer;
  private scal: GPUBuffer;
  parity = 0;
  onStats: ((s: SimStats) => void) | null = null;

  private gpu: Gpu;
  private acc: GPUBuffer;
  private keys: GPUBuffer;
  private nodes: GPUBuffer;
  private tally: GPUBuffer;
  private stats: GPUBuffer;
  private statsSize: number;
  private staging: { buf: GPUBuffer; busy: boolean }[] = [];
  private emitBufs: GPUBuffer[] = [];
  private addBuf: GPUBuffer;
  private paramData = new ArrayBuffer(96);
  private emitted = 0;
  private bound = 0;
  /** grid rows from the top that water may have reached; only these are processed */
  private rows = 160;
  /** workgroups needed to visit every live particle */
  groups = 1;
  private carry = new Float64Array(MAX_EMITTERS);
  private levelOff: number[] = [];
  private levelBufs: { red: GPUBuffer; black: GPUBuffer }[] = [];
  private treeBuf: GPUBuffer;
  private pipe: Record<string, GPUComputePipeline>;
  private bg!: {
    emit: GPUBindGroup[][];
    add: GPUBindGroup;
    set: GPUBindGroup;
    count: GPUBindGroup[];
    scatter: GPUBindGroup[];
    scan: { up: GPUBindGroup; down: GPUBindGroup; n: number }[];
    p2g: GPUBindGroup[];
    grid: GPUBindGroup;
    setup: GPUBindGroup;
    coarsen: GPUBindGroup[];
    smooth: { red: GPUBindGroup; black: GPUBindGroup }[];
    restrict: GPUBindGroup[];
    prolong: GPUBindGroup[];
    tree: GPUBindGroup;
    cgRZ: GPUBindGroup;
    cgDQ: GPUBindGroup;
    cgReduce: GPUBindGroup[];
    cgDir: GPUBindGroup;
    cgApply: GPUBindGroup;
    cgStep: GPUBindGroup;
    project: GPUBindGroup;
    g2p: GPUBindGroup[];
    stats: GPUBindGroup;
  };
  private totalBuf: GPUBuffer;
  private destroyed = false;

  constructor(private device: GPUDevice, pipes: Record<string, GPUComputePipeline>, maze: Maze, maxParticles?: number) {
    const gpu = (this.gpu = new Gpu(device));
    const world = (this.world = buildWorld(maze));
    const { W, H, cw, ch } = world;
    this.W = W;
    this.H = H;
    const n = W * H;
    let open = 0;
    for (const c of world.cells) if (c !== SOLID) open++;
    const limit = Math.floor(Math.min(device.limits.maxStorageBufferBindingSize, device.limits.maxBufferSize) / 16);
    this.maxParticles = Math.min(limit, maxParticles ?? Math.ceil((open * maze.preset.ppc * 1.12) / 256) * 256);
    const cap = this.maxParticles;

    this.pa = [gpu.storage('particles A0', cap * 16), gpu.storage('particles A1', cap * 16)];
    this.pb = [gpu.storage('particles B0', cap * 8), gpu.storage('particles B1', cap * 8)];
    this.counts = gpu.storage('counts', 16);
    this.acc = gpu.storage('accumulator', n * 16);
    this.vel = gpu.storage('velocity', n * 16);
    this.rho = gpu.storage('density', n * 4);
    this.geo = gpu.storage('geometry', n * 4);
    this.params = gpu.uniform('params', 96);

    // multigrid storage, all levels back to back
    let total = 0;
    for (let l = 0; l <= LEVELS; l++) {
      this.levelOff.push(total);
      total += (W >> l) * (H >> l);
    }
    this.mA = gpu.storage('mg A', total * 16);
    this.mask = gpu.storage('mg finest', n * 4);
    this.mB = gpu.storage('mg b', total * 4);
    this.mP = gpu.storage('mg p', total * 4);
    this.X = gpu.storage('pressure', n * 4);
    this.D = gpu.storage('cg direction', n * 4);
    this.Q = gpu.storage('cg Ad', n * 4);
    this.tiles = gpu.storage('cg tiles', (n / 256) * 4);
    this.scal = gpu.storage('cg scalars', 16);
    this.nodes = gpu.storage('tree', cw * ch * 8);
    this.tally = gpu.storage('tally', cw * ch * 8);
    this.statsSize = (cw * ch + 1) * 16;
    this.stats = gpu.storage('stats', this.statsSize);
    for (let i = 0; i < 4; i++)
      this.staging.push({
        buf: device.createBuffer({ size: this.statsSize, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
        busy: false,
      });
    for (let i = 0; i < MAX_EMITTERS; i++) this.emitBufs.push(gpu.uniform('emitter', 48));
    this.addBuf = gpu.uniform('add', 16);
    this.treeBuf = gpu.uniform('tree level', 32);

    // key histogram plus two summary levels plus the grand total
    const k1 = Math.ceil(n / 256);
    const k2 = Math.ceil(k1 / 256);
    this.keys = gpu.storage('keys', (n + k1 + k2) * 4);
    this.totalBuf = gpu.storage('sort total', 16);

    this.pipe = pipes;
    this.makeBindings(n, k1, k2);
    this.uploadGeometry();
  }

  private makeBindings(n: number, k1: number, k2: number) {
    const { gpu, pipe, device } = this;
    const two = <T,>(f: (i: number) => T) => [f(0), f(1)];
    const level = (l: number, color: number) => {
      const b = gpu.uniform(`level ${l}`, 32);
      const d = new ArrayBuffer(32);
      const u = new Uint32Array(d);
      u.set([this.levelOff[l], this.W >> l, this.H >> l, color]);
      if (l < LEVELS) u.set([this.levelOff[l + 1], this.W >> (l + 1), this.H >> (l + 1)], 4);
      new Float32Array(d)[7] = 1.0;
      device.queue.writeBuffer(b, 0, d);
      return b;
    };
    for (let l = 0; l < LEVELS; l++) this.levelBufs.push({ red: level(l, 0), black: level(l, 1) });
    const scan = (src: number, count: number, dst: number, last: boolean) => {
      const b = gpu.uniform('scan', 16);
      device.queue.writeBuffer(b, 0, new Uint32Array([src, count, dst, last ? 1 : 0]));
      return {
        up: gpu.bind(pipe.up, [b, this.keys]),
        down: gpu.bind(pipe.down, [b, this.keys]),
        n: Math.ceil(count / 256),
      };
    };
    const scans = [scan(0, n, n, false), scan(n, k1, n + k1, false)];
    const b = gpu.uniform('scan', 16);
    device.queue.writeBuffer(b, 0, new Uint32Array([n + k1, k2, n + k1 + k2 - 1, 1]));
    scans.push({ up: scans[1].up, down: gpu.bind(pipe.down, [b, this.keys]), n: 1 });

    this.bg = {
      emit: this.emitBufs.map((e) => two((i) => gpu.bind(pipe.emit, [this.params, e, this.pa[i], this.pb[i], this.counts, this.geo, this.rho]))),
      add: gpu.bind(pipe.add, [this.params, this.counts, this.addBuf]),
      set: gpu.bind(pipe.set, [this.counts, this.totalBuf]),
      count: two((i) => gpu.bind(pipe.count, [this.params, this.pa[i], this.counts, this.keys])),
      scatter: two((i) => gpu.bind(pipe.scatter, [this.params, this.pa[i], this.counts, this.keys, this.pb[i], this.pa[1 - i], this.pb[1 - i]])),
      scan: scans,
      p2g: two((i) => gpu.bind(pipe.p2g, [this.params, this.pa[i], this.pb[i], this.counts, this.acc])),
      grid: gpu.bind(pipe.grid, [this.params, this.acc, this.geo, this.vel, this.rho]),
      setup: gpu.bind(pipe.setup, [this.params, this.vel, this.geo, this.rho, this.mask, this.mB, this.X, this.mP]),
      coarsen: this.levelBufs.map((l, i) => (i ? gpu.bind(pipe.coarsen, [l.red, this.mA]) : gpu.bind(pipe.coarsen0, [l.red, this.mA, this.mask]))),
      smooth: this.levelBufs.map((l, i) => {
        const [p, a] = i ? [pipe.smooth, this.mA] : [pipe.smooth0, this.mask];
        return { red: gpu.bind(p, [l.red, a, this.mB, this.mP]), black: gpu.bind(p, [l.black, a, this.mB, this.mP]) };
      }),
      restrict: this.levelBufs.map((l, i) => gpu.bind(i ? pipe.restrict : pipe.restrict0, [l.red, i ? this.mA : this.mask, this.mB, this.mP])),
      prolong: this.levelBufs.map((l, i) => gpu.bind(i ? pipe.prolong : pipe.prolong0, [l.red, i ? this.mA : this.mask, this.mP])),
      tree: gpu.bind(pipe.tree, [this.treeBuf, this.mA, this.mB, this.mP, this.nodes]),
      cgRZ: gpu.bind(pipe.cgDot, [this.params, this.mB, this.mP, this.tiles]),
      cgDQ: gpu.bind(pipe.cgDot, [this.params, this.D, this.Q, this.tiles]),
      cgReduce: [0, 1, 2].map((mode) => {
        const m = gpu.uniform('cg mode', 16);
        device.queue.writeBuffer(m, 0, new Uint32Array([mode, n / 256, 0, 0]));
        return gpu.bind(pipe.cgReduce, [m, this.tiles, this.scal]);
      }),
      cgDir: gpu.bind(pipe.cgDir, [this.params, this.mP, this.scal, this.D]),
      cgApply: gpu.bind(pipe.cgApply, [this.params, this.mask, this.D, this.Q]),
      cgStep: gpu.bind(pipe.cgStep, [this.params, this.scal, this.D, this.Q, this.X, this.mB, this.mP]),
      project: gpu.bind(pipe.project, [this.params, this.X, this.geo, this.vel]),
      g2p: two((i) => gpu.bind(pipe.g2p, [this.params, this.pa[i], this.pb[i], this.counts, this.vel, this.geo, this.rho, this.tally])),
      stats: gpu.bind(pipe.stats, [this.params, this.vel, this.rho, this.tally, this.counts, this.stats]),
    };
  }

  /** Call after editing world.cells, with the edited window if it is known. */
  uploadGeometry(x0 = 0, y0 = 0, x1 = this.W, y1 = this.H) {
    const { device, world, W, H } = this;
    const ax = Math.max(0, x0 - 2);
    const ay = Math.max(0, y0 - 2);
    const bx = Math.min(W, x1 + 2);
    const by = Math.min(H, y1 + 2);
    const data = restField(world, ax, ay, bx, by);
    const w = bx - ax;
    if (w === W) device.queue.writeBuffer(this.geo, ay * W * 4, data);
    else for (let y = ay; y < by; y++) device.queue.writeBuffer(this.geo, (y * W + ax) * 4, data, (y - ay) * w, w);
    const tree = coarseTree(world);
    device.queue.writeBuffer(this.nodes, 0, tree.nodes);
    device.queue.writeBuffer(this.treeBuf, 0, new Uint32Array([this.levelOff[LEVELS], world.cw, world.ch, tree.count, 0, 0, 0, 0]));
  }

  /** Forget the fractional particle owed by an emitter that is off. */
  skipEmitter(slot: number) {
    this.carry[slot] = 0;
  }

  /** Remove plaster in a disc. Returns true if anything changed. */
  carve(x: number, y: number, r: number): boolean {
    const { W, H, cells } = this.world;
    let changed = false;
    for (let j = Math.max(6, Math.floor(y - r)); j <= Math.min(H - 8, Math.ceil(y + r)); j++)
      for (let i = Math.max(6, Math.floor(x - r)); i <= Math.min(W - 7, Math.ceil(x + r)); i++)
        if ((i - x) ** 2 + (j - y) ** 2 <= r * r && cells[j * W + i] === SOLID) {
          cells[j * W + i] = 0;
          changed = true;
        }
    if (changed) this.uploadGeometry(Math.floor(x - r), Math.floor(y - r), Math.ceil(x + r) + 1, Math.ceil(y + r) + 1);
    return changed;
  }

  isOpen(x: number, y: number): boolean {
    const { W, H, cells } = this.world;
    const i = Math.floor(x);
    const j = Math.floor(y);
    if (i < 0 || j < 0 || i >= W || j >= H) return false;
    return cells[j * W + i] !== SOLID && cells[j * W + i] !== SINK;
  }

  private writeParams(last: boolean) {
    const f = new Float32Array(this.paramData);
    const u = new Uint32Array(this.paramData);
    const t = this.tuning;
    const { cw, ch } = this.world;
    u.set([this.W, this.H, cw, ch], 0);
    f.set([this.gravityDir[0] * t.gravity, this.gravityDir[1] * t.gravity, t.flip, this.world.maze.preset.ppc], 4);
    f.set([t.kOver, t.kUnder, t.threshold, t.vmax], 8);
    f[12] = 0.9945;
    u[13] = this.frame;
    u[14] = last ? 1 : 0;
    u[15] = this.maxParticles;
    if (this.stir) f.set([this.stir.x, this.stir.y, this.stir.vx, this.stir.vy, this.stir.r], 16);
    else f.fill(0, 16, 21);
    f[21] = this.dyeFade;
    this.device.queue.writeBuffer(this.params, 0, this.paramData);
  }

  /** Records one displayed frame: pour, sort, then `sub` full fluid steps. */
  encode(enc: GPUCommandEncoder, emitters: Emitter[], sub: number, ts?: (name: string) => GPUComputePassTimestampWrites | undefined) {
    const { pipe, bg, device, W, H } = this;
    for (const e of emitters) this.reach(e.y);
    const ppc = this.world.maze.preset.ppc;
    this.frame++;
    this.writeParams(true);
    if (sub <= 0) return;

    // --- pour: a thin slab per fluid step, exactly as thick as the stream moves on in one
    let born = 0;
    const jobs: { slot: number; n: number }[] = [];
    emitters.slice(0, MAX_EMITTERS).forEach((e, slot) => {
      const len = Math.hypot(e.vx, e.vy);
      const exact = e.halfWidth * 2 * len * ppc + this.carry[slot];
      const n = Math.floor(exact);
      this.carry[slot] = exact - n;
      if (n <= 0) return;
      const d = new ArrayBuffer(48);
      const f = new Float32Array(d);
      f.set([e.x, e.y, e.halfWidth, len, e.vx, e.vy, e.dye, 0, e.spread]);
      new Uint32Array(d)[7] = n;
      new Uint32Array(d)[9] = born;
      device.queue.writeBuffer(this.emitBufs[slot], 0, d);
      jobs.push({ slot, n });
      born += n;
    });
    device.queue.writeBuffer(this.addBuf, 0, new Uint32Array([born, 0, 0, 0]));
    born *= sub;

    // The GPU owns the exact particle count. The CPU only needs an upper bound to size
    // dispatches: the last count read back plus everything poured since.
    this.emitted += born;
    this.bound = Math.min(this.maxParticles, this.bound + born);
    const groups = (this.groups = Math.max(1, Math.ceil(this.bound / 256)));

    enc.clearBuffer(this.keys);
    enc.clearBuffer(this.tally);
    let pass = enc.beginComputePass({ label: 'sort', timestampWrites: ts?.('sort') });
    // --- counting sort by cell; the dead are dropped here
    pass.setPipeline(pipe.count);
    pass.setBindGroup(0, bg.count[this.parity]);
    pass.dispatchWorkgroups(groups);
    pass.setPipeline(pipe.up);
    for (let i = 0; i < 2; i++) {
      pass.setBindGroup(0, bg.scan[i].up);
      pass.dispatchWorkgroups(bg.scan[i].n);
    }
    pass.setPipeline(pipe.down);
    for (let i = 2; i >= 0; i--) {
      pass.setBindGroup(0, bg.scan[i].down);
      pass.dispatchWorkgroups(bg.scan[i].n);
    }
    pass.setPipeline(pipe.scatter);
    pass.setBindGroup(0, bg.scatter[this.parity]);
    pass.dispatchWorkgroups(groups);
    pass.end();
    // after scattering, the start index of the last key has advanced to the total
    enc.copyBufferToBuffer(this.keys, (W * H - 1) * 4, this.totalBuf, 12, 4);
    this.parity ^= 1;

    for (let s = 0; s < sub; s++) {
      enc.clearBuffer(this.acc);
      pass = enc.beginComputePass({ label: 'p2g', timestampWrites: ts?.('p2g') });
      if (s === 0) {
        pass.setPipeline(pipe.set);
        pass.setBindGroup(0, bg.set);
        pass.dispatchWorkgroups(1);
      }
      for (const j of jobs) {
        pass.setPipeline(pipe.emit);
        pass.setBindGroup(0, bg.emit[j.slot][this.parity]);
        pass.dispatchWorkgroups(Math.ceil(j.n / 256));
      }
      if (jobs.length) {
        pass.setPipeline(pipe.add);
        pass.setBindGroup(0, bg.add);
        pass.dispatchWorkgroups(1);
      }
      pass.setPipeline(pipe.p2g);
      pass.setBindGroup(0, bg.p2g[this.parity]);
      pass.dispatchWorkgroups(groups);
      pass.end();

      pass = enc.beginComputePass({ label: 'pressure', timestampWrites: ts?.('pressure') });
      this.encodePressure(pass, this.tuning.cycles);
      pass.setPipeline(pipe.project);
      pass.setBindGroup(0, bg.project);
      pass.dispatchWorkgroups(W / 16, this.rows / 16);
      pass.end();

      pass = enc.beginComputePass({ label: 'g2p', timestampWrites: ts?.('g2p') });
      pass.setPipeline(pipe.g2p);
      pass.setBindGroup(0, bg.g2p[this.parity]);
      pass.dispatchWorkgroups(groups);
      pass.end();
      this.substeps++;
    }

    pass = enc.beginComputePass({ label: 'stats' });
    pass.setPipeline(pipe.stats);
    pass.setBindGroup(0, bg.stats);
    pass.dispatchWorkgroups(this.world.cw, this.world.ch);
    pass.end();
    const slot = this.staging.find((q) => !q.busy);
    if (slot && this.onStats) {
      slot.busy = true;
      enc.copyBufferToBuffer(this.stats, 0, slot.buf, 0, this.statsSize);
      this.pendingStats = { slot, at: this.substeps, sub, emitted: this.emitted };
    }
  }
  private pendingStats: { slot: { buf: GPUBuffer; busy: boolean }; at: number; sub: number; emitted: number } | null = null;

  /** Water can fall about 22 cells per frame and the read-back is a few frames old. */
  private reach(y: number) {
    this.rows = Math.max(this.rows, Math.min(this.H, Math.ceil((y + 128) / PITCH) * PITCH));
  }

  /** Forces, then solve for the pressure that makes the water incompressible. */
  encodePressure(pass: GPUComputePassEncoder, cycles: number) {
    const { pipe, bg, W, rows: H } = this;
    pass.setPipeline(pipe.grid);
    pass.setBindGroup(0, bg.grid);
    pass.dispatchWorkgroups(W / 16, H / 16);
    pass.setPipeline(pipe.setup);
    pass.setBindGroup(0, bg.setup);
    pass.dispatchWorkgroups(W / 16, H / 16);
    for (let l = 0; l < LEVELS; l++) {
      pass.setPipeline(l ? pipe.coarsen : pipe.coarsen0);
      pass.setBindGroup(0, bg.coarsen[l]);
      pass.dispatchWorkgroups(Math.ceil((W >> (l + 1)) / 8), Math.ceil((H >> (l + 1)) / 8));
    }
    const full = (p: GPUComputePipeline, g: GPUBindGroup) => {
      pass.setPipeline(p);
      pass.setBindGroup(0, g);
      pass.dispatchWorkgroups(W / 16, H / 16);
    };
    const reduce = (mode: number) => {
      pass.setPipeline(pipe.cgReduce);
      pass.setBindGroup(0, bg.cgReduce[mode]);
      pass.dispatchWorkgroups(1);
    };
    for (let c = 0; c < cycles; c++) {
      this.vcycle(pass);
      full(pipe.cgDot, bg.cgRZ);
      reduce(c === 0 ? 0 : 1);
      full(pipe.cgDir, bg.cgDir);
      full(pipe.cgApply, bg.cgApply);
      full(pipe.cgDot, bg.cgDQ);
      reduce(2);
      full(pipe.cgStep, bg.cgStep);
    }
  }

  private vcycle(pass: GPUComputePassEncoder) {
    const { pipe, bg, W, rows: H } = this;
    const sweep = (l: number, first: 'red' | 'black', n: number) => {
      const x = Math.ceil((W >> l) / 16);
      const y = Math.ceil((H >> l) / 16);
      const second = first === 'red' ? 'black' : 'red';
      for (let k = 0; k < n; k++) {
        pass.setBindGroup(0, bg.smooth[l][first]);
        pass.dispatchWorkgroups(x, y);
        pass.setBindGroup(0, bg.smooth[l][second]);
        pass.dispatchWorkgroups(x, y);
      }
    };
    for (let l = 0; l < LEVELS; l++) {
      pass.setPipeline(l ? pipe.smooth : pipe.smooth0);
      sweep(l, 'red', l === 0 ? this.tuning.sweeps : this.tuning.coarseSweeps);
      pass.setPipeline(l ? pipe.restrict : pipe.restrict0);
      pass.setBindGroup(0, bg.restrict[l]);
      pass.dispatchWorkgroups(Math.ceil((W >> (l + 1)) / 8), Math.ceil((H >> (l + 1)) / 8));
    }
    pass.setPipeline(pipe.tree);
    pass.setBindGroup(0, bg.tree);
    pass.dispatchWorkgroups(1);
    for (let l = LEVELS - 1; l >= 0; l--) {
      const g = l ? 8 : 16;
      pass.setPipeline(l ? pipe.prolong : pipe.prolong0);
      pass.setBindGroup(0, bg.prolong[l]);
      pass.dispatchWorkgroups(Math.ceil((W >> l) / g), Math.ceil((H >> l) / g));
      pass.setPipeline(l ? pipe.smooth : pipe.smooth0);
      sweep(l, 'black', l === 0 ? this.tuning.sweeps : this.tuning.coarseSweeps);
    }
  }

  /** Call right after queue.submit. */
  afterSubmit() {
    const p = this.pendingStats;
    if (!p) return;
    this.pendingStats = null;
    p.slot.buf.mapAsync(GPUMapMode.READ).then(
      () => {
        if (this.destroyed) return;
        const u = new Uint32Array(p.slot.buf.getMappedRange());
        const u0 = u[0];
        const n = this.world.cw * this.world.ch;
        const s: SimStats = {
          particles: u[0],
          occ: new Float32Array(n),
          ke: new Float32Array(n),
          dye: new Float32Array(n),
          foam: new Float32Array(n),
          at: p.at,
        };
        const ppc = this.world.maze.preset.ppc;
        for (let i = 0; i < n; i++) {
          s.occ[i] = (u[i * 4 + 4] & 0xffff) / (PITCH * PITCH);
          s.ke[i] = u[i * 4 + 5] / 64 / (PITCH * PITCH);
          s.dye[i] = u[i * 4 + 6] / 255 / ppc / p.sub / (PITCH * PITCH);
          s.foam[i] = u[i * 4 + 7] / 255 / ppc / p.sub / (PITCH * PITCH);
        }
        for (let i = n - 1; i >= 0; i--)
          if (u[i * 4 + 4]) {
            this.reach((Math.floor(i / this.world.cw) + 1) * PITCH);
            break;
          }
        p.slot.buf.unmap();
        this.bound = Math.min(this.maxParticles, u0 + this.emitted - p.emitted);
        p.slot.busy = false;
        this.onStats?.(s);
      },
      () => {},
    );
  }

  destroy() {
    this.destroyed = true;
    for (const b of [...this.pa, ...this.pb, this.counts, this.acc, this.vel, this.rho, this.geo, this.mA, this.mask, this.mB, this.mP, this.X, this.D, this.Q, this.tiles, this.scal, this.nodes, this.tally, this.stats, this.keys, this.totalBuf])
      b.destroy();
    for (const s of this.staging) if (!s.busy) s.buf.destroy();
  }
}
