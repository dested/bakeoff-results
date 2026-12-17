// Everything that isn't a unicorn. name -> function returning a Sculpt (or {sculpt, extra}).
import { Sculpt, hex } from './sdf.js';

// ---------------------------------------------------------------- toolkit --
const { sin, cos, abs, min, max, sqrt, hypot, PI, atan2, pow, floor, round } = Math;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);
const norm = (v) => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
const rnd = (i) => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
const ell = (x, y, z, a, b, c) => { const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2); return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
// colour by height
const rise = (y0, c0, y1, c1) => { const a = hex(c0), b = hex(c1); return (x, y) => mix3(a, b, sst(y0, y1, y)); };
// colour bands along a running value u; soft is in units of u
const bands = (cols, soft) => { const c = cols.map(hex), n = c.length; return (u) => { const i = floor(u), f = u - i, a = c[((i % n) + n) % n], b = c[(((i + 1) % n) + n) % n]; return mix3(a, b, sst(1 - soft, 1, f)); }; };
// axes of a little frame lying on a surface: X sideways, Y out, Z "up" along the surface
const frame = (n, upv = [0, 1, 0]) => { const Y = norm(n); let d = Y[0] * upv[0] + Y[1] * upv[1] + Y[2] * upv[2]; if (abs(d) > 0.98) { upv = [0, 0, 1]; d = Y[2]; } const Z = norm(add(upv, Y, -d)); return [cross(Y, Z), Y, Z]; };
const spin = (F, a) => { const c = cos(a), s = sin(a); return [add([F[0][0] * c, F[0][1] * c, F[0][2] * c], F[2], s), F[1], add([F[2][0] * c, F[2][1] * c, F[2][2] * c], F[0], -s)]; };
const around = (n, i, off = 0) => (i + off) / n * PI * 2;
const fib = (i, n) => { const y = 1 - (i + 0.5) / n * 2, r = sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r]; };

// A Sculpt that meshes fine and then melts triangles away where nobody will miss
// them, keeping colour seams. Colours may be functions of position.
class Toy extends Sculpt {
  constructor({ cell, tris, ao = 0.3, k, aoStrength = 0.9, crease = 1.7 }) { super({ cell, k: k ?? cell * 1.5, aoScale: ao, aoStrength }); this.tris = tris; this.crease = crease; }
  _add(p, o = {}) {
    const n0 = this.prims.length, cf = typeof o.color === 'function' ? o.color : null;
    super._add(p, { kc: this.cell * 1.15, ...o, k: max(o.k ?? this.k, this.cell * this.crease), color: cf ? '#ffffff' : o.color });
    if (cf) { this.prims[n0].cf = cf; if (o.mirror) this.prims[n0 + 1].cf = (x, y, z) => cf(-x, y, z); }
    if (o.axes) { const m = o.axes.flat(); this.prims[n0].m = m; if (o.mirror) this.prims[n0 + 1].m = m.map((v, i) => i % 3 === 0 ? -v : v); }
    return this;
  }
  // a smooth tube through points [x,y,z,r]
  tube(pts, o, sub = 4) {
    const P = []; const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(n - 1, i + 2)];
      for (let j = 0; j < sub; j++) { const t = j / sub; P.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
    }
    P.push(pts[n - 1]);
    const c = [0, 1, 2].map(k => (min(...P.map(p => p[k])) + max(...P.map(p => p[k]))) / 2);
    const R = max(...P.map(p => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + p[3]));
    const Q = P.map(p => [p[0] - c[0], p[1] - c[1], p[2] - c[2], p[3]]);
    return this.fn(c, R, (x, y, z) => {
      let d = 1e3;
      for (let i = 0; i < Q.length - 1; i++) {
        const a = Q[i], b = Q[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
        const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9));
        const e = sqrt((px - bx * h) ** 2 + (py - by * h) ** 2 + (pz - bz * h) ** 2) - a[3] - (b[3] - a[3]) * h; if (e < d) d = e;
      }
      return d;
    }, o);
  }
  hit(from, dir) { // where a ray meets what has been sculpted so far
    const d = norm(dir); let t = 0;
    for (let i = 0; i < 500; i++) { const q = super.dist(...add(from, d, t)); if (q < 2e-4) break; t += min(0.12, max(q * 0.7, 2e-4)); if (t > 14) return null; }
    const p = add(from, d, t); return { p, n: [...this.grad(...p, [0, 0, 0])] };
  }
  stick(h, r, o, sink = 0, upv, sp = 0) { let F = frame(h.n, upv); if (sp) F = spin(F, sp); return this.egg(add(h.p, h.n, -sink), r, { ...o, axes: F }); } // a pebble pressed onto the surface
  face(ex, ey, my, { bum, top, mx = 0 } = {}) {
    this.anchor('eyeL', [mx + ex, ey, 9], [0, 0, -1]).anchor('eyeR', [mx - ex, ey, 9], [0, 0, -1]).anchor('mouth', [mx, my, 9], [0, 0, -1]);
    if (bum !== undefined) this.anchor('bum', [0, bum, -9], [0, 0, 1]);
    if (top !== undefined) this.anchor('top', [0, 9, top], [0, -1, 0]);
    return this;
  }
  blush(x, y, r, { depth = 0.5, z, amount = 0.75, color = '#ff7fa6', flat = 0.8 } = {}) { const h = this.hit([x, y, 9], [0, 0, -1]); if (!h) return this; return this.paint(h.p, [r, r * flat, r * 1.2], color, { soft: r * 0.9, mirror: true, amount }); }
  // distances are asked for millions of times: remember which shapes matter where
  _near(map, b, reach, x, y, z) {
    const i = floor(x / b), j = floor(y / b), k = floor(z / b), key = (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; let l = map.get(key);
    if (!l) {
      const X = (i + 0.5) * b, Y = (j + 0.5) * b, Z = (k + 0.5) * b, R = reach + b * 0.87; l = [];
      for (const p of this.prims) if (sqrt((X - p.c[0]) ** 2 + (Y - p.c[1]) ** 2 + (Z - p.c[2]) ** 2) - p.R * 1.8 < R && this._prim(p, X, Y, Z) < R * 1.15) l.push(p);
      map.set(key, l);
    }
    return l;
  }
  dist(x, y, z, list) {
    if (!this._nm) return super.dist(x, y, z, this.prims);
    if (list) return super.dist(x, y, z, this._near(this._nm, this._bs, this._kr, x, y, z));
    return super.dist(x, y, z, this._fine ? this._near(this._fm, this._bs * 2, this._ar, x, y, z) : this.prims);
  }
  grad(x, y, z, o) {
    this._fine = true; const e = this.cell * 0.55, L = true;
    const a = this.dist(x + e, y - e, z - e, L), b = this.dist(x - e, y - e, z + e, L), c = this.dist(x - e, y + e, z - e, L), d = this.dist(x + e, y + e, z + e, L);
    const p = a - b - c + d, q = -a - b + c + d, r = -a + b - c + d, l = sqrt(p * p + q * q + r * r) || 1; o[0] = p / l; o[1] = q / l; o[2] = r / l; return o;
  }
  shade(x, y, z, o, w) { for (const p of this.prims) if (p.cf) p.color = p.cf(x, y, z); return super.shade(x, y, z, o, w); }
  build() {
    const k = max(...this.prims.map(p => p.k), 0);
    this._nm = new Map(); this._fm = new Map(); this._bs = this.cell * 4; this._kr = k + this.cell * 2; this._ar = k + 0.32 * this.aoScale; this._fine = false;
    const m = this._mesh(); this._nm = this._fm = null; m.raw = m.index.length / 3;
    if (this.size) { for (let i = 0; i < m.position.length; i++) m.position[i] *= this.size; for (const a of Object.values(m.anchors)) a.p = a.p.map(v => v * this.size); }
    return this.tris && m.raw > this.tris ? melt(m, this.tris) : m;
  }
  // the same surface nets as Sculpt.build, but only visiting blocks near the surface
  _mesh() {
    const { cell, pad, prims } = this, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], B = 6;
    for (const p of prims) if (!p.sub) for (const [c, q] of p.a ? [[p.a, p.r1], [p.b, p.r2]] : [[p.c, p.R]]) for (let i = 0; i < 3; i++) { const r = p.a || !p.r || p.m ? q : p.r[i]; lo[i] = min(lo[i], c[i] - r); hi[i] = max(hi[i], c[i] + r); }
    const [nx, ny, nz] = [0, 1, 2].map(i => { lo[i] -= pad; return Math.ceil((hi[i] + pad - lo[i]) / cell) + 1; });
    const grid = new Float32Array(nx * ny * nz).fill(1), vid = new Int32Array(nx * ny * nz).fill(-1), live = [], rad = B * 0.87 * cell + cell, pos = [], idx = [], sy = nx, sz = nx * ny;
    for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
      const d0 = this.dist(lo[0] + (bx + B / 2) * cell, lo[1] + (by + B / 2) * cell, lo[2] + (bz + B / 2) * cell), far = abs(d0) > rad * 2.4 + 0.02; if (!far) live.push([bx, by, bz]); else if (d0 > 0) continue;
      for (let z = bz; z < min(nz, bz + B); z++) for (let y = by; y < min(ny, by + B); y++) for (let x = bx; x < min(nx, bx + B); x++) grid[x + sy * y + sz * z] = far ? d0 : this.dist(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell, true);
    }
    const E = []; for (let i = 0; i < 8; i++) for (const ax of [1, 2, 4]) if (!(i & ax)) E.push([i, i | ax, ax]);
    const off = Array.from({ length: 8 }, (_, i) => (i & 1) + sy * (i >> 1 & 1) + sz * (i >> 2)), v = new Float64Array(8);
    for (const [bx, by, bz] of live) for (let z = bz; z < min(nz - 1, bz + B); z++) for (let y = by; y < min(ny - 1, by + B); y++) for (let x = bx; x < min(nx - 1, bx + B); x++) {
      const o = x + sy * y + sz * z; let mask = 0, n = 0, X = 0, Y = 0, Z = 0; for (let i = 0; i < 8; i++) if ((v[i] = grid[o + off[i]]) < 0) mask |= 1 << i;
      if (mask === 0 || mask === 255) continue;
      for (let e = 0; e < 12; e++) { const i = E[e][0], j = E[e][1], ax = E[e][2]; if ((v[i] < 0) === (v[j] < 0)) continue; const t = v[i] / (v[i] - v[j]); X += (i & 1) + (ax === 1 ? t : 0); Y += (i >> 1 & 1) + (ax === 2 ? t : 0); Z += (i >> 2) + (ax === 4 ? t : 0); n++; }
      vid[o] = pos.length / 3; pos.push(lo[0] + (x + X / n) * cell, lo[1] + (y + Y / n) * cell, lo[2] + (z + Z / n) * cell);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
    for (const [bx, by, bz] of live) for (let z = max(1, bz); z < min(nz - 1, bz + B); z++) for (let y = max(1, by); y < min(ny - 1, by + B); y++) for (let x = max(1, bx); x < min(nx - 1, bx + B); x++) {
      const o = x + sy * y + sz * z, s = grid[o] < 0;
      if (s !== grid[o + 1] < 0) quad(vid[o - sy - sz], vid[o - sz], vid[o], vid[o - sy], !s);
      if (s !== grid[o + sy] < 0) quad(vid[o - 1 - sz], vid[o - 1], vid[o], vid[o - sz], !s);
      if (s !== grid[o + sz] < 0) quad(vid[o - 1 - sy], vid[o - sy], vid[o], vid[o - 1], !s);
    }
    const N = pos.length / 3, normal = new Float32Array(N * 3), color = new Float32Array(N * 3), ao = new Float32Array(N), g = [0, 0, 0], c = [0, 0, 0], w = new Float32Array(1), S = this.aoScale, skinWeight = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      for (let it = 0; it < 2; it++) { this.grad(x, y, z, g); const d = clamp(this.dist(x, y, z, true), -cell * 0.5, cell * 0.5); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; this.grad(x, y, z, g); normal.set(g, i * 3); this.shade(x, y, z, c, w); color.set(c, i * 3); skinWeight[i * 4] = 1;
      let occ = 0, sca = 1; for (let k = 1; k <= 5; k++) { const h = (0.015 + 0.06 * k) * S; occ += max(0, h - this.dist(x + g[0] * h, y + g[1] * h, z + g[2] * h)) * sca / S; sca *= 0.72; }
      ao[i] = clamp(1 - occ * 1.9 * this.aoStrength, 0.25, 1);
    }
    const anchors = {};
    for (const [name, from, dir] of this.anchorReq) { const h = this.hit(from, dir); if (h) anchors[name] = h; }
    return { position: new Float32Array(pos), normal, color, ao, index: N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), skinIndex: new Uint8Array(N * 4), skinWeight, anchors, bones: 1 };
  }
}

