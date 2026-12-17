// Turns a TableSpec into exact geometry. Physics and rendering both read this, so what
// you see is what the ball hits.
import { atan2, cos, sin, DEG, PI } from './math';
import type { BottomSpec, ElementSpec, FlipperSpec, MaterialName, PathPoint, RampPoint, RampSpec, TableSpec, Vec2 } from './spec';

export const BALL_R = 13.5;
export const GLASS_Z = 108;
export const WALL_H = 30;

const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);

// ---------------------------------------------------------------- paths

export interface Seg {
  arc: boolean;
  ax: number; ay: number; bx: number; by: number;
  len: number;
  /** Distance along the path at the start of this segment. */
  s0: number;
  // arc only
  cx: number; cy: number; R: number; a0: number; da: number;
}

function line(ax: number, ay: number, bx: number, by: number): Seg {
  return { arc: false, ax, ay, bx, by, len: hyp(bx - ax, by - ay), s0: 0, cx: 0, cy: 0, R: 0, a0: 0, da: 0 };
}

/** Polyline with optional corner radii → lines and true tangent arcs. Also returns s at every input vertex. */
export function buildPath(pts: { x: number; y: number; r: number }[], closed: boolean): { segs: Seg[]; vs: number[]; len: number } {
  const n = pts.length;
  const segs: Seg[] = [];
  const vs: number[] = new Array(n).fill(0);
  const cut: { t: number; arc: Seg | null; px: number; py: number; qx: number; qy: number }[] = [];
  const edge = (i: number, j: number) => hyp(pts[j].x - pts[i].x, pts[j].y - pts[i].y);
  // how much of each edge every corner wants
  const want: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (p.r <= 0 || (!closed && (i === 0 || i === n - 1))) { want.push(0); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = hyp(a.x - p.x, a.y - p.y) || 1, lb = hyp(b.x - p.x, b.y - p.y) || 1;
    const dot = ((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)) / (la * lb);
    const tanHalf = Math.sqrt(Math.max(1e-9, (1 - dot) / Math.max(1e-9, 1 + dot)));
    want.push(p.r / tanHalf);
  }
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (want[i] <= 0) { cut.push({ t: 0, arc: null, px: p.x, py: p.y, qx: p.x, qy: p.y }); continue; }
    const ia = (i + n - 1) % n, ib = (i + 1) % n;
    const a = pts[ia], b = pts[ib];
    const la = edge(ia, i), lb = edge(i, ib);
    let t = want[i];
    const maxA = la * (want[ia] > 0 ? want[i] / (want[i] + want[ia]) : 1);
    const maxB = lb * (want[ib] > 0 ? want[i] / (want[i] + want[ib]) : 1);
    t = Math.min(t, maxA * 0.9999, maxB * 0.9999);
    const r = p.r * (t / want[i]);
    const dax = (a.x - p.x) / la, day = (a.y - p.y) / la, dbx = (b.x - p.x) / lb, dby = (b.y - p.y) / lb;
    const px = p.x + dax * t, py = p.y + day * t, qx = p.x + dbx * t, qy = p.y + dby * t;
    let bxn = dax + dbx, byn = day + dby;
    const bl = Math.sqrt(bxn * bxn + byn * byn);
    if (bl < 1e-6 || r < 0.5) { cut.push({ t: 0, arc: null, px: p.x, py: p.y, qx: p.x, qy: p.y }); continue; }
    bxn /= bl; byn /= bl;
    const h = Math.sqrt(t * t + r * r);
    const cx = p.x + bxn * h, cy = p.y + byn * h;
    const a0 = atan2(py - cy, px - cx);
    let da = atan2(qy - cy, qx - cx) - a0;
    while (da > PI) da -= 2 * PI;
    while (da < -PI) da += 2 * PI;
    cut.push({ t, px, py, qx, qy, arc: { arc: true, ax: px, ay: py, bx: qx, by: qy, len: Math.abs(da) * r, s0: 0, cx, cy, R: r, a0, da } });
  }
  let s = 0;
  const push = (g: Seg) => { if (g.len > 1e-4) { g.s0 = s; s += g.len; segs.push(g); } };
  const last = closed ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const c = cut[i];
    if (c.arc) { vs[i] = s + c.arc.len / 2; push(c.arc); } else vs[i] = s;
    if (i < last) { const d = cut[(i + 1) % n]; push(line(c.qx, c.qy, d.px, d.py)); }
  }
  return { segs, vs, len: s };
}

