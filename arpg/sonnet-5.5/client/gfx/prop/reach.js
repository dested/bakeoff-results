// The Drowned Reach: murky teal water, grey-blue stone, pale bone, sickly green glow.
import { def, shade, mix, TAU, flame } from './kit.js';
import { gnarlTree, rockChunk } from './shared.js';

const RE = { biome: 'reach', solid: true, hasGlow: false, hasLights: false };
const GG = { hasGlow: true };
const R = {
  teal: 0x2f5a5a, tealL: 0x3f7570, tealD: 0x1f3f44, slate: 0x5a6e7e, slateL: 0x72889a, slateD: 0x45566a,
  bone: 0xd8d0b8, boneD: 0xb0a68e, algae: 0x4f7a50, algaeL: 0x7aa060, wood: 0x6a5e58, woodL: 0x9a9080, woodD: 0x453e44,
  green: 0x8aff6a, greenL: 0xd0ffc0, reed: [0x6a8a58, 0x7e9a60, 0x58785a],
};

def('reed_clump', { ...RE, name: 'Reeds', footprint: [1.2, 1.2], height: 1.7, variants: 3, solid: false }, (c) => {
  const { L } = c;
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = c.r() * TAU, r = c.r() * 0.45, h = 1.0 + c.r() * 0.7, la = c.r() * TAU, lean = 0.1 + c.r() * 0.3, w = 0.05 + c.r() * 0.02;
    const x0 = r * Math.sin(a), z0 = r * Math.cos(a), mx = x0 + Math.sin(la) * lean * 0.3, mz = z0 + Math.cos(la) * lean * 0.3, tx = x0 + Math.sin(la) * lean, tz = z0 + Math.cos(la) * lean;
    const col = c.pick(R.reed), s = [Math.cos(la) * w, -Math.sin(la) * w];
    L.quad([x0 - s[0], 0, z0 - s[1]], [x0 + s[0], 0, z0 + s[1]], [mx + s[0] * 0.7, h * 0.65, mz + s[1] * 0.7], [mx - s[0] * 0.7, h * 0.65, mz - s[1] * 0.7], col, { dbl: true, j: 0.1 });
    L.tri([mx - s[0] * 0.7, h * 0.65, mz - s[1] * 0.7], [mx + s[0] * 0.7, h * 0.65, mz + s[1] * 0.7], [tx, h, tz], shade(col, 1.2), { dbl: true, j: 0.1 });
    if (i % 3 === 0 && c.v !== 2) L.limb([mx, h * 0.62, mz], [tx * 0.9 + mx * 0.1, h * 0.88, tz * 0.9 + mz * 0.1], 0.04, 0.035, 4, 0x5a3e2c, { j: 0.1 });
  }
});
def('tree_mangrove', { ...RE, name: 'Mangrove', footprint: [2.4, 2.4], height: 3.9, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, th = [1.7, 1.4, 2.0][v];
  L.lathe([[0.55, 0], [0.4, 0.5], [0.3, th], [0, th]], 6, R.woodD, { j: 0.1, grad: R.wood });
  const nr = 5;
  for (let i = 0; i < nr; i++) {
    const a = (i / nr) * TAU + v + c.r() * 0.4, d = 0.85 + c.r() * 0.25, y0 = 0.9 + c.r() * 0.6, ca = Math.sin(a), cb = Math.cos(a);
    const p0 = [0.15 * ca, y0, 0.15 * cb], p1 = [0.55 * ca, y0 + 0.55, 0.55 * cb], p2 = [0.95 * d * ca, 0.5, 0.95 * d * cb], p3 = [d * 1.05 * ca, -0.05, d * 1.05 * cb];
    L.limb(p0, p1, 0.14, 0.1, 4, R.wood, { j: 0.1 }); L.limb(p1, p2, 0.1, 0.08, 4, R.wood, { j: 0.1 }); L.limb(p2, p3, 0.08, 0.05, 4, R.woodD, { j: 0.1 });
  }
  L.limb([0, th - 0.1, 0], [0.2, th + 0.9, 0.1], 0.22, 0.12, 5, R.wood, { j: 0.1 });
  const cy = th + 1.1;
  const leaf = [0x2f6a58, 0x3a7a60, 0x25584c, 0x4a7a50];
  L.at(0.1, cy, 0, () => L.blob(1.2, c.pick(leaf), { detail: 1, lump: 0.25, sy: 0.65, j: 0.1, grad: 0x6aa070 }));
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + v; L.at(0.95 * Math.sin(a), cy - 0.25, 0.95 * Math.cos(a), () => L.blob(0.7, c.pick(leaf), { detail: 0, lump: 0.25, sy: 0.6, j: 0.1, grad: 0x6aa070 })); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + c.r(), r = 0.9 + c.r() * 0.6; L.quad([r * Math.sin(a) - 0.04, cy - 0.3, r * Math.cos(a)], [r * Math.sin(a) + 0.04, cy - 0.3, r * Math.cos(a)], [r * Math.sin(a) + 0.01, cy - 1.2 - c.r() * 0.7, r * Math.cos(a)], [r * Math.sin(a) - 0.01, cy - 1.2 - c.r() * 0.7, r * Math.cos(a)], 0x7a9a78, { dbl: true, j: 0.1 }); }
});
def('tree_dead_water', { ...RE, name: 'Drowned tree', footprint: [1.4, 1.4], height: 5.2, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v;
  L.lathe([[0.7, 0], [0.45, 0.35], [0.3, 0.6], [0, 0.6]], 7, 0x3a3a3c, { j: 0.12 });
  gnarlTree(c, L, { h: [3.2, 2.7, 3.6][v], r0: 0.24, r1: 0.1, kinks: 4, bendAmt: 0.25, branchFrom: 0.55, nBranch: 4, bLen: 1.5, bDepth: 2, col: R.wood, colTip: R.woodL, upBias: 0.35, lean: [[0.8, 0.2], [-0.5, 0.7], [0.3, -0.9]][v], seg: 5, flare: 0.5, max: 30 });
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + v, r = 0.3 + c.r() * 0.8, y = 2.0 + c.r() * 1.6; L.quad([r * Math.sin(a) - 0.05, y, r * Math.cos(a)], [r * Math.sin(a) + 0.05, y, r * Math.cos(a)], [r * Math.sin(a) + 0.02, y - 0.5 - c.r() * 0.6, r * Math.cos(a)], [r * Math.sin(a) - 0.02, y - 0.5 - c.r() * 0.6, r * Math.cos(a)], R.algae, { dbl: true, j: 0.15 }); }
});
def('lilypads', { ...RE, ...GG, name: 'Lily pads', footprint: [2.4, 1.8], height: 0.3, variants: 3, solid: false }, (c) => {
  const { L, G } = c;
  const n = 5 + c.v;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + c.r(), r = i === 0 ? 0.1 : 0.4 + c.r() * 0.5, rad = 0.26 + c.r() * 0.2, x = r * Math.sin(a), z = r * Math.cos(a), na = c.r() * TAU;
    L.at(x, 0.03, z, na, () => {
      L.lathe([[0, 0.02], [rad, 0], [rad, 0.0]], 8, c.pick([0x3a7a52, 0x2f6a4a, 0x4a8a58]), { j: 0.12, dbl: true });
      L.tri([0, 0.03, 0], [rad * 0.1 + 0.02, 0.03, rad * 1.02], [-rad * 0.1 - 0.02, 0.03, rad * 1.02], 0x1f3f44, { dbl: true, j: 0 });
    });
  }
  for (let i = 0; i < 1 + (c.v > 0 ? 1 : 0); i++) { const a = i * 3 + 1; G.at(0.7 * Math.sin(a), 0.1, 0.7 * Math.cos(a), () => { G.lathe([[0.1, 0], [0.12, 0.06], [0.04, 0.2], [0, 0.22]], 5, 0xc0ffa0, { grad: R.green, j: 0.03 }); }); }
});
def('water_rock', { ...RE, name: 'Wet rock', footprint: [2.2, 2.0], height: 1.1, variants: 3 }, (c) => {
  const { L } = c;
  const col = c.pick([R.slate, R.slateD, R.tealD]);
  L.at(0, 0.42, 0, () => rockChunk(L, 0.8, col, R.algae, { detail: 1, lump: 0.22, sy: 0.75, topT: 0.6, grad: shade(col, 1.2) }));
  L.at(0.65, 0.2, 0.35, () => rockChunk(L, 0.4, shade(col, 0.9), R.algae, { sy: 0.8 }));
  L.at(-0.5, 0.18, 0.45, () => rockChunk(L, 0.3, shade(col, 1.1), R.algae, { sy: 0.8 }));
  L.at(0, 0.04, 0, () => L.lathe([[0.95, 0], [0.9, 0.12], [0.6, 0.3], [0, 0.3]], 8, R.tealD, { j: 0.15 }));
});
def('ruin_arch', { ...RE, name: 'Broken arch', footprint: [5, 1.4], height: 5.2, variants: 2, solid: false }, (c) => {
  const { L } = c;
  const sc = R.slate;
  const pillar = (x, h, w = 0.95) => { let y = 0; while (y < h - 0.05) { const bh = Math.min(0.55 + c.r() * 0.15, h - y); L.at(x + c.rr(-0.03, 0.03), y, c.rr(-0.03, 0.03), () => L.box(w, bh, 1.05, shade(sc, 0.88 + c.r() * 0.25), { j: 0.08, top: bh < 0.4 ? R.algae : undefined })); y += bh; } };
  pillar(-2.05, 3.0); pillar(2.05, c.v ? 1.6 : 2.2);
  L.at(-2.05, 0.0, 0, () => L.box(1.15, 0.2, 1.2, R.slateD, { j: 0.08 })); L.at(2.05, 0.0, 0, () => L.box(1.15, 0.2, 1.2, R.slateD, { j: 0.08 }));
  // arch ring: wedge blocks sweeping from the left pillar over the top, broken before the right
  const cy = 2.85, Rr = 2.05, n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = Math.PI - t * Math.PI * (c.v ? 0.62 : 0.78);
    L.at(Rr * Math.cos(a) * 0.98, cy + Rr * Math.sin(a) * 0.85, 0, [0, 0, a - Math.PI / 2], () => L.box(0.7, 0.55, 1.0, shade(sc, 0.9 + c.r() * 0.22), { j: 0.08, top: i > n - 3 ? R.algae : undefined }));
  }
  L.at(1.2, 0.0, 0.5, 0.4, () => L.box(0.7, 0.45, 0.55, shade(sc, 0.85), { j: 0.08, top: R.algae, topT: 0.8 }));
  L.at(-0.2, 0.0, -0.5, 0.2, () => L.box(0.55, 0.3, 0.5, shade(sc, 0.8), { j: 0.08 }));
  for (let i = 0; i < 3; i++) { const x = c.rr(-2.4, 2.4); L.limb([x, 0.4, 0.55], [x + c.rr(-0.2, 0.2), 1.6 + c.r() * 0.8, 0.56], 0.03, 0.015, 3, 0x3a6a48, { j: 0.2 }); }
});
def('broken_column', { ...RE, name: 'Broken column', footprint: [2.0, 2.8], height: 2.3, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, sc = [R.slate, R.slateL, R.slateD][v];
  L.at(0, 0, 0, () => L.box(1.2, 0.3, 1.2, shade(sc, 0.85), { j: 0.08, top: R.algae, topT: 0.8 }));
  L.at(0, 0.3, 0, 0.1, () => L.cyl(0.46, 0.4, 1.3 + v * 0.25, 8, sc, { j: 0.1, grad: shade(sc, 1.2) }));
  L.at(0, 1.5 + v * 0.25, 0, 0.1, () => L.prism(0.4, [0.3, 0.05, 0.25, 0.0, 0.3, 0.1, 0.22, 0.04], shade(sc, 0.95), { j: 0.12 }));
  L.at(0.7, 0.34, 0.45, [0, 0.8, Math.PI / 2], () => L.cyl(0.38, 0.36, 0.9, 8, shade(sc, 0.9), { j: 0.1, bottom: true }));
  L.at(0.0, 0.8, 0.0, () => L.lathe([[0.48, 0], [0.5, 0.12], [0.44, 0.2]], 8, R.algae, { j: 0.15 }));
  for (let i = 0; i < 3; i++) { const a = c.r() * TAU; L.limb([0.4 * Math.sin(a), 0.3, 0.4 * Math.cos(a)], [0.5 * Math.sin(a + 0.4), 1.0 + c.r() * 0.6, 0.5 * Math.cos(a + 0.4)], 0.03, 0.015, 3, 0x3a6a48, { j: 0.2 }); }
});
def('sunken_statue', { ...RE, ...GG, name: 'Sunken statue', footprint: [1.6, 1.6], height: 2.5, variants: 2 }, (c) => {
  const { L, G } = c;
  const sc = c.v ? R.slateL : R.slate;
  L.at(0, 0, 0, 0.3 * (c.v ? -1 : 1), () => {
    L.lathe([[0.85, 0], [0.8, 0.4], [0.7, 0.9], [0.55, 1.5], [0.45, 1.8], [0.38, 1.9], [0, 1.9]], 7, sc, { j: 0.1, grad: shade(sc, 1.25), top: undefined });
    L.at(0, 1.85, 0, () => { L.lathe([[0.36, 0], [0.34, 0.2], [0.3, 0.4], [0.2, 0.55], [0, 0.6]], 7, shade(sc, 1.05), { j: 0.1 }); });
    // hood drape + shoulders
    L.at(0, 1.65, 0, () => L.lathe([[0.55, 0], [0.5, 0.2], [0.4, 0.3]], 7, shade(sc, 0.92), { j: 0.12 }));
    // face void
    L.at(0, 2.08, 0.18, () => L.box(0.22, 0.24, 0.1, 0x14242a, { j: 0 }));
    // clasped hands holding a lamp
    L.limb([-0.4, 1.4, 0.25], [-0.05, 1.2, 0.5], 0.1, 0.09, 5, shade(sc, 0.9), { j: 0.1 });
    L.limb([0.4, 1.4, 0.25], [0.05, 1.2, 0.5], 0.1, 0.09, 5, shade(sc, 0.9), { j: 0.1 });
    L.at(0, 1.1, 0.5, () => L.box(0.22, 0.22, 0.22, shade(sc, 1.1), { j: 0.1 }));
    G.at(0, 1.16, 0.5, () => G.gem(0.12, R.green, { sy: 1.2, seg: 5, j: 0.02 }));
    for (const s of [-1, 1]) G.at(s * 0.06, 2.1, 0.245, () => G.box(0.045, 0.03, 0.01, R.green, { j: 0 }));
    L.at(-0.2, 1.45, 0.45, () => L.blob(0.2, R.algae, { detail: 0, sy: 0.5, j: 0.15 }));
    L.at(0.1, 1.95, -0.2, () => L.blob(0.18, R.algae, { detail: 0, sy: 0.5, j: 0.15 }));
  });
  L.at(0, 0, 0, () => L.lathe([[1.05, 0], [0.95, 0.2], [0.6, 0.4], [0, 0.4]], 8, R.tealD, { j: 0.15 }));
});
def('skull_pile', { ...RE, ...GG, name: 'Skull pile', footprint: [1.4, 1.4], height: 0.8, variants: 3 }, (c) => {
  const { L, G } = c;
  const sk = (x, y, z, ry, s, eyes) => c.at(x, y, z, ry, () => {
    L.at(0, 0.17 * s, 0, () => L.blob(0.17 * s, R.bone, { detail: 0, lump: 0.1, sy: 0.92, sz: 1.05, j: 0.08, grad: shade(R.bone, 0.7) }));
    L.at(0, 0.02 * s, 0.1 * s, () => L.box(0.14 * s, 0.09 * s, 0.13 * s, R.boneD, { j: 0.08 }));
    for (const sx of [-1, 1]) { L.quad([sx * 0.08 * s - 0.04 * s, 0.17 * s, 0.17 * s + 0.003], [sx * 0.08 * s + 0.04 * s, 0.17 * s, 0.17 * s + 0.003], [sx * 0.08 * s + 0.04 * s, 0.25 * s, 0.17 * s + 0.003], [sx * 0.08 * s - 0.04 * s, 0.25 * s, 0.17 * s + 0.003], 0x10181c, { j: 0 }); if (eyes) G.at(sx * 0.08 * s, 0.2 * s, 0.185 * s, () => G.gem(0.03 * s, R.green, { seg: 4, sy: 0.8, j: 0 })); }
  });
  const rows = [[[0, 0], [0.38, 0.1], [-0.36, 0.1], [0.12, 0.38], [-0.14, -0.34], [0.34, -0.3]], [[0.15, 0.1], [-0.2, 0.05], [0.0, -0.18]], [[0, 0.0]]];
  let k = 0;
  rows.forEach((row, ri) => row.forEach(([x, z]) => { sk(x * 1.15, ri * 0.22, z * 1.15, c.r() * TAU, 1.1 - ri * 0.05, k % 3 === 0 || ri === 2); k++; }));
  L.limb([-0.6, 0.08, 0.5], [0.5, 0.14, 0.6], 0.04, 0.04, 4, R.boneD, { j: 0.1 });
  L.limb([0.55, 0.06, -0.5], [-0.4, 0.1, -0.5], 0.035, 0.035, 4, R.bone, { j: 0.1 });
});
def('wreck_boat', { ...RE, name: 'Wrecked boat', footprint: [4, 2], height: 2.2, variants: 2 }, (c) => {
  const { L } = c;
  const wood = c.v ? 0x7a6a60 : 0x8a7a70;
  L.at(0, 0.1, 0, [0, 0, 0.14], () => {
    // keel & planks: sides built as slanted slabs converging at the bow (+x)
    const hw = 0.8, d = 0.75;
    L.slab([-1.7, 0.0, -hw * 0.9], [-1.7, 0.0, hw * 0.9], [1.9, 0.0, 0.0], [1.9, 0.0, 0.0], 0.12, shade(wood, 0.7), { j: 0.12 });
    for (const s of [-1, 1]) {
      // side planks (two strakes), the +z side partly broken
      L.slab([1.9, 0.0, 0], [-1.7, 0.0, s * hw * 0.9], [-1.7, d * 0.55, s * hw * 1.15], [1.9, d * 0.55, 0], 0.13, shade(wood, 1.1), { j: 0.14 });
      if (!(s > 0 && c.v === 0)) L.slab([1.9, d * 0.55, 0], [-1.7, d * 0.55, s * hw * 1.15], [-1.7, d, s * hw * 1.25], [1.9, d * 1.1, 0], 0.13, shade(wood, 1.3), { j: 0.14 });
      else L.slab([-0.2, d * 0.55, s * hw * 0.8], [-1.7, d * 0.55, s * hw * 1.15], [-1.7, d, s * hw * 1.25], [-0.6, d * 0.95, s * hw * 0.95], 0.13, shade(wood, 1.3), { j: 0.14 });
    }
    // ribs and thwarts
    for (let i = 0; i < 5; i++) { const x = -1.4 + i * 0.7; for (const s of [-1, 1]) { if (s > 0 && c.v === 0 && i > 1) continue; L.limb([x, 0.02, 0], [x, d * 0.9, s * (hw * 1.2 - Math.abs(x) * 0.12 + 0.1)], 0.05, 0.045, 4, R.woodD, { j: 0.1 }); } }
    L.at(0.3, d * 0.5, 0, () => L.box(0.16, 0.08, hw * 2.0, R.wood, { j: 0.1 }));
    L.at(-0.9, d * 0.55, 0, () => L.box(0.16, 0.08, hw * 2.2, R.wood, { j: 0.1 }));
    L.at(-1.78, 0.0, 0, () => L.box(0.12, d * 0.95, hw * 1.9, shade(wood, 0.9), { j: 0.1 }));
    L.limb([0.5, d * 0.5, 0], [0.6, 2.0, 0.05], 0.06, 0.04, 4, R.woodL, { j: 0.1 });
    L.quad([0.6, 1.95, 0.05], [0.65, 1.2, 0.05], [1.15, 1.0, 0.1], [1.0, 1.8, 0.1], 0x6a7a70, { dbl: true, j: 0.15 });
    L.tri([0.65, 1.2, 0.05], [1.15, 1.0, 0.1], [0.9, 0.7, 0.12], 0x6a7a70, { dbl: true, j: 0.15 });
  });
  L.at(1.2, 0.0, 0.9, () => L.blob(0.3, R.algae, { detail: 0, sy: 0.5, j: 0.15 }));
  L.at(-1.0, 0.0, -0.85, () => L.blob(0.25, R.slateD, { detail: 0, sy: 0.6, j: 0.1 }));
});
def('wisp_pole', { ...RE, ...GG, hasLights: true, name: 'Wisp pole', footprint: [0.5, 0.5], height: 3.1, variants: 2 }, (c) => {
  const { L, G } = c;
  L.lathe([[0.22, 0], [0.12, 0.3], [0.08, 2.6], [0.1, 2.9], [0, 2.9]], 6, R.woodD, { j: 0.1, grad: R.wood });
  const s = c.v ? -1 : 1;
  L.limb([0, 2.75, 0], [s * 0.2, 3.05, 0], 0.05, 0.04, 4, 0x2a2c34, { j: 0.05 });
  L.limb([s * 0.2, 3.05, 0], [s * 0.55, 2.95, 0], 0.04, 0.035, 4, 0x2a2c34, { j: 0.05 });
  L.limb([s * 0.55, 2.95, 0], [s * 0.55, 2.72, 0], 0.012, 0.012, 3, 0x2a2c34, { j: 0 });
  const lx = s * 0.55, ly = 2.2;
  L.at(lx, ly, 0, () => { L.box(0.28, 0.05, 0.28, 0x2a2c34, { j: 0 }); L.at(0, 0.4, 0, () => L.frustum(0.34, 0.34, 0.08, 0.08, 0.14, 0x2a2c34, { j: 0 })); for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.at(px * 0.12, 0.05, pz * 0.12, () => L.box(0.03, 0.35, 0.03, 0x2a2c34, { j: 0 })); });
  G.at(lx, ly + 0.05, 0, () => G.box(0.2, 0.32, 0.2, 0xb0ffa0, { grad: 0x60e060, j: 0.02 }));
  flame(G, lx, ly + 0.2, 0, 0.1, 0.34, { outer: 0x50ff70, core: R.greenL, seg: 4 });
  for (let i = 0; i < 4; i++) L.limb([0.1 * Math.sin(i * 1.6), 0, 0.1 * Math.cos(i * 1.6)], [0.3 * Math.sin(i * 1.6 + 0.3), 0.8 + c.r() * 0.3, 0.3 * Math.cos(i * 1.6 + 0.3)], 0.025, 0.01, 3, R.reed[i % 3], { j: 0.1 });
  c.light(lx, ly + 0.25, 0, 0x7dff9a, 1.3, 10);
});
def('driftwood', { ...RE, name: 'Driftwood', footprint: [2.4, 1.4], height: 1.1, variants: 3, solid: false }, (c) => {
  const { L } = c;
  const col = c.pick([R.woodL, 0xa89c88, 0x8a8478]);
  L.at(-0.6, 0.35, 0, () => L.blob(0.4, shade(col, 0.8), { detail: 0, lump: 0.3, sx: 1.2, sy: 0.9, j: 0.12 }));
  L.limb([-0.6, 0.4, 0], [0.9, 0.3, 0.2 * (c.v - 1)], 0.2, 0.09, 5, col, { j: 0.1 });
  L.limb([-0.2, 0.4, 0.1], [0.3, 0.9 + c.v * 0.1, -0.35], 0.09, 0.04, 4, col, { j: 0.1 });
  L.limb([-0.6, 0.45, 0], [-1.1, 0.8, 0.4], 0.12, 0.04, 4, col, { j: 0.1 });
  L.limb([-0.5, 0.35, -0.1], [-1.0, 0.15, -0.55], 0.1, 0.04, 4, col, { j: 0.1 });
  L.limb([0.4, 0.33, 0.1], [0.75, 0.75, 0.5], 0.06, 0.03, 4, col, { j: 0.1 });
});
def('crab_shell', { ...RE, name: 'Giant crab shell', footprint: [3.4, 2.6], height: 1.1, variants: 2 }, (c) => {
  const { L } = c;
  const sh = c.v ? 0xa88c78 : 0xb89a7a;
  L.at(0, 0.02, 0, [0.1, 0.3, 0.06], () => {
    L.push(); L.scale(1.15, 1, 0.9);
    L.lathe([[1.0, 0], [1.08, 0.2], [0.95, 0.5], [0.6, 0.78], [0.25, 0.95], [0, 1.0]], 10, sh, { j: 0.1, grad: shade(sh, 1.3), rot: 0.15 });
    L.pop();
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4, y = 0.85 - Math.abs(a) * 0.25; L.at(0.95 * Math.sin(a), y * 0.85, 0.8 * Math.cos(a) * 0.0 - 0.1, () => L.cone(0.1, 0.32 - Math.abs(a) * 0.1, 4, shade(sh, 0.8), { j: 0.1 })); }
    L.at(0.3, 0.88, 0.2, () => L.blob(0.3, R.algae, { detail: 0, sy: 0.4, j: 0.15 }));
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.2; L.limb([0.12 * Math.sin(a) * 1.15, 1.0, 0.12 * Math.cos(a) * 0.9], [0.98 * Math.sin(a) * 1.15, 0.12, 0.98 * Math.cos(a) * 0.9], 0.03, 0.04, 3, shade(sh, 0.62), { j: 0.1 }); }
  });
  L.limb([0.9, 0.2, 0.6], [1.4, 0.6, 1.0], 0.1, 0.07, 4, shade(sh, 0.8), { j: 0.1 });
  L.at(1.4, 0.6, 1.0, () => L.blob(0.26, shade(sh, 0.9), { detail: 0, sx: 1.4, sy: 0.7, j: 0.1 }));
  L.limb([-0.9, 0.2, 0.5], [-1.3, 0.55, 0.9], 0.09, 0.06, 4, shade(sh, 0.8), { j: 0.1 });
  for (let i = 0; i < 4; i++) L.at(c.rr(-0.6, 0.6), 0.3, c.rr(0.6, 0.9), () => L.cone(0.06, 0.08, 4, 0xd8d0c0, { j: 0.1 }));
});