// Quadric edge collapse in position + colour + shade space. Keeps original
// vertices, so normals and colours stay exact.
function melt(m, target, cw = 0.24) {
  const N = m.position.length / 3, T = m.index.length / 3, D = 7, S = 36;
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < N * 3; i++) { const v = m.position[i]; if (v < lo[i % 3]) lo[i % 3] = v; if (v > hi[i % 3]) hi[i % 3] = v; }
  const size = hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 0.5, V = new Float64Array(N * D), Q = new Float64Array(N * S), tri = Int32Array.from(m.index);
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { V[i * D + k] = (m.position[i * 3 + k] - (lo[k] + hi[k]) / 2) / size; V[i * D + 3 + k] = m.color[i * 3 + k] * cw; } V[i * D + 6] = m.ao[i] * cw * 0.5; }
  const at = Array.from({ length: N }, () => []), dead = new Uint8Array(N), gone = new Uint8Array(T), ver = new Int32Array(N);
  const e1 = new Float64Array(D), e2 = new Float64Array(D);
  for (let t = 0; t < T; t++) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2]; at[a].push(t); at[b].push(t); at[c].push(t);
    let l = 0; for (let k = 0; k < D; k++) { e1[k] = V[b * D + k] - V[a * D + k]; l += e1[k] * e1[k]; } l = sqrt(l) || 1; let dt = 0; for (let k = 0; k < D; k++) { e1[k] /= l; e2[k] = V[c * D + k] - V[a * D + k]; dt += e1[k] * e2[k]; }
    let l2 = 0; for (let k = 0; k < D; k++) { e2[k] -= dt * e1[k]; l2 += e2[k] * e2[k]; } l2 = sqrt(l2) || 1; for (let k = 0; k < D; k++) e2[k] /= l2;
    let p1 = 0, p2 = 0, pp = 0; for (let k = 0; k < D; k++) { const q = V[a * D + k]; p1 += q * e1[k]; p2 += q * e2[k]; pp += q * q; }
    const w = l * l2 * 0.5;
    for (const v of [a, b, c]) { let o = v * S; for (let i = 0; i < D; i++) for (let j = i; j < D; j++) Q[o++] += w * ((i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j]); for (let i = 0; i < D; i++) Q[o++] += w * (p1 * e1[i] + p2 * e2[i] - V[a * D + i]); Q[o] += w * (pp - p1 * p1 - p2 * p2); }
  }
  const cost = (u, v, x) => { const a = u * S, b = v * S, X = x * D; let o = 0, r = 0; for (let i = 0; i < D; i++) { const xi = V[X + i]; r += (Q[a + o] + Q[b + o]) * xi * xi; o++; for (let j = i + 1; j < D; j++) { r += 2 * (Q[a + o] + Q[b + o]) * xi * V[X + j]; o++; } } for (let i = 0; i < D; i++) { r += 2 * (Q[a + o] + Q[b + o]) * V[X + i]; o++; } return r + Q[a + o] + Q[b + o]; };
  // binary heap of candidate collapses
  let cap = T * 8, hc = new Float64Array(cap), hu = new Int32Array(cap), hv = new Int32Array(cap), hs = new Int32Array(cap), hn = 0;
  const grow = (A, C) => { const B = new C(cap); B.set(A); return B; };
  const push = (c, u, v, s) => { if (hn === cap) { cap *= 2; hc = grow(hc, Float64Array); hu = grow(hu, Int32Array); hv = grow(hv, Int32Array); hs = grow(hs, Int32Array); } let i = hn++; while (i) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; hu[i] = hu[p]; hv[i] = hv[p]; hs[i] = hs[p]; i = p; } hc[i] = c; hu[i] = u; hv[i] = v; hs[i] = s; };
  const pop = () => { const n = --hn, c = hc[n], u = hu[n], v = hv[n], s = hs[n]; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= n) break; if (k + 1 < n && hc[k + 1] < hc[k]) k++; if (hc[k] >= c) break; hc[i] = hc[k]; hu[i] = hu[k]; hv[i] = hv[k]; hs[i] = hs[k]; i = k; } hc[i] = c; hu[i] = u; hv[i] = v; hs[i] = s; };
  const edge = (a, b) => { const l = (V[a * D] - V[b * D]) ** 2 + (V[a * D + 1] - V[b * D + 1]) ** 2 + (V[a * D + 2] - V[b * D + 2]) ** 2, ca = cost(a, b, a), cb = cost(a, b, b), e = l * l * 0.02; if (ca < cb) push(max(ca, 0) + e, b, a, ver[a] + ver[b]); else push(max(cb, 0) + e, a, b, ver[a] + ver[b]); };
  const nb = (v, set) => { set.clear(); for (const t of at[v]) for (let k = 0; k < 3; k++) { const q = tri[t * 3 + k]; if (q !== v) set.add(q); } return set; };
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3]; if (a < b) edge(a, b); }
  let left = T; const A = new Set(), B = new Set(), P = m.position;
  const nrm = (a, b, c) => { const ax = P[b * 3] - P[a * 3], ay = P[b * 3 + 1] - P[a * 3 + 1], az = P[b * 3 + 2] - P[a * 3 + 2], bx = P[c * 3] - P[a * 3], by = P[c * 3 + 1] - P[a * 3 + 1], bz = P[c * 3 + 2] - P[a * 3 + 2]; return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; };
  while (left > target && hn) {
    const u = hu[0], v = hv[0], s = hs[0]; pop(); if (dead[u] || dead[v] || ver[u] + ver[v] !== s) continue;
    nb(u, A); if (!A.has(v)) continue; nb(v, B); let com = 0; for (const q of A) if (B.has(q)) com++; if (com !== 2) continue;
    let ok = true;
    for (const t of at[u]) {
      const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2]; if (a === v || b === v || c === v) continue;
      const o = nrm(a, b, c), n = nrm(a === u ? v : a, b === u ? v : b, c === u ? v : c), lo = hypot(...o), ln = hypot(...n);
      if (o[0] * n[0] + o[1] * n[1] + o[2] * n[2] < 0.3 * lo * ln || ln < 1e-12) { ok = false; break; }
      for (const q of [a === u ? v : a, b === u ? v : b, c === u ? v : c]) if (n[0] * m.normal[q * 3] + n[1] * m.normal[q * 3 + 1] + n[2] * m.normal[q * 3 + 2] < 0.15 * ln) { ok = false; break; }
      if (!ok) break;
    }
    if (!ok) continue;
    for (let k = 0; k < S; k++) Q[v * S + k] += Q[u * S + k];
    for (const t of at[u]) { const i = t * 3; if (tri[i] === v || tri[i + 1] === v || tri[i + 2] === v) { gone[t] = 1; left--; continue; } for (let k = 0; k < 3; k++) if (tri[i + k] === u) tri[i + k] = v; at[v].push(t); }
    dead[u] = 1; ver[v]++; at[u] = []; nb(v, B); at[v] = at[v].filter(t => !gone[t]); for (const q of B) if (q !== u && !dead[q]) at[q] = at[q].filter(t => !gone[t]);
    nb(v, B); for (const q of B) edge(v, q);
  }
  const map = new Int32Array(N).fill(-1), keep = [], idx = [];
  for (let t = 0; t < T; t++) if (!gone[t]) for (let k = 0; k < 3; k++) { const v = tri[t * 3 + k]; if (map[v] < 0) { map[v] = keep.length; keep.push(v); } idx.push(map[v]); }
  const take = (a, n) => { const r = new a.constructor(keep.length * n); keep.forEach((v, i) => { for (let k = 0; k < n; k++) r[i * n + k] = a[v * n + k]; }); return r; };
  return { ...m, position: take(m.position, 3), normal: take(m.normal, 3), color: take(m.color, 3), ao: take(m.ao, 1), skinIndex: take(m.skinIndex, 4), skinWeight: take(m.skinWeight, 4), index: keep.length > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}

const CANDY = ['#ff6fa8', '#ffd84d', '#6fdc8c', '#58c4ff', '#b08cff', '#ff9d4d'];
const P = {};
export const PROPS = P;

