// The unicorn: one smooth skin over 14 bones, plus a horn, and face patches that are
// pressed onto the finished head so eyes and mouth follow its curves exactly.
import { Sculpt, sphere, ellipsoid, limb, tube, torus, cone, move, rot, mirrorX, clamp, smooth, mix } from './sdf.mjs';

// name, parent, pivot (rest pose, facing +z, hooves on y=0)
export const BONES = [
  ['hips', -1, [0, 0.80, -0.34]], ['chest', 0, [0, 0.80, 0.16]], ['neck', 1, [0, 1.04, 0.34]], ['head', 2, [0, 1.34, 0.46]],
  ['earL', 3, [0.27, 1.86, 0.46]], ['earR', 3, [-0.27, 1.86, 0.46]],
  ['fl', 1, [0.24, 0.56, 0.24]], ['fr', 1, [-0.24, 0.56, 0.24]], ['bl', 0, [0.26, 0.56, -0.44]], ['br', 0, [-0.26, 0.56, -0.44]],
  ['flo', 6, [0.25, 0.30, 0.27]], ['fro', 7, [-0.25, 0.30, 0.27]], ['blo', 8, [0.27, 0.30, -0.46]], ['bro', 9, [-0.27, 0.30, -0.46]],
];

const body = () => {
  const s = new Sculpt({ cell: 0.042, tris: 9000, ground: true, aoR: 0.4, ao: 0.32 });
  const W = '#ffffff', H = '#ff0000';
  s.add(move(ellipsoid(0.50, 0.49, 0.50), 0, 0.84, -0.36), W, 0, 0);       // the important end
  s.add(move(ellipsoid(0.43, 0.42, 0.42), 0, 0.84, 0.12), W, 0.3, 1);
  s.add(limb([0, 0.98, 0.26], [0, 1.28, 0.42], 0.30, 0.27), W, 0.22, 2);
  s.add(move(ellipsoid(0.555, 0.505, 0.50), 0, 1.56, 0.49), W, 0.12, 3);    // head
  s.add(move(ellipsoid(0.315, 0.235, 0.24), 0, 1.33, 0.90), W, 0.2, 3);    // muzzle
  s.add(mirrorX(move(sphere(0.225), 0.27, 1.37, 0.68)), W, 0.16, 3);         // cheeks
  const ear = (sx) => limb([0.33 * sx, 1.90, 0.42], [0.46 * sx, 2.20, 0.39], 0.145, 0.055);
  s.add(ear(1), W, 0.08, 4); s.add(ear(-1), W, 0.08, 5);
  for (const sx of [1, -1]) {
    const f = sx > 0 ? 6 : 7, b = sx > 0 ? 8 : 9;
    s.add(limb([0.23 * sx, 0.60, 0.22], [0.25 * sx, 0.34, 0.27], 0.19, 0.155), W, 0.14, f);
    s.add(limb([0.25 * sx, 0.34, 0.27], [0.255 * sx, 0.17, 0.28], 0.155, 0.155), W, 0.06, f + 4);
    s.add(limb([0.26 * sx, 0.62, -0.44], [0.27 * sx, 0.34, -0.47], 0.23, 0.165), W, 0.14, b);
    s.add(limb([0.27 * sx, 0.34, -0.47], [0.275 * sx, 0.17, -0.46], 0.165, 0.16), W, 0.06, b + 4);
    s.add(move(cone(0.085, 0.185, 0.165, 0.05), 0.255 * sx, 0.085, 0.285), H, 0.015, f + 4);
    s.add(move(cone(0.085, 0.19, 0.17, 0.05), 0.275 * sx, 0.085, -0.455), H, 0.015, b + 4);
  }
  s.carve(mirrorX(move(rot(ellipsoid(0.07, 0.15, 0.05), 0.05, 0, -0.38), 0.40, 2.04, 0.535)), 0.04);
  return s;
};

const weights = (s) => (P) => {
  const n = P.length / 3, idx = new Uint8Array(n * 4), wgt = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], w = new Float64Array(14);
    for (const p of s.parts) if (p.op > 0) { const d = Math.max(p.f(x, y, z), 0), q = p.bone < 2 ? 0.16 : p.bone === 2 ? 0.12 : 0.075; w[p.bone] = Math.max(w[p.bone], Math.exp(-(d * d) / (q * q))); }
    // left leg clay must not cling to the right leg
    const o = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let t = 0; for (const k of o) t += w[k];
    o.forEach((k, j) => { idx[i * 4 + j] = k; wgt[i * 4 + j] = w[k] / t; });
  }
  return { idx, wgt };
};

