// Gloamwood props: bruised purple/teal dusk forest, moss, dead wood, graves and ruins.
import { def, shade, mix, TAU, flame } from './kit.js';
import { gnarlTree, rockChunk } from './shared.js';
import { T } from './townlib.js';

const GL = { biome: 'gloam', solid: true, hasGlow: false, hasLights: false };
const GG = { hasGlow: true };
const P = {
  bark: 0x5e4e62, barkD: 0x3a2e3a, barkL: 0x8a7694,
  leafP: [0x5a3f8a, 0x6a4a9e, 0x4a3478, 0x7a58b0], leafT: [0x2a7a7c, 0x378c88, 0x45a096, 0x2f6a70],
  moss: 0x5a8a54, mossD: 0x46704a,
  rock: [0x84809a, 0x787490, 0x908ca8, 0x706c84],
  stone: 0x9a98aa, stoneD: 0x7a7888, bone: 0xdcd4bc, boneD: 0xb8ae94,
  wood: 0x6a5240, woodD: 0x4a3a30, iron: 0x33343c,
};
const sit = (L, r, sy, x, z, fn) => L.at(x, r * sy * 0.62, z, fn);

// ------------------------------------------------------------------ trees
def('tree_dead', { ...GL, name: 'Dead tree', footprint: [1.2, 1.2], height: 5.5, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, H = [5.6, 4.6, 6.0][v];
  gnarlTree(c, L, { h: H * 0.58, r0: 0.3, r1: 0.11, kinks: 4, bendAmt: [0.3, 0.5, 0.2][v], branchFrom: 0.4, nBranch: [5, 4, 5][v], bLen: [2.0, 2.2, 1.8][v], bDepth: 2, col: P.bark, colTip: P.barkL, upBias: 0.55, lean: [[0.4, 0.1], [-0.7, 0.4], [0.1, -0.3]][v], seg: 5, max: 40 });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + v; L.limb([0.15 * Math.sin(a), 0.25, 0.15 * Math.cos(a)], [0.65 * Math.sin(a), 0.0, 0.65 * Math.cos(a)], 0.12, 0.04, 4, P.barkD, { j: 0.1 }); }
});
def('tree_gnarled', { ...GL, name: 'Gnarled tree', footprint: [1.6, 1.6], height: 4.5, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, pal = v === 1 ? P.leafT : v === 2 ? [...P.leafP, ...P.leafT] : P.leafP;
  const { tips, pts } = gnarlTree(c, L, { h: [2.2, 1.9, 2.5][v], r0: 0.4, r1: 0.2, kinks: 3, bendAmt: 0.45, branchFrom: 0.5, nBranch: 3, bLen: 1.3, bDepth: 1, col: 0x6a5468, colTip: 0x84708a, upBias: 0.6, lean: [[0.5, 0.2], [-0.5, 0.0], [0.2, -0.5]][v], seg: 5, flare: 0.7 });
  L.at(pts[1][0] + 0.1, pts[1][1] + 0.15, pts[1][2], () => L.blob(0.22, P.moss, { detail: 0, sy: 0.5, j: 0.15 }));
  const base = [0, pts[pts.length - 1][1] + 0.5, 0];
  L.at(pts[pts.length - 1][0], base[1] + 0.35, pts[pts.length - 1][2], () => L.blob(1.15, c.pick(pal), { detail: 1, lump: 0.22, sy: 0.82, j: 0.1, grad: 0x8a6ab8 }));
  for (let i = 0; i < Math.min(4, tips.length); i++) {
    const t = tips[i];
    L.at(t[0], t[1] + 0.25, t[2], () => L.blob(0.6 + c.r() * 0.35, c.pick(pal), { detail: i < 1 ? 1 : 0, lump: 0.25, sy: 0.8, j: 0.1, grad: shade(pal[0], 1.5) }));
  }
});
def('tree_pine', { ...GL, name: 'Dusk pine', footprint: [1.4, 1.4], height: 6.4, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, H = [5.0, 6.2, 3.8][v], tiers = [7, 8, 5][v], rb = [1.35, 1.0, 1.5][v];
  const cols = [[0x234a50, 0x2a5a5c], [0x2a3c5e, 0x31486a], [0x2e4a44, 0x3a5a50]][v];
  L.cyl(0.2, 0.13, H * 0.6, 6, 0x3a2c30, { j: 0.1 });
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = 0.7 + t * (H - 1.7), r = rb * Math.pow(1 - t, 0.85) + 0.28, h = 1.25 + (1 - t) * 0.5;
    L.at(0.04 * Math.sin(i * 2.3), y, 0.04 * Math.cos(i * 1.7), i * 0.7, () => L.cone(r, h, 8, i % 2 ? cols[0] : cols[1], { j: 0.12, grad: shade(cols[1], 1.45), rot: 0.2 }));
  }
  L.at(0, H - 0.5, 0, () => L.cone(0.12, 0.7, 5, cols[1], { j: 0.1 }));
});
def('bush', { ...GL, name: 'Bush', footprint: [1.6, 1.4], height: 0.9, variants: 3 }, (c) => {
  const { L } = c;
  const pal = [[0x3a7058, 0x468060, 0x2f5c48], [0x5a3f8a, 0x6a4a9e, 0x4a3478], [0x2a7a7c, 0x378c88, 0x3a7058]][c.v];
  const n = 3 + (c.v % 2);
  for (let i = 0; i < n; i++) { const a = i * 2.0 + c.r(), r = i === 0 ? 0 : 0.35; L.at(r * Math.sin(a), 0.35 + c.r() * 0.15, r * Math.cos(a), () => L.blob(0.42 + c.r() * 0.18, pal[i % 3], { detail: 0, lump: 0.25, sy: 0.85, j: 0.12, grad: shade(pal[1], 1.4) })); }
  for (let i = 0; i < 3; i++) L.limb([0.1 * i, 0.0, 0], [0.4 * Math.sin(i * 2), 0.5, 0.4 * Math.cos(i * 2)], 0.03, 0.02, 3, P.barkD, { j: 0 });
});
function frond(L, len, w, col0, col1, h0 = 0.15, droop = 0.5, n = 4) {
  let pz = 0, py = h0;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n;
    const z0 = len * t0, z1 = len * t1, y0 = h0 + droop * (t0 * 2 - t0 * t0 * 1.7), y1 = h0 + droop * (t1 * 2 - t1 * t1 * 1.7);
    const w0 = w * (1 - t0 * 0.9) + 0.01, w1 = w * (1 - t1 * 0.9) + 0.01, c = mix(col0, col1, t1);
    L.quad([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1], c, { dbl: true, j: 0.1 });
  }
}
def('fern', { ...GL, name: 'Fern', footprint: [1.6, 1.6], height: 0.5, variants: 3, solid: false }, (c) => {
  const { L } = c;
  const n = 7 + c.v;
  for (let i = 0; i < n; i++) L.at(0, 0, 0, (i / n) * TAU + c.r() * 0.3, () => frond(L, 0.55 + c.r() * 0.35, 0.12, 0x3a7050, c.v === 2 ? 0x70a8c0 : 0x84c070, 0.12 + (i % 3) * 0.1, 0.18 + c.r() * 0.2));
});
def('tallgrass', { ...GL, name: 'Tall grass', footprint: [1.0, 1.0], height: 1.2, variants: 3, solid: false }, (c) => {
  const { L } = c;
  const cols = [[0x4a7a52, 0xa8c880], [0x3c7a70, 0x98d0b0], [0x6a7a4a, 0xc8bc70]][c.v];
  for (let i = 0; i < 24; i++) {
    const a = c.r() * TAU, r = c.r() * 0.38, h = 0.6 + c.r() * 0.6, lean = 0.15 + c.r() * 0.3, la = c.r() * TAU, w = 0.06 + c.r() * 0.03;
    const x0 = r * Math.sin(a), z0 = r * Math.cos(a), mx = x0 + Math.sin(la) * lean * 0.4, mz = z0 + Math.cos(la) * lean * 0.4, tx = x0 + Math.sin(la) * lean, tz = z0 + Math.cos(la) * lean;
    const cm = mix(cols[0], cols[1], 0.45), s = [Math.cos(la) * w, -Math.sin(la) * w];
    L.quad([x0 - s[0], 0, z0 - s[1]], [x0 + s[0], 0, z0 + s[1]], [mx + s[0] * 0.7, h * 0.6, mz + s[1] * 0.7], [mx - s[0] * 0.7, h * 0.6, mz - s[1] * 0.7], cols[0], { dbl: true, j: 0.08 });
    L.tri([mx - s[0] * 0.7, h * 0.6, mz - s[1] * 0.7], [mx + s[0] * 0.7, h * 0.6, mz + s[1] * 0.7], [tx, h, tz], cm, { dbl: true, j: 0.08 });
  }
});

