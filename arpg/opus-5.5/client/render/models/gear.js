// Equipment meshes: weapons, offhands, helms, armour pieces, rarity glows and Wickforged flames.
import { grp, M, G, mat, metal, pulsing, addMat, strut, haloSprite, RARITY, PI, TAU } from './core.js';

export const C = {
  steel: () => metal(0xaab3c2, 0.42, 0.35),
  steelD: () => metal(0x6c7380, 0.5, 0.35),
  black: () => metal(0x34363e, 0.5, 0.3),
  gold: () => metal(0xd9a640, 0.38, 0.5),
  brass: () => metal(0xb48a44, 0.45, 0.4),
  wood: () => mat(0x6e4b2c),
  woodD: () => mat(0x4a321f),
  leather: () => mat(0x74502f),
  leatherD: () => mat(0x4a3121),
  string: () => mat(0xe8dcc0, { basic: true }),
  dark: () => mat(0x15131a),
};

const RARITY_EI = [0, 1.3, 1.7, 2.1, 2.6];
/** pulsing emissive accent in rarity colour (r >= 1) */
export function rglow(r, mul = 1) {
  r = Math.max(1, Math.min(4, r | 0));
  return pulsing(RARITY[r], RARITY_EI[r] * mul, 2.6, 0.3, r);
}
const EMBER = 0xff9a3a;
export const emberGlow = (ei = 2.2) => pulsing(EMBER, ei, 3.1, 0.25, 0.7);

/** Wickforged flame tongues: register flickering flames on rig.flames */
export function addFlames(rig, parent, pts, size = 1) {
  const outer = addMat(0xff7a22, 0.85), inner = addMat(0xffb24a, 0.85);
  for (let i = 0; i < pts.length; i++) {
    const [x, y, z, s = 1] = pts[i];
    const g = grp(parent, x, y, z);
    g.userData.anim = true;
    const k = size * s;
    M(g, G.cone(0.055, 0.24, 5), i % 2 ? inner : outer, 0, 0.1, 0, 0, 0, 0, k);
    g.userData.k = k;
    g.userData.ph = i * 1.93 + x * 7;
    rig.flames.push(g);
  }
}
export function updateFlames(rig, t) {
  const f = rig.flames;
  for (let i = 0; i < f.length; i++) {
    const g = f[i], ph = g.userData.ph;
    const a = Math.sin(t * 13 + ph), b = Math.sin(t * 21 + ph * 1.7);
    g.scale.set(0.85 + 0.15 * b, 0.75 + 0.4 * (0.5 + 0.5 * a) + 0.15 * b, 0.85 + 0.15 * a);
    g.rotation.z = 0.15 * b;
  }
}