export function pathPoints(p: PathPoint[]) { return p.map((q) => ({ x: q[0], y: q[1], r: q[2] ?? 0 })); }

/** Point and direction at distance s. */
export function pathAt(segs: Seg[], s: number): { x: number; y: number; tx: number; ty: number } {
  let g = segs[0];
  for (const q of segs) { g = q; if (s <= q.s0 + q.len) break; }
  const u = Math.max(0, Math.min(1, (s - g.s0) / g.len));
  if (!g.arc) {
    const tx = (g.bx - g.ax) / g.len, ty = (g.by - g.ay) / g.len;
    return { x: g.ax + (g.bx - g.ax) * u, y: g.ay + (g.by - g.ay) * u, tx, ty };
  }
  const a = g.a0 + g.da * u, c = cos(a), n = sin(a), k = g.da > 0 ? 1 : -1;
  return { x: g.cx + g.R * c, y: g.cy + g.R * n, tx: -n * k, ty: c * k };
}

export function tessellate(segs: Seg[], maxErr = 0.15): Vec2[] {
  const out: Vec2[] = [];
  for (const g of segs) {
    if (!out.length) out.push([g.ax, g.ay]);
    if (g.arc) {
      const n = Math.max(2, Math.ceil(Math.abs(g.da) / Math.min(0.35, 2 * Math.sqrt((2 * maxErr) / g.R))));
      for (let i = 1; i < n; i++) { const a = g.a0 + (g.da * i) / n; out.push([g.cx + g.R * cos(a), g.cy + g.R * sin(a)]); }
    }
    out.push([g.bx, g.by]);
  }
  return out;
}

// ---------------------------------------------------------------- ramps

export interface RampGeo {
  segs: Seg[];
  len: number;
  width: number;
  mouth: number;
  flare: number;
  ks: Float64Array; kz: Float64Array; km: Float64Array;
  sMade: number;
  style: 'plastic' | 'wire' | 'metal';
}

/** Height at s: monotone cubic through the control points. */
export function rampZ(g: RampGeo, s: number): number {
  const { ks, kz, km } = g; const n = ks.length;
  if (s <= ks[0]) return kz[0];
  if (s >= ks[n - 1]) return kz[n - 1];
  let i = 0; while (s > ks[i + 1]) i++;
  const h = ks[i + 1] - ks[i], t = (s - ks[i]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * kz[i] + (t3 - 2 * t2 + t) * h * km[i] + (-2 * t3 + 3 * t2) * kz[i + 1] + (t3 - t2) * h * km[i + 1];
}
export function rampSlope(g: RampGeo, s: number): number {
  const { ks, kz, km } = g; const n = ks.length;
  if (s < ks[0] || s > ks[n - 1]) return 0;
  let i = 0; while (i < n - 2 && s > ks[i + 1]) i++;
  const h = ks[i + 1] - ks[i], t = (s - ks[i]) / h, t2 = t * t;
  return ((6 * t2 - 6 * t) * kz[i]) / h + (3 * t2 - 4 * t + 1) * km[i] + ((-6 * t2 + 6 * t) * kz[i + 1]) / h + (3 * t2 - 2 * t) * km[i + 1];
}
export function rampHalfWidth(g: RampGeo, s: number): number {
  if (g.flare <= 0 || s >= g.flare) return g.width / 2;
  return (g.mouth + (g.width - g.mouth) * Math.max(0, s / g.flare)) / 2;
}

function buildRamp(spec: RampSpec): RampGeo {
  const pts = spec.path.map((p: RampPoint) => ({ x: p[0], y: p[1], r: p[3] ?? 0 }));
  const { segs, vs, len } = buildPath(pts, false);
  const n = pts.length;
  const ks = new Float64Array(vs), kz = new Float64Array(spec.path.map((p) => p[2])), km = new Float64Array(n);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((kz[i + 1] - kz[i]) / Math.max(1e-6, ks[i + 1] - ks[i]));
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) km[i] = 0;
    else km[i] = (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  }
  km[0] = kz[0] < 2 ? 0 : d[0];
  km[n - 1] = d[n - 2];
  const width = spec.width ?? 40, mouth = spec.mouth ?? width;
  const flare = mouth > width && segs.length && !segs[0].arc ? Math.min(90, segs[0].len) : 0;
  return { segs, len, width, mouth, flare, ks, kz, km, sMade: len * (spec.made ?? 0.55), style: spec.style ?? 'plastic' };
}

