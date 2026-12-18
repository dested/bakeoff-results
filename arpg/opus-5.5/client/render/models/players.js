// Player characters: three classes with swappable equipment.
import { grp, M, G, mat, pulsing, haloSprite, bake, clearVisuals, PI, RARITY } from './core.js';
import { Humanoid, fleshOut, LLX, RLX, SRX, HRX } from './humanoid.js';
import { C, buildWeapon, buildBow, updateBow, buildShield, buildOrb, buildQuiver, buildHelm, chestMats, rglow, updateFlames, addFlames } from './gear.js';

const sin = Math.sin, cos = Math.cos;

const CLASSES = {
  warden: {
    P: { chestW: 0.62, waistW: 0.46, hipW: 0.42, shX: 0.35, limb: 1.18, depth: 0.33, headR: 0.215, hand: 1.18, legX: 0.135, spineLen: 0.58 },
    mats: { skin: 0xd59d78, torso: 0x7d5c44, legs: 0x3e3742, feet: 0x4c3627, sleeves: 0x7d5c44, hair: 0x4a2e1c, accent: 0x2f55b0 },
  },
  stalker: {
    P: { chestW: 0.45, waistW: 0.34, hipW: 0.33, shX: 0.265, limb: 0.9, depth: 0.25, headR: 0.2, hand: 0.95, thigh: 0.43, shin: 0.41, spineLen: 0.54 },
    mats: { skin: 0xc8946e, torso: 0x4f5638, legs: 0x3b3429, feet: 0x3a2a1e, sleeves: 0x434a31, hair: 0x2a1e14, accent: 0x2f6a40 },
  },
  lampwright: {
    P: { chestW: 0.47, waistW: 0.37, hipW: 0.38, shX: 0.275, limb: 0.95, depth: 0.27, headR: 0.21, hand: 1.0 },
    mats: { skin: 0xe2b292, torso: 0x9a4024, legs: 0x3a2a28, feet: 0x3a281e, sleeves: 0x9a4024, hair: 0xbcb4aa, accent: 0x2b2433 },
  },
};

function M2(x) { return mat(x); }

class Player extends Humanoid {
  constructor(app) {
    app = app || {};
    const cls = CLASSES[app.cls] ? app.cls : 'warden';
    const D = CLASSES[cls];
    super('player-' + cls, D.P, { style: cls === 'lampwright' ? 'robe' : 'normal', ph0: Math.random() * 6 });
    this.cls = cls;
    this.D = D;
    this.flames = [];
    this.gearObjs = [];
    this.bowDraw = 0;
    const m = (this.baseMats = {
      skin: M2(D.mats.skin), torso: M2(D.mats.torso), legs: M2(D.mats.legs), feet: M2(D.mats.feet),
      sleeves: M2(D.mats.sleeves), hair: M2(D.mats.hair), accent: M2(D.mats.accent),
    });
    this.hooks.push(playerHook);
    this.setAppearance(app);
  }

