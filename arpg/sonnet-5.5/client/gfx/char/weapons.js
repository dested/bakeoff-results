// Weapon / offhand geometry builders. All build into a GB `b` in WEAPON-LOCAL space:
//   origin = grip, +Y = along the weapon (blade / shaft up), +Z = edge-forward / arrow direction, X = flat normal.
// (bows and crossbows: +Z is the shooting direction, +Y is "up" of the weapon).
import { TIER, RAR } from './pal.js';
import { mixHex, mulHex } from './geo.js';

export const S_1H = 0, S_2H = 1, S_BOW = 2, S_XBOW = 3, S_STAFF = 4, S_WAND = 5;

// hand: which hand holds it; gp: pitch (about forearm X) of the weapon frame relative to the forearm; gy: yaw about weapon Y.
// pts are in weapon-local space.
export const WINFO = {
  sword:      { hand: 'r', style: S_1H, gp: 2.0, tip: [0, 0.85, 0] },
  axe:        { hand: 'r', style: S_1H, gp: 2.0, tip: [0, 0.7, 0.2] },
  mace:       { hand: 'r', style: S_1H, gp: 2.0, tip: [0, 0.62, 0] },
  greatsword: { hand: 'r', style: S_2H, gp: 1.85, tip: [0, 1.35, 0], grip2: [0, -0.24, 0] },
  greataxe:   { hand: 'r', style: S_2H, gp: 1.85, tip: [0, 1.15, 0.25], grip2: [0, -0.3, 0] },
  bow:        { hand: 'l', style: S_BOW, gp: Math.PI / 2, tip: [0, 0.6, 0.115], nock: [0, 0, 0.12], pull: [0, 0, -0.5], tipTop: [0, 0.603, 0.115], tipBot: [0, -0.603, 0.115], strCol: 0xe6dcc0 },
  longbow:    { hand: 'l', style: S_BOW, gp: Math.PI / 2, tip: [0, 0.81, 0.085], nock: [0, 0, 0.09], pull: [0, 0, -0.56], tipTop: [0, 0.811, 0.085], tipBot: [0, -0.811, 0.085], strCol: 0xe6dcc0 },
  crossbow:   { hand: 'r', style: S_XBOW, gp: Math.PI / 2, tip: [0, 0.05, 0.5], grip2: [0, -0.03, 0.26] },
  staff:      { hand: 'r', style: S_STAFF, gp: Math.PI / 2, tip: [0, 1.2, 0], grip2: [0, 0.32, 0] },
  wand:       { hand: 'r', style: S_WAND, gp: 2.0, tip: [0, 0.46, 0] },
};
// offhands (left hand)
export const OINFO = {
  shield:  { gp: 1.1, gy: Math.PI / 2, off: [0.0, 0.0, 0.0] },
  buckler: { gp: 1.1, gy: Math.PI / 2, off: [0.0, 0.0, 0.0] },
  orb:     { gp: Math.PI / 2, gy: 0, off: [0, 0, 0] },
  tome:    { gp: Math.PI / 2, gy: 0, off: [0, 0, 0] },
};

function T_(tier) { return TIER[Math.max(0, Math.min(4, tier | 0))]; }
const edgeC = (r) => RAR.edge[r], coreC = (r) => RAR.core[r];

// pts given as [z, y] (world-Z, world-Y in weapon frame) -> extruded flat along X
function shape(b, zy, thickX, o) {
  const pts = zy.map((p) => [-p[0], p[1]]);
  o = Object.assign({}, o, { r: [0, Math.PI / 2, 0], p: o && o.p ? o.p : [0, 0, 0] });
  b.poly(pts, thickX, o);
}
function glowFlame(b, x, y, z, s, r) {
  b.cone(0.05 * s, 0.2 * s, 5, { p: [x, y + 0.1 * s, z], c: RAR.edge[3], g: 1, k: 1.3 });
  b.cone(0.028 * s, 0.14 * s, 4, { p: [x, y + 0.085 * s, z], c: 0xfff0c0, g: 1, k: 1.6 });
}

