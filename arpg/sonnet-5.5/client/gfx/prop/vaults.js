// The Ember Vaults: black basalt, ember orange, ash grey, cold blue.
import { def, shade, mix, TAU, flame } from './kit.js';
import { rockChunk } from './shared.js';

const VA = { biome: 'vaults', solid: true, hasGlow: false, hasLights: false };
const GG = { hasGlow: true };
const V = {
  basalt: [0x4a4960, 0x403f54, 0x55546a, 0x3a394c], basaltL: 0x66657e, ash: 0x8a8686, ashD: 0x625f62, blue: 0x4a6fa5, blueD: 0x2f4468,
  ember: 0xff7a1e, emberHot: 0xffc050, emberRed: 0xff3a1a, iron: 0x3a3c48, ironL: 0x5e6272, bone: 0xd8d0b8, boneD: 0xb0a68e, rust: 0x6a3a28,
  stone: 0x6a697e, stoneL: 0x7e7d96,
};
const pickB = (c) => c.pick(V.basalt);

def('basalt_column', { ...VA, name: 'Basalt columns', footprint: [2, 2], height: 5.3, variants: 3 }, (c) => {
  const { L } = c;
  const n = 6, v = c.v;
  const spec = [[0, 0, 4.6 + v * 0.3, 0.46]];
  for (let i = 0; i < n - 1; i++) { const a = (i / (n - 1)) * TAU + v * 0.7, r = 0.74 + c.r() * 0.08; spec.push([r * Math.sin(a), r * Math.cos(a), 1.6 + c.r() * 2.6, 0.34 + c.r() * 0.1]); }
  spec.sort((a, b) => a[2] - b[2]);
  for (const [x, z, h, r] of spec) {
    const dir = c.r() * TAU, tilt = 0.15 + c.r() * 0.45, base = pickB(c), hs = [];
    for (let k = 0; k < 6; k++) hs.push(h + Math.sin(dir + (k / 6) * TAU) * tilt);
    L.at(x, 0, z, c.r(), () => {
      L.prism(r, hs, base, { j: 0.1, grad: shade(base, 1.35), rot: 0 });
      L.at(0, hs[0] * 0.0, 0, () => L.prism(r * 1.04, [0.35, 0.3, 0.5, 0.25, 0.4, 0.3], shade(base, 0.8), { j: 0.12, rot: 0 }));
    });
  }
  L.at(0.9, 0, 0.9, 0.5, () => L.prism(0.3, [0.3, 0.1, 0.25, 0.05, 0.3, 0.12], V.basalt[1], { j: 0.12 }));
});
def('lava_rock', { ...VA, ...GG, hasLights: true, name: 'Lava rock', footprint: [2.6, 2.2], height: 1.3, variants: 3 }, (c) => {
  const { L, G } = c;
  G.at(0, 0.45, 0, () => G.blob(0.72, 0xd8480e, { detail: 1, lump: 0.05, sy: 0.7, grad: V.ember, j: 0.05 }));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + c.v + c.r() * 0.3, r = 0.64;
    L.at(r * Math.sin(a), 0.48, r * Math.cos(a), () => L.blob(0.46, pickB(c), { detail: 0, lump: 0.22, sy: 0.95, j: 0.14 }));
  }
  L.at(0, 1.0, 0, () => L.blob(0.45, pickB(c), { detail: 0, lump: 0.2, sy: 0.6, j: 0.14 }));
  L.at(1.05, 0.2, 0.3, () => L.blob(0.22, pickB(c), { detail: 0, sy: 0.7, j: 0.14 }));
  // glowing cracks on the ground
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + c.r() * 0.5, w = 0.08;
    let px = 0.85 * Math.sin(a), pz = 0.85 * Math.cos(a);
    for (let k = 0; k < 3; k++) {
      const na = a + c.rr(-0.5, 0.5), ln = 0.15 + c.r() * 0.15, nx = px + ln * Math.sin(na), nz = pz + ln * Math.cos(na), dx = Math.cos(na) * w * (1 - k * 0.25), dz = -Math.sin(na) * w * (1 - k * 0.25);
      G.quad([px - dx, 0.03, pz - dz], [px + dx, 0.03, pz + dz], [nx + dx * 0.6, 0.03, nz + dz * 0.6], [nx - dx * 0.6, 0.03, nz - dz * 0.6], k ? V.ember : V.emberHot, { j: 0.05 });
      px = nx; pz = nz;
    }
  }
  c.light(0, 0.8, 0, 0xff6a1a, 0.9, 7);
});
def('obsidian_spike', { ...VA, name: 'Obsidian spikes', footprint: [1.4, 1.4], height: 3, variants: 3 }, (c) => {
  const { L } = c;
  const n = 4 + (c.v > 1 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + c.v, r = i === 0 ? 0 : 0.35 + c.r() * 0.15, h = i === 0 ? 3.0 : 1.2 + c.r() * 1.3, rad = i === 0 ? 0.36 : 0.22 + c.r() * 0.08;
    const lx = Math.sin(a) * (0.15 + c.r() * 0.2), lz = Math.cos(a) * (0.15 + c.r() * 0.2);
    L.limb([r * Math.sin(a), -0.05, r * Math.cos(a)], [r * Math.sin(a) + lx * h * 0.3, h, r * Math.cos(a) + lz * h * 0.3], rad, 0.02, 4, 0x25253d, { j: 0.3, grad: 0x8a9acc, rot: a });
  }
  L.at(0, 0.0, 0, () => { for (let i = 0; i < 3; i++) L.at(0.7 * Math.sin(i * 2.4 + c.v), 0.1, 0.7 * Math.cos(i * 2.4 + c.v), () => L.blob(0.22 + c.r() * 0.1, pickB(c), { detail: 0, sy: 0.7, j: 0.14 })); });
});
def('ember_crystal', { ...VA, ...GG, hasLights: true, name: 'Ember crystals', footprint: [1.6, 1.6], height: 2.4, variants: 3 }, (c) => {
  const { L, G } = c;
  for (let i = 0; i < 3; i++) L.at(0.65 * Math.sin(i * 2.2 + c.v), 0.12, 0.65 * Math.cos(i * 2.2 + c.v), () => L.blob(0.33 + c.r() * 0.12, pickB(c), { detail: 0, sy: 0.65, lump: 0.28, j: 0.14 }));
  L.at(0, 0.1, 0, () => L.blob(0.45, pickB(c), { detail: 0, sy: 0.6, lump: 0.28, j: 0.14 }));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + c.v * 1.3, h = i === 0 ? 2.3 : 1.0 + c.r() * 1.0, r = i === 0 ? 0.3 : 0.14 + c.r() * 0.08, lean = i === 0 ? 0.12 : 0.35 + c.r() * 0.3, rad = i === 0 ? 0 : 0.28;
    const col = [V.ember, V.emberRed, V.ember][i % 3], tip = V.emberHot;
    const bx = rad * Math.sin(a), bz = rad * Math.cos(a), dx = Math.sin(a) * lean, dz = Math.cos(a) * lean, len = Math.hypot(dx, h, dz);
    c.orient(bx, 0.1, bz, dx, h, dz, () => G.lathe([[r, 0], [r * 1.08, len * 0.62], [0, len]], 6, col, { grad: tip, j: 0.1, rot: i }));
  }
  c.light(0, 1.0, 0, 0xff6a1a, 1.1, 8);
});
def('ash_pile', { ...VA, ...GG, name: 'Ash pile', footprint: [1.4, 1.4], height: 0.3, variants: 3, solid: false }, (c) => {
  const { L, G } = c;
  L.at(0, 0.12, 0, () => L.blob(0.55, V.ash, { detail: 1, lump: 0.2, sy: 0.35, j: 0.1, grad: V.ashD }));
  for (let i = 0; i < 3; i++) L.at(0.45 * Math.sin(i * 2.3 + c.v), 0.07, 0.45 * Math.cos(i * 2.3 + c.v), () => L.blob(0.3, c.pick([V.ash, V.ashD, 0x726e70]), { detail: 0, lump: 0.25, sy: 0.35, j: 0.12 }));
  for (let i = 0; i < 3; i++) { const a = c.r() * TAU; L.limb([0.1 * i - 0.1, 0.18, 0], [0.5 * Math.sin(a), 0.1 + c.r() * 0.1, 0.5 * Math.cos(a)], 0.035, 0.025, 4, 0x1a1618, { j: 0.12 }); }
  for (let i = 0; i < 3; i++) { const a = c.r() * TAU, r = 0.2 + c.r() * 0.3; G.at(r * Math.sin(a), 0.2, r * Math.cos(a), () => G.gem(0.04, i % 2 ? V.ember : V.emberHot, { seg: 4, sy: 0.7, j: 0 })); }
});
function bone(L, a, b, r, col = V.bone) { L.limb(a, b, r, r, 5, col, { j: 0.08 }); for (const e of [a, b]) L.at(e[0], e[1], e[2], () => L.blob(r * 1.7, col, { detail: 0, j: 0.08, lump: 0.1 })); }
def('bone_pile', { ...VA, name: 'Bone pile', footprint: [1.6, 1.6], height: 0.8, variants: 3 }, (c) => {
  const { L } = c;
  L.at(0, 0.1, 0, () => L.blob(0.6, V.boneD, { detail: 0, lump: 0.3, sy: 0.4, j: 0.12 }));
  for (let i = 0; i < 4; i++) { const a = c.r() * TAU, r = c.r() * 0.45, x = r * Math.sin(a), z = r * Math.cos(a), la = c.r() * TAU; bone(L, [x, 0.25 + c.r() * 0.2, z], [x + 0.7 * Math.sin(la), 0.15 + c.r() * 0.4, z + 0.7 * Math.cos(la)], 0.045); }
  for (let i = 0; i < 6; i++) { const a = c.r() * TAU, r = c.r() * 0.5; L.limb([r * Math.sin(a), 0.2, r * Math.cos(a)], [r * Math.sin(a) + 0.25, 0.55 + c.r() * 0.3, r * Math.cos(a) + 0.1], 0.03, 0.015, 4, V.bone, { j: 0.1 }); }
  L.at(0.15, 0.4, 0.2, c.r() * TAU, () => {
    L.at(0, 0.17, 0, () => L.blob(0.18, V.bone, { detail: 0, lump: 0.08, sy: 0.92, sz: 1.05, j: 0.08 }));
    L.at(0, 0.02, 0.1, () => L.box(0.15, 0.1, 0.14, V.boneD, { j: 0.08 }));
    for (const s of [-1, 1]) L.quad([s * 0.085 - 0.04, 0.17, 0.18], [s * 0.085 + 0.04, 0.17, 0.18], [s * 0.085 + 0.04, 0.25, 0.18], [s * 0.085 - 0.04, 0.25, 0.18], 0x1a1618, { j: 0 });
  });
});
def('ribcage', { ...VA, name: 'Giant ribcage', footprint: [4.0, 2.6], height: 2.3, variants: 2 }, (c) => {
  const { L } = c;
  const n = 5;
  L.limb([-1.45, 0.25, 0], [1.45, 0.2, 0.05], 0.16, 0.14, 5, V.boneD, { j: 0.08 });
  for (let i = 0; i < 5; i++) L.at(-1.2 + i * 0.6, 0.25, 0, () => L.gem(0.18, V.bone, { seg: 5, j: 0.08, sy: 0.8 }));
  for (let i = 0; i < n; i++) {
    const x = -1.1 + i * 0.55, sc = 0.82 + 0.25 * Math.sin((i / (n - 1)) * Math.PI);
    for (const s of [-1, 1]) {
      const tilt = 0.12 * s * (c.v ? 1 : -1), pts = [];
      const phis = s > 0 || i === 1 || i === 3 ? [0.0, 0.5, 1.0, 1.45] : [0.0, 0.5, 0.9];
      for (const phi of phis) pts.push([x + tilt * Math.sin(phi), 0.25 + Math.sin(phi) * 1.95 * sc * (phi > 1.2 ? 0.98 : 1) , s * (0.15 + Math.cos(phi) * 0.95 * sc * (1 - (phi > 1.3 ? 0.0 : 0)))]);
      for (let k = 0; k < pts.length - 1; k++) L.limb(pts[k], pts[k + 1], 0.1 - k * 0.018, 0.1 - (k + 1) * 0.018, 3, k % 2 ? V.bone : V.boneD, { j: 0.1 });
    }
  }
  L.at(-1.7, 0.0, 0.25, 0.3, () => L.blob(0.28, V.boneD, { detail: 0, sy: 0.5, j: 0.1 }));
  L.at(1.5, 0.0, -0.4, 0.3, () => L.blob(0.2, V.ashD, { detail: 0, sy: 0.5, j: 0.1 }));
});

