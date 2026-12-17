// Procedural mesh builder for the bugs: lofted bodies, rigid leg segments, wing fans, shell-fur copies.
// Every vertex carries its rest-pose position plus rig/material channels that the shared shader reads.
import * as THREE from 'three';

export type V3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];

const tmpC = new THREE.Color();
/** sRGB hex string -> linear rgb. */
export const hx = (s: string): RGB => { tmpC.set(s); return [tmpC.r, tmpC.g, tmpC.b]; };
export const mixc = (a: RGB, b: RGB, t: number): RGB => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
export const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** small deterministic rng */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Rig types understood by the vertex shader. */
export const RIG = { body: 0, leg: 1, feeler: 2, wing: 3, tail: 4, leg1: 5, ghost: 6 } as const;
/** Fragment surface patterns. */
export const PAT = {
  none: 0, elytra: 1, fur: 2, slug: 3, bands: 4, slate: 5, mothFore: 6, mothHind: 7, clear: 8, ringtail: 9,
  spider: 10, roach: 11, mantle: 12, mould: 13, facets: 14, cap: 15, queen: 16, skin: 17, pronotum: 18, legband: 19,
} as const;

type Fn<T> = (u: number, a: number, p: V3) => T;
export interface Skin {
  col: RGB | Fn<RGB>;
  rough?: number; metal?: number; coat?: number;
  /** >0 velvet/fuzz amount, <0 glow (emissive) amount */
  fuzz?: number;
  pat?: number;
  /** goes to aPiv.xyz: pattern uv, or the pivot for feelers, or curl targets for the pillbug */
  uv?: V3 | Fn<V3>;
  /** [rig type, index, t] */
  rig?: V3 | Fn<V3>;
}

const val = <T,>(v: T | Fn<T>, u: number, a: number, p: V3): T => (typeof v === 'function' ? (v as Fn<T>)(u, a, p) : v);

/** Monotone cubic interpolation, so radii never overshoot. */
function pchip(xs: number[], ys: number[]) {
  const n = xs.length, d: number[] = [], m: number[] = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i]; const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return (x: number) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = Math.max(1e-9, xs[i + 1] - xs[i]), t = Math.min(1, Math.max(0, (x - xs[i]) / h)), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export interface LoftOpts {
  /** cross-section exponent: <1 boxy, >1 pinched */
  e?: number;
  /** sections perpendicular to the path rather than to x */
  framed?: boolean;
  /** cosine-spaced rings (round caps) */
  cos?: boolean;
  /** post-displacement in rest space */
  mod?: (p: [number, number, number], u: number, a: number) => void;
  /** rest space transform */
  m?: THREE.Matrix4;
}

export class Geo {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; rig: number[] = []; piv: number[] = []; mat: number[] = []; idx: number[] = [];

  get verts() { return this.pos.length / 3; }
  get tris() { return this.idx.length / 3; }