// ------------------------------------------------------------------------- swords
function sword(b, tier, r, big) {
  const T = T_(tier);
  const L = big ? 1.05 : (tier === 0 ? 0.6 : 0.68), W = big ? 0.15 : 0.1;
  const gripL = big ? 0.42 : 0.2;
  const gTop = 0.0;
  const metal = tier === 3 ? T.metal : T.metal;
  b.cyl(0.027, 0.027, gripL, 6, { p: [0, gTop - gripL / 2 + 0.04, 0], c: tier === 3 ? 0x2a2024 : T.leather, ao: 0.15 });
  b.sph(0.05, 0.05, 0.05, { p: [0, -gripL + 0.02, 0], c: tier >= 2 ? T.trim : T.metalD });
  const gw = big ? 0.42 : 0.28;
  b.box(0.055, 0.045, gw, { p: [0, 0.07, 0], c: tier >= 2 ? T.trim : T.metalD, ao: 0.1 });
  if (tier >= 2) {
    b.cone(0.034, 0.11, 4, { p: [0, 0.14, gw / 2 - 0.02], c: T.trim });
    b.cone(0.034, 0.11, 4, { p: [0, 0.14, -gw / 2 + 0.02], c: T.trim });
  }
  if (tier >= 1) b.box(0.07, 0.05, 0.07, { p: [0, 0.07, 0], c: tier >= 3 ? T.trim : T.metalL });
  const y0 = 0.095, y1 = y0 + L, tipL = big ? 0.14 : 0.1;
  const bladeC = tier === 4 ? T.metal : tier === 3 ? T.metal : T.metal;
  shape(b, [[-W / 2, y0], [W / 2, y0], [W / 2, y1 - tipL * 0.6], [0.0, y1 + tipL * 0.5], [-W / 2, y1 - tipL * 0.6]], 0.026, { c: bladeC, c2: T.metalD, ao: 0.1 });
  // fuller
  b.box(0.032, L * 0.72, W * 0.2, { p: [0, y0 + L * 0.42, 0], c: tier === 3 || tier === 4 ? T.trim : T.metalD, ao: 0 });
  if (tier === 0) b.box(0.03, 0.06, 0.03, { p: [0, y1 - 0.12, W / 2 - 0.01], c: T.metalD }); // chipped notch
  // rarity
  if (r >= 1) {
    b.box(0.03, L * 0.88, 0.011, { p: [0, y0 + L * 0.46, W / 2 - 0.003], c: r === 3 ? coreC(3) : edgeC(r === 2 ? 1 : 1), g: 1, k: r === 3 ? 1.8 : 1.15 });
    b.box(0.03, L * 0.88, 0.011, { p: [0, y0 + L * 0.46, -W / 2 + 0.003], c: r === 3 ? coreC(3) : edgeC(r === 2 ? 1 : 1), g: 1, k: r === 3 ? 1.8 : 1.15 });
  }
  if (r >= 2) {
    b.ico(0.032, { p: [0.03, 0.07, 0], c: edgeC(2), g: 1, k: 1.7 });
    b.ico(0.032, { p: [-0.03, 0.07, 0], c: edgeC(2), g: 1, k: 1.7 });
    b.ico(0.036, { p: [0, -gripL + 0.02, 0], c: edgeC(2), g: 1, k: 1.7 });
  }
  if (r >= 3) {
    for (let i = 0; i < 3; i++) b.box(0.034, 0.06, 0.02, { p: [0, y0 + L * (0.22 + i * 0.22), 0], c: 0xfff0c0, g: 1, k: 1.7 });
    glowFlame(b, 0, y1 + tipL * 0.3, 0, big ? 1.1 : 0.8);
  }
}