// ------------------------------------------------------------------- food --
P.strawberry = () => {
  const s = new Toy({ cell: 0.0102, tris: 4900, ao: 0.26 });
  const red = rise(-0.2, '#f01f45', 0.13, '#ff5a5f');
  s.egg([0, 0.035, 0], [0.178, 0.145, 0.178], { color: red }).egg([0, -0.1, 0], [0.095, 0.1, 0.095], { color: red, k: 0.15 });
  for (let i = 0; i < 44; i++) { const d = fib(i, 44); if (d[1] > 0.62) continue; const h = s.hit(add([0, -0.02, 0], d, 0.5), d.map(v => -v)); if (h) s.stick(h, [0.0085, 0.006, 0.0135], { color: '#ffe38a', k: 0.004, kc: 0.006 }, 0.001); }
  for (let i = 0; i < 6; i++) { const a = around(6, i, 0.25); s.tube([[0, 0.165, 0, 0.02], [cos(a) * 0.07, 0.185, sin(a) * 0.07, 0.034], [cos(a) * 0.135, 0.155, sin(a) * 0.135, 0.026], [cos(a) * 0.185, 0.125 - 0.02 * (i % 2), sin(a) * 0.185, 0.006]], { color: i % 2 ? '#4cc45a' : '#62d668', k: 0.008 }); }
  s.tube([[0, 0.16, 0, 0.022], [0.005, 0.2, 0.01, 0.017], [0.025, 0.245, 0.02, 0.018]], { color: '#3fae4e', k: 0.02 });
  return s;
};
P.chilli = () => {
  const s = new Toy({ cell: 0.0098, tris: 4600, ao: 0.24 });
  const a = hex('#ff2d2d'), b = hex('#ff5a2d');
  s.tube([[-0.1, 0.115, 0, 0.074], [-0.055, 0.05, 0, 0.082], [0.0, -0.03, 0, 0.073], [0.065, -0.105, 0.01, 0.055], [0.135, -0.15, 0.02, 0.036], [0.205, -0.145, 0.025, 0.012]], { color: (x) => mix3(a, b, sst(-0.1, 0.2, x)) }, 5);
  const ax = norm([0.45, -0.85, 0]), sd = [0.85, 0.45, 0], cap = { color: '#4cc45a', k: 0.02, kc: 0.009 };
  s.egg([-0.114, 0.14, 0], [0.066, 0.083, 0.083], { axes: [ax, norm(sd), [0, 0, 1]], ...cap });
  for (let i = 0; i < 5; i++) { const q = around(5, i, 0.5); s.ball(add(add(add([-0.1, 0.116, 0], norm(sd), cos(q) * 0.068), [0, 0, 1], sin(q) * 0.068), ax, 0.018), 0.027, cap); }
  s.tube([[-0.125, 0.16, 0, 0.032], [-0.145, 0.2, 0, 0.021], [-0.185, 0.225, 0.005, 0.02], [-0.21, 0.22, 0.01, 0.025]], { color: '#3aa84c', k: 0.02 });
  s.paint([-0.02, 0.06, 0.08], [0.016, 0.06, 0.03], '#ffc0b0', { soft: 0.02, rot: [0, 0, 0.6], amount: 0.75 });
  return s;
};
P.lolly = () => {
  const s = new Toy({ cell: 0.0095, tris: 4600, ao: 0.24 });
  const b = bands(['#58c4ff', '#ffdd55', '#ff6fa8'], 0.06), col = (x, y) => b(clamp((y + 0.115) / 0.112, 0.02, 2.9));
  s.fn([0, 0.06, 0], 0.22, (x, y, z) => { // a tall rounded slab with an arched top
    const qx = abs(x), qy = y - 0.035, a = qy > 0 ? hypot(qx, qy * 0.82) - 0.118 : qx - 0.118, e = smax(a, -0.175 - y, 0.05); return smax(e, abs(z) - 0.052, 0.045) * 0.95;
  }, { color: col });
  for (const x of [-0.045, 0.045]) s.tube([[x, -0.06, 0.058, 0.014], [x, 0.11, 0.058, 0.014]], { sub: true, k: 0.02, mirror: false }, 1).tube([[x, -0.06, -0.058, 0.014], [x, 0.11, -0.058, 0.014]], { sub: true, k: 0.02 }, 1);
  for (const [x, y, r] of [[0.135, 0.215, 0.05], [0.085, 0.235, 0.045], [0.145, 0.15, 0.045]]) s.egg([x, y, 0], [r, r, 0.12], { sub: true, color: '#fff1f6', k: 0.008, kc: 0.004 });
  s.box([0, -0.15, 0], [0.026, 0.085, 0.015], 0.014, { color: '#f0c48c', k: 0.006 });
  s.tube([[-0.075, -0.1, 0.02, 0.022], [-0.075, -0.145, 0.02, 0.018]], { color: '#58c4ff', k: 0.02 }, 1);
  s.paint([-0.085, 0.13, 0.05], [0.012, 0.045, 0.03], '#ffffff', { soft: 0.02, amount: 0.7 });
  return s;
};
P.lemon = () => {
  const s = new Toy({ cell: 0.0105, tris: 4200, ao: 0.24 });
  const c = (x) => mix3(hex('#ffe22e'), hex('#ffd21a'), sst(0.1, 0.22, abs(x)));
  s.egg([0, 0, 0], [0.172, 0.142, 0.142], { color: c }).egg([0.175, 0, 0], [0.04, 0.034, 0.034], { color: c, k: 0.07 }).egg([-0.168, 0, 0], [0.035, 0.04, 0.04], { color: c, k: 0.06 });
  for (let i = 0; i < 34; i++) { const d = fib(i, 34), h = s.hit(add([0, 0, 0], d, 0.5), d.map(v => -v)); s.ball(add(h.p, h.n, 0.0165), 0.0175, { sub: true, k: 0.014 }); }
  s.tube([[-0.19, 0, 0, 0.018], [-0.215, 0.02, 0, 0.015], [-0.225, 0.045, 0, 0.018]], { color: '#8a6a3a', k: 0.008 });
  const L = (x, y, z, r, sc, col) => s.egg([x, y, z], [0.085 * sc, 0.018, 0.045 * sc], { color: col, rot: r, k: 0.008 });
  L(-0.16, 0.115, 0.02, [0.35, 0.3, 0.5], 1.05, '#4cc45a'); L(-0.235, 0.075, -0.045, [-0.2, 1.1, -0.2], 0.8, '#38ad50');
  return s;
};
P.cheese = () => {
  const s = new Toy({ cell: 0.0102, tris: 4900, ao: 0.26 });
  // a slice of a wheel: the tip points at +x-ish, rind at the back
  const ang = 0.5, ca = cos(ang), sa = sin(ang), top = hex('#ffd94a'), rind = hex('#ff9f2e');
  s.fn([0, 0, 0], 0.28, (x, y, z) => {
    const u = x + 0.21, v = z, side = abs(v) * ca - u * sa, r = hypot(u, v) - 0.385;
    return smax(smax(side, r, 0.045), abs(y) - 0.115, 0.04);
  }, { color: (x, y, z) => mix3(top, rind, sst(0.352, 0.362, hypot(x + 0.21, z))) });
  const H = (x, y, z, r) => s.ball([x, y, z], r, { sub: true, color: '#f2ac2a', k: 0.012, kc: 0.014 });
  const Z = (x) => (x + 0.21) * sa / ca;
  H(-0.03, 0.04, Z(-0.03) + 0.008, 0.045); H(0.075, -0.045, Z(0.075) + 0.01, 0.055); H(0.09, 0.075, Z(0.09) + 0.005, 0.03); H(-0.075, -0.06, Z(-0.075) + 0.005, 0.032);
  H(-0.02, -0.035, -Z(-0.02) - 0.008, 0.05); H(0.095, 0.045, -Z(0.095) - 0.01, 0.05); H(0.06, -0.075, -Z(0.06) - 0.004, 0.028);
  H(0.07, 0.13, 0.03, 0.05); H(-0.06, 0.125, -0.02, 0.032); H(0.0, 0.122, 0.06, 0.022); H(0.11, 0.122, -0.09, 0.028); H(0.18, 0.0, 0.0, 0.045); H(0.05, -0.13, 0, 0.05);
  return s;
};
P.cake = () => {
  const s = new Toy({ cell: 0.0098, tris: 4950, ao: 0.26 });
  const w = bands(['#ff8cc0', '#ffd0e4'], 0.25);
  s.fn([0, -0.12, 0], 0.17, (x, y, z) => { const a = atan2(z, x), R = 0.135 + (y + 0.085) * 0.28 + 0.0065 * cos(a * 16); return smax((hypot(x, z) - R) * 0.9, abs(y) - 0.085, 0.015); }, { color: (x, y, z) => w(atan2(z, x) / PI * 16 + 0.62) });
  s.egg([0, -0.035, 0], [0.175, 0.05, 0.175], { color: '#e0a262' });
  const ice = (x, y, z) => mix3(hex('#fff4fb'), hex('#ffd9ee'), sst(0.1, -0.03, y));
  s.fn([0, 0.045, 0], 0.21, (x, y, z) => { // icing: one fat rope winding up
    const a = atan2(z, x) / (2 * PI), r = hypot(x, z); let d = r > 0.14 ? 1 : max(r - 0.1, abs(y + 0.02) - 0.06);
    for (let n = 0; n < 4; n++) { const t = clamp((a + n + 0.2) / 3.05); const R = 0.138 * pow(1 - t, 0.75), Y = -0.052 + t * 0.165, q = 0.058 * (1 - t * 0.38); d = smin(d, hypot(r - R, (y - Y) * 1.08) - q, 0.012); } return d * 0.85;
  }, { color: ice, k: 0.008 });
  const cs = ['#ff5d8f', '#58c4ff', '#ffc531', '#6fdc8c', '#b08cff'];
  for (let i = 0; i < 22; i++) { const a = i * 2.4, y = -0.02 + rnd(i) * 0.13, h = s.hit([cos(a) * 0.5, y + 0.12, sin(a) * 0.5], [-cos(a), -0.24, -sin(a)]); if (h) s.stick(h, [0.0085, 0.0085, 0.0215], { color: cs[i % 5], k: 0.004, kc: 0.006 }, -0.002, undefined, rnd(i + 50) * 3); }
  s.ball([0, 0.168, 0], 0.052, { color: rise(0.12, '#e8143e', 0.2, '#ff4a62'), k: 0.008 }).paint([-0.018, 0.195, 0.032], 0.012, '#ffd0d8', { soft: 0.012 });
  s.tube([[0, 0.21, 0, 0.009], [0.008, 0.235, 0, 0.008], [0.03, 0.255, 0.005, 0.011]], { color: '#4cae50', k: 0.008 });
  return s;
};
P.blueberry = () => {
  const s = new Toy({ cell: 0.0122, tris: 4400, ao: 0.26 });
  const X = [1, 0, 0], Y = norm([0, 0.86, 0.5]), Z = cross(X, Y), at = (r, a, h) => add(add(Y.map(v => v * h), X, cos(a) * r), Z, sin(a) * r);
  const a = hex('#6a7cf5'), b = hex('#4a4ed0');
  s.egg([0, 0, 0], [0.2, 0.185, 0.2], { axes: [X, Y, Z], color: (x, y, z) => mix3(b, a, sst(-0.15, 0.16, x * Y[0] + y * Y[1] + z * Y[2])) });
  s.egg(Y.map(v => v * 0.2), [0.08, 0.05, 0.08], { axes: [X, Y, Z], sub: true, color: '#2f2f8f', k: 0.03, kc: 0.02 });
  for (let i = 0; i < 5; i++) { const q = around(5, i, 0.25), o = add(X.map(v => v * cos(q)), Z, sin(q)), d = norm(add(o, Y, 1.0)), u = norm(add(Y, o, -1.0)); s.egg(at(0.093, q, 0.196), [0.052, 0.017, 0.044], { axes: [d, u, cross(d, u)], color: (x, y, z) => mix3(hex('#3a3aac'), hex('#6a6cea'), sst(0.2, 0.24, hypot(x, y, z))), k: 0.014, kc: 0.008 }); }
  s.paint([-0.09, 0.07, 0.15], [0.05, 0.035, 0.05], '#c4ccff', { soft: 0.06, amount: 0.6 });
  s.egg([0.165, 0.1, -0.1], [0.1, 0.02, 0.052], { color: '#56cc62', rot: [0.2, 0.5, 0.45], k: 0.01 }).egg([0.1, 0.13, -0.16], [0.075, 0.018, 0.045], { color: '#3fb355', rot: [-0.3, 1.5, 0.4], k: 0.01 });
  return s;
};
P.mushroom = () => {
  const s = new Toy({ cell: 0.0112, tris: 4700, ao: 0.28 });
  const cr = rise(-0.2, '#ffe6c4', -0.05, '#fff7e6');
  s.egg([0, -0.135, 0], [0.095, 0.085, 0.095], { color: cr }).rod([0, -0.13, 0], [0, 0.02, 0], 0.08, 0.07, { color: cr, k: 0.04 });
  s.fn([0, 0.03, 0], 0.24, (x, y, z) => smax(ell(x, y, z, 0.222, 0.175, 0.222), -y - 0.02 - 0.12 * (x * x + z * z) / 0.05 * 0.4, 0.05), { color: (x, y, z) => mix3(hex('#ffe9d0'), mix3(hex('#f5244a'), hex('#ff4f5e'), sst(0.02, 0.2, y)), sst(0.178, 0.188, hypot(x, z) + max(0, y - 0.022) * 3)), k: 0.015 });
  for (const [a, e, r] of [[0.3, 1.35, 0.052], [1.5, 0.62, 0.046], [2.6, 0.7, 0.04], [3.7, 0.55, 0.048], [4.75, 0.72, 0.042], [5.7, 0.6, 0.045], [1.0, 0.98, 0.026], [2.1, 1.05, 0.03], [4.2, 1.1, 0.032], [5.2, 1.0, 0.024], [0.55, 0.45, 0.03], [3.1, 0.3, 0.022]]) {
    const d = [cos(a) * cos(e), sin(e), sin(a) * cos(e)], h = s.hit(add([0, 0.03, 0], d, 0.6), d.map(v => -v)); s.stick(h, [r, 0.016, r], { color: '#fffaf2', k: 0.014, kc: 0.008 });
  }
  return s;
};
const kernel = (s, c, r, seed, cols = ['#fff6dc', '#fff0c8', '#ffcf5e']) => { // one burst of popcorn
  for (let i = 0; i < 5; i++) { const d = fib(i, 5), q = rnd(seed * 7 + i); const a = seed * 2.1, x = d[0] * cos(a) - d[2] * sin(a), z = d[0] * sin(a) + d[2] * cos(a); s.ball(add(c, [x, d[1], z], r * 0.5), r * (0.5 + q * 0.16), { color: (a, b, z) => mix3(hex(cols[2]), hex(cols[0]), sst(0.55, 0.95, hypot(a - c[0], b - c[1], z - c[2]) / r)), k: r * 0.16, kc: r * 0.2 }); }
  s.ball(c, r * 0.62, { color: cols[2], k: r * 0.12, kc: r * 0.3 });
};
P.popcorn = () => {
  const s = new Toy({ cell: 0.0118, tris: 4950, ao: 0.28, crease: 0.7 });
  const st = bands(['#ff3f5f', '#fffaf2'], 0.2);
  s.fn([0, -0.075, 0], 0.22, (x, y, z) => { const R = 0.145 + (y + 0.125) * 0.2, r = hypot(x, z); return smax(smax((r - R) * 0.98, abs(y) - 0.125, 0.016), -smax(r - R + 0.018, -y + 0.06, 0.01), 0.01); }, { color: (x, y, z) => st(atan2(z, x) / PI * 6 + 0.07) });
  s.ring([0, 0.048, 0], 0.182, 0.013, { color: '#ffd24a' });
  for (let i = 0; i < 17; i++) { const ring = i < 9 ? 0 : i < 15 ? 1 : 2, n = [9, 6, 2][ring], a = around(n, i, ring * 0.5), R = [0.145, 0.085, 0.025][ring], y = [0.06, 0.115, 0.165][ring] + rnd(i) * 0.014; kernel(s, [cos(a) * R, y, sin(a) * R], 0.052, i); }
  s.egg([0, 0.05, 0], [0.15, 0.09, 0.15], { color: '#ffe9ae' });
  return s;
};

// -------------------------------------------------------------- creatures --
P.snail_body = () => {
  const s = new Toy({ cell: 0.014, tris: 6800, ao: 0.4 });
  const skin = rise(0, '#ffc08a', 0.3, '#ffdcae'), sk = (k) => ({ color: skin, k });
  s.egg([0, 0.075, -0.03], [0.135, 0.085, 0.36], sk(0)).egg([0, 0.05, -0.28], [0.08, 0.05, 0.16], sk(0.08)).egg([0, 0.11, 0.2], [0.13, 0.11, 0.15], sk(0.08));
  s.fn([0, 0.035, -0.04], 0.42, (x, y, z) => ell(x, y, z, 0.16 + 0.008 * cos(z * 45), 0.036, 0.4), { color: '#ff9f7d', k: 0.02, kc: 0.01 });
  s.rod([0, 0.13, 0.23], [0, 0.27, 0.27], 0.11, 0.115, sk(0.08)).egg([0, 0.325, 0.29], [0.15, 0.138, 0.14], sk(0.07));
  s.tube([[0.06, 0.41, 0.3, 0.034], [0.085, 0.5, 0.31, 0.027], [0.1, 0.565, 0.325, 0.03]], { ...sk(0.04), mirror: true });
  s.ball([0.105, 0.6, 0.335], 0.068, { color: '#fff1dc', k: 0.03, kc: 0.02, mirror: true });
  s.fn([0, -0.3, 0], 0.4, (x, y) => y - 0.303, { sub: true, color: '#ff9f7d', k: 0.02 });
  s.paint([0, 0.22, 0.4], [0.1, 0.14, 0.12], '#fff3e0', { soft: 0.08, amount: 0.8 });
  s.blush(0.1, 0.29, 0.04);
  s.anchor('eyeL', [0.105, 0.605, 9], [0, 0, -1]).anchor('eyeR', [-0.105, 0.605, 9], [0, 0, -1]).anchor('mouth', [0, 0.285, 9], [0, 0, -1]).anchor('bum', [0, 0.06, -9], [0, 0, 1]).anchor('top', [0, 9, 0.27], [0, -1, 0]);
  return s;
};
P.snail_shell = () => {
  const s = new Toy({ cell: 0.0105, tris: 6900, ao: 0.35 }), cy = 0.225, R = 0.215, p = 0.083;
  const b = bands(['#ff6fa8', '#ffd84d', '#58d8b0', '#58b8ff', '#b08cff', '#fff3fa'], 0.14);
  const turn = (y, z) => { const r = hypot(y, z), a = atan2(z, -y) / (2 * PI) + 0.5; return [r, a, r / p - a]; };
  s.fn([0, cy, 0], 0.25, (x, y, z) => {
    const [r, a, u] = turn(y, z), f = u - floor(u), fade = sst(0.02, 0.07, r) * sst(R * 1.0, R * 0.86, r), g = 1 - pow(abs(sin(u * PI)), 0.55);
    const w = 0.135 - 0.06 * (r / R) ** 2, e = ell(x, r, 0, 0.158, R + 0.012 * cos(a * 2 * PI), 1), t = hypot(max(abs(x) - 0.045, 0), max(r - 0.135, 0)) - 0.085; return (smin(e, t, 0.05) + 0.026 * g * fade) * 0.85;
  }, { color: (x, y, z) => { const [r, a, u] = turn(y - cy, z), v = min(u, R * 0.93 / p - a), n = max(0, floor(v)), f = v - n, w = 0.17, at = (k) => b((max(0, k) + a) * 3.6 + 0.3); let c = at(n); if (n && f < w) c = mix3(at(n - 1), c, 0.5 + f / w / 2); if (f > 1 - w && n + 1 + a < R * 0.93 / p) c = mix3(c, at(n + 1), 0.5 - (1 - f) / w / 2); return c; } });
  s.egg([0, 0.07, 0.1], [0.095, 0.075, 0.085], { color: '#ffd0e4', k: 0.02 });
  s.fn([0, -0.3, 0], 0.35, (x, y) => y - 0.3, { sub: true, color: '#ffd0e4', k: 0.02 });
  return { sculpt: s, extra: { at: [0, 0.1, -0.11] } };
};

