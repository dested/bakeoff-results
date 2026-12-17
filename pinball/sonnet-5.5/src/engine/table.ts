// Turns a TableDef (JSON) into the flat structures the simulator runs on.
import { sin as dsin, cos as dcos, hypot } from './dmath.ts';
import type { ElementDef, Material, RampDef, TableDef, Vec, Vec3 } from './types.ts';

export const BALL_R = 13.5;
export const CELL = 32;

export const C_WALL = 0;
export const C_BUMPER = 1;
export const C_SLINGFACE = 2;
export const C_TARGET = 3;
export const C_DROP = 4;
export const C_GATE = 5;

export interface Collider {
  seg: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number; // thickness (segment) or radius (circle)
  e: number;
  mu: number;
  type: number;
  el: number; // index in the list that matches `type`
  gx: number; // gate: allowed travel direction
  gy: number;
}

export type ElemOf<T extends ElementDef['type']> = Extract<ElementDef, { type: T }>;

export interface Flip {
  id: string;
  side: 'left' | 'right';
  button: 'left' | 'right';
  px: number;
  py: number;
  len: number;
  rest: number; // radians
  up: number;
  r1: number;
  r2: number;
  dir: number; // sign of angle change when energised
  color?: string;
}

export interface Rail {
  def: RampDef;
  n: number;
  ds: number;
  len: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  tx: Float64Array;
  ty: Float64Array;
  tz: Float64Array;
  // mouth trip line
  ma: Vec;
  mb: Vec;
  dirx: number;
  diry: number;
}

export interface Compiled {
  def: TableDef;
  w: number;
  h: number;
  drainY: number;
  colliders: Collider[];
  grid: Int32Array[];
  cols: number;
  rows: number;
  outline: Vec[];
  flippers: Flip[];
  bumpers: ElemOf<'bumper'>[];
  slings: ElemOf<'sling'>[];
  targets: ElemOf<'target'>[];
  drops: ElemOf<'drop'>[];
  rollovers: ElemOf<'rollover'>[];
  spinners: ElemOf<'spinner'>[];
  saucers: ElemOf<'saucer'>[];
  sensors: ElemOf<'sensor'>[];
  gates: ElemOf<'gate'>[];
  kickbacks: ElemOf<'kickback'>[];
  rails: Rail[];
  walls: { pts: Vec[]; style: string; thickness: number; color?: string; height: number; closed: boolean }[];
  posts: { at: Vec; r: number; material: Material; color?: string }[];
}

const MATERIALS: Record<Material, { e: number; mu: number }> = {
  metal: { e: 0.55, mu: 0.08 },
  rubber: { e: 0.74, mu: 0.32 },
  wood: { e: 0.45, mu: 0.18 },
  plastic: { e: 0.5, mu: 0.15 },
};

export const rad = (deg: number) => (deg * Math.PI) / 180;

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function smoothPath<P extends number[]>(pts: P[], closed: boolean, step: number): P[] {
  const n = pts.length;
  if (n < 3) return pts;
  const out: P[] = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const d = hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(d / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      out.push(p1.map((_, c) => catmull(p0[c], p1[c], p2[c], p3[c], t)) as P);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export function arcPoints(cx: number, cy: number, r: number, from: number, to: number, step = 7): Vec[] {
  const a0 = rad(from);
  const a1 = rad(to);
  const k = Math.max(2, Math.ceil((Math.abs(a1 - a0) * r) / step));
  const out: Vec[] = [];
  for (let i = 0; i <= k; i++) {
    const a = a0 + ((a1 - a0) * i) / k;
    out.push([cx + r * dcos(a), cy + r * dsin(a)]);
  }
  return out;
}

function makeRail(def: RampDef): Rail {
  const fine = smoothPath<Vec3>(def.path, false, 3);
  // resample at a constant arc length
  const cum = [0];
  for (let i = 1; i < fine.length; i++) {
    const a = fine[i - 1];
    const b = fine[i];
    cum.push(cum[i - 1] + hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1];
  const n = Math.max(2, Math.ceil(len / 4) + 1);
  const ds = len / (n - 1);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = i * ds;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const t = Math.min(1, Math.max(0, (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])));
    x[i] = fine[j][0] + (fine[j + 1][0] - fine[j][0]) * t;
    y[i] = fine[j][1] + (fine[j + 1][1] - fine[j][1]) * t;
    z[i] = fine[j][2] + (fine[j + 1][2] - fine[j][2]) * t;
  }
  const tx = new Float64Array(n);
  const ty = new Float64Array(n);
  const tz = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    const dz = z[b] - z[a];
    const l = hypot(dx, dy, dz) || 1;
    tx[i] = dx / l;
    ty[i] = dy / l;
    tz[i] = dz / l;
  }
  const hl = hypot(tx[0], ty[0]) || 1;
  const dirx = tx[0] / hl;
  const diry = ty[0] / hl;
  const hw = (def.width ?? 46) / 2;
  const ma: Vec = [x[0] - diry * hw, y[0] + dirx * hw];
  const mb: Vec = [x[0] + diry * hw, y[0] - dirx * hw];
  return { def, n, ds, len, x, y, z, tx, ty, tz, ma, mb, dirx, diry };
}