// ------------------------------------------------------------------ weapons
// Melee weapons: grip at origin, blade along +Z. Staff: shaft along +Y.
export function buildWeapon(rig, hand, w) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const g = grp(hand, 0, -0.04, 0);
  const acc = r > 0 ? rglow(r) : null;
  const fl = [];
  switch (w.base) {
    case 'sword': {
      const L = 0.72 + 0.14 * tier, W = 0.085 + 0.025 * tier;
      const bladeM = r >= 4 ? metal(0xd8c8b8, 0.35, 0.4) : tier === 2 ? metal(0x8a93a8, 0.4, 0.4) : C.steel();
      M(g, G.cyl(0.026, 0.026, 0.2, 6), C.leatherD(), 0, 0, 0, PI / 2);
      M(g, G.oct(0.045), tier ? C.gold() : C.steelD(), 0, 0, -0.13);
      M(g, G.box(0.26 + 0.08 * tier, 0.05, 0.05), tier ? C.gold() : C.steelD(), 0, 0, 0.11);
      if (tier === 2) { M(g, G.cone(0.03, 0.1, 4), C.gold(), 0.18, 0, 0.14, PI / 2); M(g, G.cone(0.03, 0.1, 4), C.gold(), -0.18, 0, 0.14, PI / 2); }
      M(g, G.tbox(0.012, W, L, 0.012, 0.026), bladeM, 0, 0, 0.13 + L / 2, PI / 2);
      if (acc) M(g, G.box(0.022, 0.03, L * 0.75), acc, 0, 0, 0.16 + L * 0.38);
      if (r >= 4) for (let i = 0; i < 3; i++) fl.push([0, 0.02, 0.25 + (L * 0.75 * i) / 2, 1.1 - i * 0.15]);
      break;
    }
    case 'axe': {
      const L = 0.7 + 0.1 * tier;
      M(g, G.cyl(0.03, 0.034, L + 0.15, 6), C.wood(), 0, 0, L / 2 - 0.12, PI / 2);
      const head = tier === 2 ? C.black() : C.steel();
      const bw = 0.32 + 0.08 * tier;
      M(g, G.tbox(0.04, 0.06, 0.24 + 0.04 * tier, bw, 0.12), head, 0, 0.14, L - 0.05);
      if (tier >= 1) M(g, G.tbox(0.035, 0.05, 0.16, bw * 0.7, 0.1), head, 0, -0.1, L - 0.05, PI);
      if (tier === 2) M(g, G.cone(0.04, 0.18, 4), C.steelD(), 0, 0, L + 0.12, PI / 2);
      M(g, G.box(0.07, 0.07, 0.14), C.steelD(), 0, 0, L - 0.05);
      if (acc) M(g, G.box(0.05, 0.03, bw * 0.8), acc, 0, 0.26 + 0.04 * tier, L - 0.05);
      if (r >= 4) fl.push([0, 0.27, L - 0.12, 1.2], [0, 0.27, L + 0.04, 1], [0, 0.0, L + 0.08, 0.8]);
      break;
    }
    case 'mace': {
      const L = 0.6 + 0.08 * tier;
      M(g, G.cyl(0.028, 0.03, L + 0.1, 6), tier ? C.steelD() : C.wood(), 0, 0, L / 2 - 0.1, PI / 2);
      const hr = 0.1 + 0.03 * tier;
      const hm = tier === 2 ? C.black() : C.steel();
      M(g, tier === 1 ? G.oct(hr * 1.1) : G.ico(hr, 0), hm, 0, 0, L);
      const ns = tier === 0 ? 4 : 6;
      for (let i = 0; i < ns; i++) {
        const a = (i / ns) * TAU;
        M(g, G.cone(0.035 + 0.01 * tier, 0.12 + 0.04 * tier, 4), hm, Math.cos(a) * hr, Math.sin(a) * hr, L, 0, 0, a - PI / 2);
      }
      M(g, G.cone(0.035, 0.12 + 0.05 * tier, 4), hm, 0, 0, L + hr + 0.03, PI / 2);
      if (acc) M(g, G.ico(hr * 0.55, 0), acc, 0, 0, L);
      if (r >= 4) fl.push([0, hr, L, 1.2], [hr, 0, L, 0.9], [-hr, 0, L, 0.9]);
      break;
    }
    case 'wand': {
      M(g, G.cyl(0.02, 0.03, 0.42 + 0.08 * tier, 5), tier === 2 ? C.black() : C.woodD(), 0, 0, 0.12, PI / 2);
      M(g, G.cyl(0.035, 0.035, 0.05, 6), C.gold(), 0, 0, 0.0, PI / 2);
      const tip = r > 0 ? rglow(r, 1.3) : emberGlow(1.8);
      const z = 0.35 + 0.04 * tier;
      M(g, G.oct(0.05 + 0.015 * tier), tip, 0, 0, z, PI / 2);
      if (tier >= 1) { M(g, G.tor(0.06, 0.012, 3, 8), C.gold(), 0, 0, z - 0.03); }
      haloSprite(g, r > 0 ? RARITY[r] : 0xffa040, 0.35 + 0.1 * tier, 0.5).position.set(0, 0, z);
      if (r >= 4) fl.push([0, 0.04, z, 0.8]);
      break;
    }
    case 'staff': {
      const top = 1.1 + 0.08 * tier;
      M(g, G.cyl(0.03, 0.036, top + 0.55, 6), tier === 2 ? C.black() : C.wood(), 0, (top - 0.55) / 2, 0);
      M(g, G.cyl(0.042, 0.042, 0.06, 6), C.brass(), 0, -0.5, 0);
      const gc = r > 0 ? rglow(r, 1.3) : emberGlow(2.0);
      const hc = r > 0 ? RARITY[r] : 0xffa040;
      if (tier === 0) {
        // crook with a hanging ember
        M(g, G.box(0.05, 0.05, 0.2), C.wood(), 0, top + 0.02, 0.08, -0.3);
        M(g, G.box(0.04, 0.14, 0.04), C.wood(), 0, top - 0.04, 0.18);
        M(g, G.oct(0.06), gc, 0, top - 0.14, 0.18);
        haloSprite(g, hc, 0.5, 0.55).position.set(0, top - 0.14, 0.18);
        if (r >= 4) fl.push([0, top - 0.12, 0.18, 1]);
      } else if (tier === 1) {
        // brass cage lantern head
        M(g, G.cone(0.11, 0.1, 6), C.brass(), 0, top + 0.2, 0);
        M(g, G.cyl(0.09, 0.09, 0.03, 6), C.brass(), 0, top - 0.02, 0);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; M(g, G.box(0.018, 0.2, 0.018), C.brass(), Math.cos(a) * 0.08, top + 0.08, Math.sin(a) * 0.08); }
        M(g, G.oct(0.07), gc, 0, top + 0.08, 0);
        haloSprite(g, hc, 0.7, 0.6).position.set(0, top + 0.08, 0);
        if (r >= 4) fl.push([0, top + 0.24, 0, 1.3]);
      } else {
        // crescent ring with large crystal
        M(g, G.tor(0.16, 0.025, 4, 10, PI * 1.5), C.gold(), 0, top + 0.16, 0, 0, 0, -PI * 0.25 - PI / 2);
        M(g, G.oct(0.1), gc, 0, top + 0.17, 0, 0, 0, 0, 0.8, 1.3, 0.8);
        M(g, G.tet(0.05), gc, 0.2, top + 0.34, 0);
        M(g, G.tet(0.04), gc, -0.2, top + 0.32, 0);
        haloSprite(g, hc, 0.95, 0.65).position.set(0, top + 0.17, 0);
        if (r >= 4) fl.push([0, top + 0.3, 0, 1.4], [0.16, top + 0.16, 0, 0.8], [-0.16, top + 0.16, 0, 0.8]);
      }
      if (acc && tier < 2) M(g, G.cyl(0.04, 0.04, 0.05, 6), acc, 0, top - 0.3, 0);
      break;
    }
    case 'crossbow': {
      const s = 1 + 0.12 * tier;
      M(g, G.box(0.08, 0.09, 0.72 * s), tier === 2 ? C.black() : C.wood(), 0, 0.02, 0.12);
      M(g, G.box(0.06, 0.12, 0.12), C.woodD(), 0, -0.07, -0.08);
      const pz = 0.42 * s;
      const pm = tier ? C.steelD() : C.woodD();
      M(g, G.box(0.34 * s, 0.04, 0.05), pm, 0.17 * s, 0.05, pz - 0.03, 0, 0.35);
      M(g, G.box(0.34 * s, 0.04, 0.05), pm, -0.17 * s, 0.05, pz - 0.03, 0, -0.35);
      strut(g, C.string(), 0.33 * s, 0.05, pz - 0.14, 0, 0.05, 0.02, 0.012);
      strut(g, C.string(), -0.33 * s, 0.05, pz - 0.14, 0, 0.05, 0.02, 0.012);
      M(g, G.box(0.02, 0.02, 0.4), acc || C.steelD(), 0, 0.08, 0.25);
      if (r >= 4) fl.push([0.3 * s, 0.06, pz - 0.12, 0.8], [-0.3 * s, 0.06, pz - 0.12, 0.8]);
      break;
    }
    default: break;
  }
  if (fl.length) addFlames(rig, g, fl);
  if (r >= 4) { const h = haloSprite(g, 0xff7a20, 0.9, 0.35); if (w.base === 'staff') h.position.set(0, 1.2, 0); else h.position.set(0, 0, 0.45); }
  return g;
}

