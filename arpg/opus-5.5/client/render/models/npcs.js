// Town NPCs and the Lampwright's floating Lantern Sentinel.
import * as THREE from 'three';
import { Rig, grp, M, G, mat, pulsing, addMat, haloSprite, blobShadow, groundGlow, bake, strut, PI, TAU, clamp01, lerp, smooth, seg, sseg, easeOut, easeOut3, easeIn, bump } from './core.js';
import { Humanoid, fleshOut, BY, SRX, NRX, LSX, LSZ, LEX, RSX, RSZ, REX, RWX } from './humanoid.js';
import { C } from './gear.js';

const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min;

function hangLantern(parent, y, scale = 1, color = 0xffb347) {
  const L = grp(parent, 0, y, 0);
  L.userData.anim = true;
  const g = grp(L, 0, 0, 0);
  g.scale.setScalar(scale);
  M(g, G.box(0.015, 0.1, 0.015), C.brass(), 0, -0.05, 0);
  M(g, G.cone(0.09, 0.08, 6), C.brass(), 0, -0.13, 0);
  M(g, G.cyl(0.075, 0.075, 0.03, 6), C.brass(), 0, -0.33, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; M(g, G.box(0.014, 0.18, 0.014), C.brass(), cos(a) * 0.065, -0.24, sin(a) * 0.065); }
  const core = M(g, G.cyl(0.052, 0.052, 0.15, 6), pulsing(color, 2.8, 4.5, 0.15, 0.4), 0, -0.24, 0);
  core.castShadow = false;
  haloSprite(g, color, 0.9 * scale, 0.6).position.y = -0.24;
  return L;
}

function npcBase(kind, P, opt, mats) {
  const h = new Humanoid('npc-' + kind, P, Object.assign({ ph0: Math.random() * 6 }, opt));
  fleshOut(h, mats);
  return h;
}