const masks = (m) => {
  const n = m.P.length / 3, E = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], ax = Math.abs(x);
    E[i * 4] = y < 0.4 ? clamp(1 - m.C[i * 4 + 1]) : 0;                                     // hoof
    const ear = y > 1.82 && ax > 0.22 ? smooth(0.085, 0.045, Math.hypot((ax - 0.40 - (y - 2.04) * 0.4) * 1.0, (y - 2.04) * 0.5, (z - 0.50) * 0.7)) : 0;
    const muz = smooth(0.30, 0.12, Math.hypot(x * 0.8, (y - 1.32) * 1.1, (z - 1.08) * 0.9)) * 0.35;
    E[i * 4 + 1] = Math.max(ear * 0.9, muz);                                                 // pink skin
    E[i * 4 + 2] = smooth(1.30, 0.95, y) * smooth(0.33, 0.58, y) * smooth(0.62, 0.2, z);      // what inflates
    E[i * 4 + 3] = smooth(0.19, 0.06, Math.hypot(ax - 0.43, (y - 1.36) * 1.25, (z - 0.76) * 0.9)); // cheek blush
    m.C[i * 4] = m.C[i * 4 + 1] = m.C[i * 4 + 2] = 1;
  }
  return E;
};

// a grid pressed onto the head from outside; uv runs -1..1
const patch = (s, c, right, up, dir, w, h, lift, N = 14) => {
  const P = [], Q = [], C = [], I = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1;
    let p = [0, 1, 2].map((k) => c[k] + right[k] * u * w + up[k] * v * h + dir[k] * 0.5);
    for (let t = 0; t < 60; t++) { const d = s.dist(...p); if (d < 0.0005) break; p = p.map((q, k) => q - dir[k] * d * 0.9); }
    const q = s.normalAt(...p, 0.01); P.push(...p.map((a, k) => a + q[k] * lift)); Q.push(...q); C.push(u * 0.5 + 0.5, v * 0.5 + 0.5, 0, 1);
    if (i < N && j < N) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
  }
  return { P: new Float32Array(P), N: new Float32Array(Q), C: new Float32Array(C), I: new Uint32Array(I), bones: null, meta: {} };
};
const nrm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eye = (sx) => () => {
  const s = body(), d = nrm([0.52 * sx, 0.02, 0.86]), r = nrm(cross([0, 1, 0], d)), u = cross(d, r);
  return patch(s, [0.29 * sx, 1.56, 0.86], r, u, d, 0.235, 0.275, 0.006);
};

let cache = null;
export const parts = {
  uni_body: () => {
    const s = body(); s.boneFn = weights(s);
    return { tris: s.tris, mesh: () => { const m = s.mesh(); m.extra = masks(m); m.meta = { bones: BONES }; return m; } };
  },
  uni_eyeL: eye(1), uni_eyeR: eye(-1),
  uni_mouth: () => patch(body(), [0, 1.30, 1.05], [1, 0, 0], nrm([0, 1, 0.12]), nrm([0, -0.12, 1]), 0.26, 0.185, 0.005, 16),
  uni_horn: () => {
    const s = new Sculpt({ cell: 0.012, tris: 1500, aoR: 0.07 }), pts = [];
    s.add(limb([0, 0, 0], [0, 0.52, 0], 0.082, 0.02), '#ffffff', 0);
    for (let i = 0; i <= 90; i++) { const t = i / 90, r = mix(0.086, 0.020, t), a = t * 26; pts.push([Math.cos(a) * r, 0.0 + t * 0.54, Math.sin(a) * r]); }
    s.add(tube(pts, (t) => mix(0.026, 0.012, t), 180), '#ffffff', 0.008);
    return s;
  },
};

// the queen's glove: shows where a finger could go. Fingertip at the origin, pointing up.
parts.glove = () => {
  const s = new Sculpt({ cell: 0.026, tris: 2600, aoR: 0.16 }), W = '#fffaf2';
  s.add(move(ellipsoid(0.21, 0.24, 0.14), 0.02, -0.66, 0), W, 0);
  s.add(limb([-0.09, -0.52, 0], [-0.02, -0.08, 0.02], 0.085, 0.078), W, 0.05);
  s.add(limb([0.05, -0.50, 0.04], [0.08, -0.42, 0.15], 0.085, 0.08), W, 0.03); s.add(limb([0.08, -0.42, 0.15], [0.05, -0.58, 0.18], 0.08, 0.07), W, 0.02);
  s.add(limb([0.17, -0.55, 0.03], [0.19, -0.49, 0.13], 0.078, 0.072), W, 0.03); s.add(limb([0.19, -0.49, 0.13], [0.15, -0.63, 0.16], 0.072, 0.065), W, 0.02);
  s.add(limb([-0.16, -0.68, 0.04], [-0.10, -0.52, 0.15], 0.085, 0.072), W, 0.05);
  s.add(move(torus(0.15, 0.065), 0.03, -0.89, 0), '#ff9ecb', 0.01); s.add(move(cone(0.06, 0.2, 0.17, 0.04), 0.03, -0.98, 0), '#ffc93c', 0.01);
  s.add(move(rot(torus(0.088, 0.026), 0.1, 0, 0.15), -0.067, -0.36, 0.01), '#ffc93c', 0.004); s.add(move(sphere(0.06), -0.06, -0.35, 0.105), '#ff3b55', 0.004);
  return s;
};