/** Bow, mounted in the left hand; limbs along +Y, string at -Z. Stores rig.bow for draw animation. */
export function buildBow(rig, hand, w) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const g = grp(hand, 0, -0.04, 0);
  const H = 0.62 + 0.06 * tier;
  const lm = tier === 2 ? C.black() : C.wood();
  // limbs: 3 segments per side curving back
  const pts = [[0, 0], [0.2, -0.04], [0.42, -0.1], [H, -0.2]];
  for (const sgn of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const [y0, z0] = pts[i], [y1, z1] = pts[i + 1];
      strut(g, lm, 0, y0 * sgn, z0 + 0.04, 0, y1 * sgn, z1 + 0.04, 0.05 - i * 0.008);
    }
    if (tier >= 1) M(g, G.cone(0.03, 0.12, 4), tier === 2 ? C.gold() : C.leather(), 0, (H + 0.04) * sgn, -0.12, sgn > 0 ? -0.6 : PI + 0.6);
  }
  M(g, G.box(0.06, 0.16, 0.07), C.leatherD(), 0, 0, 0.04);
  if (r > 0) { M(g, G.box(0.03, 0.3, 0.03), rglow(r), 0, 0.3, -0.03 + 0.02); M(g, G.box(0.03, 0.3, 0.03), rglow(r), 0, -0.3, -0.03 + 0.02); }
  const top = [0, H, -0.16], bot = [0, -H, -0.16];
  const sA = strut(g, C.string(), ...top, 0, 0, -0.16, 0.012);
  const sB = strut(g, C.string(), ...bot, 0, 0, -0.16, 0.012);
  sA.userData.dynamic = sB.userData.dynamic = true;
  const arrow = grp(g, 0, 0, -0.16);
  M(arrow, G.box(0.015, 0.015, 0.7), C.wood(), 0, 0, 0.3);
  M(arrow, G.cone(0.03, 0.08, 4), C.steel(), 0, 0, 0.67, PI / 2);
  M(arrow, G.box(0.005, 0.05, 0.1), mat(0xd9d2c0), 0, 0, 0.0);
  arrow.visible = false;
  arrow.userData.anim = true;
  rig.bow = { g, top, bot, sA, sB, arrow, H };
  if (r >= 4) { addFlames(rig, g, [[0, H * 0.75, -0.1, 0.8], [0, -H * 0.75, -0.1, 0.8], [0, 0, 0.08, 0.6]]); }
  return g;
}
export function updateBow(rig, draw) {
  const b = rig.bow;
  if (!b) return;
  const z = -0.16 - 0.5 * draw;
  strut(null, null, b.top[0], b.top[1], b.top[2], 0, 0, z, 0.012, b.sA);
  strut(null, null, b.bot[0], b.bot[1], b.bot[2], 0, 0, z, 0.012, b.sB);
  b.arrow.visible = draw > 0.05;
  b.arrow.position.z = z;
}