// ---------------------------------------------------------------- scenery --
P.tree_trunk = () => {
  const s = new Toy({ cell: 0.034, tris: 7600, ao: 0.9 });
  const lo = hex('#8f5f48'), up = hex('#c98f63'), dk = hex('#9a6548');
  const groove = (a, y) => cos(a * 13 + sin(y * 3.1 + a * 2) * 1.6);
  const calm = (x, y, z) => 1 - sst(1.25, 0.95, hypot(atan2(x, z) / 0.85, (y - 0.85) / 0.4)); // smooth patch for the face
  s.fn([0, 0.85, 0], 1.15, (x, yy, z) => {
    const y = yy + 0.85, a = atan2(x, z), r = hypot(x, z), f = Math.exp(-y * 4.2);
    const R = 0.385 + 0.2 * f + 0.16 * f * cos(a * 5 + 0.6) + 0.1 * sst(1.1, 1.75, y) + 0.03 * sst(0.4, 0.9, y) + 0.013 * groove(a, y) * calm(x, y, z);
    return smax((r - R) * 0.82, max(-y, y - 1.68), 0.07);
  }, { color: (x, y, z) => { const a = atan2(x, z), c = calm(x, y, z); let q = mix3(lo, up, sst(0, 0.75, y)); q = mix3(q, dk, sst(0.1, -0.9, groove(a, y)) * 0.55 * c); return q; } });
  const br = (k = 0.12) => ({ color: rise(1.0, '#b87f58', 1.6, '#d09a6c'), k });
  s.tube([[0.28, 1.2, 0, 0.16], [0.56, 1.34, 0.03, 0.135], [0.7, 1.56, 0.04, 0.125]], br()).tube([[-0.28, 1.1, 0, 0.15], [-0.56, 1.22, 0.05, 0.125], [-0.74, 1.43, 0.07, 0.115]], br()).tube([[0, 1.3, -0.2, 0.14], [0.05, 1.45, -0.42, 0.12], [0.08, 1.62, -0.5, 0.11]], br());
  s.tube([[-0.56, 1.22, 0.05, 0.08], [-0.7, 1.13, 0.12, 0.065]], br(0.06)).egg([-0.78, 1.11, 0.17], [0.11, 0.035, 0.065], { color: '#7ad66a', rot: [0.3, 0.2, -0.2] });
  s.egg([0, 0.82, 0.42], [0.075, 0.07, 0.07], { color: '#d99e74', k: 0.06, kc: 0.05 }); // a friendly knot for a nose
  s.paint([0, 0.84, 0.46], [0.32, 0.32, 0.2], '#dba878', { soft: 0.2, amount: 0.6 });
  for (const [a, r, h] of [[0.6, 0.13, 0.05], [2.2, 0.15, 0.06], [3.6, 0.13, 0.05], [5.1, 0.14, 0.06]]) { const p = s.hit([sin(a) * 2, 0.13, cos(a) * 2], [-sin(a), 0, -cos(a)]); s.egg(add(p.p, p.n, -0.02), [r, h, r * 0.9], { color: '#7ccf62', k: 0.03 }); }
  s.blush(0.25, 0.75, 0.06, { color: '#ff8f8f' });
  s.face(0.15, 0.95, 0.64, { bum: 0.75 });
  return s;
};
P.tree_top = () => {
  const s = new Toy({ cell: 0.05, tris: 11600, ao: 1.3 });
  const G = [['#2fa872', '#86e08c'], ['#2aa58e', '#70dfbf'], ['#4cb95e', '#b4ee82'], ['#58c08e', '#ffc2dc']];
  const puff = (x, y, z, r, g) => s.ball([x, y, z], r, { color: rise(y - r * 0.95, G[g][0], y + r * 0.9, G[g][1]), k: 0.13, kc: 0.11 });
  puff(0, 0.86, 0, 0.88, 0); puff(0, 1.35, 0, 0.66, 0);
  puff(0.8, 0.62, 0.05, 0.52, 1); puff(-0.8, 0.6, 0.08, 0.52, 2); puff(0.42, 0.46, 0.52, 0.45, 2); puff(-0.38, 0.47, 0.56, 0.46, 1); puff(0.36, 0.5, -0.52, 0.49, 0); puff(-0.42, 0.52, -0.5, 0.49, 1);
  puff(0.02, 0.92, 0.6, 0.42, 0); puff(0.62, 1.16, 0.22, 0.44, 0); puff(-0.64, 1.16, 0.18, 0.44, 3); puff(0.3, 1.36, 0.36, 0.36, 2); puff(-0.2, 1.46, 0.32, 0.36, 1); puff(0.1, 1.64, -0.02, 0.42, 3); puff(0.42, 1.35, -0.4, 0.38, 3); puff(-0.36, 1.36, -0.42, 0.42, 2); puff(0.92, 0.95, -0.22, 0.3, 2);
  const fruit = [[0.0, 1.0], [-0.62, 1.15], [0.6, 1.1], [0.42, 0.42], [-0.45, 0.45]].map(([x, y]) => s.hit([x, y, 9], [0, 0, -1]).p.map(v => +v.toFixed(3)));
  return { sculpt: s, extra: { fruit } };
};
const cloud = (balls, w, { ex = 0.2, ey = 0.02, my = -0.16, mx = 0, cut = -0.42 } = {}) => {
  const s = new Toy({ cell: 0.036, tris: 7400, ao: 1.1, aoStrength: 0.6 });
  const col = rise(cut - 0.05, '#d6c8ff', cut + 0.5, '#ffffff');
  for (const [x, y, z, r] of balls) s.ball([x, y, z], r, { color: col, k: 0.09, kc: 0.09 });
  s.fn([0, cut - 1, 0], 2, (x, y, z) => y - 1 - 0.06 * (x * x / (w * w) + z * z), { sub: true, color: '#cdbcff', k: 0.2, kc: 0.1 });
  s.blush(mx + 0.0, 0, 0.0001); s.paints.length = 0;
  for (const sd of [-1, 1]) { const h = s.hit([mx + sd * (ex + 0.15), (ey + my) / 2, 9], [0, 0, -1]); s.paint(h.p, [0.085, 0.065, 0.1], '#ff9dc0', { soft: 0.07, amount: 0.75 }); }
  return s.face(ex, ey, my, { mx, bum: 0 });
};
P.cloud1 = () => cloud([[0, 0.1, 0.08, 0.56], [0.56, -0.1, 0.02, 0.38], [-0.56, -0.08, 0, 0.4], [0.86, -0.23, -0.02, 0.24], [-0.87, -0.22, 0, 0.24], [0.3, 0.3, -0.12, 0.36], [-0.24, 0.36, -0.12, 0.36]], 1.1, { ey: 0.08, my: -0.1 });
P.cloud2 = () => cloud([[-0.28, 0.1, 0.06, 0.54], [0.34, -0.08, 0.1, 0.42], [0.74, -0.2, 0, 0.32], [-0.78, -0.18, 0, 0.32], [0.16, 0.26, -0.16, 0.36], [-0.5, 0.24, -0.18, 0.36], [0.95, -0.3, 0.02, 0.17]], 1.1, { mx: -0.24, ey: 0.08, my: -0.1 });
P.cloud3 = () => cloud([[0.1, -0.08, 0.14, 0.42], [-0.36, 0.0, 0, 0.42], [0.5, 0.06, -0.04, 0.44], [-0.82, -0.2, 0.04, 0.3], [0.88, -0.2, 0.02, 0.28], [0.08, 0.28, -0.14, 0.38], [-0.14, -0.2, -0.2, 0.36]], 1.1, { mx: 0.1, ey: 0.02, my: -0.15, cut: -0.42 });
P.sun = () => {
  const s = new Toy({ cell: 0.056, tris: 5600, ao: 0.6 });
  const a = hex('#ffe04a'), b = hex('#ffb02e');
  s.egg([0, 0, 0], [1, 1, 0.74], { color: (x, y) => mix3(a, b, sst(0.35, 1.05, hypot(x + 0.15, y - 0.2))) });
  s.paint([-0.42, 0.55, 0.6], [0.2, 0.13, 0.2], '#fff6c0', { soft: 0.22, amount: 0.8 });
  s.blush(0.56, -0.16, 0.15, { color: '#ff7a5c' });
  return s.face(0.32, 0.14, -0.22, { bum: 0 });
};
P.sun_rays = () => {
  const s = new Toy({ cell: 0.042, tris: 6600, ao: 0.4 });
  for (let i = 0; i < 12; i++) { const a = around(12, i), big = i % 2 === 0, [R, l, w] = big ? [1.36, 0.245, 0.17] : [1.3, 0.18, 0.125]; s.egg([cos(a) * R, sin(a) * R, 0], [l, w, w * 0.9], { color: big ? (x, y) => mix3(hex('#ffb03d'), hex('#ff8434'), sst(1.15, 1.55, hypot(x, y))) : '#ffd84d', rot: [0, 0, a] }); }
  return s;
};
P.moon = () => {
  const s = new Toy({ cell: 0.046, tris: 7200, ao: 0.7 });
  s.egg([0, 0, 0], [1, 1, 0.62], { color: rise(-0.9, '#ffe08a', 0.8, '#fff7cf') });
  s.egg([0.9, 0.46, 0], [0.72, 0.72, 1.4], { sub: true, color: '#ffe9a0', k: 0.14, kc: 0.1 });
  for (const [x, y, r] of [[-0.62, 0.5, 0.13], [-0.82, 0.1, 0.07], [-0.36, 0.76, 0.07], [-0.45, -0.72, 0.1], [0.45, -0.66, 0.08], [-0.75, -0.35, 0.06]]) for (const z of [1, -1]) { const h = s.hit([x, y, 5 * z], [0, 0, -z]); if (h) { s.stick(h, [r, 0.05, r], { sub: true, color: '#f2c76a', k: 0.05, kc: 0.05 }, -0.02); } }
  for (const x of [-0.6, 0.18]) { const h = s.hit([x, -0.2, 9], [0, 0, -1]); s.paint(h.p, [0.11, 0.085, 0.15], '#ff9a9a', { soft: 0.1, amount: 0.8 }); }
  return s.face(0.2, -0.02, -0.3, { mx: -0.2, bum: 0 });
};

// ----------------------------------------------------------------- flowers --
const stem = (s, h, top, lean = 0.03) => {
  s.tube([[0, -0.01, 0, 0.018], [lean, h * 0.5, 0, 0.014], [top[0], top[1], top[2], 0.015]], { color: '#55bf5a' }, 3);
  s.egg([lean + 0.065, h * 0.36, 0.01], [0.075, 0.016, 0.034], { color: '#6fd668', rot: [0.2, 0, 0.65] });
};
const FL = { cell: 0.0125, tris: 490, ao: 0.28, crease: 0.7 };
P.flower_daisy = () => {
  const s = new Toy(FL), N = norm([0.05, 0.75, 0.66]), [X, Y, Z] = frame(N), c = [0, 0.36, 0.02]; stem(s, 0.36, c);
  for (let i = 0; i < 8; i++) { const a = around(8, i), d = add(X.map(v => v * cos(a)), Z, sin(a)); s.egg(add(add(c, d, 0.085), Y, 0.012), [0.06, 0.016, 0.034], { axes: [d, Y, cross(d, Y)], color: '#fffafd', k: 0.004 }); }
  s.egg(add(c, Y, 0.025), [0.047, 0.03, 0.047], { axes: [X, Y, Z], color: '#ffc531' }); return s;
};
P.flower_tulip = () => {
  const s = new Toy(FL); stem(s, 0.32, [0, 0.31, 0]);
  for (let i = 0; i < 6; i++) { const a = around(6, i), R = i % 2 ? 0.032 : 0.042; s.egg([cos(a) * R, 0.385, sin(a) * R], [0.034, 0.085, 0.05], { color: rise(0.3, '#ff4f8b', 0.46, '#ff9fc4'), rot: [0, -a, 0], k: 0.008 }); }
  s.ball([0, 0.35, 0], 0.055, { color: '#ff5d94', k: 0.02 }); return s;
};
P.flower_bell = () => {
  const s = new Toy(FL);
  s.tube([[0, -0.01, 0, 0.017], [-0.03, 0.22, 0, 0.014], [0.0, 0.43, 0, 0.013], [0.09, 0.45, 0.02, 0.012], [0.125, 0.41, 0.03, 0.012]], { color: '#55bf5a' }, 3).egg([0.05, 0.15, 0.01], [0.08, 0.016, 0.034], { color: '#6fd668', rot: [0.2, 0, 0.75] });
  const bell = (x, y, z, q, c1, c2) => { s.fn([x, y, z], 0.11 * q, (a, b, c) => { const t = b / q, r = hypot(a, c) / q, w = 0.05 + 0.034 * sst(0.0, -0.075, t) + 0.006 * cos(atan2(c, a) * 5) * sst(0.0, -0.07, t); return smax((r - w) * 0.8, smax(t - 0.055, -0.075 - t, 0.02), 0.04) * q; }, { color: rise(y - 0.07, c2, y + 0.04, c1) }); s.ball([x, y - 0.082 * q, z], 0.02 * q, { color: '#ffe066' }); };
  bell(0.125, 0.335, 0.03, 1, '#7a6cf0', '#a9b8ff'); bell(-0.075, 0.27, 0.03, 0.75, '#7a6cf0', '#a9b8ff');
  s.tube([[-0.025, 0.3, 0.005, 0.011], [-0.075, 0.335, 0.03, 0.012]], { color: '#55bf5a' }, 1); return s;
};
P.flower_puff = () => {
  const s = new Toy({ ...FL, ao: 0.2 }); stem(s, 0.36, [0, 0.34, 0]);
  s.ball([0, 0.4, 0], 0.075, { color: '#c58cff' });
  for (let i = 0; i < 14; i++) { const d = fib(i, 14); s.ball(add([0, 0.4, 0], d, 0.067), 0.034, { color: i % 3 ? '#d7a6ff' : '#ffb3e2', k: 0.006 }); } return s;
};
P.flower_star = () => {
  const s = new Toy(FL), N = norm([-0.05, 0.6, 0.8]), [X, Y, Z] = frame(N), c = [0, 0.37, 0.02]; stem(s, 0.36, c, -0.025);
  for (let i = 0; i < 5; i++) { const a = around(5, i, 0.25), d = add(X.map(v => v * cos(a)), Z, sin(a)); s.rod(add(c, d, 0.03), add(add(c, d, 0.115), Y, 0.02), 0.042, 0.014, { color: (x, y, z) => mix3(hex('#ffd23d'), hex('#ff8a3d'), sst(0.07, 0.12, hypot(x - c[0], y - c[1], z - c[2]))), k: 0.012 }); }
  s.egg(add(c, Y, 0.035), [0.034, 0.024, 0.034], { axes: [X, Y, Z], color: '#ff5d8f' }); return s;
};
P.grass_tuft = () => {
  const s = new Toy({ cell: 0.0155, tris: 190, ao: 0.2, crease: 0.6 });
  for (let i = 0; i < 5; i++) { const a = i * 2.4, R = i ? 0.045 : 0, h = 0.15 + 0.09 * rnd(i + 3), q = [cos(a) * R, sin(a) * R]; s.rod([q[0], 0, q[1]], [q[0] * 2.4, h, q[1] * 2.4], 0.026, 0.008, { color: rise(0, '#46ad55', 0.2, i % 2 ? '#8fe072' : '#6fd068') }); } return s;
};