// ------------------------------------------------------------------ mushrooms
function bigMushroom(c, x, z, H, R, capCol, spotCol, tilt = 0) {
  const { L, G } = c;
  c.at(x, 0, z, tilt ? [0, 0, tilt] : 0, () => {
    L.lathe([[0.22 * R, 0], [0.16 * R, H * 0.4], [0.13 * R, H * 0.85], [0, H * 0.85]], 6, 0xd8cfc0, { j: 0.08, grad: 0xb8a898 });
    L.at(0, H * 0.78, 0, () => {
      const cap = [[0.15 * R, 0.0], [R, 0.08 * H], [R * 0.95, 0.2 * H], [R * 0.7, 0.36 * H], [R * 0.35, 0.46 * H], [0, 0.5 * H]];
      L.lathe(cap, 8, capCol, { j: 0.1, grad: shade(capCol, 1.35) });
      G.at(0, 0, 0, () => G.lathe([[0.12 * R, 0.0], [R * 0.95, 0.075 * H]], 8, shade(spotCol, 0.55), { j: 0.03 }));
      // glowing spots on the cap surface
      for (let i = 0; i < 7; i++) {
        const k = 2 + (i % 3), a = i * 2.4 + 0.3, p0 = cap[k], p1 = cap[k + 1], u = 0.5, r = p0[0] + (p1[0] - p0[0]) * u, y = p0[1] + (p1[1] - p0[1]) * u;
        const dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy), nr = dy / l, ny = -dr / l;
        const ar = a + k;
        c.orient(r * Math.sin(ar), y + 0.0, r * Math.cos(ar), nr * Math.sin(ar), ny, nr * Math.cos(ar), () => G.gem(0.1 * R + (i % 2) * 0.04, spotCol, { sy: 0.4, seg: 5, j: 0.02 }));
      }
    });
  });
}
def('mushroom_big', { ...GL, ...GG, name: 'Giant mushroom', footprint: [1.5, 1.5], height: 2.6, variants: 3 }, (c) => {
  const v = c.v;
  const caps = [[0x7a3fa8, 0x9dffd0], [0x2f7a8a, 0x8affc8], [0xa8456a, 0xffd0a0]][v];
  bigMushroom(c, 0, 0, [2.0, 1.7, 1.45][v], [0.85, 0.75, 0.8][v], caps[0], caps[1]);
  bigMushroom(c, 0.65, 0.3, 0.95 + v * 0.1, 0.4, shade(caps[0], 1.15), caps[1], 0.1);
  bigMushroom(c, -0.45, 0.5, 0.7, 0.3, shade(caps[0], 0.9), caps[1], -0.15);
});
def('mushroom_small', { ...GL, ...GG, hasLights: true, name: 'Glow mushrooms', footprint: [0.9, 0.9], height: 0.4, variants: 3, solid: false }, (c) => {
  const { L, G } = c;
  const gc = [0x7affea, 0xb890ff, 0x9affa0][c.v];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + c.r(), r = i === 0 ? 0 : 0.18 + c.r() * 0.2, x = r * Math.sin(a), z = r * Math.cos(a), h = 0.12 + c.r() * 0.2, cr = 0.09 + c.r() * 0.07 + (i === 0 ? 0.05 : 0);
    L.at(x, 0, z, () => L.cyl(0.025, 0.02, h, 5, 0xd8cfc0, { j: 0.08 }));
    G.at(x, h - 0.01, z, () => G.lathe([[cr, 0], [cr * 0.8, cr * 0.5], [0, cr * 0.7]], 6, shade(gc, 0.75), { grad: gc, j: 0.05 }));
  }
  c.light(0, 0.3, 0, gc, 0.55, 5);
});