// ------------------------------------------------------------------ offhands
export function buildShield(rig, forearm, w, P, accent) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const g = grp(forearm, 0.02, -P.fore - 0.04, 0);
  const face = tier === 2 ? C.black() : C.wood();
  const rim = tier === 0 ? C.steelD() : C.gold();
  const dep = 0.05;
  if (tier === 0) {
    // round buckler
    M(g, G.cyl(0.3, 0.3, dep, 10), face, 0, -0.03, 0);
    M(g, G.tor(0.3, 0.025, 3, 10), rim, 0, -0.03, 0, PI / 2);
    M(g, G.hemi(0.08, 6, 3), C.steel(), 0, -0.055, 0, PI);
    M(g, G.box(0.04, 0.012, 0.42), accent, 0, -0.058, 0);
    M(g, G.box(0.42, 0.012, 0.04), accent, 0, -0.058, 0);
  } else {
    // heater (tier 1) / tall kite tower (tier 2)
    const w0 = tier === 1 ? 0.56 : 0.66, h0 = tier === 1 ? 0.58 : 0.86;
    M(g, G.box(w0, dep, h0 * 0.62), face, 0, -0.03, h0 * 0.12);
    M(g, G.tbox(w0 * 0.15, w0, h0 * 0.45, dep, dep), face, 0, -0.03, -h0 * 0.28, PI / 2, 0, PI);
    M(g, G.box(w0 + 0.05, dep + 0.02, 0.05), rim, 0, -0.03, h0 * 0.43);
    M(g, G.box(0.05, dep + 0.02, h0 * 0.95), rim, 0, -0.04, -0.02);
    M(g, G.box(w0 * 0.8, 0.02, 0.05), accent, 0, -0.06, h0 * 0.16);
    if (tier === 2) {
      for (const x of [-1, 1]) M(g, G.cone(0.04, 0.16, 4), C.gold(), x * (w0 / 2 + 0.03), -0.03, h0 * 0.43, 0, 0, -x * PI / 2);
      M(g, G.cone(0.05, 0.14, 4), C.steel(), 0, -0.12, 0.05, PI);
    }
  }
  if (r > 0) M(g, G.oct(0.07 + 0.02 * tier), rglow(r), 0, -0.08, tier ? 0.12 : 0);
  return g;
}