export function compileTable(def: TableDef): Compiled {
  const colliders: Collider[] = [];
  const t: Compiled = {
    def,
    w: def.size.width,
    h: def.size.height,
    drainY: def.drainY,
    colliders,
    grid: [],
    cols: 0,
    rows: 0,
    outline: def.outline,
    flippers: [],
    bumpers: [],
    slings: [],
    targets: [],
    drops: [],
    rollovers: [],
    spinners: [],
    saucers: [],
    sensors: [],
    gates: [],
    kickbacks: [],
    rails: [],
    walls: [],
    posts: [],
  };

  const seg = (a: Vec, b: Vec, r: number, m: Material, type = C_WALL, el = -1): Collider => {
    const c: Collider = {
      seg: true,
      ax: a[0],
      ay: a[1],
      bx: b[0],
      by: b[1],
      r,
      e: MATERIALS[m].e,
      mu: MATERIALS[m].mu,
      type,
      el,
      gx: 0,
      gy: 0,
    };
    colliders.push(c);
    return c;
  };
  const circ = (at: Vec, r: number, m: Material, type = C_WALL, el = -1): Collider => {
    const c = seg(at, at, r, m, type, el);
    c.seg = false;
    return c;
  };
  const poly = (pts: Vec[], closed: boolean, r: number, m: Material) => {
    for (let i = 0; i + 1 < pts.length; i++) seg(pts[i], pts[i + 1], r, m);
    if (closed) seg(pts[pts.length - 1], pts[0], r, m);
  };

  poly(def.outline, true, 2, 'wood');
  t.walls.push({ pts: def.outline, style: 'cabinet', thickness: 2, height: 34, closed: true });

  for (const e of def.elements) {
    switch (e.type) {
      case 'wall': {
        const material = e.material ?? (e.style === 'rubber' ? 'rubber' : 'metal');
        const pts = e.smooth ? smoothPath<Vec>(e.points, !!e.closed, 8) : e.points;
        const th = e.thickness ?? 3;
        poly(pts, !!e.closed, th, material);
        const style = e.style ?? (material === 'rubber' ? 'rubber' : 'rail');
        t.walls.push({ pts, style, thickness: th, color: e.color, height: e.height ?? 26, closed: !!e.closed });
        break;
      }
      case 'arc': {
        const pts = arcPoints(e.center[0], e.center[1], e.r, e.from, e.to);
        const th = e.thickness ?? 3;
        poly(pts, false, th, e.material ?? 'metal');
        t.walls.push({ pts, style: e.style ?? 'rail', thickness: th, color: e.color, height: 26, closed: false });
        break;
      }
      case 'post': {
        const r = e.r ?? 7;
        circ(e.at, r, e.material ?? 'rubber');
        t.posts.push({ at: e.at, r, material: e.material ?? 'rubber', color: e.color });
        break;
      }
      case 'bumper': {
        circ(e.at, e.r ?? 28, 'rubber', C_BUMPER, t.bumpers.length);
        t.bumpers.push(e);
        break;
      }
      case 'sling': {
        const [a, b, c] = e.points;
        const i = t.slings.length;
        seg(a, b, 4, 'rubber', C_SLINGFACE, i);
        seg(b, c, 4, 'rubber');
        seg(c, a, 4, 'rubber');
        t.slings.push(e);
        break;
      }
      case 'target':
      case 'drop': {
        const hw = (e.width ?? 28) / 2;
        const ux = dcos(rad(e.angle)) * hw;
        const uy = dsin(rad(e.angle)) * hw;
        const a: Vec = [e.at[0] - ux, e.at[1] - uy];
        const b: Vec = [e.at[0] + ux, e.at[1] + uy];
        if (e.type === 'target') {
          seg(a, b, 4, 'plastic', C_TARGET, t.targets.length);
          t.targets.push(e);
        } else {
          seg(a, b, 4, 'plastic', C_DROP, t.drops.length);
          t.drops.push(e);
        }
        break;
      }
      case 'rollover':
        t.rollovers.push(e);
        break;
      case 'spinner':
        t.spinners.push(e);
        break;
      case 'saucer':
        t.saucers.push(e);
        break;
      case 'sensor':
        t.sensors.push(e);
        break;
      case 'gate': {
        const c = seg(e.a, e.b, 2, 'metal', C_GATE, t.gates.length);
        const l = hypot(e.allow[0], e.allow[1]) || 1;
        c.gx = e.allow[0] / l;
        c.gy = e.allow[1] / l;
        t.gates.push(e);
        break;
      }
      case 'kickback':
        t.kickbacks.push(e);
        break;
      default:
        throw new Error(`unknown element type ${(e as { type: string }).type}`);
    }
  }

  for (const f of def.flippers) {
    const left = f.side === 'left';
    const rest = rad(f.rest ?? (left ? 30 : 150));
    const up = rad(f.up ?? (left ? -26 : 206));
    t.flippers.push({
      id: f.id,
      side: f.side,
      button: f.button ?? f.side,
      px: f.pivot[0],
      py: f.pivot[1],
      len: f.length ?? 74,
      rest,
      up,
      r1: f.r1 ?? 11.5,
      r2: f.r2 ?? 6.8,
      dir: up > rest ? 1 : -1,
      color: f.color,
    });
  }

  for (const r of def.ramps ?? []) {
    const rail = makeRail(r);
    t.rails.push(rail);
    // short side walls at the mouth so the ball can only get on from the front
    const side = (sign: number) => {
      const pts: Vec[] = [];
      const hw = (r.width ?? 46) / 2 + 3;
      for (let i = 0; i < rail.n && rail.z[i] < 28 && i * rail.ds < 90; i += 3) {
        const l = hypot(rail.tx[i], rail.ty[i]) || 1;
        pts.push([rail.x[i] - (sign * (rail.ty[i] / l)) * hw, rail.y[i] + (sign * (rail.tx[i] / l)) * hw]);
      }
      if (pts.length > 1) {
        poly(pts, false, 2, 'plastic');
        t.walls.push({ pts, style: 'rampside', thickness: 2, color: r.color, height: 22, closed: false });
      }
    };
    side(1);
    side(-1);
  }

  // broad phase grid: each cell lists colliders that a ball centred in it could touch
  t.cols = Math.ceil(t.w / CELL) + 1;
  t.rows = Math.ceil(t.h / CELL) + 1;
  const cells: number[][] = Array.from({ length: t.cols * t.rows }, () => []);
  colliders.forEach((c, i) => {
    const pad = BALL_R + c.r + 3;
    const x0 = Math.max(0, Math.floor((Math.min(c.ax, c.bx) - pad) / CELL));
    const x1 = Math.min(t.cols - 1, Math.floor((Math.max(c.ax, c.bx) + pad) / CELL));
    const y0 = Math.max(0, Math.floor((Math.min(c.ay, c.by) - pad) / CELL));
    const y1 = Math.min(t.rows - 1, Math.floor((Math.max(c.ay, c.by) + pad) / CELL));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        // reject cells a diagonal segment does not come near
        const cx = (x + 0.5) * CELL;
        const cy = (y + 0.5) * CELL;
        if (distSeg(cx, cy, c.ax, c.ay, c.bx, c.by) <= pad + CELL * 0.71) cells[y * t.cols + x].push(i);
      }
  });
  t.grid = cells.map((c) => Int32Array.from(c));
  return t;
}

export function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - ax - dx * t;
  const ey = py - ay - dy * t;
  return Math.sqrt(ex * ex + ey * ey);
}

export function insidePolygon(x: number, y: number, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