  buildClassBase() {
    const P = this.P, sk = this.sk, m = this.baseMats, R = P.headR, cy = R * 0.92;
    const face = grp(sk.head, 0, cy, 0);
    const hasHelm = !!(this.app && this.app.helm && this.app.helm.base);
    // simple face: brow + nose + eyes (dark)
    M(face, G.box(0.05, 0.06, 0.06), m.skin, 0, -0.02, R * 0.98);
    M(face, G.box(0.03, 0.022, 0.02), C.dark(), R * 0.36, 0.035, R * 0.9);
    M(face, G.box(0.03, 0.022, 0.02), C.dark(), -R * 0.36, 0.035, R * 0.9);
    const hb = (this.baseHead = grp(hasHelm ? null : sk.head, 0, cy, 0));
    if (this.cls === 'warden') {
      M(hb, G.hemi(R * 1.05, 8, 4), m.hair, 0, R * 0.05, -0.02, -0.25);
      M(hb, G.tbox(R * 1.2, R * 0.9, R * 0.45, R * 0.3, R * 0.4), m.hair, 0, -R * 0.75, R * 0.7, 0.25);
      // tabard (front & back) in class blue
      const tm = m.accent;
      M(sk.hips, G.tbox(0.28, 0.24, 0.5, 0.03, 0.03), tm, 0, -0.22, P.depth / 2 + 0.03, 0.06);
      M(sk.hips, G.tbox(0.28, 0.26, 0.48, 0.03, 0.03), tm, 0, -0.2, -P.depth / 2 - 0.03, -0.06);
      M(sk.spine, G.box(0.3, P.spineLen * 0.75, 0.03), tm, 0, P.spineLen * 0.42, P.depth / 2 + 0.035);
      M(sk.spine, G.box(0.1, 0.1, 0.02), mat(0xd9b450, { em: 0x3a2a08 }), 0, P.spineLen * 0.55, P.depth / 2 + 0.055, 0, 0, PI / 4);
    } else if (this.cls === 'stalker') {
      const hm = m.accent;
      M(hb, G.ico(R * 1.17, 1), hm, 0, R * 0.08, -0.03, 0, 0, 0, 1, 1.05, 1.08);
      M(hb, G.cone(R * 0.75, R * 1.2, 6), hm, 0, R * 0.45, -R * 0.85, -2.1);
      M(hb, G.box(R * 1.45, R * 1.2, 0.05), C.dark(), 0, -R * 0.1, R * 1.02);
      M(hb, G.tbox(R * 1.5, R * 1.3, R * 0.55, 0.06, 0.08), mat(0x2a2a24), 0, -R * 0.55, R * 0.98);
      M(hb, G.box(0.05, 0.025, 0.02), pulsing(0xd8e8a0, 0.9, 1.3, 0.2), R * 0.32, -R * 0.0, R * 1.06);
      M(hb, G.box(0.05, 0.025, 0.02), pulsing(0xd8e8a0, 0.9, 1.3, 0.2), -R * 0.32, -R * 0.0, R * 1.06);
      // mantle + cloak (always, class identity)
      M(sk.spine, G.cyl(0.2, 0.34, 0.2, 8), hm, 0, P.spineLen - 0.02, -0.01);
      const cp = (this.cloak = grp(sk.spine, 0, P.spineLen - 0.02, -P.depth / 2 - 0.02));
      cp.userData.anim = true;
      M(cp, G.tbox(0.42, 0.56, 0.95, 0.05, 0.04), hm, 0, -0.47, -0.03);
      M(cp, G.tbox(0.5, 0.58, 0.06, 0.05, 0.05), mat(0x24432c), 0, -0.93, -0.03);
    } else {
      // lampwright: wide-brim tall hat + hip lantern
      const hat = m.accent;
      M(hb, G.cyl(R * 2.25, R * 2.3, 0.035, 10), hat, 0, R * 0.48, 0);
      M(hb, G.cyl(R * 0.78, R * 1.02, R * 1.4, 8), hat, 0, R * 1.15, -0.02, -0.12);
      M(hb, G.cyl(R * 1.03, R * 1.05, R * 0.25, 8), mat(0xc07a2a, { em: 0x4a2808 }), 0, R * 0.62, 0);
      M(hb, G.cone(R * 0.78, R * 1.0, 8), hat, 0, R * 2.1, -0.15, -0.5);
      M(hb, G.box(0.05, 0.05, 0.05), pulsing(0xffb347, 1.6, 2.2, 0.3), R * 0.0, R * 0.62, R * 1.06);
      M(hb, G.tbox(R * 1.1, R * 1.2, R * 0.65, R * 0.5, R * 0.6), m.hair, 0, -R * 0.68, R * 0.58, 0.2);
      // lantern on left hip
      const lp = (this.lantern = grp(this.sk.hips, P.hipW * 0.55 + 0.07, -0.0, 0.1));
      lp.userData.anim = true;
      const L = grp(lp, 0, -0.08, 0);
      strutHook(L);
      M(L, G.cone(0.085, 0.07, 6), C.brass(), 0, -0.07, 0);
      M(L, G.cyl(0.07, 0.07, 0.025, 6), C.brass(), 0, -0.25, 0);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + PI / 4; M(L, G.box(0.014, 0.15, 0.014), C.brass(), Math.cos(a) * 0.06, -0.16, Math.sin(a) * 0.06); }
      const core = M(L, G.cyl(0.05, 0.05, 0.13, 6), pulsing(0xffb347, 2.8, 5.0, 0.15, 1.3), 0, -0.16, 0);
      core.castShadow = false;
      haloSprite(L, 0xffa040, 0.75, 0.6).position.y = -0.16;
      this.lightAnchor = L;
    }
    this.lightAnchor = this.lightAnchor || sk.haR;
  }

  setAppearance(app) {
    app = app || {};
    this.app = app;
    clearVisuals(this, this.body);
    this.gearObjs.length = 0;
    this.cloak = this.lantern = this.skirt = null;
    const m = this.baseMats;
    fleshOut(this, { skin: m.skin, torso: m.torso, legs: m.legs, feet: m.feet, sleeves: m.sleeves, hands: m.skin });
    this.buildClassBase();
    this.flames.length = 0;
    this.bow = null;
    this.orb = null;
    const add = (o) => { if (o) this.gearObjs.push(o); return o; };
    const P = this.P, sk = this.sk, parts = this.parts, bm = this.baseMats;
    const wpn = app.weapon && app.weapon.base ? app.weapon : null;
    const off = app.offhand && app.offhand.base ? app.offhand : null;
    const wb = wpn ? wpn.base : null;
    this.wtype = !wb ? 'none' : wb === 'sword' || wb === 'axe' || wb === 'mace' ? 'melee' : wb;
    if (wb === 'bow') add(buildBow(this, sk.haL, wpn));
    else if (wpn) add(buildWeapon(this, sk.haR, wpn));
    // offhand
    this.shield = false;
    const twoHand = wb === 'bow' || wb === 'crossbow';
    if (off) {
      if (off.base === 'shield') {
        if (twoHand) {
          const g = add(grp(sk.spine, 0, P.spineLen * 0.5, -P.depth / 2 - 0.08));
          g.rotation.set(-PI / 2, 0, PI);
          buildShield(this, g, off, { fore: -0.04 }, bm.accent);
        } else {
          this.shield = true;
          add(buildShield(this, sk.elL, off, P, this.cls === 'warden' ? bm.accent : mat(0x8a2a22)));
        }
      } else if (off.base === 'orb') {
        if (wb === 'bow') {
          const g = add(grp(sk.spine, P.shX + 0.2, P.spineLen + 0.25, 0.05));
          buildOrb(this, g, off).position.set(0, 0, 0);
        } else add(buildOrb(this, sk.haL, off));
      } else if (off.base === 'quiver') add(buildQuiver(this, sk.spine, off, P));
    }
    // helm
    const helm = app.helm && app.helm.base ? app.helm : null;
    if (helm) add(buildHelm(this, sk.head, helm, P, this.cls !== 'stalker' ? bm.hair : mat(0x2a1e14)));
    // chest
    const ch = app.chest && app.chest.base ? app.chest : null;
    const cm = ch ? chestMats(ch) : null;
    const torsoM = cm ? cm.torso : bm.torso;
    const sleeveM = cm ? cm.sleeve : bm.sleeves;
    parts.torso.material = torsoM;
    for (const s of ['L', 'R']) { parts['upper' + s].material = sleeveM; parts['shoulder' + s].material = sleeveM; parts['fore' + s].material = sleeveM; }
    parts.pelvis.material = ch && (ch.base === 'mail' || ch.base === 'plate') ? cm.torso : bm.legs;
    this.buildChest(ch, cm, add);
    // gloves
    const gl = app.gloves && app.gloves.base ? app.gloves : null;
    for (const s of ['L', 'R']) {
      const hand = parts['hand' + s];
      if (!gl) { hand.material = bm.skin; hand.scale.setScalar(P.hand); continue; }
      const t = gl.tier | 0, gaunt = gl.base === 'gauntlets';
      hand.material = gaunt ? [C.steel(), metal2(0x8f9cb4), C.black()][t] : [C.leather(), mat(0x5a3a2a), mat(0x3a2a30)][t];
      hand.scale.setScalar(P.hand * (gaunt ? 1.22 : 1.08) * (1 + 0.05 * t));
      const el = sk['el' + s];
      if (gaunt) {
        add(M(el, G.cyl(0.085 + 0.015 * t, 0.06, 0.16, 6), hand.material, 0, -P.fore + 0.1, 0));
        if (t === 2) add(M(el, G.cone(0.03, 0.12, 4), C.gold(), (s === 'L' ? 1 : -1) * 0.07, -P.fore + 0.12, 0, 0, 0, (s === 'L' ? -1 : 1) * PI / 2));
      } else add(M(el, G.cyl(0.07, 0.06, 0.1, 6), C.leatherD(), 0, -P.fore + 0.07, 0));
      if (gl.rarity > 0) add(M(el, G.cyl(0.072 + (gaunt ? 0.02 : 0), 0.072 + (gaunt ? 0.02 : 0), 0.03, 6), rglow(gl.rarity), 0, -P.fore + 0.15, 0));
    }
    // boots
    const bt = app.boots && app.boots.base ? app.boots : null;
    for (const s of ['L', 'R']) {
      const foot = parts['foot' + s];
      const kn = sk['kn' + s];
      if (!bt) { foot.material = bm.feet; foot.scale.set(1, 1, 1); continue; }
      const t = bt.tier | 0, gr = bt.base === 'greaves';
      const bmM = gr ? [C.steel(), metal2(0x8f9cb4), C.black()][t] : [C.leather(), mat(0x4e3222), mat(0x2e2a30)][t];
      foot.material = bmM;
      foot.scale.set(1.12 + 0.05 * t, 1.1, 1.1 + 0.05 * t);
      add(M(kn, G.cyl(0.085 * P.limb + 0.01 * t, 0.075 * P.limb, P.shin * 0.55, 6), bmM, 0, -P.shin * 0.7, 0));
      if (gr) {
        add(M(kn, G.ico(0.075 * P.limb + 0.01 * t, 0), bmM, 0, 0, 0.04));
        add(M(kn, G.box(0.1, P.shin * 0.7, 0.05), bmM, 0, -P.shin * 0.45, 0.06 * P.limb));
        if (t >= 1) add(M(kn, G.cone(0.03, 0.1 + 0.05 * t, 4), C.gold(), 0, 0.02, 0.12, PI / 2));
      } else {
        add(M(kn, G.cyl(0.095 * P.limb, 0.085 * P.limb, 0.06, 6), C.leatherD(), 0, -P.shin * 0.42, 0));
      }
      if (bt.rarity > 0) add(M(kn, G.cyl(0.09 * P.limb + 0.005, 0.09 * P.limb + 0.005, 0.03, 6), rglow(bt.rarity), 0, -P.shin * 0.55, 0));
    }
    bake(this, this.body);
  }

  buildChest(ch, cm, add) {
    const P = this.P, sk = this.sk, bm = this.baseMats;
    const base = ch ? ch.base : null, t = ch ? ch.tier | 0 : 0, r = ch ? ch.rarity | 0 : 0;
    const robe = base === 'robe' || this.cls === 'lampwright';
    const skirtM = base === 'robe' ? cm.torso : this.cls === 'lampwright' ? bm.torso : null;
    if (robe && skirtM) {
      const h = P.hipY * 0.86;
      const sg = add(grp(sk.hips, 0, 0.06, 0));
      this.skirt = sg;
      sg.userData.anim = true;
      M(sg, G.cyl(P.hipW * 0.62, 0.37 + 0.03 * t, h, 8), skirtM, 0, -h / 2, 0);
      M(sg, G.cyl(0.375 + 0.03 * t, 0.38 + 0.03 * t, 0.06, 8), base === 'robe' ? cm.trim : mat(0x5a2414), 0, -h + 0.03, 0);
      M(sg, G.box(0.08, h * 0.9, 0.03), base === 'robe' ? cm.trim : mat(0x5a2414), 0, -h / 2, P.hipW * 0.62 + 0.05, 0.12);
    } else this.skirt = null;
    // belt
    add(M(sk.spine, G.cyl(Math.max(P.waistW, P.depth) * 0.62, Math.max(P.waistW, P.depth) * 0.62, 0.07, 8), cm ? cm.trim : C.leatherD(), 0, 0.03, 0));
    add(M(sk.spine, G.box(0.08, 0.07, 0.03), r > 0 ? rglow(r) : C.brass(), 0, 0.03, Math.max(P.waistW, P.depth) * 0.62));
    if (!ch) return;
    const shY = P.spineLen - P.shDrop + 0.05;
    if (base === 'robe') {
      add(M(sk.spine, G.cyl(0.17, 0.27, 0.12, 8), cm.trim, 0, P.spineLen - 0.02, 0));
      if (t >= 1) for (const x of [-1, 1]) add(M(sk.spine, G.hemi(0.13 + 0.02 * t, 6, 3), cm.trim, x * P.shX, shY - 0.02, 0, 0, 0, -x * 0.4, 1, 0.6, 1));
      if (r > 0) add(M(sk.spine, G.box(0.05, P.spineLen * 0.7, 0.02), rglow(r), 0, P.spineLen * 0.45, P.depth / 2 + 0.01));
    } else if (base === 'leather') {
      add(M(sk.spine, G.box(0.06, P.spineLen * 1.1, 0.02), cm.trim, 0, P.spineLen * 0.5, P.depth / 2 + 0.005, 0, 0, 0.55));
      if (t >= 1) for (const x of [-1, 1]) add(M(sk.spine, G.hemi(0.11 + 0.02 * t, 6, 3), C.leatherD(), x * P.shX, shY - 0.02, 0, 0, 0, -x * 0.45, 1, 0.55, 1));
      add(M(sk.hips, G.cyl(P.hipW * 0.6, P.hipW * 0.68, 0.18, 8), cm.torso, 0, -0.08, 0));
      if (r > 0) add(M(sk.spine, G.oct(0.04), rglow(r), 0, P.spineLen * 0.6, P.depth / 2 + 0.02));
    } else if (base === 'mail') {
      add(M(sk.hips, G.cyl(P.hipW * 0.62, P.hipW * 0.78, 0.3, 8), cm.torso, 0, -0.13, 0));
      add(M(sk.spine, G.cyl(0.13, 0.22, 0.14, 8), cm.torso, 0, P.spineLen + 0.0, 0));
      for (const x of [-1, 1]) add(M(sk.spine, G.hemi(0.13 + 0.025 * t, 7, 3), t === 2 ? C.black() : C.steelD(), x * P.shX, shY - 0.02, 0, 0, 0, -x * 0.45, 1, 0.7, 1));
      if (r > 0) for (const x of [-1, 1]) add(M(sk.spine, G.tor(0.12 + 0.025 * t, 0.012, 3, 8), rglow(r), x * P.shX, shY - 0.03, 0, PI / 2, 0, -x * 0.45));
    } else if (base === 'plate') {
      const pm = cm.torso;
      add(M(sk.spine, G.tbox(P.chestW * 0.9, P.waistW * 0.95, P.spineLen * 0.62, 0.06, 0.05), pm, 0, P.spineLen * 0.58, P.depth / 2 + 0.01));
      add(M(sk.hips, G.cyl(P.hipW * 0.62, P.hipW * 0.82, 0.24, 8), pm, 0, -0.1, 0));
      add(M(sk.spine, G.cyl(0.14, 0.2, 0.1, 8), pm, 0, P.spineLen + 0.02, 0));
      const pr = 0.17 + 0.035 * t;
      for (const x of [-1, 1]) {
        add(M(sk.spine, G.hemi(pr, 8, 3), pm, x * (P.shX + 0.03), shY, 0, 0, 0, -x * 0.35, 1.05, 0.8, 1.15));
        add(M(sk.spine, G.hemi(pr * 0.82, 8, 3), cm.trim, x * (P.shX + 0.07), shY - 0.09, 0, 0, 0, -x * 0.75, 1, 0.6, 1.1));
        if (t === 2) {
          add(M(sk.spine, G.cone(0.045, 0.24, 4), C.gold(), x * (P.shX + 0.05), shY + pr * 0.8, -0.02, 0, 0, -x * 0.35));
          add(M(sk.spine, G.cone(0.035, 0.16, 4), C.gold(), x * (P.shX + 0.12), shY + pr * 0.5, 0.06, 0.3, 0, -x * 0.9));
        }
        if (r > 0) add(M(sk.spine, G.tor(pr * 0.98, 0.014, 3, 10, PI), rglow(r), x * (P.shX + 0.03), shY, 0, 0, PI / 2, x * 0.35 + PI / 2));
      }
      if (r > 0) add(M(sk.spine, G.oct(0.055), rglow(r), 0, P.spineLen * 0.66, P.depth / 2 + 0.05));
    }
  }
}