// ---------------------------------------------------------------- colliders

export const LINE = 0, ARC = 1, CYL = 2, RAMP = 3, SLAB = 4, FLIP = 5;
export const ACT_NONE = 0, ACT_BUMPER = 1, ACT_SLING = 2, ACT_TARGET = 3, ACT_DROP = 4, ACT_GATE = 5;

export interface Collider {
  kind: number;
  el: number; part: number;
  act: number; kick: number;
  /** Switched on at the start of a game. */
  on: boolean;
  mat: number; e: number; fall: number; mu: number;
  /** 0 two-sided, 1 signed (solid behind), 2 one-way gate. */
  side: number;
  rad: number;
  ax: number; ay: number; bx: number; by: number; ux: number; uy: number; nx: number; ny: number; len: number;
  cx: number; cy: number; R: number; mx: number; my: number; cosHalf: number; inward: number;
  z0a: number; z0b: number; z1a: number; z1b: number;
  a0: number; da: number; s0: number;
  ramp: RampGeo | null;
  poly: Vec2[] | null;
  flip: number;
  minX: number; minY: number; maxX: number; maxY: number;
}

export const MAT_IDS: MaterialName[] = ['rubber', 'metal', 'wood', 'plastic'];
// Elasticity at low speed, fall-off per m/s, friction. Steel ball on each surface.
export const MATERIALS: Record<MaterialName, { e: number; fall: number; mu: number }> = {
  rubber: { e: 0.82, fall: 0.3, mu: 0.55 },
  metal: { e: 0.42, fall: 0.12, mu: 0.1 },
  wood: { e: 0.45, fall: 0.15, mu: 0.22 },
  plastic: { e: 0.42, fall: 0.12, mu: 0.14 },
};
export const FLIPPER_MAT = { e: 0.78, fall: 0.42, mu: 0.62 };

export interface FlipperGeo {
  el: number; x: number; y: number; side: 1 | -1; // 1 = left flipper (points right)
  L: number; rb: number; rt: number;
  rest: number; up: number; dir: number; // angles in radians; dir = sign of the up-stroke
  button: 'left' | 'right';
}

export interface Sensor {
  kind: 'rollover' | 'kicker' | 'spinner' | 'magnet';
  el: number; x: number; y: number; r: number;
  hx: number; hy: number; // heading
}

export interface LaneGeo { x: number; plungerY: number; left: number; right: number; speed: number }

export interface Layout {
  spec: TableSpec;
  W: number; H: number; slope: number; arch: number;
  els: ElementSpec[];
  index: Map<string, number>;
  paths: (Seg[] | null)[];
  ramps: (RampGeo | null)[];
  colliders: Collider[];
  flippers: FlipperGeo[];
  sensors: Sensor[];
  lane: LaneGeo | null;
  drainY: number;
  drainRight: number;
  warnings: string[];
}

export function heading(h: number): Vec2 { return [sin(h * DEG), -cos(h * DEG)]; }

/** Arc by compass headings from its centre, clockwise from `from` to `to`. */
function arcSeg(c: Vec2, r: number, from: number, to: number): Seg {
  let sweep = to - from; while (sweep <= 0) sweep += 360;
  const a0 = (from - 90) * DEG, da = sweep * DEG;
  return { arc: true, ax: c[0] + r * cos(a0), ay: c[1] + r * sin(a0), bx: c[0] + r * cos(a0 + da), by: c[1] + r * sin(a0 + da), len: r * da, s0: 0, cx: c[0], cy: c[1], R: r, a0, da };
}

function col(p: Partial<Collider> & { kind: number; el: number }, mat: MaterialName): Collider {
  const m = MATERIALS[mat];
  return {
    part: 0, act: 0, kick: 0, on: true, mat: MAT_IDS.indexOf(mat), e: m.e, fall: m.fall, mu: m.mu, side: 0, rad: 0,
    ax: 0, ay: 0, bx: 0, by: 0, ux: 0, uy: 0, nx: 0, ny: 0, len: 0, cx: 0, cy: 0, R: 0, mx: 0, my: 0, cosHalf: -1, inward: 0,
    z0a: 0, z0b: 0, z1a: WALL_H, z1b: WALL_H, a0: 0, da: 0, s0: 0, ramp: null, poly: null, flip: -1, minX: 0, minY: 0, maxX: 0, maxY: 0, ...p,
  };
}