function makeElder() {
  const robe = mat(0x3c4458), trim = C.gold(), skin = mat(0xd8b298), beard = mat(0xe4e0d8);
  const h = npcBase('elder', { chestW: 0.44, waistW: 0.38, hipW: 0.38, shX: 0.25, limb: 0.85, depth: 0.27, headR: 0.2, lean: 0.25, headLean: -0.2, spineLen: 0.52 },
    { style: 'stoop', wtype: 'staff' }, { skin, torso: robe, legs: robe, feet: C.dark(), sleeves: robe, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  const sg = grp(sk.hips, 0, 0.06, 0);
  sg.userData.anim = true;
  M(sg, G.cyl(0.24, 0.4, P.hipY * 0.88, 8), robe, 0, -P.hipY * 0.44, 0);
  M(sg, G.cyl(0.405, 0.41, 0.06, 8), trim, 0, -P.hipY * 0.85, 0);
  M(sk.spine, G.cyl(0.2, 0.32, 0.18, 8), mat(0x2a3040), 0, P.spineLen - 0.04, 0);
  M(sk.spine, G.box(0.08, P.spineLen * 0.9, 0.02), trim, 0, P.spineLen * 0.5, P.depth / 2 + 0.01);
  // long beard, bald crown with white fringe, bushy brows
  M(sk.head, G.cone(R * 0.9, R * 2.6, 6), beard, 0, -R * 0.35, R * 0.6, PI + 0.35);
  M(sk.head, G.tor(R * 0.95, R * 0.25, 4, 10), beard, 0, R * 0.85, -0.02, PI / 2 + 0.3);
  M(sk.head, G.box(R * 1.2, 0.05, 0.05), beard, 0, R * 1.15, R * 0.9);
  M(sk.head, G.cone(0.04, 0.12, 4), skin, 0, R * 0.85, R * 1.05, PI / 2);
  // lantern staff (tall, with a hook and hanging lantern)
  const g = grp(sk.haR, 0, -0.04, 0);
  const top = 1.35;
  M(g, G.cyl(0.032, 0.04, top + 0.55, 6), C.woodD(), 0, (top - 0.55) / 2, 0);
  M(g, G.box(0.04, 0.04, 0.32), C.woodD(), 0, top - 0.02, 0.14);
  M(g, G.box(0.04, 0.12, 0.04), C.woodD(), 0, top - 0.06, 0.29);
  const lan = hangLantern(g, top - 0.12, 1.25);
  lan.position.z = 0.29;
  h.lightAnchor = lan;
  h.hooks.push((dt, rig) => { lan.rotation.x = -0.15 * rig.moveW * sin(rig.phase) + 0.05 * sin(rig.time * 1.2); lan.rotation.z = 0.05 * sin(rig.time * 0.9); sg.rotation.x = 0.05 * rig.moveW * sin(rig.phase * 2); });
  bake(h, h.body);
  return h;
}

function makeMerchant() {
  const vest = mat(0xb08a2a), shirt = mat(0x9a3a2a), pants = mat(0x4a3a30), skin = mat(0xd8a080);
  const h = npcBase('merchant', { chestW: 0.62, waistW: 0.72, hipW: 0.52, shX: 0.33, limb: 1.05, depth: 0.5, headR: 0.21, spineLen: 0.54, legX: 0.15, thigh: 0.36, shin: 0.34 },
    { style: 'normal', wtype: 'none' }, { skin, torso: shirt, legs: pants, feet: C.leatherD(), sleeves: shirt, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  // round belly + vest
  M(sk.spine, G.ico(0.4, 1), shirt, 0, 0.18, 0.06, 0, 0, 0, 1.0, 0.85, 0.9);
  M(sk.spine, G.tbox(0.64, 0.74, P.spineLen * 0.8, 0.52, 0.56), vest, 0, P.spineLen * 0.55, -0.02);
  M(sk.spine, G.cyl(0.42, 0.42, 0.07, 8), C.leatherD(), 0, 0.0, 0.04);
  // big pack on the back with pots and a bedroll
  const pk = grp(sk.spine, 0, P.spineLen * 0.55, -P.depth / 2 - 0.22);
  M(pk, G.box(0.6, 0.75, 0.38), mat(0x6a4a30), 0, 0, 0);
  M(pk, G.cyl(0.13, 0.13, 0.7, 7), mat(0x7a2a3a), 0, 0.46, 0, 0, 0, PI / 2);
  M(pk, G.cyl(0.1, 0.12, 0.18, 7), mat(0x8a5a3a), 0.22, -0.2, -0.22);
  M(pk, G.cyl(0.09, 0.09, 0.15, 6), metal2(0x8a8a90), -0.2, -0.05, -0.22, PI / 2);
  M(pk, G.box(0.08, 0.5, 0.05), C.leatherD(), 0.2, 0, 0.2);
  M(pk, G.box(0.08, 0.5, 0.05), C.leatherD(), -0.2, 0, 0.2);
  const lan = hangLantern(pk, 0.3, 0.8);
  lan.position.set(0.36, 0.3, 0.0);
  // floppy hat, moustache
  M(sk.head, G.cyl(R * 1.9, R * 2.0, 0.04, 9), mat(0x5a3a2a), 0, R * 1.55, 0, -0.1);
  M(sk.head, G.cyl(R * 0.9, R * 1.1, R * 0.8, 8), mat(0x5a3a2a), 0, R * 1.9, -0.03);
  M(sk.head, G.box(0.03, 0.18, 0.08), mat(0xc84a2a), R * 0.95, R * 2.0, 0.0, 0, 0, -0.4);
  M(sk.head, G.tbox(R * 1.3, R * 0.6, 0.06, 0.06, 0.06), mat(0x4a2a1a), 0, R * 0.62, R * 0.95, 0, 0, PI);
  M(sk.head, G.cone(0.05, 0.12, 4), skin, 0, R * 0.85, R * 1.05, PI / 2);
  h.hooks.push((dt, rig) => { lan.rotation.x = -0.25 * rig.moveW * sin(rig.phase) + 0.06 * sin(rig.time * 1.4); });
  bake(h, h.body);
  return h;
}
function metal2(c) { return mat(c, { metal: 0.4, rough: 0.45 }); }

function makeSmith() {
  const skin = mat(0xc88a68), apron = mat(0x5a3a24), shirt = mat(0x5a5048), pants = mat(0x3a3430), beard = mat(0x3a2418);
  const h = npcBase('smith', { chestW: 0.64, waistW: 0.52, hipW: 0.44, shX: 0.37, limb: 1.45, depth: 0.36, headR: 0.2, spineLen: 0.58, hand: 1.45, legX: 0.14, upper: 0.32, fore: 0.3 },
    { style: 'heavy', wtype: 'hammer' }, { skin, torso: shirt, legs: pants, feet: C.leatherD(), sleeves: skin, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  M(sk.spine, G.box(0.5, P.spineLen * 0.75, 0.04), apron, 0, P.spineLen * 0.4, P.depth / 2 + 0.02);
  M(sk.hips, G.tbox(0.46, 0.5, 0.55, 0.04, 0.04), apron, 0, -0.25, P.depth / 2 + 0.04, 0.05);
  M(sk.spine, G.box(0.06, P.spineLen * 1.1, 0.03), apron, 0.2, P.spineLen * 0.55, 0, 0, 0, 0);
  // bald head, big beard, soot
  M(sk.head, G.tbox(R * 1.6, R * 1.2, R * 1.4, R * 0.7, R * 0.9), beard, 0, R * 0.1, R * 0.6, 0.25);
  M(sk.head, G.tor(R * 0.95, R * 0.18, 3, 10, PI), beard, 0, R * 0.95, -0.03, 0, PI / 2, 0);
  for (const s of ['L', 'R']) M(sk['el' + s], G.cyl(0.08, 0.075, 0.14, 6), C.leatherD(), 0, -P.fore + 0.08, 0);
  // hammer: handle along +Z, heavy head
  const g = grp(sk.haR, 0, -0.04, 0);
  M(g, G.cyl(0.03, 0.035, 0.62, 6), C.wood(), 0, 0, 0.22, PI / 2);
  M(g, G.box(0.14, 0.14, 0.3), metal2(0x5a5a62), 0, 0, 0.5, 0, PI / 2, 0);
  // ember glow from tongs on belt
  M(sk.spine, G.box(0.04, 0.04, 0.04), pulsing(0xff6a1a, 2, 3, 0.4), -0.25, 0.0, 0.18);
  bake(h, h.body);
  return h;
}

function makeCurio() {
  const robe = mat(0x3a2450), veil = mat(0x4a3060), skin = mat(0xc8a8b0), gold = C.gold();
  const h = npcBase('curio', { chestW: 0.4, waistW: 0.3, hipW: 0.34, shX: 0.23, limb: 0.8, depth: 0.24, headR: 0.19, spineLen: 0.56 },
    { style: 'robe', wtype: 'none' }, { skin, torso: robe, legs: robe, feet: C.dark(), sleeves: robe, hands: skin });
  const sk = h.sk, P = h.P, R = P.headR;
  const sg = grp(sk.hips, 0, 0.06, 0);
  sg.userData.anim = true;
  M(sg, G.cyl(0.2, 0.42, P.hipY * 0.9, 9), robe, 0, -P.hipY * 0.45, 0);
  M(sg, G.cyl(0.425, 0.43, 0.05, 9), gold, 0, -P.hipY * 0.88, 0);
  // veil / hood with dangling coins and glowing eyes
  M(sk.head, G.ico(R * 1.25, 1), veil, 0, R * 1.0, -0.03, 0, 0, 0, 1, 1.15, 1.08);
  M(sk.head, G.cone(R * 0.9, R * 1.2, 7), veil, 0, R * 2.0, -0.05, -0.2);
  M(sk.head, G.tbox(R * 2.2, R * 1.6, R * 2.4, R * 1.4, R * 1.8), veil, 0, -R * 0.4, -0.02);
  M(sk.head, G.box(R * 1.4, R * 0.9, 0.04), mat(0x140c1c), 0, R * 0.9, R * 1.18);
  const eye = pulsing(0xd080ff, 2.6, 1.7, 0.35);
  M(sk.head, G.box(0.05, 0.022, 0.02), eye, R * 0.3, R * 1.05, R * 1.21);
  M(sk.head, G.box(0.05, 0.022, 0.02), eye, -R * 0.3, R * 1.05, R * 1.21);
  for (let i = -3; i <= 3; i++) M(sk.head, G.cyl(0.025, 0.025, 0.01, 6), gold, i * 0.05, R * 0.42 - Math.abs(i) * 0.012, R * 1.2, PI / 2);
  M(sk.spine, G.cone(0.36, 0.4, 8), veil, 0, P.spineLen - 0.12, 0);
  // floating trinkets orbiting her left hand
  const orb = grp(sk.spine, P.shX + 0.25, P.spineLen * 0.35, 0.25);
  orb.userData.anim = true;
  const cols = [0xc070ff, 0xffd54a, 0x6c8cff];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    M(orb, G.oct(0.05), pulsing(cols[i], 2.2, 2 + i, 0.3, i), cos(a) * 0.18, 0.05 * i, sin(a) * 0.18);
  }
  haloSprite(orb, 0xc070ff, 0.7, 0.4);
  h.hooks.push((dt, rig) => { orb.rotation.y = rig.time * 1.2; orb.position.y = P.spineLen * 0.35 + 0.05 * sin(rig.time * 2); sg.rotation.x = 0.05 * rig.moveW * sin(rig.phase * 2); });
  bake(h, h.body);
  return h;
}

function makeGuard() {
  const tab = mat(0x8a5a1a), gamb = mat(0x5a4a3a), skin = mat(0xd0a07c), steel = C.steel();
  const h = npcBase('guard', { chestW: 0.52, waistW: 0.4, hipW: 0.38, shX: 0.3, limb: 1.05, depth: 0.3, headR: 0.2 },
    { style: 'normal', wtype: 'spear' }, { skin, torso: gamb, legs: mat(0x3a3640), feet: C.leatherD(), sleeves: gamb, hands: C.leather() });
  h.lanternL = true;
  const sk = h.sk, P = h.P, R = P.headR;
  // kettle helm (wide brim, very readable from above)
  M(sk.head, G.hemi(R * 1.12, 8, 4), steel, 0, R * 0.95, 0);
  M(sk.head, G.cyl(R * 1.9, R * 1.95, 0.035, 10), steel, 0, R * 0.95, 0);
  M(sk.head, G.box(R * 1.8, R * 0.25, 0.04), C.dark(), 0, R * 0.6, R * 0.95);
  // tabard + belt + shoulder mantle
  M(sk.spine, G.box(0.34, P.spineLen * 0.8, 0.03), tab, 0, P.spineLen * 0.45, P.depth / 2 + 0.02);
  M(sk.hips, G.tbox(0.32, 0.3, 0.45, 0.03, 0.03), tab, 0, -0.2, P.depth / 2 + 0.03, 0.05);
  M(sk.spine, G.cyl(0.28, 0.28, 0.06, 8), C.leatherD(), 0, 0.03, 0);
  M(sk.spine, G.box(0.1, 0.12, 0.02), pulsing(0xffb347, 1.2, 2, 0.2), 0, P.spineLen * 0.55, P.depth / 2 + 0.04);
  for (const x of [-1, 1]) M(sk.spine, G.hemi(0.13, 6, 3), steel, x * P.shX, P.spineLen - 0.04, 0, 0, 0, -x * 0.4, 1, 0.7, 1);
  // spear (along +Y in the right hand)
  const g = grp(sk.haR, 0, -0.04, 0);
  M(g, G.cyl(0.025, 0.03, 2.2, 6), C.wood(), 0, 0.45, 0);
  M(g, G.tbox(0.0, 0.09, 0.3, 0.0, 0.03), steel, 0, 1.68, 0);
  M(g, G.box(0.1, 0.06, 0.04), mat(0x8a2a22), 0, 1.5, 0);
  // lantern in the left hand
  const lan = hangLantern(sk.haL, -0.06, 1.1);
  h.lightAnchor = lan;
  h.hooks.push((dt, rig) => { lan.rotation.x = -0.3 * rig.moveW * sin(rig.phase + 0.5) + 0.05 * sin(rig.time * 1.3); });
  bake(h, h.body);
  return h;
}

const NPCS = { elder: makeElder, merchant: makeMerchant, smith: makeSmith, curio: makeCurio, guard: makeGuard };
export function createNpc(kind) {
  const ch = (NPCS[kind] || makeElder)();
  ch.kind = kind;
  return ch;
}

// =====================================================================================
// Lantern Sentinel
// =====================================================================================
class Sentinel extends Rig {
  constructor() {
    super('sentinel');
    this.height = 1.7;
    this.radius = 0.35;
    this.hoverY = 1.05;
    this.ph0 = Math.random() * 6;
    this.shadow = blobShadow(this.root, 0.45, 0.45);
    this.pool = groundGlow(this.root, 0xff9a3a, 1.6, 0.3);
    const brass = C.brass(), dark = metal2(0x3a3028);
    const b = (this.lamp = grp(this.body, 0, this.hoverY, 0));
    b.userData.bone = true;
    this.coreMat = this.own(mat(0x0a0a0a, { em: 0xffb347, ei: 3.2 }));
    // cap with ring handle and spike, glass core, cage posts, base
    M(b, G.cone(0.3, 0.26, 6), brass, 0, 0.38, 0);
    M(b, G.cyl(0.31, 0.31, 0.05, 6), dark, 0, 0.24, 0);
    M(b, G.tor(0.09, 0.022, 4, 10), brass, 0, 0.6, 0);
    M(b, G.cyl(0.2, 0.2, 0.42, 6), this.coreMat, 0, 0.0, 0).castShadow = false;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; M(b, G.box(0.035, 0.5, 0.035), brass, cos(a) * 0.23, 0.0, sin(a) * 0.23); }
    M(b, G.cyl(0.29, 0.2, 0.1, 6), dark, 0, -0.26, 0);
    M(b, G.cone(0.2, 0.32, 6), brass, 0, -0.46, 0, PI);
    M(b, G.oct(0.06), this.coreMat, 0, -0.66, 0);
    this.halo = haloSprite(b, 0xffa040, 1.5, 0.55);
    // orbiting rings + ember motes
    this.ring1 = grp(b, 0, 0, 0);
    this.ring1.userData.anim = true;
    M(this.ring1, G.tor(0.48, 0.022, 3, 18), brass, 0, 0, 0, PI / 2);
    M(this.ring1, G.oct(0.05), this.coreMat, 0.48, 0, 0);
    this.ring2 = grp(b, 0, 0, 0);
    this.ring2.userData.anim = true;
    M(this.ring2, G.tor(0.4, 0.018, 3, 16), brass, 0, 0, 0, PI / 2 + 0.6);
    M(this.ring2, G.oct(0.045), this.coreMat, -0.4, 0, 0);
    bake(this, this.body);
  }
  pose(dt) {
    const t = this.time + this.ph0;
    let y = this.hoverY + 0.08 * sin(t * 2.2), s = 1, ei = 3.2 + 0.4 * sin(t * 7) + 0.2 * sin(t * 13), tilt = 0, spin = 1;
    if (this.act && !this.dead) {
      const p = this.actP, a = this.act;
      if (a === 'spawn') {
        s = easeOut3(seg(p, 0, 0.8)); y -= 0.6 * (1 - s); spin = 4;
      } else {
        const k = bump(p, 0, 0.6);
        ei += 5 * k; s = 1 + 0.15 * k; tilt = -0.25 * bump(p, 0.1, 0.5); spin = 3;
      }
    }
    const hw = this.hitW;
    if (hw > 0) { tilt += 0.3 * hw * sin(t * 40); ei += 2 * hw; }
    if (this.dead) {
      const dp = this.deathP;
      y = lerp(y, 0.3, easeIn(seg(dp, 0.2, 0.9)));
      tilt = 1.2 * easeIn(seg(dp, 0.3, 1));
      ei = (Math.floor(t * 25) % 3 ? 1 : 0.2) * 4 * (1 - dp);
      spin = 0.3;
    }
    this.lamp.position.y = y;
    this.lamp.scale.setScalar(max(0.01, s));
    this.lamp.rotation.set(tilt, 0, 0);
    this.coreMat.emissiveIntensity = max(0, ei);
    this.ring1.rotation.set(0.4 * sin(t * 0.5), t * 1.6 * spin, 0.3);
    this.ring2.rotation.set(-0.5, -t * 2.1 * spin, 0.2 * sin(t * 0.7));
    this.halo.scale.setScalar(1.2 + 0.08 * ei);
    const ps = max(0.01, 1.6 * (0.85 + 0.05 * ei) * s * (this.dead ? 1 - this.deathP : 1));
    this.pool.scale.set(ps, 1, ps);
  }
}

export function createSentinel() {
  return new Sentinel();
}
