// Town props: market stalls, well, fountain, beacon, walls, gate, small furniture, shrine, waypoint, camp.
import { def, shade, mix, TAU, flame } from './kit.js';
import { T, face, win, door, lantern, gableRoof, archPts } from './townlib.js';

const TOWN = { biome: 'town', solid: true, hasGlow: false, hasLights: false };
const G_ = { hasGlow: true }, LI = { hasLights: true };
const arcPts = (cx, cy, r, a0, a1, n, sy = 1) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a) * sy]); } return p; };
function ringAt(b, n, r, fn, rot0 = 0) { for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU; b.at(r * Math.sin(a), 0, r * Math.cos(a), a, () => fn(i, a)); } }
function ringAtC(c, n, r, fn, rot0 = 0) { for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU; c.at(r * Math.sin(a), 0, r * Math.cos(a), a, () => fn(i, a)); } }

// ------------------------------------------------------------------ market stalls
function stall(c, kind) {
  const { L, G } = c;
  const pal = [[0xb3392f, 0xe8dcb8], [0x1f7a78, 0xe8dcb8], [0x6a3f8f, 0xe0b24a]][kind];
  const hz = 1.25, hx = 1.9;
  L.at(0, 0, 0, () => L.box(3.9, 0.07, 2.7, 0x5a4636, { j: 0.12 }));
  // posts: tall at the back, shorter at the front
  for (const sx of [-1, 1]) {
    L.at(sx * hx, 0, -hz, () => L.box(0.2, 2.9, 0.2, T.timberD, { j: 0.06 }));
    L.at(sx * hx, 0, hz, () => L.box(0.2, 2.3, 0.2, T.timber, { j: 0.06 }));
  }
  // counter
  L.at(0, 0, 0.85, () => { L.box(3.5, 0.95, 0.75, T.timber, { j: 0.1 }); L.at(0, 0.95, 0, () => L.box(3.7, 0.08, 0.9, T.timberL, { j: 0.08 })); });
  for (let i = -2; i <= 2; i++) L.quad([i * 0.7 - 0.28, 0.15, 1.24], [i * 0.7 + 0.28, 0.15, 1.24], [i * 0.7 + 0.28, 0.85, 1.24], [i * 0.7 - 0.28, 0.85, 1.24], T.timberD, { j: 0.15 });
  // awning: striped cloth sloping down to the front, with scalloped valance
  const N = 8, x0 = -2.15, w = 4.3 / N, yB = 2.95, zB = -1.45, yF = 2.4, zF = 1.55;
  for (let i = 0; i < N; i++) {
    const xa = x0 + i * w, xb = xa + w, col = i % 2 ? pal[1] : pal[0];
    L.quad([xa, yF, zF], [xb, yF, zF], [xb, yB, zB], [xa, yB, zB], col, { dbl: true, j: 0.06 });
    L.tri([xa, yF, zF], [(xa + xb) / 2, yF - 0.38, zF + 0.06], [xb, yF, zF], col, { dbl: true, j: 0.06 });
  }
  // back cloth + shelf
  L.quad([-hx, 0.3, -hz - 0.05], [hx, 0.3, -hz - 0.05], [hx, 2.85, -hz - 0.05], [-hx, 2.85, -hz - 0.05], shade(pal[0], 0.45), { dbl: true, j: 0.05 });
  L.at(0, 1.3, -hz + 0.2, () => L.box(3.5, 0.07, 0.4, T.timber, { j: 0.08 }));
  // wares
  const top = 1.03, rr = c.rr;
  if (kind === 0) {   // produce
    const cols = [0xc23a2a, 0xe08a22, 0x5e9a3a, 0xd8c040, 0x8a3a6a];
    for (let i = 0; i < 3; i++) L.at(-1.2 + i * 1.1, top, 0.85, i * 0.3, () => {
      L.box(0.8, 0.2, 0.55, T.plank, { j: 0.1 });
      for (let k = 0; k < 3; k++) L.at(-0.22 + k * 0.22, 0.26, k % 2 ? 0.1 : -0.08, () => L.gem(0.14, cols[(i + k) % 5], { seg: 5, j: 0.15 }));
    });
    L.at(1.6, 0, 0.1, () => { L.cyl(0.35, 0.3, 0.5, 6, T.plank, { j: 0.1 }); for (let k = 0; k < 3; k++) L.at(rr(-0.15, 0.15), 0.6, rr(-0.15, 0.15), () => L.gem(0.22, 0xe08a22, { seg: 5, j: 0.15 })); });
    for (let i = 0; i < 4; i++) L.at(-1.2 + i * 0.8, 2.0, zF, () => L.gem(0.09, 0x6a9a3a, { sy: 1.8, seg: 4, j: 0.2 }));
  } else if (kind === 1) {  // alchemy: glowing bottles
    const gl = [0xb070ff, 0x60ffa0, 0x60b8ff, 0xff7a6a];
    for (let i = 0; i < 7; i++) {
      const bx = -1.5 + i * 0.5, bh = 0.28 + (i % 3) * 0.08;
      L.at(bx, top, 0.9 + (i % 2) * 0.1, () => L.cyl(0.1, 0.1, bh, 6, 0x3a4a52, { j: 0.1 }));
      G.at(bx, top + 0.02, 0.9 + (i % 2) * 0.1, () => G.cyl(0.075, 0.075, bh * 0.85, 6, gl[i % 4], { grad: 0xffffff, j: 0.05 }));
    }
    for (let i = 0; i < 6; i++) { L.at(-1.4 + i * 0.55, 1.37, -hz + 0.2, () => L.cyl(0.08, 0.08, 0.3, 6, 0x3a4a52, { j: 0.1 })); G.at(-1.4 + i * 0.55, 1.39, -hz + 0.2, () => G.cyl(0.055, 0.055, 0.24, 6, gl[(i + 1) % 4], { grad: 0xffffff, j: 0.05 })); }
    for (let i = 0; i < 5; i++) L.limb([-1.2 + i * 0.6, 2.4, 0.2], [-1.2 + i * 0.6, 1.8, 0.2], 0.03, 0.12, 5, i % 2 ? 0x4e8a3a : 0x6a8a4a, { j: 0.15 });
    L.at(1.3, top, 0.9, () => { L.lathe([[0.3, 0], [0.34, 0.15], [0.2, 0.3], [0, 0.3]], 7, 0x6a5a4a, { j: 0.1 }); });
  } else {            // weapons & cloth
    for (let i = 0; i < 4; i++) L.at(-1.4 + i * 0.5, top, 0.9, [0, 0, Math.PI / 2], () => L.cyl(0.14, 0.14, 0.7, 7, [0x6a3f8f, 0xc23a2a, 0xe0b24a, 0x2a6a8a][i], { j: 0.1 }));
    for (let i = 0; i < 3; i++) L.at(0.7 + i * 0.5, top, 0.8, 0.3 * i, () => L.box(0.4, 0.22 + i * 0.08, 0.4, T.plank, { j: 0.1 }));
    for (let i = 0; i < 3; i++) { L.at(-1.1 + i * 0.9, 1.45, -hz + 0.1, 0, () => { L.box(0.07, 0.95, 0.03, 0xaab0bb, { j: 0.1 }); L.box(0.4, 0.07, 0.05, T.iron, { j: 0 }); L.at(0, -0.02, 0, () => L.box(0.06, 0.2, 0.05, T.timberD, { j: 0 })); }); }
    L.at(1.4, 1.5, -hz + 0.1, () => L.cyl(0.38, 0.38, 0.06, 8, T.red, { j: 0.1, bottom: true }));
  }
  lantern(c, -hx + 0.1, 2.0, zF + 0.1, 1.0);
  L.limb([-hx + 0.1, 2.35, zF + 0.1], [-hx + 0.1, 2.0 + 0.45, zF + 0.1], 0.015, 0.015, 3, T.iron, { j: 0 });
  c.light(-hx + 0.1, 2.15, zF + 0.4, kind === 1 ? 0xc080ff : 0xffa84a, 0.9, 7);
}
def('stall_a', { ...TOWN, ...G_, ...LI, name: 'Market stall (produce)', footprint: [4, 3], height: 3, variants: 2 }, (c) => stall(c, 0));
def('stall_b', { ...TOWN, ...G_, ...LI, name: 'Market stall (alchemist)', footprint: [4, 3], height: 3, variants: 2 }, (c) => stall(c, 1));
def('stall_c', { ...TOWN, ...G_, ...LI, name: 'Market stall (smith goods)', footprint: [4, 3], height: 3, variants: 2 }, (c) => stall(c, 2));

