// Draws one frame from the simulation buffers. All work happens on the GPU.
import * as R from './shaders/render.js';

const HDR = 'rgba16float';

export class Renderer {
  constructor(device, canvas, format) {
    this.device = device;
    this.canvas = canvas;
    this.context = canvas.getContext('webgpu');
    this.format = format;
    this.context.configure({ device, format, alphaMode: 'opaque' });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.cam = device.createBuffer({ size: 96, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.camData = new ArrayBuffer(96);

    const full = (code, target, constants) => {
      const module = device.createShaderModule({ code });
      return device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format: target }], constants },
      });
    };
    const splat = device.createShaderModule({ code: R.splatWGSL });
    const add = { srcFactor: 'one', dstFactor: 'one', operation: 'add' };
    this.pl = {
      splat: device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: splat, entryPoint: 'vs' },
        fragment: { module: splat, entryPoint: 'fs', targets: [{ format: HDR, blend: { color: add, alpha: add } }] },
        primitive: { topology: 'triangle-strip' },
      }),
      down: full(R.downWGSL, HDR),
      blurX: full(R.blurWGSL, HDR, { DX: 1, DY: 0 }),
      blurY: full(R.blurWGSL, HDR, { DX: 0, DY: 1 }),
      glow: full(R.glowWGSL, HDR),
      composite: full(R.compositeWGSL, format),
    };
    this.sim = null;
    this.size = [0, 0];
  }

  setSimulation(sim) {
    this.sim = sim;
    this._bindSim();
  }

  _tex(w, h) {
    const t = this.device.createTexture({
      size: [Math.max(1, w), Math.max(1, h)],
      format: HDR,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    return { texture: t, view: t.createView() };
  }

  resize(w, h) {
    if (w === this.size[0] && h === this.size[1]) return;
    this.size = [w, h];
    this.canvas.width = w;
    this.canvas.height = h;
    for (const t of Object.values(this.tex ?? {})) t.texture.destroy();
    const hw = w >> 1;
    const hh = h >> 1;
    const qw = w >> 2;
    const qh = h >> 2;
    this.tex = {
      splat: this._tex(w, h),
      soft: this._tex(hw, hh),
      softT: this._tex(hw, hh),
      wide: this._tex(qw, qh),
      wideT: this._tex(qw, qh),
      glow: this._tex(qw, qh),
      glowT: this._tex(qw, qh),
      halo: this._tex(qw, qh),
    };
    const bg = (pl, view) =>
      this.device.createBindGroup({
        layout: pl.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: this.sampler },
          { binding: 1, resource: view },
        ],
      });
    const t = this.tex;
    const p = this.pl;
    this.chain = [
      [p.down, bg(p.down, t.splat.view), t.soft],
      [p.blurX, bg(p.blurX, t.soft.view), t.softT],
      [p.blurY, bg(p.blurY, t.softT.view), t.soft],
      [p.down, bg(p.down, t.soft.view), t.wide],
      [p.blurX, bg(p.blurX, t.wide.view), t.wideT],
      [p.blurY, bg(p.blurY, t.wideT.view), t.wide],
      [p.blurX, bg(p.blurX, t.wide.view), t.wideT],
      [p.blurY, bg(p.blurY, t.wideT.view), t.wide],
    ];
    this.glowChain = [
      [p.blurX, bg(p.blurX, t.glow.view), t.glowT],
      [p.blurY, bg(p.blurY, t.glowT.view), t.halo],
      [p.blurX, bg(p.blurX, t.halo.view), t.glowT],
      [p.blurY, bg(p.blurY, t.glowT.view), t.halo],
    ];
    if (this.sim) this._bindSim();
  }

  _bindSim() {
    if (!this.tex) return;
    const d = this.device;
    const p = this.pl;
    const s = this.sim;
    const buf = (b) => ({ buffer: b });
    const group = (pl, entries) =>
      d.createBindGroup({ layout: pl.getBindGroupLayout(0), entries: entries.map(([binding, resource]) => ({ binding, resource })) });
    this.bgSplat = [0, 1].map((i) => group(p.splat, [[0, buf(this.cam)], [1, buf(s.particles[i])]]));
    this.bgGlow = group(p.glow, [[0, buf(this.cam)], [1, buf(s.flux)]]);
    this.bgComposite = group(p.composite, [
      [0, buf(this.cam)],
      [1, this.sampler],
      [2, this.tex.splat.view],
      [3, this.tex.soft.view],
      [4, this.tex.wide.view],
      [5, this.tex.halo.view],
      [6, buf(s.sdf)],
      [7, buf(s.flux)],
    ]);
  }

  setCamera(c) {
    const f = new Float32Array(this.camData);
    const u = new Uint32Array(this.camData);
    const l = this.sim.layout;
    f.set([c.x, c.y, this.size[0], this.size[1], c.zoom, c.time, c.radius, c.d0, c.vref, c.glow, c.fade, 1], 0);
    u.set([l.W, l.H, this.sim.stride], 12);
    f[15] = l.P;
    f.set([l.ox, l.oy, l.cols * l.P, l.rows * l.P], 16);
    f.set([c.pointerX, c.pointerY, c.pointerR, l.oy + l.rows * l.P], 20);
    this.device.queue.writeBuffer(this.cam, 0, this.camData);
  }

  _pass(enc, view, pipeline, bg, extra) {
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }],
      ...extra,
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.draw(3);
    pass.end();
  }

  // `target` overrides the canvas (used to capture frames off screen).
  encode(enc, showGlow, timestampWrites, target) {
    const t = this.tex;
    const splat = enc.beginRenderPass({
      colorAttachments: [{ view: t.splat.view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }],
    });
    splat.setPipeline(this.pl.splat);
    splat.setBindGroup(0, this.bgSplat[this.sim.cur]);
    splat.drawIndirect(this.sim.args, 12);
    splat.end();

    for (const [pl, bg, dst] of this.chain) this._pass(enc, dst.view, pl, bg);
    if (showGlow) {
      this._pass(enc, t.glow.view, this.pl.glow, this.bgGlow);
      for (const [pl, bg, dst] of this.glowChain) this._pass(enc, dst.view, pl, bg);
    }
    this._pass(enc, target ?? this.context.getCurrentTexture().createView(), this.pl.composite, this.bgComposite, timestampWrites ? { timestampWrites } : null);
  }
}
