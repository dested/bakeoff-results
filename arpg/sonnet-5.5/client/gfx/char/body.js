// Body-part builders (torso+head, upper arms, forearms(+held items), legs, cloth) for the three classes.
// Torso-space: origin = hip centre, +Y up, +Z forward. Legs/arms are built relative to their joint pivots.
import { TIER, RAR, SKIN, SKIN_D, HAIR_COL, CLS } from './pal.js';
import { mixHex, mulHex } from './geo.js';
import { buildWeapon, quiver, WINFO, OINFO } from './weapons.js';

export const DIM = {
  warden:   { sx: 0.37, sy: 0.5, a: 0.29, b: 0.29, hipx: 0.135, tw: 0.29, td: 0.18, top: 1.81 },
  stalker:  { sx: 0.30, sy: 0.5, a: 0.29, b: 0.29, hipx: 0.11, tw: 0.23, td: 0.15, top: 1.81 },
  emberist: { sx: 0.31, sy: 0.5, a: 0.29, b: 0.29, hipx: 0.115, tw: 0.24, td: 0.16, top: 1.81 },
};
export const HEAD_Y = 0.74;
const T_ = (t) => TIER[Math.max(0, Math.min(4, t | 0))];
const EDGE = RAR.edge, CORE = RAR.core;

function gem(b, x, y, z, s, r) { b.ico(s, { p: [x, y, z], c: r >= 3 ? 0xffb050 : EDGE[2], g: 1, k: 1.7 }); }

// ------------------------------------------------------------------------------------------------ hair & head
function hairStyle(b, style, col, hasHat) {
  const c = col, cd = mulHex(col, 0.7);
  const cap = (zs) => b.sph(0.166, 0.118, 0.172, { p: [0, 0.82, -0.035 + zs], c, c2: cd, ao: 0.2 });
  switch (style % 5) {
    case 0: cap(0); b.box(0.04, 0.09, 0.05, { p: [0.15, 0.73, 0.0], c: cd }); b.box(0.04, 0.09, 0.05, { p: [-0.15, 0.73, 0.0], c: cd }); break;
    case 1: cap(0); b.box(0.32, 0.4, 0.08, { p: [0, 0.64, -0.13], c: c, c2: cd, ao: 0.3 }); b.box(0.05, 0.28, 0.12, { p: [0.15, 0.68, -0.04], c: cd }); b.box(0.05, 0.28, 0.12, { p: [-0.15, 0.68, -0.04], c: cd }); break;
    case 2: cap(0); b.cyl(0.05, 0.03, 0.3, 5, { p: [0, 0.7, -0.22], r: [-0.45, 0, 0], c, c2: cd }); b.box(0.06, 0.04, 0.05, { p: [0, 0.82, -0.19], c: 0x8a2f26 }); break;
    case 3: cap(-0.0); b.box(0.04, 0.1, 0.3, { p: [0, 0.92, -0.01], c: 0xc4501f }); b.box(0.24, 0.14, 0.09, { p: [0, 0.62, 0.12], c, ao: 0.3 }); break; // mohawk + beard
    case 4: cap(0); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cone(0.045, 0.14, 4, { p: [Math.cos(a) * 0.09, 0.93, Math.sin(a) * 0.09 - 0.02], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], c }); } break;
  }
}

