// A tiny clay studio. Shapes are signed distance functions, (x,y,z) -> distance,
// each carrying an axis-aligned bounding box in `.bb`. A Sculpt blends them together
// softly, and mesh() turns the result into smooth triangles with baked colour and
// ambient occlusion.

const { min, max, abs, sqrt, sin, cos, PI, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const shape = (f, bb) => { f.bb = bb; return f; };

// ---- primitives -------------------------------------------------------------
export const sphere = (r) => shape((x, y, z) => sqrt(x * x + y * y + z * z) - r, [-r, -r, -r, r, r, r]);

export const ellipsoid = (a, b, c) => shape((x, y, z) => {
  const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
}, [-a, -b, -c, a, b, c]);

// half sizes, r = corner radius (included in the half size)
export const box = (a, b, c, r = 0.05) => shape((x, y, z) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
}, [-a, -b, -c, a, b, c]);

// a round cone from point A (radius ra) to point B (radius rb)
export const limb = (A, B, ra, rb = ra) => {
  const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2];
  const l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return shape((x, y, z) => {
    const px = x - A[0], py = y - A[1], pz = z - A[2];
    const yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const cx = px * l2 - bx * yy, cy = py * l2 - by * yy, cz = pz * l2 - bz * yy;
    const x2 = cx * cx + cy * cy + cz * cz, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - ra;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
  }, [min(A[0] - ra, B[0] - rb), min(A[1] - ra, B[1] - rb), min(A[2] - ra, B[2] - rb),
    max(A[0] + ra, B[0] + rb), max(A[1] + ra, B[1] + rb), max(A[2] + ra, B[2] + rb)]);
};

// a soft tube through points; radius is a number or t -> radius (t from 0 to 1)
export const tube = (pts, radius, seg = 14, closed = false) => {
  const R = typeof radius === 'function' ? radius : () => radius;
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  const P = [], spans = closed ? n : n - 1;
  for (let i = 0; i <= seg; i++) {
    const u = (i / seg) * spans, k = min(Math.floor(u), spans - 1), t = u - k;
    const a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2);
    P.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  const L = [];
  for (let i = 0; i < seg; i++) L.push(limb(P[i], P[i + 1], max(R(i / seg), 1e-3), max(R((i + 1) / seg), 1e-3)));
  const bb = L.reduce((b, l) => uniBB(b, l.bb), null);
  return shape((x, y, z) => { let d = 1e9; for (const l of L) { const e = l(x, y, z); if (e < d) d = e; } return d; }, bb);
};

// ring lying flat (axis = y)
export const torus = (R, r) => shape((x, y, z) => hypot(hypot(x, z) - R, y) - r, [-R - r, -r, -R - r, R + r, r, R + r]);

// upright cylinder / cone, half height h, bottom radius r1, top radius r2, edge rounding e
export const cone = (h, r1, r2 = r1, e = 0.04) => {
  const R1 = max(r1 - e, 1e-3), R2 = max(r2 - e, 1e-3), H = max(h - e, 1e-3);
  const kx = R2 - R1, ky = 2 * H, kk = kx * kx + ky * ky, m = max(r1, r2);
  return shape((x, y, z) => {
    const q = hypot(x, z);
    const cax = q - min(q, y < 0 ? R1 : R2), cay = abs(y) - H;
    const t = clamp(((R2 - q) * kx + (H - y) * ky) / kk);
    const cbx = q - R2 + kx * t, cby = y - H + ky * t;
    const s = cbx < 0 && cay < 0 ? -1 : 1;
    return s * sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - e;
  }, [-m, -h, -m, m, h, m]);
};

