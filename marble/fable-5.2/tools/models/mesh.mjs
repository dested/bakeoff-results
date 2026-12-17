// SDF -> surface nets -> quadric decimation -> relaxed, projected, baked mesh
const { sqrt, abs, min, max, ceil, floor, exp } = Math;

export function grad(f, x, y, z, e, o) {
  // tetrahedral differences; o = [nx,ny,nz,|g|,d]
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
  const l = sqrt(gx * gx + gy * gy + gz * gz) || 1e-9;
  o[0] = gx / l; o[1] = gy / l; o[2] = gz / l; o[3] = l / (4 * e); o[4] = (a + b + c + d) / 4;
  return o;
}

function bounds(f, B) {
  const s = 0.09, hd = s * 0.87 * 1.7, o = [9, 9, 9, -9, -9, -9];
  for (let z = B[2]; z <= B[5]; z += s) for (let y = B[1]; y <= B[4]; y += s) for (let x = B[0]; x <= B[3]; x += s)
    if (f(x, y, z) < hd) { o[0] = min(o[0], x); o[1] = min(o[1], y); o[2] = min(o[2], z); o[3] = max(o[3], x); o[4] = max(o[4], y); o[5] = max(o[5], z); }
  return o;
}

// Which patch of surface each of the 12 cube edges belongs to, for all 256 sign patterns: one
// vertex per patch (dual marching cubes) keeps thin walls and near-touching parts manifold.
const eid = (q, ax) => ax * 4 + (ax === 0 ? q >> 1 : ax === 1 ? (q & 1) | ((q >> 1) & 2) : q & 3);
const PATCH = Array.from({ length: 256 }, (_, m) => {
  const par = Array.from({ length: 12 }, (_, i) => i), find = (a) => (par[a] === a ? a : find(par[a])), neg = (q) => (m >> q) & 1;
  for (let ax = 0; ax < 3; ax++) for (let side = 0; side < 2; side++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, b = side << ax, c = [b, b | (1 << u), b | (1 << u) | (1 << v), b | (1 << v)];
    const e = [eid(c[0], u), eid(c[1], v), eid(c[3], u), eid(c[0], v)], cut = [0, 1, 2, 3].filter((i) => neg(c[i]) !== neg(c[(i + 1) % 4]));
    if (cut.length === 2) par[find(e[cut[0]])] = find(e[cut[1]]);
    else if (cut.length === 4) for (let i = 0; i < 4; i++) if (neg(c[i])) par[find(e[i])] = find(e[(i + 3) % 4]); // keep the solid corners apart
  }
  const lab = new Int8Array(12).fill(-1), map = new Map();
  for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) if (!(q & (1 << ax)) && neg(q) !== neg(q | (1 << ax))) { const r = find(eid(q, ax)); if (!map.has(r)) map.set(r, map.size); lab[eid(q, ax)] = map.get(r); }
  return { lab, n: map.size };
});

