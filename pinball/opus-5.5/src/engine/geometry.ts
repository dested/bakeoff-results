import { acos, atan2, cos, hypot, sin, tan } from './math';
import type { Pt } from './types';

/** A curve primitive: a straight segment or a true circular arc. Arcs are never faceted in the physics. */
export interface Seg { k: 0; ax: number; ay: number; bx: number; by: number; len: number }
export interface Arc { k: 1; cx: number; cy: number; r: number; a0: number; sweep: number; len: number; ax: number; ay: number; bx: number; by: number }
export type Prim = Seg | Arc;

export function seg(ax: number, ay: number, bx: number, by: number): Seg {
  return { k: 0, ax, ay, bx, by, len: hypot(bx - ax, by - ay) };
}

/** Turns a polyline with corner radii into tangent-continuous segments and arcs. */
export function compilePath(pts: Pt[], closed = false): { prims: Prim[]; cornerS: number[] } {
  const n = pts.length;
  const prims: Prim[] = [];
  const cornerS: number[] = new Array(n).fill(0);
  if (n < 2) return { prims, cornerS };
  const P = (i: number) => pts[((i % n) + n) % n];
  // how far each corner's fillet eats into its neighbouring edges
  const cut: number[] = pts.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return 0;
    const r = p[2] ?? 0;
    if (r <= 0) return 0;
    const a = P(i - 1), c = P(i + 1);
    const ux = a[0] - p[0], uy = a[1] - p[1], wx = c[0] - p[0], wy = c[1] - p[1];
    const lu = hypot(ux, uy), lw = hypot(wx, wy);
    if (lu < 1e-6 || lw < 1e-6) return 0;
    const cos = Math.max(-1, Math.min(1, (ux * wx + uy * wy) / (lu * lw)));
    const half = acos(cos) / 2;
    if (half > Math.PI / 2 - 1e-3 || half < 1e-3) return 0;
    return r / tan(half);
  });
  // shrink radii that do not fit
  const edges = closed ? n : n - 1;
  const scale = new Array(n).fill(1);
  for (let i = 0; i < edges; i++) {
    const a = P(i), b = P(i + 1), j = (i + 1) % n;
    const L = hypot(b[0] - a[0], b[1] - a[1]);
    const need = cut[i] + cut[j];
    if (need > L && need > 0) { const f = L / need; scale[i] = Math.min(scale[i], f); scale[j] = Math.min(scale[j], f); }
  }
  const start: [number, number][] = [], end: [number, number][] = [];
  const arcs: (Arc | null)[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const t = cut[i] * scale[i];
    if (t <= 1e-6) { start.push([p[0], p[1]]); end.push([p[0], p[1]]); arcs.push(null); continue; }
    const a = P(i - 1), c = P(i + 1);
    const lu = hypot(a[0] - p[0], a[1] - p[1]), lw = hypot(c[0] - p[0], c[1] - p[1]);
    const ux = (a[0] - p[0]) / lu, uy = (a[1] - p[1]) / lu, wx = (c[0] - p[0]) / lw, wy = (c[1] - p[1]) / lw;
    const s: [number, number] = [p[0] + ux * t, p[1] + uy * t], e: [number, number] = [p[0] + wx * t, p[1] + wy * t];
    const r = (p[2] ?? 0) * scale[i];
    let bx = ux + wx, by = uy + wy; const bl = hypot(bx, by); bx /= bl; by /= bl;
    const d = hypot(r, t);
    const cx = p[0] + bx * d, cy = p[1] + by * d;
    const a0 = atan2(s[1] - cy, s[0] - cx);
    let sw = atan2(e[1] - cy, e[0] - cx) - a0;
    while (sw > Math.PI) sw -= 2 * Math.PI;
    while (sw < -Math.PI) sw += 2 * Math.PI;
    start.push(s); end.push(e);
    arcs.push({ k: 1, cx, cy, r, a0, sweep: sw, len: Math.abs(sw) * r, ax: s[0], ay: s[1], bx: e[0], by: e[1] });
  }
  let S = 0;
  const pushArc = (i: number) => { const a = arcs[i]; if (a) { cornerS[i] = S + a.len / 2; S += a.len; prims.push(a); } else cornerS[i] = S; };
  if (!closed) cornerS[0] = 0; else pushArc(0);
  for (let i = 0; i < edges; i++) {
    const j = (i + 1) % n;
    const s = seg(end[i][0], end[i][1], start[j][0], start[j][1]);
    if (s.len > 1e-4) { prims.push(s); S += s.len; }
    if (closed && j === 0) break;
    pushArc(j);
  }
  return { prims, cornerS };
}

