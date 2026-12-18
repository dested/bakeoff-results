// Gloamwood monsters (part 2): moss_troll, wick_witch, dusk_moth, wisp
import { P } from './core.js';
import { sat, smooth, lerp, mulberry32 } from './kit.js';

// ---------------------------------------------------------------- moss troll
const mossTroll = {
  id: 'moss_troll', name: 'Moss Troll', radius: 1.1, height: 3.2, flying: false, family: 'beast', stride: 1.3, flinch: 0.5, die: 'fall', dieDur: 1.1, fallLift: 0.9,
  build(c) {
    const SKIN = 0x75664f, SKIN_D = 0x54483a, MOSS = 0x4a7a35, MOSS_D = 0x335226, WOOD = 0x5f4328, WOOD_D = 0x3f2c1a, CLOTH = 0x4a3a2c;
    const torso = c.joint(c.fx, [0, 1.5, 0]);
    const head = c.joint(torso, [0, 2.45, 0.35]);
    const armR = c.joint(torso, [-0.88, 2.35, 0.05]);
    const armL = c.joint(torso, [0.88, 2.35, 0.05]);
    const legR = c.joint(c.fx, [-0.45, 1.35, 0]);
    const legL = c.joint(c.fx, [0.45, 1.35, 0]);
    const mossClump = (g, x, y, z, r, col) => { g.ico(r, x, y, z, col, { d: 0, s: [1, 0.75, 1] }); };
    c.part(torso, c.G('torso', (g) => {
      g.sph(0.66, 0.6, 0.55, 0, 1.78, 0.05, SKIN);                 // belly
      g.sph(0.82, 0.62, 0.62, 0, 2.28, 0.12, SKIN);                 // chest
      g.sph(0.62, 0.48, 0.5, 0, 2.6, -0.28, SKIN_D);                // hump
      g.sph(0.42, 0.36, 0.4, 0.85, 2.42, 0.04, SKIN); g.sph(0.42, 0.36, 0.4, -0.85, 2.42, 0.04, SKIN);
      g.lathe([[0.7, 0.0], [0.62, -0.25], [0.5, -0.38]], 9, 0, 1.6, 0, CLOTH);   // loincloth
      for (let i = 0; i < 6; i++) { const an = i / 6 * 6.28; g.cone(0.1, 0.34, 3, Math.cos(an) * 0.62, 1.2, Math.sin(an) * 0.55, CLOTH, { r: [Math.PI, 0, 0] }); }
      // moss
      mossClump(g, 0, 2.95, -0.3, 0.5, MOSS); mossClump(g, 0.4, 2.8, -0.5, 0.36, MOSS_D); mossClump(g, -0.4, 2.85, -0.45, 0.4, MOSS);
      mossClump(g, 0.9, 2.78, 0.05, 0.32, MOSS); mossClump(g, -0.9, 2.78, 0.05, 0.34, MOSS_D);
      mossClump(g, 0.3, 2.62, 0.5, 0.26, MOSS); mossClump(g, 0.0, 1.55, -0.45, 0.3, MOSS_D);
      // vines
      g.bone([0.9, 2.7, 0.15], [0.55, 2.0, 0.55], 0.04, 0.03, MOSS_D); g.bone([0.55, 2.0, 0.55], [0.2, 1.6, 0.58], 0.03, 0.025, MOSS_D);
      g.bone([-0.8, 2.75, 0.2], [-0.4, 2.1, 0.6], 0.04, 0.03, MOSS_D);
      // mushrooms
      g.cyl(0.03, 0.04, 0.12, 5, -0.25, 3.05, -0.45, 0xcfc4a0); g.cone(0.09, 0.08, 6, -0.25, 3.14, -0.45, 0x8a3f9a);
      g.cyl(0.025, 0.03, 0.09, 5, 0.55, 2.98, -0.4, 0xcfc4a0); g.cone(0.07, 0.06, 6, 0.55, 3.05, -0.4, 0xb04a2a);
      // belt rope with skull trinket
      g.tor(0.67, 0.04, 0, 1.58, 0.02, 0x8a6c3a, { r: [Math.PI / 2, 0, 0], seg: [3, 10] });
    }));
    c.part(head, c.G('head', (g) => {
      g.sph(0.36, 0.3, 0.38, 0, 2.55, 0.62, SKIN);
      g.box(0.62, 0.12, 0.2, 0, 2.62, 0.84, SKIN_D, { r: [0.2, 0, 0] });                // heavy brow
      g.box(0.5, 0.2, 0.32, 0, 2.34, 0.76, SKIN_D);                                      // jaw
      g.sph(0.12, 0.1, 0.1, 0, 2.5, 0.96, SKIN);                                          // nose
      for (const s of [-1, 1]) {
        g.cone(0.07, 0.26, 4, s * 0.17, 2.52, 0.9, 0xe0d6b8, { r: [-0.15, 0, -s * 0.12] });   // tusks
        g.cone(0.08, 0.3, 4, s * 0.4, 2.6, 0.5, SKIN_D, { r: [0, 0, -s * 1.5] });             // ears
        g.box(0.22, 0.05, 0.1, s * 0.15, 2.6, 0.93, WOOD_D, { r: [0, 0, s * 0.35] });
      }
      mossClump(g, 0.05, 2.86, 0.55, 0.3, MOSS); mossClump(g, -0.2, 2.78, 0.5, 0.2, MOSS_D); mossClump(g, 0.2, 2.8, 0.45, 0.18, MOSS_D);
      g.bone([0.25, 2.8, 0.5], [0.35, 2.4, 0.55], 0.03, 0.02, MOSS_D);
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.07, 0.04, 0.04, s * 0.16, 2.58, 0.94, 0xffb030, { r: [0, 0, s * 0.3] }); }));
    // right arm with club (club axis ~ forward-down, resting on the ground)
    c.part(armR, c.G('armR', (g) => {
      const sh = [-0.88, 2.35, 0.05], el = [-1.08, 1.55, 0.25], hd = [-1.1, 0.85, 0.5];
      g.bone(sh, el, 0.32, 0.26, SKIN); g.bone(el, hd, 0.26, 0.22, SKIN);
      g.sph(0.3, 0.3, 0.3, hd[0], hd[1] - 0.02, hd[2], SKIN_D);
      mossClump(g, -1.0, 2.0, 0.1, 0.24, MOSS); mossClump(g, -1.1, 1.58, 0.0, 0.18, MOSS_D);
      // club: along d = (0,-0.45,0.89)
      const d = [0, -0.45, 0.89];
      const P0 = [hd[0], hd[1] + 0.15, hd[2] - 0.2];
      const tip = [hd[0], hd[1] + 0.15 + d[1] * 1.8, hd[2] - 0.2 + d[2] * 1.8];
      const mid = [hd[0], P0[1] + d[1] * 1.0, P0[2] + d[2] * 1.0];
      const butt = [P0[0], P0[1] - d[1] * 0.45, P0[2] - d[2] * 0.45];
      g.bone(butt, P0, 0.09, 0.12, WOOD_D);
      g.bone(P0, mid, 0.12, 0.2, WOOD);
      g.bone(mid, tip, 0.2, 0.27, WOOD);
      g.sph(0.28, 0.28, 0.3, tip[0], tip[1], tip[2], WOOD, { seg: [6, 4] });
      // knobs and spikes (broken branches)
      for (let i = 0; i < 6; i++) {
        const tt = 1.0 + i * 0.13, an = i * 1.9;
        g.cone(0.05, 0.17, 4, hd[0] + Math.cos(an) * 0.28, P0[1] + d[1] * tt + Math.sin(an) * 0.2, P0[2] + d[2] * tt, WOOD_D, { r: [Math.sin(an) * 1.2, 0, -Math.cos(an) * 1.2] });
      }
      mossClump(g, hd[0], P0[1] + d[1] * 0.9 + 0.12, P0[2] + d[2] * 0.9, 0.12, MOSS);
      g.cone(0.11, 0.2, 4, hd[0], tip[1] + 0.1, tip[2] + 0.15, WOOD_D, { r: [0.6, 0, 0] });
    }));
    c.part(armL, c.G('armL', (g) => {
      const sh = [0.88, 2.35, 0.05], el = [1.1, 1.55, 0.25], hd = [1.12, 0.7, 0.45];
      g.bone(sh, el, 0.32, 0.26, SKIN); g.bone(el, hd, 0.26, 0.22, SKIN);
      g.sph(0.31, 0.3, 0.3, hd[0], hd[1] - 0.02, hd[2], SKIN_D);
      for (const t of [-1, 0, 1]) g.cone(0.045, 0.14, 3, hd[0] + t * 0.12, hd[1] - 0.22, hd[2] + 0.06, 0xd8cdb0, { r: [Math.PI, 0, 0] });
      mossClump(g, 1.0, 2.0, 0.1, 0.22, MOSS_D); mossClump(g, 1.15, 1.45, 0.3, 0.16, MOSS);
      g.bone([1.1, 1.6, 0.2], [1.2, 1.0, 0.3], 0.025, 0.02, MOSS_D);
    }));
    for (const [leg, s] of [[legR, -1], [legL, 1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.45;
        g.bone([x, 1.5, 0], [x + s * 0.05, 0.75, 0.1], 0.36, 0.27, SKIN);
        g.bone([x + s * 0.05, 0.75, 0.1], [x + s * 0.05, 0.2, 0.12], 0.25, 0.22, SKIN_D);
        g.box(0.42, 0.2, 0.62, x + s * 0.05, 0.1, 0.3, SKIN_D);
        for (const t of [-1, 0, 1]) g.cone(0.05, 0.14, 3, x + s * 0.05 + t * 0.13, 0.12, 0.62, 0xd8cdb0, { r: [Math.PI / 2, 0, 0] });
        mossClump(g, x + s * 0.1, 1.2, -0.1, 0.22, MOSS);
        g.sph(0.25, 0.2, 0.22, x + s * 0.05, 0.78, 0.22, SKIN);
      }));
    }
    c.anchor(head, [0, 2.7, 0.7], 'head'); c.anchor(torso, [0, 2.3, 0.6], 'chest');
    c.anchor(armR, [-1.1, 0.85, 0.5], 'hand_r'); c.anchor(armL, [1.12, 0.7, 0.45], 'hand_l');
    c.anchor(armR, [-1.1, 0.1, 2.1], 'weapon_tip');
    return { torso, head, armR, armL, legR, legL };
  },
  tick(r, a, c) {
    const { torso, head, armR, armL, legR, legL } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.5, a.sp * 0.8), sk = a.sk;
    const sw = a.sw * w * f;
    legR.rotation.x = sw * 0.55; legL.rotation.x = -sw * 0.55;
    P(legR, 0, Math.max(0, -sw) * 0.12, 0); P(legL, 0, Math.max(0, sw) * 0.12, 0);
    const bob = Math.abs(a.cw) * 0.1 * w * f - Math.abs(a.cw) * 0.05 * w * f;
    P(torso, 0, bob + Math.sin(t * 1.4) * 0.025 - 0.28 * sk, 0.0);
    torso.rotation.set(0.12 + 0.1 * w - 0.38 * wd + 0.5 * sk, Math.sin(ph) * 0.1 * w * f, Math.sin(ph) * 0.07 * w * f);
    const tr = Math.sin(t * 40) * 0.025 * a.wi * a.wind;
    // club arm
    const ang = -2.75 * wd + 0.2 * sk + 0.12 * Math.sin(ph + 1.5) * w * f + 0.05 * Math.sin(t * 1.3);
    armR.rotation.set(ang + tr, 0.15 * wd, 0.18 * wd - 0.1 * sk);
    armL.rotation.set(-0.15 - sw * 0.5 - 0.75 * wd + 0.9 * sk + Math.sin(t * 1.2) * 0.05, -0.1 * wd, -0.05 - 0.2 * wd);
    head.rotation.set(-0.12 + 0.12 * Math.sin(t * 0.9) - 0.35 * wd + 0.5 * sk - 0.05 * w, Math.sin(t * 0.5) * 0.15 + a.stun * Math.sin(t * 4) * 0.35, a.stun * Math.sin(t * 3) * 0.2);
    P(head, 0, 0, 0);
    if (a.sp > 0.01 || a.cast > 0.01) head.rotation.x -= 0.4 * Math.max(a.sp, a.cast);
  },
};