// -------------------------------------------------------------------- toys --
P.button_base = () => {
  const s = new Toy({ cell: 0.0205, tris: 5800, ao: 0.6 }), gold = '#ffc93d';
  s.cyl([0, 0.045, 0], 0.47, 0.045, 0.035, { color: gold });
  s.fn([0, 0.21, 0], 0.5, (x, y, z) => { const a = atan2(z, x), r = hypot(x, z), R = 0.455 + 0.018 * pow(abs(cos(a * 6)), 0.5) - 0.02; return ell(r - 0.0, y, 0, R, 0.155, 1) * 0.9 > 0 && r > 0.2 ? (hypot(max(r - (R - 0.13), 0), y) - 0.13) * 0.92 : max(abs(y) - 0.13, r - R) * 0.92; }, { color: rise(0.08, '#7a3fd0', 0.32, '#a56bf5') });
  for (let i = 0; i < 12; i++) { const a = around(12, i, 0.5); s.ball([cos(a) * 0.445, 0.21, sin(a) * 0.445], 0.028, { color: '#ffe08a' }); }
  s.ring([0, 0.335, 0], 0.385, 0.036, { color: gold }).cyl([0, 0.33, 0], 0.37, 0.04, 0.02, { color: '#5a2aa8' });
  return s;
};
P.button_top = () => {
  const s = new Toy({ cell: 0.0148, tris: 3900, ao: 0.4 });
  s.fn([0, 0.1, 0], 0.38, (x, y, z) => smax(ell(x, y + 0.08, z, 0.36, 0.25, 0.36), -y - 0.1, 0.05), { color: rise(0, '#e0163e', 0.2, '#ff4055') });
  s.fn([0, 0.15, 0], 0.2, (x, y, z) => { const a = atan2(x, z), r = hypot(x, z), q = abs(((a / (2 * PI) * 5) % 1 + 1.5) % 1 - 0.5) * 2; const Y = y + r * r * 1.1 - 0.115; return smax((r - lerp(0.135, 0.068, sst(0, 1, q) * 0.4 + q * 0.6) - 0.012) * 0.75, abs(Y) - 0.04, 0.03); }, { color: '#ffd84d', k: 0.022, kc: 0.01 });
  s.paint([-0.17, 0.16, 0.16], [0.07, 0.04, 0.05], '#ffb0b8', { soft: 0.05, amount: 0.7, rot: [0, -0.7, 0] });
  return s;
};
P.heart = () => {
  const s = new Toy({ cell: 0.013, tris: 1480, ao: 0.3 }), c = rise(-0.15, '#ff3f7f', 0.15, '#ff7fae');
  s.egg([0.083, 0.062, 0], [0.108, 0.108, 0.08], { color: c, mirror: true, k: 0.015 }).fn([0, 0, 0], 0.22, (x, y, z) => ell(x * 0.7071 + (y + 0.02) * 0.7071, (y + 0.02) * 0.7071 - x * 0.7071, z, 0.133, 0.133, 0.082), { color: c, k: 0.05 }).ball([0, -0.135, 0], 0.035, { color: c, k: 0.09 });
  s.paint([-0.1, 0.1, 0.07], [0.03, 0.02, 0.03], '#ffe0ec', { soft: 0.03 }); return s;
};
P.star = () => {
  const s = new Toy({ cell: 0.013, tris: 1480, ao: 0.3 }), c = (x, y) => mix3(hex('#ffe04a'), hex('#ffb62e'), sst(0.05, 0.2, hypot(x, y)));
  for (let i = 0; i < 5; i++) { const a = around(5, i, 0.25); s.rod([cos(a) * 0.04, sin(a) * 0.04, 0], [cos(a) * 0.158, sin(a) * 0.158, 0], 0.085, 0.036, { color: c, k: 0.035 }); } return s;
};
P.note = () => {
  const s = new Toy({ cell: 0.012, tris: 1480, ao: 0.3 }), c = rise(-0.2, '#7a5cf5', 0.2, '#b48cff'), o = { color: c, k: 0.012 };
  s.egg([-0.095, -0.135, 0], [0.075, 0.056, 0.05], { ...o, rot: [0, 0, 0.3] }).egg([0.105, -0.1, 0], [0.075, 0.056, 0.05], { ...o, rot: [0, 0, 0.3] });
  s.rod([-0.036, -0.12, 0], [-0.036, 0.12, 0], 0.022, 0.022, o).rod([0.164, -0.085, 0], [0.164, 0.155, 0], 0.022, 0.022, o).box([0.064, 0.135, 0], [0.122, 0.04, 0.026], 0.022, { ...o, rot: [0, 0, 0.17] }); return s;
};
P.popcorn_piece = () => {
  const s = new Toy({ cell: 0.006, tris: 590, ao: 0.1, crease: 0.5 });
  for (const [x, y, z, r] of [[0.032, 0.022, 0.012, 0.034], [-0.034, 0.018, 0.016, 0.032], [0.002, 0.05, -0.008, 0.03], [0.012, -0.018, 0.036, 0.029], [-0.022, -0.026, -0.026, 0.032], [0.03, -0.024, -0.024, 0.027], [-0.02, -0.04, 0.02, 0.024]]) s.ball([x, y, z], r, { color: (a, b, c) => mix3(hex('#ffcf5e'), hex('#fff6dc'), sst(0.03, 0.05, hypot(a, b, c))), k: 0.004 });
  return s.ball([0, 0, 0], 0.036, { color: '#ffc44a', k: 0.004 });
};
P.snowflake = () => {
  const s = new Toy({ cell: 0.0095, tris: 1480, ao: 0.2 }), c = (x, y) => mix3(hex('#ffffff'), hex('#9fdcff'), sst(0.04, 0.15, hypot(x, y)));
  for (let i = 0; i < 6; i++) { const a = around(6, i, 0.5), d = [cos(a), sin(a)], q = (r, b) => [d[0] * r + cos(a + b) * 0.048 * (b ? 1 : 0), d[1] * r + sin(a + b) * 0.048 * (b ? 1 : 0), 0]; s.rod([0, 0, 0], q(0.13, 0), 0.02, 0.021, { color: c, k: 0.012 }); for (const b of [0.95, -0.95]) s.rod(q(0.078, 0), q(0.078, b), 0.015, 0.017, { color: c, k: 0.01 }); }
  s.ball([0, 0, 0], 0.04, { color: '#ffffff', k: 0.02 }); return s;
};
P.ghost_hand = () => {
  const s = new Toy({ cell: 0.0115, tris: 4800, ao: 0.4, aoStrength: 1.1 });
  const h = norm([0, 0.91, 0.42]), n = [0, -h[2], h[1]], q = (x, a, u) => [-x, h[1] * a - n[1] * u, h[2] * a - n[2] * u] /* seen from the curled-finger side */, w = (k = 0.012) => ({ color: rise(0, '#ffffff', 0.5, '#f6f0ff'), k });
  // the pointing finger, then the palm, curled fingers, thumb and a frilly cuff
  s.tube([[...q(0, 0.047, 0), 0.047], [...q(0.002, 0.15, 0.006), 0.049], [...q(0.0, 0.29, 0.0), 0.055]], w());
  s.egg(q(-0.07, 0.365, 0.0), [0.135, 0.115, 0.075], { ...w(0.03), axes: [[1, 0, 0], h, n] });
  [[-0.085, 0.235, 0.05], [-0.155, 0.25, 0.047], [-0.212, 0.285, 0.041]].forEach(([x, a, r]) => s.tube([[...q(x, a + 0.09, 0.02), r], [...q(x, a, 0.022), r * 1.05], [...q(x + 0.004, a + 0.005, -0.05), r * 0.95], [...q(x + 0.01, a + 0.07, -0.07), r * 0.85]], w(0.009), 3));
  s.tube([[...q(0.02, 0.41, -0.01), 0.055], [...q(0.11, 0.39, 0.0), 0.052], [...q(0.175, 0.345, 0.0), 0.046]], w(0.025));
  s.rod(q(-0.065, 0.43, 0), q(-0.065, 0.5, 0), 0.075, 0.07, w(0.05));
  const ax = { axes: [[1, 0, 0], h, n] }; s.ring(q(-0.065, 0.505, 0), 0.07, 0.04, { color: '#ff8fc0', ...ax }).ring(q(-0.065, 0.565, 0), 0.072, 0.04, { color: '#b08cff', ...ax }).egg(q(-0.065, 0.575, 0), [0.08, 0.032, 0.08], { color: '#b08cff', ...ax });
  for (const x of [-0.12, -0.07, -0.02]) s.paint(q(x, 0.4, 0.075), [0.0075, 0.045, 0.04], '#c9b6ee', { soft: 0.008 });
  return s;
};

// -------------------------------------------------------------------- hats --
P.crown = () => {
  const s = new Toy({ cell: 0.0125, tris: 3900, ao: 0.35 }), g = rise(0, '#ffb52e', 0.22, '#ffdf5e');
  s.egg([0, 0.07, 0], [0.165, 0.11, 0.165], { color: '#b04fe0' });
  s.fn([0, 0.1, 0], 0.28, (x, y, z) => { const a = atan2(x, z), r = hypot(x, z), q = abs(((a / (2 * PI) * 5) % 1 + 1.5) % 1 - 0.5) * 2, top = 0.0 + 0.12 * pow(1 - q, 1.2); return smax(smax(abs(r - 0.185 - 0.12 * max(0, y + 0.02)) - 0.017, (y - top) * 0.62, 0.02), -y - 0.1, 0.02) * 0.9; }, { color: g, k: 0.008 });
  s.ring([0, 0.022, 0], 0.19, 0.026, { color: '#ffce45', k: 0.006 });
  for (let i = 0; i < 5; i++) { const a = around(5, i), d = [sin(a), 0, cos(a)]; s.ball([d[0] * 0.212, 0.238, d[2] * 0.212], 0.029, { color: '#ffe68a' }); s.egg([d[0] * 0.21, 0.1, d[2] * 0.21], [0.03, 0.018, 0.036], { axes: frame(d), color: ['#ff3f7f', '#35c8ff', '#58dc8a', '#58dc8a', '#35c8ff'][i], k: 0.005 }); const b = a + PI / 5; s.ball([sin(b) * 0.205, 0.068, cos(b) * 0.205], 0.015, { color: '#fffaf0', k: 0.004 }); }
  return s;
};