function finish(c: Collider): Collider {
  const g = c.rad;
  if (c.kind === LINE) {
    c.len = hyp(c.bx - c.ax, c.by - c.ay) || 1e-9;
    c.ux = (c.bx - c.ax) / c.len; c.uy = (c.by - c.ay) / c.len;
    if (!c.nx && !c.ny) { c.nx = -c.uy; c.ny = c.ux; }
    c.minX = Math.min(c.ax, c.bx) - g; c.maxX = Math.max(c.ax, c.bx) + g;
    c.minY = Math.min(c.ay, c.by) - g; c.maxY = Math.max(c.ay, c.by) + g;
  } else if (c.kind === ARC) {
    const mid = c.a0 + c.da / 2;
    c.mx = cos(mid); c.my = sin(mid);
    c.cosHalf = Math.abs(c.da) >= 2 * PI ? -2 : cos(Math.abs(c.da) / 2);
    c.ax = c.cx + c.R * cos(c.a0); c.ay = c.cy + c.R * sin(c.a0);
    c.bx = c.cx + c.R * cos(c.a0 + c.da); c.by = c.cy + c.R * sin(c.a0 + c.da);
    c.minX = c.minY = 1e9; c.maxX = c.maxY = -1e9;
    const n = Math.max(8, Math.ceil(Math.abs(c.da) / 0.1));
    for (let i = 0; i <= n; i++) {
      const a = c.a0 + (c.da * i) / n, x = c.cx + c.R * cos(a), y = c.cy + c.R * sin(a);
      c.minX = Math.min(c.minX, x - g - 1); c.maxX = Math.max(c.maxX, x + g + 1);
      c.minY = Math.min(c.minY, y - g - 1); c.maxY = Math.max(c.maxY, y + g + 1);
    }
  } else if (c.kind === CYL) {
    c.minX = c.cx - c.R; c.maxX = c.cx + c.R; c.minY = c.cy - c.R; c.maxY = c.cy + c.R;
  } else if (c.kind === SLAB) {
    for (const p of c.poly!) { if (c.maxX === 0 && c.minX === 0) { c.minX = c.maxX = p[0]; c.minY = c.maxY = p[1]; }
      c.minX = Math.min(c.minX, p[0]); c.maxX = Math.max(c.maxX, p[0]); c.minY = Math.min(c.minY, p[1]); c.maxY = Math.max(c.maxY, p[1]); }
  }
  return c;
}

const DEFAULT_THICK: Record<MaterialName, number> = { rubber: 8, metal: 2.5, wood: 8, plastic: 4 };

function wallColliders(out: Collider[], el: number, segs: Seg[], mat: MaterialName, thick: number, z0: number, z1: number, side = 0, closed = false) {
  for (const g of segs) {
    if (g.arc) out.push(finish(col({ kind: ARC, el, cx: g.cx, cy: g.cy, R: g.R, a0: g.a0, da: g.da, rad: thick / 2, z0a: z0, z0b: z0, z1a: z1, z1b: z1, side }, mat)));
    else out.push(finish(col({ kind: LINE, el, ax: g.ax, ay: g.ay, bx: g.bx, by: g.by, rad: thick / 2, z0a: z0, z0b: z0, z1a: z1, z1b: z1, side }, mat)));
  }
  void closed;
}

