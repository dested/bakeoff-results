// Tiny procedural geometry kit used by the player model.
// Every shape is a "ring stack": a list of cross-section rings (superellipses) swept
// along a path. Everything ends up in ONE merged, skinned BufferGeometry per player
// (one draw call), with vertex colours, atlas UVs, rigid/blended skin weights and an
// `aux` attribute (x = fire glow mask, y = roughness offset).
import * as THREE from 'three';

export type V3 = [number, number, number];

export interface Ring {
  c: V3;       // centre
  a1: V3;      // first cross-section axis (unit)
  a2: V3;      // second cross-section axis (unit)
  r1: number;  // half extent along a1
  r2: number;  // half extent along a2
  n?: number;  // superellipse exponent (2 = ellipse)
}

export interface PartOpts {
  color: THREE.Color | ((p: V3, u: number, v: number) => THREE.Color);
  bone: number | ((p: V3, u: number, v: number) => [number, number, number]); // [b0, b1, w1]
  uv?: (u: number, v: number) => [number, number];
  glow?: number;
  rough?: number;
  theta0?: number;   // start angle of the ring parameter (default -PI => front (a2) at u = .5)
}

const WHITE_UV: [number, number] = [0.75, 1 - 480 / 512];
const _pv: V3 = [0, 0, 0]; // shared per-vertex position passed to callbacks (do not retain)

export class GeoBuilder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  si: number[] = [];
  sw: number[] = [];
  aux: number[] = [];
  idx: number[] = [];

  get vcount() { return this.pos.length / 3; }

  /** Sweep a closed cross-section through `rings`, `cols` segments around. */
  rings(rings: Ring[], cols: number, o: PartOpts) {
    const rows = rings.length;
    const base = this.vcount;
    const th0 = o.theta0 ?? -Math.PI;
    const P = new Float64Array(rows * (cols + 1) * 3);
    for (let i = 0; i < rows; i++) {
      const R = rings[i];
      const e = 2 / (R.n ?? 2);
      for (let j = 0; j <= cols; j++) {
        const th = th0 + (j / cols) * Math.PI * 2;
        const s = Math.sin(th), c = Math.cos(th);
        const sx = Math.sign(s) * Math.pow(Math.abs(s), e) * R.r1;
        const cz = Math.sign(c) * Math.pow(Math.abs(c), e) * R.r2;
        const k = (i * (cols + 1) + j) * 3;
        P[k] = R.c[0] + R.a1[0] * sx + R.a2[0] * cz;
        P[k + 1] = R.c[1] + R.a1[1] * sx + R.a2[1] * cz;
        P[k + 2] = R.c[2] + R.a1[2] * sx + R.a2[2] * cz;
      }
    }
    const g = (i: number, j: number, o2: number) => P[(i * (cols + 1) + j) * 3 + o2];
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), n = new THREE.Vector3();
    const raw = new Float64Array(rows * (cols + 1) * 3);
    const degen: boolean[] = rings.map(R => Math.max(R.r1, R.r2) < 1e-5);
    let orient = 0;
    for (let i = 0; i < rows; i++) {
      if (degen[i]) continue;
      const R = rings[i];
      const ip = Math.min(rows - 1, i + 1), im = Math.max(0, i - 1);
      for (let j = 0; j <= cols; j++) {
        const jp = j === cols ? 1 : j + 1;
        const jm = j === 0 ? cols - 1 : j - 1;
        tmpA.set(g(i, jp, 0) - g(i, jm, 0), g(i, jp, 1) - g(i, jm, 1), g(i, jp, 2) - g(i, jm, 2));
        tmpB.set(g(ip, j, 0) - g(im, j, 0), g(ip, j, 1) - g(im, j, 1), g(ip, j, 2) - g(im, j, 2));
        n.crossVectors(tmpA, tmpB);
        const k = (i * (cols + 1) + j) * 3;
        raw[k] = n.x; raw[k + 1] = n.y; raw[k + 2] = n.z;
        orient += n.x * (g(i, j, 0) - R.c[0]) + n.y * (g(i, j, 1) - R.c[1]) + n.z * (g(i, j, 2) - R.c[2]);
      }
    }
    const sgn = orient < 0 ? -1 : 1;
    for (let i = 0; i < rows; i++) {
      const R = rings[i];
      for (let j = 0; j <= cols; j++) {
        const k = (i * (cols + 1) + j) * 3;
        const px = P[k], py = P[k + 1], pz = P[k + 2];
        if (degen[i]) {
          const ni = i === 0 ? 1 : i === rows - 1 ? rows - 2 : (degen[i - 1] ? i + 1 : i - 1);
          const C = rings[ni].c;
          n.set(R.c[0] - C[0], R.c[1] - C[1], R.c[2] - C[2]);
          if (n.lengthSq() < 1e-12) n.set(0, 1, 0);
        } else {
          n.set(raw[k] * sgn, raw[k + 1] * sgn, raw[k + 2] * sgn);
          if (n.lengthSq() < 1e-16) n.set(px - R.c[0], py - R.c[1], pz - R.c[2]);
        }
        n.normalize();
        const u = j / cols, v = rows > 1 ? i / (rows - 1) : 0;
        const p = _pv; p[0] = px; p[1] = py; p[2] = pz;
        this.pos.push(px, py, pz);
        this.nrm.push(n.x, n.y, n.z);
        const uv = o.uv ? o.uv(u, v) : WHITE_UV;
        this.uv.push(uv[0], uv[1]);
        const cc = typeof o.color === 'function' ? o.color(p, u, v) : o.color;
        this.col.push(cc.r, cc.g, cc.b);
        if (typeof o.bone === 'number') {
          this.si.push(o.bone, 0, 0, 0); this.sw.push(1, 0, 0, 0);
        } else {
          const [b0, b1, w1] = o.bone(p, u, v);
          this.si.push(b0, b1, 0, 0); this.sw.push(1 - w1, w1, 0, 0);
        }
        this.aux.push(o.glow ?? 0, o.rough ?? 0);
      }
    }
    // face normal of (a, a+1, a+cols+2) ~ cross(dP/dj, dP/di): matches raw normals when sgn > 0
    const flip = sgn < 0;
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < cols; j++) {
        const a = base + i * (cols + 1) + j, b = a + 1, c = a + cols + 2, d = a + cols + 1;
        if (flip) this.idx.push(a, c, b, a, d, c);
        else this.idx.push(a, b, c, a, c, d);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    geo.setAttribute('aux', new THREE.Float32BufferAttribute(this.aux, 2));
    geo.setIndex(this.vcount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return geo;
  }
}