// ---------------------------------------------------------------- wick witch
const wickWitch = {
  id: 'wick_witch', name: 'Wick Witch', radius: 0.45, height: 1.9, flying: false, family: 'undead', stride: 3.0, flinch: 1.2, die: 'fall',
  build(c) {
    const CLOAK = 0x3a2f4e, CLOAK2 = 0x4d3c5e, SKINC = 0x9aa27a, HAT = 0x2b2238, IRON = 0x2d2a33, HAIR = 0xa9a8a0;
    const body = c.joint(c.fx, [0, 0.7, 0]);
    const head = c.joint(body, [0, 1.38, 0.12]);
    const armR = c.joint(body, [-0.24, 1.2, 0.05]);
    const armL = c.joint(body, [0.24, 1.2, 0.05]);
    const lant = c.joint(armR, [-0.34, 1.72, 0.5]);
    c.part(body, c.G('body', (g) => {
      g.lathe([[0.5, 0.0], [0.42, 0.45], [0.33, 0.8], [0.25, 1.15], [0.2, 1.32], [0.001, 1.36]], 8, 0, 0.02, 0.0, CLOAK);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.28, rr = 0.47; g.cone(0.09, 0.22 + (i % 3) * 0.07, 3, Math.cos(an) * rr, 0.08, Math.sin(an) * rr, i % 2 ? CLOAK2 : CLOAK, { r: [Math.PI, 0, 0] }); }
      g.sph(0.27, 0.3, 0.26, 0, 1.18, -0.16, CLOAK2);   // hump
      g.sph(0.14, 0.1, 0.16, 0.2, 1.3, 0.0, CLOAK2); g.sph(0.14, 0.1, 0.16, -0.2, 1.3, 0.0, CLOAK2);
      g.tor(0.29, 0.03, 0, 0.9, 0.02, 0x7a5c32, { r: [Math.PI / 2, 0, 0], seg: [3, 8] });
      g.box(0.1, 0.12, 0.06, 0.22, 0.85, 0.2, 0x6b4a2a);     // pouch
      g.cone(0.06, 0.16, 4, 0.1, 0.1, 0.45, 0x1a1620, { r: [1.5, 0, 0] }); g.cone(0.06, 0.16, 4, -0.1, 0.1, 0.45, 0x1a1620, { r: [1.5, 0, 0] });
    }));
    c.part(head, c.G('head', (g) => {
      g.sph(0.16, 0.18, 0.17, 0, 1.52, 0.2, SKINC);
      g.cone(0.05, 0.22, 4, 0, 1.47, 0.4, SKINC, { r: [1.9, 0, 0] });             // nose
      g.cone(0.03, 0.12, 4, 0, 1.4, 0.52, SKINC, { r: [2.9, 0, 0] });             // hook
      g.cone(0.05, 0.12, 4, 0, 1.33, 0.38, SKINC, { r: [-0.5, 0, 0] });            // chin
      g.sph(0.02, 0.02, 0.02, 0.05, 1.49, 0.4, 0x6a7a4a);
      for (let i = 0; i < 6; i++) { const s = i < 3 ? 1 : -1; g.bone([s * 0.12, 1.55, 0.1], [s * 0.18 + (i % 3) * 0.02 * s, 1.15 - (i % 3) * 0.06, 0.0 - (i % 3) * 0.05], 0.025, 0.012, HAIR); }
      // hat
      g.cyl(0.42, 0.44, 0.04, 10, 0, 1.64, 0.14, HAT, { r: [-0.1, 0, 0] });
      g.cyl(0.26, 0.28, 0.06, 8, 0, 1.68, 0.12, 0x6b5a3a, { r: [-0.1, 0, 0], g: 0 });
      g.cone(0.25, 0.4, 8, 0, 1.9, 0.08, HAT, { r: [-0.1, 0, 0] });
      g.cone(0.14, 0.4, 7, 0.0, 2.2, -0.05, HAT, { r: [-0.45, 0, 0] });
      g.cone(0.07, 0.3, 6, 0.0, 2.46, -0.25, HAT, { r: [-1.1, 0, 0.0] });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.05, 0.028, 0.03, s * 0.065, 1.55, 0.35, 0xd8ffd0, { r: [0, 0, s * 0.35] }); }));
    c.part(armR, c.G('armR', (g) => {
      g.bone([-0.24, 1.25, 0.05], [-0.34, 0.95, 0.2], 0.09, 0.07, CLOAK2); g.bone([-0.34, 0.95, 0.2], [-0.36, 0.78, 0.42], 0.07, 0.04, SKINC);
      g.sph(0.06, 0.05, 0.06, -0.36, 0.76, 0.44, SKINC);
      // staff (rest pose: vertical, planted)
      g.bone([-0.36, 0.0, 0.44], [-0.36, 1.78, 0.44], 0.04, 0.03, 0x4e3a24);
      g.bone([-0.36, 1.78, 0.44], [-0.36, 1.9, 0.5], 0.03, 0.03, 0x4e3a24);
      g.bone([-0.36, 1.9, 0.5], [-0.36, 1.86, 0.62], 0.03, 0.025, 0x4e3a24);
      g.bone([-0.36, 1.86, 0.62], [-0.36, 1.76, 0.64], 0.025, 0.02, 0x4e3a24);
      g.cone(0.05, 0.1, 4, -0.36, 0.05, 0.44, 0x2d2a33, { r: [Math.PI, 0, 0] });
    }));
    c.part(armL, c.G('armL', (g) => {
      g.bone([0.24, 1.25, 0.05], [0.32, 0.98, 0.2], 0.09, 0.07, CLOAK2); g.bone([0.32, 0.98, 0.2], [0.34, 0.82, 0.38], 0.07, 0.04, SKINC);
      g.sph(0.05, 0.05, 0.05, 0.34, 0.8, 0.4, SKINC);
      for (let i = -1; i <= 1; i++) g.bone([0.34 + i * 0.03, 0.8, 0.4], [0.35 + i * 0.05, 0.7, 0.5], 0.015, 0.008, SKINC);
    }));
    c.part(lant, c.G('lantern', (g) => {
      const x = -0.36, y = 1.46, z = 0.64;
      g.cyl(0.02, 0.02, 0.12, 4, x, 1.7, z, IRON);
      g.cone(0.1, 0.07, 6, x, y + 0.22, z, IRON);
      g.cyl(0.095, 0.075, 0.03, 6, x, y - 0.03, z, IRON);
      for (let i = 0; i < 4; i++) { const an = i / 4 * 6.28 + 0.78; g.bone([x + Math.cos(an) * 0.085, y - 0.02, z + Math.sin(an) * 0.085], [x + Math.cos(an) * 0.095, y + 0.19, z + Math.sin(an) * 0.095], 0.012, 0.012, IRON, { seg: 3 }); }
      g.cone(0.05, 0.08, 4, x, y - 0.1, z, IRON, { r: [Math.PI, 0, 0] });
    }));
    c.gl(lant, c.G('flame', (g) => {
      g.grad = 0; g.jit = 0;
      const x = -0.36, y = 1.46, z = 0.64;
      g.sph(0.055, 0.085, 0.055, x, y + 0.08, z, 0xeaffe4, { seg: [6, 4] }); g.cone(0.045, 0.14, 5, x, y + 0.2, z, 0xb8ffc0);
    }));
    c.gl(lant, c.G('aura', (g) => {
      g.grad = 0; g.jit = 0;
      const x = -0.36, y = 1.46, z = 0.64;
      g.sph(0.13, 0.17, 0.13, x, y + 0.1, z, 0x3a9a5a, { seg: [7, 5] });
    }), 2);
    c.anchor(head, [0, 1.55, 0.3], 'head'); c.anchor(body, [0, 1.1, 0.2], 'chest');
    c.anchor(lant, [-0.36, 1.55, 0.64], 'weapon_tip'); c.anchor(armR, [-0.36, 0.78, 0.44], 'hand_r'); c.anchor(armL, [0.34, 0.8, 0.4], 'hand_l');
    return { body, head, armR, armL, lant };
  },
  tick(r, a, c) {
    const { body, head, armR, armL, lant } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const ca = Math.max(a.cast, a.wd * 0.8, a.sp), sk = a.sk;
    P(body, 0, Math.abs(a.sw) * 0.04 * w * f + Math.sin(t * 1.5) * 0.012, 0);
    body.rotation.set(0.1 + 0.08 * w - 0.12 * ca + 0.2 * sk, Math.sin(ph) * 0.08 * w * f, Math.sin(ph) * 0.07 * w * f + Math.sin(t * 0.8) * 0.02);
    head.rotation.set(-0.05 + 0.05 * Math.sin(t * 1.1) + 0.2 * ca, Math.sin(t * 0.6) * 0.2 + a.stun * Math.sin(t * 4) * 0.3, a.stun * Math.sin(t * 3) * 0.2);
    // staff arm: raise on cast
    armR.rotation.set(-0.85 * ca - 0.6 * sk + 0.06 * Math.sin(ph) * w, 0.1 * ca, 0.0);
    P(armR, 0, 0.12 * ca, 0);
    armL.rotation.set(-0.15 - 1.2 * ca - 0.4 * sk - Math.sin(ph) * 0.3 * w * f + Math.sin(t * 1.3) * 0.05, -0.2 * ca, -0.05 - 0.15 * ca);
    // lantern: pendulum + wind-up flare
    lant.rotation.set(Math.sin(t * 2.2) * 0.12 + Math.sin(ph) * 0.2 * w + 0.5 * ca * Math.sin(t * 9) * 0.3 - 0.5 * ca, 0, Math.sin(t * 1.7) * 0.1);
    const fl = 1 + 0.12 * Math.sin(t * 12) + 0.08 * Math.sin(t * 19) + 1.1 * ca;
    lant.scale.set(1, 1, 1);
    c.glow.color.setScalar(1 + 1.2 * ca + 0.2 * Math.sin(t * 11));
    c.m.getGlowA().color.setScalar(0.35 + 0.15 * Math.sin(t * 7) + 1.4 * ca);
    // flame flicker via per-child scale: flame meshes are children 1,2 of lantern joint
    const ch = lant.children;
    for (let i = 1; i < ch.length; i++) { /* meshes have static matrices; scale the joint instead */ }
    lant.scale.set(1, 1, 1);
  },
};

