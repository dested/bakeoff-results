// Helpers on top of the clay library for the props. A Kit is a toy made of several
// separate pieces ("layers"): every colour is its own lump of clay with its own cell
// size, so colour breaks stay crisp, yet all pieces shade each other.
import { MeshoptSimplifier } from 'meshoptimizer';
import { Sculpt, limb, clamp, mix, hex, mixc, smooth } from './sdf.mjs';
const { min, max, abs, sqrt, sin, cos, PI, hypot, atan2 } = Math;
await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;

// Spend the triangle budget where it shows: every piece is thinned on its own, with the same
// visible error for all (small pieces may err a little more relative to their size), and
// the error is searched until the sum fits.
function thin(M, budget) {
  const J = M.map((m) => {
    const n = m.P.length / 3, map = new Int32Array(n).fill(-1), ids = []; for (const i of m.I) if (map[i] < 0) { map[i] = ids.length; ids.push(i); }
    const P = new Float32Array(ids.length * 3), N = new Float32Array(ids.length * 3), C = new Float32Array(ids.length * 4), A = new Float32Array(ids.length * 7); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    ids.forEach((i, j) => { for (let k = 0; k < 3; k++) { P[j * 3 + k] = m.P[i * 3 + k]; lo[k] = min(lo[k], m.P[i * 3 + k]); hi[k] = max(hi[k], m.P[i * 3 + k]); A[j * 7 + k] = N[j * 3 + k] = m.N[i * 3 + k]; } for (let k = 0; k < 4; k++) A[j * 7 + 3 + k] = C[j * 4 + k] = m.C[i * 4 + k]; });
    return { P, N, C, A, I: new Uint32Array(m.I.map((i) => map[i])), size: max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) };
  }).filter((j) => j.I.length);
  const big = max(...J.map((j) => j.size)), run = (e) => J.map((j) => MeshoptSimplifier.simplifyWithAttributes(j.I, j.P, 3, j.A, 7, [0.35, 0.35, 0.35, 0.5, 0.5, 0.5, 0.2], null, 0, min(e * Math.pow(big / j.size, 0.4), 0.5))[0]);
  const count = (R) => R.reduce((a, r) => a + r.length / 3, 0);
  if (J.reduce((a, j) => a + j.I.length / 3, 0) > budget) {
    let a = Math.log(1e-4), b = Math.log(0.4), best = null; for (let i = 0; i < 9; i++) { const c = (a + b) / 2, R = run(Math.exp(c)); if (count(R) > budget) a = c; else { b = c; best = R; } }
    best ||= run(0.4); best.forEach((r, i) => { J[i].I = r; });
  }
  return J;
}

export const C = {
  coral: '#ff6f61', straw: '#ff3b55', tang: '#ff9f3f', butter: '#ffd95a', leaf: '#58c96b', mint: '#8fe3c0', turq: '#35c4c8', sky: '#6cc5f5',
  peri: '#7f8df0', grape: '#a66be0', pink: '#ff9ecb', cream: '#fff4e0', gold: '#ffc93c', gold2: '#f5a623', cocoa: '#8a5a44', ink: '#33264d', white: '#ffffff',
};
export const RAIN = [C.straw, C.tang, C.butter, C.leaf, C.sky, C.grape];
export const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const shape = (f, bb) => { f.bb = bb; return f; };
const grow = (bb, g) => bb.map((v, i) => v + (i < 3 ? -g : g));
export const rnd = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return (seed & 0xfffff) / 0xfffff; };