export function surfaceNets(f, h, box = [-1.4, -0.3, -1.2, 1.4, 1.5, 1.2]) {
  const bb = bounds(f, box), x0 = bb[0] - 0.013, y0 = bb[1] - 0.017, z0 = bb[2] - 0.011;
  const nx = ceil((bb[3] - x0) / h) + 2, ny = ceil((bb[4] - y0) / h) + 2, nz = ceil((bb[5] - z0) / h) + 2;
  const nxy = nx * ny, V = new Float32Array(nxy * nz), B = 6, hd = B * h * 0.87;
  const act = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(x0 + (i + B / 2) * h, y0 + (j + B / 2) * h, z0 + (k + B / 2) * h), on = abs(d) < 1.7 * hd;
    const I = min(nx, i + B), J = min(ny, j + B), K = min(nz, k + B);
    for (let c = k; c < K; c++) for (let b = j; b < J; b++) for (let a = i; a < I; a++)
      V[c * nxy + b * nx + a] = on ? f(x0 + a * h, y0 + b * h, z0 + c * h) : d;
    act.push(on);
  }
  const id = new Int32Array(nxy * nz).fill(-1), msk = new Uint8Array(nxy * nz), P = [], F = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * nxy + j * nx + i;
    const v = [V[o], V[o + 1], V[o + nx], V[o + nx + 1], V[o + nxy], V[o + nxy + 1], V[o + nxy + nx], V[o + nxy + nx + 1]];
    let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    const { lab, n } = PATCH[m]; id[o] = P.length / 3; msk[o] = m;
    for (let c = 0; c < n; c++) {
      let sx = 0, sy = 0, sz = 0, w = 0;
      for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) {
        if (q & (1 << ax) || lab[eid(q, ax)] !== c) continue;
        const r = q | (1 << ax), t = v[q] / (v[q] - v[r]);
        sx += (q & 1) + (ax === 0 ? t : 0); sy += ((q >> 1) & 1) + (ax === 1 ? t : 0); sz += ((q >> 2) & 1) + (ax === 2 ? t : 0); w++;
      }
      P.push(x0 + (i + sx / w) * h, y0 + (j + sy / w) * h, z0 + (k + sz / w) * h);
    }
  }
  const vid = (o, q, ax) => id[o] + PATCH[msk[o]].lab[eid(q, ax)];
  const dd = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  const quad = (a, b, c, d, flip) => {
    if (flip) { const t = b; b = d; d = t; }
    if (dd(a, c) < dd(b, d)) F.push(a, b, c, a, c, d); else F.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * nxy + j * nx + i, s = V[o] < 0;
    if (s !== V[o + 1] < 0) quad(vid(o - nx - nxy, 6, 0), vid(o - nxy, 4, 0), vid(o, 0, 0), vid(o - nx, 2, 0), !s);
    if (s !== V[o + nx] < 0) quad(vid(o - nxy - 1, 5, 1), vid(o - 1, 1, 1), vid(o, 0, 1), vid(o - nxy, 4, 1), !s);
    if (s !== V[o + nxy] < 0) quad(vid(o - 1 - nx, 3, 2), vid(o - nx, 2, 2), vid(o, 0, 2), vid(o - 1, 1, 2), !s);
  }
  // one Newton step
  const g = [], O = []; // O: how open the spot is; deep crevices are not worth triangles
  for (let i = 0; i < P.length; i += 3) {
    grad(f, P[i], P[i + 1], P[i + 2], h * 0.25, g);
    const s = max(-h * 0.7, min(h * 0.7, g[4] / max(g[3], 0.3)));
    P[i] -= g[0] * s; P[i + 1] -= g[1] * s; P[i + 2] -= g[2] * s;
    const q = max(0, min(1, f(P[i] + g[0] * 0.05, P[i + 1] + g[1] * 0.05, P[i + 2] + g[2] * 0.05) / 0.028)); O.push(0.3 + 0.7 * q);
  }
  return { P: Float64Array.from(P), F: Int32Array.from(F), O: Float64Array.from(O) };
}

