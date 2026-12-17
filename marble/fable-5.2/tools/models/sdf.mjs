// Signed distance toolbox. Every primitive is a closure (x,y,z) => distance.
const { sqrt, abs, min, max, PI, sin, cos, ceil, floor } = Math;
const D = PI / 180;

// cubic smooth minimum: C2, so glossy reflections flow across the blend
export const smin = (a, b, k) => {
  const h = k - abs(a - b);
  return h > 0 ? min(a, b) - (h * h * h) / (6 * k * k) : min(a, b);
};
export const smax = (a, b, k) => -smin(-a, -b, k);
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

// local -> world = Ry * Rx * Rz (degrees); returned column-major-ish 9 array
function rotM(ax, ay, az) {
  const cx = cos(ax * D), sx = sin(ax * D), cy = cos(ay * D), sy = sin(ay * D), cz = cos(az * D), sz = sin(az * D);
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}

// place a local shape in the world
export function at(f, px, py, pz, ax = 0, ay = 0, az = 0, s = 1) {
  const m = rotM(ax, ay, az), q = 1 / s;
  const [a, b, c, d, e, g, h, i, j] = m;
  return (x, y, z) => {
    x = (x - px) * q; y = (y - py) * q; z = (z - pz) * q;
    return s * f(a * x + d * y + h * z, b * x + e * y + i * z, c * x + g * y + j * z);
  };
}

export function ell(cx, cy, cz, rx, ry, rz, ax = 0, ay = 0, az = 0) {
  const ix = 1 / rx, iy = 1 / ry, iz = 1 / rz, rm = min(rx, ry, rz);
  const f = (x, y, z) => {
    const u = x * ix, v = y * iy, w = z * iz;
    const k0 = sqrt(u * u + v * v + w * w);
    const uu = u * ix, vv = v * iy, ww = w * iz;
    const k1 = sqrt(uu * uu + vv * vv + ww * ww);
    return k1 < 1e-9 ? -rm : (k0 * (k0 - 1)) / k1;
  };
  if (!ax && !ay && !az) return (x, y, z) => f(x - cx, y - cy, z - cz);
  return at(f, cx, cy, cz, ax, ay, az);
}

export const sph = (cx, cy, cz, r) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  return sqrt(x * x + y * y + z * z) - r;
};

export const torus = (cx, cy, cz, R, r, ax = 0, ay = 0, az = 0) => {
  const f = (x, y, z) => { const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y) - r; };
  if (!ax && !ay && !az) return (x, y, z) => f(x - cx, y - cy, z - cz);
  return at(f, cx, cy, cz, ax, ay, az);
};

function catmull(pts, n, closed = false) {
  const out = [], N = pts.length, dim = pts[0].length;
  const P = (i) => {
    if (closed) return pts[(i + N) % N];
    if (i < 0) return pts[0].map((v, k) => 2 * v - pts[1][k]);
    if (i >= N) return pts[N - 1].map((v, k) => 2 * v - pts[N - 2][k]);
    return pts[i];
  };
  const dist = (a, b) => { let s = 0; for (let k = 0; k < min(3, dim); k++) s += (a[k] - b[k]) ** 2; return max(1e-6, s ** 0.25); };
  const M = closed ? N : N - 1;
  for (let i = 0; i < M; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    const t0 = 0, t1 = t0 + dist(a, b), t2 = t1 + dist(b, c), t3 = t2 + dist(c, d);
    for (let j = 0; j < n; j++) {
      const t = t1 + ((t2 - t1) * j) / n, q = [];
      for (let k = 0; k < dim; k++) {
        const A1 = ((t1 - t) * a[k] + (t - t0) * b[k]) / (t1 - t0);
        const A2 = ((t2 - t) * b[k] + (t - t1) * c[k]) / (t2 - t1);
        const A3 = ((t3 - t) * c[k] + (t - t2) * d[k]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0);
        const B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        q.push(((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1));
      }
      out.push(q);
    }
  }
  if (!closed) out.push(pts[N - 1].slice());
  return out;
}

// tube along a spline through [x,y,z,r]; .t(x,y,z) gives the arc parameter in length units, .len the length
export function tube(pts, n = 10) {
  const s = catmull(pts, n), N = s.length;
  const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), R = new Float64Array(N), L = new Float64Array(N);
  const DX = new Float64Array(N), DY = new Float64Array(N), DZ = new Float64Array(N), DR = new Float64Array(N), I = new Float64Array(N);
  let bx = 0, by = 0, bz = 0;
  s.forEach((p, i) => { X[i] = p[0]; Y[i] = p[1]; Z[i] = p[2]; R[i] = p[3]; bx += p[0] / N; by += p[1] / N; bz += p[2] / N; });
  let br = 0;
  for (let i = 0; i < N; i++) {
    br = max(br, sqrt((X[i] - bx) ** 2 + (Y[i] - by) ** 2 + (Z[i] - bz) ** 2) + R[i]);
    if (i < N - 1) {
      DX[i] = X[i + 1] - X[i]; DY[i] = Y[i + 1] - Y[i]; DZ[i] = Z[i + 1] - Z[i]; DR[i] = R[i + 1] - R[i];
      const l = DX[i] ** 2 + DY[i] ** 2 + DZ[i] ** 2; I[i] = 1 / max(l, 1e-12); L[i + 1] = L[i] + sqrt(l);
    }
  }
  let lastT = 0;
  const ev = (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < N - 1; i++) {
      const px = x - X[i], py = y - Y[i], pz = z - Z[i];
      let t = (px * DX[i] + py * DY[i] + pz * DZ[i]) * I[i];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const a = px - DX[i] * t, b = py - DY[i] * t, c = pz - DZ[i] * t;
      const d = sqrt(a * a + b * b + c * c) - R[i] - DR[i] * t;
      if (d < best) { best = d; lastT = L[i] + (L[i + 1] - L[i]) * t; }
    }
    return best;
  };
  const f = (x, y, z) => {
    const q = sqrt((x - bx) ** 2 + (y - by) ** 2 + (z - bz) ** 2) - br;
    return q > 0.42 ? q : ev(x, y, z);
  };
  f.t = (x, y, z) => { ev(x, y, z); return lastT; };
  f.len = L[N - 1];
  return f;
}
export const cone = (ax, ay, az, ra, bx, by, bz, rb) => tube([[ax, ay, az, ra], [bx, by, bz, rb]], 1);