// 2D outlines (x,y) -> d, made solid by extrude() or lathe()
export const heart2 = (s) => (X, Y) => {
  let x = abs(X) / s, y = Y / s + 0.5;
  if (y + x > 1) return (hypot(x - 0.25, y - 0.75) - 0.35355) * s;
  const a = x * x + (y - 1) * (y - 1), m = 0.5 * max(x + y, 0), b = (x - m) * (x - m) + (y - m) * (y - m);
  return sqrt(min(a, b)) * Math.sign(x - y) * s;
};
export const star2 = (r, n = 5, inner = 0.5) => {
  const an = PI / n, pts = [[r, 0], [r * inner * cos(an), r * inner * sin(an)]];
  return (X, Y) => {
    let a = Math.atan2(X, Y); const q = hypot(X, Y);
    a = abs(((a % (2 * an)) + 3 * an) % (2 * an) - an);
    const px = q * cos(a), py = q * sin(a);
    const ex = pts[1][0] - pts[0][0], ey = pts[1][1] - pts[0][1], wx = px - pts[0][0], wy = py - pts[0][1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
    const d = hypot(wx - ex * t, wy - ey * t);
    return ex * wy - ey * wx > 0 ? -d : d;
  };
};
export const circle2 = (r) => (x, y) => hypot(x, y) - r;
// thickness along z, half depth h, edge rounding e, outline extent R (for the box)
export const extrude = (f2, h, R, e = 0.05) => shape((x, y, z) => {
  const a = f2(x, y) + e, b = abs(z) - h + e;
  return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - e;
}, [-R, -R, -h, R, R, h]);
// spin an outline round the y axis: f2(radius, y)
export const lathe = (f2, R, y0, y1) => shape((x, y, z) => f2(hypot(x, z), y), [-R, y0, -R, R, y1, R]);

// ---- transforms and combiners ----------------------------------------------
const uniBB = (a, b) => !a ? b.slice() : [min(a[0], b[0]), min(a[1], b[1]), min(a[2], b[2]), max(a[3], b[3]), max(a[4], b[4]), max(a[5], b[5])];
export const move = (f, x0 = 0, y0 = 0, z0 = 0) => shape((x, y, z) => f(x - x0, y - y0, z - z0),
  [f.bb[0] + x0, f.bb[1] + y0, f.bb[2] + z0, f.bb[3] + x0, f.bb[4] + y0, f.bb[5] + z0]);
export const scale = (f, s) => shape((x, y, z) => f(x / s, y / s, z / s) * s, f.bb.map((v) => v * s));
// rotate by Euler angles in radians, applied x then y then z
export const rot = (f, rx = 0, ry = 0, rz = 0) => {
  const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), cz = cos(rz), sz = sin(rz);
  const m = [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
  let bb = null;
  for (let i = 0; i < 8; i++) {
    const x = f.bb[i & 1 ? 3 : 0], y = f.bb[i & 2 ? 4 : 1], z = f.bb[i & 4 ? 5 : 2];
    const X = m[0] * x + m[1] * y + m[2] * z, Y = m[3] * x + m[4] * y + m[5] * z, Z = m[6] * x + m[7] * y + m[8] * z;
    bb = uniBB(bb, [X, Y, Z, X, Y, Z]);
  }
  return shape((x, y, z) => f(m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z), bb);
};
export const mirrorX = (f) => shape((x, y, z) => f(abs(x), y, z), uniBB(f.bb, [-f.bb[3], f.bb[1], f.bb[2], -f.bb[0], f.bb[4], f.bb[5]]));
export const mirrorZ = (f) => shape((x, y, z) => f(x, y, abs(z)), uniBB(f.bb, [f.bb[0], f.bb[1], -f.bb[5], f.bb[3], f.bb[4], -f.bb[2]]));
// n copies turned around the y axis
export const around = (f, n) => {
  const r = hypot(max(abs(f.bb[0]), abs(f.bb[3])), max(abs(f.bb[2]), abs(f.bb[5]))), a = (2 * PI) / n;
  return shape((x, y, z) => {
    let t = Math.atan2(z, x); t = t - a * Math.round(t / a); const q = hypot(x, z);
    return f(q * cos(t), y, q * sin(t));
  }, [-r, f.bb[1], -r, r, f.bb[4], r]);
};
export const cut = (f, g, k = 0.02) => shape((x, y, z) => smax(f(x, y, z), -g(x, y, z), k), f.bb);
export const both = (f, g, k = 0.02) => shape((x, y, z) => smax(f(x, y, z), g(x, y, z), k), [0, 1, 2].map((i) => max(f.bb[i], g.bb[i])).concat([3, 4, 5].map((i) => min(f.bb[i], g.bb[i]))));
export const join = (f, g, k = 0.05) => shape((x, y, z) => smin(f(x, y, z), g(x, y, z), k), uniBB(f.bb, g.bb));
export const shell = (f, t) => shape((x, y, z) => abs(f(x, y, z)) - t, f.bb.map((v, i) => v + (i < 3 ? -t : t)));
export const warp = (f, fn, grow = 0.1) => shape((x, y, z) => { const p = fn(x, y, z); return f(p[0], p[1], p[2]) * 0.8; }, f.bb.map((v, i) => v + (i < 3 ? -grow : grow)));
const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

export const hex = (c) => {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mixc = (a, b, t) => { a = hex(a); b = hex(b); return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };

// ---- the sculpture ----------------------------------------------------------
export class Sculpt {
  // cell = size of one marching cell in world units (smaller = finer)
  // ground = true lets y=0 darken the underside, as if it stood on a table
  constructor({ cell = 0.04, ground = false, ao = 0.35, aoR = 0.35, tris = 4000, lumps = 0 } = {}) {
    Object.assign(this, { cell, ground, ao, aoR, tris, parts: [], painter: null, meta: {} });
  }
  // add a blob of clay. color: '#hex' or (x,y,z)->[r,g,b]. k: how softly it melts into what is there
  add(f, color, k = 0.05, bone = 0) { this.parts.push({ f, color: typeof color === 'string' ? hex(color) : color, k, bone, op: 1 }); return this; }
  // carve f away; the cut face takes `color` if given
  carve(f, k = 0.03, color = null) { this.parts.push({ f, color: typeof color === 'string' ? hex(color) : color, k, op: -1 }); return this; }
  // recolour the finished surface: fn([x,y,z],[nx,ny,nz],[r,g,b]) -> [r,g,b]
  paint(fn) { const p = this.painter; this.painter = p ? (a, b, c) => fn(a, b, p(a, b, c)) : fn; return this; }

  dist(x, y, z) {
    let d = 1e9;
    for (const p of this.parts) d = p.op > 0 ? smin(d, p.f(x, y, z), d > 1e8 ? 0 : p.k) : smax(d, -p.f(x, y, z), p.k);
    return d;
  }
  colorAt(x, y, z) {
    let d = 1e9, c = [1, 1, 1];
    for (const p of this.parts) {
      const e = p.f(x, y, z);
      if (p.op > 0) {
        const pc = typeof p.color === 'function' ? p.color(x, y, z) : p.color;
        const kk = max(p.k * 0.6, 0.004);
        const t = d > 1e8 ? 1 : clamp(0.5 + (0.5 * (d - e)) / kk);
        c = [mix(c[0], pc[0], t), mix(c[1], pc[1], t), mix(c[2], pc[2], t)];
        d = smin(d, e, d > 1e8 ? 0 : p.k);
      } else {
        if (p.color) { const pc = typeof p.color === 'function' ? p.color(x, y, z) : p.color; const t = clamp(0.5 + (0.5 * (-e - d + 0.01)) / 0.015); c = [mix(c[0], pc[0], t), mix(c[1], pc[1], t), mix(c[2], pc[2], t)]; }
        d = smax(d, -e, p.k);
      }
    }
    return c;
  }
  normalAt(x, y, z, e = 0.002) {
    const a = this.dist(x + e, y - e, z - e), b = this.dist(x - e, y - e, z + e), c = this.dist(x - e, y + e, z - e), d = this.dist(x + e, y + e, z + e);
    let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  }
  bounds() { let b = null; for (const p of this.parts) if (p.op > 0) b = uniBB(b, p.f.bb); const m = this.cell * 2; return b.map((v, i) => v + (i < 3 ? -m : m)); }

  mesh() {
    const h = this.cell, bb = this.bounds();
    const nx = Math.ceil((bb[3] - bb[0]) / h) + 1, ny = Math.ceil((bb[4] - bb[1]) / h) + 1, nz = Math.ceil((bb[5] - bb[2]) / h) + 1;
    const F = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => i + nx * (j + ny * k);
    // skip far blocks: distances are (nearly) 1-Lipschitz
    const B = 4, R = h * B * 1.1;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const d = this.dist(bb[0] + (i + B / 2) * h, bb[1] + (j + B / 2) * h, bb[2] + (k + B / 2) * h);
      const far = abs(d) > R * 1.6;
      for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++)
        F[id(a, b, c)] = far ? d : this.dist(bb[0] + a * h, bb[1] + b * h, bb[2] + c * h);
    }
    const vid = new Int32Array(nx * ny * nz).fill(-1), P = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const V = new Float64Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let m = 0;
      for (let c = 0; c < 8; c++) { V[c] = F[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (V[c] < 0) m |= 1 << c; }
      if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of E) if ((V[a] < 0) !== (V[b] < 0)) {
        const t = V[a] / (V[a] - V[b]);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
      }
      let x = bb[0] + (i + sx / n) * h, y = bb[1] + (j + sy / n) * h, z = bb[2] + (k + sz / n) * h;
      for (let s = 0; s < 3; s++) { const d = this.dist(x, y, z); if (abs(d) < 1e-4) break; const q = this.normalAt(x, y, z, 0.001); const st = clamp(d, -h * 0.5, h * 0.5); x -= q[0] * st; y -= q[1] * st; z -= q[2] * st; }
      vid[id(i, j, k)] = P.length / 3; P.push(x, y, z);
    }
    const I = [];
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = F[id(i, j, k)] < 0;
      if (s !== F[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
      if (s !== F[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
      if (s !== F[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
    }
    return this.finish(new Float32Array(P), new Uint32Array(I));
  }
  finish(P, I) {
    const n = P.length / 3, N = new Float32Array(n * 3), C = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = this.normalAt(p[0], p[1], p[2], this.cell * 0.12);
      N.set(q, i * 3);
      let c = this.colorAt(p[0], p[1], p[2]); if (this.painter) c = this.painter(p, q, c);
      let o = 0, w = 1, W = 0;
      for (let s = 1; s <= 5; s++) {
        const r = (this.aoR * s) / 5, x = p[0] + q[0] * r, y = p[1] + q[1] * r, z = p[2] + q[2] * r;
        let d = this.dist(x, y, z); if (this.ground) d = min(d, y);
        o += w * clamp((r - d) / r); W += w; w *= 0.8;
      }
      C.set([clamp(c[0]), clamp(c[1]), clamp(c[2]), clamp(1 - (o / W) * (this.ao / 0.35) * 0.9, 0.15, 1)], i * 4);
    }
    return { P, N, C, I, bones: this.boneFn ? this.boneFn(P) : null, meta: this.meta };
  }
}