// push the surface outwards by fn(x,y,z)
export const bump = (f, fn, g = 0.03) => shape((x, y, z) => f(x, y, z) - fn(x, y, z), grow(f.bb, g));
export const fat = (f, r) => shape((x, y, z) => f(x, y, z) - r, grow(f.bb, r));
// keep only where g < 0 (g is any field, no box needed)
export const keep = (f, g, k = 0.012, bb = f.bb) => shape((x, y, z) => smax(f(x, y, z), g(x, y, z), k), bb);
export const band = (f, y0, y1, k = 0.012) => keep(f, (x, y) => max(y0 - y, y - y1), k, [f.bb[0], max(f.bb[1], y0), f.bb[2], f.bb[3], min(f.bb[4], y1), f.bb[5]]);
// wedge number i (of every m) when the turn round y is cut in n; twist(q, y) bends the cuts
export const gore = (f, n, i, m = 2, gap = 0, twist = null, k = 0.012) => {
  const a = (2 * PI) / n, per = a * m;
  return keep(f, (x, y, z) => {
    const q = hypot(x, z); let t = atan2(z, x) - i * a - (twist ? twist(q, y) : 0);
    t = t - per * Math.round(t / per); return q * sin(clamp(abs(t) - a / 2, -PI / 2, PI / 2)) + gap;
  }, k);
};
// squash or stretch along the axes (distance stays safe)
export const sq = (f, a, b, c) => { const m = min(a, b, c); const B = f.bb; return shape((x, y, z) => f(x / a, y / b, z / c) * m, [B[0] * a, B[1] * b, B[2] * c, B[3] * a, B[4] * b, B[5] * c]); };
export const uni = (k, ...fs) => shape((x, y, z) => { let d = 1e9; for (const f of fs) d = smin(d, f(x, y, z), d > 1e8 ? 0 : k); return d; },
  grow(fs.reduce((b, f) => !b ? f.bb.slice() : b.map((v, i) => i < 3 ? min(v, f.bb[i]) : max(v, f.bb[i])), null), k * 0.5));