function metal2(c) { return mat(c, { metal: 0.4, rough: 0.42 }); }
function strutHook(L) { M(L, G.box(0.015, 0.1, 0.015), C.brass(), 0, 0.0, 0); }
function addFlamesGrp(rig, parent, pts) {
  const g = grp(parent);
  addFlames(rig, g, pts);
  return g;
}

function playerHook(dt, rig, st) {
  const t = rig.time;
  if (rig.flames.length) updateFlames(rig, t);
  if (rig.bow) { updateBow(rig, rig.bowDraw); rig.bowDraw = 0; }
  if (rig.orb) { rig.orb.g.position.y = -0.2 + 0.03 * sin(t * 2.4); rig.orb.ring.rotation.z = t * 1.5; }
  const mw = rig.moveW, run = Math.min(1, Math.max(0, (rig.spd - 3) / 3));
  if (rig.cloak) {
    const b = rig.b;
    const legBack = Math.max(0, b[LLX], b[RLX]) * 0.5;
    rig.cloak.rotation.x = -(b[SRX] + b[HRX] + rig.P.lean) - 0.08 - 0.5 * mw * (0.25 + run) - 0.05 * sin(t * 2 + 1) - 0.07 * mw * sin(rig.phase * 2) - legBack;
  }
  if (rig.lantern) {
    rig.lantern.rotation.x = -0.35 * mw * sin(rig.phase + 0.6) - 0.08 * mw + 0.04 * sin(t * 1.3);
    rig.lantern.rotation.z = 0.12 * mw * cos(rig.phase) + 0.05 * sin(t * 1.1);
  }
  if (rig.skirt) {
    rig.skirt.rotation.x = 0.06 * mw * sin(rig.phase * 2) - 0.05 * mw;
    rig.skirt.rotation.z = 0.04 * mw * sin(rig.phase);
  }
}

export function createCharacter(appearance) {
  return new Player(appearance);
}