export function decimate({ P, F, O }, targets, impFn, lambda = 0.02) {
  const nV = P.length / 3, nF = F.length / 3, Q = new Float64Array(nV * 10), imp = new Float64Array(nV);
  const vf = Array.from({ length: nV }, () => []), st = new Int32Array(nV), deadV = new Uint8Array(nV), deadF = new Uint8Array(nF);
  for (let v = 0; v < nV; v++) imp[v] = impFn(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  for (let t = 0; t < nF; t++) {
    const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2];
    vf[a].push(t); vf[b].push(t); vf[c].push(t);
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = sqrt(x * x + y * y + z * z);
    if (l < 1e-14) continue;
    x /= l; y /= l; z /= l; const w = l / 2, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    const q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (const v of [a, b, c]) for (let i = 0; i < 10; i++) Q[v * 10 + i] += w * q[i];
  }
  // heap
  let cap = 1 << 18, hn = 0, hc = new Float64Array(cap), ha = new Int32Array(cap), hb = new Int32Array(cap), hs = new Int32Array(cap);
  const push = (c, a, b, s) => {
    if (hn === cap) { const g = (A, T) => { const n = new T(cap * 2); n.set(A); return n; }; hc = g(hc, Float64Array); ha = g(ha, Int32Array); hb = g(hb, Int32Array); hs = g(hs, Int32Array); cap *= 2; }
    let i = hn++;
    while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; ha[i] = ha[p]; hb[i] = hb[p]; hs[i] = hs[p]; i = p; }
    hc[i] = c; ha[i] = a; hb[i] = b; hs[i] = s;
  };
  const pop = () => {
    const r = [hc[0], ha[0], hb[0], hs[0]]; hn--;
    const c = hc[hn], a = ha[hn], b = hb[hn], s = hs[hn]; let i = 0;
    for (;;) { let k = 2 * i + 1; if (k >= hn) break; if (k + 1 < hn && hc[k + 1] < hc[k]) k++; if (hc[k] >= c) break; hc[i] = hc[k]; ha[i] = ha[k]; hb[i] = hb[k]; hs[i] = hs[k]; i = k; }
    hc[i] = c; ha[i] = a; hb[i] = b; hs[i] = s; return r;
  };
  const X = [0, 0, 0], q = new Float64Array(10);
  const solve = (a, b) => {
    for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i];
    const mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
    const e = 3e-3 * (q[0] + q[4] + q[7]) + 1e-14;
    const A = q[0] + e, B = q[1], C = q[2], D = q[4] + e, E = q[5], G = q[7] + e, r0 = -q[3] + e * mx, r1 = -q[6] + e * my, r2 = -q[8] + e * mz;
    const c0 = D * G - E * E, c1 = C * E - B * G, c2 = B * E - C * D, det = A * c0 + B * c1 + C * c2;
    let x = mx, y = my, z = mz;
    if (abs(det) > 1e-30) {
      x = (c0 * r0 + c1 * r1 + c2 * r2) / det;
      y = (c1 * r0 + (A * G - C * C) * r1 + (B * C - A * E) * r2) / det;
      z = (c2 * r0 + (B * C - A * E) * r1 + (A * D - B * B) * r2) / det;
    }
    const L2 = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 > L2) { x = mx; y = my; z = mz; }
    X[0] = x; X[1] = y; X[2] = z;
    const err = q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
    return (max(err, 0) + lambda * lambda * L2 * L2) * (1 + max(imp[a], imp[b])) * max(O[a], O[b]);
  };
  for (let t = 0; t < nF; t++) for (let i = 0; i < 3; i++) { const a = F[t * 3 + i], b = F[t * 3 + ((i + 1) % 3)]; if (a < b) push(solve(a, b), a, b, 0); }
  const mark = new Int32Array(nV); let mk = 0, tris = nF; const out = [];
  const snap = () => {
    const map = new Int32Array(nV).fill(-1), p = [], fo = [];
    for (let t = 0; t < nF; t++) if (!deadF[t]) for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (map[v] < 0) { map[v] = p.length / 3; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } fo.push(map[v]); }
    out.push({ P: Float64Array.from(p), F: Int32Array.from(fo) });
  };
  const flips = (v, o, x, y, z) => {
    for (const t of vf[v]) {
      const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2]; if (a === o || b === o || c === o) continue;
      const u = a === v ? b : b === v ? c : a, w = a === v ? c : b === v ? a : b;
      const ux = P[u * 3], uy = P[u * 3 + 1], uz = P[u * 3 + 2], ex = P[w * 3] - ux, ey = P[w * 3 + 1] - uy, ez = P[w * 3 + 2] - uz;
      const N = (px, py, pz) => { const qx = px - ux, qy = py - uy, qz = pz - uz; return [ey * qz - ez * qy, ez * qx - ex * qz, ex * qy - ey * qx]; };
      const m = N(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), n = N(x, y, z);
      const dm = m[0] * m[0] + m[1] * m[1] + m[2] * m[2], dn = n[0] * n[0] + n[1] * n[1] + n[2] * n[2], dt = m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
      if (dt <= 0.35 * sqrt(dm * dn) || dn < 1e-16) return true;
    }
    return false;
  };
  let ti = 0;
  while (ti < targets.length) {
    if (tris <= targets[ti]) { snap(); ti++; continue; }
    if (!hn) { while (ti++ < targets.length) snap(); break; }
    const [, a, b, s] = pop();
    if (deadV[a] || deadV[b] || st[a] + st[b] !== s) continue;
    // link condition
    mk++; let shared = 0, common = 0;
    for (const t of vf[a]) { let h = false; for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (v === b) h = true; mark[v] = mk; } if (h) shared++; }
    const seen = new Set();
    for (const t of vf[b]) for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (v !== a && v !== b && mark[v] === mk) seen.add(v); }
    common = seen.size;
    if (shared !== 2 || common !== 2 || vf[a].length + vf[b].length - 4 > 11) continue;
    solve(a, b); const x = X[0], y = X[1], z = X[2];
    if (flips(a, b, x, y, z) || flips(b, a, x, y, z)) continue;
    for (const t of vf[b]) {
      if (F[t * 3] === a || F[t * 3 + 1] === a || F[t * 3 + 2] === a) {
        deadF[t] = 1; tris--;
        for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (v !== b) vf[v].splice(vf[v].indexOf(t), 1); }
      } else { for (let i = 0; i < 3; i++) if (F[t * 3 + i] === b) F[t * 3 + i] = a; vf[a].push(t); }
    }
    deadV[b] = 1; vf[b] = null; P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z;
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    imp[a] = impFn(x, y, z); O[a] = max(O[a], O[b]); st[a] += st[b] + 1;
    mk++; mark[a] = mk;
    for (const t of vf[a]) for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (mark[v] !== mk) { mark[v] = mk; push(solve(a, v), a, v, st[a] + st[v]); } }
  }
  return out;
}