export function buildOrb(rig, hand, w) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const g = grp(hand, 0, -0.2, 0.05);
  g.userData.anim = true;
  const col = r > 0 ? RARITY[r] : 0xffb860;
  const core = M(g, G.ico(0.085 + 0.02 * tier, 1), r > 0 ? rglow(r, 1.3) : pulsing(col, 1.5, 2, 0.3, 2.2), 0, 0, 0);
  core.castShadow = false;
  const ring = M(g, G.tor(0.14 + 0.03 * tier, 0.012, 3, 14), tier === 2 ? C.gold() : C.brass(), 0, 0, 0, PI / 2.4);
  ring.userData.dynamic = true;
  if (tier >= 1) M(g, G.tor(0.12 + 0.03 * tier, 0.01, 3, 14), C.brass(), 0, 0, 0, 0.3, 1.2);
  haloSprite(g, col, 0.45 + 0.1 * tier, 0.55);
  rig.orb = { g, ring };
  return g;
}

export function buildQuiver(rig, spine, w, P) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const g = grp(spine, 0.1, P.spineLen * 0.5, -P.depth / 2 - 0.07);
  g.rotation.set(-0.25, 0, -0.45);
  M(g, G.cyl(0.085, 0.07, 0.55, 7), tier === 2 ? C.black() : C.leather(), 0, 0, 0);
  M(g, G.cyl(0.092, 0.092, 0.05, 7), tier ? C.gold() : C.leatherD(), 0, 0.26, 0);
  M(g, G.cyl(0.092, 0.092, 0.04, 7), tier ? C.gold() : C.leatherD(), 0, -0.2, 0);
  const n = 4 + tier * 2;
  const fm = r > 0 ? rglow(r, 0.9) : mat(0xd8d0c0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * 0.04, z = Math.sin(a) * 0.04;
    M(g, G.box(0.012, 0.2, 0.012), C.wood(), x, 0.36, z);
    M(g, G.box(0.05, 0.09, 0.008), fm, x, 0.44, z, 0, a, 0);
  }
  return g;
}