// ---------------------------------------------------------------- dusk moth
const duskMoth = {
  id: 'dusk_moth', name: 'Dusk Moth', radius: 0.4, height: 1.4, flying: true, hover: 1.0, family: 'insect', stride: 1.0, flinch: 1.5, die: 'drop',
  build(c) {
    const FUZZ = 0xc6b8d8, BODYC = 0x5f4c80, WING = 0x55447c, WING2 = 0x7a68a8;
    const body = c.joint(c.fx, [0, 1.05, 0]);
    const wingL = c.joint(body, [0.14, 1.1, 0.02]);
    const wingR = c.joint(body, [0.14, 1.1, 0.02]);
    wingR.position.x = -0.14; wingR.userData.rx = -0.14; wingR.scale.x = -1;
    const dust = c.joint(body, [0, 0.7, 0]);
    c.part(body, c.G('body', (g) => {
      g.sph(0.1, 0.1, 0.27, 0, 0.98, -0.26, FUZZ);
      g.sph(0.15, 0.15, 0.18, 0, 1.06, -0.02, BODYC);
      g.sph(0.1, 0.1, 0.1, 0, 1.08, 0.18, FUZZ);
      for (let i = 0; i < 8; i++) { const an = i / 8 * 6.28; g.cone(0.045, 0.14, 3, Math.cos(an) * 0.13, 1.06 + Math.sin(an) * 0.13, -0.02, FUZZ, { r: [0, 0, an - 1.57] }); }
      for (const s of [-1, 1]) {
        // feathery antennae
        g.bone([s * 0.04, 1.14, 0.24], [s * 0.12, 1.3, 0.34], 0.012, 0.01, 0x3a2d55, { seg: 3 });
        g.bone([s * 0.12, 1.3, 0.34], [s * 0.26, 1.42, 0.36], 0.01, 0.006, 0x3a2d55, { seg: 3 });
        for (let k = 0; k < 4; k++) g.cone(0.008, 0.07, 3, s * (0.14 + k * 0.03), 1.32 + k * 0.025, 0.35, 0x8a78b0, { r: [0, 0, -s * 1.0] });
        // dangling legs
        for (const z of [0.1, -0.02, -0.14]) g.bone([s * 0.07, 1.0, z], [s * 0.12, 0.85, z + 0.06], 0.014, 0.008, 0x3a2d55, { seg: 3 });
      }
    }));
    c.gl(body, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.sph(0.045, 0.06, 0.05, s * 0.075, 1.1, 0.24, 0xa8f0ff, { seg: [5, 4] }); }));
    const wingGeo = c.G('wing', (g) => {
      const fore = [[0.0, 0.14], [0.3, 0.42], [0.72, 0.52], [1.05, 0.36], [1.12, 0.02], [0.9, -0.3], [0.5, -0.4], [0.1, -0.18]];
      const hind = [[0.0, -0.05], [0.4, -0.35], [0.78, -0.58], [0.8, -0.82], [0.5, -0.88], [0.15, -0.55]];
      g.poly(fore, 0.025, 0.14, 1.1, 0.0, WING, { r: [Math.PI / 2, 0, 0] });
      g.poly(hind, 0.022, 0.14, 1.095, 0.0, WING2, { r: [Math.PI / 2, 0, 0] });
      // rim trim
      g.bone([0.14 + 0.72, 1.115, 0.52], [0.14 + 1.05, 1.115, 0.36], 0.02, 0.02, 0x9886c8, { seg: 3 });
    });
    c.part(wingL, wingGeo); c.part(wingR, wingGeo);
    const glowGeo = c.G('wingglow', (g) => {
      g.grad = 0; g.jit = 0;
      const y = 1.13;
      // luminous patches
      g.poly([[0.28, 0.12], [0.62, 0.34], [0.9, 0.3], [0.92, 0.1], [0.7, -0.12], [0.35, -0.1]], 0.01, 0.14, y, 0.0, 0x2a6a88, { r: [Math.PI / 2, 0, 0] });
      g.poly([[0.3, -0.35], [0.62, -0.55], [0.62, -0.72], [0.42, -0.7], [0.25, -0.5]], 0.01, 0.14, y - 0.004, 0.0, 0x2a6a88, { r: [Math.PI / 2, 0, 0] });
      // eye spots
      g.cyl(0.11, 0.11, 0.012, 8, 0.14 + 0.78, y + 0.008, 0.14, 0x807a60);
      g.cyl(0.055, 0.055, 0.016, 8, 0.14 + 0.78, y + 0.012, 0.14, 0x452864);
      g.cyl(0.07, 0.07, 0.012, 7, 0.14 + 0.55, y + 0.006, -0.62, 0x807a60);
      // veins
      g.bone([0.14, y, 0.05], [0.14 + 1.0, y, 0.34], 0.012, 0.01, 0x5a8a9a, { seg: 3 }); g.bone([0.14, y, 0.0], [0.14 + 1.05, y, 0.0], 0.012, 0.01, 0x5a8a9a, { seg: 3 });
      g.bone([0.14, y, -0.05], [0.14 + 0.75, y, -0.75], 0.012, 0.01, 0x5a8a9a, { seg: 3 });
    });
    c.gl(wingL, glowGeo, 2); c.gl(wingR, glowGeo, 2);
    c.gl(dust, c.G('dust', (g) => {
      g.grad = 0; g.jit = 0.2;
      const rnd = mulberry32(3);
      for (let i = 0; i < 22; i++) { const an = rnd() * 6.28, rr = 0.1 + rnd() * 0.75; g.ico(0.03 + rnd() * 0.035, Math.cos(an) * rr, 0.62 - rnd() * 0.55, Math.sin(an) * rr, i % 3 ? 0x7a6a40 : 0x4a7a88, { d: 0 }); }
    }), 2);
    c.anchor(body, [0, 1.15, 0.25], 'head'); c.anchor(body, [0, 1.05, 0], 'chest'); c.anchor(body, [0, 1.0, 0.35], 'weapon_tip');
    c.anchor(body, [0.3, 1.0, 0.1], 'hand_r'); c.anchor(body, [-0.3, 1.0, 0.1], 'hand_l');
    return { body, wingL, wingR, dust };
  },
  tick(r, a, c) {
    const { body, wingL, wingR, dust } = r;
    const t = a.t + a.idp, w = a.walk;
    const ca = Math.max(a.cast, a.sp), wd = a.wd, sk = a.sk;
    const rate = 9.5 + 6 * w + 4 * wd;
    a.fp = ((a.fp || 0) + a.dt * rate) % (Math.PI * 2);
    const fl = Math.sin(a.fp);
    const amp = 0.62 * (1 - 0.8 * ca);
    const dv = a.dieE;
    const ang = (0.12 + amp * fl + 0.75 * ca + 0.35 * wd) * (1 - dv) + 1.25 * dv;
    wingL.rotation.z = ang; wingR.rotation.z = -ang;
    wingL.rotation.y = 0.12 * fl * (1 - ca); wingR.rotation.y = -0.12 * fl * (1 - ca);
    P(body, 0, Math.sin(t * 2.0) * 0.07 + fl * 0.04 + 0.05 * ca, 0.5 * sk);
    body.rotation.set(0.15 * w + 0.5 * sk - 0.25 * ca + 0.03 * fl, Math.sin(t * 0.7) * 0.15, Math.sin(t * 1.3) * 0.05 + a.stun * Math.sin(t * 5) * 0.2);
    // luminous glow pulses
    c.m.getGlowA().color.setScalar(0.45 + 0.1 * Math.sin(t * 3) + 0.9 * ca + 0.3 * wd);
    dust.visible = ca > 0.02;
    dust.scale.setScalar(0.5 + 0.8 * ca);
    P(dust, 0, -0.15 * ca - 0.25 * (1 - ca) * 0, 0);
    dust.rotation.y = t * 0.8;
  },
};

