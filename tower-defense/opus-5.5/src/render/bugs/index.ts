// All enemy creatures: instanced, animated in the vertex shader. See shader.ts for the rig, models.ts for the geometry.
import * as THREE from 'three';
import type { EnemyKind } from '../../sim/kinds';
import { MODELS } from './models';
import { makeMaterials, setBugTime } from './shader';

export { renderBugIcons } from './icons';

export interface BugOpts {
  /** 0..1 white-hot hit flash */
  flash?: number;
  /** hex colour, status tint. Pale tints (salt) crust over, saturated tints (honey) coat glossily. */
  tint?: number;
  tintAmt?: number;
  /** 0 = solid, 1 = gone (screen-door discard, shadows included) */
  fade?: number;
  /** pillbug: 0 walking .. 1 rolled ball (rolls with `walk`) */
  curl?: number;
  /** 0..1 death squash */
  squash?: number;
  frozen?: boolean;
  /** extra roll about the forward axis, radians */
  roll?: number;
  /** nose-up pitch, radians */
  pitch?: number;
  /** optional 0..1 stable per-creature random; desynchronises idle motion and varies shade a little */
  seed?: number;
}

export const BUG_INFO: Record<EnemyKind, { length: number; height: number; flies: boolean; hover: number }> = {
  ant: { length: 0.5, height: 0.16, flies: false, hover: 0 },
  mite: { length: 0.2, height: 0.11, flies: false, hover: 0 },
  fly: { length: 0.32, height: 0.2, flies: true, hover: 0.55 },
  weevil: { length: 0.58, height: 0.24, flies: false, hover: 0 },
  slug: { length: 1.0, height: 0.27, flies: false, hover: 0 },
  moth: { length: 0.75, height: 0.3, flies: true, hover: 0.65 },
  roach: { length: 0.72, height: 0.14, flies: false, hover: 0 },
  pillbug: { length: 0.55, height: 0.18, flies: false, hover: 0 },
  puffball: { length: 0.65, height: 0.62, flies: false, hover: 0 },
  spore: { length: 0.2, height: 0.17, flies: false, hover: 0 },
  spider: { length: 1.15, height: 0.35, flies: false, hover: 0 },
  queen: { length: 1.15, height: 0.42, flies: false, hover: 0 },
  mouse: { length: 1.7, height: 0.74, flies: false, hover: 0 },
  rat: { length: 2.6, height: 1.0, flies: false, hover: 0 },
};
const MAX: Record<EnemyKind, number> = { ant: 120, mite: 250, fly: 90, weevil: 60, slug: 60, moth: 60, roach: 60, pillbug: 60, puffball: 60, spore: 120, spider: 60, queen: 60, mouse: 4, rat: 2 };
const FLIP_H: Partial<Record<EnemyKind, number>> = { puffball: 0.28, spore: 0.08, mouse: 0.33, rat: 0.5, fly: 0.1, moth: 0.1, spider: 0.17, queen: 0.19, pillbug: 0.09, slug: 0.1 };
const NONE: BugOpts = {};

/** floats per instance: mat4, then iA, iB, iC (see shader.ts) */
const STRIDE = 28;
interface Slot { max: number; n: number; base: number; meshes: THREE.InstancedMesh[]; mid: number }

const geoCache = new Map<EnemyKind, { body: THREE.BufferGeometry; wings?: THREE.BufferGeometry; rig: Parameters<typeof makeMaterials>[0] }>();
function model(kind: EnemyKind) {
  let g = geoCache.get(kind);
  if (!g) { const m = MODELS[kind](); g = { body: m.body.build(), wings: m.wings?.build(), rig: m.rig }; geoCache.set(kind, g); }
  return g;
}

const srgb = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const LIN = Float32Array.from({ length: 256 }, (_, i) => srgb(i / 255));

export class BugField {
  readonly group = new THREE.Group();
  private slots = {} as Record<EnemyKind, Slot>;
  private kinds: EnemyKind[];
  private time = 0;
  /** keep every mesh visible (with zero instances) for the first frames so all programs compile up front, not on first spawn */
  private warm = 3;
  /** every kind lives in one interleaved buffer, so a frame costs a single upload */
  private data: Float32Array;
  private buf: THREE.InstancedInterleavedBuffer;

