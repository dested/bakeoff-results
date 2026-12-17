import common from './wgsl/common.wgsl?raw';
import particlesW from './wgsl/particles.wgsl?raw';
import gridW from './wgsl/grid.wgsl?raw';
import pcgW from './wgsl/pcg.wgsl?raw';
import coarseW from './wgsl/coarse.wgsl?raw';
import scanW from './wgsl/scan.wgsl?raw';
import maskW from './wgsl/mask.wgsl?raw';
import statsW from './wgsl/stats.wgsl?raw';
import { compileCoarse } from './coarse.js';
import { canPass } from '../maze.js';

const { STORAGE: ST, COPY_DST: CD, COPY_SRC: CS, UNIFORM: UN, MAP_READ: MR } = {
  STORAGE: 0x80, COPY_DST: 0x8, COPY_SRC: 0x4, UNIFORM: 0x40, MAP_READ: 0x1,
};

const pipes = new WeakMap();

export class Sim {
  constructor(device, { M, N, pitch, ppc, cap }) {
    Object.assign(this, { device, M, N, pitch, ppc, cap });
    this.nx = M * pitch; this.ny = N * pitch; this.n = this.nx * this.ny;
    this.known = 0; this.asked = 0; this.knownAsked = 0;
    this.iters = 4; this.nu = 1; this.exact = false; this.sortEvery = 6; this.frame = 0; this.flipIdx = 0; this.sinceSort = 0;
    this.grav = 150 * pitch; this.flip = 0.97; this.drift = 0.35; this.thr = 0.18;
    this.stats = { count: 0, drained: 0, emitted: 0, lost: 0, hot: 0, cells: new Float32Array(M * N), ke: new Float32Array(M * N), cg: null };
    this.emitter = { on: false, x: this.nx / 2, y: 4, half: pitch * 0.5, speed: pitch * 12, dx: 0, dy: 1, ink: 0.2 };
    this.stir = null;
    this.prof = null;
    this.#buffers();
    this.p = pipes.get(device);
    if (!this.p) throw new Error('Sim.prepare(device) has to finish first');
    this.#bind();
  }

  #buf(size, usage = ST, label) { const b = this.device.createBuffer({ size: Math.max(16, Math.ceil(size / 4) * 4), usage, label }); (this.all ??= []).push(b); return b; }