export const puffHeart = (s, flat = 0.75, r = 0.36) => sq(uni(0.06 * s, limb([-0.3 * s, 0.22 * s, 0], [0, -0.42 * s, 0], r * s, 0.1 * s), limb([0.3 * s, 0.22 * s, 0], [0, -0.42 * s, 0], r * s, 0.1 * s)), 1, 1, flat);
export const puffStar = (r, r0 = 0.3, r1 = 0.13, flat = 0.7, n = 5) => sq(uni(0.22 * r, ...Array.from({ length: n }, (_, i) => limb([0, 0, 0], [sin(i * 2 * PI / n) * r * (1 - r1), cos(i * 2 * PI / n) * r * (1 - r1), 0], r0 * r, r1 * r))), 1, 1, flat);
export const spline = (pts, t, closed = false) => {
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], spans = closed ? n : n - 1;
  const u = clamp(t) * spans, k = min(Math.floor(u), spans - 1), s = u - k, a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2);
  return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s));
};
export const V = {
  add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const boxd2 = (b, x, y, z) => {
  const dx = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0, dy = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0, dz = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
  return dx * dx + dy * dy + dz * dz;
};
const skip = (b, x, y, z, lim) => { const q = boxd2(b, x, y, z); return q > 0 && (lim <= 0 || q > lim * lim); };

class Layer extends Sculpt {
  dist(x, y, z) {
    let d = 1e9;
    for (const p of this.parts) {
      if (p.op > 0) { if (d < 1e8 && skip(p.f.bb, x, y, z, d + p.k)) continue; d = smin(d, p.f(x, y, z), d > 1e8 ? 0 : p.k); }
      else { if (skip(p.f.bb, x, y, z, p.k - d)) continue; d = smax(d, -p.f(x, y, z), p.k); }
    }
    return d;
  }
  // soft joins swell past the boxes of their parts, so leave room
  bounds() { const b = super.bounds(), g = this.cell + 0.35 * max(...this.parts.map((p) => (p.op > 0 ? p.k : 0))); return grow(b, g); }
  finish(P, I) { return this.kit.finish(P, I, this); }
}

export class Kit { // size = final scale, applied last
  constructor({ cell = 0.03, tris = 2500, ao = 0.35, aoR = 0.22, ground = false, size = 1 } = {}) { Object.assign(this, { size, cell, tris, ao, aoR, ground, layers: [], raw: [], names: {}, painter: null, meta: {} }); this.on('main'); }
  mk(cell) { const L = new Layer({ cell }); L.kit = this; this.layers.push(L); return L; }
  // choose (or start) a named lump of clay
  on(name, cell = this.cell) { this.L = this.names[name] ||= this.mk(cell); return this; }
  add(f, color, k = 0.03) { this.L.add(f, color, k); this.box = null; return this; }
  carve(f, k = 0.02, color = null) { this.L.carve(f, k, color); return this; }
  // a piece on its own, with crisp edges against everything else
  solo(f, color, cell = this.cell) { this.mk(cell).add(f, color, 0); this.box = null; return this; }
  ghost(f) { const L = this.mk(1); L.add(f, '#ffffff', 0); L.ghost = true; this.box = null; return this; }
  paint(fn) { this.painter = fn; return this; }
  dist(x, y, z) {
    if (!this.box) this.box = this.layers.filter((l) => l.parts.length).map((l) => [l, l.parts.filter((p) => p.op > 0).reduce((b, p) => !b ? p.f.bb.slice() : b.map((v, i) => i < 3 ? min(v, p.f.bb[i]) : max(v, p.f.bb[i])), null)]);
    let d = 1e9; for (const [l, b] of this.box) { if (d < 1e8 && skip(b, x, y, z, d)) continue; const e = l.dist(x, y, z); if (e < d) d = e; } return d;
  }
  // walk from p along dir to the surface
  hit(p, dir, stop = 60) {
    dir = V.norm(dir); let t = 0; for (let i = 0; i < 300 && t < stop; i++) { const d = this.dist(p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t); if (d < 0.0008) break; t += d * 0.8; }
    const q = V.add(p, dir, t), e = 0.004, D = (x, y, z) => this.dist(q[0] + x, q[1] + y, q[2] + z);
    const n = V.norm([D(e, 0, 0) - D(-e, 0, 0), D(0, e, 0) - D(0, -e, 0), D(0, 0, e) - D(0, 0, -e)]);
    return { p: q, n, ok: t < stop };
  }
  // ---- pieces meshed directly: tiny, perfectly round, cheap
  bead(p, r, color, { n = [0, 0, 1], up = [0, 1, 0], seg = 10, rings = max(3, seg >> 1) } = {}) {
    const R = Array.isArray(r) ? r : [r, r, r]; n = V.norm(n); if (abs(V.dot(n, up)) > 0.98) up = [0, 0, 1];
    const a = V.norm(V.cross(up, n)), b = V.cross(n, a), P = [], N = [], I = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) {
      if ((j === 0 || j === rings) && i) continue;
      const th = (PI * j) / rings, ph = (2 * PI * i) / seg, l = [sin(th) * cos(ph), sin(th) * sin(ph), cos(th)];
      for (let k = 0; k < 3; k++) { P.push(p[k] + a[k] * l[0] * R[0] + b[k] * l[1] * R[1] + n[k] * l[2] * R[2]); }
      N.push(...V.norm([0, 1, 2].map((k) => (a[k] * l[0]) / R[0] + (b[k] * l[1]) / R[1] + (n[k] * l[2]) / R[2])));
    }
    const id = (j, i) => j === 0 ? 0 : j === rings ? 1 + (rings - 1) * seg : 1 + (j - 1) * seg + (i % seg);
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { if (j) I.push(id(j, i), id(j + 1, i), id(j, i + 1)); if (j < rings - 1) I.push(id(j, i + 1), id(j + 1, i), id(j + 1, i + 1)); }
    this.raw.push({ P, N, I, color }); return this;
  }
  // a smooth round wire through points; r number or t -> radius
  wire(pts, r, color, { seg = 12, sides = 7, closed = false, flat = 1 } = {}) {
    const R = typeof r === 'function' ? r : () => r, P = [], N = [], I = []; const c = []; for (let i = 0; i <= seg; i++) c.push(spline(pts, i / seg, closed));
    let nrm = null; const rings = [];
    for (let i = 0; i <= seg; i++) {
      const t = V.norm(V.add(c[min(i + 1, seg)], c[max(i - 1, 0)], -1));
      if (!nrm) nrm = V.norm(V.cross(t, abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])); nrm = V.norm(V.add(nrm, t, -V.dot(nrm, t)));
      const b = V.cross(t, nrm), rr = R(i / seg);
      if (!closed && i === 0) rings.push([V.add(c[0], t, -rr * 0.75), nrm, b, rr * 0.6, V.add([0, 0, 0], t, -1)]);
      rings.push([c[i], nrm, b, rr, null]);
      if (!closed && i === seg) rings.push([V.add(c[i], t, rr * 0.75), nrm, b, rr * 0.6, t]);
    }
    rings.forEach(([o, a, b, rr, cap]) => { for (let s = 0; s < sides; s++) { const h = (2 * PI * s) / sides, d = V.add(V.add([0, 0, 0], a, cos(h)), b, sin(h) * flat); P.push(...V.add(o, d, rr)); N.push(...V.norm(cap ? V.add(d, cap, 1.2) : V.add(V.add([0, 0, 0], a, cos(h)), b, sin(h) / flat))); } });
    for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < sides; s++) { const a = i * sides + s, b = i * sides + ((s + 1) % sides); I.push(a, b, a + sides, b, b + sides, a + sides); }
    if (!closed) for (const e of [0, rings.length - 1]) for (let s = 1; s < sides - 1; s++) I.push(e * sides, e * sides + s, e * sides + s + 1);
    this.raw.push({ P, N, I, color }); return this;
  }
  // a little raised tile: half width a, half height b, on the point p facing n
  brick(p, n, a, b, h, color, ins = h * 0.8, up = [0, 1, 0]) {
    n = V.norm(n); const r = V.norm(V.cross(up, n)), u = V.cross(n, r), P = [], N = [], I = [], at = (x, y, z) => V.add(V.add(V.add(p, r, x), u, y), n, z);
    for (const [k, z, t] of [[1, -h * 0.5, 0.9], [0.86, h, 0.15]]) for (const [x, y] of [[-1, -0.6], [-0.8, -1], [0.8, -1], [1, -0.6], [1, 0.6], [0.8, 1], [-0.8, 1], [-1, 0.6]]) { P.push(...at(x * (k < 1 ? a - ins : a), y * (k < 1 ? b - ins : b), z)); N.push(...V.norm(V.add(V.add(n, r, x * t), u, y * t))); }
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; I.push(i, j, i + 8, j, j + 8, i + 8); if (i > 0 && i < 7) I.push(8, 8 + i, 9 + i); } this.raw.push({ P, N, I, color, keepAll: true }); return this;
  }
  // a thin rounded petal: 2 x seg triangles, smooth outline. r = [half width, half length, half thickness]
  petal(p, r, color, { n = [0, 0, 1], up = [0, 1, 0], seg = 10, tip = 0 } = {}) {
    n = V.norm(n); const a = V.norm(V.cross(up, n)), b = V.cross(n, a), P = [], N = [], I = [];
    for (const s of [1, -1]) { const o = P.length / 3; P.push(...V.add(p, n, r[2] * s)); N.push(n[0] * s, n[1] * s, n[2] * s); for (let i = 0; i < seg; i++) { const h = i * 2 * PI / seg + PI / 2, x = cos(h), y = sin(h), w = 1 + tip * (y > 0.99 ? 1 : 0) - 0.22 * max(0, -y), d = V.add(V.add([0, 0, 0], a, x * r[0] * w), b, y * r[1] * (y > 0.99 ? 1 + tip : 1)); P.push(...V.add(p, d)); N.push(...V.norm(V.add(V.norm(d), n, 0.9 * s))); } for (let i = 0; i < seg; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % seg); }
    this.raw.push({ P, N, I, color, keepAll: true }); return this;
  }
  // a flat cut-out lying on the floor: outline [[x,z],...] (star-shaped about the origin), top at y1
  tile(pts, y0, y1, color, at = [0, 0, 0]) {
    const P = [], N = [], I = [], n = pts.length, put = (x, y, z, q) => { P.push(at[0] + x, at[1] + y, at[2] + z); N.push(...V.norm(q)); };
    put(0, y1, 0, [0, 1, 0]); for (const [x, z] of pts) put(x, y1, z, [0, 1, 0]); for (const [x, z] of pts) put(x * 1.02, y0, z * 1.02, [x, 2, z]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(0, 1 + i, 1 + j, 1 + i, 1 + j, 1 + n + i, 1 + j, 1 + n + j, 1 + n + i); } this.raw.push({ P, N, I, color, keepAll: true }); return this;
  }
  // any surface fn(u,v) -> [x,y,z], u,v in 0..1; color may be (u,v) -> colour
  surf(fn, nu, nv, color, { closedU = false, flip = false, up = 0, about = null, inside = false } = {}) {
    const P = [], N = [], I = [], K = [], e = 1e-3, w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = fn(u, v); P.push(...p);
      const du = V.add(fn(closedU ? u + e : min(u + e, 1), v), fn(closedU ? u - e : max(u - e, 0), v), -1), dv = V.add(fn(u, min(v + e, 1)), fn(u, max(v - e, 0)), -1);
      let n = V.norm(V.cross(du, dv)); if (about) { const r = V.norm(V.add(p, about, -1)); if (hypot(...V.cross(du, dv)) < 1e-12) n = r; } if (about ? (V.dot(n, V.add(p, about, -1)) < 0) !== inside : up ? n[1] * up < 0 : flip) n = [-n[0], -n[1], -n[2]]; N.push(...n); K.push(hex(typeof color === 'function' ? color(u, v) : color));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    this.raw.push({ P, N, I, K, keepAll: true }); return this;
  }
  // spin a profile [[r,y],...] round the y axis (points run from the bottom, outside, to the top)
  turn(prof, color, seg = 48, { at = [0, 0, 0], sub = 2 } = {}) {
    const n = prof.length - 1; const f = (u, v) => { const q = spline(prof.map((p) => [p[0], p[1], 0]), v), a = -u * 2 * PI; return [at[0] + cos(a) * q[0], at[1] + q[1], at[2] + sin(a) * q[0]]; };
    return this.surf(f, seg, n * sub, color, { closedU: true });
  }
  // two eyes, cheeks and a smile, pressed onto whatever is already there
  face({ o = [0, 0, 0], f = [0, 0, 1], u = [0, 1, 0], w = 0.2, y = 0, e = 0.06, tall = 1.2, smile = 0.08, smileY = -0.05, cheek = 0.05, cheekX = 0, cheekY = -0.07, sleepy = false, far = 3, ink = C.ink, blush = C.pink, wink = false, skew = 0, line = 0.13 } = {}) {
    f = V.norm(f); const r = V.norm(V.cross(u, f)); u = V.cross(f, r);
    const on = (a, b) => this.hit(V.add(V.add(V.add(o, r, a), u, b), f, far), [-f[0], -f[1], -f[2]]);
    const todo = [];
    for (const s of [-1, 1]) {
      if (sleepy || (wink && s > 0)) {
        const pts = []; for (let i = -3; i <= 3; i++) { const h = on(s * w + (i / 3) * e, y + (sleepy ? -1 : 1) * (1 - (i / 3) ** 2) * e * 0.6); pts.push(V.add(h.p, h.n, e * 0.06)); }
        todo.push(() => this.wire(pts, e * 0.2, ink, { seg: 9, sides: 6 }));
      } else {
        const h = on(s * w, y), n = V.norm(V.add(h.n, f, 0.6)), c = V.add(h.p, n, -e * 0.12);
        todo.push(() => {
          this.bead(c, [e * 0.86, e * tall, e * 0.55], ink, { n, up: u, seg: 14, rings: 8 });
          this.bead(V.add(V.add(V.add(c, r, -e * 0.27), u, e * 0.42 * tall), n, e * 0.42), [e * 0.29, e * 0.29, e * 0.16], '#ffffff', { n, up: u, seg: 9, rings: 4 });
          this.bead(V.add(V.add(V.add(c, r, e * 0.26), u, -e * 0.4 * tall), n, e * 0.43), [e * 0.14, e * 0.14, e * 0.08], '#ffffff', { n, up: u, seg: 7, rings: 3 });
        });
      }
      if (cheek) { const h = on(s * (cheekX || w + e * 1.3), y + cheekY); todo.push(() => this.bead(V.add(h.p, h.n, -cheek * 0.12), [cheek, cheek * 0.72, cheek * 0.3], blush, { n: h.n, up: u, seg: 12, rings: 6 })); }
    }
    if (smile) { const pts = []; for (let i = -4; i <= 4; i++) { const t = i / 4, h = on(t * smile, y + smileY - (1 - t * t) * smile * 0.62 + skew * t * smile); pts.push(V.add(h.p, h.n, smile * 0.02)); } todo.push(() => this.wire(pts, smile * line, ink, { seg: 12, sides: 6 })); }
    todo.forEach((g) => g()); return this;
  }
  // scatter: call fn(hit, i) for n points spread evenly round the sphere of directions about o
  scatter(n, fn, { o = [0, 0, 0], y0 = -1, y1 = 1, far = 3, seed = 0 } = {}) { for (let i = 0; i < n; i++) { const y = mix(y1, y0, (i + 0.5) / n), a = i * 2.39996 + seed, q = sqrt(max(0, 1 - y * y)), d = [cos(a) * q, y, sin(a) * q]; const h = this.hit(V.add(o, d, far), [-d[0], -d[1], -d[2]]); if (h.ok) fn(h, i); } return this; }

  shadeAt(p, q) {
    const own = max(0, -this.dist(p[0], p[1], p[2])); let o = 0, w = 1, W = 0;
    for (let s = 1; s <= 5; s++) { const r = (this.aoR * s) / 5, y = p[1] + q[1] * r; let d = this.dist(p[0] + q[0] * r, y, p[2] + q[2] * r) + own; if (this.ground) d = min(d, y); o += w * clamp((r - d) / r); W += w; w *= 0.8; }
    return clamp(1 - (o / W) * (this.ao / 0.35) * 0.9, 0.25, 1);
  }
  // drop triangles buried in other pieces
  bury(P, I, depth) {
    const n = P.length / 3, inn = new Uint8Array(n); for (let i = 0; i < n; i++) inn[i] = this.dist(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) < -depth ? 1 : 0;
    const J = []; for (let i = 0; i < I.length; i += 3) if (!(inn[I[i]] && inn[I[i + 1]] && inn[I[i + 2]] && this.dist(...[0, 1, 2].map((k) => (P[I[i] * 3 + k] + P[I[i + 1] * 3 + k] + P[I[i + 2] * 3 + k]) / 3)) < 0)) J.push(I[i], I[i + 1], I[i + 2]); return J;
  }
  finish(P, I, L) {
    const J = this.bury(P, I, L.cell * 0.4), n = P.length / 3, N = new Float32Array(n * 3), K = new Float32Array(n * 4), used = new Uint8Array(n); for (const i of J) used[i] = 1;
    for (let i = 0; i < n; i++) if (used[i]) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = L.normalAt(p[0], p[1], p[2], L.cell * 0.12); N.set(q, i * 3);
      let c = L.colorAt(p[0], p[1], p[2]); if (this.painter) c = hex(this.painter(p, q, c)); K.set([clamp(c[0]), clamp(c[1]), clamp(c[2]), this.shadeAt(p, q)], i * 4);
    }
    return { P, N, C: K, I: J };
  }
  mesh() {
    const R = [], raw = this.layers.filter((l) => !l.ghost && l.parts.length).map((l) => l.mesh());
    for (const r of this.raw) {
      const n = r.P.length / 3, K = new Float32Array(n * 4), I = r.keepAll ? r.I.slice() : this.bury(r.P, r.I, 0.004);
      for (let t = 0; t < I.length; t += 3) { // make every face look outwards
        const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((i) => [r.P[i * 3], r.P[i * 3 + 1], r.P[i * 3 + 2]]), g = V.cross(V.add(b, a, -1), V.add(c, a, -1)); let s = 0; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) s += g[j] * r.N[I[t + k] * 3 + j];
        if (s < 0) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
      }
      for (let i = 0; i < n; i++) { const p = r.P.slice(i * 3, i * 3 + 3), q = r.N.slice(i * 3, i * 3 + 3); let c = r.K ? r.K[i] : hex(typeof r.color === 'function' ? r.color(...p) : r.color); if (this.painter && !r.keepAll) c = hex(this.painter(p, q, c)); K.set([c[0], c[1], c[2], this.shadeAt(p, q)], i * 4); }
      R.push({ P: r.P, N: r.N, C: K, I });
    }
    const left = this.tris - R.reduce((a, m) => a + m.I.length / 3, 0), M = (raw.length ? thin(raw, max(left, this.tris * 0.2)) : []).concat(R); if (this.log) console.log('direct', this.tris - left, 'clay', left);
    const P = [], N = [], Ck = [], I = [];
    for (const m of M) { const o = P.length / 3, map = new Map(); for (const i of m.I) { let j = map.get(i); if (j === undefined) { j = P.length / 3; map.set(i, j); P.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); N.push(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]); Ck.push(m.C[i * 4], m.C[i * 4 + 1], m.C[i * 4 + 2], m.C[i * 4 + 3]); } I.push(j); } }
    return { P: new Float32Array(P).map((v) => v * this.size), N: new Float32Array(N), C: new Float32Array(Ck), I: new Uint32Array(I), bones: null, meta: this.meta };
  }
}
export const kit = (o) => new Kit(o);
// a fat path cut into n candy segments, each its own piece, colours in turn
export const candy = (K, pts, r, n, colors, { cell, sub = 4, bulge = 0, groove = 0.02, clip = () => -1 } = {}) => {
  const R = typeof r === 'function' ? r : () => r, e = 1e-3;
  const plane = (t, s) => { const o = spline(pts, t), d = V.norm(V.add(spline(pts, min(t + e, 1)), spline(pts, max(t - e, 0)), -1)); return (x, y, z) => s * ((x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2]); };
  for (let i = 0; i < n; i++) {
    const L = []; for (let s = -2; s < sub + 2; s++) { const t = (i + s / sub) / n, u = (i + (s + 1) / sub) / n; if (t < -1e-6 || u > 1 + 1e-6) continue; const b = (x) => 1 + bulge * sin(PI * clamp(x * n - i)); L.push(limb(spline(pts, t), spline(pts, u), max(R(t) * b(t), 1e-3), max(R(u) * b(u), 1e-3))); }
    const f = uni(0, ...L), A = i ? plane(i / n, -1) : () => -1, B = i < n - 1 ? plane((i + 1) / n, 1) : () => -1;
    K.solo(keep(f, (x, y, z) => max(A(x, y, z), B(x, y, z), clip(x, y, z)), groove), colors[i % colors.length], cell);
  }
  return K;
};
export { mixc, smooth, mix, clamp, hex };
// a raised, perfectly fitting sticker: outline f2 pressed along the surface normal at hit h onto the form `base`
export const decal = (K, base, h, f2, size, color, { g = 0.01, cell = 0.015, up = [0, 1, 0], spin = 0, k = 0.012 } = {}) => {
  const n = h.n; if (abs(V.dot(n, up)) > 0.97) up = [0, 0, -1]; let a = V.norm(V.cross(up, n)), b = V.cross(n, a);
  if (spin) { const A = a, B = b; a = V.add(V.add([0, 0, 0], A, cos(spin)), B, sin(spin)); b = V.add(V.add([0, 0, 0], A, -sin(spin)), B, cos(spin)); }
  const bb = [0, 1, 2].map((i) => h.p[i] - size * 1.25).concat([0, 1, 2].map((i) => h.p[i] + size * 1.25));
  return K.solo(keep(fat(base, g), (x, y, z) => { const p = [x - h.p[0], y - h.p[1], z - h.p[2]]; return max(f2(V.dot(p, a), V.dot(p, b)), abs(V.dot(p, n)) - size * 0.9); }, k, bb), color, cell);
};