// --------------------------------------------------------- more creatures --
const heart2 = (x, y) => { x = abs(x); if (y + x > 1) return hypot(x - 0.25, y - 0.75) - 0.35355; const q = 0.5 * max(x + y, 0); return sqrt(min(x * x + (y - 1) ** 2, (x - q) ** 2 + (y - q) ** 2)) * Math.sign(x - y); };
const poly2 = (pts) => (x, y) => { let d = 1e9, s = 1; for (let i = 0, n = pts.length, j = n - 1; i < n; j = i++) { const a = pts[i], b = pts[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)); d = min(d, (wx - ex * h) ** 2 + (wy - ey * h) ** 2); const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); };
P.frog = () => {
  const s = new Toy({ cell: 0.014, tris: 7600, ao: 0.4 }), g = rise(0, '#45b95c', 0.42, '#8fe56a'), o = (k) => ({ color: g, k });
  s.egg([0, 0.17, -0.03], [0.205, 0.17, 0.19], o(0)).egg([0, 0.3, 0.04], [0.2, 0.125, 0.165], o(0.06));
  s.ball([0.105, 0.405, 0.07], 0.072, { ...o(0.035), mirror: true });
  s.egg([0.175, 0.1, -0.03], [0.085, 0.1, 0.14], { ...o(0.025), rot: [0, 0.35, 0], mirror: true });
  s.egg([0.215, 0.028, 0.1], [0.055, 0.028, 0.085], { ...o(0.02), rot: [0, 0.35, 0], mirror: true });
  for (const [x, z] of [[0.2, 0.195], [0.25, 0.185], [0.29, 0.155]]) s.ball([x, 0.026, z], 0.027, { ...o(0.015), mirror: true });
  s.tube([[0.125, 0.22, 0.1, 0.045], [0.14, 0.12, 0.175, 0.036], [0.105, 0.035, 0.205, 0.034]], { ...o(0.025), mirror: true });
  for (const x of [0.065, 0.1, 0.14]) s.ball([x, 0.024, 0.235 - abs(x - 0.1) * 0.4], 0.023, { ...o(0.014), mirror: true });
  s.paint([0, 0.15, 0.17], [0.115, 0.115, 0.1], '#fff6c9', { soft: 0.03 }).paint([0, 0.235, 0.2], [0.14, 0.045, 0.09], '#fff6c9', { soft: 0.03 });
  for (const [x, y, z, r] of [[0.08, 0.33, -0.13, 0.04], [-0.06, 0.25, -0.2, 0.05], [0.1, 0.18, -0.19, 0.035], [-0.14, 0.31, -0.08, 0.03], [0.2, 0.15, -0.08, 0.03], [-0.23, 0.11, -0.07, 0.035], [0.0, 0.43, -0.02, 0.026]]) s.paint([x, y, z], r * 1.2, '#37a457', { soft: 0.014, amount: 0.85 });
  s.ball([0.022, 0.345, 0.202], 0.009, { sub: true, color: '#3a9a50', k: 0.01, mirror: true });
  s.blush(0.145, 0.275, 0.032); return s.face(0.105, 0.415, 0.275, { bum: 0.14, top: 0.02 });
};
P.duck = () => {
  const s = new Toy({ cell: 0.0105, tris: 3900, ao: 0.32 }), y = rise(0, '#ffbf2e', 0.3, '#ffe04f'), o = (k) => ({ color: y, k });
  s.egg([0, 0.12, -0.02], [0.128, 0.108, 0.16], o(0)).egg([0, 0.175, -0.165], [0.05, 0.035, 0.07], { ...o(0.06), rot: [0.75, 0, 0] }).egg([0, 0.14, 0.07], [0.1, 0.1, 0.09], o(0.05));
  s.ball([0, 0.275, 0.065], 0.108, o(0.035));
  s.egg([0.122, 0.135, -0.035], [0.03, 0.058, 0.095], { color: '#ffc93a', rot: [0.35, 0.12, -0.2], k: 0.01, mirror: true });
  s.egg([0, 0.262, 0.175], [0.05, 0.016, 0.05], { color: '#ff8a2e', rot: [-0.22, 0, 0], k: 0.008 }).egg([0, 0.244, 0.165], [0.038, 0.014, 0.04], { color: '#f2701f', rot: [0.12, 0, 0], k: 0.006 });
  s.tube([[0, 0.375, 0.06, 0.02], [0, 0.405, 0.045, 0.016], [0.012, 0.415, 0.015, 0.011]], o(0.02)).tube([[0.01, 0.37, 0.05, 0.018], [0.03, 0.395, 0.03, 0.012]], o(0.015));
  for (const x of [0.055]) s.egg([x, 0.012, 0.085], [0.042, 0.014, 0.055], { color: '#ff8a2e', rot: [0, 0.3, 0], k: 0.008, mirror: true });
  s.blush(0.068, 0.25, 0.022, { color: '#ff8a6a' }); return s.face(0.048, 0.295, 0.26, { bum: 0.11, top: 0.06 });
};
P.butterfly_body = () => {
  const s = new Toy({ cell: 0.0058, tris: 1180, ao: 0.12 }), st = bands(['#6a4fc8', '#ffd45e'], 0.25);
  s.egg([0, 0.028, -0.045], [0.023, 0.023, 0.052], { color: (x, y, z) => st((z + 0.2) * 48) }).egg([0, 0.032, 0.015], [0.025, 0.025, 0.034], { color: '#7d62dc', k: 0.01 }).ball([0, 0.042, 0.055], 0.031, { color: '#8f76ea', k: 0.008 });
  s.tube([[0.01, 0.066, 0.062, 0.0056], [0.024, 0.092, 0.075, 0.005], [0.04, 0.102, 0.092, 0.006]], { color: '#6a4fc8', mirror: true }, 3).ball([0.041, 0.104, 0.094], 0.0115, { color: '#ffd45e', mirror: true });
  s.blush(0.018, 0.034, 0.007); s.face(0.013, 0.046, 0.032, { bum: 0.028 }); return { sculpt: s, extra: { at: [0.012, 0.042, 0.012] } };
};
P.butterfly_wing = () => { // lies flat (xz), hinge along z at the origin, so it flaps by turning about z
  const s = new Toy({ cell: 0.0065, tris: 1480, ao: 0.12 });
  const E = (x, z, cx, cz, a, b, r) => { const c = cos(r), q = sin(r), X = (x - cx) * c + (z - cz) * q, Z = -(x - cx) * q + (z - cz) * c; return ell(X, 0, Z, a, 1, b); };
  const d2 = (x, z) => smin(smin(E(x, z, 0.112, 0.062, 0.115, 0.068, 0.55), E(x, z, 0.082, -0.052, 0.082, 0.056, -0.6), 0.018), E(x, z, 0.02, 0.005, 0.035, 0.03, 0), 0.02);
  const rim = hex('#6a3fd0'), a = hex('#ff7fb8'), b = hex('#ffc04a'), c = hex('#62d8ff'), w = hex('#fff6fb');
  s.fn([0.1, 0, 0], 0.15, (x, y, z) => smax(d2(x + 0.1, z), abs(y) - 0.0095, 0.012), { color: (x, y, z) => {
    let q = mix3(mix3(b, a, sst(0.02, 0.12, x)), c, sst(0.0, -0.03, z) * 0.95); q = mix3(q, w, sst(0.028, 0.021, hypot(x - 0.14, z - 0.085))); q = mix3(q, w, sst(0.02, 0.014, hypot(x - 0.1, z + 0.068))); return mix3(q, rim, sst(-0.017, -0.009, d2(x, z))); } });
  return s;
};
P.bird = () => {
  const s = new Toy({ cell: 0.0085, tris: 2450, ao: 0.22 }), c = rise(0.02, '#f0527f', 0.23, '#ff8fa8'), o = (k) => ({ color: c, k });
  s.egg([0, 0.118, 0], [0.104, 0.1, 0.1], o(0)).egg([0, 0.125, -0.12], [0.038, 0.016, 0.06], { color: '#d94a86', rot: [0.5, 0, 0], k: 0.02, kc: 0.008 });
  s.egg([0.092, 0.105, -0.03], [0.02, 0.036, 0.062], { color: '#d94a86', rot: [0.7, 0.35, -0.2], k: 0.008, mirror: true });
  s.rod([0, 0.122, 0.09], [0, 0.115, 0.132], 0.023, 0.007, { color: '#ffb52e', k: 0.005 });
  for (const [x, r, h] of [[0.004, -0.15, 0.03], [-0.014, 0.55, 0.024]]) s.egg([x, 0.228, -0.005], [0.014, h, 0.014], { ...o(0.01), rot: [-0.2, 0, r] });
  s.egg([0.035, 0.01, 0.025], [0.022, 0.011, 0.034], { color: '#ffb52e', k: 0.008, mirror: true });
  s.paint([0, 0.07, 0.075], [0.066, 0.06, 0.06], '#fff3e2', { soft: 0.018 }); s.blush(0.058, 0.115, 0.016, { color: '#ff5d7f' });
  return s.face(0.04, 0.148, 0.1, { bum: 0.09, top: 0 });
};
P.whale = () => {
  const s = new Toy({ cell: 0.052, tris: 11500, ao: 1.5 });
  const a = hex('#5aa2f2'), b = hex('#8fd0ff'), cr = hex('#fff8ec'), gr = hex('#e3d6f2'), v = hex('#7f8cf0');
  const belly = (x, y, z) => 0.52 + 0.1 * sst(0.4, 1.3, z) - 0.22 * sst(0.1, -1.0, z);
  const c = (x, y, z) => { let q = mix3(a, b, sst(0.4, 1.3, y)); q = mix3(q, v, sst(-0.5, -1.5, z) * 0.6); const l = belly(x, y, z); const w = sst(l + 0.035, l - 0.035, y) * sst(-1.15, -0.95, z); return mix3(q, mix3(cr, gr, sst(0.55, 0.95, cos(x * 21)) * sst(l - 0.06, l - 0.14, y) * 0.9), w); };
  s.egg([0, 0.72, 0.32], [0.76, 0.7, 1.0], { color: c }).tube([[0, 0.68, -0.2, 0.6], [0, 0.66, -0.75, 0.36], [0, 0.82, -1.15, 0.19], [0, 1.0, -1.34, 0.14]], { color: c, k: 0.2, kc: 0.2 });
  const f = { color: (x, y, z) => mix3(a, v, 0.55), k: 0.06 };
  s.egg([0.3, 1.1, -1.43], [0.36, 0.075, 0.2], { ...f, rot: [-0.35, -0.5, 0.3], mirror: true });
  s.egg([0.83, 0.36, 0.42], [0.36, 0.075, 0.2], { ...f, rot: [0.15, 0.45, -0.5], mirror: true, k: 0.05 });
  s.ring([0, 1.395, 0.2], 0.085, 0.04, { color: '#7f8cf0', k: 0.03, rot: [-0.1, 0, 0] });
  for (const [x, z, r] of [[0.3, 0.1, 0.06], [-0.32, 0.25, 0.07], [0.42, -0.2, 0.045], [-0.2, -0.3, 0.05], [0.15, -0.55, 0.05], [-0.42, -0.1, 0.035], [0.22, 0.65, 0.04], [-0.18, 0.75, 0.035]]) { const h = s.hit([x, 4, z], [0, -1, 0]); s.paint(h.p, r, '#e6f6ff', { soft: 0.04 }); }
  s.blush(0.5, 0.66, 0.085); return s.face(0.36, 0.86, 0.6, { bum: 0.8, top: 0.5 });
};
P.dragon = () => {
  const s = new Toy({ cell: 0.018, tris: 11500, ao: 0.55 }), c = rise(0, '#35b59b', 0.75, '#7deec0'), o = (k) => ({ color: c, k }), sp = '#ff8fb8';
  s.egg([0, 0.23, -0.02], [0.225, 0.23, 0.205], o(0)).rod([0, 0.35, 0], [0, 0.48, 0.03], 0.15, 0.14, o(0.08)).egg([0, 0.585, 0.04], [0.25, 0.205, 0.215], o(0.05));
  s.egg([0, 0.505, 0.2], [0.155, 0.1, 0.115], { color: rise(0.42, '#a8f5d4', 0.6, '#8cf0cb'), k: 0.05, kc: 0.04 }).ball([0.045, 0.555, 0.303], 0.014, { sub: true, color: '#35a58a', k: 0.015, mirror: true });
  s.tube([[0.105, 0.745, 0, 0.044], [0.145, 0.815, -0.02, 0.033], [0.158, 0.87, 0.0, 0.016]], { color: rise(0.72, '#ffc94a', 0.86, '#fff0b0'), k: 0.012, mirror: true });
  s.egg([0.272, 0.63, -0.03], [0.09, 0.055, 0.03], { color: sp, rot: [0, 0.5, 0.55], k: 0.02, kc: 0.012, mirror: true });
  const st = (x, y) => mix3(hex('#fff3bf'), hex('#ffd98a'), sst(0.75, 0.98, abs(sin((y + x * x * 1.5) * 62))));
  s.egg([0, 0.22, 0.045], [0.155, 0.185, 0.16], { color: st, k: 0.01 });
  s.egg([0.19, 0.11, 0.05], [0.105, 0.11, 0.135], { ...o(0.025), mirror: true }).egg([0.205, 0.04, 0.175], [0.075, 0.045, 0.095], { ...o(0.02), rot: [0, 0.25, 0], mirror: true });
  for (const [x, z] of [[0.165, 0.268], [0.215, 0.272], [0.262, 0.252]]) s.ball([x, 0.032, z], 0.023, { color: '#fff3d0', k: 0.008, mirror: true });
  s.tube([[0.175, 0.35, 0.08, 0.055], [0.215, 0.27, 0.16, 0.046], [0.145, 0.245, 0.225, 0.044]], { ...o(0.02), mirror: true });
  s.tube([[0, 0.14, -0.14, 0.14], [0.1, 0.1, -0.33, 0.1], [0.3, 0.075, -0.37, 0.07], [0.45, 0.085, -0.24, 0.05], [0.47, 0.14, -0.1, 0.034]], o(0.05));
  s.egg([0.47, 0.205, -0.07], [0.065, 0.075, 0.028], { color: sp, rot: [0.2, -0.3, 0], k: 0.015, kc: 0.01 });
  for (const [y, z, r, ny, nz] of [[0.76, -0.02, 0.05, 1, -0.2], [0.7, -0.125, 0.058, 0.8, -0.7], [0.585, -0.165, 0.052, 0.35, -1], [0.43, -0.135, 0.05, 0.4, -1], [0.31, -0.205, 0.058, 0.4, -1], [0.19, -0.255, 0.052, 0.6, -0.8]]) { const d = norm([0, ny, nz]); s.rod([0, y, z], add([0, y, z], d, r * 1.5), r * 0.72, r * 0.2, { color: sp }); }
  for (const [x, y, z, r] of [[0.16, 0.36, -0.12, 0.03], [-0.17, 0.3, -0.12, 0.036], [0.2, 0.2, -0.12, 0.028], [-0.12, 0.69, -0.08, 0.03], [0.15, 0.66, -0.12, 0.034], [-0.23, 0.17, 0, 0.03]]) s.paint([x, y, z], r * 1.25, '#2aa58c', { soft: 0.016, amount: 0.8 });
  s.blush(0.18, 0.535, 0.038); s.face(0.112, 0.615, 0.47, { bum: 0.25, top: 0.03 }); return { sculpt: s, extra: { at: [0.1, 0.4, -0.15] } };
};
P.dragon_wing = () => { // spreads in the xy plane, hinge (vertical) at the origin
  const s = new Toy({ cell: 0.0125, tris: 2450, ao: 0.22 }), B = [0.14, 0.23], T = [[0.44, 0.24], [0.385, 0.03], [0.2, -0.085]];
  const d = poly2([[0, -0.03], [0, 0.05], [0.13, 0.235], [0.2, 0.25], [0.43, 0.245], [0.375, 0.17], [0.34, 0.11], [0.385, 0.03], [0.3, 0.025], [0.235, -0.01], [0.195, -0.085], [0.12, -0.02]]);
  s.fn([0.22, 0.08, 0], 0.3, (x, y, z) => smax(d(x + 0.22, y + 0.08) - 0.012, abs(z) - 0.013, 0.015), { color: (x, y) => mix3(hex('#ffb3d0'), hex('#ff8a6a'), sst(0.05, 0.42, x)) });
  const o = { color: '#3fc2a2', k: 0.008 }; s.tube([[-0.01, 0.0, 0, 0.032], [0.06, 0.13, 0, 0.027], [...B, 0, 0.026]], o); T.forEach(([x, y], i) => s.tube([[...B, 0, 0.022], [(B[0] + x) / 2 + (i ? 0.02 : 0), (B[1] + y) / 2 + 0.018, 0, 0.018], [x, y, 0, 0.012]], o)); s.egg([0.135, 0.265, 0], [0.018, 0.034, 0.018], { color: '#fff3d0', k: 0.008 }); return s;
};
P.egg = () => {
  const s = new Toy({ cell: 0.019, tris: 3900, ao: 0.45 });
  s.fn([0, 0.35, 0], 0.36, (x, y, z) => { const k = 1 - 0.26 * (y / 0.35) - 0.06 * (y / 0.35) ** 2, w = 0.268 * k; return ell(x, y, z, w, 0.35, w) * 0.95; }, { color: rise(0, '#8fe3cf', 0.65, '#e4fff0') });
  const C = ['#ff8fc0', '#b08cff', '#ffcf5a', '#ff9d7a', '#58c4ff'];
  for (let i = 0; i < 19; i++) { const d = fib(i, 19), h = s.hit(add([0, 0.34, 0], d, 1), d.map(v => -v)); const r = 0.034 + 0.03 * rnd(i + 4); s.stick(h, [r, 0.018, r * 1.1], { color: C[i % 5], k: 0.022, kc: 0.013 }); } return s;
};
P.ufo = () => {
  const s = new Toy({ cell: 0.0305, tris: 8700, ao: 0.9 });
  s.egg([0, 0.33, 0], [0.8, 0.185, 0.8], { color: rise(0.2, '#8f7bf0', 0.5, '#c9b8ff') });
  s.egg([0, 0.24, 0], [0.48, 0.16, 0.48], { color: '#58d8c8', k: 0.02 });
  s.ring([0, 0.325, 0], 0.765, 0.052, { color: '#ffd45e' });
  s.cyl([0, 0.5, 0], 0.4, 0.07, 0.05, { color: '#eee6ff', k: 0.06, kc: 0.02 });
  s.egg([0, 0.62, 0], [0.31, 0.2, 0.31], { sub: true, color: '#5a3aa8', k: 0.03, kc: 0.02 }).ring([0, 0.57, 0], 0.355, 0.052, { color: '#ff7fb8' });
  for (let i = 0; i < 10; i++) { const a = around(10, i, 0.5); s.ball([cos(a) * 0.595, 0.455, sin(a) * 0.595], 0.074, { color: CANDY[i % 5] }); s.egg([cos(a) * 0.6, 0.205, sin(a) * 0.6], [0.04, 0.03, 0.04], { color: '#fff3b0' }); }
  for (let i = 0; i < 3; i++) { const a = around(3, i, 0.25); s.rod([cos(a) * 0.36, 0.16, sin(a) * 0.36], [cos(a) * 0.46, 0.06, sin(a) * 0.46], 0.035, 0.035, { color: '#c9b8ff' }).egg([cos(a) * 0.475, 0.035, sin(a) * 0.475], [0.075, 0.037, 0.075], { color: '#ff7fb8' }); }
  s.cyl([0, 0.085, 0], 0.17, 0.03, 0.02, { color: '#fff08a' });
  s.anchor('mouth', [0, 0.3, 9], [0, 0, -1]).anchor('bum', [0, 0.24, -9], [0, 0, 1]); return { sculpt: s, extra: { seat: [0, 0.46, 0] } };
};
P.alien = () => {
  const s = new Toy({ cell: 0.0155, tris: 5800, ao: 0.45 }), c = rise(0, '#6cc83f', 0.5, '#b6f26a'), o = (k) => ({ color: c, k });
  s.egg([0, 0.08, 0], [0.19, 0.12, 0.15], o(0)).egg([0, 0.315, 0], [0.295, 0.205, 0.23], o(0.07)).egg([0, 0.4, -0.01], [0.21, 0.145, 0.18], o(0.08));
  s.tube([[0.1, 0.5, 0, 0.026], [0.135, 0.565, 0, 0.019], [0.185, 0.6, 0.01, 0.019]], { ...o(0.03), mirror: true }).ball([0.2, 0.61, 0.01], 0.042, { color: '#ff7fb8', mirror: true });
  s.tube([[0.15, 0.1, 0.05, 0.045], [0.215, 0.185, 0.12, 0.038], [0.245, 0.205, 0.215, 0.038]], { ...o(0.03), mirror: true }); for (const [x, z] of [[0.215, 0.262], [0.255, 0.262], [0.29, 0.235]]) s.ball([x, 0.19, z], 0.027, { ...o(0.015), mirror: true });
  for (const [x, y, z, r] of [[0.2, 0.42, -0.1, 0.04], [-0.16, 0.48, -0.06, 0.035], [0.05, 0.42, -0.2, 0.05], [-0.14, 0.32, -0.2, 0.045], [-0.26, 0.34, -0.06, 0.03]]) s.paint([x, y, z], r * 1.2, '#5cb83a', { soft: 0.018, amount: 0.8 });
  s.blush(0.195, 0.255, 0.038); s.anchor('eyeM', [0, 0.455, 9], [0, 0, -1]); return s.face(0.135, 0.345, 0.225, { bum: 0.1, top: 0 });
};