  #buffers() {
    const n = this.n, b = (this.b = {});
    b.P = this.#buf(128, UN | CD, 'P');
    b.S = this.#buf(32, ST | CD | CS, 'S');
    b.pv = [0, 1].map((i) => this.#buf(this.cap * 16, ST | CD, 'pv' + i));
    b.ca = [0, 1].map((i) => this.#buf(this.cap * 16, ST | CD, 'ca' + i));
    b.g = this.#buf(n * 16, ST | CD, 'g');
    b.F = [0, 1].map((i) => this.#buf(n * 16, ST, 'F' + i));
    b.solid = this.#buf(n * 4, ST | CS, 'solid');
    b.rest = this.#buf(n * 4, ST, 'rest');
    for (const k of ['ct', 'dens', 'x', 'r', 'inv', 'z', 'ap']) b[k] = this.#buf(n * 4, ST | CD | CS, k);
    b.p = [0, 1].map((i) => this.#buf(n * 4, ST | CD, 'p' + i));
    b.part = this.#buf((n / 256) * 8 + 2048, ST, 'part');
    b.C = this.#buf(32, ST | CS, 'C');
    b.cnt = this.#buf(n * 4, ST | CD, 'cnt');
    b.cnt1 = this.#buf(Math.ceil(n / 256) * 4 + 1024, ST, 'cnt1');
    b.cnt2 = this.#buf(1024, ST, 'cnt2');
    b.total = this.#buf(16, ST | CS, 'total');
    b.walls = this.#buf(this.M * this.N * 16, ST | CD, 'walls');
    b.stat = this.#buf(this.M * this.N * 8, ST | CD | CS, 'stat');
    b.cval = null;
    this.levels = []; // level 0 is the sim grid, the last one has one cell per maze cell
    let nx = this.nx, ny = this.ny;
    for (let l = 0, q; nx >= this.M; l++, nx /= q, ny /= q) {
      const per = nx / this.M; // cells per maze cell at this level
      q = per % 2 === 0 ? 2 : per === 1 ? 1 : per;
      const u = this.#buf(16, UN | CD, 'L' + l);
      this.device.queue.writeBuffer(u, 0, new Uint32Array([nx, ny, nx / q, ny / q]));
      this.levels.push(l === 0 ? { nx, ny, u } : { nx, ny, u, A: this.#buf(nx * ny * 16, ST, 'A' + l), r: this.#buf(nx * ny * 4, ST, 'r' + l), z: this.#buf(nx * ny * 4, ST, 'z' + l) });
      if (q === 1) break;
    }
    const blocks = [n, Math.ceil(n / 256), Math.ceil(n / 65536)];
    this.scanU = blocks.map((c) => { const u = this.#buf(16, UN | CD); this.device.queue.writeBuffer(u, 0, new Uint32Array([c, 0, 0, 0])); return u; });
    this.blocks = blocks;
    const size = this.statSize = 32 + 32 + this.M * this.N * 8;
    this.readbacks = Array.from({ length: 4 }, () => ({ buf: this.#buf(size, CD | MR), busy: false }));
  }

  // Compiled once per device, all at the same time: that keeps start-up short and changing the size instant.
  static async prepare(d) {
    const mod = (code, label) => d.createShaderModule({ code, label });
    const list = [
      [mod(common + particlesW, 'particles'), ['clampCount', 'emit', 'p2g', 'g2p', 'scount', 'sscatter']],
      [mod(common + gridW, 'grid'), ['normalize_', 'rhs', 'project', 'grow1', 'grow2']],
      [mod(pcgW, 'pcg'), ['spmv', 'update', 'initz', 'black', 'restrict0', 'blackUp', 'redDot', 'mkAlpha', 'mkBeta', 'cgReset', 'build0', 'build1', 'lblack', 'lred', 'restrict1', 'prolong1']],
      [mod(coarseW, 'coarse'), ['factor', 'solve', 'relax']],
      [mod(scanW, 'scan'), ['reduce', 'down', 'top']],
      [mod(common + maskW, 'mask'), ['mask', 'restw']],
      [mod(common + statsW, 'stats'), ['stats']],
    ];
    const p = {};
    await Promise.all(list.flatMap(([module, names]) => names.map(async (e) => { p[e] = await d.createComputePipelineAsync({ label: e, layout: 'auto', compute: { module, entryPoint: e } }); })));
    pipes.set(d, p);
  }

  #bg(pipe, entries) {
    return this.device.createBindGroup({ label: pipe, layout: this.p[pipe].getBindGroupLayout(0), entries: entries.map(([binding, buffer]) => ({ binding, resource: { buffer } })) });
  }

  #bind() {
    const b = this.b, L = this.levels, g = (this.g = {});
    g.clampCount = this.#bg('clampCount', [[0, b.P], [1, b.S]]);
    const two = (f) => [f(0), f(1)];
    g.emit = two((i) => this.#bg('emit', [[0, b.P], [1, b.S], [2, b.pv[i]], [3, b.ca[i]], [5, b.solid], [6, b.F[0]], [7, b.dens]]));
    g.p2g = two((i) => this.#bg('p2g', [[0, b.P], [1, b.S], [2, b.pv[i]], [3, b.ca[i]], [4, b.g]]));
    g.g2p = two((i) => this.#bg('g2p', [[0, b.P], [1, b.S], [2, b.pv[i]], [3, b.ca[i]], [5, b.solid], [6, b.F[0]], [7, b.dens]]));
    g.scount = two((i) => this.#bg('scount', [[0, b.P], [1, b.S], [2, b.pv[i]], [8, b.cnt]]));
    g.sscatter = two((i) => this.#bg('sscatter', [[0, b.P], [1, b.S], [2, b.pv[i]], [3, b.ca[i]], [8, b.cnt], [9, b.pv[1 - i]], [10, b.ca[1 - i]]]));
    g.normalize_ = this.#bg('normalize_', [[0, b.P], [1, b.g], [2, b.solid], [3, b.rest], [4, b.F[0]], [5, b.ct], [6, b.dens]]);
    g.rhs = this.#bg('rhs', [[0, b.P], [4, b.F[0]], [5, b.ct], [6, b.dens], [7, b.x], [8, b.r], [9, b.inv]]);
    g.project = this.#bg('project', [[0, b.P], [4, b.F[0]], [5, b.ct], [7, b.x], [11, b.g]]);
    g.grow1 = this.#bg('grow1', [[0, b.P], [10, b.F[0]], [4, b.F[1]]]);
    g.grow2 = this.#bg('grow2', [[0, b.P], [10, b.F[1]], [4, b.F[0]]]);
    const u = L[0].u;
    g.spmv = two((i) => this.#bg('spmv', [[0, u], [3, b.inv], [4, b.z], [5, b.p[i]], [6, b.p[1 - i]], [7, b.ap], [8, b.part], [9, b.C]]));
    g.update = two((i) => this.#bg('update', [[0, u], [1, b.x], [2, b.r], [3, b.inv], [4, b.z], [5, b.p[i]], [7, b.ap], [9, b.C]]));
    g.initz = this.#bg('initz', [[0, u], [2, b.r], [3, b.inv], [4, b.z]]);
    g.black = this.#bg('black', [[0, u], [2, b.r], [3, b.inv], [4, b.z]]);
    g.restrict0 = this.#bg('restrict0', [[0, u], [2, b.r], [3, b.inv], [4, b.z], [11, L[1].A], [12, L[1].r], [13, L[1].z]]);
    g.blackUp = this.#bg('blackUp', [[0, u], [2, b.r], [3, b.inv], [4, b.z], [13, L[1].z]]);
    g.redDot = this.#bg('redDot', [[0, u], [2, b.r], [3, b.inv], [4, b.z], [8, b.part]]);
    g.mkAlpha = this.#bg('mkAlpha', [[0, u], [8, b.part], [9, b.C]]);
    g.mkBeta = this.#bg('mkBeta', [[0, u], [8, b.part], [9, b.C]]);
    g.cgReset = this.#bg('cgReset', [[9, b.C]]);
    g.build0 = this.#bg('build0', [[0, u], [3, b.inv], [10, b.ct], [11, L[1].A]]);
    for (let l = 1; l < L.length; l++) {
      const q = L[l], c = L[l + 1];
      q.lblack = this.#bg('lblack', [[0, q.u], [2, q.r], [4, q.z], [14, q.A]]);
      q.lred = this.#bg('lred', [[0, q.u], [2, q.r], [4, q.z], [14, q.A]]);
      if (c) {
        q.build1 = this.#bg('build1', [[0, q.u], [11, c.A], [14, q.A]]);
        q.restrict1 = this.#bg('restrict1', [[0, q.u], [2, q.r], [4, q.z], [11, c.A], [12, c.r], [13, c.z], [14, q.A]]);
        q.prolong1 = this.#bg('prolong1', [[0, q.u], [4, q.z], [13, c.z], [14, q.A]]);
      }
    }
    const q = L.at(-1), h = this.#buf(16, UN | CD);
    this.device.queue.writeBuffer(h, 0, new Uint32Array([q.nx * q.ny, q.nx, 49, 0]));
    g.relax = this.#bg('relax', [[0, h], [3, q.A], [4, q.r], [5, q.z]]);
    const s = this.scanU;
    g.reduce0 = this.#bg('reduce', [[0, s[0]], [1, b.cnt], [2, b.cnt1]]);
    g.reduce1 = this.#bg('reduce', [[0, s[1]], [1, b.cnt1], [2, b.cnt2]]);
    g.top = this.#bg('top', [[0, s[2]], [1, b.cnt2], [3, b.total]]);
    g.down1 = this.#bg('down', [[0, s[1]], [1, b.cnt1], [2, b.cnt2]]);
    g.down0 = this.#bg('down', [[0, s[0]], [1, b.cnt], [2, b.cnt1]]);
    g.mask = this.#bg('mask', [[0, b.P], [1, b.walls], [2, b.solid]]);
    g.restw = this.#bg('restw', [[0, b.P], [2, b.solid], [3, b.rest]]);
    g.stats = this.#bg('stats', [[0, b.P], [1, b.dens], [2, b.F[0]], [3, b.ct], [4, b.stat]]);
  }

  // ---- walls ----------------------------------------------------------------------------------------------
  // heights: Float32Array(M*N*4) right, below, open, -     `program` comes from compileFor()
  setWalls(heights) { this.device.queue.writeBuffer(this.b.walls, 0, heights); this.maskDirty = true; }

  // The maze graph compiled for the exact coarse solve.
  static compileFor(maze) {
    const { M, N } = maze;
    return compileCoarse(M, N, (a, b) => canPass(maze, a % M, (a / M) | 0, b === a + 1 ? 0 : 1), (c) => !!maze.open[c]);
  }

  // null: the walls are down or moving, relax the coarsest level instead of factorising it
  setProgram(c) {
    this.exact = !!c;
    if (!c) return;
    const d = this.device, q = this.levels.at(-1);
    this.coarseBufs?.forEach((x) => x.destroy());
    const prog = d.createBuffer({ size: c.prog.byteLength, usage: ST | CD });
    d.queue.writeBuffer(prog, 0, c.prog);
    const val = d.createBuffer({ size: c.nnz * 4, usage: ST });
    const t = d.createBuffer({ size: c.n * 4, usage: ST });
    const h = d.createBuffer({ size: 16, usage: UN | CD });
    d.queue.writeBuffer(h, 0, new Uint32Array([c.n, c.nnz, c.levels, 0]));
    this.coarseBufs = [prog, val, t, h];
    this.g.factor = this.#bg('factor', [[0, h], [1, prog], [2, val], [3, q.A]]);
    this.g.solve = this.#bg('solve', [[0, h], [1, prog], [2, val], [3, q.A], [4, q.r], [5, q.z], [6, t]]);
  }

  clearWater() { this.device.queue.writeBuffer(this.b.S, 0, new Uint32Array(1)); this.wantClear = true; this.epoch = (this.epoch ?? 0) + 1; this.known = 0; this.knownAsked = this.asked; }

  // ---- one frame --------------------------------------------------------------------------------------------
  step(enc, dt, sub, time, pass) {
    const b = this.b, d = this.device, h = dt / sub, e = this.emitter;
    const ab = new ArrayBuffer(128), f = new Float32Array(ab), u = new Uint32Array(ab);
    const rate = e.on ? 2 * e.half * e.speed * this.ppc : 0; // particles per second through the nozzle
    this.carry = (this.carry ?? 0) + rate * h;
    const nEmit = Math.min(1 << 20, Math.floor(this.carry)); this.carry -= nEmit;
    u.set([this.nx, this.ny, this.cap, (Math.random() * 2 ** 32) >>> 0], 0);
    f.set([h, this.grav, this.flip, this.ppc, e.x, e.y, e.half, e.speed, e.dx, e.dy, e.ink, time], 4);
    u.set([nEmit, this.ny - Math.round(this.pitch * 0.2)], 16); f.set([this.drift, this.pitch], 18);
    const s = this.stir;
    f.set(s ? [s.x, s.y, s.vx, s.vy, s.r] : [0, 0, 0, 0, 0], 20);
    f[25] = 0; f[26] = this.thr; u[27] = this.frame++;
    d.queue.writeBuffer(b.P, 0, ab);

    const W0 = this.nx / 16, H0 = this.ny / 16;
    if (this.wantClear) { this.wantClear = false; enc.clearBuffer(b.x); enc.clearBuffer(b.dens); }
    const D = (q, name, group, x, y = 1) => { q.setPipeline(this.p[name]); q.setBindGroup(0, group); q.dispatchWorkgroups(x, y); };
    if (this.maskDirty) { this.maskDirty = false; pass('mask', (q) => { D(q, 'mask', this.g.mask, W0, H0); D(q, 'restw', this.g.restw, W0, H0); }); }

    for (let k = 0; k < sub; k++) {
      const i = this.flipIdx;
      this.asked += nEmit;
      pass('emit', (q) => { if (nEmit) D(q, 'emit', this.g.emit[i], Math.ceil(nEmit / 64)); D(q, 'clampCount', this.g.clampCount, 1); });
      if (++this.sinceSort >= this.sortEvery) { this.sinceSort = 0; this.#sort(enc, pass, D); }
      const a = this.flipIdx;
      const groups = this.groups();
      const P = (q, name, group) => D(q, name, group, groups);
      pass('p2g', (q) => P(q, 'p2g', this.g.p2g[a]));
      pass('grid', (q) => { D(q, 'normalize_', this.g.normalize_, W0, H0); D(q, 'rhs', this.g.rhs, W0, H0); this.#build(q, D); });
      pass('pcg', (q) => this.#pcg(q, D));
      pass('grid', (q) => { D(q, 'project', this.g.project, W0, H0); D(q, 'grow1', this.g.grow1, W0, H0); D(q, 'grow2', this.g.grow2, W0, H0); });
      pass('g2p', (q) => P(q, 'g2p', this.g.g2p[a]));
    }
  }

  // The exact particle count lives on the GPU. The CPU only needs an upper bound to size its dispatches:
  // the last count it read back plus everything it has asked to be spawned since.
  groups() { return Math.max(1, Math.ceil(Math.min(this.cap, this.known + this.asked - this.knownAsked) / 256)); }

  #sort(enc, pass, D) {
    const b = this.b, i = this.flipIdx, k = this.blocks, w = (n) => Math.ceil(n / 256);
    enc.clearBuffer(b.cnt);
    pass('sort', (q) => {
      D(q, 'scount', this.g.scount[i], this.groups());
      // `reduce` needs one group per block; more than 65535 blocks never happens below 4096 x 4096 cells
      D(q, 'reduce', this.g.reduce0, w(k[0])); D(q, 'reduce', this.g.reduce1, w(k[1])); D(q, 'top', this.g.top, 1);
      D(q, 'down', this.g.down1, w(k[1])); D(q, 'down', this.g.down0, w(k[0]));
      D(q, 'sscatter', this.g.sscatter[i], this.groups());
    });
    enc.copyBufferToBuffer(b.total, 0, b.S, 0, 4);
    this.flipIdx = 1 - i;
    pass('sort', (q) => D(q, 'clampCount', this.g.clampCount, 1));
  }

  #build(q, D) {
    const L = this.levels;
    D(q, 'build0', this.g.build0, Math.ceil(L[1].nx / 16), Math.ceil(L[1].ny / 16));
    for (let l = 1; l + 1 < L.length; l++) D(q, 'build1', L[l].build1, Math.ceil(L[l + 1].nx / 8), Math.ceil(L[l + 1].ny / 8));
    if (this.exact) D(q, 'factor', this.g.factor, 1);
  }

  #pcg(q, D) {
    const L = this.levels, g = this.g, W0 = this.nx / 16, H0 = this.ny / 16, last = L.length - 1;
    const w = (l, s) => [Math.ceil(L[l].nx / s), Math.ceil(L[l].ny / 8)];
    D(q, 'cgReset', g.cgReset, 1);
    D(q, 'initz', g.initz, W0, H0);
    for (let k = 0; k < this.iters; k++) {
      D(q, 'black', g.black, W0, H0);
      D(q, 'restrict0', g.restrict0, Math.ceil(L[1].nx / 16), Math.ceil(L[1].ny / 16));
      for (let l = 1; l < last; l++) { D(q, 'lblack', L[l].lblack, ...w(l, 8)); for (let v = 1; v < this.nu; v++) { D(q, 'lred', L[l].lred, ...w(l, 8)); D(q, 'lblack', L[l].lblack, ...w(l, 8)); } D(q, 'restrict1', L[l].restrict1, ...w(l + 1, 8)); }
      if (this.exact) D(q, 'solve', g.solve, 1); else D(q, 'relax', g.relax, 1);
      for (let l = last - 1; l > 0; l--) { D(q, 'prolong1', L[l].prolong1, ...w(l, 8)); for (let v = 0; v < this.nu; v++) { D(q, 'lblack', L[l].lblack, ...w(l, 8)); D(q, 'lred', L[l].lred, ...w(l, 8)); } }
      D(q, 'blackUp', g.blackUp, W0, H0);
      D(q, 'redDot', g.redDot, W0, H0);
      D(q, 'mkBeta', g.mkBeta, 1);
      D(q, 'spmv', g.spmv[k & 1], W0, H0);
      D(q, 'mkAlpha', g.mkAlpha, 1);
      D(q, 'update', g.update[1 - (k & 1)], W0, H0);
    }
  }

  // ---- measurements -------------------------------------------------------------------------------------------
  measure(enc, pass) {
    const r = this.readbacks.find((x) => !x.busy);
    if (!r) return null;
    const b = this.b;
    enc.clearBuffer(b.stat);
    pass('stats', (q) => { q.setPipeline(this.p.stats); q.setBindGroup(0, this.g.stats); q.dispatchWorkgroups(this.nx / 16, this.ny / 16); });
    enc.copyBufferToBuffer(b.S, 0, r.buf, 0, 32);
    enc.copyBufferToBuffer(b.C, 0, r.buf, 32, 32);
    enc.copyBufferToBuffer(b.stat, 0, r.buf, 64, this.M * this.N * 8);
    r.busy = true;
    const asked = this.asked, epoch = this.epoch;
    return () => r.buf.mapAsync(1).then(() => {
      const a = r.buf.getMappedRange(), u = new Uint32Array(a), f = new Float32Array(a), s = this.stats;
      [s.count, s.drained, s.emitted, s.lost, s.hot] = u;
      if (epoch === this.epoch) { this.known = s.count; this.knownAsked = asked; }
      s.cg = { rr0: f[8 + 5], rr: f[8 + 4], it: u[8 + 6] };
      const full = (this.pitch * 26) / 32; // a corridor cell without its walls
      for (let i = 0; i < s.cells.length; i++) { s.cells[i] = u[16 + i * 2] / 16 / (full * full); s.ke[i] = u[17 + i * 2] / (full * full); }
      r.buf.unmap(); r.busy = false;
      return s;
    }).catch(() => { r.busy = false; });
  }

  destroy() { this.all.forEach((b) => b.destroy()); this.coarseBufs?.forEach((b) => b.destroy()); }
}
