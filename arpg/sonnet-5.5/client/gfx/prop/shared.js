// Shared organic builders: branching trees, rocks, bones, mushrooms.
import { shade, mix, TAU } from './kit.js';

// Trunk polyline with bends + side branches. Returns { tips, pts }.
// o: { h, r0, r1, kinks, bendAmt, branchFrom (0..1), nBranch, bLen, bDepth, col, colTip, seg, upBias, lean:[x,z] }
export function gnarlTree(c, L, o) {
  const K = o.kinks ?? 4, tips = [], pts = [[0, 0, 0]];
  const lean = o.lean ?? [0, 0], seg = o.seg ?? 5, col = o.col, colTip = o.colTip ?? col;
  let p = [0, 0, 0], max = o.max ?? 30, count = 0;
  const limb = (a, b, r0, r1, g) => { if (count++ > max) return; L.limb(a, b, r0, r1, g ?? seg, col, { j: 0.1, grad: colTip }); };
  L.cone(o.r0 * 2.0, o.flare ?? 0.5, 6, col, { j: 0.12, grad: shade(col, 0.8) });
  for (let i = 1; i <= K; i++) {
    const t = i / K, h = o.h / K, bend = (o.bendAmt ?? 0.35) * (1 - t * 0.4);
    const n = [p[0] + (c.r() - 0.5) * 2 * bend + lean[0] / K, p[1] + h, p[2] + (c.r() - 0.5) * 2 * bend + lean[1] / K];
    const r0 = o.r0 + (o.r1 - o.r0) * ((i - 1) / K), r1 = o.r0 + (o.r1 - o.r0) * (i / K);
    limb(p, n, r0, r1);
    pts.push(n); p = n;
  }
  const branch = (s, dir, len, r, depth) => {
    const mid = [s[0] + dir[0] * len * 0.5 + (c.r() - 0.5) * len * 0.3, s[1] + dir[1] * len * 0.5 + (c.r() - 0.3) * len * 0.15, s[2] + dir[2] * len * 0.5 + (c.r() - 0.5) * len * 0.3];
    const e = [s[0] + dir[0] * len, s[1] + dir[1] * len, s[2] + dir[2] * len];
    if (depth <= 0 || len < 0.25) { limb(s, e, r, r * 0.3, 3); tips.push(e); return; }
    limb(s, e, r, r * 0.55, 4);
    const n = depth > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const a = c.r() * TAU, sp = 0.45 + c.r() * 0.5;
      let d = [dir[0] * 0.55 + Math.sin(a) * sp, dir[1] * 0.5 + (o.upBias ?? 0.35) + c.r() * 0.2, dir[2] * 0.55 + Math.cos(a) * sp];
      const l = Math.hypot(...d); d = d.map((v) => v / l);
      branch(e, d, len * (0.6 + c.r() * 0.2), r * 0.55, depth - 1);
    }
    if (c.r() < 0.5) tips.push(e);
  };
  const from = Math.max(1, Math.floor(K * (o.branchFrom ?? 0.45)));
  const nb = o.nBranch ?? 5;
  for (let i = 0; i < nb; i++) {
    const pi = from + Math.floor((i / nb) * (K - from + 1)), s = pts[Math.min(pi, K)];
    const t = pi / K, a = i * 2.4 + c.r() * 1.2 + (o.angle0 ?? 0);
    const up = (o.upBias ?? 0.35) + t * 0.2, sp = 0.9 - t * 0.35;
    let d = [Math.sin(a) * sp, up + c.r() * 0.2, Math.cos(a) * sp];
    const l = Math.hypot(...d); d = d.map((v) => v / l);
    branch(s, d, (o.bLen ?? 1.2) * (1.15 - t * 0.55), (o.r1 + (o.r0 - o.r1) * (1 - t)) * 0.7, o.bDepth ?? 2);
  }
  // crown: continue the trunk top
  const topd = [(c.r() - 0.5) * 0.4, 1, (c.r() - 0.5) * 0.4];
  limb(p, [p[0] + topd[0] * 0.8, p[1] + 0.8, p[2] + topd[2] * 0.8], o.r1, o.r1 * 0.2, 4);
  tips.push([p[0] + topd[0] * 0.8, p[1] + 0.8, p[2] + topd[2] * 0.8]);
  return { tips, pts };
}

// angular mossy rock chunk
export function rockChunk(L, r, base, moss, o = {}) {
  L.blob(r, base, { detail: o.detail ?? 0, lump: o.lump ?? 0.28, sx: o.sx ?? 1, sy: o.sy ?? 0.75, sz: o.sz ?? 1, j: o.j ?? 0.12, top: moss, topT: o.topT ?? 0.62, grad: o.grad });
}
