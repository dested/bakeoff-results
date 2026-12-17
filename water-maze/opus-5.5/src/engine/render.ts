import { Gpu } from './gpu.ts';
import * as R from './renderShaders.ts';
import type { FluidSim } from './sim.ts';
import { SOLID, type World } from './maze.ts';

export interface Camera {
  /** world cell at the centre of the screen */
  x: number;
  y: number;
  /** pixels per cell */
  zoom: number;
}

const FAR = 24;

/** Signed distance to the nearest plaster edge, in cells. Positive in open space. */
export function distanceField(w: World, x0 = 0, y0 = 0, x1 = w.W, y1 = w.H): Float32Array<ArrayBuffer> {
  const cw = x1 - x0;
  const ch = y1 - y0;
  const dist = (inside: (v: number) => boolean) => {
    const g = new Float32Array(cw * ch);
    for (let x = 0; x < cw; x++) {
      let run = FAR;
      for (let y = 0; y < ch; y++) {
        run = inside(w.cells[(y + y0) * w.W + x + x0]) ? 0 : Math.min(FAR, run + 1);
        g[y * cw + x] = run;
      }
      run = FAR;
      for (let y = ch - 1; y >= 0; y--) {
        run = g[y * cw + x] === 0 ? 0 : Math.min(FAR, run + 1);
        if (run < g[y * cw + x]) g[y * cw + x] = run;
      }
    }
    const out = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const o = y * cw;
        let best = g[o + x] * g[o + x];
        for (let k = 1; k * k < best && k < FAR; k++) {
          if (x >= k) best = Math.min(best, k * k + g[o + x - k] ** 2);
          if (x + k < cw) best = Math.min(best, k * k + g[o + x + k] ** 2);
        }
        out[o + x] = Math.sqrt(best);
      }
    return out;
  };
  const toSolid = dist((v) => v === SOLID);
  const toOpen = dist((v) => v !== SOLID);
  for (let i = 0; i < toSolid.length; i++) toSolid[i] = toSolid[i] > 0 ? toSolid[i] - 0.5 : 0.5 - toOpen[i];
  return toSolid;
}

export interface RenderPipes {
  compute: Record<string, GPUComputePipeline>;
  composite: GPURenderPipeline;
}

export async function compileRenderer(device: GPUDevice, format: GPUTextureFormat): Promise<RenderPipes> {
  const gpu = new Gpu(device);
  const list: [string, string][] = [
    ['splat', R.SPLAT],
    ['field', R.FIELD],
    ['h', R.BLUR_H],
    ['v', R.BLUR_V],
    ['down', R.DOWN],
    ['wide', R.WIDE],
  ];
  const module = device.createShaderModule({ label: 'composite', code: R.COMPOSITE });
  const [composite, ...done] = await Promise.all([
    device.createRenderPipelineAsync({
      label: 'composite',
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    }),
    ...list.map(([k, code]) => gpu.compute(k, code)),
  ]);
  return { composite, compute: Object.fromEntries(list.map(([k], i) => [k, done[i]])) };
}

export class Renderer {
  width = 0;
  height = 0;
  pointer: [number, number, number, number] = [0, 0, 0, 0];
  private gpu: Gpu;
  private view: GPUBuffer;
  private data = new Float32Array(16);
  private pipe: Record<string, GPUComputePipeline>;
  private comp: GPURenderPipeline;
  private lin: GPUSampler;
  private sdf: GPUTexture;
  private field: GPUTexture;
  private wet: GPUBuffer;
  private img: GPUBuffer | null = null;
  private tex: GPUTexture[] = [];
  private wideH: GPUBuffer;
  private wideV: GPUBuffer;
  private bg: { splat: GPUBindGroup[]; field: GPUBindGroup; h: GPUBindGroup; v: GPUBindGroup; down: GPUBindGroup; wh: GPUBindGroup; wv: GPUBindGroup; comp: GPUBindGroup } | null = null;