export function primPoint(p: Prim, s: number, out: { x: number; y: number; tx: number; ty: number; k: number }) {
  if (p.k === 0) {
    const tx = (p.bx - p.ax) / p.len, ty = (p.by - p.ay) / p.len;
    out.x = p.ax + tx * s; out.y = p.ay + ty * s; out.tx = tx; out.ty = ty; out.k = 0;
  } else {
    const dir = Math.sign(p.sweep), a = p.a0 + (dir * s) / p.r;
    const c = cos(a), sn = sin(a);
    out.x = p.cx + c * p.r; out.y = p.cy + sn * p.r; out.tx = -sn * dir; out.ty = c * dir; out.k = dir / p.r;
  }
}

/** Flattens a path for drawing. */
export function samplePath(pts: Pt[], closed = false, tol = 4): [number, number][] {
  const { prims } = compilePath(pts, closed);
  const out: [number, number][] = [];
  const push = (x: number, y: number) => {
    const l = out[out.length - 1];
    if (!l || hypot(l[0] - x, l[1] - y) > 0.05) out.push([x, y]);
  };
  for (const p of prims) {
    push(p.ax, p.ay);
    if (p.k === 1) {
      const n = Math.max(2, Math.ceil(Math.abs(p.sweep) / (tol / Math.max(12, p.r) + 0.03)));
      for (let i = 1; i < n; i++) { const a = p.a0 + (p.sweep * i) / n; push(p.cx + cos(a) * p.r, p.cy + sin(a) * p.r); }
    }
    push(p.bx, p.by);
  }
  if (closed && out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (hypot(a[0] - b[0], a[1] - b[1]) < 0.05) out.pop();
  }
  return out;
}

export function pointInPoly(x: number, y: number, poly: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** A ramp centreline with height: position, heading, curvature and slope at any distance along it. */
export class RampPath {
  prims: Prim[]; acc: number[] = []; length = 0;
  private ks: number[] = []; private kz: number[] = []; private km: number[] = [];
  private q = { x: 0, y: 0, tx: 0, ty: 0, k: 0 };
  constructor(path: number[][]) {
    const { prims, cornerS } = compilePath(path.map((p) => [p[0], p[1], p[3] ?? 0] as Pt));
    this.prims = prims;
    for (const p of prims) { this.acc.push(this.length); this.length += p.len; }
    path.forEach((p, i) => {
      const s = i === 0 ? 0 : i === path.length - 1 ? this.length : cornerS[i];
      if (i && s - this.ks[this.ks.length - 1] < 1e-3) return;
      this.ks.push(s); this.kz.push(p[2]);
    });
    // monotone cubic heights: smooth, and never overshooting the given points
    const n = this.ks.length, d: number[] = [];
    for (let i = 0; i < n - 1; i++) d.push((this.kz[i + 1] - this.kz[i]) / (this.ks[i + 1] - this.ks[i]));
    this.km = new Array(n).fill(0);
    if (n > 1) { this.km[0] = d[0]; this.km[n - 1] = d[n - 2]; }
    for (let i = 1; i < n - 1; i++) this.km[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { this.km[i] = this.km[i + 1] = 0; continue; }
      const a = this.km[i] / d[i], b = this.km[i + 1] / d[i], h = hypot(a, b);
      if (h > 3) { this.km[i] = (3 / h) * a * d[i]; this.km[i + 1] = (3 / h) * b * d[i]; }
    }
  }
  at(s: number, out: { x: number; y: number; z: number; tx: number; ty: number; k: number; dz: number }) {
    const { acc, prims, ks, kz, km } = this;
    const ss = s < 0 ? 0 : s > this.length ? this.length : s;
    let i = prims.length - 1;
    while (i > 0 && acc[i] > ss) i--;
    primPoint(prims[i], ss - acc[i], this.q);
    out.x = this.q.x; out.y = this.q.y; out.tx = this.q.tx; out.ty = this.q.ty; out.k = this.q.k;
    let j = ks.length - 2;
    while (j > 0 && ks[j] > ss) j--;
    if (j < 0) { out.z = kz[0] ?? 0; out.dz = 0; return out; }
    const h = ks[j + 1] - ks[j], t = (ss - ks[j]) / h, t2 = t * t, t3 = t2 * t;
    out.z = (2 * t3 - 3 * t2 + 1) * kz[j] + (t3 - 2 * t2 + t) * h * km[j] + (-2 * t3 + 3 * t2) * kz[j + 1] + (t3 - t2) * h * km[j + 1];
    out.dz = ((6 * t2 - 6 * t) * kz[j] + (3 * t2 - 4 * t + 1) * h * km[j] + (-6 * t2 + 6 * t) * kz[j + 1] + (3 * t2 - 2 * t) * h * km[j + 1]) / h;
    return out;
  }
}