function axe(b, tier, r, big) {
  const T = T_(tier);
  const H = big ? 1.2 : 0.62;                 // haft top (y)
  const bot = big ? -0.34 : -0.16;
  b.cyl(0.026, 0.03, H - bot, 6, { p: [0, (H + bot) / 2, 0], c: T.wood, ao: 0.15 });
  if (tier >= 2) b.cyl(0.036, 0.036, 0.16, 6, { p: [0, bot + 0.12, 0], c: T.trim });
  b.sph(0.04, 0.04, 0.04, { p: [0, bot, 0], c: tier >= 2 ? T.trim : T.metalD });
  const s = big ? 1.55 : 1.0;
  const yc = H - (big ? 0.2 : 0.14);          // head centre
  // head (single or double bit)
  const bits = big || tier >= 3 ? [1, -1] : [1];
  for (const sg of bits) {
    const pts = [[sg * 0.03, yc - 0.12 * s], [sg * 0.13 * s, yc - 0.17 * s], [sg * 0.27 * s, yc - 0.22 * s], [sg * 0.29 * s, yc], [sg * 0.27 * s, yc + 0.22 * s], [sg * 0.13 * s, yc + 0.17 * s], [sg * 0.03, yc + 0.12 * s]];
    shape(b, pts, 0.034, { c: T.metal, c2: T.metalD, ao: 0.1 });
    // bevelled edge strip
    b.box(0.022, 0.40 * s, 0.03, { p: [0, yc, sg * 0.275 * s], c: T.metalL, ao: 0 });
    if (r >= 1) b.box(0.03, 0.38 * s, 0.012, { p: [0, yc, sg * 0.292 * s], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: r === 3 ? 1.8 : 1.15 });
  }
  b.box(0.07, 0.14, 0.1, { p: [0, yc, 0], c: tier >= 2 ? T.trim : T.metalD });
  if (!big && tier < 3) b.cone(0.03, 0.14, 4, { p: [0, yc, -0.12], r: [-Math.PI / 2, 0, 0], c: T.metalD });
  b.cone(0.03, 0.13, 4, { p: [0, H + 0.04, 0], c: T.metal });
  if (r >= 2) b.ico(0.04, { p: [0.03, yc, 0], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 2) b.ico(0.04, { p: [-0.03, yc, 0], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) {
    glowFlame(b, 0, H + 0.08, 0, big ? 1.1 : 0.8);
    for (let i = 0; i < 3; i++) b.box(0.03, 0.05, 0.02, { p: [0, bot + 0.2 + i * (big ? 0.16 : 0.1) , 0.0], c: 0xfff0c0, g: 1, k: 1.6, s: [1.15, 1, 1.3] });
  }
}

function mace(b, tier, r) {
  const T = T_(tier);
  const H = 0.52;
  b.cyl(0.026, 0.03, H + 0.16, 6, { p: [0, H / 2 - 0.08, 0], c: tier === 0 ? T.wood : T.woodD, ao: 0.15 });
  b.cyl(0.036, 0.036, 0.16, 6, { p: [0, -0.04, 0], c: T.leather });
  b.sph(0.04, 0.04, 0.04, { p: [0, -0.16, 0], c: tier >= 2 ? T.trim : T.metalD });
  const hc = H + 0.04;
  const hs = tier === 0 ? 0.075 : 0.09;
  b.sph(hs, hs, hs, { p: [0, hc, 0], c: T.metal, c2: T.metalD, ao: 0.15 }, 7, 5);
  // flanges
  const fl = tier === 0 ? 0 : 3;
  for (let i = 0; i < (tier === 0 ? 0 : 4); i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    b.box(0.03, 0.15, 0.06, { p: [Math.cos(a) * 0.1, hc, Math.sin(a) * 0.1], r: [0, -a, 0], c: T.metalL, ao: 0.1 });
  }
  if (tier === 0) { // studded club
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.cone(0.022, 0.07, 4, { p: [Math.cos(a) * 0.1, hc, Math.sin(a) * 0.1], r: [Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57], c: T.metalD }); }
  }
  b.cone(0.04, 0.12 + tier * 0.012, 5, { p: [0, hc + hs + 0.05, 0], c: tier >= 3 ? T.trim : T.metalL });
  b.cyl(0.07, 0.05, 0.03, 6, { p: [0, hc - hs - 0.01, 0], c: T.trim });
  if (r >= 1) b.ring(hs * 1.18, 0.012, { p: [0, hc, 0], r: [Math.PI / 2, 0, 0], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: 1.6 }, 4, 12);
  if (r >= 2) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; b.ico(0.028, { p: [Math.cos(a) * 0.13, hc, Math.sin(a) * 0.13], c: edgeC(2), g: 1, k: 1.7 }); }
  if (r >= 3) { glowFlame(b, 0, hc + hs + 0.1, 0, 0.9); }
}

