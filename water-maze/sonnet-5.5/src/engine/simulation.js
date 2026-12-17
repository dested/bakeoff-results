// GPU fluid simulation: owns every buffer and records one substep at a time.
import * as S from './shaders/sim.js';
import * as G from './shaders/grid.js';
import { buildGeometry, buildCoarseTree, mgFactors } from './maze.js';

export const PARTICLE_BYTES = 24;
const SORT_EVERY = 6;

const U = GPUBufferUsage;

export class Simulation {
  constructor(device, layout, capacity) {
    this.device = device;
    this.layout = layout;
    this.capacity = capacity;
    const { W, H, P } = layout;
    this.stride = W + 1;
    this.nodes = (W + 1) * (H + 1);
    this.offx = (P - (layout.ox % P)) % P;
    this.offy = (P - (layout.oy % P)) % P;
    this.cur = 0;
    this.substeps = 0;
    this.cycles = 2;
    this.sweeps = 2;
    this.useTree = true;
    this._buffers = [];
    this._makeBuffers();
    this._makePipelines();
    this._makeBindGroups();
    this.paramData = new ArrayBuffer(128);
    this.paramF = new Float32Array(this.paramData);
    this.paramU = new Uint32Array(this.paramData);
  }

  _buf(size, usage, label) {
    const b = this.device.createBuffer({ size: Math.ceil(size / 4) * 4, usage, label });
    this._buffers.push(b);
    return b;
  }

  _makeBuffers() {
    const { W, H, P } = this.layout;
    const n = this.nodes;
    const store = U.STORAGE | U.COPY_DST;
    this.params = this._buf(128, U.UNIFORM | U.COPY_DST, 'params');
    this.particles = [0, 1].map((i) => this._buf(this.capacity * PARTICLE_BYTES, store | U.COPY_SRC, 'particles' + i));
    this.state = this._buf(48, store | U.COPY_SRC, 'state');
    this.args = this._buf(28, store | U.INDIRECT, 'args');
    this.accum = this._buf(n * 16, store, 'accum');
    this.count = this._buf(n * 4, store | U.COPY_SRC, 'count');
    this.solid = this._buf(n * 4, store, 'solid');
    this.sdf = this._buf(n * 4, store, 'sdf');
    this.mazeSdf = this._buf(n * 4, store, 'mazeSdf');
    this.openSdf = this._buf(n * 4, store, 'openSdf');
    this.grid = this._buf(n * 16, store | U.COPY_SRC, 'grid');
    this.flux = this._buf(n * 8, store, 'flux');

    // Multigrid pyramid.
    const factors = mgFactors(P);
    this.levels = [{ w: W, h: H, stride: this.stride, factor: 1, offx: 0, offy: 0 }];
    let h = 1;
    factors.forEach((f, i) => {
      h *= f;
      this.levels.push({
        w: Math.ceil((W + this.offx) / h),
        h: Math.ceil((H + this.offy) / h),
        factor: f,
        offx: i === 0 ? this.offx : 0,
        offy: i === 0 ? this.offy : 0,
      });
    });
    this.levels.forEach((l, i) => {
      if (i > 0) l.stride = l.w;
      const size = i === 0 ? n : l.w * l.h;
      l.st = this._buf(size * 16, store, 'st' + i);
      l.b = this._buf(size * 4, store, 'b' + i);
      l.x = this._buf(size * 4, store, 'x' + i);
      l.uniform = this._buf(48, U.UNIFORM | U.COPY_DST, 'level' + i);
      const fine = this.levels[Math.max(0, i - 1)];
      const data = new ArrayBuffer(48);
      const u = new Uint32Array(data);
      const fv = new Float32Array(data);
      u.set([l.w, l.h, l.stride, l.factor, fine.w, fine.h, fine.stride]);
      // Galerkin aggregation is too stiff; scale the coarse operator down.
      fv[7] = i === 0 ? 1 : Math.pow(1 / l.factor, i === this.levels.length - 1 ? 0.7 : 0.5);
      u[8] = l.offx;
      u[9] = l.offy;
      this.device.queue.writeBuffer(l.uniform, 0, data);
    });
    const top = this.levels[this.levels.length - 1];
    this.order = this._buf(top.w * top.h * 16, store, 'order');

    const bw = Math.ceil(W / 4);
    const bh = Math.ceil(H / 4);
    this.binCount = bw * bh + 1;
    this.bins = this._buf(this.binCount * 4, store, 'bins');
    this.blockCount = Math.ceil(this.binCount / 256);
    this.blocks = this._buf(this.blockCount * 4, store, 'blocks');
  }