const HS = 1.14;
export const NECK_Y = 0.6;
// head mesh: origin = neck pivot (torso-space y = NECK_Y)
export function buildHead(b, cls, o, headEq) {
  const meta = { top: 0 };
  b.push([0, -NECK_Y, 0], null, null);
  b.push([0, HEAD_Y * (1 - HS), 0], null, HS);
  buildHead0(b, cls, o, headEq, meta);
  b.pop(); b.pop();
  meta.top = meta.top ? 0.9 + HEAD_Y + (meta.top - 0.9 - HEAD_Y) * HS : 1.84;
  return meta;
}
function buildHead0(b, cls, o, headEq, meta) {
  const sk = SKIN[o.skin & 3], skd = SKIN_D[o.skin & 3];
  const hs = cls === 'warden' ? 1.0 : 0.96;
  if (!o.gearOnly) {
  b.cyl(0.062, 0.075, 0.12, 6, { p: [0, 0.6, 0], c: skd, ao: 0 });
  b.sph(0.15 * hs, 0.165 * hs, 0.16 * hs, { p: [0, HEAD_Y, 0.0], c: sk, c2: skd, ao: 0.2 }, 8, 5);
  b.box(0.04, 0.05, 0.04, { p: [0, HEAD_Y - 0.01, 0.16], c: skd, ao: 0 }); // nose
  b.plane(0.045, 0.034, { p: [0.062, HEAD_Y + 0.025, 0.158], c: 0x1a1210, ao: 0 });
  b.plane(0.045, 0.034, { p: [-0.062, HEAD_Y + 0.025, 0.158], c: 0x1a1210, ao: 0 });
  }
  const hair = HAIR_COL[((o.hair | 0) * 2 + ((o.seed | 0) & 3)) % 6];
  const type = headEq ? headEq.type : null;
  const tier = headEq ? headEq.tier : 0, r = headEq ? headEq.rarity : 0;
  const T = T_(tier);
  if (!type) { if (!o.gearOnly) hairStyle(b, o.hair | 0, hair); return; }
  if (type === 'helm') {
    // keep a bit of hair out the back for non-bald? no: full helm
    const m = T.metal;
    b.sph(0.185, 0.2, 0.19, { p: [0, HEAD_Y + 0.03, -0.005], c: m, c2: T.metalD, ao: 0.2 }, 8, 5);
    b.box(0.3, 0.14, 0.3, { p: [0, HEAD_Y - 0.09, 0.0], c: m, c2: T.metalD, ao: 0.2 });          // jaw guard
    b.box(0.3, 0.05, 0.08, { p: [0, HEAD_Y - 0.17, 0.12], c: T.metalD });
    // visor slit (dark) + eyes glow for relic
    b.box(0.25, 0.04, 0.02, { p: [0, HEAD_Y + 0.0, 0.185], c: 0x0b0a0d, ao: 0 });
    b.box(0.03, 0.14, 0.02, { p: [0, HEAD_Y - 0.06, 0.188], c: T.metalD, ao: 0 });  // nasal bar
    if (tier >= 1) b.box(0.05, 0.06, 0.3, { p: [0, HEAD_Y + 0.2, -0.0], c: T.metalL, ao: 0.1 }); // ridge
    if (tier >= 2) { b.cone(0.06, 0.34, 4, { p: [0, HEAD_Y + 0.3, -0.16], r: [-1.1, 0, 0], c: T.trim }); b.box(0.04, 0.05, 0.3, { p: [0, HEAD_Y + 0.22, -0.02], c: T.trim }); meta.top = 1.96; }
    if (tier >= 3) {
      for (const s of [1, -1]) b.cone(0.045, 0.28, 5, { p: [s * 0.18, HEAD_Y + 0.2, 0.0], r: [0, 0, -s * 0.6], c: T.trim });
      meta.top = 2.02;
    }
    if (tier === 4) { b.cone(0.07, 0.24, 5, { p: [0, HEAD_Y + 0.36, -0.03], c: 0xff7a2a, g: 1, k: 1.5 }); meta.top = 2.08; }
    if (r >= 1) b.box(0.25, 0.012, 0.012, { p: [0, HEAD_Y + 0.025, 0.19], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.5 });
    if (r >= 2) gem(b, 0, HEAD_Y + 0.14, 0.18, 0.03, r);
    if (r >= 3) for (const s of [1, -1]) b.box(0.05, 0.026, 0.02, { p: [s * 0.065, HEAD_Y + 0.0, 0.19], c: 0xfff0c0, g: 1, k: 1.8 });
    return;
  }
  if (type === 'crown') {
    if (!o.gearOnly) hairStyle(b, o.hair | 0, hair);
    const gold = tier === 0 ? T.metal : T.trim;
    b.cyl(0.175, 0.17, 0.08, 8, { p: [0, HEAD_Y + 0.15, 0], c: gold, ao: 0.2 });
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n + 0.3;
      b.cone(0.04, 0.09 + tier * 0.03 + (i % 2) * 0.03, 4, { p: [Math.cos(a) * 0.16, HEAD_Y + 0.23 + tier * 0.012, Math.sin(a) * 0.16], c: gold });
      if (r >= 3) b.cone(0.022, 0.12, 4, { p: [Math.cos(a) * 0.16, HEAD_Y + 0.32 + tier * 0.03, Math.sin(a) * 0.16], c: 0xff8a2c, g: 1, k: 1.6 });
      if (r >= 2) b.ico(0.02, { p: [Math.cos(a) * 0.175, HEAD_Y + 0.16, Math.sin(a) * 0.175], c: i % 2 ? 0xff5a3a : EDGE[2], g: 1, k: 1.7 });
    }
    if (r >= 1) b.ring(0.18, 0.01, { p: [0, HEAD_Y + 0.12, 0], r: [Math.PI / 2, 0, 0], c: EDGE[1], g: 1, k: 1.4 }, 4, 12);
    meta.top = 1.98 + tier * 0.02;
    return;
  }
  if (type === 'hood') {
    const hc = cls === 'stalker' ? T.leather : T.cloth;
    const hcd = cls === 'stalker' ? T.leatherD : T.clothD;
    // faint hair tuft in front
    b.sph(0.215, 0.225, 0.21, { p: [0, HEAD_Y + 0.02, -0.07], c: hc, c2: hcd, ao: 0.25 }, 8, 5);
    b.box(0.38, 0.05, 0.1, { p: [0, HEAD_Y - 0.13, 0.12], c: hcd });                   // chin drape (collar)
    b.cyl(0.18, 0.24, 0.12, 8, { p: [0, 0.54, -0.01], c: hc, c2: hcd });              // cowl collar
    b.box(0.3, 0.04, 0.03, { p: [0, HEAD_Y + 0.17, 0.12], r: [0.25, 0, 0], c: hcd, ao: 0 }); // brow shadow
    if (cls === 'emberist') { b.cone(0.17, 0.5, 7, { p: [0, HEAD_Y + 0.38, -0.16], r: [-0.62, 0, 0], c: hc, c2: hcd }); meta.top = 2.1; }
    else if (cls === 'stalker') { b.cone(0.13, 0.36, 6, { p: [0, HEAD_Y + 0.0, -0.3], r: [-2.05, 0, 0], c: hc, c2: hcd }); meta.top = 1.9; }
    else { meta.top = 1.9; }
    if (tier >= 2) { b.box(0.34, 0.025, 0.02, { p: [0, HEAD_Y + 0.16, 0.115], r: [0.3, 0, 0], c: T.trim, ao: 0 }); }
    if (r >= 1) b.box(0.3, 0.012, 0.012, { p: [0, HEAD_Y + 0.15, 0.135], r: [0.3, 0, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.5 });
    if (r >= 2) gem(b, 0, HEAD_Y + 0.2, 0.14, 0.028, r);
    if (r >= 3) for (const s of [1, -1]) b.box(0.04, 0.022, 0.02, { p: [s * 0.062, HEAD_Y + 0.025, 0.162], c: 0xffd890, g: 1, k: 1.8 });
    return;
  }
  if (type === 'cap') {
    if (cls === 'emberist') {   // pointed hat with brim
      if (!o.gearOnly) hairStyle(b, o.hair | 0, hair);
      const hc = T.cloth, hcd = T.clothD;
      b.cyl(0.3, 0.3, 0.025, 10, { p: [0, HEAD_Y + 0.11, 0], c: hcd, ao: 0.1 });
      b.cyl(0.17, 0.2, 0.14, 8, { p: [0, HEAD_Y + 0.19, 0], c: hc, c2: hcd });
      b.cone(0.17, 0.36, 8, { p: [0, HEAD_Y + 0.44, -0.03], r: [-0.18, 0, 0], c: hc, c2: hcd });
      b.cone(0.07, 0.2, 6, { p: [0, HEAD_Y + 0.69, -0.12], r: [-0.8, 0, 0], c: hc });
      b.cyl(0.205, 0.2, 0.04, 8, { p: [0, HEAD_Y + 0.14, 0], c: tier >= 2 ? T.trim : T.leather, ao: 0 });
      if (r >= 1) b.ring(0.29, 0.008, { p: [0, HEAD_Y + 0.125, 0], r: [Math.PI / 2, 0, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 }, 4, 16);
      if (r >= 2) gem(b, 0, HEAD_Y + 0.15, 0.2, 0.03, r);
      if (r >= 3) b.cone(0.04, 0.12, 4, { p: [0, HEAD_Y + 0.9, -0.2], r: [-0.8, 0, 0], c: 0xff8a2c, g: 1, k: 1.6 });
      meta.top = 2.14;
    } else {
      if (!o.gearOnly) hairStyle(b, o.hair | 0, hair);
      const hc = cls === 'stalker' ? T.leather : T.metalD, hcd = cls === 'stalker' ? T.leatherD : T.metalD;
      b.sph(0.18, 0.12, 0.185, { p: [0, HEAD_Y + 0.1, -0.01], c: cls === 'stalker' ? hc : T.metal, c2: hcd, ao: 0.2 }, 8, 5);
      b.cyl(0.19, 0.19, 0.04, 8, { p: [0, HEAD_Y + 0.07, 0], c: tier >= 2 ? T.trim : hcd, ao: 0.1 });
      if (cls === 'stalker') b.box(0.2, 0.025, 0.1, { p: [0, HEAD_Y + 0.07, 0.15], r: [-0.2, 0, 0], c: hcd }); // short peak
      if (cls === 'stalker' && tier >= 1) b.box(0.02, 0.22, 0.05, { p: [0.12, HEAD_Y + 0.2, -0.08], r: [0, 0, -0.5], c: tier === 3 ? 0xe3b32e : 0xc8402a }); // feather
      if (r >= 1) b.ring(0.19, 0.008, { p: [0, HEAD_Y + 0.07, 0], r: [Math.PI / 2, 0, 0], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 }, 4, 16);
      if (r >= 2) gem(b, 0, HEAD_Y + 0.1, 0.19, 0.028, r);
      if (r >= 3) b.cone(0.035, 0.12, 4, { p: [0, HEAD_Y + 0.28, -0.0], c: 0xff8a2c, g: 1, k: 1.6 });
      meta.top = 1.9;
    }
  }
}

// ------------------------------------------------------------------------------------------------ torso
function chestColors(cls, chest) {
  // returns main & dark colours for the torso according to chest type/tier or class base
  const C = CLS[cls];
  if (!chest) {
    if (cls === 'warden') return { m: C.mail, d: C.mailD };
    if (cls === 'stalker') return { m: C.moss, d: C.mossD };
    return { m: C.robe, d: C.robeD };
  }
  const T = T_(chest.tier);
  if (chest.type === 'plate') return { m: T.metal, d: T.metalD };
  if (chest.type === 'leather') return { m: T.leather, d: T.leatherD };
  return { m: T.cloth, d: T.clothD };
}

export function buildBody(b, cls, o) {
  const D = DIM[cls], C = CLS[cls];
  const chest = o.chest, meta = { top: D.top };
  const { m: tm, d: td_ } = chestColors(cls, chest);
  const tw = D.tw, td = D.td;
  const ctype = chest ? chest.type : null;
  const T = chest ? T_(chest.tier) : null;
  const r = chest ? chest.rarity : 0;
  const pantsC = cls === 'warden' ? C.pants : cls === 'stalker' ? C.pants : C.pants;
  // pelvis & belt
  b.box(tw * 1.84, 0.2, td * 1.9, { p: [0, 0.0, 0], c: pantsC, ao: 0.3 });
  const beltC = cls === 'warden' ? C.leather : cls === 'stalker' ? C.brownD : C.sash;
  b.box(tw * 2.0, 0.075, td * 2.1, { p: [0, 0.125, 0], c: ctype === 'plate' ? T.metalD : beltC, ao: 0.1 });
  const buckleC = cls === 'warden' ? C.brass : cls === 'stalker' ? 0xb9a56a : CLS.emberist.trimC;
  b.box(0.075, 0.06, 0.03, { p: [0, 0.125, td * 1.05 + 0.01], c: ctype === 'plate' || ctype === 'leather' ? T.trim : buckleC, ao: 0 });
  // torso
  b.tbox(tw * 1.72, td * 1.8, tw * 2.0, td * 2.0, 0.44, { p: [0, 0.33, 0], c: tm, c2: td_, ao: 0.28 });
  // class base details
  if (cls === 'warden') {
    b.cyl(0.115, 0.14, 0.07, 8, { p: [0, 0.565, 0], c: C.mail, c2: C.mailD, oe: 1 });               // mail collar
    if (ctype !== 'plate') {
      for (const s of [1, -1]) b.sph(0.15, 0.085, 0.15, { p: [s * D.sx, 0.55, 0], c: C.mail, c2: C.mailD });   // shoulder caps
      for (const s of [1, -1]) b.ring(0.125, 0.014, { p: [s * D.sx, 0.5, 0], r: [Math.PI / 2, 0, 0], c: C.brass, ao: 0 }, 4, 8);
    }
    // lantern at left hip
    b.push([tw + 0.1, 0.0, -0.04], [0, 0, 0]);
    b.box(0.012, 0.1, 0.012, { p: [0, 0.12, 0], c: 0x8a7a4a, ao: 0 });
    b.cone(0.075, 0.06, 6, { p: [0, 0.03, 0], c: C.brass });
    b.cyl(0.07, 0.07, 0.035, 6, { p: [0, -0.2, 0], c: C.brass });
    b.box(0.014, 0.2, 0.014, { p: [0.05, -0.085, 0.05], c: 0x6e5a2c, ao: 0 });
    b.box(0.014, 0.2, 0.014, { p: [-0.05, -0.085, -0.05], c: 0x6e5a2c, ao: 0 });
    b.sph(0.05, 0.065, 0.05, { p: [0, -0.085, 0], c: C.lantern, g: 1, k: 1.6 }, 6, 4);
    b.sph(0.024, 0.034, 0.024, { p: [0, -0.085, 0], c: 0xfff0c0, g: 1, k: 1.9 });
    b.pop();
  } else if (cls === 'stalker') {
    // diagonal strap, mantle, pouch / quiver
    b.box(0.07, 0.62, 0.02, { p: [0.0, 0.34, td * 1.02], r: [0, 0, 0.62], c: C.strap, ao: 0 });
    b.box(0.07, 0.62, 0.02, { p: [0.0, 0.34, -td * 1.02], r: [0, 0, -0.62], c: C.strap, ao: 0 });
    b.cyl(0.13, 0.19, 0.12, 8, { p: [0, 0.54, 0], c: C.brownD, c2: C.brown });                // cowl/scarf collar
    if (ctype !== 'plate' && ctype !== 'leather') {
      b.tbox(tw * 2.5, td * 2.6, tw * 1.9, td * 2.2, 0.16, { p: [0, 0.47, -0.01], c: C.mossD, c2: C.moss });       // mantle over shoulders
    }
    if (!o.quiver) { b.box(0.11, 0.13, 0.08, { p: [-tw - 0.02, 0.02, -0.06], c: C.brown }); b.box(0.12, 0.04, 0.09, { p: [-tw - 0.02, 0.09, -0.06], c: C.brownD }); }
    b.box(0.09, 0.14, 0.07, { p: [tw + 0.02, 0.02, 0.06], c: C.brown });
    b.box(0.03, 0.2, 0.03, { p: [tw + 0.02, -0.1, 0.06], r: [0, 0, 0.2], c: 0x7a6a4a });  // dagger/tool at belt
  } else {
    // emberist: V trim, collar, ember charm
    b.cyl(0.12, 0.18, 0.12, 6, { p: [0, 0.58, -0.02], c: C.robeD, c2: C.robe });
    b.box(0.045, 0.34, 0.015, { p: [0.09, 0.36, td * 1.0 + 0.0], r: [0, 0, -0.45], c: C.hem, ao: 0 });
    b.box(0.045, 0.34, 0.015, { p: [-0.09, 0.36, td * 1.0 + 0.0], r: [0, 0, 0.45], c: C.hem, ao: 0 });
    b.box(tw * 2.05, 0.09, td * 2.12, { p: [0, 0.13, 0], c: C.sash, ao: 0.1 });
    // charm
    b.box(0.014, 0.12, 0.014, { p: [0.13, 0.04, td * 1.06], c: C.trimC, ao: 0 });
    b.ring(0.04, 0.01, { p: [0.13, -0.04, td * 1.1], c: C.trimC, ao: 0 }, 4, 8);
    b.ico(0.032, { p: [0.13, -0.04, td * 1.1], c: C.ember, g: 1, k: 1.8 });
    b.ico(0.016, { p: [0.13, -0.04, td * 1.1], c: 0xfff0c0, g: 1, k: 2 });
    for (const s of [1, -1]) b.sph(0.12, 0.07, 0.12, { p: [s * D.sx, 0.53, 0], c: C.robe, c2: C.robeD });
  }
  // ---- chest equipment
  if (ctype === 'plate') {
    b.tbox(tw * 1.85, td * 1.95, tw * 2.2, td * 2.2, 0.4, { p: [0, 0.34, 0.0], c: T.metal, c2: T.metalD, ao: 0.25 });
    b.box(0.045, 0.34, 0.05, { p: [0, 0.35, td * 1.1], c: T.metalL, ao: 0 });                        // ridge
    b.box(tw * 2.0, 0.045, td * 2.2, { p: [0, 0.145, 0], c: T.metalD });                              // plates around waist
    b.box(tw * 1.85, 0.07, td * 2.3, { p: [0, 0.06, 0], c: T.metal, c2: T.metalD });
    b.cyl(0.11, 0.15, 0.08, 8, { p: [0, 0.565, 0], c: T.metalL, c2: T.metal, oe: 1 });                       // gorget
    // faulds (hip skirts)
    for (const s of [1, -1]) b.tbox(0.18, 0.2, 0.22, 0.26, 0.16, { p: [s * (tw * 0.95), 0.0, 0.0], c: T.metal, c2: T.metalD });
    // pauldrons
    for (const s of [1, -1]) {
      b.sph(0.185, 0.115, 0.185, { p: [s * (D.sx + 0.02), 0.55, 0], c: T.metal, c2: T.metalD, ao: 0.25 }, 7, 3);
      b.ring(0.17, 0.016, { p: [s * (D.sx + 0.02), 0.51, 0], r: [Math.PI / 2, 0, 0], c: T.trim, ao: 0 }, 4, 8);
      if (chest.tier >= 2) b.sph(0.14, 0.09, 0.14, { p: [s * (D.sx + 0.03), 0.62, 0], c: T.metalL, c2: T.metal, ao: 0.15 });
      if (chest.tier >= 3) b.cone(0.05, 0.2, 5, { p: [s * (D.sx + 0.1), 0.68, 0], r: [0, 0, -s * 0.5], c: T.trim });
    }
    if (chest.tier >= 1) { b.box(tw * 1.5, 0.03, 0.02, { p: [0, 0.5, td * 1.08], c: T.trim, ao: 0 }); }
    if (r >= 1) { for (const s of [1, -1]) b.box(0.014, 0.34, 0.012, { p: [s * 0.14, 0.34, td * 1.11], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: r === 3 ? 1.7 : 1.2 }); }
    if (r >= 2) gem(b, 0, 0.42, td * 1.14, 0.045, r);
    if (r >= 3) { for (let i = 0; i < 3; i++) b.box(0.05, 0.02, 0.016, { p: [0, 0.2 + i * 0.07, td * 1.14], c: 0xfff0c0, g: 1, k: 1.8 }); for (const s of [1, -1]) b.cone(0.04, 0.16, 5, { p: [s * (D.sx + 0.02), 0.74, 0], c: 0xff7a2a, g: 1, k: 1.5 }); }
  } else if (ctype === 'leather') {
    b.tbox(tw * 1.78, td * 1.88, tw * 2.08, td * 2.1, 0.4, { p: [0, 0.33, 0.0], c: T.leather, c2: T.leatherD, ao: 0.25 });
    b.box(0.09, 0.6, 0.02, { p: [0.02, 0.35, td * 1.08], r: [0, 0, 0.6], c: T.leatherD, ao: 0 });
    b.box(0.09, 0.6, 0.02, { p: [-0.02, 0.35, td * 1.08], r: [0, 0, -0.6], c: T.leatherD, ao: 0 });
    for (const s of [1, -1]) b.sph(0.14, 0.07, 0.14, { p: [s * (D.sx + 0.0), 0.55, 0], c: T.leather, c2: T.leatherD });
    b.cyl(0.115, 0.15, 0.08, 7, { p: [0, 0.57, 0], c: T.leatherD, c2: T.leather });
    if (chest.tier >= 1) for (let i = 0; i < 4; i++) b.sph(0.016, 0.016, 0.016, { p: [-0.12 + i * 0.08, 0.2 + 0.03 * (i % 2), td * 1.12], c: T.trim, ao: 0 }, 4, 3);
    if (chest.tier >= 2) { b.box(tw * 2.1, 0.03, td * 2.15, { p: [0, 0.54, 0], c: T.trim, ao: 0 }); }
    if (chest.tier >= 3) for (const s of [1, -1]) b.cone(0.03, 0.12, 4, { p: [s * (D.sx + 0.04), 0.62, 0], r: [0, 0, -s * 0.5], c: T.trim });
    if (r >= 1) b.box(0.012, 0.34, 0.012, { p: [0, 0.3, td * 1.1], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3 });
    if (r >= 2) gem(b, 0, 0.45, td * 1.1, 0.04, r);
    if (r >= 3) for (const s of [1, -1]) b.cone(0.03, 0.12, 4, { p: [s * (D.sx + 0.0), 0.68, 0], c: 0xff7a2a, g: 1, k: 1.5 });
  } else if (ctype === 'robe') {
    b.tbox(tw * 1.78, td * 1.88, tw * 2.06, td * 2.06, 0.44, { p: [0, 0.33, 0.0], c: T.cloth, c2: T.clothD, ao: 0.25 });
    b.cyl(0.12, 0.18, 0.12, 6, { p: [0, 0.58, -0.02], c: T.clothD, c2: T.cloth });
    b.box(0.05, 0.4, 0.015, { p: [0, 0.3, td * 1.03 + 0.003], c: chest.tier >= 2 ? T.trim : T.clothD, ao: 0 });
    for (const s of [1, -1]) b.sph(0.13, 0.08, 0.13, { p: [s * D.sx, 0.53, 0], c: T.cloth, c2: T.clothD });
    b.box(tw * 2.1, 0.08, td * 2.14, { p: [0, 0.13, 0], c: chest.tier >= 2 ? T.trim : T.leatherD, ao: 0.1 });
    if (r >= 1) b.box(0.014, 0.4, 0.012, { p: [0.07, 0.34, td * 1.04 + 0.01], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3 });
    if (r >= 1) b.box(0.014, 0.4, 0.012, { p: [-0.07, 0.34, td * 1.04 + 0.01], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3 });
    if (r >= 2) gem(b, 0, 0.47, td * 1.06, 0.04, r);
    if (r >= 3) for (let i = 0; i < 3; i++) b.box(0.05, 0.018, 0.014, { p: [0, 0.2 + i * 0.07, td * 1.06], c: 0xfff0c0, g: 1, k: 1.8 });
  }
  // quiver
  if (o.quiver) {
    b.push([-0.1, 0.3, -td * 1.0 - 0.1], [0.12, 0, 0.42]);
    quiver(b, o.quiver.tier, o.quiver.rarity, cls);
    b.pop();
    // strap
  }
  return meta;
}

// ------------------------------------------------------------------------------------------------ arms
function sleeve(cls, chest) {
  const C = CLS[cls];
  if (chest) {
    const T = T_(chest.tier);
    if (chest.type === 'plate') return { m: T.metal, d: T.metalD, k: 'plate', T };
    if (chest.type === 'leather') return { m: T.leather, d: T.leatherD, k: 'leather', T };
    return { m: T.cloth, d: T.clothD, k: 'robe', T };
  }
  if (cls === 'warden') return { m: C.mail, d: C.mailD, k: 'mail' };
  if (cls === 'stalker') return { m: C.moss, d: C.mossD, k: 'cloth' };
  return { m: C.robe, d: C.robeD, k: 'robe0' };
}

// upper arm: pivot at shoulder, hangs down -Y
export function buildUpperArm(b, cls, chest) {
  const D = DIM[cls], a = D.a;
  const S = sleeve(cls, chest);
  const rr = cls === 'warden' ? 0.098 : 0.084;
  if (S.k === 'robe' || S.k === 'robe0') {
    b.cyl(0.08, 0.11, a, 6, { p: [0, -a / 2, 0], c: S.m, c2: S.d, oe: 1 });
    b.sph(0.09, 0.09, 0.09, { p: [0, 0.0, 0], c: S.m });
    if (S.k === 'robe0') b.ring(0.105, 0.012, { p: [0, -a + 0.02, 0], r: [Math.PI / 2, 0, 0], c: CLS.emberist.hem, ao: 0 }, 4, 8);
  } else {
    b.cyl(rr, rr * 0.9, a, 6, { p: [0, -a / 2, 0], c: S.m, c2: S.d, oe: 1 });
    b.sph(rr * 1.12, rr * 1.12, rr * 1.12, { p: [0, 0, 0], c: S.m });
    b.sph(rr * 1.0, rr * 1.0, rr * 1.0, { p: [0, -a, 0], c: S.d });
    if (S.k === 'plate') {
      b.cyl(rr * 1.18, rr * 1.08, a * 0.55, 6, { p: [0, -a * 0.55, 0], c: S.m, c2: S.d, oe: 1 });
      b.sph(rr * 1.2, rr * 1.2, rr * 1.2, { p: [0, -a, 0], c: S.T.metalL, c2: S.m });   // elbow cop
      if (S.T && chest.tier >= 3) b.cone(0.03, 0.1, 4, { p: [0, -a - 0.05, -0.07], r: [-Math.PI / 2 - 0.4, 0, 0], c: S.T.trim });
    }
    if (S.k === 'leather' && chest.tier >= 1) b.ring(rr * 1.1, 0.012, { p: [0, -a * 0.5, 0], r: [Math.PI / 2, 0, 0], c: S.T.trim, ao: 0 }, 4, 8);
    if (S.k === 'mail') b.ring(rr * 1.0, 0.014, { p: [0, -a * 0.35, 0], r: [Math.PI / 2, 0, 0], c: CLS.warden.brass, ao: 0 }, 4, 8);
  }
}

// forearm: pivot at elbow; hand centre at (0,-b,0); optionally holds an item (weapon/offhand)
//   held = { type, tier, rarity, off:boolean }
export function buildForearm(b, cls, chest, hands, held, side) {
  const D = DIM[cls], bl = D.b;
  const S = sleeve(cls, chest);
  const htype = hands ? hands.type : null;
  const ht = hands ? T_(hands.tier) : null;
  const hr = hands ? hands.rarity : 0;
  const sk = SKIN[(b.skin | 0) & 3];
  const rr = cls === 'warden' ? 0.082 : 0.07;
  // sleeve part
  if (S.k === 'robe' || S.k === 'robe0') {
    b.cyl(0.11, 0.095, bl * 0.8, 6, { p: [0, -bl * 0.4, 0], c: S.m, c2: S.d, oe: 1 });
    b.cyl(0.105, 0.11, 0.045, 6, { p: [0, -bl * 0.78, 0], c: S.k === 'robe0' ? CLS.emberist.hem : (S.T.trim), ao: 0, oe: 1 });
  } else {
    b.cyl(rr, rr * 0.85, bl * 0.9, 6, { p: [0, -bl * 0.45, 0], c: S.m, c2: S.d, oe: 1 });
    if (S.k === 'plate') b.cyl(rr * 1.18, rr * 1.0, bl * 0.8, 6, { p: [0, -bl * 0.42, 0], c: S.T.metal, c2: S.T.metalD, oe: 1 });
  }
  // hand
  if (htype === 'gauntlets') {
    b.cyl(0.095, 0.075, 0.16, 6, { p: [0, -bl + 0.06, 0], c: ht.metal, c2: ht.metalD, oe: 1 });
    b.box(0.12, 0.11, 0.13, { p: [0, -bl - 0.02, 0.0], c: ht.metal, c2: ht.metalD, ao: 0.2 });
    b.box(0.13, 0.03, 0.12, { p: [0, -bl + 0.01, 0.0], c: ht.trim, ao: 0 });
    b.box(0.05, 0.045, 0.06, { p: [0, -bl - 0.08, 0.03], c: ht.metalL });          // knuckles
    if (hands.tier >= 3) for (const x of [-0.04, 0.04]) b.cone(0.016, 0.06, 4, { p: [x, -bl - 0.09, 0.06], r: [1.2, 0, 0], c: ht.trim });
    if (hr >= 1) b.box(0.13, 0.012, 0.13, { p: [0, -bl + 0.04, 0], c: hr === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
    if (hr >= 2) b.ico(0.028, { p: [0, -bl + 0.065, 0.0], c: EDGE[2], g: 1, k: 1.7 });
  } else if (htype === 'gloves') {
    const gc = ht.leather;
    b.cyl(0.075, 0.062, 0.16, 6, { p: [0, -bl + 0.07, 0], c: gc, c2: ht.leatherD, oe: 1 });
    b.sph(0.062, 0.06, 0.066, { p: [0, -bl - 0.01, 0], c: gc, c2: ht.leatherD });
    b.cyl(0.082, 0.082, 0.03, 6, { p: [0, -bl + 0.13, 0], c: hands.tier >= 2 ? ht.trim : ht.leatherD, ao: 0, oe: 1 });
    if (hr >= 1) b.box(0.1, 0.01, 0.1, { p: [0, -bl + 0.145, 0], c: hr === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
    if (hr >= 2) b.ico(0.022, { p: [0, -bl + 0.02, 0.06], c: EDGE[2], g: 1, k: 1.7 });
  } else {
    b.sph(0.056, 0.056, 0.06, { p: [0, -bl - 0.005, 0], c: sk, ao: 0.15 });
    b.cyl(rr * 0.8, rr * 0.8, bl * 0.2, 6, { p: [0, -bl + 0.04, 0], c: sk, ao: 0.1, oe: 1 });
  }
  // held item
  if (held) {
    const info = held.off ? OINFO[held.type] : WINFO[held.type];
    b.push([0, -bl, 0], [info.gp, 0, 0]);
    if (info.gy) b.push(null, [0, info.gy, 0]);
    if (info.off) b.push(info.off, null);
    buildWeapon(b, held.type, held.tier, held.rarity);
    if (info.off) b.pop();
    if (info.gy) b.pop();
    b.pop();
  }
}

// ------------------------------------------------------------------------------------------------ legs
export function buildLeg(b, cls, feet, chest) {
  const C = CLS[cls];
  const pantsC = C.pants;
  const ftype = feet ? feet.type : null;
  const T = feet ? T_(feet.tier) : null;
  const r = feet ? feet.rarity : 0;
  const thigh = cls === 'warden' ? 0.104 : 0.092;
  // thigh + shin
  b.cyl(thigh, thigh * 0.85, 0.46, 6, { p: [0, -0.23, 0], c: pantsC, c2: mulHex(pantsC, 0.7), oe: 1 });
  b.cyl(thigh * 0.82, thigh * 0.7, 0.42, 6, { p: [0, -0.64, 0], c: pantsC, c2: mulHex(pantsC, 0.7), oe: 1 });
  if (ftype === 'greaves') {
    b.cyl(0.095, 0.075, 0.4, 6, { p: [0, -0.64, 0.0], c: T.metal, c2: T.metalD, oe: 1 });
    b.sph(0.1, 0.095, 0.105, { p: [0, -0.45, 0.02], c: T.metalL, c2: T.metal });              // knee cop
    b.tbox(0.15, 0.13, 0.15, 0.27, 0.11, { p: [0, -0.855, 0.065], c: T.metal, c2: T.metalD, ao: 0.25 });   // sabaton
    b.cone(0.055, 0.12, 4, { p: [0, -0.875, 0.2], r: [Math.PI / 2, 0, 0], c: T.metalL });
    b.box(0.2, 0.025, 0.2, { p: [0, -0.83, 0.0], c: T.trim, ao: 0 });
    if (feet.tier >= 3) b.cone(0.03, 0.12, 4, { p: [0, -0.45, 0.12], r: [Math.PI / 2, 0, 0], c: T.trim });
    if (feet.tier >= 1) b.box(0.03, 0.3, 0.02, { p: [0, -0.64, 0.085], c: T.metalL, ao: 0 });
    if (r >= 1) b.box(0.01, 0.3, 0.01, { p: [0.06, -0.64, 0.09], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
    if (r >= 1) b.box(0.01, 0.3, 0.01, { p: [-0.06, -0.64, 0.09], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
    if (r >= 2) b.ico(0.03, { p: [0, -0.45, 0.115], c: EDGE[2], g: 1, k: 1.7 });
    if (r >= 3) b.cone(0.03, 0.1, 4, { p: [0, -0.87, 0.28], r: [Math.PI / 2, 0, 0], c: 0xff8a2c, g: 1, k: 1.6 });
  } else {
    const bc = ftype === 'boots' ? T.leather : C.boots;
    const bcd = ftype === 'boots' ? T.leatherD : mulHex(C.boots, 0.6);
    const hi = ftype === 'boots' ? 0.34 : 0.22;
    b.cyl(0.088, 0.078, hi, 6, { p: [0, -0.9 + hi / 2 + 0.05, 0], c: bc, c2: bcd, oe: 1 });
    b.tbox(0.15, 0.13, 0.14, 0.25, 0.1, { p: [0, -0.855, 0.06], c: bc, c2: bcd, ao: 0.3 });
    if (ftype === 'boots') {
      b.cyl(0.098, 0.098, 0.05, 6, { p: [0, -0.9 + hi + 0.04, 0], c: T.leatherD, ao: 0, oe: 1 });
      if (feet.tier >= 2) b.cyl(0.1, 0.1, 0.03, 6, { p: [0, -0.9 + hi + 0.0, 0], c: T.trim, ao: 0, oe: 1 });
      if (feet.tier >= 1) b.box(0.18, 0.025, 0.14, { p: [0, -0.9 + hi * 0.35, 0.0], c: T.trim, ao: 0 });
      if (r >= 1) b.box(0.2, 0.01, 0.01, { p: [0, -0.9 + hi * 0.35, 0.075], c: r === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.4 });
      if (r >= 2) b.ico(0.024, { p: [0, -0.9 + hi * 0.7, 0.1], c: EDGE[2], g: 1, k: 1.7 });
      if (r >= 3) b.cone(0.025, 0.1, 4, { p: [0, -0.9 + hi + 0.1, -0.02], c: 0xff8a2c, g: 1, k: 1.6 });
    }
  }
}

// ------------------------------------------------------------------------------------------------ cloth (tabard / cloak / robe skirt)
// returns { pivot:[x,y,z], parent:'hips'|'torso' }
export function buildCloth(b, cls, chest) {
  const D = DIM[cls], C = CLS[cls];
  const ctype = chest ? chest.type : null;
  const T = chest ? T_(chest.tier) : null;
  const r = chest ? chest.rarity : 0;
  const skirtLong = (cls === 'emberist' && (!chest || ctype === 'robe')) || ctype === 'robe';
  const td = D.td, tw = D.tw;
  let out = { pivot: [0, 0.12, 0], parent: 'hips' };
  if (skirtLong) {
    const col = ctype === 'robe' ? T.cloth : C.robe, cd = ctype === 'robe' ? T.clothD : C.robeD;
    const hem = ctype === 'robe' ? (chest.tier >= 2 ? T.trim : T.clothD) : (cls === 'emberist' ? C.hem : T.trim);
    const H = 0.9;
    b.cyl(0.25, 0.43, H, 8, { p: [0, -H / 2, 0], c: col, c2: cd, ao: 0.3, oe: 1 });
    b.cyl(0.436, 0.44, 0.07, 8, { p: [0, -H + 0.04, 0], c: hem, ao: 0, oe: 1 });
    b.box(0.07, H * 0.9, 0.03, { p: [0, -H * 0.5, 0.36], r: [0.19, 0, 0], c: hem, ao: 0 });       // front stripe
    if (cls === 'emberist' || chest.tier >= 2) { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; b.box(0.04, 0.05, 0.03, { p: [Math.sin(a) * 0.42, -H + 0.12, Math.cos(a) * 0.42], r: [0, a, 0], c: hem, ao: 0 }); } }
    const rr = ctype === 'robe' ? r : 0;
    if (rr >= 1) b.cyl(0.442, 0.442, 0.014, 8, { p: [0, -H + 0.01, 0], c: rr === 3 ? CORE[3] : EDGE[1], g: 1, k: 1.3, oe: 1 });
    if (rr >= 2) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; b.ico(0.02, { p: [Math.sin(a) * 0.435, -H + 0.12, Math.cos(a) * 0.435], c: EDGE[2], g: 1, k: 1.7 }); }
    if (rr >= 3) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; b.box(0.03, 0.12, 0.012, { p: [Math.sin(a) * 0.4 , -H + 0.3, Math.cos(a) * 0.4], r: [0, a, 0], c: 0xfff0c0, g: 1, k: 1.8 }); }
    if (cls === 'emberist' && !chest) b.cyl(0.442, 0.443, 0.012, 8, { p: [0, -H + 0.075, 0], c: 0xffa040, ao: 0, oe: 1 });   // embroidered ember hem line
    if (cls === 'stalker') {  // robe under a cloak for stalkers: cloak added by caller? keep simple
    }
    out.long = true;
    if (cls !== 'stalker' && cls !== 'emberist' || true) { /* nothing */ }
  } else if (cls === 'emberist') {   // knee-length robe skirt under leather/plate
    const H = 0.55;
    b.cyl(0.24, 0.36, H, 8, { p: [0, -H / 2, 0], c: C.robe, c2: C.robeD, ao: 0.3, oe: 1 });
    b.cyl(0.364, 0.368, 0.06, 8, { p: [0, -H + 0.03, 0], c: C.hem, ao: 0, oe: 1 });
    b.cyl(0.366, 0.37, 0.012, 8, { p: [0, -H + 0.07, 0], c: 0xffa040, ao: 0, oe: 1 });
  } else if (cls === 'warden') {
    const C = CLS.warden;
    // tabard: front & back panels
    const H = 0.64;
    b.tbox(0.3, 0.04, 0.38, 0.05, H, { p: [0, -H / 2 - 0.02, td * 1.08], c: C.tabard, c2: C.tabardD, ao: 0.25 });
    b.tbox(0.3, 0.04, 0.4, 0.05, H, { p: [0, -H / 2 - 0.02, -td * 1.08], c: C.tabard, c2: C.tabardD, ao: 0.25 });
    b.box(0.4, 0.05, 0.06, { p: [0, -H - 0.01, td * 1.08], c: C.brass, ao: 0 });
    b.box(0.4, 0.05, 0.06, { p: [0, -H - 0.01, -td * 1.08], c: C.brass, ao: 0 });
    for (const s of [1, -1]) b.box(0.025, H, 0.055, { p: [s * 0.19, -H / 2 - 0.02, td * 1.08 + 0.002], c: C.brass, ao: 0 });
    // emblem: little lamp flame on the front
    b.cone(0.06, 0.16, 4, { p: [0, -0.22, td * 1.08 + 0.035], c: C.brass, ao: 0 });
    b.box(0.2, 0.02, 0.012, { p: [0, -0.32, td * 1.08 + 0.033], c: C.brass, ao: 0 });
    b.ico(0.028, { p: [0, -0.22, td * 1.08 + 0.05], c: 0xffa23a, g: 1, k: 1.6 });
  } else {
    // stalker cloak: hangs from the shoulders behind
    out.pivot = [0, 0.52, -D.td * 1.1];
    out.parent = 'torso';
    const col = C.moss, cd = C.cloakIn;
    const H = 1.22;
    b.tbox(0.46, 0.04, 0.62, 0.06, H, { p: [0, -H / 2, -0.01], c: C.mossD, c2: cd, ao: 0.35 });
    for (const s of [1, -1]) b.tbox(0.14, 0.04, 0.2, 0.06, H * 0.8, { p: [s * 0.3, -H * 0.4 - 0.04, 0.01], r: [0, -s * 0.28, s * 0.0], c: col, c2: cd, ao: 0.35 });
    // ragged hem
    for (let i = 0; i < 5; i++) b.cone(0.07, 0.14, 3, { p: [-0.24 + i * 0.12, -H - 0.04, -0.01 + (i % 2) * 0.02], r: [Math.PI, 0, 0], c: cd });
    b.box(0.5, 0.1, 0.07, { p: [0, 0.0, 0.0], c: C.brown, ao: 0.1 });                   // shoulder yoke
    b.box(0.09, 0.09, 0.03, { p: [0, 0.0, 0.07], c: 0xb9a56a, ao: 0 });                // clasp
    if (chest && chest.type === 'robe') { /* skirt handled by body */ }
  }
  return out;
}