// ---------- shape helpers ----------

const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1];
export const AX = { X, Y, Z };

export function sub(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function add(a: V3, b: V3): V3 { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
export function scl(a: V3, s: number): V3 { return [a[0] * s, a[1] * s, a[2] * s]; }
export function len(a: V3) { return Math.hypot(a[0], a[1], a[2]); }
export function nrm(a: V3): V3 { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
export function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
export function lerp3(a: V3, b: V3, t: number): V3 { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

/** Two unit vectors perpendicular to `d` (d need not be unit). `hint` picks a1's direction. */
export function perp(d: V3, hint: V3 = X): [V3, V3] {
  const dn = nrm(d);
  let h = hint;
  if (Math.abs(h[0] * dn[0] + h[1] * dn[1] + h[2] * dn[2]) > 0.95) h = Math.abs(dn[1]) < 0.9 ? Y : Z;
  const a2 = nrm(cross(dn, h));   // a2 ⟂ d
  const a1 = nrm(cross(a2, dn));
  return [a1, a2];
}

/**
 * Capsule-ish limb from p0 to p1. `prof` = [[t, r, (bulgeA2)], ...] radius profile along 0..1.
 * Ends are closed with hemispherical caps of the end radii (extending beyond p0/p1).
 * `flat` scales the a1 extent (cross-section aspect), `hint` orients a1.
 */
export function limbRings(p0: V3, p1: V3, prof: number[][], opts: { flat?: number; hint?: V3; capSegs?: number; n?: number; cap0?: boolean; cap1?: boolean } = {}): Ring[] {
  const d = sub(p1, p0);
  const L = len(d);
  const dn = nrm(d);
  const [a1, a2] = perp(dn, opts.hint ?? X);
  const flat = opts.flat ?? 1;
  const cs = opts.capSegs ?? 4;
  const out: Ring[] = [];
  const at = (t: number) => {
    // piecewise smooth interpolation of the profile
    if (t <= prof[0][0]) return prof[0];
    for (let i = 0; i < prof.length - 1; i++) {
      const A = prof[i], B = prof[i + 1];
      if (t <= B[0]) {
        const k = (t - A[0]) / (B[0] - A[0]);
        const s = k * k * (3 - 2 * k);
        return [t, A[1] + (B[1] - A[1]) * s, (A[2] ?? 0) + ((B[2] ?? 0) - (A[2] ?? 0)) * s];
      }
    }
    return prof[prof.length - 1];
  };
  const r0 = prof[0][1], r1 = prof[prof.length - 1][1];
  const n = opts.n ?? 2;
  if (opts.cap0 !== false) {
    for (let k = cs; k >= 1; k--) {
      const ang = (k / cs) * Math.PI / 2;
      const off = -Math.sin(ang) * r0 * 0.9;
      const rr = Math.cos(ang) * r0;
      const b = prof[0][2] ?? 0;
      out.push({ c: add(add(p0, scl(dn, off)), scl(a2, b)), a1, a2, r1: rr * flat, r2: rr, n });
    }
  }
  const steps = Math.max(2, prof.length * 2 + 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [, r, b] = at(t);
    out.push({ c: add(add(p0, scl(dn, t * L)), scl(a2, b ?? 0)), a1, a2, r1: r * flat, r2: r, n });
  }
  if (opts.cap1 !== false) {
    for (let k = 1; k <= cs; k++) {
      const ang = (k / cs) * Math.PI / 2;
      const off = Math.sin(ang) * r1 * 0.9;
      const rr = Math.cos(ang) * r1;
      const b = prof[prof.length - 1][2] ?? 0;
      out.push({ c: add(add(p1, scl(dn, off)), scl(a2, b)), a1, a2, r1: rr * flat, r2: rr, n });
    }
  }
  return out;
}

/** Ellipsoid as rings along `axis` (default y). */
export function ellipsoidRings(c: V3, rx: number, ry: number, rz: number, rows = 10, noise?: (u: number, v: number) => number): Ring[] {
  const out: Ring[] = [];
  for (let i = 0; i <= rows; i++) {
    const a = -Math.PI / 2 + (i / rows) * Math.PI;
    const s = Math.cos(a);
    out.push({ c: [c[0], c[1] + Math.sin(a) * ry, c[2]], a1: X, a2: Z, r1: rx * s, r2: rz * s });
  }
  void noise;
  return out;
}

/** Path-swept tube through points with radii, with end caps. */
export function tubeRings(pts: V3[], radii: number[], hint: V3 = X, flat = 1): Ring[] {
  const out: Ring[] = [];
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const t = i === 0 ? sub(pts[1], pts[0]) : i === N - 1 ? sub(pts[N - 1], pts[N - 2]) : sub(pts[i + 1], pts[i - 1]);
    const [a1, a2] = perp(t, hint);
    if (i === 0) {
      const dn = nrm(t);
      out.push({ c: add(pts[0], scl(dn, -radii[0] * 0.6)), a1, a2, r1: 0, r2: 0 });
      out.push({ c: add(pts[0], scl(dn, -radii[0] * 0.35)), a1, a2, r1: radii[0] * 0.75 * flat, r2: radii[0] * 0.75 });
    }
    out.push({ c: pts[i], a1, a2, r1: radii[i] * flat, r2: radii[i] });
    if (i === N - 1) {
      const dn = nrm(t);
      out.push({ c: add(pts[i], scl(dn, radii[i] * 0.35)), a1, a2, r1: radii[i] * 0.7 * flat, r2: radii[i] * 0.7 });
      out.push({ c: add(pts[i], scl(dn, radii[i] * 0.6)), a1, a2, r1: 0, r2: 0 });
    }
  }
  return out;
}

/** Catmull-Rom-ish smooth sampling of keyed rows [y, ...values]. */
export function sampleKeys(keys: number[][], y: number): number[] {
  if (y <= keys[0][0]) return keys[0].slice(1);
  const last = keys[keys.length - 1];
  if (y >= last[0]) return last.slice(1);
  let i = 0;
  while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const t = (y - k1[0]) / (k2[0] - k1[0]);
  const t2 = t * t, t3 = t2 * t;
  const res: number[] = [];
  for (let c = 1; c < k1.length; c++) {
    const p0 = k0[c], p1 = k1[c], p2 = k2[c], p3 = k3[c];
    // centripetal-free uniform Catmull-Rom, clamped tangents at the ends
    const m1 = (i === 0 ? (p2 - p1) : (p2 - p0) / 2);
    const m2 = (i + 2 >= keys.length ? (p2 - p1) : (p3 - p1) / 2);
    res.push((2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2);
  }
  return res;
}