// ----------------------------------------------------------- more scenery --
P.bush = () => {
  const s = new Toy({ cell: 0.022, tris: 3900, ao: 0.6 });
  const puff = (x, y, z, r, a, b) => s.ball([x, y, z], r, { color: rise(y - r, a, y + r * 0.8, b), k: 0.04, kc: 0.03 });
  puff(0, 0.26, 0, 0.27, '#2f9f6a', '#74d982'); puff(0.25, 0.17, 0.04, 0.19, '#2a9d86', '#63d6b4'); puff(-0.25, 0.18, 0.03, 0.2, '#45b056', '#a0e574'); puff(0.1, 0.14, 0.2, 0.17, '#45b056', '#a0e574'); puff(-0.1, 0.14, 0.2, 0.16, '#2f9f6a', '#74d982'); puff(0.08, 0.16, -0.2, 0.18, '#2a9d86', '#63d6b4'); puff(0.12, 0.38, -0.02, 0.17, '#45b056', '#a0e574'); puff(-0.13, 0.38, 0.02, 0.15, '#2a9d86', '#63d6b4');
  s.fn([0, -0.5, 0], 0.5, (x, y, z) => y - 0.5, { sub: true, color: '#2f9f6a', k: 0.03 });
  for (const [x, y, z] of [[0.0, 0.36, 1], [-0.28, 0.26, 1], [0.27, 0.22, 1], [0.12, 0.16, 1], [-0.14, 0.14, 1], [0.16, 0.45, 1], [0.05, 0.3, -1], [-0.2, 0.3, -1], [0.25, 0.28, -1]]) { const h = s.hit([x, y, z * 3], [0, 0, -z]); if (h) s.ball(h.p, 0.034, { color: '#ff7fb0', k: 0.006 }); } return s;
};
P.castle = () => {
  const s = new Toy({ cell: 0.067, tris: 29000, ao: 1.4 });
  const PK = ['#ff7fb4', '#ffa8cf'], VI = ['#8f6cf0', '#bba0ff'], TE = ['#35b8b4', '#7fe6d4'], wall = (h) => rise(0, '#e6d2f5', h * 0.7, '#fff6fa'), gold = '#ffcb45';
  const tower = (x, z, r, h, H, col, win = []) => {
    s.cyl([x, h / 2, z], r, h / 2, 0.05, { color: wall(h), k: 0.03 });
    const R = r + 0.17, l = R / H, q = 1 / sqrt(1 + l * l); s.fn([x, h + H / 2, z], H / 2 + R * 0.5, (a, b, c) => { const y = b + H / 2, t = y / H, w = R * (1 - t) * (1 - 0.35 * t * (1 - t)) + 0.03; return smax((hypot(a, c) - w) * q, -y, 0.13); }, { color: rise(h, col[0], h + H, col[1]), k: 0.01 });
    s.ball([x, h + H + 0.02, z], 0.105, { color: gold, k: 0.02 });
    for (const [wy, a = 0, sc = 1] of win) { const d = [sin(a), 0, cos(a)], p = [x + d[0] * r, wy, z + d[2] * r], ax = [[d[2], 0, -d[0]], d, [0, 1, 0]]; s.egg(p, [0.17 * sc, 0.06, 0.26 * sc], { axes: ax, color: gold, kc: 0.035 }); s.egg(add(p, d, 0.045), [0.115 * sc, 0.045, 0.2 * sc], { axes: ax, color: '#5a3f9e', kc: 0.035 }); }
  };
  s.egg([0, 0, 0], [2.0, 0.28, 1.7], { color: '#8fdc84' });
  tower(0, -0.35, 0.72, 3.3, 1.35, VI, [[2.85, 0.35], [2.85, -0.35]]);
  tower(0.95, -0.2, 0.4, 2.75, 1.05, TE, [[2.2, 0.3]]); tower(-0.98, -0.25, 0.42, 3.15, 1.05, PK, [[2.6, -0.3], [1.9, -0.3]]);
  tower(-0.5, -0.95, 0.34, 3.7, 1.0, TE, [[3.25]]); tower(0.55, -0.95, 0.32, 3.4, 0.95, PK, [[3.0, 0.2]]);
  tower(1.5, 0.3, 0.38, 1.75, 0.95, VI, [[1.25, 0.35]]); tower(-1.5, 0.3, 0.38, 1.5, 0.95, TE, [[1.0, -0.35]]);
  // the one with the face
  s.cyl([0, 1.15, 0.75], 0.78, 1.15, 0.08, { color: wall(2.3) }); s.ring([0, 2.28, 0.75], 0.79, 0.12, { color: '#ffe3f0', k: 0.03 });
  for (let i = 0; i < 10; i++) { const a = around(10, i, 0.5); s.box([sin(a) * 0.78, 2.42, 0.75 + cos(a) * 0.78], [0.12, 0.15, 0.12], 0.05, { color: '#fff3f8', rot: [0, a, 0], k: 0.02 }); }
  s.fn([0, 2.75, 0.75], 0.75, (x, y, z) => { const t = y + 0.45, w = 0.62 * (1 - t / 0.95) + 0.03; return smax((hypot(x, z) - w) * 0.83, -t, 0.13); }, { color: rise(2.3, PK[0], 3.2, PK[1]), k: 0.01 }).ball([0, 3.27, 0.75], 0.1, { color: gold });
  // walls, door, little flags of gold
  for (const sd of [1, -1]) { s.box([sd * 1.08, 0.5, 0.5], [0.42, 0.5, 0.14], 0.05, { color: wall(1.2), rot: [0, sd * 0.35, 0] }); for (let i = 0; i < 3; i++) s.box([sd * (0.84 + i * 0.24), 1.04, 0.58 - i * 0.09], [0.075, 0.1, 0.12], 0.04, { color: '#fff3f8', rot: [0, sd * 0.35, 0], k: 0.02 }); }
  s.egg([0, 0.5, 1.5], [0.4, 0.6, 0.09], { color: gold }).egg([0, 0.47, 1.545], [0.31, 0.5, 0.09], { color: (x, y) => mix3(hex('#9a6cf0'), hex('#6f46c8'), sst(0.6, 0.95, cos(x * 42))) }).ball([0.14, 0.45, 1.64], 0.05, { color: gold });
  s.fn([0, -1, 0], 1, (x, y, z) => y - 1, { sub: true, color: '#7fd07a', k: 0.16, kc: 0.05 });
  for (const x of [0.45, -0.45]) { const h = s.hit([x, 1.5, 9], [0, 0, -1]); s.paint(h.p, [0.13, 0.1, 0.2], '#ff9dc0', { soft: 0.1, amount: 0.8 }); }
  return s.face(0.27, 1.8, 1.42);
};
P.rock = () => {
  const s = new Toy({ cell: 0.0155, tris: 2450, ao: 0.35 }), c = rise(0, '#8d86b5', 0.28, '#c3bddc');
  s.egg([0, 0.12, 0], [0.24, 0.17, 0.19], { color: c }).egg([0.12, 0.1, 0.08], [0.13, 0.11, 0.12], { color: c, k: 0.04 }).egg([-0.13, 0.08, 0.07], [0.12, 0.1, 0.1], { color: c, k: 0.03 }).box([-0.03, 0.17, -0.03], [0.14, 0.1, 0.12], 0.05, { color: c, k: 0.06, rot: [0.15, 0.4, 0.12] });
  const line = (x, z) => 0.225 + 0.022 * sin(x * 24 + 1) + 0.02 * cos(z * 27 + x * 9);
  for (const [x, z, r] of [[-0.03, -0.02, 0.1], [0.07, 0.04, 0.07], [-0.11, 0.05, 0.065], [0.0, 0.1, 0.05], [0.13, -0.03, 0.05]]) { const h = s.hit([x, 2, z], [0, -1, 0]); s.stick(h, [r, 0.03, r], { color: c, k: 0.03 }, 0.004); }
  const rk = c, g1 = hex('#57b858'), g2 = hex('#9be676'); for (const p of s.prims) p.cf = (x, y, z) => mix3(rk(x, y, z), mix3(g1, g2, sst(0.2, 0.33, y)), sst(-0.012, 0.012, y - line(x, z)));
  s.fn([0, -0.3, 0], 0.4, (x, y) => y - 0.3, { sub: true, color: '#8d86b5', k: 0.02 }); return s;
};
P.lilypad = () => {
  const s = new Toy({ cell: 0.0115, tris: 3900, ao: 0.22, aoStrength: 0.6 });
  s.fn([0, 0.02, 0], 0.27, (x, y, z) => { const r = hypot(x, z), a = atan2(x, z) - 0.6, Y = y - 0.02 * sst(0.17, 0.25, r); const n = 0.045 * r / 0.25 + 0.012 - abs(sin(a / 2)) * r * 2 * 0.9; return smax(smax(r - 0.25, abs(Y) - 0.014, 0.014), cos(a) > 0 ? n : -1, 0.02) * 0.9; }, { color: (x, y, z) => { const r = hypot(x, z), a = atan2(x, z) - 0.6; return mix3(mix3(hex('#4fc46a'), hex('#8fe27a'), sst(0.02, 0.2, r)), hex('#3aa860'), max(sst(0.9, 0.99, abs(cos(a * 4.5))) * sst(0.23, 0.19, r), sst(0.225, 0.24, r)) * 0.8); } });
  const c = [-0.055, 0.045, -0.03];
  for (const [n, R, e, l, w, cl, off] of [[7, 0.055, 0.4, 0.072, 0.042, ['#ff5fa2', '#ffa6cf'], 0], [6, 0.032, 0.88, 0.068, 0.036, ['#ff7db3', '#ffc9e2'], 0.5]]) for (let i = 0; i < n; i++) { const a = around(n, i, off), d = [cos(a) * cos(e), sin(e), sin(a) * cos(e)], u = [-cos(a) * sin(e), cos(e), -sin(a) * sin(e)]; s.egg(add(add(c, [cos(a), 0, sin(a)], R), d, l * 0.7), [l, 0.015, w], { axes: [d, u, cross(d, u)], color: (x, y, z) => mix3(hex(cl[0]), hex(cl[1]), sst(0.05, 0.12, hypot(x - c[0], y - c[1], z - c[2]))), k: 0.005 }); }
  s.ball([c[0], 0.082, c[2]], 0.034, { color: '#ffd045' }); return s;
};