// ------------------------------------------------------------------ well
def('well', { ...TOWN, name: 'Stone well', footprint: [2.5, 2.5], height: 3.1, variants: 2 }, (c) => {
  const { L } = c;
  L.lathe([[1.05, 0], [1.1, 0.5], [1.05, 1.0], [0.75, 1.05], [0.75, 0.8]], 10, T.stone, { j: 0.12, top: T.stoneL });
  L.at(0, 0.78, 0, () => L.cyl(0.76, 0.76, 0.02, 10, 0x1d3548, { j: 0 }));
  for (let i = 0; i < 10; i += 2) L.at(0, 0.0, 0, 0, () => { });
  for (const s of [-1, 1]) L.at(s * 0.95, 0.9, 0, () => L.box(0.17, 1.35, 0.17, T.timberD, { j: 0.06 }));
  L.at(0, 1.85, 0, [0, 0, Math.PI / 2], () => L.cyl(0.1, 0.1, 2.1, 6, T.timber, { j: 0.08 }));
  gableRoof(c, 2.7, 1.0, 2.2, 2.95, c.v ? T.slateD : T.slate, { rows: 2, th: 0.12 });
  L.limb([0.25, 1.85, 0], [0.25, 1.15, 0], 0.025, 0.025, 4, 0x6a5a40, { j: 0 });
  L.at(0.25, 0.85, 0, () => L.lathe([[0.15, 0], [0.18, 0.28], [0.15, 0.28], [0, 0.0]], 6, T.plank, { j: 0.1 }));
  L.at(1.2, 1.8, 0, [0, 0, Math.PI / 2], () => { });
  L.limb([1.05, 1.85, 0], [1.3, 1.85, 0.4], 0.04, 0.04, 4, T.iron, { j: 0 });
  L.at(1.3, 1.8, 0.45, () => L.box(0.08, 0.2, 0.08, T.timberL, { j: 0 }));
});

// ------------------------------------------------------------------ fountain
def('fountain', { ...TOWN, ...G_, ...LI, name: 'Fountain', footprint: [6, 6], height: 4.8, variants: 1 }, (c) => {
  const { L, G } = c;
  L.lathe([[2.6, 0], [3.0, 0.25], [3.0, 0.95], [2.62, 0.95], [2.62, 0.7]], 12, T.stoneL, { j: 0.1, top: 0xb8b3a4 });
  L.at(0, 0.66, 0, () => L.cyl(2.65, 2.65, 0.04, 12, 0x3a7a94, { j: 0.12 }));
  // inner tiers
  L.lathe([[1.0, 0.3], [1.1, 0.5], [0.7, 1.15], [0.38, 1.3], [0.38, 2.3], [0.55, 2.4], [0.3, 2.6]], 10, T.stone, { j: 0.1 });
  L.at(0, 1.55, 0, () => L.lathe([[0.3, 0], [1.0, 0.18], [1.05, 0.4], [0.8, 0.4], [0.5, 0.2], [0, 0.2]], 10, T.stoneL, { j: 0.1 }));
  L.at(0, 1.78, 0, () => L.cyl(0.75, 0.75, 0.04, 10, 0x4a8aa4, { j: 0.1 }));
  // lamp spire
  L.at(0, 2.6, 0, () => { L.cyl(0.5, 0.45, 0.2, 8, T.brass, { j: 0.08 }); });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; L.at(0.34 * Math.sin(a), 2.8, 0.34 * Math.cos(a), () => L.box(0.07, 1.0, 0.07, T.brass, { j: 0.05 })); }
  G.at(0, 2.85, 0, () => G.cyl(0.3, 0.3, 0.9, 6, T.glowL, { grad: T.gold, j: 0.03 }));
  flame(G, 0, 3.65, 0, 0.14, 0.38, { outer: 0xffb040 });
  L.at(0, 3.8, 0, () => { L.cone(0.62, 0.55, 8, T.slateD, { j: 0.08 }); L.at(0, 0.5, 0, () => L.cone(0.1, 0.5, 5, T.brass, { j: 0 })); });
  // water jets ring + lion spouts
  ringAt(L, 4, 3.0, () => L.at(0, 0.5, 0.12, () => L.box(0.5, 0.45, 0.3, T.stone, { j: 0.12 })), Math.PI / 4);
  ringAt(L, 5, 1.9, () => L.at(0, 0.65, 0, () => L.gem(0.24, T.stoneM, { seg: 5, sy: 0.8, j: 0.2 })), 0.2);
  c.light(0, 3.2, 0, 0xffc060, 1.4, 14);
});

// ------------------------------------------------------------------ Lamplighter's Beacon
def('lamp_tower', { ...TOWN, ...G_, ...LI, name: "Lamplighter's Beacon", footprint: [3, 3], height: 9.9, variants: 1 }, (c) => {
  const { L, G } = c;
  L.frustum(3.0, 3.0, 2.5, 2.5, 1.3, T.stoneD, { j: 0.1 });
  L.lathe([[1.28, 1.3], [1.16, 4.0], [1.0, 6.2], [1.0, 6.4]], 8, T.stone, { j: 0.1, rot: Math.PI / 8 });
  for (const y of [2.6, 4.2, 5.6]) L.at(0, y, 0, () => L.lathe([[1.2 - (y - 1.3) * 0.045, 0], [1.28 - (y - 1.3) * 0.045, 0.1], [1.2 - (y - 1.3) * 0.045, 0.2]], 8, T.stoneL, { j: 0.05, rot: Math.PI / 8 }));
  face(c, 'f', 0, 1.2, () => door(c, 0, 0.9, 1.9, { col: 0x5a3a28, noStep: true }));
  // arrow-slit windows spiralling up
  for (let i = 0; i < 4; i++) { const a = 0.9 + i * 1.4, y = 2.4 + i * 1.0, rr = 1.2 - (y - 1.3) * 0.045 + 0.01; c.at(rr * Math.sin(a), y, rr * Math.cos(a), a, () => G.quad([-0.1, 0, 0.0], [0.1, 0, 0.0], [0.1, 0.55, 0.0], [-0.1, 0.55, 0.0], T.glowL, { grad: T.glowD, gh: 0.55, j: 0.02 })); }
  // balcony
  L.at(0, 6.3, 0, () => { L.lathe([[1.0, 0], [1.5, 0.15], [1.5, 0.45], [1.45, 0.45], [0, 0.45]], 8, T.stoneL, { j: 0.08, rot: Math.PI / 8 }); L.at(0, 0.28, 0, () => L.lathe([[1.52, 0], [1.52, 0.1]], 8, T.brass, { j: 0, rot: Math.PI / 8 })); });
  ringAt(L, 8, 1.38, () => L.at(0, 6.75, 0, () => L.box(0.5, 0.42, 0.18, T.stone, { j: 0.1 })), Math.PI / 8);
  // lantern room
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; L.at(0.95 * Math.sin(a), 6.75, 0.95 * Math.cos(a), () => L.box(0.13, 1.55, 0.13, T.brass, { j: 0.06 })); }
  L.at(0, 6.7, 0, () => L.cyl(1.05, 1.0, 0.12, 8, T.brass, { j: 0.06, rot: Math.PI / 8 }));
  L.at(0, 8.3, 0, () => L.cyl(1.1, 1.0, 0.14, 8, T.brass, { j: 0.06, rot: Math.PI / 8 }));
  L.at(0, 8.44, 0, () => L.cone(1.25, 1.0, 8, 0x3a6a70, { j: 0.1, rot: Math.PI / 8 }));
  L.at(0, 9.44, 0, () => { L.cone(0.09, 0.45, 5, T.brass, { j: 0 }); });
  // the big golden flame
  G.at(0, 6.95, 0, () => G.lathe([[0, 0], [0.72, 0.5], [0.8, 0.9], [0.55, 1.15], [0, 1.4]], 8, 0xffe9a0, { grad: 0xff9a20, j: 0.03 }));
  flame(G, 0, 8.0, 0, 0.45, 0.85, { outer: 0xffa020, core: 0xfff0b0 });
  // banners on the balcony
  L.quad([1.0, 6.2, 1.3], [1.4, 6.2, 1.3], [1.4, 4.9, 1.3], [1.0, 4.9, 1.3], T.teal, { dbl: true, j: 0.05 });
  c.light(0, 7.6, 0, 0xffc060, 3.2, 28);
  c.light(0, 2.2, 1.6, 0xffa040, 0.8, 8);
});