  constructor(
    private device: GPUDevice,
    private sim: FluidSim,
    pipes: RenderPipes,
  ) {
    const gpu = (this.gpu = new Gpu(device));
    this.view = gpu.uniform('view', 64);
    this.wideH = gpu.uniform('wide h', 16);
    this.wideV = gpu.uniform('wide v', 16);
    this.pipe = pipes.compute;
    this.comp = pipes.composite;
    this.lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    const { W, H } = sim;
    this.sdf = device.createTexture({ label: 'sdf', size: [W, H], format: 'r16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.field = device.createTexture({ label: 'field', size: [W, H], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING });
    this.wet = gpu.storage('wetness', W * H * 4);
    this.updateGeometry();
  }

  updateGeometry(x0 = 0, y0 = 0, x1 = this.sim.W, y1 = this.sim.H) {
    const { W, H } = this.sim;
    // distances are only valid FAR cells away from the window's border
    const ax = Math.max(0, x0 - FAR * 2);
    const ay = Math.max(0, y0 - FAR * 2);
    const bx = Math.min(W, x1 + FAR * 2);
    const by = Math.min(H, y1 + FAR * 2);
    const d = distanceField(this.sim.world, ax, ay, bx, by);
    const w = bx - ax;
    const ix0 = ax === 0 ? 0 : ax + FAR;
    const iy0 = ay === 0 ? 0 : ay + FAR;
    const ix1 = bx === W ? W : bx - FAR;
    const iy1 = by === H ? H : by - FAR;
    const cw = ix1 - ix0;
    const ch = iy1 - iy0;
    const half = new Uint16Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) half[y * cw + x] = toHalf(d[(y + iy0 - ay) * w + x + ix0 - ax]);
    this.device.queue.writeTexture({ texture: this.sdf, origin: [ix0, iy0] }, half, { bytesPerRow: cw * 2 }, [cw, ch]);
  }

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    const { device, gpu, pipe, sim } = this;
    this.img?.destroy();
    this.tex.forEach((t) => t.destroy());
    this.img = gpu.storage('splat image', width * height * 4);
    const t = (label: string, w: number, h: number) =>
      device.createTexture({ label, size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING });
    const qw = Math.ceil(width / 4);
    const qh = Math.ceil(height / 4);
    const a = t('blur a', width, height);
    const b = t('blur b', width, height);
    const q0 = t('wide 0', qw, qh);
    const q1 = t('wide 1', qw, qh);
    this.tex = [a, b, q0, q1];
    const v = (x: GPUTexture) => x.createView();
    this.bg = {
      splat: [0, 1].map((i) => gpu.bind(pipe.splat, [this.view, sim.pa[i], sim.counts, this.img!])),
      field: gpu.bind(pipe.field, [this.view, sim.vel, sim.rho, this.wet, v(this.field)]),
      h: gpu.bind(pipe.h, [this.view, this.img, v(this.sdf), v(a)]),
      v: gpu.bind(pipe.v, [this.view, v(a), v(b)]),
      down: gpu.bind(pipe.down, [v(b), v(q0)]),
      wh: gpu.bind(pipe.wide, [this.wideH, v(q0), v(q1)]),
      wv: gpu.bind(pipe.wide, [this.wideV, v(q1), v(q0)]),
      comp: gpu.bind(this.comp, [this.view, this.lin, v(this.sdf), v(b), v(q0), v(this.field), this.img]),
    };
  }

  encode(enc: GPUCommandEncoder, target: GPUTextureView, cam: Camera, time: number, ts?: (name: string) => GPUComputePassTimestampWrites | undefined) {
    if (!this.bg || !this.img) return;
    const { width, height, pipe, bg, sim, device } = this;
    const ppc = sim.world.maze.preset.ppc;
    const d = this.data;
    d.set([width, height, cam.x, cam.y, cam.zoom, time, ppc / (cam.zoom * cam.zoom), Math.min(5.5, Math.max(0.9, 0.62 * cam.zoom)), sim.W, sim.H, 0, 0, ...this.pointer]);
    device.queue.writeBuffer(this.view, 0, d);
    const sig = Math.max(0.8, (3.4 * cam.zoom) / 4);
    const wide = (dx: number, dy: number) => {
      const b = new ArrayBuffer(16);
      new Int32Array(b).set([dx, dy]);
      new Float32Array(b)[2] = sig;
      return b;
    };
    device.queue.writeBuffer(this.wideH, 0, wide(1, 0));
    device.queue.writeBuffer(this.wideV, 0, wide(0, 1));

    enc.clearBuffer(this.img);
    const pass = enc.beginComputePass({ label: 'image', timestampWrites: ts?.('image') });
    const run = (p: GPUComputePipeline, g: GPUBindGroup, x: number, y = 1) => {
      pass.setPipeline(p);
      pass.setBindGroup(0, g);
      pass.dispatchWorkgroups(x, y);
    };
    run(pipe.splat, bg.splat[sim.parity], sim.groups);
    run(pipe.field, bg.field, sim.W / 16, sim.H / 16);
    run(pipe.h, bg.h, Math.ceil(width / 16), Math.ceil(height / 16));
    run(pipe.v, bg.v, Math.ceil(width / 16), Math.ceil(height / 16));
    const qx = Math.ceil(Math.ceil(width / 4) / 8);
    const qy = Math.ceil(Math.ceil(height / 4) / 8);
    run(pipe.down, bg.down, qx, qy);
    run(pipe.wide, bg.wh, qx, qy);
    run(pipe.wide, bg.wv, qx, qy);
    pass.end();

    const rp = enc.beginRenderPass({
      label: 'composite',
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: [0.9, 0.88, 0.84, 1] }],
      timestampWrites: ts?.('composite') as GPURenderPassTimestampWrites | undefined,
    });
    rp.setPipeline(this.comp);
    rp.setBindGroup(0, bg.comp);
    rp.draw(3);
    rp.end();
  }

  destroy() {
    this.img?.destroy();
    this.tex.forEach((t) => t.destroy());
    this.sdf.destroy();
    this.field.destroy();
    this.wet.destroy();
  }
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
/** enough of a half float converter for small finite numbers */
function toHalf(v: number): number {
  f32[0] = v;
  const b = u32[0];
  const s = (b >>> 16) & 0x8000;
  const e = ((b >>> 23) & 255) - 112;
  if (e <= 0) return s;
  return s | (e << 10) | ((b >>> 13) & 1023);
}