  constructor(opts: { maxPer?: Partial<Record<EnemyKind, number>> } = {}) {
    this.kinds = Object.keys(MODELS) as EnemyKind[];
    this.group.name = 'bugs';
    let total = 0; const cap = (k: EnemyKind) => Math.max(1, opts.maxPer?.[k] ?? MAX[k]);
    for (const k of this.kinds) total += cap(k);
    this.data = new Float32Array(total * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    let at = 0;
    for (const k of this.kinds) {
      const max = cap(k), src = model(k), base0 = at * STRIDE; at += max;
      const inst = (n: number, off: number) => new THREE.InterleavedBufferAttribute(this.buf, n, base0 + off);
      const mA = inst(16, 0), a = inst(4, 16), b = inst(4, 20), c = inst(4, 24), meshes: THREE.InstancedMesh[] = [];
      const add = (base: THREE.BufferGeometry, clear: boolean) => {
        const g = new THREE.BufferGeometry(); g.setIndex(base.index); for (const n in base.attributes) g.setAttribute(n, base.attributes[n]);
        g.setAttribute('iA', a); g.setAttribute('iB', b); g.setAttribute('iC', c);
        const mt = makeMaterials(src.rig, clear), me = new THREE.InstancedMesh(g, mt.mat, 0);
        me.instanceMatrix = mA as unknown as THREE.InstancedBufferAttribute; me.count = 0; me.frustumCulled = false; me.castShadow = !clear; me.receiveShadow = true; me.name = clear ? k + '-wings' : k;
        me.customDepthMaterial = mt.depth; me.customDistanceMaterial = mt.dist; if (clear) me.renderOrder = 2;
        this.group.add(me); meshes.push(me);
      };
      add(src.body, false); if (src.wings) add(src.wings, true);
      this.slots[k] = { max, n: 0, base: base0, meshes, mid: FLIP_H[k] ?? BUG_INFO[k].height * 0.5 };
    }
  }

  begin(time: number): void { this.time = time; for (let i = 0; i < this.kinds.length; i++) this.slots[this.kinds[i]].n = 0; }

  put(kind: EnemyKind, x: number, y: number, z: number, heading: number, scale: number, walk: number, o: BugOpts = NONE): void {
    const s = this.slots[kind]; if (s.n >= s.max) return;
    const i = s.n++, sq = o.squash ?? 0, curl = o.curl ?? 0, seed = o.seed ?? 0.5;
    const ro = (o.roll ?? 0) + sq * 0.55, pi = o.pitch ?? 0;
    const ch = Math.cos(heading), sh = Math.sin(heading), cr = Math.cos(ro), sr = Math.sin(ro), cp = Math.cos(pi), sp = Math.sin(pi);
    const sx = scale * (1 + 0.28 * sq), sy = scale * (1 - 0.8 * sq), mid = s.mid;
    // local columns after roll * pitch, then heading, then the world-space flatten
    const ax = cp, ay = sp * cr, az = sp * sr, bx = -sp, by = cp * cr, bz = cp * sr, cy = -sr, cz = cr;
    const m = this.data, k = s.base + i * STRIDE;
    m[k] = (ch * ax - sh * az) * sx; m[k + 1] = ay * sy; m[k + 2] = (sh * ax + ch * az) * sx; m[k + 3] = 0;
    const yx = ch * bx - sh * bz, yz = sh * bx + ch * bz;
    m[k + 4] = yx * sx; m[k + 5] = by * sy; m[k + 6] = yz * sx; m[k + 7] = 0;
    m[k + 8] = -sh * cz * sx; m[k + 9] = cy * sy; m[k + 10] = ch * cz * sx; m[k + 11] = 0;
    m[k + 12] = x - yx * mid * sx; m[k + 13] = y + (mid - by * mid) * sy; m[k + 14] = z - yz * mid * sx; m[k + 15] = 1;
    const w = walk / scale, t = o.tint ?? 0xffffff;
    // idle phase drifts with distance walked so a column of ants never waves in unison
    m[k + 16] = w; m[k + 17] = seed * 37.7 + w * 1.3; m[k + 18] = o.flash ?? 0; m[k + 19] = o.fade ?? 0;
    m[k + 20] = LIN[(t >> 16) & 255]; m[k + 21] = LIN[(t >> 8) & 255]; m[k + 22] = LIN[t & 255]; m[k + 23] = o.tint === undefined ? 0 : o.tintAmt ?? 0;
    m[k + 24] = curl; m[k + 25] = sq; m[k + 26] = o.frozen ? 1 : 0; m[k + 27] = seed;
  }

  end(): void {
    setBugTime(this.time); if (this.warm > 0) this.warm--;
    let end = 0;
    for (let i = 0; i < this.kinds.length; i++) {
      const s = this.slots[this.kinds[i]];
      for (let j = 0; j < s.meshes.length; j++) { s.meshes[j].count = s.n; s.meshes[j].visible = s.n > 0 || this.warm > 0; }
      if (s.n) end = s.base + s.n * STRIDE;
    }
    if (end) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, end); this.buf.needsUpdate = true; }
  }

  /** Triangles per creature, for budgeting. */
  static triangles(kind: EnemyKind): number { const g = model(kind); return (g.body.index!.count + (g.wings?.index!.count ?? 0)) / 3; }

  dispose(): void {
    for (const k of this.kinds) {
      const base = model(k);
      for (const me of this.slots[k].meshes) {
        (me.material as THREE.Material).dispose(); me.customDepthMaterial?.dispose(); me.customDistanceMaterial?.dispose();
        // rest-pose buffers are shared between fields: detach them so only this field's own buffers are freed
        for (const n in base.body.attributes) me.geometry.deleteAttribute(n);
        me.geometry.setIndex(null); me.geometry.dispose(); me.dispose();
      }
    }
    this.group.clear();
  }
}