// ------------------------------------------------------------------------- bows
function bow(b, tier, r, long) {
  const T = T_(tier);
  const L = long ? 0.78 : 0.58, bend = long ? 0.13 : 0.16, N = 4;
  const wood = tier === 3 ? T.metal : tier === 4 ? T.metal : T.wood;
  const px = [], py = [], pz = [];
  for (let i = 0; i <= N; i++) { const t = i / N; px.push(0); py.push(L * t); pz.push(bend * t * t); }
  py.push(L * 1.04); pz.push(bend - 0.045);
  const zs = bend - 0.04;
  for (const sg of [1, -1]) {
    for (let i = 0; i < py.length - 1; i++) {
      const dy = py[i + 1] - py[i], dz = pz[i + 1] - pz[i];
      const len = Math.hypot(dy, dz) + 0.01;
      const th = Math.atan2(dz, dy);
      const w = 0.046 - 0.02 * (i / N), d = 0.04 - 0.015 * (i / N);
      const my = (py[i] + py[i + 1]) / 2, mz = (pz[i] + pz[i + 1]) / 2;
      b.box(w, len, d, { p: [0, sg * my, mz], r: [sg * th, 0, 0], c: wood, c2: tier === 3 ? T.metalD : T.woodD, ao: 0.12 });
      if (r >= 1 && i < N) b.box(0.014, len * 0.92, 0.012, { p: [0, sg * my, mz + d / 2 - 0.002], r: [sg * th, 0, 0], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: r === 3 ? 1.7 : 1.1 });
      if (tier >= 2 && i === 2) b.box(w + 0.012, len * 0.5, d + 0.012, { p: [0, sg * my, mz], r: [sg * th, 0, 0], c: T.trim });
    }
    // tip caps
    const tl = py.length - 1;
    b.cone(0.028, 0.06, 4, { p: [0, sg * (py[tl] + 0.02), pz[tl]], r: [sg > 0 ? 0 : Math.PI, 0, 0], c: tier >= 1 ? T.trim : T.woodD });
  }
  // riser / grip
  b.box(0.058, 0.2, 0.07, { p: [0, 0, 0.0], c: tier === 0 ? T.leather : tier >= 3 ? T.metalD : T.leatherD });
  b.box(0.066, 0.1, 0.075, { p: [0, 0, 0.0], c: T.leather, ao: 0 });
  if (tier >= 2) { b.box(0.07, 0.03, 0.08, { p: [0, 0.12, 0], c: T.trim }); b.box(0.07, 0.03, 0.08, { p: [0, -0.12, 0], c: T.trim }); }
  // (the string is a dynamic THREE.Line owned by the character)
  if (r >= 2) { b.ico(0.035, { p: [0.04, 0.0, 0.0], c: edgeC(2), g: 1, k: 1.7 }); b.ico(0.035, { p: [-0.04, 0.0, 0.0], c: edgeC(2), g: 1, k: 1.7 }); }
  if (r >= 3) { glowFlame(b, 0, L * 1.06, bend - 0.04, 0.5); glowFlame(b, 0, -L * 1.06 - 0.2, bend - 0.04, 0.5); }
  return { zs };
}