// --------------------------------------------------------------- more hats --
P.partyhat = () => {
  const s = new Toy({ cell: 0.0115, tris: 3900, ao: 0.32 }), b = bands(['#ff6fa8', '#ffe066', '#58c4ff', '#fffaf5'], 0.16);
  s.fn([0, 0.2, 0], 0.28, (x, y, z) => { const t = (y + 0.2) / 0.42; return smax((hypot(x, z) - lerp(0.178, 0.015, t)) * 0.92, -y - 0.2, 0.02); }, { color: (x, y, z) => b(atan2(z, x) / (2 * PI) * 4 + y * 9 + 8) });
  s.ball([0, 0.42, 0], 0.04, { color: '#fff3f8' }); for (let i = 0; i < 14; i++) s.ball(add([0, 0.425, 0], fib(i, 14), 0.036), 0.024, { color: i % 2 ? '#ff8fc0' : '#ffd0e4', k: 0.006 });
  for (let i = 0; i < 14; i++) { const a = around(14, i); s.ball([cos(a) * 0.176, 0.018, sin(a) * 0.176], 0.029, { color: i % 2 ? '#b08cff' : '#d6c2ff', k: 0.006 }); } return s;
};
P.tophat = () => {
  const s = new Toy({ cell: 0.0145, tris: 3800, ao: 0.35 }), c = rise(0, '#4a2f8a', 0.35, '#7350c4');
  s.fn([0, 0.02, 0], 0.33, (x, y, z) => { const r = hypot(x, z); return smax(r - 0.29, abs(y - 1.2 * max(0, r - 0.2) ** 1.5 * (0.4 + 0.6 * (x / (r + 1e-6)) ** 2)) - 0.017, 0.02) * 0.9; }, { color: c });
  s.fn([0, 0.19, 0], 0.28, (x, y, z) => smax((hypot(x, z) - (0.172 + 0.04 * sst(-0.1, 0.18, y))) * 0.97, abs(y) - 0.17, 0.035), { color: c, k: 0.02 });
  s.fn([0, 0.075, 0], 0.22, (x, y, z) => smax(hypot(x, z) - 0.187, abs(y) - 0.04, 0.015), { color: '#ff7fb4' });
  const p = [0.0, 0.085, 0.19]; s.egg([0.045, p[1], p[2]], [0.045, 0.034, 0.022], { color: '#ffd45e', rot: [0, 0.2, 0.25], mirror: true }).ball([0, p[1], 0.2], 0.022, { color: '#fff0a8' }); return s;
};
const blossom = (s, p, n, r, col, mid = '#ffe066', off = 0) => { const F = frame(n); for (let i = 0; i < 5; i++) { const a = around(5, i, off), d = add(F[0].map(v => v * cos(a)), F[2], sin(a)); s.egg(add(p, d, r * 0.62), [r * 0.5, r * 0.28, r * 0.42], { axes: [d, F[1], cross(d, F[1])], color: col, k: r * 0.06 }); } s.egg(add(p, n, r * 0.18), [r * 0.32, r * 0.25, r * 0.32], { axes: F, color: mid, k: r * 0.06 }); };
P.wreath = () => {
  const s = new Toy({ cell: 0.0112, tris: 3950, ao: 0.28, crease: 0.7 }); s.ring([0, 0.035, 0], 0.2, 0.026, { color: '#4fb85e' });
  const C = ['#ff7fb4', '#fffafd', '#ffc24a', '#b08cff', '#ff9d7a', '#7fd0ff'];
  for (let i = 0; i < 9; i++) { const a = around(9, i, 0.25), n = norm([cos(a), 0.75, sin(a)]); blossom(s, [cos(a) * 0.215, 0.06, sin(a) * 0.215], n, i % 2 ? 0.056 : 0.068, C[i % 6], i % 6 === 2 ? '#ff7a5a' : '#ffe066', i * 0.3); const b = a + PI / 9; for (const q of [1, -1]) s.egg([cos(b) * (0.2 + q * 0.04), 0.045 + (q < 0 ? 0.02 : 0), sin(b) * (0.2 + q * 0.04)], [0.05, 0.013, 0.025], { color: q > 0 ? '#6fd470' : '#48b060', rot: [0, -b, q * 0.5], k: 0.006 }); } return s;
};
const star3 = (s, p, n, r, col, t = 0.012, sp = 0) => { const F = spin(frame(n), sp); for (let i = 0; i < 5; i++) { const a = around(5, i, 0.25), d = add(F[0].map(v => v * cos(a)), F[2], sin(a)); s.egg(add(p, d, r * 0.42), [r * 0.55, t, r * 0.27], { axes: [d, F[1], cross(d, F[1])], color: col, kc: 0.008 }); } };
P.nightcap = () => {
  const s = new Toy({ cell: 0.0135, tris: 3950, ao: 0.38 }), c = rise(0.02, '#7fb0f5', 0.4, '#b5dbff');
  s.tube([[0, 0.06, 0, 0.19], [0.01, 0.17, -0.01, 0.165], [0.06, 0.29, -0.02, 0.125], [0.17, 0.33, -0.02, 0.088], [0.265, 0.25, 0, 0.06], [0.295, 0.13, 0.02, 0.035]], { color: c }, 5);
  for (const [x, y, sp, r] of [[-0.07, 0.17, 0.2, 0.058], [0.085, 0.185, 0.6, 0.05], [0.02, 0.305, 0.1, 0.046], [0.185, 0.335, 0.4, 0.046]]) for (const z of [1, -1]) { if (!r) continue; const h = s.hit([x, y, 2 * z], [0, 0, -z]); if (h) star3(s, h.p, h.n, r, '#ffe27a', 0.014, sp); }
  for (let i = 0; i < 16; i++) { const a = around(16, i); s.ball([cos(a) * 0.183, 0.035 + 0.006 * (i % 2), sin(a) * 0.183], 0.045, { color: '#fffaff', k: 0.02 }); }
  s.fn([0, -0.25, 0], 0.3, (x, y) => y - 0.245, { sub: true, color: '#fffaff', k: 0.01 });
  for (let i = 0; i < 12; i++) s.ball(add([0.298, 0.085, 0.022], fib(i, 12), 0.032), 0.032, { color: '#fff5fb', k: 0.008 }); return s;
};
P.propeller = () => {
  const s = new Toy({ cell: 0.0115, tris: 3900, ao: 0.32 }), b = bands(['#ff5d7f', '#ffd84d', '#58c4ff', '#6fdc8c', '#b08cff', '#ff9d4d'], 0.1);
  s.fn([0, 0, 0], 0.24, (x, y, z) => smax(ell(x, y, z, 0.205, 0.17, 0.205), -y, 0.015), { color: (x, y, z) => b(atan2(z, x) / (2 * PI) * 6 + 6.5) });
  s.fn([0, 0.02, 0.1], 0.3, (x, y, z) => { const Z = z + 0.1; return smax(ell(x, y, Z - 0.1, 0.17, 0.022, 0.2), 0.05 - Z, 0.02); }, { color: '#ff5d7f', k: 0.01 });
  s.ring([0, 0.012, 0], 0.203, 0.017, { color: '#fff3f8' }).ball([0, 0.175, 0], 0.032, { color: '#fffaf5' }).rod([0, 0.17, 0], [0, 0.25, 0], 0.015, 0.015, { color: '#ffcb45' });
  for (const q of [1, -1]) s.egg([q * 0.105, 0.258, 0], [0.11, 0.018, 0.047], { color: q > 0 ? '#ff5d7f' : '#58c4ff', rot: [q * 0.4, 0, 0], k: 0.006 }); s.ball([0, 0.262, 0], 0.03, { color: '#ffe066' }); return s;
};
P.chef = () => {
  const s = new Toy({ cell: 0.0138, tris: 3800, ao: 0.4, aoStrength: 1 }), w = { color: rise(0.1, '#f3ecff', 0.35, '#ffffff') };
  s.fn([0, 0.075, 0], 0.22, (x, y, z) => smax(hypot(x, z) - 0.182 - 0.02 * y - 0.0045 * cos(atan2(z, x) * 18), abs(y) - 0.075, 0.018) * 0.95, { color: '#fffdff' });
  s.ball([0, 0.26, 0], 0.17, { ...w, k: 0.03 }); for (let i = 0; i < 7; i++) { const a = around(7, i, 0.25); s.ball([cos(a) * 0.155, 0.24 + 0.012 * (i % 2), sin(a) * 0.155], 0.105, { ...w, k: 0.018 }); } for (let i = 0; i < 4; i++) { const a = around(4, i); s.ball([cos(a) * 0.08, 0.34, sin(a) * 0.08], 0.1, { ...w, k: 0.018 }); }
  return s;
};
P.pirate = () => {
  const s = new Toy({ cell: 0.0132, tris: 3900, ao: 0.4 }), c = rise(0, '#2f2858', 0.3, '#51489a');
  s.fn([0, 0, 0], 0.26, (x, y, z) => smax(ell(x, y, z, 0.2, 0.2, 0.185), -y, 0.02), { color: c });
  const top = (x) => 0.075 + 0.2 * Math.exp(-((x / 0.17) ** 2)) + 0.05 * sst(0.2, 0.33, abs(x)), zc = (x) => 0.205 * pow(max(0, 1 - (x / 0.318) ** 2), 0.6);
  s.fn([0, 0.13, 0], 0.4, (x, y, z) => { const Y = y + 0.13, t = zc(x) + 0.12 * Y * 0.5; return smax(smax((abs(abs(z) - t) - 0.02) * 0.62, (Y - top(x)) * 0.6, 0.025), max(-Y, abs(x) - 0.33), 0.02); }, { color: '#3b3370', k: 0.015 });
  for (const q of [1, -1]) s.tube(Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * 0.325, y = top(x); return [x, y, q * (zc(x) + 0.06 * y), 0.02]; }), { color: '#ffcb45' }, 2);
  // the friendliest skull on the seven seas
  const h = s.hit([0, 0.15, 3], [0, 0, -1]), F = frame(h.n), at = (x, y, o) => add(add(add(h.p, F[0], x), F[2], y), F[1], o);
  s.egg(at(0, 0.008, 0), [0.066, 0.022, 0.056], { axes: F, color: '#fffaf5' }).egg(at(0, -0.045, 0), [0.036, 0.02, 0.026], { axes: F, color: '#fffaf5' });
  for (const q of [1, -1]) { s.paint(at(q * 0.029, 0.004, 0.02), [0.0155, 0.02, 0.03], '#3b3370', { soft: 0.008 }); s.paint(at(q * 0.05, -0.024, 0.015), 0.01, '#ff9dc0', { soft: 0.01 }); } return s;
};
P.sunglasses = () => {
  const s = Object.assign(new Toy({ cell: 0.0085, tris: 3900, ao: 0.2 }), { size: 0.9 }), q = 0.195, H = (x, y) => heart2(x / q, (y + 0.105) / q) * q;
  s.fn([0.13, 0, 0], 0.17, (x, y, z) => smax(H(x, y) - 0.018, abs(z + x * x * 1.2) - 0.02, 0.016) * 0.95, { color: rise(-0.1, '#ff3f8f', 0.1, '#ff7fb8'), mirror: true });
  s.fn([0.13, 0, 0.012], 0.15, (x, y, z) => smax(H(x, y) + 0.012, abs(z + x * x * 1.2) - 0.017, 0.01) * 0.95, { color: (x, y) => mix3(hex('#2a1840'), hex('#6a3f9a'), sst(-0.05, 0.12, y + x * 0.25)), mirror: true, k: 0.003 });
  s.tube([[-0.03, 0.045, -0.004, 0.017], [0, 0.055, 0.004, 0.016], [0.03, 0.045, -0.004, 0.017]], { color: '#ff5da0' }); s.tube([[0.245, 0.045, -0.016, 0.018], [0.262, 0.045, -0.05, 0.015], [0.262, 0.04, -0.2, 0.014], [0.255, 0.005, -0.27, 0.017]], { color: '#ff5da0', mirror: true });
  s.paint([0.09, 0.055, 0.03], [0.012, 0.026, 0.03], '#cbb0f0', { rot: [0, 0, -0.6], soft: 0.012 }).paint([-0.17, 0.055, 0.03], [0.012, 0.026, 0.03], '#cbb0f0', { rot: [0, 0, -0.6], soft: 0.012 }); return s;
};

// --------------------------------------------------------------------- bed --
P.pillow = () => {
  const s = new Toy({ cell: 0.019, tris: 1480, ao: 0.45 }), w = hex('#fff6fb'), p = hex('#ff9cc4');
  s.fn([0, 0.13, 0], 0.45, (x, y, z) => { const ex = abs(x) / 0.35, ez = abs(z) / 0.23, pin = 1 - 0.07 * (1 - min(1, ez)) ** 0 * 0, cx = 0.335 - 0.028 * (1 - ez * ez), cz = 0.22 - 0.022 * (1 - ex * ex), d2 = smax(abs(x) - cx, abs(z) - cz, 0.06), h = 0.135 * pow(clamp(-d2 / 0.2 + 0.02), 0.5); return min(max(d2, abs(y) - h) * 0.75, hypot(max(d2 + 0.004, 0), y) - 0.015) ; }, { color: (x, y, z) => mix3(w, p, sst(0.02, 0.012, abs(y - 0.13)) * sst(-0.03, -0.01, smax(abs(x) - 0.325, abs(z) - 0.21, 0.06))) }); return s;
};
P.blanket = () => {
  const s = new Toy({ cell: 0.023, tris: 5800, ao: 0.7 }), C = ['#ffb3d0', '#fff0b8', '#b8e6ff', '#cfc0ff', '#c2f2cc', '#ffd2b0'].map(hex), hem = hex('#fffafd'), seam = hex('#fff6fb');
  const uv = (x, y, z) => [atan2(x, y + 0.26) / 1.107 * 2.5 + 10.5, atan2(z, y + 0.3) / 1.14 * 3 + 10];
  s.fn([0, 0, 0], 0.75, (x, y, z) => { const [u, v] = uv(x, y, z), puff = pow(abs(sin(u * PI) * sin(v * PI)), 0.5), a = atan2(z, x), e = ell(x, y, z * (1 + 0.1 * z), 0.515, 0.6, 0.63) - 0.034 * puff, r = hypot(x / 0.53, z / 0.655), hemw = 0.055 + 0.022 * cos(a * 22); const h = max(abs(r - 1 + 0.05) * 0.56 - hemw * sst(0.16, 0.0, y) - 0.012, y - 0.09); return smax(smin(e, h * 0.7, 0.03), -y, 0.02); }, { color: (x, y, z) => {
    if (y < 0.085) return mix3(hem, hex('#ffcfe2'), sst(-0.2, -0.9, cos(atan2(z, x) * 22)) * 0.7);
    const [u, v] = uv(x, y, z), i = floor(u), j = floor(v), e = min(abs(u - round(u)), abs(v - round(v))); return mix3(seam, C[(((i * 2 + j * 3 + (i * j) % 2) % 6) + 6) % 6], sst(0.03, 0.11, e)); } });
  return s;
};