// ------------------------------------------------------------------ helms (on head group; head center at y = R*0.92)
export function buildHelm(rig, head, w, P, hairMat) {
  const tier = w.tier | 0, r = w.rarity | 0;
  const R = P.headR, cy = R * 0.92;
  const g = grp(head, 0, cy, 0);
  const acc = r > 0 ? rglow(r) : null;
  switch (w.base) {
    case 'cap': {
      const cm = [C.leather(), mat(0x5a3a5a), mat(0x2e4a3a)][tier];
      M(g, G.hemi(R * 1.1, 8, 4), cm, 0, R * 0.05, -0.01, -0.15);
      M(g, G.cyl(R * 1.12, R * 1.14, 0.05, 8), C.leatherD(), 0, R * 0.08, -0.01);
      if (tier >= 1) M(g, G.box(0.03, 0.2, 0.08), mat(0xc8402a), R * 0.7, R * 0.8, -0.05, 0.3, 0, -0.5);
      if (tier === 2) M(g, G.box(0.02, 0.28, 0.06), mat(0xe0e0e0), R * 0.75, R * 0.95, -0.12, 0.6, 0, -0.4);
      if (acc) M(g, G.oct(0.04), acc, 0, R * 0.2, R * 1.08);
      break;
    }
    case 'helm': {
      const hm = tier === 2 ? C.black() : C.steel();
      M(g, G.hemi(R * 1.16, 8, 4), hm, 0, R * 0.02, 0);
      M(g, G.tor(R * 1.14, 0.025, 3, 10), tier ? C.gold() : C.steelD(), 0, R * 0.04, 0, PI / 2);
      M(g, G.box(0.04, R * 0.9, 0.04), hm, 0, -R * 0.25, R * 1.12);
      M(g, G.box(0.06, R * 0.9, R * 0.5), hm, R * 0.95, -R * 0.4, -0.02, 0, 0, 0.08);
      M(g, G.box(0.06, R * 0.9, R * 0.5), hm, -R * 0.95, -R * 0.4, -0.02, 0, 0, -0.08);
      if (tier >= 1) M(g, G.box(0.05, R * 0.4, R * 1.9), tier === 2 ? mat(0x9a2020) : C.gold(), 0, R * 1.15, -0.02);
      if (tier === 2) for (const x of [-1, 1]) M(g, G.tbox(0.02, 0.08, 0.3, 0.02, 0.18), C.gold(), x * R * 1.1, R * 0.7, -0.05, -0.5, 0, -x * 0.8);
      if (acc) M(g, G.oct(0.045), acc, 0, R * 0.55, R * 1.05);
      break;
    }
    case 'greathelm': {
      const hm = tier === 2 ? C.black() : tier === 1 ? C.steelD() : C.steel();
      M(g, G.cyl(R * 1.18, R * 1.12, R * 2.1, 8), hm, 0, -R * 0.05, 0);
      M(g, G.cyl(R * 0.7, R * 1.18, R * 0.35, 8), hm, 0, R * 1.18, 0);
      M(g, G.box(R * 1.6, 0.035, 0.05), acc || C.dark(), 0, R * 0.1, R * 1.12);
      M(g, G.box(0.035, R * 0.7, 0.05), acc || C.dark(), 0, -R * 0.25, R * 1.13);
      M(g, G.box(0.04, R * 2.0, 0.04), tier ? C.gold() : C.steelD(), 0, 0, R * 1.18);
      if (tier === 1) M(g, G.tbox(0.04, 0.05, 0.22, R * 1.4, R * 2.0), C.gold(), 0, R * 1.45, -0.03);
      if (tier === 2) for (const x of [-1, 1]) {
        M(g, G.cone(0.07, 0.36, 5), mat(0xd8cfb8), x * R * 1.45, R * 1.05, 0, 0, 0, -x * 0.9);
        M(g, G.cone(0.05, 0.22, 5), mat(0xd8cfb8), x * R * 1.85, R * 1.5, 0, 0, 0, -x * 0.1);
      }
      break;
    }
    case 'hood': {
      const hm = [mat(0x5c4a3a), mat(0x2c3a2e), mat(0x2a2030)][tier];
      M(g, G.ico(R * 1.18, 1), hm, 0, R * 0.08, -0.03, 0, 0, 0, 1, 1.05, 1.05);
      M(g, G.cone(R * 0.7, R * 1.1, 6), hm, 0, R * 0.55, -R * 0.75, -2.0);
      M(g, G.cyl(R * 1.25, R * 1.7, R * 0.6, 8), hm, 0, -R * 1.05, -0.02);
      M(g, G.box(R * 1.3, R * 1.1, 0.05), C.dark(), 0, -R * 0.15, R * 0.98);
      if (tier >= 1) M(g, G.tor(R * 1.2, 0.02, 3, 10, PI), C.gold(), 0, R * 0.1, 0.0, 0, PI / 2, 0);
      if (acc) M(g, G.oct(0.04), acc, 0, -R * 1.0, R * 1.3);
      // glowing eyes in the hood shadow
      M(g, G.box(0.05, 0.025, 0.02), acc || pulsing(0xffc070, 1.2, 1.5, 0.2), R * 0.32, -R * 0.05, R * 1.04);
      M(g, G.box(0.05, 0.025, 0.02), acc || pulsing(0xffc070, 1.2, 1.5, 0.2), -R * 0.32, -R * 0.05, R * 1.04);
      break;
    }
    case 'circlet': {
      if (hairMat) M(g, G.hemi(R * 1.06, 8, 4), hairMat, 0, R * 0.0, -0.02, -0.2);
      M(g, G.tor(R * 1.07, 0.022 + 0.008 * tier, 3, 12), tier ? C.gold() : metal(0xd8dde6, 0.3, 0.5), 0, R * 0.25, 0, PI / 2 - 0.12);
      const gm = acc || pulsing(0xbfe0ff, 1.1, 2, 0.3);
      M(g, G.oct(0.045 + 0.015 * tier), gm, 0, R * 0.42, R * 1.06, 0, 0, 0, 1, 1.4, 0.6);
      if (tier === 2) for (const x of [-1, 1]) M(g, G.tbox(0.0, 0.04, 0.16, 0.0, 0.03), C.gold(), x * R * 0.55, R * 0.6, R * 0.92, 0, 0, x * 0.3);
      break;
    }
    default: break;
  }
  return g;
}

// ------------------------------------------------------------------ chest
export function chestMats(chest, cls) {
  const tier = chest.tier | 0;
  switch (chest.base) {
    case 'robe': return { torso: mat([0x5a4632, 0x34406e, 0x5e2046][tier]), sleeve: mat([0x5a4632, 0x34406e, 0x5e2046][tier]), trim: tier === 2 ? C.gold() : mat([0x3a2c20, 0x222a4a, 0x2e1028][tier]) };
    case 'leather': return { torso: mat([0x7a5232, 0x5e3c26, 0x3e2c24][tier]), sleeve: mat(0x4e3424), trim: [C.leatherD(), C.brass(), C.gold()][tier] };
    case 'mail': return { torso: metal([0x8f96a0, 0x7c8694, 0x5c6370][tier], 0.55, 0.35), sleeve: metal([0x8f96a0, 0x7c8694, 0x5c6370][tier], 0.55, 0.35), trim: [C.leatherD(), C.steelD(), C.gold()][tier] };
    case 'plate': return { torso: [C.steel(), metal(0x9fb0c8, 0.4, 0.4), C.black()][tier], sleeve: C.steelD(), trim: [C.steelD(), C.gold(), C.gold()][tier] };
    default: return null;
  }
}