// ---------------------------------------------------------------- wisp
const wisp = {
  id: 'wisp', name: 'Wisp', radius: 0.3, height: 0.8, flying: true, hover: 0.45, family: 'spirit', stride: 1.0, flinch: 1.5, die: 'shrink', dieDur: 0.5,
  build(c) {
    const flame = c.joint(c.fx, [0, 0.5, 0]);
    const tear = (g, k, col, tail) => {
      g.sph(0.17 * k, 0.21 * k, 0.17 * k, 0, 0.5, 0, col, { seg: [8, 5] });
      g.cone(0.13 * k, 0.4 * k, 6, 0, 0.82, 0, col);
      if (tail) {
        g.cone(0.07 * k, 0.28 * k, 4, 0.0, 0.26, -0.12, col, { r: [-2.5, 0, 0] });
        g.cone(0.06 * k, 0.24 * k, 4, 0.11, 0.3, -0.06, col, { r: [-2.7, 0, 0.9] });
        g.cone(0.06 * k, 0.24 * k, 4, -0.11, 0.3, -0.06, col, { r: [-2.7, 0, -0.9] });
      }
    };
    c.gl(flame, c.G('core', (g) => { g.grad = 0; g.jit = 0.05; tear(g, 1, 0xa0f0b8, true); }));
    c.gl(flame, c.G('halo', (g) => { g.grad = 0; g.jit = 0.05; tear(g, 1.4, 0x1a7a40, true); }), 2);
    c.part(flame, c.G('face', (g) => {
      g.grad = 0; g.jit = 0;
      for (const s of [-1, 1]) g.sph(0.035, 0.05, 0.02, s * 0.065, 0.54, 0.155, 0x0c1a18, { seg: [5, 4], r: [0, 0, s * 0.2] });
      g.sph(0.03, 0.035, 0.02, 0, 0.44, 0.16, 0x0c1a18, { seg: [5, 4] });
    }));
    c.anchor(flame, [0, 0.55, 0.1], 'head'); c.anchor(flame, [0, 0.5, 0], 'chest'); c.anchor(flame, [0, 0.5, 0.3], 'weapon_tip');
    return { flame };
  },
  tick(r, a, c) {
    const { flame } = r;
    const t = a.t + a.idp * 3, w = a.walk, sk = a.sk, wd = Math.max(a.wd, a.cast, a.sp);
    const fl = 1 + 0.08 * Math.sin(t * 13) + 0.06 * Math.sin(t * 21 + 1);
    P(flame, 0, Math.sin(t * 2.4) * 0.09 + 0.04, 0.55 * sk - 0.08 * a.wd);
    flame.rotation.set(0.25 * w + 0.4 * sk - 0.2 * wd, t * 0.9 * 0 + Math.sin(t * 1.7) * 0.5, Math.sin(t * 7) * 0.08 + a.stun * Math.sin(t * 5) * 0.3);
    const sy = fl * (1 + 0.15 * w - 0.25 * sk + 0.15 * wd);
    flame.scale.set(1 / Math.sqrt(sy) * (1 + 0.25 * wd) * (1 - 0.15 * sk), sy, (1 + 1.2 * sk) / Math.sqrt(sy) * (1 + 0.25 * wd));
    c.glow.color.setScalar(1 + 0.8 * sk + 0.5 * wd);
    c.m.getGlowA().color.setScalar(0.55 + 0.15 * Math.sin(t * 9) + 1.0 * sk + 0.4 * wd);
  },
};

export const gloam2 = [mossTroll, wickWitch, duskMoth, wisp];