function crossbow(b, tier, r) {
  const T = T_(tier);
  const wood = tier >= 3 ? T.metal : T.wood;
  // stock (along +Z)
  b.box(0.06, 0.075, 0.62, { p: [0, 0, 0.1], c: wood, c2: T.woodD, ao: 0.15 });
  b.box(0.05, 0.11, 0.08, { p: [0, -0.08, -0.04], r: [0.3, 0, 0], c: T.leatherD }); // grip
  b.box(0.07, 0.085, 0.14, { p: [0, 0.0, -0.22], c: T.woodD });                      // butt
  // metal rail
  b.box(0.03, 0.025, 0.5, { p: [0, 0.05, 0.16], c: T.metalD, ao: 0.1 });
  // prod (limbs) across X at z=0.36
  const zc = 0.38;
  for (const sg of [1, -1]) {
    b.box(0.2, 0.034, 0.05, { p: [sg * 0.1, 0.02, zc], c: tier >= 3 ? T.metalD : T.woodD });
    b.box(0.2, 0.034, 0.045, { p: [sg * 0.27, 0.02, zc + 0.045], r: [0, sg * 0.28, 0], c: tier >= 2 ? T.metal : T.woodD });
    b.sph(0.025, 0.025, 0.025, { p: [sg * 0.37, 0.02, zc + 0.07], c: T.trim });
  }
  b.box(0.04, 0.04, 0.06, { p: [0, 0.02, zc], c: T.metalL });
  // string: V shape from tips back to the nut
  for (const sg of [1, -1]) b.box(0.008, 0.008, 0.28, { p: [sg * 0.185, 0.04, zc - 0.085], r: [0, sg * 0.62, 0], c: 0xe6dcc0, ao: 0 });
  // bolt
  b.box(0.014, 0.014, 0.4, { p: [0, 0.065, 0.2], c: 0xcbbf9a });
  b.cone(0.022, 0.07, 4, { p: [0, 0.065, 0.43], r: [Math.PI / 2, 0, 0], c: T.metalL });
  if (tier >= 2) b.box(0.075, 0.09, 0.03, { p: [0, 0, 0.1], c: T.trim });
  if (r >= 1) for (const sg of [1, -1]) b.box(0.18, 0.012, 0.012, { p: [sg * 0.1, 0.042, zc + 0.02], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: 1.3 });
  if (r >= 2) b.ico(0.032, { p: [0, 0.055, 0.0], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) { b.cone(0.025, 0.1, 4, { p: [0, 0.065, 0.5], r: [Math.PI / 2, 0, 0], c: edgeC(3), g: 1, k: 1.6 }); b.box(0.018, 0.018, 0.4, { p: [0, 0.065, 0.2], c: coreC(3), g: 1, k: 1.7 }); }
}

// ------------------------------------------------------------------------- staff / wand
const EMBER = 0xff7a2a;
function staff(b, tier, r) {
  const T = T_(tier);
  const top = 0.9, bot = -0.82;
  const wood = tier >= 3 ? T.metalD : T.wood;
  b.cyl(0.026, 0.034, top - bot, 6, { p: [0, (top + bot) / 2, 0], c: wood, c2: T.woodD, ao: 0.12 });
  // gnarl bumps
  if (tier === 0) { b.sph(0.045, 0.06, 0.045, { p: [0.01, 0.35, 0], c: T.woodD }); b.sph(0.04, 0.06, 0.04, { p: [-0.01, -0.3, 0.01], c: T.woodD }); }
  b.cyl(0.04, 0.04, 0.16, 6, { p: [0, 0.0, 0], c: T.leather });
  b.cone(0.034, 0.12, 5, { p: [0, bot - 0.03, 0], r: [Math.PI, 0, 0], c: tier >= 1 ? T.metalD : T.woodD });
  if (tier >= 1) b.cyl(0.04, 0.04, 0.05, 6, { p: [0, bot + 0.1, 0], c: T.trim });
  // head: claw prongs + crystal
  const cr = 0.07 + tier * 0.012;
  const hy = top + 0.02;
  const prongs = tier >= 2 ? 4 : 3;
  for (let i = 0; i < prongs; i++) {
    const a = i * Math.PI * 2 / prongs + 0.4;
    const c = tier === 0 ? T.woodD : tier === 3 ? T.trim : tier === 4 ? T.metal : T.metal;
    b.cone(0.028, 0.26 + tier * 0.012, 4, { p: [Math.cos(a) * 0.065, hy + 0.1, Math.sin(a) * 0.065], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], c, ao: 0.1 });
  }
  b.cyl(0.05, 0.036, 0.06, 6, { p: [0, hy - 0.02, 0], c: tier >= 2 ? T.trim : T.metalD });
  // crystal (glow)
  const cc = r === 1 ? 0xffa46a : EMBER;
  b.oct(cr * 0.8, cr * 1.3, cr * 0.8, { p: [0, hy + 0.15, 0], c: cc, g: 1, k: 1.5 });
  b.oct(cr * 0.4, cr * 0.7, cr * 0.4, { p: [0, hy + 0.15, 0], c: 0xfff0c8, g: 1, k: 1.8 });
  if (r >= 1) b.ring(cr * 1.5, 0.012, { p: [0, hy + 0.15, 0], r: [Math.PI / 2 + 0.3, 0, 0], c: edgeC(1), g: 1, k: 1.5 }, 4, 12);
  if (r >= 2) {
    b.ring(cr * 1.9, 0.014, { p: [0, hy + 0.15, 0], r: [Math.PI / 2 - 0.4, 0.5, 0], c: edgeC(2), g: 1, k: 1.6 }, 4, 12);
    b.ico(0.03, { p: [0.0, 0.2, 0.035], c: edgeC(2), g: 1, k: 1.7 }); b.ico(0.03, { p: [0.0, -0.2, 0.035], c: edgeC(2), g: 1, k: 1.7 });
  }
  if (r >= 3) {
    glowFlame(b, 0, hy + 0.15 + cr * 1.2, 0, 1.3);
    b.ico(0.02, { p: [0.12, hy + 0.3, 0.05], c: 0xfff0c0, g: 1, k: 1.8 });
    b.ico(0.018, { p: [-0.1, hy + 0.38, -0.06], c: 0xffb060, g: 1, k: 1.8 });
    for (let i = 0; i < 3; i++) b.box(0.034, 0.05, 0.034, { p: [0, 0.3 + i * 0.2, 0], c: 0xfff0c0, g: 1, k: 1.7, s: [1.1, 1, 1.1] });
  }
}