// ------------------------------------------------------------------ rocks
function rockCol(c) { return c.pick(P.rock); }
def('rock_a', { ...GL, name: 'Small rock', footprint: [1, 1], height: 0.7, variants: 3 }, (c) => {
  const { L } = c;
  const col = rockCol(c), r = 0.42 + c.r() * 0.12;
  sit(L, r, 0.8, 0, 0, () => rockChunk(L, r, col, P.moss, { sy: 0.8, sx: 1 + c.r() * 0.2, sz: 0.9 + c.r() * 0.2 }));
  sit(L, 0.2, 0.8, 0.45, 0.2, () => rockChunk(L, 0.2, shade(col, 0.9), P.moss));
  if (c.v) sit(L, 0.15, 0.8, -0.4, 0.3, () => rockChunk(L, 0.15, shade(col, 1.1), P.moss));
});
def('rock_b', { ...GL, name: 'Rock', footprint: [1.8, 1.8], height: 1.1, variants: 3 }, (c) => {
  const { L } = c;
  const col = rockCol(c);
  sit(L, 0.8, 0.85, 0, 0, () => rockChunk(L, 0.8, col, P.moss, { detail: 1, lump: 0.22, sy: 0.85, sx: 1 + c.r() * 0.2, sz: 0.85 + c.r() * 0.2 }));
  sit(L, 0.42, 0.8, 0.62, 0.3, () => rockChunk(L, 0.42, shade(col, 0.92), P.moss));
  sit(L, 0.28, 0.8, -0.5, 0.45, () => rockChunk(L, 0.28, shade(col, 1.08), P.moss));
  L.at(0.1, 1.0, 0.1, () => L.blob(0.35, P.mossD, { detail: 0, sy: 0.3, lump: 0.3, j: 0.15 }));
});
def('rock_c', { ...GL, name: 'Large rock', footprint: [2.8, 2.8], height: 1.9, variants: 3 }, (c) => {
  const { L } = c;
  const col = rockCol(c);
  sit(L, 1.25, 0.9, 0, 0, () => rockChunk(L, 1.25, col, P.moss, { detail: 1, lump: 0.22, sy: 0.9, sx: 1 + c.r() * 0.15 }));
  sit(L, 0.7, 0.8, 0.9, 0.5, () => rockChunk(L, 0.7, shade(col, 0.9), P.moss, { detail: 1, lump: 0.25 }));
  sit(L, 0.5, 0.8, -0.85, 0.6, () => rockChunk(L, 0.5, shade(col, 1.1), P.moss));
  sit(L, 0.4, 0.8, 0.2, -0.95, () => rockChunk(L, 0.4, shade(col, 0.85), P.moss));
  L.at(-0.2, 1.65, 0.1, () => L.blob(0.5, P.mossD, { detail: 0, sy: 0.3, lump: 0.3, j: 0.15 }));
});
def('boulder', { ...GL, name: 'Boulder', footprint: [3, 3], height: 2.2, variants: 3 }, (c) => {
  const { L } = c;
  const col = rockCol(c);
  sit(L, 1.35, 0.95, 0, 0, () => rockChunk(L, 1.35, col, P.moss, { detail: 1, lump: 0.2, sy: 0.95, topT: 0.55 }));
  sit(L, 0.75, 0.85, 0.75, 0.65, () => rockChunk(L, 0.75, shade(col, 0.88), P.moss, { detail: 1, lump: 0.25 }));
  sit(L, 0.55, 0.85, -0.85, 0.55, () => rockChunk(L, 0.55, shade(col, 1.08), P.moss, { detail: 0 }));
  L.at(-0.1, 1.9, -0.1, () => L.blob(0.6, P.mossD, { detail: 0, sy: 0.3, lump: 0.3, j: 0.15 }));
  for (let i = 0; i < 2; i++) { const a = c.r() * TAU; L.limb([0.9 * Math.sin(a), 0.2, 0.9 * Math.cos(a)], [1.1 * Math.sin(a + 0.3), 1.6, 1.1 * Math.cos(a + 0.3)], 0.05, 0.02, 3, 0x2e4a30, { j: 0.2 }); }
});