// ------------------------------------------------------------------ walls
function stoneCourses(c, w, h, z, v) {
  const L = c.L;
  for (let y = 0.7; y < h; y += 0.75) L.quad([-w / 2, y, z], [w / 2, y, z], [w / 2, y + 0.07, z], [-w / 2, y + 0.07, z], T.stoneD, { j: 0.05 });
  for (let k = 0; k < 7; k++) {
    const x = c.rr(-w / 2 + 0.4, w / 2 - 0.4), y = c.rr(0.2, h - 0.6), ww = c.rr(0.45, 0.9);
    L.quad([x - ww / 2, y, z + 0.01], [x + ww / 2, y, z + 0.01], [x + ww / 2, y + 0.55, z + 0.01], [x - ww / 2, y + 0.55, z + 0.01], c.r() < 0.5 ? T.stoneL : T.stoneM, { j: 0.12 });
  }
}
def('wall_seg', { ...TOWN, ...G_, ...LI, name: 'Town wall', footprint: [4, 1.2], height: 4.5, variants: 4 }, (c) => {
  const { L, G } = c;
  const v = c.v, bad = v === 1;
  L.box(4, 3.4, 1.2, T.stone, { j: 0.1 });
  L.at(0, 3.4, 0, () => L.box(4.0, 0.3, 1.34, T.stoneL, { j: 0.08 }));
  stoneCourses(c, 3.9, 3.3, 0.6, v);
  c.at(0, 0, -0.6, Math.PI, () => stoneCourses(c, 3.9, 3.3, 0.01, v));
  // crenellations, both sides
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    if (bad && ((s > 0 && i === 1) || (s < 0 && i === 2))) { L.at((i - 1) * 1.3, 3.7, s * 0.5, () => L.box(0.9, 0.22 + c.r() * 0.2, 0.32, T.stoneM, { j: 0.15 })); continue; }
    L.at((i - 1) * 1.3, 3.7, s * 0.5, () => L.box(0.9, 0.78, 0.32, T.stone, { j: 0.1, top: bad ? 0x4a7a4c : undefined, topT: 0.8 }));
  }
  if (bad) {   // ivy / moss patches
    for (let k = 0; k < 4; k++) { const x = c.rr(-1.6, 1.6), y = c.rr(0.3, 2.4), w = c.rr(0.5, 1.0), h = c.rr(0.5, 1.2); L.quad([x - w / 2, y, 0.62], [x + w / 2, y, 0.62], [x + w / 2, y + h, 0.62], [x - w / 2, y + h, 0.62], c.pick([0x3a6a3e, 0x4a7a4a, 0x2e5a40]), { j: 0.2 }); }
    L.at(1.0, 3.4, 0.2, () => L.blob(0.3, 0x3a6a3e, { detail: 0, sy: 0.5, j: 0.2 }));
  }
  if (v >= 2) {
    // iron bracket + lantern at the front
    const lx = v === 2 ? 0 : -1.0;
    L.at(lx, 2.45, 0.6, () => { L.box(0.08, 0.08, 0.7, T.iron, { j: 0 }); L.limb([0, -0.05, 0.05], [0, -0.55, 0.05 + 0.0], 0.03, 0.03, 4, T.iron, { j: 0 }); });
    L.limb([lx, 1.9, 0.62], [lx, 2.45, 1.1], 0.03, 0.03, 4, T.iron, { j: 0 });
    lantern(c, lx, 2.45, 1.12, 1.0);
    L.at(lx, 2.97, 1.12, () => L.box(0.03, 0.16, 0.03, T.iron, { j: 0 }));
    c.light(lx, 2.75, 1.2, 0xffa84a, 1.0, 8);
    if (v === 3) { // banner
      L.quad([0.8, 3.2, 0.64], [1.5, 3.2, 0.64], [1.5, 1.4, 0.64], [0.8, 1.4, 0.64], T.teal, { j: 0.06 });
      L.tri([0.8, 1.4, 0.64], [1.15, 1.75, 0.64], [1.5, 1.4, 0.64], T.teal, { j: 0.06 });
      G.quad([1.0, 2.5, 0.66], [1.3, 2.5, 0.66], [1.3, 2.9, 0.66], [1.0, 2.9, 0.66], T.gold, { j: 0 });
    }
  }
});

def('wall_corner', { ...TOWN, ...G_, name: 'Wall tower stub', footprint: [3, 3], height: 5.9, variants: 2 }, (c) => {
  const { L, G } = c;
  L.lathe([[1.55, 0], [1.5, 0.6], [1.38, 3.9], [1.6, 4.05], [1.6, 4.55], [0, 4.55]], 10, T.stone, { j: 0.1, rot: 0.15 });
  L.at(0, 4.4, 0, () => L.lathe([[1.62, 0], [1.62, 0.1]], 10, T.stoneL, { j: 0.05, rot: 0.15 }));
  ringAt(L, 8, 1.42, () => L.at(0, 4.55, 0, () => L.box(0.62, 0.8, 0.34, T.stone, { j: 0.1 })), 0.15 + 0.3);
  for (const [a, y] of [[0.5, 2.3], [-1.0, 2.9], [1.5, 1.7]]) { const r = 1.5 - (y - 0.6) * 0.035; c.at(r * Math.sin(a), y, r * Math.cos(a), a, () => G.quad([-0.08, 0, 0.0], [0.08, 0, 0.0], [0.08, 0.6, 0.0], [-0.08, 0.6, 0.0], T.glowL, { grad: T.glowD, gh: 0.6, j: 0.02 })); }
  // flagpole stub
  L.limb([0, 4.55, 0], [0, 5.9, 0], 0.05, 0.04, 4, T.timberD, { j: 0 });
  L.quad([0.04, 5.85, 0], [0.9, 5.65, 0], [0.9, 5.2, 0], [0.04, 5.35, 0], T.teal, { dbl: true, j: 0.05 });
  for (let i = 0; i < 3; i++) L.at(c.rr(-0.5, 0.5), 4.55, c.rr(-0.5, 0.5), () => L.blob(0.14, T.stoneM, { detail: 0, j: 0.1 }));
});