function wand(b, tier, r) {
  const T = T_(tier);
  const wood = tier >= 3 ? T.metalD : T.wood;
  b.cyl(0.02, 0.026, 0.46, 6, { p: [0, 0.12, 0], c: wood, c2: T.woodD, ao: 0.12 });
  b.cyl(0.032, 0.032, 0.14, 6, { p: [0, -0.04, 0], c: T.leather });
  b.sph(0.034, 0.034, 0.034, { p: [0, -0.12, 0], c: tier >= 2 ? T.trim : T.woodD });
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.3; b.cone(0.016, 0.1, 4, { p: [Math.cos(a) * 0.035, 0.37, Math.sin(a) * 0.035], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], c: tier >= 1 ? T.trim : T.woodD }); }
  const cr = 0.045 + tier * 0.007;
  b.oct(cr * 0.8, cr * 1.4, cr * 0.8, { p: [0, 0.42, 0], c: r === 1 ? 0xffa46a : EMBER, g: 1, k: 1.5 });
  b.oct(cr * 0.4, cr * 0.7, cr * 0.4, { p: [0, 0.42, 0], c: 0xfff0c8, g: 1, k: 1.8 });
  if (r >= 1) b.ring(cr * 1.6, 0.01, { p: [0, 0.42, 0], r: [Math.PI / 2 + 0.2, 0, 0], c: edgeC(1), g: 1, k: 1.5 }, 4, 10);
  if (r >= 2) { b.ico(0.02, { p: [0.03, 0.14, 0], c: edgeC(2), g: 1, k: 1.7 }); b.ring(cr * 2.0, 0.01, { p: [0, 0.42, 0], r: [Math.PI / 2 - 0.4, 0.5, 0], c: edgeC(2), g: 1, k: 1.6 }, 4, 10); }
  if (r >= 3) glowFlame(b, 0, 0.5, 0, 0.8);
}