// ---- 2D profiles (r,y) -------------------------------------------------
// solid polygon from the axis round to the axis; a point [r,y,1] is a corner
export function poly2(pts, n = 14) {
  const runs = [[]];
  for (const p of pts) { runs[runs.length - 1].push([p[0], p[1]]); if (p[2]) runs.push([[p[0], p[1]]]); }
  const s = [];
  for (const r of runs) if (r.length > 1) { const c = r.length > 2 ? catmull(r, n) : r; for (const q of c) { const l = s[s.length - 1]; if (!l || abs(l[0] - q[0]) + abs(l[1] - q[1]) > 1e-7) s.push([max(0, q[0]), q[1]]); } }
  const N = s.length;
  return (r, y) => {
    let best = 1e9, inside = false;
    for (let i = 0; i < N; i++) {
      const a = s[i], b = s[(i + 1) % N];
      if ((a[1] > y) !== (b[1] > y) && r < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
      if (i === N - 1 || (a[0] < 1e-6 && b[0] < 1e-6)) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], px = r - a[0], py = y - a[1];
      const t = clamp((px * dx + py * dy) / (dx * dx + dy * dy));
      const u = px - dx * t, v = py - dy * t, d = u * u + v * v;
      if (d < best) best = d;
    }
    return inside ? -sqrt(best) : sqrt(best);
  };
}
// thick round-ended stroke through [r,y,thickness]
export function stroke2(pts, n = 14) {
  const s = pts.length > 2 ? catmull(pts, n) : pts;
  return (r, y) => {
    let best = 1e9;
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i], b = s[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], px = r - a[0], py = y - a[1];
      const t = clamp((px * dx + py * dy) / (dx * dx + dy * dy + 1e-12));
      const d = sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2) - 0.5 * (a[2] + (b[2] - a[2]) * t);
      if (d < best) best = d;
    }
    return best;
  };
}
// cache a 2D function on a grid, bicubic lookup; returns g(r,y)
export function cache2(f2, R, y0, y1, h = 1 / 180) {
  R += 0.12; y0 -= 0.12; y1 += 0.12;
  const nx = ceil(R / h) + 4, ny = ceil((y1 - y0) / h) + 4, V = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = f2(abs((i - 1) * h), y0 + (j - 1) * h);
  const w = (t) => [((-0.5 * t + 1) * t - 0.5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + 0.5) * t, (0.5 * t - 0.5) * t * t];
  return (r, y) => {
    const u = r / h + 1, v = (y - y0) / h + 1, i = floor(u), j = floor(v);
    if (i < 1 || j < 1 || i > nx - 3 || j > ny - 3) return f2(r, y);
    const s = u - i, t = v - j;
    const a0 = ((-0.5 * s + 1) * s - 0.5) * s, a1 = (1.5 * s - 2.5) * s * s + 1, a2 = ((-1.5 * s + 2) * s + 0.5) * s, a3 = (0.5 * s - 0.5) * s * s;
    const b0 = ((-0.5 * t + 1) * t - 0.5) * t, b1 = (1.5 * t - 2.5) * t * t + 1, b2 = ((-1.5 * t + 2) * t + 0.5) * t, b3 = (0.5 * t - 0.5) * t * t;
    let o = (j - 1) * nx + i - 1;
    const r0 = a0 * V[o] + a1 * V[o + 1] + a2 * V[o + 2] + a3 * V[o + 3]; o += nx;
    const r1 = a0 * V[o] + a1 * V[o + 1] + a2 * V[o + 2] + a3 * V[o + 3]; o += nx;
    const r2 = a0 * V[o] + a1 * V[o + 1] + a2 * V[o + 2] + a3 * V[o + 3]; o += nx;
    const r3 = a0 * V[o] + a1 * V[o + 1] + a2 * V[o + 2] + a3 * V[o + 3];
    return b0 * r0 + b1 * r1 + b2 * r2 + b3 * r3;
  };
}
export const spin = (g) => (x, y, z) => g(sqrt(x * x + z * z), y);
export const rev = (f2, R, y0, y1, h) => spin(cache2(f2, R, y0, y1, h));
