import viewW from './wgsl/view.wgsl?raw';
import splatW from './wgsl/splat.wgsl?raw';
import blurW from './wgsl/blur.wgsl?raw';
import wallsW from './wgsl/walls.wgsl?raw';
import shadeW from './wgsl/shade.wgsl?raw';
import postW from './wgsl/post.wgsl?raw';

const HDR = 'rgba16float';
const TEX = 0x4, STORE = 0x8, RT = 0x10; // TEXTURE_BINDING, STORAGE_BINDING, RENDER_ATTACHMENT

export class Renderer {
  constructor(device, format) {
    this.device = device; this.format = format;
    this.view = { eye: [0, 0], exposure: 1.0, samples: 4, shutter: 1 / 100, hover: null };
    const mod = (code, label) => device.createShaderModule({ code, label });
    const splat = mod(viewW + splatW, 'splat'), blur = mod(viewW + blurW, 'blur'), walls = mod(viewW + wallsW, 'walls'), shade = mod(viewW + shadeW, 'shade'), post = mod(viewW + postW, 'post');
    const cp = (module, entryPoint, constants) => device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint, constants }, label: entryPoint });
    const rp = (module, entryPoint, fmt, blend) => device.createRenderPipelineAsync({ layout: 'auto', label: entryPoint, vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint, targets: [{ format: fmt, blend }] } });
    const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
    const p = {
      splat: cp(splat, 'splat'), blurH: cp(blur, 'blurH', { R: 5, SIGMA: 2.0 }), blurV: cp(blur, 'blurV', { R: 5, SIGMA: 2.0 }), down: cp(blur, 'down'), walls_: cp(walls, 'walls_'),
      fs: rp(shade, 'fs', HDR), bright: rp(post, 'bright', HDR), dn: rp(post, 'down', HDR), up: rp(post, 'up', HDR, add), final_: rp(post, 'final_', format),
    };
    this.p = {};
    this.ready = Promise.all(Object.entries(p).map(async ([k, v]) => { this.p[k] = await v; }));
    this.u = device.createBuffer({ size: 144, usage: 0x48 });
    this.samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  }

  attach(sim) { this.sim = sim; this.bound = false; this.wallsDirty = true; }

  resize(W, H) {
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H;
    const d = this.device;
    this.tex?.forEach((t) => t.destroy()); this.buf?.destroy();
    this.tex = [];
    const T = (w, h, usage) => { const t = d.createTexture({ size: [Math.max(1, w), Math.max(1, h)], format: HDR, usage }); this.tex.push(t); return t.createView(); };
    this.buf = d.createBuffer({ size: W * H * 8, usage: 0x80 | 0x8 });
    this.t = { wall: T(W, H, TEX | STORE), h: T(W, H, TEX | STORE), water: T(W, H, TEX | STORE), soft: T(W >> 1, H >> 1, TEX | STORE), soft2: T(W >> 1, H >> 1, TEX | STORE), hdr: T(W, H, TEX | RT) };
    this.mips = [];
    for (let k = 1; k <= 6; k++) this.mips.push(T(W >> k, H >> k, TEX | RT));
    this.bound = false; this.wallsDirty = true;
  }

  #bind() {
    const { device: d, p, u, samp, t, sim } = this;
    const bg = (pipe, e) => d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: e.map(([binding, r]) => ({ binding, resource: r instanceof GPUBuffer ? { buffer: r } : r })) });
    const b = sim.b;
    this.g = {
      splat: [0, 1].map((i) => bg(p.splat, [[0, u], [1, b.S], [2, b.pv[i]], [3, b.ca[i]], [4, this.buf]])),
      blurH: bg(p.blurH, [[0, u], [1, this.buf], [3, t.h]]), blurV: bg(p.blurV, [[0, u], [2, t.h], [3, t.water], [5, this.buf]]),
      down: bg(p.down, [[2, t.water], [3, t.soft2], [4, samp]]), down2: bg(p.down, [[2, t.soft2], [3, t.soft], [4, samp]]),
      walls_: bg(p.walls_, [[0, u], [1, b.walls], [2, t.wall]]),
      fs: bg(p.fs, [[0, u], [1, samp], [2, t.wall], [3, t.water], [4, t.soft]]),
      bright: bg(p.bright, [[0, samp], [1, t.hdr]]),
      dn: this.mips.slice(0, -1).map((m) => bg(p.dn, [[0, samp], [1, m]])),
      up: this.mips.slice(1).map((m) => bg(p.up, [[0, samp], [1, m]])),
      final_: bg(p.final_, [[0, samp], [1, t.hdr], [2, this.mips[0]], [3, u]]),
    };
    this.bound = true;
  }

  // canvas pixels <-> grid cells
  layout() { const s = Math.min(this.H / this.sim.ny, this.W / this.sim.nx); return { s, x: (this.W - this.sim.nx * s) / 2, y: 0 }; }
  toGrid(px, py) { const l = this.layout(); return [(px - l.x) / l.s, (py - l.y) / l.s]; }

  render(enc, target, time, pass) {
    const { sim, W, H, p, device: d } = this, v = this.view;
    if (!this.bound) this.#bind();
    const g = this.g, l = this.layout(), pitch = sim.pitch * l.s;
    const ab = new ArrayBuffer(144), f = new Float32Array(ab), u = new Uint32Array(ab);
    const ll = Math.hypot(-0.52, -0.72, 0.95);
    f.set([W, H, l.s, pitch, l.x, l.y, sim.M, sim.N, W / 2 + v.eye[0] * W, H * 0.46 + v.eye[1] * H, H * 1.5, pitch * 0.62, -0.52 / ll, -0.72 / ll, 0.95 / ll, time, sim.ppc / (l.s * l.s)]);
    u.set([sim.nx, sim.ny, W], 17);
    f.set([...(v.hover ?? [0, 0, 0, 0]), v.exposure, (time * 60) % 1000, v.samples, v.shutter], 20);
    d.queue.writeBuffer(this.u, 0, ab);
    const C = (q, pipe, grp, x, y = 1) => { q.setPipeline(pipe); q.setBindGroup(0, grp); q.dispatchWorkgroups(x, y); };
    const gx = Math.ceil(W / 16), gy = Math.ceil(H / 16);
    pass('splat', (q) => {
      if (this.wallsDirty) { this.wallsDirty = false; C(q, p.walls_, g.walls_, gx, gy); }
      C(q, p.splat, g.splat[sim.flipIdx], sim.groups());
    });
    pass('blur', (q) => {
      C(q, p.blurH, g.blurH, gx, gy); C(q, p.blurV, g.blurV, gx, gy);
      C(q, p.down, g.down, Math.ceil(W / 32), Math.ceil(H / 32)); C(q, p.down, g.down2, Math.ceil(W / 32), Math.ceil(H / 32));
    });
    const R = (label, view, pipe, grp, load = 'clear') => pass(label, (q) => { q.setPipeline(pipe); q.setBindGroup(0, grp); q.draw(3); }, { colorAttachments: [{ view, loadOp: load, storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
    R('shade', this.t.hdr, p.fs, g.fs);
    R('post', this.mips[0], p.bright, g.bright);
    for (let k = 1; k < this.mips.length; k++) R('post', this.mips[k], p.dn, g.dn[k - 1]);
    for (let k = this.mips.length - 2; k >= 0; k--) R('post', this.mips[k], p.up, g.up[k], 'load');
    R('post', target, p.final_, g.final_);
  }
}