  _pipe(code, entryPoint = 'main', constants) {
    this._modules ??= new Map();
    let m = this._modules.get(code);
    if (!m) {
      m = this.device.createShaderModule({ code });
      this._modules.set(code, m);
    }
    return this.device.createComputePipeline({
      layout: 'auto',
      compute: { module: m, entryPoint, constants },
    });
  }

  _makePipelines() {
    this.pl = {
      emit: this._pipe(S.emitWGSL),
      args: this._pipe(S.argsWGSL),
      p2g: this._pipe(S.p2gWGSL),
      g2p: this._pipe(S.g2pWGSL),
      gridVel: this._pipe(G.gridVelWGSL),
      setup: this._pipe(G.setupWGSL),
      coarsen: this._pipe(G.coarsenWGSL),
      red: this._pipe(G.smoothWGSL, 'main', { COLOR: 0 }),
      black: this._pipe(G.smoothWGSL, 'main', { COLOR: 1 }),
      restrict: this._pipe(G.restrictWGSL),
      prolong: this._pipe(G.prolongWGSL),
      tree: this._pipe(G.treeWGSL),
      project: this._pipe(G.projectWGSL),
      flux: this._pipe(G.fluxWGSL),
      dissolve: this._pipe(G.dissolveWGSL),
      sortCount: this._pipe(S.sortCountWGSL),
      scanLocal: this._pipe(S.scanWGSL, 'local'),
      scanGlobal: this._pipe(S.scanWGSL, 'global'),
      scanAdd: this._pipe(S.scanWGSL, 'add'),
      scatter: this._pipe(S.scatterWGSL),
      sortDone: this._pipe(S.sortDoneWGSL),
    };
  }