  /** Parametric grid. u in 0..1 (rows), a in -1..1 (columns). f writes position. Seams/poles weld for normals. */
  surf(nu: number, nv: number, f: (u: number, a: number) => V3, s: Skin, o: { up?: boolean; noWeld?: boolean; flip?: boolean } = {}) {
    const base = this.verts, n = (nu + 1) * (nv + 1);
    const P: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, (j / nv) * 2 - 1); P.push(p[0], p[1], p[2]); }
    const T: number[] = [];
    const eq = (a: number, b: number) => Math.abs(P[a * 3] - P[b * 3]) + Math.abs(P[a * 3 + 1] - P[b * 3 + 1]) + Math.abs(P[a * 3 + 2] - P[b * 3 + 2]) < 1e-6;
    const w = nv + 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      if (!eq(a, b) && !eq(b, c) && !eq(a, c)) T.push(a, c, b);
      if (!eq(b, d) && !eq(c, d) && !eq(b, c)) T.push(b, c, d);
    }
    // orientation: closed shapes -> positive volume; sheets -> +y
    let vol = 0, ny = 0;
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
    const fn: number[] = [];
    for (let t = 0; t < T.length; t += 3) {
      const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, nyy = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      fn.push(nx, nyy, nz); ny += nyy;
      vol += nx * (P[a] - cx) + nyy * (P[a + 1] - cy) + nz * (P[a + 2] - cz);
    }
    let sg = (o.up ? ny : vol) < 0 ? -1 : 1; if (o.flip) sg = -sg;
    const key = (i: number) => `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
    const acc = new Map<string | number, [number, number, number]>();
    const keys: (string | number)[] = [];
    for (let i = 0; i < n; i++) keys.push(o.noWeld ? i : key(i));
    for (let t = 0; t < T.length; t++) {
      const k = keys[T[t]], q = (t / 3 | 0) * 3; let v = acc.get(k); if (!v) acc.set(k, (v = [0, 0, 0]));
      v[0] += fn[q] * sg; v[1] += fn[q + 1] * sg; v[2] += fn[q + 2] * sg;
    }
    for (let i = 0; i < n; i++) {
      const u = Math.floor(i / w) / nu, a = ((i % w) / nv) * 2 - 1, p: V3 = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      const v = acc.get(keys[i]) ?? [0, 1, 0], l = Math.hypot(v[0], v[1], v[2]) || 1;
      this.vert(p, [v[0] / l, v[1] / l, v[2] / l], u, a, s);
    }
    for (let t = 0; t < T.length; t += 3) sg > 0 ? this.idx.push(base + T[t], base + T[t + 1], base + T[t + 2]) : this.idx.push(base + T[t], base + T[t + 2], base + T[t + 1]);
    return this;
  }

  vert(p: V3, n: V3, u: number, a: number, s: Skin) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]);
    const c = val(s.col, u, a, p); this.col.push(c[0], c[1], c[2]);
    const r = s.rig ? val(s.rig, u, a, p) : [0, 0, 0]; this.rig.push(r[0], r[1], r[2], s.pat ?? 0);
    const q = s.uv ? val(s.uv, u, a, p) : [u, a, 0]; this.piv.push(q[0], q[1], q[2], 0);
    this.mat.push(s.rough ?? 0.5, s.metal ?? 0, s.coat ?? 0, s.fuzz ?? 0);
  }

  /** keys: [x, y, z, halfWidth, top, bottom?]. nu = 0 puts rings exactly on the keys. */
  loft(keys: number[][], nu: number, nv: number, s: Skin, o: LoftOpts = {}) {
    const S = [0]; for (let i = 1; i < keys.length; i++) S.push(S[i - 1] + Math.max(1e-4, Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][1] - keys[i - 1][1], keys[i][2] - keys[i - 1][2])));
    const L = S[S.length - 1]; for (let i = 0; i < S.length; i++) S[i] /= L;
    const ch = (f: (k: number[]) => number) => pchip(S, keys.map(f));
    const X = ch(k => k[0]), Y = ch(k => k[1]), Z = ch(k => k[2]), W = ch(k => k[3] * k[3]), T = ch(k => k[4] * k[4]), B = ch(k => (k[5] ?? k[4]) ** 2);
    const N = nu || keys.length - 1, e = o.e ?? 1;
    const us: number[] = [];
    for (let i = 0; i <= N; i++) us.push(nu ? (o.cos === false ? i / N : lerp(i / N, 0.5 - 0.5 * Math.cos(Math.PI * i / N), 0.75)) : S[i]);
    type Ring = { c: V3; s: V3; n: V3; w: number; t: number; b: number };
    const rings: Ring[] = [];
    let side: [number, number, number] = [0, 0, 1];
    for (let i = 0; i <= N; i++) {
      const u = us[i], h = 2e-3;
      const c: V3 = [X(u), Y(u), Z(u)];
      let up: V3 = [0, 1, 0];
      if (o.framed) {
        const a = Math.max(0, u - h), b = Math.min(1, u + h);
        let tx = X(b) - X(a), ty = Y(b) - Y(a), tz = Z(b) - Z(a); const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        if (i === 0 && Math.abs(tz) > 0.9) side = [1, 0, 0];
        const d = side[0] * tx + side[1] * ty + side[2] * tz; side = [side[0] - d * tx, side[1] - d * ty, side[2] - d * tz];
        const m = Math.hypot(...side) || 1; side = [side[0] / m, side[1] / m, side[2] / m];
        up = [side[1] * tz - side[2] * ty, side[2] * tx - side[0] * tz, side[0] * ty - side[1] * tx];
      }
      rings.push({ c, s: [side[0], side[1], side[2]], n: up, w: Math.sqrt(Math.max(0, W(u))), t: Math.sqrt(Math.max(0, T(u))), b: Math.sqrt(Math.max(0, B(u))) });
    }
    const v = new THREE.Vector3();
    return this.surf(N, nv, (uu, a) => {
      const i = Math.round(uu * N), r = rings[i], th = a * Math.PI; // a=0 top, +-1 bottom
      const c = Math.cos(th), q = Math.sin(th);
      const yy = (c > 0 ? r.t : r.b) * Math.sign(c) * Math.abs(c) ** e, zz = r.w * Math.sign(q) * Math.abs(q) ** e;
      const p: [number, number, number] = [r.c[0] + r.n[0] * yy + r.s[0] * zz, r.c[1] + r.n[1] * yy + r.s[1] * zz, r.c[2] + r.n[2] * yy + r.s[2] * zz];
      o.mod?.(p, us[i], a);
      if (o.m) { v.set(p[0], p[1], p[2]).applyMatrix4(o.m); return [v.x, v.y, v.z]; }
      return p;
    }, nu ? { ...s, ...wrapU(s, us, N) } : { ...s, ...wrapU(s, us, N) });
  }

  /** Round tube along points with radii; pts: [x,y,z,r] */
  tube(pts: number[][], nv: number, s: Skin, nu = 0) {
    const a = pts[0], z = pts[pts.length - 1];
    const keys = pts.map(p => [p[0], p[1], p[2], p[3], p[3]]);
    if (!nu) { // close both ends with poles
      // poles sit a little proud of the end rings so joints read as rounded
      const cap = (e: number[], i: number[]) => { const l = Math.hypot(e[0] - i[0], e[1] - i[1], e[2] - i[2]) || 1, k = 0.55 * e[3] / l; return [e[0] + (e[0] - i[0]) * k, e[1] + (e[1] - i[1]) * k, e[2] + (e[2] - i[2]) * k, 0, 0]; };
      if (a[3] > 0) keys.unshift(cap(a, pts[1]));
      if (z[3] > 0) keys.push(cap(z, pts[pts.length - 2]));
    }
    return this.loft(keys, nu, nv, s, { framed: true });
  }

  ell(c: V3, r: V3, nu: number, nv: number, s: Skin, m?: THREE.Matrix4, mod?: LoftOpts['mod']) {
    const v = new THREE.Vector3();
    return this.surf(nu, nv, (u, a) => {
      const th = u * Math.PI, ph = a * Math.PI;
      const p: [number, number, number] = [-Math.cos(th) * r[0], Math.sin(th) * Math.cos(ph) * r[1], Math.sin(th) * Math.sin(ph) * r[2]];
      mod?.(p, u, a);
      if (m) { v.set(...p).applyMatrix4(m); return [c[0] + v.x, c[1] + v.y, c[2] + v.z]; }
      return [c[0] + p[0], c[1] + p[1], c[2] + p[2]];
    }, s);
  }

  /** Thin wing: a fan from hinge to a closed outline. uv = (radius 0..1, outline 0..1, side). Emits top and bottom. */
  fan(hinge: V3, outline: V3[], nr: number, nv: number, s: Skin, y: (r: number, v: number) => number, thick = 0.003, sides: 1 | 2 = 2) {
    const pts = outline.map(p => new THREE.Vector3(p[0], p[1], p[2]));
    const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const P = cv.getSpacedPoints(nv);
    for (let k = 0; k < sides; k++) {
      const off = k === 0 ? thick : -thick;
      this.surf(nr, nv, (r, a) => { const v = (a + 1) / 2, q = P[Math.round(v * nv)]; return [lerp(hinge[0], q.x, r), lerp(hinge[1], q.y, r) + y(r, v) + off * (1 - r * 0.8), lerp(hinge[2], q.z, r)]; },
        { ...s, uv: (r, a) => [r, (a + 1) / 2, k] }, { up: true, flip: k === 1 });
    }
    return this;
  }

  /** Copy triangles added since `from` (vertex) n times as fur shells. aPiv.w = shell height, aPiv.x = length multiplier from the skin's uv.x. */
  shells(v0: number, i0: number, n: number) {
    const v1 = this.verts, i1 = this.idx.length;
    for (let k = 1; k <= n; k++) {
      const base = this.verts, h = k / n;
      for (let v = v0; v < v1; v++) {
        for (const [arr, m] of [[this.pos, 3], [this.nrm, 3], [this.col, 3], [this.rig, 4], [this.piv, 4], [this.mat, 4]] as [number[], number][]) for (let c = 0; c < m; c++) arr.push(arr[v * m + c]);
        this.piv[this.piv.length - 1] = h;
      }
      for (let i = i0; i < i1; i += 3) {
        const a = this.idx[i], b = this.idx[i + 1], c = this.idx[i + 2];
        if (this.piv[a * 4] + this.piv[b * 4] + this.piv[c * 4] < 0.05) continue;
        this.idx.push(a - v0 + base, b - v0 + base, c - v0 + base);
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const f = (n: string, a: number[], s: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    f('position', this.pos, 3); f('normal', this.nrm, 3); f('color', this.col, 3); f('aRig', this.rig, 4); f('aPiv', this.piv, 4); f('aMat', this.mat, 4);
    g.setIndex(new THREE.BufferAttribute(this.verts > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return g;
  }
}

function wrapU(s: Skin, us: number[], N: number): Partial<Skin> {
  const fix = <T,>(v: T | Fn<T> | undefined): any => (typeof v === 'function' ? (u: number, a: number, p: V3) => (v as Fn<T>)(us[Math.round(u * N)], a, p) : v);
  return { col: fix(s.col), rig: fix(s.rig), uv: s.uv ? fix(s.uv) : (u: number, a: number) => [us[Math.round(u * N)], a, 0] as V3 };
}