// ------------------------------------------------------------------------- offhands
// shield-local: origin at grip, +Z outward face normal, Y up. body centre pushed out along +Z by 0.1.
function shield(b, tier, r) {
  const T = T_(tier);
  const face = tier === 0 ? T.wood : tier === 1 ? 0x1f6f78 : tier === 2 ? 0x1c6a68 : tier === 3 ? T.metal : T.metal;
  const rim = tier === 0 ? T.metalD : tier === 1 ? T.metalL : T.trim;
  const zc = 0.11;
  const pts = [[-0.2, 0.3], [0.2, 0.3], [0.22, 0.05], [0.14, -0.2], [0, -0.34], [-0.14, -0.2], [-0.22, 0.05]];
  const pts2 = pts.map((p) => [p[0] * 1.12, p[1] * 1.1 - 0.01]);
  if (r >= 1) b.poly(pts2.map((p) => [p[0] * 1.07, p[1] * 1.05]), 0.03, { p: [0, 0, zc - 0.02], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: r === 3 ? 1.6 : 1.1 });
  b.poly(pts2, 0.05, { p: [0, 0, zc - 0.012], c: rim, c2: T.metalD, ao: 0.15 });
  b.poly(pts, 0.06, { p: [0, 0, zc + 0.005], c: face, c2: mulHex(face, 0.6), ao: 0.22 });
  if (tier === 0) { for (const x of [-0.07, 0.07]) b.box(0.012, 0.6, 0.02, { p: [x, 0, zc + 0.04], c: T.woodD, ao: 0 }); }
  if (tier >= 1) { // emblem: cross bar + vertical
    b.box(0.34, 0.045, 0.02, { p: [0, 0.1, zc + 0.04], c: tier === 1 ? T.metalL : T.trim, ao: 0 });
    b.box(0.045, 0.5, 0.02, { p: [0, -0.02, zc + 0.04], c: tier === 1 ? T.metalL : T.trim, ao: 0 });
  }
  b.sph(0.075, 0.075, 0.05, { p: [0, 0.04, zc + 0.05], c: tier >= 2 ? T.trim : T.metalL }); // boss
  if (r >= 2) b.ico(0.05, { p: [0, 0.04, zc + 0.095], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) {
    b.cone(0.05, 0.16, 5, { p: [0, 0.16, zc + 0.06], c: edgeC(3), g: 1, k: 1.5 });
    for (const x of [-0.14, 0.14]) b.box(0.03, 0.12, 0.02, { p: [x, -0.1, zc + 0.045], c: 0xfff0c0, g: 1, k: 1.7 });
  }
  // handle behind
  b.box(0.04, 0.2, 0.04, { p: [0, 0.0, 0.0], c: T.leatherD });
}
function buckler(b, tier, r) {
  const T = T_(tier);
  const face = tier === 0 ? T.wood : tier === 1 ? T.metal : tier === 2 ? 0x1c6a68 : tier === 3 ? T.metal : T.metal;
  const zc = 0.1;
  if (r >= 1) b.cyl(0.255, 0.255, 0.03, 10, { p: [0, 0.02, zc], r: [Math.PI / 2, 0, 0], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: 1.2 });
  b.cyl(0.23, 0.23, 0.06, 10, { p: [0, 0.02, zc], r: [Math.PI / 2, 0, 0], c: tier >= 1 ? T.trim : T.metalD, ao: 0.15 });
  b.cyl(0.2, 0.2, 0.07, 10, { p: [0, 0.02, zc + 0.01], r: [Math.PI / 2, 0, 0], c: face, ao: 0.2 });
  b.sph(0.08, 0.08, 0.06, { p: [0, 0.02, zc + 0.06], c: tier >= 2 ? T.trim : T.metalL });
  if (tier >= 1) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(0.02, 0.12, 0.02, { p: [Math.cos(a) * 0.13, 0.02 + Math.sin(a) * 0.13, zc + 0.045], r: [0, 0, a], c: T.metalL, ao: 0 }); }
  if (r >= 2) b.ico(0.045, { p: [0, 0.02, zc + 0.1], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) b.ring(0.15, 0.014, { p: [0, 0.02, zc + 0.05], c: edgeC(3), g: 1, k: 1.7 }, 4, 12);
  b.box(0.04, 0.16, 0.04, { p: [0, 0, 0], c: T.leatherD });
}
// orb: floats above the hand
function orb(b, tier, r) {
  const T = T_(tier);
  const R = 0.1 + tier * 0.008;
  const y = 0.2;
  // cradle prongs
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4;
    b.cone(0.022, 0.16, 4, { p: [Math.cos(a) * 0.075, 0.07, Math.sin(a) * 0.075], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], c: tier === 0 ? T.woodD : tier === 3 ? T.trim : T.metal });
  }
  b.cyl(0.05, 0.04, 0.04, 6, { p: [0, 0.0, 0], c: tier >= 2 ? T.trim : T.metalD });
  const col = r === 1 ? 0xffa46a : EMBER;
  b.sph(R, R, R, { p: [0, y, 0], c: col, g: 1, k: 1.3 }, 8, 6);
  b.sph(R * 0.55, R * 0.55, R * 0.55, { p: [0, y, 0], c: 0xfff0c8, g: 1, k: 1.8 });
  if (r >= 1) b.ring(R * 1.35, 0.012, { p: [0, y, 0], r: [Math.PI / 2 + 0.4, 0, 0.3], c: edgeC(1), g: 1, k: 1.5 }, 4, 12);
  if (r >= 2) b.ring(R * 1.7, 0.014, { p: [0, y, 0], r: [Math.PI / 2 - 0.5, 0, -0.4], c: edgeC(2), g: 1, k: 1.6 }, 4, 12);
  if (r >= 3) glowFlame(b, 0, y + R * 0.9, 0, 0.9);
}
// tome: open book resting on the palm. local: Y = up normal of the pages.
function tome(b, tier, r) {
  const T = T_(tier);
  const cover = tier === 0 ? T.leather : tier === 1 ? 0x2f4a8a : tier === 2 ? 0x5a2a74 : tier === 3 ? T.metalD : 0xc9852a;
  const trim = tier >= 2 ? T.trim : T.metalD;
  b.box(0.34, 0.03, 0.24, { p: [0, 0.0, 0], c: cover, ao: 0.1 });
  for (const sg of [1, -1]) {
    b.box(0.15, 0.025, 0.21, { p: [sg * 0.082, 0.03, 0], r: [0, 0, -sg * 0.1], c: 0xe9dfc2, c2: 0xc9bd9c, ao: 0.1 });
    // text lines
    for (let i = 0; i < 4; i++) b.box(0.1, 0.004, 0.012, { p: [sg * 0.085, 0.046 - 0.004 * 0, -0.07 + i * 0.045], r: [0, 0, -sg * 0.1], c: 0x5b4a3a, ao: 0 });
  }
  b.box(0.02, 0.04, 0.25, { p: [0, 0.01, 0], c: trim });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.03, 0.04, 0.03, { p: [sx * 0.165, 0.0, sz * 0.115], c: trim });
  if (r >= 1) b.box(0.3, 0.008, 0.01, { p: [0, 0.004, 0.121], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: 1.3 });
  if (r >= 2) { b.ico(0.03, { p: [0, 0.03, -0.12], c: edgeC(2), g: 1, k: 1.7 }); }
  if (r >= 2) for (let i = 0; i < 3; i++) b.box(0.03, 0.012, 0.018, { p: [-0.1 + i * 0.1, 0.1 + (i % 2) * 0.03, 0], c: r === 3 ? 0xfff0c0 : edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) glowFlame(b, 0, 0.14, 0, 0.7);
  b.box(0.14, 0.05, 0.06, { p: [0, -0.04, 0], c: T.leatherD });
}