def('wall_tower', { ...TOWN, ...G_, ...LI, name: 'Gate tower', footprint: [4, 4], height: 9.2, variants: 2 }, (c) => {
  const { L, G } = c;
  L.frustum(4.0, 4.0, 3.7, 3.7, 1.0, T.stoneD, { j: 0.1 });
  L.at(0, 1.0, 0, () => L.frustum(3.7, 3.7, 3.4, 3.4, 4.0, T.stone, { j: 0.1 }));
  for (const y of [2.1, 3.3]) L.at(0, y, 0, () => L.box(3.52, 0.07, 3.52, T.stoneD, { j: 0 }));
  L.at(0, 5.0, 0, () => L.frustum(3.4, 3.4, 4.0, 4.0, 0.45, T.stoneL, { j: 0.08 }));
  L.at(0, 5.45, 0, () => L.box(3.8, 1.7, 3.8, T.stone, { j: 0.1 }));
  L.at(0, 7.15, 0, () => L.box(4.1, 0.2, 4.1, T.stoneL, { j: 0.06 }));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const o = -1.5 + i * 1.0;
    L.at(o, 7.35, s * 1.9, () => L.box(0.62, 0.7, 0.3, T.stone, { j: 0.1 }));
    L.at(s * 1.9, 7.35, o, () => L.box(0.3, 0.7, 0.62, T.stone, { j: 0.1 }));
  }
  face(c, 'f', 1.9, 1.9, () => {
    // arched glowing window in the upper chamber
    L.extrude(archPts(0.55, 5.9, 6.5, 5, 0.5), 0.2, T.stoneL, { j: 0.05 });
    const p = archPts(0.4, 5.95, 6.5, 5, 0.38).map((q) => [q[0], q[1]]);
    G.at(0, 0, 0.1, () => G.extrude(p, 0.05, T.glowL, { grad: T.glowD, j: 0.02 }));
    L.quad([-0.03, 5.95, 0.2], [0.03, 5.95, 0.2], [0.03, 6.88, 0.2], [-0.03, 6.88, 0.2], T.timberD, { j: 0 });
    lantern(c, 1.0, 3.0, 0.45, 1.1, { posts: true });
    L.limb([1.0, 3.0, 0.04], [1.0, 3.0, 0.45], 0.03, 0.03, 4, T.iron, { j: 0 });
    L.at(1.0, 3.58, 0.45, () => L.box(0.04, 0.4, 0.04, T.iron, { j: 0 }));
    L.at(0, 0, 0.1, () => { });
  });
  face(c, 'r', 1.9, 1.9, () => { G.quad([-0.1, 5.9, 0.0], [0.1, 5.9, 0.0], [0.1, 6.8, 0.0], [-0.1, 6.8, 0.0], T.glowL, { grad: T.glowD, gh: 0.9, gy0: 5.9, j: 0.02 }); });
  for (const [f, y] of [['r', 2.6], ['l', 2.6], ['b', 3.0]]) face(c, f, 1.7, 1.7, () => G.quad([-0.07, y, 0.0], [0.07, y, 0.0], [0.07, y + 0.6, 0.0], [-0.07, y + 0.6, 0.0], T.glowL, { grad: T.glowD, gh: 0.6, gy0: y, j: 0.02 }));
  // flagpole and banner
  L.limb([-1.4, 7.2, -1.4], [-1.4, 9.2, -1.4], 0.06, 0.04, 4, T.timberD, { j: 0 });
  L.quad([-1.36, 9.1, -1.4], [-0.3, 8.85, -1.4], [-0.3, 8.35, -1.4], [-1.36, 8.55, -1.4], T.teal, { dbl: true, j: 0.05 });
  c.light(1.0, 3.35, 2.45, 0xffa84a, 1.0, 9);
  c.light(0, 6.3, 2.2, 0xffb050, 0.6, 7);
});

// ------------------------------------------------------------------ gate arch
def('gate_arch', { ...TOWN, ...G_, ...LI, name: 'Town gate', footprint: [10, 2], height: 6.6, variants: 1, solid: false }, (c) => {
  const { L, G } = c;
  for (const s of [-1, 1]) {
    L.at(s * 4.0, 0, 0, () => {
      L.frustum(2.1, 1.9, 1.9, 1.7, 0.5, T.stoneD, { j: 0.1 });
      L.at(0, 0.5, 0, () => L.frustum(1.9, 1.7, 1.6, 1.5, 4.0, T.stone, { j: 0.1 }));
      L.at(0, 4.5, 0, () => L.frustum(1.6, 1.5, 2.0, 1.8, 0.3, T.stoneL, { j: 0.08 }));
      for (const y of [1.4, 3.2]) L.at(0, y, 0, () => L.box(1.84 - y * 0.025, 0.14, 1.62, T.iron, { j: 0.04 }));
      for (let k = 0; k < 4; k++) L.quad([-0.6 + k * 0.4, 0.8 + (k % 2) * 0.4, 0.86], [-0.3 + k * 0.4, 0.8 + (k % 2) * 0.4, 0.86], [-0.3 + k * 0.4, 1.3 + (k % 2) * 0.4, 0.86], [-0.6 + k * 0.4, 1.3 + (k % 2) * 0.4, 0.86], k % 2 ? T.stoneM : T.stoneL, { j: 0.1 });
    });
    // folded-back door leaf, swung against the passage side
    L.at(s * 2.78, 0.1, -0.1, s * 0.12, () => {
      L.box(0.16, 4.1, 1.7, T.timber, { j: 0.1 });
      for (const y of [0.5, 1.9, 3.3]) L.at(0.04, y, 0, () => L.box(0.2, 0.18, 1.72, T.iron, { j: 0.04 }));
      for (let k = 0; k < 4; k++) L.at(s * 0.1, 0.9 + (k % 2) * 1.4, -0.6 + k * 0.4, () => L.box(0.06, 0.07, 0.07, T.ironL, { j: 0 }));
    });
  }
  // lintel beam with a little roof
  L.at(0, 4.6, 0, () => { L.box(10.4, 0.5, 1.5, T.timber, { j: 0.1 }); for (const x of [-4, -2, 0, 2, 4]) L.at(x, 0, 0.78, () => L.box(0.18, 0.5, 0.06, T.iron, { j: 0 })); });
  L.at(0, 5.1, 0, () => L.box(9.6, 0.5, 1.2, T.timberD, { j: 0.1 }));
  gableRoof(c, 10.6, 1.25, 5.6, 6.45, T.slateD, { rows: 2, th: 0.14 });
  face(c, 'r', 5.3, 0.6, () => L.tri([-0.6, 5.6, 0], [0.6, 5.6, 0], [0, 6.3, 0], T.timberD, { j: 0.05 }));
  // curved braces
  for (const s of [-1, 1]) {
    L.at(0, 0, 0, () => { L.push(); L.scale(s, 1, 1); L.extrude([[3.0, 3.2], [3.0, 4.6], [1.5, 4.6], [1.9, 4.2], [2.3, 3.8], [2.7, 3.45]], 0.5, T.timber, { j: 0.1 }); L.pop(); });
  }
  // lantern hanging from the lintel
  L.limb([0, 4.6, 0.8], [0, 3.95, 0.8], 0.02, 0.02, 3, T.iron, { j: 0 });
  lantern(c, 0, 3.3, 0.8, 1.5, { posts: true });
  for (const s of [-1, 1]) { L.at(s * 4.0, 4.8, 0.95, () => { L.box(0.06, 0.06, 0.06, T.iron, { j: 0 }); }); lantern(c, s * 3.15, 2.2, 1.0, 1.2); L.limb([s * 3.15, 2.8, 0.9], [s * 3.15, 3.2, 0.9], 0.02, 0.02, 3, T.iron, { j: 0 }); }
  c.light(0, 3.6, 0.9, 0xffa84a, 1.6, 12);
  c.light(3.15, 2.4, 1.1, 0xffa84a, 0.6, 7);
});