/** Walls and floor of a ramp. */
function rampColliders(out: Collider[], el: number, g: RampGeo, warn: (s: string) => void) {
  const mat: MaterialName = g.style === 'plastic' ? 'plastic' : 'metal';
  const LOW = 31; // the ball (27 mm) cannot pass underneath below this floor height
  const COVER = 60;
  const zb = (s: number) => { const h = rampZ(g, s); return h < LOW ? 0 : h - 2; };
  for (const q of g.segs) {
    // floor
    const f = col({ kind: RAMP, el, ramp: g, s0: q.s0, ax: q.ax, ay: q.ay, bx: q.bx, by: q.by }, mat);
    f.e = 0.3; f.mu = g.style === 'wire' ? 0.12 : 0.18;
    const tmp = finish(col({ kind: q.arc ? ARC : LINE, el, ax: q.ax, ay: q.ay, bx: q.bx, by: q.by, cx: q.cx, cy: q.cy, R: q.R, a0: q.a0, da: q.da, rad: g.mouth / 2 }, mat));
    Object.assign(f, { len: q.len, ux: tmp.ux, uy: tmp.uy, cx: q.cx, cy: q.cy, R: q.arc ? q.R : 0, a0: q.a0, da: q.da, mx: tmp.mx, my: tmp.my, cosHalf: tmp.cosHalf,
      minX: tmp.minX, maxX: tmp.maxX, minY: tmp.minY, maxY: tmp.maxY });
    out.push(f);
    if (q.arc && q.R < g.width / 2 + 3) warn(`ramp corner radius ${q.R.toFixed(0)} is tighter than half its width`);
    // walls, split so a straight line follows the height
    const n = Math.max(1, Math.ceil(q.len / 30));
    for (let i = 0; i < n; i++) {
      const sa = q.s0 + (q.len * i) / n, sb = q.s0 + (q.len * (i + 1)) / n;
      const z = { z0a: Math.min(zb(sa), zb(sb)), z0b: Math.min(zb(sa), zb(sb)), z1a: rampZ(g, sa) + COVER, z1b: rampZ(g, sb) + COVER };
      for (const k of [-1, 1]) {
        if (q.arc) {
          const sg = q.da > 0 ? 1 : -1; // left normal of travel points at the centre when da>0
          const R = q.R + k * sg * -1 * (g.width / 2 + 1);
          if (R < 1) continue;
          out.push(finish(col({ kind: ARC, el, cx: q.cx, cy: q.cy, R, a0: q.a0 + (q.da * i) / n, da: q.da / n, rad: 1, ...z }, mat)));
        } else {
          const ha = rampHalfWidth(g, sa) + 1, hb = rampHalfWidth(g, sb) + 1;
          const ux = (q.bx - q.ax) / q.len, uy = (q.by - q.ay) / q.len, nx = -uy * k, ny = ux * k;
          const pa = (q.len * i) / n, pb = (q.len * (i + 1)) / n;
          out.push(finish(col({ kind: LINE, el, ax: q.ax + ux * pa + nx * ha, ay: q.ay + uy * pa + ny * ha, bx: q.ax + ux * pb + nx * hb, by: q.ay + uy * pb + ny * hb, rad: 1, ...z }, mat)));
        }
      }
    }
  }
  // Skirts: stop a ball on the playfield from wedging itself under the low end.
  const cross = (s: number) => {
    const p = pathAt(g.segs, s), h = rampHalfWidth(g, s) + 1, zt = rampZ(g, s) - 4;
    out.push(finish(col({ kind: LINE, el, ax: p.x - p.ty * h, ay: p.y + p.tx * h, bx: p.x + p.ty * h, by: p.y - p.tx * h, rad: 1, z1a: zt, z1b: zt }, mat)));
  };
  const step = 2;
  for (let s = step; s <= g.len; s += step) {
    const a = rampZ(g, s - step), b = rampZ(g, s);
    if (a < LOW && b >= LOW) cross(s);
    else if (a >= LOW && b < LOW) cross(s - step);
  }
}

/** Ramps have clear covers so a fast ball can't hop out. Where another ramp crosses above, the cover stops below it. */
function limitCovers(L: Layout) {
  const samples: { x: number; y: number; z: number; el: number; s: number; hw: number }[] = [];
  L.ramps.forEach((g, el) => { if (g) for (let s = 0; s <= g.len; s += 8) { const p = pathAt(g.segs, s); samples.push({ x: p.x, y: p.y, z: rampZ(g, s), el, s, hw: g.width / 2 }); } });
  for (const c of L.colliders) {
    const g = c.el >= 0 ? L.ramps[c.el] : null;
    if (!g || c.kind === RAMP || c.z1a < 35) continue;
    const mx = (c.ax + c.bx) / 2, my = (c.ay + c.by) / 2, floor = Math.min(c.z1a, c.z1b) - 60;
    for (const q of samples) {
      const d = hyp(q.x - mx, q.y - my);
      if (d < q.hw + BALL_R + 18 && q.z > floor + 24) { c.z1a = Math.min(c.z1a, q.z - 2); c.z1b = Math.min(c.z1b, q.z - 2); }
    }
  }
}