  _bg(pipeline, buffers) {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((b, binding) => ({ binding, resource: { buffer: b } })),
    });
  }

  _makeBindGroups() {
    const p = this.pl;
    const l0 = this.levels[0];
    const P = this.params;
    const both = (fn) => [0, 1].map(fn);
    this.bg = {
      emit: both((i) => this._bg(p.emit, [P, this.particles[i], this.state, this.count, this.solid])),
      args: this._bg(p.args, [P, this.state, this.args]),
      p2g: both((i) => this._bg(p.p2g, [P, this.particles[i], this.accum, this.count, this.state])),
      g2p: both((i) => this._bg(p.g2p, [P, this.particles[i], this.grid, this.sdf, this.state, this.count])),
      gridVel: this._bg(p.gridVel, [P, this.accum, this.solid, this.grid]),
      setup: this._bg(p.setup, [P, this.grid, this.count, this.solid, l0.st, l0.b, l0.x]),
      project: this._bg(p.project, [P, l0.x, this.count, this.solid, this.grid]),
      flux: this._bg(p.flux, [P, this.grid, this.count, this.flux]),
      dissolve: this._bg(p.dissolve, [P, this.mazeSdf, this.openSdf, this.sdf, this.solid]),
      sortCount: both((i) => this._bg(p.sortCount, [P, this.particles[i], this.bins, this.state])),
      scanLocal: this._bg(p.scanLocal, [this.bins, this.blocks]),
      scanGlobal: this.device.createBindGroup({
        layout: p.scanGlobal.getBindGroupLayout(0),
        entries: [{ binding: 1, resource: { buffer: this.blocks } }],
      }),
      scanAdd: this._bg(p.scanAdd, [this.bins, this.blocks]),
      scatter: both((i) => this._bg(p.scatter, [P, this.particles[i], this.bins, this.state, this.particles[1 - i]])),
      sortDone: this._bg(p.sortDone, [this.bins, this.state]),
    };
    this.levels.forEach((l, i) => {
      l.red = this._bg(p.red, [l.uniform, l.st, l.b, l.x]);
      l.black = this._bg(p.black, [l.uniform, l.st, l.b, l.x]);
      if (i > 0) {
        const f = this.levels[i - 1];
        l.coarsen = this._bg(p.coarsen, [l.uniform, f.st, l.st]);
        l.restrict = this._bg(p.restrict, [l.uniform, f.st, f.b, f.x, l.b, l.x]);
        l.prolong = this._bg(p.prolong, [l.uniform, f.st, l.x, f.x]);
      }
    });
    const top = this.levels[this.levels.length - 1];
    this.bg.tree = this._bg(p.tree, [top.st, top.b, top.x, this.order]);
  }

  // Pad a W x H field to the (W+1) x (H+1) node layout.
  _pad(src, Type, fill) {
    const { W, H } = this.layout;
    const out = new Type(this.nodes).fill(fill);
    for (let j = 0; j < H; j++) out.set(src.subarray(j * W, (j + 1) * W), j * this.stride);
    return out;
  }

  setMaze(maze) {
    const geo = buildGeometry(maze, this.layout);
    const q = this.device.queue;
    const solid = this._pad(geo.solid, Uint32Array, 1);
    const sdf = this._pad(geo.sdf, Float32Array, -1);
    q.writeBuffer(this.solid, 0, solid);
    q.writeBuffer(this.sdf, 0, sdf);
    q.writeBuffer(this.mazeSdf, 0, sdf);
    // The same tank with every interior wall removed, for the dissolve.
    const open = {
      ...maze,
      hWall: maze.hWall.map((v, i) => (i < maze.cols || i >= maze.rows * maze.cols ? v : 0)),
      vWall: maze.vWall.map((v, i) => (i % (maze.cols + 1) === 0 || i % (maze.cols + 1) === maze.cols ? v : 0)),
      entrance: -5,
    };
    for (let c = 0; c < maze.cols; c++) {
      open.hWall[c] = 0;
      open.hWall[maze.rows * maze.cols + c] = 0;
    }
    q.writeBuffer(this.openSdf, 0, this._pad(buildGeometry(open, this.layout).sdf, Float32Array, -1));
    const tree = buildCoarseTree(geo.solid, this.layout, this.offx, this.offy);
    q.writeBuffer(this.order, 0, tree.data);
    this.useTree = true;
    this.geometry = geo;
  }

  reset() {
    const enc = this.device.createCommandEncoder();
    for (const b of [this.state, this.args, this.count, this.accum, this.flux, this.grid]) enc.clearBuffer(b);
    for (const l of this.levels) enc.clearBuffer(l.x);
    this.device.queue.submit([enc.finish()]);
    this.substeps = 0;
  }

  writeParams(v) {
    const f = this.paramF;
    const u = this.paramU;
    const { W, H } = this.layout;
    u.set([W, H, this.stride, this.nodes], 0);
    f.set([v.dt, v.gravity, v.ppc, v.stiffness], 4);
    u.set([this.capacity, v.emitA, v.emitB, Math.min(v.maxAlive, this.capacity)], 8);
    f.set(v.nozzle, 12);
    f.set(v.pour, 16);
    f.set(v.mouse, 20);
    f.set([v.mouseRadius, v.vmax, v.time, v.basinY], 24);
    f.set([v.fluxAlpha, v.dissolveR, v.dissolveX, v.dissolveY], 28);
    this.device.queue.writeBuffer(this.params, 0, this.paramData);
    this.emitCount = v.emitA + v.emitB;
  }

  _run(pass, pipeline, bg, x, y = 1) {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(x, y);
  }

  _indirect(pass, pipeline, bg) {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroupsIndirect(this.args, 0);
  }

  _sort(enc) {
    enc.clearBuffer(this.bins);
    const pass = enc.beginComputePass();
    this._indirect(pass, this.pl.sortCount, this.bg.sortCount[this.cur]);
    this._run(pass, this.pl.scanLocal, this.bg.scanLocal, this.blockCount);
    this._run(pass, this.pl.scanGlobal, this.bg.scanGlobal, 1);
    this._run(pass, this.pl.scanAdd, this.bg.scanAdd, this.blockCount);
    this._indirect(pass, this.pl.scatter, this.bg.scatter[this.cur]);
    this._run(pass, this.pl.sortDone, this.bg.sortDone, 1);
    pass.end();
    this.cur = 1 - this.cur;
  }

  _smooth(pass, l, n) {
    const x = Math.ceil(Math.ceil(l.w / 2) / 8);
    const y = Math.ceil(l.h / 8);
    for (let i = 0; i < n; i++) {
      this._run(pass, this.pl.red, l.red, x, y);
      this._run(pass, this.pl.black, l.black, x, y);
    }
  }

  _vcycle(pass, i) {
    const l = this.levels[i];
    const last = this.levels.length - 1;
    if (i === last) {
      if (this.useTree) this._run(pass, this.pl.tree, this.bg.tree, 1);
      else this._smooth(pass, l, 12);
      return;
    }
    const sweeps = i === 0 ? this.sweeps : 2;
    this._smooth(pass, l, sweeps);
    const c = this.levels[i + 1];
    this._run(pass, this.pl.restrict, c.restrict, Math.ceil(c.w / 8), Math.ceil(c.h / 8));
    this._vcycle(pass, i + 1);
    this._run(pass, this.pl.prolong, c.prolong, Math.ceil(l.w / 8), Math.ceil(l.h / 8));
    this._smooth(pass, l, sweeps);
  }

  encodeSubstep(enc, timestampWrites) {
    const { W, H } = this.layout;
    if (this.substeps % SORT_EVERY === 0 && this.substeps > 0) this._sort(enc);
    this.substeps++;

    let pass = enc.beginComputePass(timestampWrites ? { timestampWrites } : undefined);
    if (this.emitCount > 0) this._run(pass, this.pl.emit, this.bg.emit[this.cur], Math.ceil(this.emitCount / 64));
    this._run(pass, this.pl.args, this.bg.args, 1);
    pass.end();
    enc.clearBuffer(this.accum);
    enc.clearBuffer(this.count);

    pass = enc.beginComputePass();
    const nx = Math.ceil((W + 1) / 8);
    const ny = Math.ceil((H + 1) / 8);
    const cx = Math.ceil(W / 8);
    const cy = Math.ceil(H / 8);
    this._indirect(pass, this.pl.p2g, this.bg.p2g[this.cur]);
    this._run(pass, this.pl.gridVel, this.bg.gridVel, nx, ny);
    this._run(pass, this.pl.setup, this.bg.setup, cx, cy);
    for (let i = 1; i < this.levels.length; i++) {
      const c = this.levels[i];
      this._run(pass, this.pl.coarsen, c.coarsen, Math.ceil(c.w / 8), Math.ceil(c.h / 8));
    }
    for (let k = 0; k < this.cycles; k++) this._vcycle(pass, 0);
    this._run(pass, this.pl.project, this.bg.project, nx, ny);
    this._indirect(pass, this.pl.g2p, this.bg.g2p[this.cur]);
    pass.end();
  }

  encodeFlux(pass) {
    const { W, H } = this.layout;
    this._run(pass, this.pl.flux, this.bg.flux, Math.ceil(W / 8), Math.ceil(H / 8));
  }

  encodeDissolve(pass) {
    const { W, H } = this.layout;
    this._run(pass, this.pl.dissolve, this.bg.dissolve, Math.ceil(W / 8), Math.ceil(H / 8));
  }

  destroy() {
    for (const b of this._buffers) b.destroy();
  }
}