// ------------------------------------------------------------------ wood & ground clutter
def('log', { ...GL, name: 'Fallen log', footprint: [3, 1], height: 1.2, variants: 3 }, (c) => {
  const { L } = c;
  const col = c.pick([0x4a3d34, 0x5a4638, 0x40343a]), len = 1.5;
  L.limb([-len, 0.4, 0], [len, 0.42 + c.v * 0.04, 0.05], 0.42, 0.37, 7, col, { j: 0.1, top: P.moss, topT: 0.7, bottom: true });
  L.at(len, 0.42 + c.v * 0.04, 0.05, [0, 0, -Math.PI / 2], () => L.cyl(0.35, 0.35, 0.03, 7, 0xa89070, { j: 0.1 }));
  L.limb([-0.4, 0.7, 0], [-0.55, 1.1 + c.r() * 0.2, 0.25], 0.07, 0.03, 4, col, { j: 0.1 });
  L.limb([0.5, 0.7, 0.1], [0.8, 0.95 + c.r() * 0.2, -0.2], 0.06, 0.025, 4, col, { j: 0.1 });
  L.at(0.1, 0.8, 0.05, () => L.blob(0.3, P.mossD, { detail: 0, sy: 0.3, sx: 1.8, j: 0.15 }));
  for (let i = 0; i < 2 + c.v; i++) L.at(c.rr(-1, 1), 0.65, 0.4, [0.8, 0, 0], () => L.cyl(0.14, 0.12, 0.05, 6, 0xc8b898, { j: 0.12, bottom: true }));
});
def('stump', { ...GL, name: 'Tree stump', footprint: [1, 1], height: 0.9, variants: 3 }, (c) => {
  const { L } = c;
  const h = 0.6 + c.v * 0.14, col = c.pick([0x5a4a40, 0x6a5444, 0x52424a]);
  L.lathe([[0.75, 0], [0.55, 0.25], [0.5, h], [0, h]], 7, col, { j: 0.1, top: 0xa89070, topT: 0.9 });
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + c.r(); L.limb([0.35 * Math.sin(a), h * 0.4, 0.35 * Math.cos(a)], [0.8 * Math.sin(a), 0.0, 0.8 * Math.cos(a)], 0.09, 0.03, 4, col, { j: 0.1 }); }
  L.at(0, h, 0, () => { L.cyl(0.38, 0.38, 0.015, 7, 0x8a7050, { j: 0.06 }); L.cyl(0.17, 0.17, 0.025, 7, 0xa89070, { j: 0.06 }); });
  L.at(0.2, h - 0.05, 0.15, () => L.blob(0.18, P.moss, { detail: 0, sy: 0.4, j: 0.15 }));
});
def('grave', { ...GL, name: 'Grave', footprint: [1, 1.5], height: 1.1, variants: 3 }, (c) => {
  const { L } = c;
  L.at(0, 0.15, 0.2, () => L.blob(0.6, 0x3e4a3a, { detail: 1, lump: 0.1, sx: 0.65, sy: 0.4, sz: 1.2, j: 0.1, top: 0x4a6a44, topT: 0.4 }));
  L.at(0, 0, -0.55, [0, 0, [0.0, 0.12, -0.1][c.v]], () => {
    if (c.v === 0) L.extrude([[-0.38, 0], [0.38, 0], [0.38, 0.75], ...[1, 2, 3, 4].map((i) => [0.38 * Math.cos((i / 5) * Math.PI), 0.75 + 0.38 * Math.sin((i / 5) * Math.PI)]), [-0.38, 0.75]], 0.16, P.stone, { j: 0.08, top: P.moss, topT: 0.8 });
    else if (c.v === 1) L.extrude([[-0.4, 0], [0.4, 0], [0.4, 0.9], [0.1, 1.0], [-0.1, 0.8], [-0.4, 0.95]], 0.16, P.stoneD, { j: 0.08 });
    else { L.box(0.7, 0.8, 0.16, P.stone, { j: 0.08 }); L.at(0, 0.8, 0, () => L.frustum(0.7, 0.16, 0.3, 0.16, 0.2, P.stone, { j: 0.08 })); L.quad([-0.04, 0.35, 0.09], [0.04, 0.35, 0.09], [0.04, 0.7, 0.09], [-0.04, 0.7, 0.09], 0x4a4858, { j: 0 }); L.quad([-0.16, 0.55, 0.09], [0.16, 0.55, 0.09], [0.16, 0.62, 0.09], [-0.16, 0.62, 0.09], 0x4a4858, { j: 0 }); }
  });
  for (let i = 0; i < 2; i++) L.at(c.rr(-0.35, 0.35), 0.1, c.rr(0.2, 0.7), () => L.blob(0.12, P.rock[i], { detail: 0, sy: 0.7, j: 0.1 }));
  L.at(0.25, 0.0, 0.5, () => { L.limb([0, 0, 0], [0.03, 0.22, 0], 0.012, 0.008, 3, 0x3a6a40, { j: 0 }); L.at(0.03, 0.24, 0, () => L.blob(0.04, 0x8a60b0, { detail: 0, j: 0 })); });
});
def('grave_cross', { ...GL, name: 'Grave cross', footprint: [1, 1.5], height: 1.3, variants: 3 }, (c) => {
  const { L } = c;
  L.at(0, 0.12, 0.2, () => L.blob(0.55, 0x3e4a3a, { detail: 1, lump: 0.1, sx: 0.65, sy: 0.4, sz: 1.2, j: 0.1, top: 0x4a6a44, topT: 0.4 }));
  const tilt = [0.12, -0.18, 0.05][c.v], stone = c.v === 2;
  L.at(0, 0, -0.5, [0, 0, tilt], () => {
    if (stone) { L.box(0.2, 1.1, 0.14, P.stone, { j: 0.08 }); L.at(0, 0.65, 0, () => L.box(0.7, 0.18, 0.14, P.stone, { j: 0.08, top: P.moss, topT: 0.8 })); L.at(0, 0, 0, () => L.box(0.45, 0.2, 0.4, P.stoneD, { j: 0.1 })); }
    else { L.box(0.12, 1.3, 0.1, P.wood, { j: 0.12 }); L.at(0, 0.85, 0, () => L.box(0.65, 0.12, 0.09, P.woodD, { j: 0.12 })); L.at(0, 1.1, 0.0, () => L.box(0.0 + 0.1, 0.1, 0.12, P.woodD, { j: 0.1 })); }
  });
  L.at(0.2, 0.0, 0.1, () => L.blob(0.1, P.rock[1], { detail: 0, sy: 0.7, j: 0.1 }));
  if (c.v === 1) L.limb([-0.35, 0.3, 0.2], [-0.6, 0.12, 0.6], 0.03, 0.03, 3, P.wood, { j: 0.1 });
});
function bone(L, a, b, r, col = P.bone) {
  L.limb(a, b, r, r, 5, col, { j: 0.08 });
  for (const e of [a, b]) L.at(e[0], e[1], e[2], () => L.blob(r * 1.7, col, { detail: 0, j: 0.08, lump: 0.1 }));
}
function skull(c, L, x, y, z, ry, s = 1, glowEyes = null) {
  L.at(x, y, z, ry, () => {
    L.at(0, 0.17 * s, 0, () => L.blob(0.17 * s, P.bone, { detail: 0, lump: 0.08, sy: 0.9, sz: 1.05, j: 0.08 }));
    L.at(0, 0.03 * s, 0.1 * s, () => L.box(0.15 * s, 0.1 * s, 0.14 * s, P.boneD, { j: 0.08 }));
    for (const sx of [-1, 1]) L.quad([sx * 0.085 * s - 0.04 * s, 0.17 * s, 0.17 * s + 0.003], [sx * 0.085 * s + 0.04 * s, 0.17 * s, 0.17 * s + 0.003], [sx * 0.085 * s + 0.04 * s, 0.25 * s, 0.17 * s + 0.003], [sx * 0.085 * s - 0.04 * s, 0.25 * s, 0.17 * s + 0.003], 0x1a1618, { j: 0 });
    if (glowEyes) for (const sx of [-1, 1]) c.G.at(sx * 0.085 * s, 0.2 * s, 0.185 * s, () => c.G.gem(0.03 * s, glowEyes, { seg: 4, sy: 0.7, j: 0 }));
  });
}
def('bones', { ...GL, name: 'Scattered bones', footprint: [1.4, 1.4], height: 0.3, variants: 3, solid: false }, (c) => {
  const { L } = c;
  skull(c, L, c.rr(-0.3, 0.3), 0.0, c.rr(-0.3, 0.3), c.r() * TAU);
  for (let i = 0; i < 2; i++) { const a = c.r() * TAU, x = c.rr(-0.4, 0.4), z = c.rr(-0.4, 0.4); bone(L, [x, 0.06, z], [x + 0.45 * Math.sin(a), 0.06, z + 0.45 * Math.cos(a)], 0.035); }
  for (let i = 0; i < 3 + c.v; i++) { const a = c.r() * TAU, x = c.rr(-0.5, 0.5), z = c.rr(-0.5, 0.5); L.limb([x, 0.05, z], [x + 0.25 * Math.sin(a), 0.14, z + 0.25 * Math.cos(a)], 0.025, 0.015, 4, P.bone, { j: 0.1 }); }
  for (let i = 0; i < 4; i++) L.at(c.rr(-0.6, 0.6), 0.03, c.rr(-0.6, 0.6), () => L.blob(0.04, P.boneD, { detail: 0, j: 0.1 }));
});
def('fence', { ...GL, name: 'Broken fence', footprint: [2, 0.4], height: 1.2, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v;
  const posts = [[-0.95, 0.04], [0.0, -0.1 * (v - 1)], [0.95, 0.12 * (1 - v * 0.5)]];
  posts.forEach(([x, t], i) => L.at(x, 0, 0, [0, 0, t], () => { L.box(0.14, 1.15 - (i === v ? 0.35 : 0), 0.14, P.woodD, { j: 0.12 }); L.at(0, (1.15 - (i === v ? 0.35 : 0)), 0, () => L.frustum(0.14, 0.14, 0.04, 0.04, 0.08, P.woodD, { j: 0.1 })); }));
  for (const y of [0.5, 0.88]) {
    L.limb([-0.95, y, 0.06], [0.0, y + (v === 1 ? 0.02 : 0), 0.06], 0.045, 0.045, 4, P.wood, { j: 0.1 });
    if (!(v === 2 && y > 0.8) && !(v === 0 && y < 0.6)) L.limb([0.0, y, 0.06], [0.95, y - 0.02, 0.06], 0.045, 0.045, 4, P.wood, { j: 0.1 });
    else L.limb([0.0, y, 0.06], [0.45, y - 0.45, 0.14], 0.045, 0.04, 4, P.wood, { j: 0.1 });
  }
  L.at(-0.5, 0, 0.12, () => L.box(0.1, 0.8, 0.04, P.wood, { j: 0.1 }));
  L.at(0.5, 0.05, 0.12, [0, 0.1, 0.18], () => L.box(0.1, 0.7, 0.04, P.wood, { j: 0.1 }));
});
def('scarecrow_post', { ...GL, ...GG, name: 'Scarecrow', footprint: [0.9, 0.9], height: 2.5, variants: 2 }, (c) => {
  const { L, G } = c;
  L.cyl(0.07, 0.06, 2.4, 5, P.woodD, { j: 0.1 });
  L.at(0, 1.55, 0, [0, 0, 0.06], () => L.box(1.5, 0.08, 0.08, P.wood, { j: 0.1 }));
  L.at(0, 0.95, 0, () => L.lathe([[0.3, 0], [0.22, 0.4], [0.16, 0.75], [0, 0.8]], 6, 0x6a5a40, { j: 0.15, grad: 0x8a7a50 }));
  for (let i = 0; i < 4; i++) L.tri([-0.28 + i * 0.18, 0.95, 0.12], [-0.12 + i * 0.18, 0.95, 0.12], [-0.2 + i * 0.18 + c.rr(-0.04, 0.04), 0.5 - c.r() * 0.15, 0.14], 0x5a4a38, { dbl: true, j: 0.15 });
  for (const s of [-1, 1]) { L.quad([s * 0.2, 1.62, 0], [s * 0.75, 1.55, 0], [s * 0.78, 1.15, 0], [s * 0.3, 1.2, 0], 0x6a5a40, { dbl: true, j: 0.15 }); L.tri([s * 0.76, 1.55, 0], [s * 0.78, 1.15, 0], [s * 0.9, 1.3, 0], 0x6a5a40, { dbl: true, j: 0.15 }); for (let k = 0; k < 3; k++) L.limb([s * 0.78, 1.18, 0], [s * (0.86 + k * 0.03), 0.95, 0.02 * k], 0.012, 0.005, 3, P.boneD, { j: 0.2 }); }
  L.at(0, 1.9, 0, () => L.blob(0.2, 0x8a7a58, { detail: 0, lump: 0.12, sy: 1.05, j: 0.1 }));
  L.at(0, 2.05, 0, () => { L.cyl(0.38, 0.38, 0.04, 7, 0x2e2630, { j: 0.1 }); L.at(0, 0.03, 0, () => L.cone(0.2, 0.42, 6, 0x2e2630, { j: 0.1, grad: 0x4e4056 })); });
  for (const s of [-1, 1]) G.at(s * 0.07, 1.92, 0.17, () => G.gem(0.035, 0xff8a30, { seg: 4, sy: 0.7, j: 0 }));
  L.at(0, 0.0, 0, () => L.blob(0.22, P.rock[0], { detail: 0, sy: 0.5, j: 0.12 }));
  if (c.v) L.at(0.85, 1.6, 0, [0, 0, 0.3], () => L.quad([0, 0, 0], [0.1, -0.3, 0], [0.0, -0.5, 0], [-0.05, -0.2, 0], 0x1a1620, { dbl: true, j: 0 }));
});
def('ruin_wall', { ...GL, name: 'Ruined wall', footprint: [4, 1.4], height: 2.6, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, sc = [P.stone, 0x7c7a8c, 0x8a8696][v];
  // three standing sections of different heights, built from stone courses
  const cols = [[-1.3, 2.5 - v * 0.3], [-0.1, 1.4 + v * 0.2], [1.15, 2.1 + v * 0.1]];
  for (const [x, h] of cols) {
    const w = 1.15 + c.r() * 0.15; let y = 0, k = 0;
    while (y < h - 0.1) { const bh = 0.5 + c.r() * 0.2, hh = Math.min(bh, h - y); L.at(x + c.rr(-0.03, 0.03), y, c.rr(-0.03, 0.03), () => L.box(w, hh, 1.0, shade(sc, 0.9 + c.r() * 0.2), { j: 0.08 })); y += hh; k++; }
    L.at(x, h - 0.02, 0, () => L.blob(w * 0.45, P.moss, { detail: 0, sy: 0.22, sz: 1.2, lump: 0.25, j: 0.12 }));
  }
  L.at(-0.7, 0.0, 0.0, () => L.box(0.8, 0.95, 0.95, shade(sc, 0.85), { j: 0.08 }));
  // arch-hole remnant: lintel stub
  L.at(-0.2, 1.4, 0, 0.04, () => L.box(1.0, 0.25, 1.1, shade(sc, 1.05), { j: 0.08 }));
  for (let i = 0; i < 3; i++) L.at(c.rr(-1.7, 1.7), 0, 0.55 + c.r() * 0.12, c.r() * 0.6, () => L.box(0.4 + c.r() * 0.2, 0.26, 0.32, shade(sc, 0.8 + c.r() * 0.2), { j: 0.1 }));
  for (let i = 0; i < 3; i++) { const x = c.rr(-1.8, 1.8); L.limb([x, 0.3, 0.57], [x + c.rr(-0.1, 0.1), 1.5 + c.r() * 0.6, 0.6], 0.025, 0.015, 3, 0x2e5a38, { j: 0.2 }); }
});
def('ruin_pillar', { ...GL, name: 'Ruined pillar', footprint: [1.6, 1.8], height: 3.4, variants: 3 }, (c) => {
  const { L } = c;
  const v = c.v, h = [3.4, 2.4, 3.0][v], sc = [P.stone, 0x7c7a8c, 0x8a8696][v];
  L.box(1.2, 0.3, 1.2, shade(sc, 0.85), { j: 0.08 });
  L.at(0, 0.3, 0, () => L.cyl(0.62, 0.56, 0.18, 8, shade(sc, 1.05), { j: 0.06, rot: 0.2 }));
  L.at(0, 0.48, 0, 0.2, () => L.cyl(0.48, 0.44, h - 0.9, 8, sc, { j: 0.1, rot: 0.2 }));
  // jagged broken top
  L.at(0, h - 0.42, 0, 0.2, () => L.prism(0.44, [0.38, 0.1, 0.3, 0.0, 0.34, 0.14, 0.4, 0.05], shade(sc, 0.95), { j: 0.12, rot: 0.2 }));
  // fallen drum
  L.at(0.2, 0.4, 0.55, [0, 0.2, Math.PI / 2], () => L.cyl(0.38, 0.38, 0.55, 8, shade(sc, 0.9), { j: 0.1, bottom: true }));
  L.at(-0.55, 0.0, 0.62, 0.5, () => L.box(0.4, 0.24, 0.34, shade(sc, 0.8), { j: 0.1 }));
  L.at(0.1, 1.2, 0.35, () => L.blob(0.28, P.mossD, { detail: 0, sy: 0.5, lump: 0.3, j: 0.15 }));
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + c.r(); L.limb([0.46 * Math.sin(a), 0.4, 0.46 * Math.cos(a)], [0.5 * Math.sin(a + 0.5), 1.6 + c.r() * 0.8, 0.5 * Math.cos(a + 0.5)], 0.03, 0.015, 3, 0x2e5a38, { j: 0.2 }); }
});
def('lantern_post', { ...GL, ...GG, hasLights: true, name: 'Lantern post', footprint: [0.5, 0.5], height: 3.2, variants: 2 }, (c) => {
  const { L, G } = c;
  L.cyl(0.26, 0.22, 0.35, 6, P.stoneD, { j: 0.1 });
  L.at(0, 0.35, 0, () => L.cyl(0.07, 0.055, 2.55, 6, P.iron, { j: 0.08 }));
  L.at(0, 0.9, 0, () => L.cyl(0.11, 0.11, 0.1, 6, P.iron, { j: 0.05 }));
  L.at(0, 2.8, 0, () => L.cyl(0.1, 0.08, 0.1, 6, P.iron, { j: 0.05 }));
  // curved arm and hanging lantern
  const s = c.v ? -1 : 1;
  L.limb([0, 2.85, 0], [s * 0.2, 3.1, 0], 0.045, 0.04, 4, P.iron, { j: 0.05 });
  L.limb([s * 0.2, 3.1, 0], [s * 0.5, 3.12, 0], 0.04, 0.035, 4, P.iron, { j: 0.05 });
  L.limb([s * 0.5, 3.12, 0], [s * 0.55, 2.95, 0], 0.03, 0.03, 4, P.iron, { j: 0.05 });
  const lx = s * 0.55, ly = 2.45;
  L.at(lx, ly, 0, () => {
    L.box(0.26, 0.05, 0.26, P.iron, { j: 0 });
    L.at(0, 0.38, 0, () => L.frustum(0.34, 0.34, 0.08, 0.08, 0.14, P.iron, { j: 0 }));
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.at(px * 0.115, 0.05, pz * 0.115, () => L.box(0.03, 0.33, 0.03, P.iron, { j: 0 }));
  });
  G.at(lx, ly + 0.05, 0, () => G.box(0.2, 0.3, 0.2, 0xffe0a0, { grad: 0xffa030, j: 0.02 }));
  c.light(lx, ly + 0.2, 0, 0xffa84a, 1.2, 10);
});
def('signpost', { ...GL, name: 'Signpost', footprint: [0.6, 0.6], height: 2.4, variants: 3 }, (c) => {
  const { L } = c;
  L.at(0, 0, 0, () => { L.lathe([[0.2, 0], [0.12, 0.2], [0.09, 2.3], [0, 2.4]], 5, P.wood, { j: 0.1 }); });
  L.at(0, 0.0, 0, () => L.blob(0.22, P.rock[0], { detail: 0, sy: 0.4, j: 0.12, top: P.moss }));
  const boards = [[1.75, 0.55, 0.9, 0.0], [1.4, -0.45, -0.8, 0]].slice(0, 1 + (c.v > 0 ? 1 : 0));
  if (c.v === 2) boards.push([1.05, 2.6, 0.7, 0]);
  for (const [y, rot, len] of boards) L.at(0, y, 0, rot, () => {
    L.extrude([[-0.4, -0.13], [0.5, -0.13], [0.85, 0.0], [0.5, 0.13], [-0.4, 0.13]], 0.07, P.wood, { j: 0.1 });
    L.at(0, 0, 0.05, () => { L.quad([-0.25, -0.03, 0], [0.45, -0.03, 0], [0.45, 0.03, 0], [-0.25, 0.03, 0], 0x2e2430, { j: 0 }); });
  });
  L.at(0, 0.0, 0, () => { });
});