// quiver: back-mounted (built in torso space by the body builder)
export function quiver(b, tier, r, cls) {
  const T = T_(tier);
  const body = tier === 3 ? T.metalD : T.leather;
  b.cyl(0.085, 0.07, 0.56, 6, { p: [0, 0, 0], c: body, c2: T.leatherD, ao: 0.2 });
  b.cyl(0.092, 0.092, 0.06, 6, { p: [0, 0.27, 0], c: tier >= 2 ? T.trim : T.leatherD, oe: 1 });
  b.cyl(0.075, 0.075, 0.04, 6, { p: [0, -0.28, 0], c: tier >= 2 ? T.trim : T.leatherD, oe: 1 });
  // arrows sticking out
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, ox = Math.cos(a) * 0.035, oz = Math.sin(a) * 0.035;
    b.box(0.014, 0.2, 0.014, { p: [ox, 0.38 + (i % 2) * 0.03, oz], c: 0xb89a6a, ao: 0 });
    b.plane(0.05, 0.07, { p: [ox, 0.46 + (i % 2) * 0.03, oz], r: [0, a, 0], c: i % 2 ? 0xc84a2a : 0xe8e0d0, ao: 0 });
    b.plane(0.05, 0.07, { p: [ox, 0.46 + (i % 2) * 0.03, oz], r: [0, a + Math.PI, 0], c: i % 2 ? 0xc84a2a : 0xe8e0d0, ao: 0 });
  }
  if (r >= 1) b.box(0.012, 0.5, 0.012, { p: [0, 0.0, 0.09], c: r === 3 ? coreC(3) : edgeC(1), g: 1, k: 1.3 });
  if (r >= 2) b.ico(0.03, { p: [0, 0.2, 0.09], c: edgeC(2), g: 1, k: 1.7 });
  if (r >= 3) b.box(0.03, 0.04, 0.012, { p: [0, -0.1, 0.092], c: 0xfff0c0, g: 1, k: 1.7 });
}

export function buildWeapon(b, type, tier, r) {
  switch (type) {
    case 'sword': sword(b, tier, r, false); break;
    case 'greatsword': sword(b, tier, r, true); break;
    case 'axe': axe(b, tier, r, false); break;
    case 'greataxe': axe(b, tier, r, true); break;
    case 'mace': mace(b, tier, r); break;
    case 'bow': bow(b, tier, r, false); break;
    case 'longbow': bow(b, tier, r, true); break;
    case 'crossbow': crossbow(b, tier, r); break;
    case 'staff': staff(b, tier, r); break;
    case 'wand': wand(b, tier, r); break;
    case 'shield': shield(b, tier, r); break;
    case 'buckler': buckler(b, tier, r); break;
    case 'orb': orb(b, tier, r); break;
    case 'tome': tome(b, tier, r); break;
    default: break;
  }
}