// ------------------------------------------------------------------ small town props
def('barrel', { ...TOWN, name: 'Barrel', footprint: [1, 1], height: 1.1, variants: 3 }, (c) => {
  const { L } = c;
  const body = c.pick([T.plank, 0x6a4a30, 0x7a6040]);
  const prof = [[0.4, 0], [0.5, 0.3], [0.52, 0.48], [0.5, 0.66], [0.4, 0.95], [0, 0.95]];
  const hoop = (y0, r) => L.lathe([[r + 0.015, y0], [r + 0.015, y0 + 0.07]], 8, T.iron, { j: 0 });
  const build = () => { L.lathe(prof, 8, body, { j: 0.1 }); hoop(0.12, 0.45); hoop(0.3, 0.5); hoop(0.68, 0.5); hoop(0.8, 0.45); };
  if (c.v === 0) build();
  else if (c.v === 1) L.at(0, 0.52, 0, [0, 0.3, Math.PI / 2], () => L.at(0, -0.47, 0, build));
  else { L.at(0.0, 0, 0, build); L.at(0, 0.8, 0, () => L.cyl(0.43, 0.43, 0.03, 8, 0x1a1410, { j: 0 })); L.at(0.35, 0.95, 0.15, [0.2, 0.5, 0.1], () => L.cyl(0.3, 0.3, 0.05, 8, body, { j: 0.1, bottom: true })); }
});
def('crate_stack', { ...TOWN, name: 'Crates', footprint: [1.8, 1.8], height: 1.9, variants: 3 }, (c) => {
  const { L } = c;
  // simple crates: box + corner posts (kept cheap)
  const mk = (x, y, z, s, rot) => L.at(x, y, z, rot, () => {
    L.box(s, s, s, c.pick([T.plank, 0x6a4a30, 0x8a6a44]), { j: 0.12 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.at(sx * s * 0.47, 0, sz * s * 0.47, () => L.box(0.08, s + 0.02, 0.08, T.timberD, { j: 0.05 }));
    L.at(0, s - 0.01, 0, () => L.box(s * 0.8, 0.03, 0.1, T.timberD, { j: 0 }));
  });
  if (c.v === 0) { mk(-0.35, 0, 0.0, 0.95, 0.1); mk(0.5, 0, 0.1, 0.8, -0.2); mk(-0.2, 0.95, 0.0, 0.7, 0.4); }
  else if (c.v === 1) { mk(0, 0, 0, 1.05, 0.2); mk(0.1, 1.05, 0.05, 0.8, -0.3); mk(0.7, 0, 0.5, 0.55, 0.5); }
  else { mk(-0.45, 0, -0.2, 0.9, 0); mk(0.5, 0, -0.1, 0.9, 0.15); mk(0, 0, 0.7, 0.7, -0.3); mk(0.05, 0.9, -0.15, 0.75, 0.3); }
});
def('cart', { ...TOWN, name: 'Hay cart', footprint: [3.8, 2.0], height: 1.5, variants: 2 }, (c) => {
  const { L } = c;
  L.at(-0.2, 0.62, 0, () => { L.box(2.2, 0.14, 1.2, T.plank, { j: 0.1 }); for (const s of [-1, 1]) L.at(0, 0.14, s * 0.56, () => L.box(2.2, 0.45, 0.07, T.timber, { j: 0.1 })); L.at(-1.05, 0.14, 0, () => L.box(0.07, 0.45, 1.2, T.timber, { j: 0.1 })); });
  L.at(-0.2, 0.7, 0, () => L.blob(0.9, T.hay, { sx: 1.2, sy: 0.55, sz: 0.62, lump: 0.22, j: 0.1, grad: T.hayD }));
  for (let i = 0; i < 7; i++) L.limb([c.rr(-1, 0.8), 1.0, c.rr(-0.4, 0.4)], [c.rr(-1.2, 1.0), 1.3 + c.r() * 0.2, c.rr(-0.5, 0.5)], 0.015, 0.01, 3, T.hay, { j: 0.2 });
  for (const s of [-1, 1]) L.at(0.0, 0.55, s * 0.78, [Math.PI / 2, 0, 0], () => {
    L.lathe([[0.55, -0.05], [0.55, 0.05], [0.44, 0.05]], 8, T.timberD, { j: 0.08 });
    for (let k = 0; k < 2; k++) L.at(0, 0, 0, [0, 0, (k * Math.PI) / 2 + 0.3], () => L.box(0.07, 0.95, 0.06, T.timber, { j: 0.08 }));
    L.cyl(0.1, 0.1, 0.14, 5, T.iron, { j: 0 });
  });
  for (const s of [-1, 1]) L.limb([0.8, 0.7, s * 0.4], [1.85, 0.5, s * 0.4], 0.05, 0.05, 4, T.timber, { j: 0.08 });
  L.limb([1.8, 0.45, 0.35], [1.8, 0.0, 0.35], 0.04, 0.04, 4, T.timberD, { j: 0.08 });
});
def('bench', { ...TOWN, name: 'Bench', footprint: [1.9, 0.7], height: 1, variants: 2 }, (c) => {
  const { L } = c;
  L.at(0, 0.45, 0, () => L.box(1.8, 0.08, 0.5, T.plank, { j: 0.12 }));
  for (const s of [-1, 1]) L.at(s * 0.75, 0, 0, () => L.box(0.1, 0.46, 0.46, T.timberD, { j: 0.08 }));
  if (c.v) { L.at(0, 0.6, -0.22, [-0.12, 0, 0], () => L.box(1.8, 0.35, 0.06, T.plank, { j: 0.12 })); for (const s of [-1, 1]) L.at(s * 0.75, 0.5, -0.22, () => L.box(0.1, 0.45, 0.07, T.timberD, { j: 0.06 })); }
});
def('haystack', { ...TOWN, name: 'Haystack', footprint: [2.2, 2.2], height: 2.2, variants: 2 }, (c) => {
  const { L } = c;
  L.lathe([[1.05, 0], [1.12, 0.35], [1.0, 0.9], [0.72, 1.5], [0.36, 1.95], [0, 2.15]], 9, T.hay, { j: 0.14, grad: 0xe6c870, lump: 0 });
  for (let i = 0; i < 6; i++) { const a = c.r() * TAU, r = 0.9, y = c.rr(0.2, 1.0); L.limb([r * Math.sin(a), y, r * Math.cos(a)], [(r + 0.25) * Math.sin(a + 0.2), y - 0.1, (r + 0.25) * Math.cos(a + 0.2)], 0.025, 0.01, 3, T.hayD, { j: 0.2 }); }
  if (c.v) { L.limb([0.8, 0.1, 0.4], [0.5, 1.4, 0.7], 0.04, 0.04, 4, T.timber, { j: 0.1 }); L.limb([0.45, 1.3, 0.55], [0.3, 1.45, 0.85], 0.03, 0.03, 3, T.iron, { j: 0 }); }
  else { L.at(0, 0, 0, () => L.lathe([[1.03, 0.55], [1.04, 0.62]], 9, 0x6a4a30, { j: 0 })); }
});
def('anvil', { ...TOWN, name: 'Anvil', footprint: [0.9, 0.9], height: 1.2, variants: 1 }, (c) => {
  const { L } = c;
  L.cyl(0.4, 0.36, 0.72, 8, 0x6a4a30, { j: 0.12 });
  L.at(0, 0.72, 0, () => { L.box(0.5, 0.22, 0.3, T.ironL, { j: 0.05 }); L.at(0, 0.22, 0, () => L.box(1.0, 0.16, 0.4, T.iron, { j: 0.05 })); L.at(0.62, 0.22, 0, () => L.frustum(0.3, 0.4, 0.05, 0.1, 0.16, T.iron, { j: 0.05 })); L.at(-0.5, 0.22, 0, () => L.box(0.14, 0.16, 0.2, T.ironL, { j: 0.05 })); });
  L.at(0.1, 1.12, 0.3, [0, 0.3, 0], () => { L.box(0.06, 0.04, 0.5, 0x6a4a30, { j: 0 }); L.at(0, 0, 0.2, () => L.box(0.16, 0.1, 0.1, T.ironL, { j: 0 })); });
});
def('stash_chest', { ...TOWN, ...G_, name: 'Stash chest', footprint: [1.6, 1.0], height: 1, variants: 1 }, (c) => {
  const { L, G } = c;
  const wood = 0x5a3a22;
  L.box(1.6, 0.62, 0.95, wood, { j: 0.1 });
  const lidShape = [[-0.48, 0], [0.48, 0], ...arcPts(0, 0, 0.48, 0, Math.PI, 6, 0.8).slice(1, -1).map((p) => p), [-0.48, 0]];
  L.at(0, 0.62, 0, Math.PI / 2, () => L.extrude(lidShape, 1.6, wood, { j: 0.1 }));
  for (const x of [-0.6, 0, 0.6].map((v) => v * 1.0)) {
    if (x === 0) continue;
    L.at(x, 0, 0, () => L.box(0.14, 0.64, 0.98, T.iron, { j: 0.04 }));
    L.at(x, 0.62, 0, Math.PI / 2, () => L.extrude(lidShape.map((p) => [p[0] * 1.03, p[1] * 1.03 + (p[1] > 0.01 ? 0.005 : 0)]), 0.14, T.iron, { j: 0.04 }));
  }
  L.at(0, 0.62, 0.48, () => L.box(1.62, 0.07, 0.04, T.iron, { j: 0 }));
  L.at(0, 0.28, 0.485, () => L.box(0.3, 0.34, 0.06, T.brass, { j: 0.05 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.at(sx * 0.76, 0, sz * 0.45, () => L.box(0.14, 0.2, 0.14, T.iron, { j: 0 }));
  G.at(0, 0.36, 0.52, () => G.box(0.07, 0.13, 0.02, T.glowL, { grad: T.gold, j: 0 }));
  G.at(0, 0.34, 0.52, () => G.box(0.14, 0.04, 0.02, T.glowL, { j: 0 }));
});
def('notice_board', { ...TOWN, name: 'Notice board', footprint: [2, 0.6], height: 2.5, variants: 2 }, (c) => {
  const { L } = c;
  for (const s of [-1, 1]) L.at(s * 0.85, 0, 0, () => L.box(0.15, 2.3, 0.15, T.timberD, { j: 0.08 }));
  L.at(0, 0.95, 0, () => L.box(1.9, 1.25, 0.1, T.timber, { j: 0.1 }));
  L.at(0, 1.0, 0.07, () => L.box(1.7, 1.15, 0.04, 0x8a6a48, { j: 0.12 }));
  L.slab([-1.15, 2.25, 0.4], [1.15, 2.25, 0.4], [1.15, 2.55, 0.0], [-1.15, 2.55, 0.0], 0.08, T.slateD, { j: 0.08 });
  L.slab([1.15, 2.25, -0.4], [-1.15, 2.25, -0.4], [-1.15, 2.55, 0.0], [1.15, 2.55, 0.0], 0.08, T.slateD, { j: 0.08 });
  const notes = [[-0.6, 1.55, 0.5, 0.65], [0.0, 1.5, 0.45, 0.55], [0.55, 1.6, 0.5, 0.6], [-0.4, 0.95, 0.4, 0.5], [0.3, 0.9, 0.55, 0.45], [0.75, 1.0, 0.3, 0.4]];
  for (const [x, y, w, h] of notes) {
    const a = c.rr(-0.15, 0.15), ca = Math.cos(a), sa = Math.sin(a), hw = w / 2, hh = h / 2;
    const P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([px, py]) => [x + px * ca - py * sa, y + px * sa + py * ca, 0.1]);
    L.quad(P[0], P[1], P[2], P[3], c.pick([0xe8dcb8, 0xd8caa0, 0xf0e8cc, 0xe0c890]), { j: 0.05 });
    L.at(x, y + hh - 0.05, 0.12, () => L.box(0.05, 0.05, 0.04, 0xb03a2a, { j: 0 }));
  }
});
def('hanging_sign', { ...TOWN, name: 'Hanging sign', footprint: [1.6, 0.7], height: 3, variants: 3 }, (c) => {
  const { L } = c;
  L.at(-0.6, 0, 0, () => L.box(0.16, 3.0, 0.16, T.timberD, { j: 0.08 }));
  L.at(0.05, 2.7, 0, () => L.box(1.5, 0.1, 0.1, T.timber, { j: 0.08 }));
  L.limb([-0.55, 2.2, 0], [-0.1, 2.7, 0], 0.04, 0.04, 4, T.timberD, { j: 0.05 });
  const boards = [[0x5a3a22, 0xe0b24a], [0x24505a, 0xe8dcb8], [0x6a2a2a, 0xe0b24a]][c.v];
  for (const x of [0.2, 0.9]) L.limb([x, 2.7, 0], [x, 2.35, 0], 0.012, 0.012, 3, T.iron, { j: 0 });
  L.at(0.55, 1.6, 0, () => { L.box(1.0, 0.75, 0.09, boards[0], { j: 0.1 }); L.at(0, 0.1, 0.06, () => { if (c.v === 0) L.cyl(0.18, 0.18, 0.04, 8, boards[1], { j: 0.05, bottom: true }); else if (c.v === 1) L.box(0.3, 0.3, 0.04, boards[1], { j: 0.05 }); else L.cone(0.2, 0.4, 5, boards[1], { j: 0.05 }); }); });
  L.at(0.55, 1.6, 0, () => { });
  L.at(-0.6, 0, 0, () => L.box(0.34, 0.2, 0.34, T.stoneM, { j: 0.1 }));
});
def('shrine', { ...TOWN, ...G_, ...LI, name: "Lamplighter's Shrine", footprint: [3, 3], height: 2.7, variants: 1 }, (c) => {
  const { L, G } = c;
  L.lathe([[1.5, 0], [1.5, 0.2], [1.25, 0.2], [1.25, 0.42], [0, 0.42]], 8, T.stoneL, { j: 0.1, rot: Math.PI / 8 });
  L.at(0, 0.42, 0, () => L.box(1.3, 0.7, 0.9, T.stone, { j: 0.1 }));
  L.at(0, 1.12, 0, () => L.box(1.5, 0.12, 1.05, T.stoneL, { j: 0.06 }));
  // golden bowl + steady flame
  L.at(0, 1.24, 0, () => L.lathe([[0.2, 0], [0.5, 0.2], [0.52, 0.28], [0.44, 0.28], [0.3, 0.14], [0, 0.14]], 8, T.brass, { j: 0.06 }));
  flame(G, 0, 1.4, 0, 0.32, 0.95, { outer: 0xffa418, core: 0xfff2c0, seg: 6 });
  flame(G, 0.2, 1.4, 0.05, 0.14, 0.45, { outer: 0xffb030, core: 0xffeab0 });
  // stele behind
  L.at(0, 0.42, -0.65, () => L.extrude([[-0.8, 0], [0.8, 0], [0.8, 1.6], ...arcPts(0, 1.6, 0.8, 0, Math.PI, 6, 0.9).slice(1, -1), [-0.8, 1.6]], 0.3, T.stoneM, { j: 0.1 }));
  G.at(0, 1.3, -0.48, () => { G.quad([-0.04, 0.4, 0], [0.04, 0.4, 0], [0.04, 1.1, 0], [-0.04, 1.1, 0], T.gold, { j: 0 }); G.quad([-0.25, 0.7, 0], [0.25, 0.7, 0], [0.25, 0.77, 0], [-0.25, 0.77, 0], T.gold, { j: 0 }); G.quad([-0.14, 0.38, 0], [0.14, 0.38, 0], [0.14, 0.44, 0], [-0.14, 0.44, 0], T.gold, { j: 0 }); });
  // little lanterns at the feet and candles
  for (const [x, z] of [[-1.1, 1.0], [1.1, 1.0], [-1.25, -0.4], [1.25, -0.4]]) lantern(c, x, 0.2, z, 0.9);
  for (let i = 0; i < 3; i++) { L.at(-0.5 + i * 0.5, 0.2, 1.25, () => L.cyl(0.06, 0.06, 0.2 + (i % 2) * 0.1, 6, 0xe8dcb8, { j: 0.08 })); flame(G, -0.5 + i * 0.5, 0.42 + (i % 2) * 0.1, 1.25, 0.04, 0.12, { seg: 4 }); }
  c.light(0, 2.0, 0.2, 0xffc060, 1.5, 11);
  c.light(0, 0.9, 1.4, 0xffa84a, 0.5, 6);
});
def('waypoint_stone', { ...TOWN, ...G_, ...LI, name: 'Waypoint stone', footprint: [1.5, 1.5], height: 3.2, variants: 2 }, (c) => {
  const { L, G } = c;
  const stone = c.v ? 0x7a8088 : 0x8d887a;
  L.lathe([[0.78, 0], [0.72, 0.3], [0.58, 2.2], [0.4, 2.85], [0, 3.15]], 6, stone, { j: 0.12, rot: Math.PI / 6, top: shade(stone, 1.15) });
  ringAt(L, 5, 0.66, (i) => L.blob(0.17 + (i % 2) * 0.06, T.stoneD, { detail: 0, sy: 0.6, lump: 0.25, j: 0.12 }), 0.3);
  const rune = (x, y, k, s = 1) => {
    const hw = 0.035 * s;
    G.quad([x - hw, y - 0.2 * s, 0], [x + hw, y - 0.2 * s, 0], [x + hw, y + 0.2 * s, 0], [x - hw, y + 0.2 * s, 0], 0x6ff8ff, { j: 0 });
    if (k % 3 === 0) { G.quad([x - 0.16 * s, y + 0.05 * s, 0], [x + 0.16 * s, y + 0.05 * s, 0], [x + 0.16 * s, y + 0.05 * s + 0.07 * s, 0], [x - 0.16 * s, y + 0.05 * s + 0.07 * s, 0], 0x6ff8ff, { j: 0 }); }
    else if (k % 3 === 1) { G.quad([x - 0.15 * s, y - 0.2 * s, 0], [x - 0.15 * s + 0.07, y - 0.2 * s, 0], [x + 0.15 * s, y + 0.2 * s, 0], [x + 0.15 * s - 0.07, y + 0.2 * s, 0], 0xffd870, { j: 0 }); }
    else { G.quad([x - 0.12 * s, y - 0.1 * s, 0], [x + 0.12 * s, y - 0.1 * s, 0], [x + 0.12 * s, y - 0.03 * s, 0], [x - 0.12 * s, y - 0.03 * s, 0], 0xffd870, { j: 0 }); G.quad([x - 0.1 * s, y + 0.12 * s, 0], [x + 0.1 * s, y + 0.12 * s, 0], [x + 0.1 * s, y + 0.19 * s, 0], [x - 0.1 * s, y + 0.19 * s, 0], 0x6ff8ff, { j: 0 }); }
  };
  for (let f = 0; f < 6; f += 1) {
    const a = Math.PI / 6 + f * (Math.PI / 3) - Math.PI / 6;   // face centres at 0,60,120...
    const ap = 0.866;
    for (let k = 0; k < 3; k++) {
      const y = 0.9 + k * 0.62, r = (0.72 - (0.72 - 0.58) * ((y - 0.3) / 1.9)) * ap + 0.02;
      c.at(r * Math.sin(a), 0, r * Math.cos(a), a, () => G.at(0, y, 0, [-0.12, 0, 0], () => rune(0, 0, f + k, 1)));
    }
  }
  G.at(0, 0.03, 0, () => G.lathe([[1.0, 0], [1.15, 0.03], [1.15, 0.07], [1.0, 0.04]], 12, 0x6ff8ff, { j: 0 }));
  G.at(0, 3.12, 0, () => G.blob(0.12, 0xffe090, { detail: 0, lump: 0.1, j: 0 }));
  c.light(0, 2.0, 0.6, 0x6ff8ff, 0.8, 8);
});
def('banner_pole', { ...TOWN, ...G_, name: 'Town banner', footprint: [1.0, 1.0], height: 4.7, variants: 2 }, (c) => {
  const { L, G } = c;
  L.box(0.6, 0.25, 0.6, T.stoneM, { j: 0.1 });
  L.at(0, 0.25, 0, () => L.cyl(0.08, 0.06, 4.4, 6, T.timberD, { j: 0.08 }));
  L.at(0, 4.62, 0, () => L.blob(0.1, T.brass, { detail: 0, j: 0 }));
  L.at(0, 4.1, 0, [0, 0, Math.PI / 2], () => L.cyl(0.04, 0.04, 1.5, 5, T.brass, { j: 0 }));
  const segs = 6, w = 1.1, top = 4.1, len = 2.5;
  const wav = (t) => Math.sin(t * 3 + c.v) * 0.06 * t;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, y0 = top - t0 * len, y1 = top - t1 * len, z0 = wav(t0), z1 = wav(t1);
    L.quad([-w / 2, y1, z1], [w / 2, y1, z1], [w / 2, y0, z0], [-w / 2, y0, z0], T.teal, { dbl: true, j: 0.06 });
    L.quad([-w / 2, y1, z1 + 0.01], [-w / 2 + 0.07, y1, z1 + 0.01], [-w / 2 + 0.07, y0, z0 + 0.01], [-w / 2, y0, z0 + 0.01], T.gold, { j: 0 });
    L.quad([w / 2 - 0.07, y1, z1 + 0.01], [w / 2, y1, z1 + 0.01], [w / 2, y0, z0 + 0.01], [w / 2 - 0.07, y0, z0 + 0.01], T.gold, { j: 0 });
  }
  const zt = wav(1);
  L.tri([-w / 2, top - len, zt], [0, top - len - 0.35, zt], [w / 2, top - len, zt], T.teal, { dbl: true, j: 0.06 });
  // lantern emblem (glow)
  G.at(0, 2.9, wav(0.5) + 0.03, () => {
    G.quad([-0.14, 0.1, 0], [0.14, 0.1, 0], [0.14, 0.5, 0], [-0.14, 0.5, 0], 0xe0aa3c, { grad: 0xffd070, gh: 0.4, gy0: 0.1, j: 0 });
    G.quad([-0.2, 0.5, 0], [0.2, 0.5, 0], [0.1, 0.62, 0], [-0.1, 0.62, 0], 0xe0aa3c, { j: 0 });
    G.quad([-0.2, 0.04, 0], [0.2, 0.04, 0], [0.18, 0.1, 0], [-0.18, 0.1, 0], 0xe0aa3c, { j: 0 });
    G.quad([-0.02, 0.62, 0], [0.02, 0.62, 0], [0.02, 0.78, 0], [-0.02, 0.78, 0], 0xe0aa3c, { j: 0 });
  });
});
def('candle_cluster', { ...TOWN, ...G_, ...LI, name: 'Candles', footprint: [0.8, 0.8], height: 0.7, variants: 3, solid: false }, (c) => {
  const { L, G } = c;
  L.cyl(0.4, 0.38, 0.05, 8, c.v === 1 ? T.brass : 0x6a6a72, { j: 0.08 });
  const n = 4 + c.v;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + c.r(), r = i === 0 ? 0 : 0.2 + c.r() * 0.08, x = r * Math.sin(a), z = r * Math.cos(a), h = 0.18 + c.r() * 0.35, rad = 0.05 + c.r() * 0.03;
    L.at(x, 0.05, z, () => { L.cyl(rad, rad * 0.95, h, 6, 0xe8dcb8, { j: 0.06 }); L.at(0, h - 0.04, 0, () => L.cone(rad * 1.3, 0.06, 6, 0xeee4c0, { j: 0 })); });
    flame(G, x, 0.05 + h, z, 0.035, 0.12 + c.r() * 0.04, { seg: 4 });
  }
  c.light(0, 0.5, 0, 0xffc070, 0.6, 5);
});
def('tree_town', { ...TOWN, ...G_, ...LI, name: 'Lantern tree', footprint: [1.8, 1.8], height: 4.6, variants: 3 }, (c) => {
  const { L, G } = c;
  const bark = c.pick([0x5a4a48, 0x4e4048, 0x66544a]);
  L.lathe([[0.85, 0], [0.9, 0.3], [0.7, 0.3], [0.6, 0.25], [0, 0.25]], 8, T.stoneM, { j: 0.1 });
  L.at(0, 0.25, 0, () => L.cyl(0.62, 0.62, 0.04, 8, 0x3a2a22, { j: 0.1 }));
  const dots = [0xffb347, 0xffd98a, 0xff9a7a, 0xffe0a0];
  const branch = (p, dir, len, r, depth) => {
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
    L.limb(p, e, r, r * 0.65, 4, bark, { j: 0.1 });
    if (depth === 0 || len < 0.5) { G.at(e[0], e[1], e[2], () => G.gem(0.11, dots[c.ri(4)], { seg: 4, j: 0 })); return; }
    const n = depth > 2 ? 2 : 2;
    for (let i = 0; i < n; i++) {
      const a = c.r() * TAU, sp = 0.5 + c.r() * 0.35;
      let d = [dir[0] * 0.6 + Math.sin(a) * sp, dir[1] * 0.7 + 0.45, dir[2] * 0.6 + Math.cos(a) * sp];
      const l = Math.hypot(...d); d = d.map((v) => v / l);
      branch(e, d, len * (0.62 + c.r() * 0.2), r * 0.62, depth - 1);
    }
    if (depth <= 2) for (let k = 0; k < 2; k++) { const t = 0.4 + 0.3 * c.r(); G.at(p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t, p[2] + (e[2] - p[2]) * t, () => G.gem(0.07, dots[c.ri(4)], { seg: 4, j: 0 })); }
  };
  branch([0, 0.28, 0], [Math.sin(c.v) * 0.05, 1, Math.cos(c.v) * 0.05], 1.7, 0.2, 3);
  // little hanging lanterns
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + c.v, r = 0.55 + c.r() * 0.3, y = 2.5 + c.r() * 1.2; L.limb([r * Math.sin(a), y + 0.4, r * Math.cos(a)], [r * Math.sin(a), y + 0.2, r * Math.cos(a)], 0.01, 0.01, 3, T.iron, { j: 0 }); lantern(c, r * Math.sin(a), y - 0.1, r * Math.cos(a), 0.9); }
  c.light(0, 3.4, 0, 0xffb050, 0.9, 10);
});
def('campfire', { ...TOWN, ...G_, ...LI, name: 'Campfire', footprint: [1.8, 1.8], height: 1.1, variants: 2, solid: false }, (c) => {
  const { L, G } = c;
  L.at(0, 0, 0, () => L.cyl(0.62, 0.66, 0.05, 9, 0x2a2624, { j: 0.1 }));
  ringAt(L, 8, 0.78, (i) => L.blob(0.2 + c.r() * 0.08, T.stoneM, { detail: 0, sy: 0.75, lump: 0.25, j: 0.15 }), 0.2);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + c.v; L.limb([0.55 * Math.sin(a), 0.12, 0.55 * Math.cos(a)], [-0.1 * Math.sin(a), 0.35, -0.1 * Math.cos(a)], 0.09, 0.08, 5, i % 2 ? 0x4a3524 : 0x5a4030, { j: 0.12 }); }
  G.at(0, 0.08, 0, () => { for (let i = 0; i < 5; i++) G.at(c.rr(-0.3, 0.3), 0, c.rr(-0.3, 0.3), () => G.blob(0.07, i % 2 ? 0xff6a1a : 0xffa030, { detail: 0, sy: 0.6, j: 0.1 })); });
  flame(G, 0, 0.2, 0, 0.34, 0.9, { seg: 6 }); flame(G, 0.2, 0.2, 0.1, 0.18, 0.5); flame(G, -0.18, 0.2, -0.1, 0.16, 0.42);
  c.light(0, 0.8, 0, 0xff8a30, 1.6, 11);
});
def('tent', { ...TOWN, ...G_, ...LI, name: 'Merchant tent', footprint: [4, 4], height: 2.6, variants: 3 }, (c) => c.at(0, 0, -0.35, 0, () => tentBody(c)));
function tentBody(c) {
  const { L, G } = c;
  const pals = [[0xc9a24a, 0x8a3a2a], [0xe0d4b0, 0x2a6a70], [0x8a3a6a, 0xd0a040]][c.v];
  const hw = 1.5, L0 = 1.3, H = 2.6;
  // canvas: two sloped sides built from 4 striped panels each
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z0 = -L0 + (i * 2 * L0) / 4, z1 = z0 + (2 * L0) / 4, col = i % 2 ? pals[0] : pals[1];
    L.quad([s * hw, 0.0, z0], [s * hw, 0.0, z1], [0, H, z1], [0, H, z0], col, { dbl: true, j: 0.06, ...(s > 0 ? {} : {}) });
  }
  // fix orientation for the -x side by dbl; back wall triangle
  L.tri([-hw, 0, -L0], [0, H, -L0], [hw, 0, -L0], pals[1], { dbl: true, j: 0.06 });
  // front opening: dark interior and tied-back flaps
  L.tri([-hw * 0.9, 0.0, L0 - 0.05], [hw * 0.9, 0.0, L0 - 0.05], [0, H * 0.93, L0 - 0.05], 0x1a1210, { dbl: true, j: 0 });
  L.tri([-hw, 0, L0], [-0.15, H - 0.05, L0], [-hw * 0.2, 0, L0], pals[0], { dbl: true, j: 0.06 });
  L.tri([hw, 0, L0], [hw * 0.2, 0, L0], [0.15, H - 0.05, L0], pals[0], { dbl: true, j: 0.06 });
  L.at(0, 0, 0, () => { L.limb([0, H, -L0 - 0.1], [0, H, L0 + 0.35], 0.06, 0.06, 5, T.timberD, { j: 0.06 }); L.limb([0, 0, L0 + 0.1], [0, H + 0.02, L0 + 0.1], 0.05, 0.05, 4, T.timberD, { j: 0.06 }); });
  L.quad([0.04, H, L0 + 0.3], [0.04, H - 0.25, L0 + 0.3], [0.04, H - 0.25, L0 - 0.4], [0.04, H, L0 - 0.4], T.red, { dbl: true, j: 0.05 });
  // ropes and pegs, rug, crates
  for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) { L.limb([s * hw * 0.5, H * 0.5, z], [s * (hw + 0.35), 0.0, z * 1.05], 0.012, 0.012, 3, 0x8a7a5a, { j: 0 }); L.at(s * (hw + 0.35), 0, z * 1.05, () => L.box(0.06, 0.2, 0.06, T.timberD, { j: 0 })); }
  L.at(0, 0, L0 + 0.5, () => L.box(1.9, 0.03, 1.0, pals[1], { j: 0.12 }));
  L.at(-1.3, 0, L0 + 0.4, 0.3, () => L.box(0.6, 0.5, 0.5, T.plank, { j: 0.1 }));
  L.at(-1.3, 0.5, L0 + 0.38, 0.2, () => L.blob(0.2, 0xc9a24a, { detail: 0, sy: 0.7, j: 0.1 }));
  L.at(1.3, 0, L0 + 0.4, () => L.lathe([[0.28, 0], [0.34, 0.28], [0.28, 0.55], [0, 0.55]], 7, 0x7a5a3a, { j: 0.1 }));
  L.limb([0.9, 2.0, L0 + 0.05], [0.9, 1.7, L0 + 0.05], 0.015, 0.015, 3, T.iron, { j: 0 });
  lantern(c, 0.9, 1.35, L0 + 0.05, 1.0);
  L.limb([0.9, 2.0, L0 + 0.05], [0.9, 2.2, L0 + 0.05], 0.015, 0.015, 3, T.iron, { j: 0 });
  G.at(0, 0, L0 + 0.1, () => { });
  c.light(0.9, 1.6, L0 - 0.05, 0xffa84a, 1.0, 9);
}