// ---------------------------------------------------------------- standard parts

function standardFrame(spec: TableSpec, W: number, H: number): ElementSpec[] {
  const f = spec.frame ?? {}; const top = f.laneTop ?? 215;
  if (f.lane === false) return [];
  return [
    { type: 'wall', id: '_divider', path: [[W - 40, H], [W - 40, top]], material: 'wood', thickness: 8 },
    { type: 'gate', id: '_laneGate', a: [W - 40, top + 2], b: [W, top - 34], heading: 0 },
  ];
}

export function bottomGeometry(b: BottomSpec, right: number) {
  const spread = b.spread ?? 190, fy = b.flipperY ?? 905, L = b.flipperLength ?? 80;
  const out = b.outlane ?? 37, inl = b.inlane ?? 38, cx = right / 2;
  const px = cx - spread / 2; // left pivot
  const gx = out + 2; // lane guide centre line
  const ex = px - 9, ey = fy - 13; // guide hands the ball to the flipper here
  const sl = 0.63;
  const gy = ey - (ex - gx) * sl;
  const n = Math.sqrt(1 + sl * sl);
  const sx = gx + 2 + inl + 5; // sling posts (r 5)
  const off = (inl + 7) * n; // vertical clearance between guide and sling underside
  const by0 = gy + (sx - gx) * sl - off; // sling underside at sx
  const bx = Math.min(px - 4, sx + 54);
  const b1 = by0 + (bx - sx) * sl;
  return { spread, fy, L, out, inl, cx, px, gx, gy, ex, ey, sling: { a: [sx, by0 - 74] as Vec2, back: [sx, by0] as Vec2, b: [bx, b1] as Vec2 }, guideTop: gy - 138 };
}

function standardBottom(spec: TableSpec, W: number): ElementSpec[] {
  if (spec.bottom === false) return [];
  const b = spec.bottom ?? {};
  const right = spec.frame?.lane === false ? W : W - 44;
  const g = bottomGeometry(b, right);
  const M = (p: Vec2): Vec2 => [right - p[0], p[1]];
  const els: ElementSpec[] = [];
  const color = b.color ?? (spec.theme.art?.plastics ? undefined : spec.theme.colors.secondary);
  for (const side of ['left', 'right'] as const) {
    const m = side === 'left' ? (p: Vec2) => p : M;
    els.push({ type: 'flipper', id: side + 'Flipper', side, at: m([g.px, g.fy]), length: g.L });
    const p1 = m([g.gx, g.guideTop]), p2 = m([g.gx, g.gy]), p3 = m([g.ex, g.ey]);
    els.push({ type: 'wall', id: side + 'Guide', path: [p1, [p2[0], p2[1], 22], p3], material: 'metal', thickness: 4, height: 30 });
    els.push({ type: 'post', at: m([g.gx, g.guideTop - 3]), r: 6, material: 'rubber' });
    if (b.deflectors !== false) { // steer balls coming down an orbit toward the flippers instead of the outlane
      const y = g.guideTop, q = (x: number, yy: number, r = 0): [number, number, number] => { const p = m([x, yy]); return [p[0], p[1], r]; };
      els.push({ type: 'wall', id: side + 'Deflector', closed: true, material: 'metal', path: [q(-1, y - 196), q(29, y - 92, 40), q(29, y - 52, 16), q(-1, y - 22)] });
    }
    if (b.slings !== false) els.push({ type: 'sling', id: side + 'Sling', a: m(g.sling.a), b: m(g.sling.b), back: m(g.sling.back), color });
    els.push({ type: 'rollover', id: side + 'Outlane', at: m([g.out / 2, g.guideTop + 62]), heading: 180 });
    els.push({ type: 'rollover', id: side + 'Inlane', at: m([g.gx + 2 + g.inl / 2, g.guideTop + 62]), heading: 180 });
  }
  if (b.centerPost) els.push({ type: 'post', id: 'centerPost', at: [g.cx, g.fy + 62], r: 6, material: 'rubber' });
  return els;
}

// ---------------------------------------------------------------- compile