function flipPass(f, P, F, N) {
  const nV = P.length / 3, E = new Map(), T = F.length / 3, busy = new Uint8Array(T); let n = 0;
  for (let t = 0; t < T; t++) for (let i = 0; i < 3; i++) E.set(F[t * 3 + i] * nV + F[t * 3 + ((i + 1) % 3)], t);
  const V = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ang = (o, a, b) => { const u = sub(a, o), v = sub(b, o); return Math.acos(max(-1, min(1, dot(u, v) / sqrt(dot(u, u) * dot(v, v) + 1e-30)))); };
  for (let t = 0; t < T; t++) for (let i = 0; i < 3; i++) {
    const a = F[t * 3 + i], b = F[t * 3 + ((i + 1) % 3)], c = F[t * 3 + ((i + 2) % 3)];
    if (a > b || busy[t]) continue;
    const u = E.get(b * nV + a); if (u === undefined || busy[u] || u === t) continue;
    let d = -1; for (let k = 0; k < 3; k++) { const v = F[u * 3 + k]; if (v !== a && v !== b) d = v; }
    if (d < 0 || d === c || E.has(c * nV + d) || E.has(d * nV + c)) continue;
    const A = V(a), B = V(b), C = V(c), D = V(d);
    if (ang(C, A, B) + ang(D, A, B) < Math.PI + 0.02) continue;
    // new tris: (a,d,c) (d,b,c)
    const n1 = cr(sub(D, A), sub(C, A)), n2 = cr(sub(B, D), sub(C, D)), l1 = sqrt(dot(n1, n1)), l2 = sqrt(dot(n2, n2));
    if (l1 < 1e-9 || l2 < 1e-9) continue;
    let ok = true;
    for (const [m, l, vs] of [[n1, l1, [a, d, c]], [n2, l2, [d, b, c]]]) for (const v of vs) if ((m[0] * N[v * 3] + m[1] * N[v * 3 + 1] + m[2] * N[v * 3 + 2]) / l < 0.3) ok = false;
    if (!ok) continue;
    const eo = abs(f((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2)), en = abs(f((C[0] + D[0]) / 2, (C[1] + D[1]) / 2, (C[2] + D[2]) / 2));
    if (en > eo * 1.6 + 2e-4) continue;
    F[t * 3] = a; F[t * 3 + 1] = d; F[t * 3 + 2] = c; F[u * 3] = d; F[u * 3 + 1] = b; F[u * 3 + 2] = c;
    busy[t] = busy[u] = 1; E.set(c * nV + d, t); n++;
  }
  return n;
}

export function polish(f, { P, F }, { iters = 4, e = 0.004, comp = 0.6, maxc = 0.012, relax = 0.45 } = {}) {
  const nV = P.length / 3, N = new Float64Array(nV * 3), g = [];
  const project = (steps) => {
    for (let i = 0; i < nV; i++) for (let s = 0; s < steps; s++) {
      grad(f, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], e, g);
      const d = max(-0.03, min(0.03, g[4] / max(g[3], 0.35)));
      P[i * 3] -= g[0] * d; P[i * 3 + 1] -= g[1] * d; P[i * 3 + 2] -= g[2] * d;
      N[i * 3] = g[0]; N[i * 3 + 1] = g[1]; N[i * 3 + 2] = g[2];
    }
  };
  project(2);
  for (let it = 0; it < iters; it++) {
    flipPass(f, P, F, N);
    const S = new Float64Array(nV * 4);
    for (let t = 0; t < F.length; t += 3) for (let i = 0; i < 3; i++) {
      const a = F[t + i], b = F[t + ((i + 1) % 3)];
      const w = sqrt((P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2);
      for (let k = 0; k < 3; k++) S[a * 4 + k] += w * P[b * 3 + k]; S[a * 4 + 3] += w;
    }
    for (let i = 0; i < nV; i++) {
      const w = S[i * 4 + 3]; if (!w) continue;
      const dx = S[i * 4] / w - P[i * 3], dy = S[i * 4 + 1] / w - P[i * 3 + 1], dz = S[i * 4 + 2] / w - P[i * 3 + 2];
      const n = dx * N[i * 3] + dy * N[i * 3 + 1] + dz * N[i * 3 + 2];
      // sharply curved spots (tips, rims) hold still
      const t2 = (dx - n * N[i * 3]) ** 2 + (dy - n * N[i * 3 + 1]) ** 2 + (dz - n * N[i * 3 + 2]) ** 2, hold = t2 / (t2 + 6 * n * n + 1e-12);
      const r = relax * hold;
      P[i * 3] += r * (dx - n * N[i * 3]); P[i * 3 + 1] += r * (dy - n * N[i * 3 + 1]); P[i * 3 + 2] += r * (dz - n * N[i * 3 + 2]);
    }
    project(2);
  }
  flipPass(f, P, F, N);
  // push vertices out a little so that the faces, not the vertices, average out on the surface
  const C = new Float64Array(nV * 2);
  for (let t = 0; t < F.length; t += 3) {
    const a = F[t], b = F[t + 1], c = F[t + 2];
    const d = f((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3);
    for (const v of [a, b, c]) { C[v * 2] += d; C[v * 2 + 1]++; }
  }
  const S = P.slice();
  for (let i = 0; i < nV; i++) { const d = max(-maxc, min(maxc, (-comp * C[i * 2]) / max(1, C[i * 2 + 1]))); for (let k = 0; k < 3; k++) P[i * 3 + k] += d * N[i * 3 + k]; }
  return { P, F, N, S };
}

const DIRS = []; { const n = 26; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = sqrt(1 - y * y), a = i * 2.399963; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); } }
const HS = [0.025, 0.06, 0.13, 0.26, 0.48];
export function ao(f, S, N, F, passes = 2) {
  const n = S.length / 3, o = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], x = S[i * 3] + nx * 0.006, y = S[i * 3 + 1] + ny * 0.006, z = S[i * 3 + 2] + nz * 0.006;
    let s = 0, w = 0;
    for (const d of DIRS) {
      const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.08) continue;
      let v = 1;
      for (const h of HS) { const q = f(x + d[0] * h, y + d[1] * h, z + d[2] * h) / (h * (0.25 + 0.45 * c)); if (q < v) v = q; if (v <= 0) { v = 0; break; } }
      s += v * c; w += c;
    }
    let near = 0, k = 1;
    for (const h of [0.02, 0.045, 0.09]) { near += k * max(0, h - f(x + nx * h, y + ny * h, z + nz * h)) / h; k *= 0.6; }
    o[i] = max(0, min(1, (0.08 + 0.97 * (s / w)) * (1 - 0.28 * near)));
  }
  // a touch of smoothing along the mesh: glaze pools, it does not speckle
  for (let p = 0; p < passes; p++) {
    const a = new Float64Array(n), w = new Float64Array(n);
    for (let t = 0; t < F.length; t++) { const u = F[t], v = F[t % 3 === 2 ? t - 2 : t + 1]; a[u] += o[v]; w[u]++; }
    for (let i = 0; i < n; i++) if (w[i]) o[i] = 0.5 * o[i] + (0.5 * a[i]) / w[i];
  }
  return o;
}