function knight(c, o = {}) {
  const { L, G } = c;
  const st = o.stone ?? V.stone, hi = shade(st, 1.22), lo = shade(st, 0.82);
  L.box(1.4, 0.4, 1.4, V.basalt[1], { j: 0.1 });
  L.at(0, 0.4, 0, () => L.frustum(1.2, 1.2, 1.0, 1.0, 0.12, V.basalt[2], { j: 0.1 }));
  const y0 = 0.52;
  for (const s of [-1, 1]) {
    L.at(s * 0.23, y0, 0, () => { L.frustum(0.3, 0.38, 0.26, 0.3, 0.55, st, { j: 0.1 }); L.at(0, 0.55, 0.03, () => L.box(0.3, 0.26, 0.34, hi, { j: 0.1 })); L.at(0, 0.81, 0, () => L.frustum(0.32, 0.34, 0.34, 0.3, 0.5, st, { j: 0.1 })); });
  }
  const ty = y0 + 1.35;
  L.at(0, ty, 0, () => L.frustum(0.78, 0.56, 0.66, 0.46, 0.26, lo, { j: 0.1 }));
  L.at(0, ty + 0.26, 0, () => L.frustum(0.66, 0.46, 0.84, 0.52, 0.78, st, { j: 0.1, grad: hi }));
  L.at(0, ty + 0.6, 0.25, () => L.box(0.3, 0.1, 0.06, hi, { j: 0 }));
  for (const s of [-1, 1]) {
    L.at(s * 0.5, ty + 0.98, 0, () => L.blob(0.24, hi, { detail: 0, lump: 0.1, sy: 0.8, j: 0.1 }));
    L.limb([s * 0.48, ty + 0.85, 0.05], [s * 0.2, ty + 0.38, 0.5], 0.11, 0.1, 5, st, { j: 0.1 });
  }
  const hy = ty + 1.08;
  L.at(0, hy, 0, () => {
    L.cyl(0.14, 0.16, 0.14, 6, lo, { j: 0.1 });
    L.at(0, 0.12, 0, () => L.blob(0.27, st, { detail: 0, lump: 0.04, sy: 1.15, j: 0.1, grad: hi }));
    L.at(0, 0.17, 0.2, () => L.box(0.3, 0.07, 0.1, 0x14141c, { j: 0 }));
    L.at(0, 0.38, -0.02, () => L.limb([0, 0, 0], [0, 0.3, -0.35], 0.07, 0.02, 4, lo, { j: 0.12 }));
  });
  G.at(0, hy + 0.27, 0.255, () => G.box(0.24, 0.035, 0.02, 0x7ab0ff, { j: 0 }));
  const sz = 0.55, hy2 = ty + 0.42;
  L.at(0, 0.52, sz, () => {
    L.box(0.2, hy2 - 0.52 - 0.1, 0.07, 0x9aa0b4, { j: 0.1, grad: 0xc8d0e0 });
    L.at(0, hy2 - 0.52 - 0.14, 0, () => L.box(0.9, 0.11, 0.12, V.ironL, { j: 0.1 }));
    L.at(0, hy2 - 0.52 - 0.03, 0, () => L.cyl(0.05, 0.05, 0.4, 5, V.iron, { j: 0.1 }));
    L.at(0, hy2 - 0.52 + 0.36, 0, () => L.blob(0.09, V.ironL, { detail: 0, j: 0.1 }));
  });
  L.slab([-0.42, ty + 0.9, -0.34], [0.42, ty + 0.9, -0.34], [0.5, y0 + 0.25, -0.6], [-0.5, y0 + 0.25, -0.6], 0.07, shade(V.basalt[0], 1.1), { j: 0.1 });
  L.at(0.3, ty + 1.2, 0.1, () => L.blob(0.14, 0x4a7050, { detail: 0, sy: 0.4, j: 0.15 }));
}
def('statue_knight', { ...VA, ...GG, name: 'Knight statue', footprint: [1.5, 1.5], height: 3.6, variants: 2 }, (c) => {
  knight(c, { stone: c.v ? 0x5a5868 : V.stone });
  c.at(0, 0, 0, 0, () => { });
});
def('statue_broken', { ...VA, name: 'Broken statue', footprint: [3.2, 2.8], height: 2.7, variants: 3 }, (c) => {
  const { L } = c;
  const st = V.stone, hi = shade(st, 1.2);
  L.box(1.4, 0.4, 1.4, V.basalt[1], { j: 0.1 });
  L.at(0, 0.4, 0, () => L.frustum(1.2, 1.2, 1.0, 1.0, 0.12, V.basalt[2], { j: 0.1 }));
  const y0 = 0.52;
  L.at(-0.26, y0, 0, () => { L.frustum(0.34, 0.4, 0.3, 0.32, 0.55, st, { j: 0.1 }); L.at(0, 0.55, 0.02, () => L.box(0.34, 0.3, 0.36, hi, { j: 0.1 })); L.at(0, 0.85, 0, () => L.prism(0.2, [0.5, 0.15, 0.4, 0.05, 0.45, 0.2], st, { j: 0.12 })); });
  L.at(0.26, y0, 0, () => { L.frustum(0.34, 0.4, 0.3, 0.32, 0.55, st, { j: 0.1 }); L.at(0, 0.55, 0.02, () => L.box(0.34, 0.3, 0.36, hi, { j: 0.1 })); });
  const v = c.v;
  if (v < 2) { L.at(0, y0 + 1.35, 0, () => { L.frustum(0.88, 0.62, 0.8, 0.52, 0.28, shade(st, 0.9), { j: 0.1 }); L.at(0, 0.28, 0, () => L.prism(0.45, [0.5, 0.2, 0.55, 0.1, 0.45, 0.3], st, { j: 0.12 })); }); }
  // fallen parts
  L.at(0.9, 0.0, 0.7, 0.8, () => { L.blob(0.27, st, { detail: 0, lump: 0.08, sy: 1.1, j: 0.1 }); L.at(0, 0.0, 0.2, () => L.box(0.24, 0.05, 0.08, 0x101018, { j: 0 })); });
  L.at(-0.8, 0.14, 0.8, [0.2, 0.5, Math.PI / 2 - 0.2], () => L.limb([0, 0, 0], [0, 0.9, 0], 0.13, 0.1, 5, st, { j: 0.1 }));
  L.at(0.5, 0.0, 0.0, () => { L.limb([0, 0.15, 0.7], [0.7, 0.3, 1.0], 0.04, 0.04, 4, V.ironL, { j: 0.1 }); L.at(0.7, 0.3, 1.0, () => L.box(0.4, 0.05, 0.06, V.ironL, { j: 0.1 })); });
  for (let i = 0; i < 3; i++) L.at(c.rr(-0.8, 0.8), 0.0, c.rr(0.6, 0.9), c.r(), () => L.box(0.3 + c.r() * 0.2, 0.22, 0.3, shade(st, 0.7 + c.r() * 0.3), { j: 0.12 }));
  L.at(-0.3, y0 + 1.7, 0.15, () => L.blob(0.18, 0x3a5a40, { detail: 0, sy: 0.4, j: 0.15 }));
});
def('iron_gate', { ...VA, name: 'Iron gate', footprint: [4, 0.8], height: 3.8, variants: 3 }, (c) => {
  const { L } = c;
  const iron = V.iron, v = c.v;
  for (const s of [-1, 1]) {
    L.at(s * 1.85, 0, 0, () => { L.box(0.6, 3.5, 0.6, V.basalt[0], { j: 0.1, grad: shade(V.basalt[0], 1.3) }); L.at(0, 3.5, 0, () => L.frustum(0.7, 0.7, 0.45, 0.45, 0.3, V.basalt[2], { j: 0.1 })); L.at(0, 0.0, 0, () => L.box(0.75, 0.3, 0.75, V.basalt[1], { j: 0.1 })); });
  }
  const bars = 9;
  for (let i = 0; i < bars; i++) {
    const x = -1.4 + (i * 2.8) / (bars - 1), bent = v === 1 && (i === 3 || i === 4), miss = v === 2 && i === 6;
    if (miss) continue;
    const top = 3.1 + (i % 2) * 0.12;
    if (bent) { L.limb([x, 0.2, 0], [x + 0.12, 1.8, 0.05], 0.045, 0.045, 5, iron, { j: 0.1 }); L.limb([x + 0.12, 1.8, 0.05], [x + 0.4, 2.8, 0.3], 0.045, 0.045, 5, iron, { j: 0.1 }); }
    else { L.at(x, 0.2, 0, () => L.cyl(0.045, 0.045, top - 0.2, 5, iron, { j: 0.1 })); L.at(x, top, 0, () => L.cone(0.07, 0.24, 4, V.ironL, { j: 0.1 })); }
  }
  for (const y of [0.35, 1.6, 2.85]) L.at(0, y, 0, () => L.box(3.0, 0.16, 0.16, iron, { j: 0.08, grad: V.ironL }));
  for (const [x, y] of [[-1.35, 0.35], [1.35, 0.35], [-1.35, 2.85], [1.35, 2.85]]) L.at(x, y + 0.16, 0.09, () => L.box(0.1, 0.06, 0.04, V.rust, { j: 0.1 }));
  for (const s of [-1, 1]) for (const y of [0.9, 2.3]) L.at(s * 1.55, y, 0.0, () => L.box(0.5, 0.12, 0.14, V.ironL, { j: 0.08 }));
  L.at(0, 1.45, 0.1, () => { L.cyl(0.22, 0.22, 0.05, 6, V.rust, { j: 0.1, bottom: true }); L.limb([-0.4, 0.1, 0], [0.4, -0.1, 0], 0.04, 0.04, 4, V.ironL, { j: 0.1 }); });
});
def('chain_hang', { ...VA, name: 'Chain post', footprint: [1.0, 1.0], height: 2.6, variants: 3 }, (c) => {
  const { L } = c;
  L.box(0.8, 0.25, 0.8, V.basalt[1], { j: 0.1 });
  L.at(0, 0.25, 0, () => L.cyl(0.1, 0.08, 2.35, 5, V.iron, { j: 0.1, grad: V.ironL }));
  L.at(0, 2.5, 0, [0, 0, 0.02], () => L.box(1.5, 0.1, 0.1, V.iron, { j: 0.1 }));
  const chain = (x, ya, len, sway) => {
    const pts = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([x + sway * t * t, ya - len * t, 0.05 * Math.sin(t * 5)]); }
    for (let i = 0; i < 5; i++) L.limb(pts[i], pts[i + 1], 0.035, 0.035, 3, i % 2 ? V.ironL : V.iron, { j: 0.15 });
    const e = pts[5];
    L.at(e[0], e[1] - 0.08, e[2], () => L.lathe([[0.12, 0], [0.12, 0.05], [0.09, 0.05], [0.09, 0]], 6, V.ironL, { j: 0.1 }));
    L.at(e[0], e[1] - 0.25, e[2], () => L.cyl(0.06, 0.04, 0.2, 5, V.rust, { j: 0.1 }));
  };
  chain(-0.65, 2.5, 1.2 + c.v * 0.2, 0.08); chain(0.0, 2.45, 0.8, 0); chain(0.65, 2.5, 1.5 - c.v * 0.2, -0.06);
  L.at(0.5, 0.25, 0.4, 0.3, () => { L.lathe([[0.2, 0], [0.2, 0.05], [0.14, 0.05], [0.14, 0]], 7, V.ironL, { j: 0.1 }); });
  L.at(-0.4, 0.15, 0.45, () => L.blob(0.13, V.bone, { detail: 0, sy: 0.9, j: 0.1 }));
});
def('banner_torn', { ...VA, ...GG, name: 'Torn banner', footprint: [1.0, 1.0], height: 5, variants: 2 }, (c) => {
  const { L, G } = c;
  L.box(0.7, 0.3, 0.7, V.basalt[1], { j: 0.1 });
  L.at(0, 0.3, 0, () => L.cyl(0.09, 0.07, 4.4, 5, V.iron, { j: 0.1, grad: V.ironL }));
  L.at(0, 4.5, 0, () => L.cone(0.1, 0.5, 4, V.ironL, { j: 0.1 }));
  L.at(0, 4.0, 0, [0, 0, 0.03], () => L.box(1.5, 0.09, 0.09, V.iron, { j: 0.1 }));
  const w = 1.15, top = 3.95, len = 2.7, segs = 5;
  const wav = (t) => Math.sin(t * 3.2 + c.v) * 0.07 * (0.3 + t);
  const cloth = 0x17151d;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, y0 = top - t0 * len, y1 = top - t1 * len, z0 = wav(t0), z1 = wav(t1);
    L.quad([-w / 2, y1, z1], [w / 2, y1, z1], [w / 2, y0, z0], [-w / 2, y0, z0], i % 2 ? cloth : shade(cloth, 1.4), { dbl: true, j: 0.1 });
    L.quad([-w / 2, y1, z1 + 0.012], [-w / 2 + 0.06, y1, z1 + 0.012], [-w / 2 + 0.06, y0, z0 + 0.012], [-w / 2, y0, z0 + 0.012], 0x6a5a40, { j: 0 });
    L.quad([w / 2 - 0.06, y1, z1 + 0.012], [w / 2, y1, z1 + 0.012], [w / 2, y0, z0 + 0.012], [w / 2 - 0.06, y0, z0 + 0.012], 0x6a5a40, { j: 0 });
  }
  const yb = top - len, zb = wav(1);
  for (let i = 0; i < 4; i++) { const x0 = -w / 2 + (i * w) / 4, x1 = x0 + w / 4, dy = [0.35, 0.1, 0.5, 0.22][i]; L.tri([x0, yb, zb], [(x0 + x1) / 2, yb - dy, zb], [x1, yb, zb], cloth, { dbl: true, j: 0.1 }); }
  // ember emblem: an eye of flame
  const ey = 2.85, ez = wav(0.45) + 0.03;
  G.at(0, ey, ez, () => {
    G.quad([-0.34, 0, 0], [0, -0.17, 0], [0.34, 0, 0], [0, 0.17, 0], V.ember, { grad: V.emberHot, j: 0 });
    G.lathe([[0, 0], [0.11, 0.0]], 6, V.emberHot, { j: 0 });
    G.quad([-0.05, 0.22, 0], [0.05, 0.22, 0], [0.03, 0.42, 0], [-0.03, 0.42, 0], V.ember, { j: 0 });
    G.quad([-0.2, -0.2, 0], [-0.14, -0.2, 0], [-0.1, -0.4, 0], [-0.17, -0.4, 0], V.ember, { j: 0 });
    G.quad([0.2, -0.2, 0], [0.14, -0.2, 0], [0.1, -0.4, 0], [0.17, -0.4, 0], V.ember, { j: 0 });
  });
});
function ironBowl(L, x, y, z, r, h, col) {
  L.at(x, y, z, () => L.lathe([[r * 0.35, 0], [r * 0.9, h * 0.15], [r, h * 0.85], [r * 1.05, h], [r * 0.9, h], [r * 0.75, h * 0.8], [0, h * 0.5]], 8, col, { j: 0.1, grad: shade(col, 1.3) }));
}
def('brazier', { ...VA, ...GG, hasLights: true, name: 'Brazier', footprint: [1, 1], height: 1.9, variants: 2 }, (c) => {
  const { L, G } = c;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; L.limb([0.5 * Math.sin(a), 0, 0.5 * Math.cos(a)], [0.18 * Math.sin(a), 0.85, 0.18 * Math.cos(a)], 0.05, 0.04, 4, V.iron, { j: 0.1 }); }
  L.at(0, 0.45, 0, () => L.lathe([[0.36, 0], [0.36, 0.05], [0.3, 0.05], [0.3, 0]], 6, V.ironL, { j: 0.05 }));
  ironBowl(L, 0, 0.82, 0, 0.48, 0.34, c.v ? V.stone : V.basalt[0]);
  L.at(0, 1.1, 0, () => { for (let i = 0; i < 4; i++) L.at(0.18 * Math.sin(i * 1.7), 0, 0.18 * Math.cos(i * 1.7), () => L.blob(0.1, 0x5a2218, { detail: 0, sy: 0.7, j: 0.15 })); });
  flame(G, 0, 1.12, 0, 0.3, 0.75); flame(G, 0.2, 1.12, 0.12, 0.17, 0.42); flame(G, -0.18, 1.12, -0.1, 0.15, 0.36);
  for (let i = 0; i < 4; i++) G.at(0.3 * Math.sin(i * 1.7), 1.14, 0.3 * Math.cos(i * 1.7), () => G.gem(0.035, V.emberHot, { seg: 4, sy: 0.7, j: 0 }));
  c.light(0, 1.5, 0, 0xff7a24, 2.0, 15);
});
def('brazier_big', { ...VA, hasGlow: true, hasLights: true, name: 'Great brazier', footprint: [2, 2], height: 3.8, variants: 2 }, (c) => {
  const { L, G } = c;
  const st = V.basalt[2];
  L.at(0, 0, 0, () => L.lathe([[0.95, 0], [0.9, 0.15], [0.55, 0.3], [0.42, 0.5], [0.4, 1.3], [0.5, 1.4], [0.5, 1.5], [0, 1.5]], 8, st, { j: 0.1, grad: shade(st, 1.4) }));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; L.limb([0.4 * Math.sin(a), 1.2, 0.4 * Math.cos(a)], [0.95 * Math.sin(a), 1.95, 0.95 * Math.cos(a)], 0.09, 0.07, 4, V.iron, { j: 0.1 }); }
  ironBowl(L, 0, 1.55, 0, 1.12, 0.7, V.iron);
  L.at(0, 2.15, 0, () => L.lathe([[1.15, 0], [1.2, 0.07], [1.1, 0.07]], 8, V.ironL, { j: 0.1 }));
  L.at(0, 1.95, 0, () => { for (let i = 0; i < 7; i++) L.at(0.5 * Math.sin(i * 0.9) * (i % 2 ? 1 : 0.5), 0.0, 0.5 * Math.cos(i * 0.9) * (i % 2 ? 1 : 0.5), () => L.gem(0.26, i % 2 ? 0x6a2a1e : 0x4a2218, { seg: 5, sy: 0.7, j: 0.15 })); });
  // the flame lives ONLY in the glow geometry
  flame(G, 0, 2.05, 0, 0.62, 1.7, { seg: 6 });
  flame(G, 0.55, 2.0, 0.25, 0.34, 1.05, { seg: 5 });
  flame(G, -0.5, 2.0, -0.3, 0.32, 0.95, { seg: 5 });
  flame(G, -0.15, 2.0, 0.6, 0.26, 0.8, { seg: 5 });
  flame(G, 0.3, 2.0, -0.6, 0.24, 0.75, { seg: 5 });
  c.light(0, 3.0, 0, 0xff7a24, 3.2, 22);
});
def('throne', { ...VA, ...GG, hasLights: true, name: 'Broken throne', footprint: [3, 3], height: 4.2, variants: 2 }, (c) => {
  const { L, G } = c;
  const b0 = V.basalt[1], b1 = V.basalt[2], b2 = V.basalt[0];
  L.at(0, 0, 0, () => L.box(3.0, 0.25, 2.8, b0, { j: 0.1 }));
  L.at(0, 0.25, -0.1, () => L.box(2.5, 0.25, 2.3, b1, { j: 0.1 }));
  L.at(0, 0.5, -0.25, () => L.box(2.0, 0.25, 1.8, b2, { j: 0.1 }));
  // seat
  L.at(0, 0.75, -0.3, () => { L.box(1.35, 0.7, 1.15, b1, { j: 0.1, grad: shade(b1, 1.3) }); L.at(0, 0.7, 0, () => L.box(1.45, 0.12, 1.25, b2, { j: 0.1 })); });
  // arm rests
  for (const s of [-1, 1]) L.at(s * 0.88, 0.75, -0.3, () => { L.box(0.34, 1.05, 1.1, b0, { j: 0.1 }); L.at(0, 1.05, 0.5, () => L.blob(0.22, V.bone, { detail: 0, sy: 0.9, j: 0.1 })); });
  // backrest with a jagged broken top
  L.at(0, 0.75, -0.95, () => L.extrude([[-0.95, 0], [0.95, 0], [1.0, 2.2], [0.85, 2.9], [0.55, 3.3], [0.35, 2.7], [0.0, 3.1], [-0.4, 2.5], [-0.7, 3.4], [-1.0, 2.6]].slice(0, c.v ? 10 : 10), 0.45, b2, { j: 0.12, grad: b1 }));
  for (const s of [-1, 1]) L.at(s * 1.25, 0.75, -0.95, () => { L.cone(0.22, 2.4 + (s > 0 ? 0.3 : -0.9), 4, b0, { j: 0.12 }); });
  // glowing runes and seams
  G.at(0, 1.7, -0.7, () => { for (let i = 0; i < 4; i++) G.quad([-0.05, i * 0.5, 0], [0.05, i * 0.5, 0], [0.05, i * 0.5 + 0.3, 0], [-0.05, i * 0.5 + 0.3, 0], V.ember, { grad: V.emberHot, j: 0 }); });
  G.at(0, 1.2, -0.69, () => { G.quad([-0.35, 0, 0], [0.35, 0, 0], [0.35, 0.06, 0], [-0.35, 0.06, 0], V.ember, { j: 0 }); G.quad([-0.5, 0.75, 0], [0.5, 0.75, 0], [0.5, 0.81, 0], [-0.5, 0.81, 0], V.ember, { j: 0 }); });
  G.at(0, 0.78, 0.29, () => G.quad([-0.6, 0, 0], [0.6, 0, 0], [0.6, 0.05, 0], [-0.6, 0.05, 0], V.ember, { j: 0 }));
  // rubble + fallen shard
  L.at(1.0, 0.0, 1.1, 0.6, () => L.prism(0.35, [0.5, 0.2, 0.6, 0.1, 0.4, 0.3], b1, { j: 0.12 }));
  L.at(-1.1, 0.25, 0.9, 0.3, () => L.box(0.6, 0.3, 0.5, b2, { j: 0.12 }));
  L.at(0.1, 0.0, 1.35, 0.2, () => L.blob(0.2, V.bone, { detail: 0, sy: 0.8, j: 0.1 }));
  c.light(0, 1.6, 0.2, 0xff5a20, 0.9, 9);
});
def('pillar_big', { ...VA, name: 'Cathedral pillar', footprint: [2.4, 2.4], height: 7.3, variants: 3 }, (c) => {
  const { L } = c;
  const st = [V.stone, 0x45445a, 0x58566a][c.v];
  L.box(2.4, 0.5, 2.4, shade(st, 0.8), { j: 0.1 });
  L.at(0, 0.5, 0, () => L.lathe([[1.15, 0], [1.1, 0.25], [0.95, 0.3], [0.95, 0.4]], 8, shade(st, 0.95), { j: 0.1, rot: 0.39 }));
  const H = 5.6;
  L.at(0, 0.9, 0, () => L.lathe([[0.92, 0], [0.9, H * 0.5], [0.86, H * 0.85], [0.84, H]], 8, st, { j: 0.12, rot: 0.39, grad: shade(st, 1.3) }));
  for (const y of [2.2, 3.8, 5.3]) L.at(0, y, 0, () => L.lathe([[0.88 - (y - 0.9) * 0.01, 0], [0.99 - (y - 0.9) * 0.01, 0.06], [0.99 - (y - 0.9) * 0.01, 0.2], [0.88 - (y - 0.9) * 0.01, 0.26]], 8, shade(st, 0.78), { j: 0.08, rot: 0.39 }));
  // broken top
  L.at(0, 0.9 + H, 0, () => L.prism(0.84, [0.7, 0.15, 0.55, 0.0, 0.6, 0.25, 0.8, 0.1], shade(st, 1.0), { j: 0.12, rot: 0.39 }));
  // vertical crack/vein lines
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + c.v, y = 1.5 + c.r() * 2; L.quad([0.93 * Math.sin(a) - 0.03, y, 0.93 * Math.cos(a) - 0.03], [0.93 * Math.sin(a) + 0.03, y, 0.93 * Math.cos(a) + 0.03], [0.93 * Math.sin(a) + 0.05, y + 1.5, 0.93 * Math.cos(a) + 0.05], [0.93 * Math.sin(a) - 0.05, y + 1.5, 0.93 * Math.cos(a) - 0.05], 0x14131a, { dbl: true, j: 0 }); }
  // rubble
  L.at(0.95, 0.0, 0.55, 0.4, () => L.cyl(0.42, 0.38, 0.6, 8, shade(st, 0.9), { j: 0.1, rot: 0.39 }));
  L.at(-0.9, 0.0, 0.9, 0.8, () => L.prism(0.36, [0.4, 0.12, 0.34, 0.05, 0.3, 0.18], shade(st, 0.85), { j: 0.12 }));
  L.at(-0.2, 0.0, -1.05, 0.2, () => L.box(0.55, 0.3, 0.4, shade(st, 0.8), { j: 0.12 }));
  L.at(0.9, 3.0, 0.5, () => L.blob(0.22, 0x3a5a6a, { detail: 0, sy: 0.4, j: 0.15 }));
});
def('altar', { ...VA, ...GG, hasLights: true, name: 'Altar', footprint: [2.6, 1.8], height: 2, variants: 2 }, (c) => {
  const { L, G } = c;
  const b0 = V.basalt[1], b1 = V.basalt[2];
  L.box(2.6, 0.22, 1.8, b0, { j: 0.1 });
  L.at(0, 0.22, 0, () => L.box(2.2, 0.2, 1.4, b1, { j: 0.1 }));
  L.at(0, 0.42, 0, () => L.box(1.9, 0.75, 1.1, V.basalt[0], { j: 0.1, grad: shade(V.basalt[0], 1.3) }));
  L.at(0, 1.17, 0, () => L.box(2.2, 0.18, 1.35, b1, { j: 0.1, top: V.basaltL }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.at(sx * 1.0, 1.35, sz * 0.58, () => L.cone(0.16, 0.5 + (sx * sz > 0 ? 0.15 : 0), 4, b0, { j: 0.12 }));
  // glowing runes on the front
  for (let i = 0; i < 5; i++) {
    const x = -0.7 + i * 0.35;
    G.at(x, 0.62, 0.56, () => { G.quad([-0.035, 0, 0], [0.035, 0, 0], [0.035, 0.32, 0], [-0.035, 0.32, 0], V.ember, { grad: V.emberHot, j: 0 }); if (i % 2) G.quad([-0.11, 0.14, 0], [0.11, 0.14, 0], [0.11, 0.2, 0], [-0.11, 0.2, 0], V.ember, { j: 0 }); else G.quad([-0.1, 0.05, 0], [0.1, 0.25, 0], [0.1, 0.31, 0], [-0.1, 0.11, 0], V.ember, { j: 0 }); });
  }
  G.at(0, 0.28, 0.72, () => G.quad([-1.0, 0, 0], [1.0, 0, 0], [1.0, 0.05, 0], [-1.0, 0.05, 0], V.ember, { j: 0 }));
  // ember bowl and offerings
  L.at(0, 1.35, 0, () => L.lathe([[0.2, 0], [0.45, 0.2], [0.48, 0.28], [0.4, 0.28], [0.28, 0.14], [0, 0.14]], 7, V.iron, { j: 0.1 }));
  flame(G, 0, 1.52, 0, 0.2, 0.5); flame(G, 0.14, 1.52, 0.06, 0.1, 0.26);
  L.at(-0.8, 1.35, 0.1, 0.4, () => { L.box(0.08, 0.04, 0.5, V.ironL, { j: 0.1 }); L.at(0, 0, -0.3, () => L.box(0.14, 0.06, 0.05, V.ironL, { j: 0.1 })); });
  L.at(0.8, 1.35, -0.1, () => L.blob(0.15, V.bone, { detail: 0, sy: 0.9, j: 0.1 }));
  c.light(0, 1.9, 0, 0xff6a20, 1.2, 9);
});