export function dropPositions(d: { at: Vec2; facing: number; count: number; width?: number; gap?: number }): { x: number; y: number }[] {
  const w = d.width ?? 25, gap = d.gap ?? 4, [fx, fy] = heading(d.facing);
  const tx = -fy, ty = fx, out = []; // along the bank, left→right as seen from the front
  for (let i = 0; i < d.count; i++) { const o = (i - (d.count - 1) / 2) * (w + gap); out.push({ x: d.at[0] - tx * o, y: d.at[1] - ty * o }); }
  if (out.length > 1 && (out[0].x > out[out.length - 1].x + 0.01 || (Math.abs(out[0].x - out[out.length - 1].x) < 0.01 && out[0].y < out[out.length - 1].y))) out.reverse();
  return out;
}

export function compileLayout(spec: TableSpec): Layout {
  const [W, H] = spec.size ?? [520, 1080];
  const arch = Math.min(spec.frame?.arch ?? 225, W / 2 - 1);
  const warnings: string[] = [];
  const hasLane = spec.frame?.lane !== false;
  const els: ElementSpec[] = [
    { type: 'wall', id: '_outer', path: [[0, H], [0, 0, arch], [W, 0, arch], [W, H]], closed: true, material: 'wood', thickness: 0, height: 200, hidden: true },
    ...standardFrame(spec, W, H), ...standardBottom(spec, W), ...spec.elements,
  ];
  const index = new Map<string, number>();
  els.forEach((e, i) => { if (e.id) index.set(e.id, i); });
  const L: Layout = { spec, W, H, slope: spec.slope ?? 6.5, arch, els, index, paths: [], ramps: [], colliders: [], flippers: [], sensors: [],
    lane: hasLane ? { x: W - 18, plungerY: H - 72, left: W - 36, right: W, speed: spec.frame?.plungerSpeed ?? 3100 } : null,
    drainY: H - 82, drainRight: hasLane ? W - 44 : W, warnings };
  const C = L.colliders;
  const kp = spec.physics?.kickPower ?? 1;

  els.forEach((e, i) => {
    let path: Seg[] | null = null, ramp: RampGeo | null = null;
    switch (e.type) {
      case 'wall': {
        const mat = e.material ?? (e.closed ? 'wood' : 'metal');
        path = e.arc ? [arcSeg(e.arc.at, e.arc.r, e.arc.from, e.arc.to)] : buildPath(pathPoints(e.path ?? []), !!e.closed).segs;
        const z0 = e.z ?? 0, z1 = z0 + (e.height ?? WALL_H);
        if (e.id === '_outer') {
          for (const g of path) {
            if (g.arc) C.push(finish(col({ kind: ARC, el: i, cx: g.cx, cy: g.cy, R: g.R, a0: g.a0, da: g.da, side: 1, inward: 1, z1a: 400, z1b: 400 }, 'metal')));
            else {
              const c = col({ kind: LINE, el: i, ax: g.ax, ay: g.ay, bx: g.bx, by: g.by, side: 1, z1a: 400, z1b: 400 }, 'wood');
              const len = g.len; let nx = -(g.by - g.ay) / len, ny = (g.bx - g.ax) / len;
              if ((W / 2 - g.ax) * nx + (H / 2 - g.ay) * ny < 0) { nx = -nx; ny = -ny; }
              c.nx = nx; c.ny = ny; C.push(finish(c));
            }
          }
        } else {
          wallColliders(C, i, path, mat, e.thickness ?? (e.closed ? 2 : DEFAULT_THICK[mat]), z0, z1, 0, !!e.closed);
          if (e.closed && z1 < 80) C.push(finish(col({ kind: SLAB, el: i, poly: tessellate(path), z1a: z1, z1b: z1 }, 'plastic')));
        }
        break;
      }
      case 'post': {
        const r = e.r ?? 8;
        C.push(finish(col({ kind: CYL, el: i, cx: e.at[0], cy: e.at[1], R: r }, e.material ?? (r < 4 ? 'metal' : 'rubber'))));
        break;
      }
      case 'bumper':
        C.push(finish(col({ kind: CYL, el: i, cx: e.at[0], cy: e.at[1], R: e.r ?? 27, act: ACT_BUMPER, kick: (e.kick ?? 1500) * kp }, 'rubber')));
        break;
      case 'sling': {
        const P = [e.a, e.b, e.back];
        for (let k = 0; k < 3; k++) {
          const p = P[k], q = P[(k + 1) % 3];
          C.push(finish(col({ kind: LINE, el: i, part: k, ax: p[0], ay: p[1], bx: q[0], by: q[1], rad: 5, act: k === 0 ? ACT_SLING : 0, kick: (e.kick ?? 1450) * kp }, 'rubber')));
        }
        C.push(finish(col({ kind: SLAB, el: i, poly: P, z1a: WALL_H, z1b: WALL_H }, 'plastic')));
        break;
      }
      case 'flipper': {
        const f = e as FlipperSpec, left = f.side === 'left';
        const rest = (f.rest ?? 29) * DEG, sw = (f.swing ?? 52) * DEG;
        const geo: FlipperGeo = { el: i, x: f.at[0], y: f.at[1], side: left ? 1 : -1, rb: 11, rt: 7, L: (f.length ?? 80) - 7,
          rest: left ? rest : PI - rest, up: left ? rest - sw : PI - rest + sw, dir: left ? -1 : 1, button: f.side };
        const c = col({ kind: FLIP, el: i, flip: L.flippers.length }, 'rubber');
        c.e = FLIPPER_MAT.e; c.fall = FLIPPER_MAT.fall; c.mu = FLIPPER_MAT.mu;
        const R = geo.L + geo.rt + 4;
        c.minX = left ? f.at[0] - 14 : f.at[0] - R; c.maxX = left ? f.at[0] + R : f.at[0] + 14; c.minY = f.at[1] - R; c.maxY = f.at[1] + R;
        L.flippers.push(geo); C.push(c);
        break;
      }
      case 'target': {
        const w = (e.width ?? 30) / 2, [fx, fy] = heading(e.facing);
        C.push(finish(col({ kind: LINE, el: i, ax: e.at[0] - fy * w, ay: e.at[1] + fx * w, bx: e.at[0] + fy * w, by: e.at[1] - fx * w, rad: 4, act: ACT_TARGET }, 'plastic')));
        C[C.length - 1].e = 0.55;
        break;
      }
      case 'drops': {
        const w = (e.width ?? 25) / 2, [fx, fy] = heading(e.facing);
        dropPositions(e).forEach((p, k) => {
          const c = finish(col({ kind: LINE, el: i, part: k, ax: p.x - fy * w, ay: p.y + fx * w, bx: p.x + fy * w, by: p.y - fx * w, rad: 3, act: ACT_DROP }, 'plastic'));
          c.e = 0.35; C.push(c);
        });
        break;
      }
      case 'gate': {
        const [hx, hy] = heading(e.heading);
        const c = col({ kind: LINE, el: i, ax: e.a[0], ay: e.a[1], bx: e.b[0], by: e.b[1], rad: 1, side: 2, act: ACT_GATE }, 'metal');
        const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
        c.nx = -dy / l; c.ny = dx / l;
        if (c.nx * hx + c.ny * hy < 0) { c.nx = -c.nx; c.ny = -c.ny; }
        C.push(finish(c));
        break;
      }
      case 'ramp':
        ramp = buildRamp(e); path = ramp.segs;
        rampColliders(C, i, ramp, (s) => warnings.push(`${e.id ?? 'ramp'}: ${s}`));
        break;
      case 'rollover': {
        const [hx, hy] = heading(e.heading ?? 180);
        L.sensors.push({ kind: 'rollover', el: i, x: e.at[0], y: e.at[1], r: e.r ?? 14, hx, hy });
        break;
      }
      case 'spinner': {
        const [hx, hy] = heading(e.heading);
        L.sensors.push({ kind: 'spinner', el: i, x: e.at[0], y: e.at[1], r: (e.width ?? 44) / 2, hx, hy });
        break;
      }
      case 'kicker': {
        const [hx, hy] = heading(e.eject.heading);
        L.sensors.push({ kind: 'kicker', el: i, x: e.at[0], y: e.at[1], r: e.r ?? 16, hx, hy });
        break;
      }
      case 'magnet':
        L.sensors.push({ kind: 'magnet', el: i, x: e.at[0], y: e.at[1], r: e.r ?? 60, hx: 0, hy: 0 });
        break;
    }
    L.paths.push(path); L.ramps.push(ramp);
  });
  limitCovers(L);
  if (L.lane) {
    const c = finish(col({ kind: LINE, el: -1, ax: L.lane.left - 4, ay: L.lane.plungerY, bx: W, by: L.lane.plungerY, side: 1, nx: 0, ny: -1, rad: 0 }, 'rubber'));
    c.e = 0.25; C.push(c);
  }
  return L;
}