export function audit({ P, F }) {
  const nV = P.length / 3, E = new Map(), par = Int32Array.from({ length: nV }, (_, i) => i);
  const find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let t = 0; t < F.length; t += 3) for (let i = 0; i < 3; i++) { const a = F[t + i], b = F[t + ((i + 1) % 3)], k = a * nV + b; E.set(k, (E.get(k) || 0) + 1); par[find(a)] = find(b); }
  let bad = 0; for (const [k, n] of E) { const a = floor(k / nV), b = k % nV; if (n !== 1 || E.get(b * nV + a) !== 1) bad++; }
  const roots = new Set(); for (let i = 0; i < nV; i++) roots.add(find(i));
  let vol = 0; for (let t = 0; t < F.length; t += 3) { const a = F[t] * 3, b = F[t + 1] * 3, c = F[t + 2] * 3; vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
  return { bad, parts: roots.size, vol: vol / 6 };
}

// drop enclosed cavities and specks that nobody can ever see
export function dropHidden({ P, F, O }) {
  const nV = P.length / 3, par = Int32Array.from({ length: nV }, (_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let t = 0; t < F.length; t += 3) { par[find(F[t])] = find(F[t + 1]); par[find(F[t + 1])] = find(F[t + 2]); }
  const vol = new Map();
  for (let t = 0; t < F.length; t += 3) { const a = F[t] * 3, b = F[t + 1] * 3, c = F[t + 2] * 3, r = find(F[t]); vol.set(r, (vol.get(r) || 0) + (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6); }
  const keep = []; for (let t = 0; t < F.length; t += 3) if (vol.get(find(F[t])) > 1e-5) keep.push(F[t], F[t + 1], F[t + 2]);
  const map = new Int32Array(nV).fill(-1), p = []; const G = keep.map((v) => { if (map[v] < 0) { map[v] = p.length / 3; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return map[v]; });
  return { P: Float64Array.from(p), F: Int32Array.from(G), O: (() => { const o = new Float64Array(p.length / 3); for (let i = 0; i < nV; i++) if (map[i] >= 0) o[map[i]] = O[i]; return o; })(), dropped: [...vol.values()].filter((v) => v <= 1e-5).length };
}
