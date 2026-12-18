// Boss + adds: orvane, unlit_sentry, shade
import * as THREE from 'three';
import { P } from './core.js';
import { sat, smooth, lerp, mulberry32, frame } from './kit.js';

const crack = (g, pts, r, col) => { for (let i = 0; i < pts.length - 1; i++) g.bone(pts[i], pts[i + 1], r, r, col, { seg: 3, g: 0, j: 0 }); };

// ---------------------------------------------------------------- Orvane, the Unlit King
const orvane = {
  id: 'orvane', name: 'Orvane, the Unlit King', radius: 2.0, height: 5.5, flying: false, family: 'undead', stride: 0.85, flinch: 0.08, die: 'none', dieDur: 2.2, riseDur: 1.6, sinkDepth: 6.5,
  build(c) {
    const BLK = 0x3b3948, BLK2 = 0x262431, PLATE = 0x4d4a61, TRIM = 0x8a78d8, CAPE = 0x35204a, CAPE2 = 0x241632, CROWN = 0x544a58;
    const torso = c.joint(c.fx, [0, 2.0, 0]);
    const head = c.joint(torso, [0, 3.8, 0]);
    const flame = c.joint(head, [0, 4.55, 0]);
    const armR = c.joint(torso, [-1.3, 3.65, 0]), armL = c.joint(torso, [1.3, 3.65, 0]);
    const H = [-1.4, 2.3, 0.52];
    const sword = c.joint(armR, H);
    const legL = c.joint(c.fx, [0.52, 2.05, 0]), legR = c.joint(c.fx, [-0.52, 2.05, 0]);
    const cape = c.joint(torso, [0, 3.75, -0.6]);
    // --- armoured chest + belly (hidden in phase 3)
    const chest = c.part(torso, c.G('chest', (g) => {
      g.sph(1.0, 0.85, 0.7, 0, 3.0, 0, BLK);
      g.sph(0.72, 0.62, 0.5, 0, 2.85, 0.3, PLATE);
      g.box(0.16, 1.45, 0.12, 0, 2.95, 0.74, TRIM, { r: [0.15, 0, 0] });
      for (let i = 0; i < 4; i++) g.box(1.3 - i * 0.07, 0.24, 0.9 - i * 0.04, 0, 2.55 - i * 0.2, 0.0, i % 2 ? BLK2 : BLK);
      g.cyl(0.6, 0.82, 0.4, 8, 0, 3.72, 0, PLATE);
      g.cyl(0.95, 0.95, 0.16, 8, 0, 1.85, 0, BLK2, { s: [1, 1, 0.8] });
      for (let i = -3; i <= 3; i++) g.box(0.3, 0.75, 0.07, i * 0.3, 1.55 - Math.abs(i) * 0.02, 0.62 - Math.abs(i) * 0.1, i % 2 ? BLK : PLATE, { r: [0.12, -i * 0.12, 0] });
      for (let i = -2; i <= 2; i++) g.box(0.32, 0.8, 0.07, i * 0.34, 1.55, -0.62 + Math.abs(i) * 0.08, BLK, { r: [-0.12, i * 0.1, 0] });
      g.box(0.5, 0.45, 0.1, 0, 1.9, 0.78, TRIM, { r: [0.1, 0, 0] });
      g.box(0.08, 0.4, 0.14, 0, 1.9, 0.78, BLK2, { r: [0.1, 0, 0] });
    }));
    const pauld = c.part(torso, c.G('pauld', (g) => {
      for (const s of [-1, 1]) {
        g.sph(0.72, 0.42, 0.72, s * 1.38, 3.8, 0, BLK, { seg: [8, 5] }); g.sph(0.82, 0.2, 0.82, s * 1.42, 3.55, 0, PLATE, { seg: [8, 4] });
        g.cone(0.15, 1.0, 4, s * 1.85, 4.2, 0, BLK2, { r: [0, 0, -s * 0.9] }); g.cone(0.14, 0.85, 4, s * 1.5, 4.5, 0.25, BLK2, { r: [0.3, 0, -s * 0.3] });
        g.cone(0.14, 0.8, 4, s * 1.4, 4.4, -0.3, BLK2, { r: [-0.35, 0, -s * 0.3] }); g.cone(0.12, 0.6, 4, s * 1.1, 4.3, 0.05, BLK2, { r: [0, 0, -s * 0.2] });
        g.box(0.12, 0.08, 0.9, s * 1.42, 3.53, 0, TRIM);
      }
      for (let i = 0; i < 6; i++) { const an = i / 6 * 6.28; g.cone(0.08, 0.35, 4, Math.cos(an) * 0.62, 3.95, Math.sin(an) * 0.55, BLK2, { r: [Math.sin(an) * 0.4, 0, -Math.cos(an) * 0.4] }); }
    }));
    // --- hollow body (phase 3)
    const hollow = c.part(torso, c.G('hollow', (g) => {
      g.grad = 0.2;
      g.sph(0.85, 0.95, 0.5, 0, 3.05, 0, 0x120a20); g.sph(0.62, 0.55, 0.4, 0, 2.4, 0, 0x0e0818); g.sph(0.5, 0.3, 0.4, 0, 2.0, 0, 0x120a20);
      g.cyl(0.4, 0.55, 0.5, 7, 0, 3.7, 0, 0x120a20);
      g.cone(0.4, 0.8, 5, 0, 1.6, 0, 0x0a0612, { r: [Math.PI, 0, 0] });
    }));
    const cracks = c.gl(torso, c.G('cracks', (g) => {
      g.grad = 0; g.jit = 0.1;
      const V = 0xc0a0ff, W = 0xf0e4ff;
      crack(g, [[-0.6, 3.6, 0.55], [-0.35, 3.35, 0.68], [-0.5, 3.1, 0.7], [-0.2, 2.8, 0.78], [-0.3, 2.5, 0.72], [-0.1, 2.2, 0.8]], 0.035, V);
      crack(g, [[0.5, 3.5, 0.58], [0.3, 3.2, 0.72], [0.55, 2.95, 0.7], [0.3, 2.65, 0.78]], 0.03, V);
      crack(g, [[0.0, 3.45, 0.74], [0.05, 3.1, 0.82], [-0.05, 2.85, 0.84]], 0.045, W);
      crack(g, [[-1.1, 3.9, 0.4], [-1.3, 3.75, 0.55], [-1.2, 3.55, 0.6]], 0.03, V); crack(g, [[1.15, 3.95, 0.35], [1.3, 3.8, 0.5], [1.25, 3.6, 0.6], [1.4, 3.5, 0.5]], 0.03, V);
      crack(g, [[-0.7, 2.0, 0.7], [-0.5, 1.8, 0.7], [-0.7, 1.55, 0.62]], 0.03, V);
      g.box(0.55, 0.35, 0.05, 0, 1.9, 0.84, V);
    }));
    const hollowGlow = c.gl(torso, c.G('hollowGlow', (g) => {
      g.grad = 0; g.jit = 0.08;
      for (let i = 0; i < 5; i++) g.tor(0.78 - Math.abs(i - 2) * 0.07, 0.035, 0, 2.55 + i * 0.28, 0, 0x9a6aff, { r: [Math.PI / 2, 0, 0], arc: Math.PI, seg: [4, 10] });
      g.bone([0, 2.0, 0.2], [0, 3.9, 0.15], 0.06, 0.05, 0x7a4ae0, { seg: 4 });
      g.ico(0.3, 0, 3.05, 0.2, 0xe0ccff, { d: 1 }); g.ico(0.42, 0, 3.05, 0.2, 0x5a2ab8, { d: 1 });
      for (let i = 0; i < 7; i++) { const an = i * 0.9; g.cone(0.1, 0.5 + (i % 3) * 0.25, 4, Math.cos(an) * 0.45, 3.9 + (i % 2) * 0.1, Math.sin(an) * 0.3, i % 2 ? 0x5a2ab8 : 0x8a50ff); }
      g.cone(0.3, 0.9, 5, 0, 1.4, 0, 0x4a1a98, { r: [Math.PI, 0, 0] });
    }));
    // --- head with crown
    c.part(head, c.G('head', (g) => {
      g.cyl(0.42, 0.48, 0.8, 8, 0, 4.15, 0, BLK); g.sph(0.44, 0.24, 0.44, 0, 4.58, 0, BLK, { seg: [8, 4] });
      g.box(0.95, 0.12, 0.25, 0, 4.4, 0.4, PLATE, { r: [0.2, 0, 0] });
      g.box(0.12, 0.72, 0.14, 0, 4.14, 0.47, PLATE);
      g.box(0.78, 0.07, 0.08, 0, 4.2, 0.43, BLK2);
      for (const s of [-1, 1]) { g.box(0.1, 0.5, 0.5, s * 0.46, 4.05, 0.1, PLATE); g.box(0.1, 0.4, 0.06, s * 0.2, 3.98, 0.47, BLK2); g.cone(0.12, 0.6, 4, s * 0.5, 4.35, -0.1, BLK2, { r: [-0.3, 0, -s * 1.0] }); }
      // crown band + tall jagged cracked spikes
      g.cyl(0.58, 0.54, 0.2, 8, 0, 4.72, 0, CROWN);
      const hs = [0.85, 0.5, 0.75, 0.35, 0.8, 0.9, 0.55, 0.7];
      for (let i = 0; i < 8; i++) {
        const an = i / 8 * 6.28, rr = 0.52;
        g.cone(0.11, hs[i], 4, Math.cos(an) * rr, 4.82 + hs[i] / 2, Math.sin(an) * rr, CROWN, { r: [Math.sin(an) * 0.2, 0.3, -Math.cos(an) * 0.2] });
        if (i % 2 === 0) g.box(0.12, 0.12, 0.12, Math.cos(an) * rr, 4.8, Math.sin(an) * rr, TRIM);
      }
      g.cone(0.07, 0.3, 3, 0.2, 5.1, 0.45, CROWN, { r: [0.6, 0.5, 0.2] });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; g.box(0.7, 0.055, 0.04, 0, 4.2, 0.46, 0xd8ecff); g.box(0.22, 0.075, 0.045, 0, 4.2, 0.47, 0xffffff); }));
    c.gl(flame, c.G('flame', (g) => {
      g.grad = 0; g.jit = 0.12;
      const hts = [1.2, 0.7, 1.0, 0.85, 0.6, 0.9, 0.5];
      for (let i = 0; i < 7; i++) { const an = i / 7 * 6.28 + 0.4, rr = i === 0 ? 0 : 0.28; g.cone(0.2 - i * 0.012, hts[i] + 0.25, 5, Math.cos(an) * rr, 4.55 + hts[i] / 2, Math.sin(an) * rr, i % 2 ? 0x2a1060 : 0x3a1878, { r: [Math.sin(an) * 0.18, 0, -Math.cos(an) * 0.18] }); }
      g.cone(0.14, 1.0, 5, 0, 4.55 + 0.5, 0, 0x8a50ff); g.cone(0.07, 0.7, 4, 0, 4.55 + 0.35, 0, 0xe0ccff);
      g.cone(0.08, 0.5, 4, 0.2, 4.55 + 0.3, 0.1, 0x7a40f0, { r: [0, 0, -0.3] });
    }), 1);
    // --- right arm + greatsword
    c.part(armR, c.G('armR', (g) => {
      const sh = [-1.3, 3.55, 0], el = [-1.5, 2.9, 0.2];
      g.bone(sh, el, 0.34, 0.28, BLK); g.sph(0.3, 0.3, 0.3, el[0], el[1], el[2], PLATE); g.cone(0.1, 0.5, 4, el[0] - 0.25, el[1], el[2] - 0.1, BLK2, { r: [0, 0, 1.3] });
      g.bone(el, [H[0], H[1] + 0.1, H[2] - 0.05], 0.28, 0.24, BLK); g.box(0.5, 0.5, 0.5, H[0], H[1] + 0.02, H[2], PLATE);
      for (let i = 0; i < 3; i++) g.cone(0.08, 0.3, 4, el[0] + (i - 1) * 0.0 - 0.1, el[1] - 0.45 - i * 0.2, el[2] + 0.2 + i * 0.08, BLK2, { r: [0.5, 0, 0.3] });
      g.box(0.04, 0.9, 0.06, el[0] + 0.02, el[1] - 0.5, el[2] + 0.28, TRIM, { r: [0.3, 0, 0] });
    }));
    c.part(sword, c.G('sword', (g) => {
      g.base = frame(H, [0, -0.62, 0.78], [1, 0, 0]);
      const ST = 0x211f2b, ST2 = 0x15131c;
      g.cyl(0.07, 0.07, 0.8, 6, 0, -0.1, 0, 0x2a2018, { g: 0 }); g.sph(0.13, 0.13, 0.13, 0, -0.55, 0, ST2);
      g.box(0.14, 0.16, 1.15, 0, 0.38, 0, ST); g.cone(0.08, 0.35, 4, 0, 0.5, 0.62, ST2, { r: [0, 0, 0] }); g.cone(0.08, 0.35, 4, 0, 0.5, -0.62, ST2, { r: [0, 0, 0] });
      g.box(0.1, 3.0, 0.52, 0, 1.95, 0, ST); g.box(0.11, 2.4, 0.14, 0, 1.75, 0, ST2);
      g.pyr(0.1, 0.7, 0.52, 0, 3.8, 0, ST);
      for (let i = 0; i < 4; i++) g.box(0.12, 0.1, 0.1, 0, 1.0 + i * 0.7, (i % 2 ? 1 : -1) * 0.27, ST2);
      g.base = null;
    }));
    c.gl(sword, c.G('swordGlow', (g) => {
      g.grad = 0; g.jit = 0;
      g.base = frame(H, [0, -0.62, 0.78], [1, 0, 0]);
      const C1 = 0x2a3480, C2 = 0x5a66c8;
      g.box(0.13, 3.0, 0.03, 0, 1.95, 0.265, C1); g.box(0.13, 3.0, 0.03, 0, 1.95, -0.265, C1);
      g.box(0.125, 2.2, 0.035, 0, 1.75, 0, C2);
      for (let i = 0; i < 4; i++) g.box(0.125, 0.12, 0.12, 0, 1.0 + i * 0.6, 0.0, C2, { r: [0, 0, 0.0] });
      g.pyr(0.13, 0.7, 0.55, 0, 3.8, 0, C1);
      g.base = null;
    }), 2);
    // --- left arm (open hand)
    c.part(armL, c.G('armL', (g) => {
      const sh = [1.3, 3.55, 0], el = [1.5, 2.9, 0.2], hd = [1.42, 2.3, 0.48];
      g.bone(sh, el, 0.34, 0.28, BLK); g.sph(0.3, 0.3, 0.3, el[0], el[1], el[2], PLATE); g.cone(0.1, 0.5, 4, el[0] + 0.25, el[1], el[2] - 0.1, BLK2, { r: [0, 0, -1.3] });
      g.bone(el, [hd[0], hd[1] + 0.1, hd[2] - 0.05], 0.28, 0.24, BLK); g.box(0.46, 0.4, 0.46, hd[0], hd[1] + 0.02, hd[2], PLATE);
      for (let i = -1.5; i <= 1.5; i++) g.bone([hd[0] + i * 0.11, hd[1] - 0.12, hd[2] + 0.1], [hd[0] + i * 0.13, hd[1] - 0.42, hd[2] + 0.3], 0.05, 0.03, BLK2, { seg: 4 });
      g.box(0.04, 0.9, 0.06, el[0] - 0.02, el[1] - 0.5, el[2] + 0.28, TRIM, { r: [0.3, 0, 0] });
    }));
    for (const [leg, s] of [[legL, 1], [legR, -1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.54;
        g.bone([x, 2.1, 0], [x + s * 0.04, 1.1, 0.14], 0.4, 0.3, BLK); g.sph(0.32, 0.32, 0.32, x + s * 0.04, 1.08, 0.16, PLATE); g.cone(0.12, 0.55, 4, x + s * 0.04, 1.08, 0.5, BLK2, { r: [1.57, 0, 0] });
        g.bone([x + s * 0.04, 1.08, 0.14], [x + s * 0.02, 0.2, 0.05], 0.3, 0.26, BLK);
        g.box(0.5, 0.7, 0.1, x + s * 0.03, 0.62, 0.34, PLATE, { r: [0.12, 0, 0] }); g.box(0.04, 0.7, 0.04, x + s * 0.03, 0.62, 0.4, TRIM);
        g.box(0.58, 0.24, 1.05, x + s * 0.02, 0.12, 0.32, BLK2); g.cone(0.16, 0.4, 4, x + s * 0.02, 0.12, 0.98, BLK2, { r: [1.57, 0.78, 0] });
        g.box(0.64, 0.14, 0.6, x + s * 0.04, 1.7, 0.0, PLATE);
      }));
    }
    // --- cape
    c.part(cape, c.G('cape', (g) => {
      g.grad = 0.55;
      const pts = [[-1.0, 0], [1.0, 0], [1.25, -1.0], [1.15, -2.0], [0.95, -2.7], [0.65, -2.2], [0.4, -3.1], [0.1, -2.5], [-0.2, -3.0], [-0.55, -2.4], [-0.85, -3.0], [-1.1, -2.2], [-1.25, -1.0]];
      g.poly(pts, 0.06, 0, 3.75, -0.62, CAPE, { r: [0.07, 0, 0] });
      g.poly([[-0.8, 0], [0.8, 0], [0.8, -2.0], [0.4, -2.5], [0, -1.9], [-0.4, -2.4], [-0.8, -1.9]], 0.05, 0, 3.7, -0.66, CAPE2, { r: [0.07, 0, 0] });
      g.box(2.4, 0.18, 0.2, 0, 3.72, -0.55, TRIM);
    }));
    c.gl(cape, c.G('capeGlow', (g) => {
      g.grad = 0; g.jit = 0.1;
      const pts = [[-1.25, -1.0], [-1.1, -2.2], [-0.85, -3.0], [-0.55, -2.4], [-0.2, -3.0], [0.1, -2.5], [0.4, -3.1], [0.65, -2.2], [0.95, -2.7], [1.15, -2.0], [1.25, -1.0]];
      for (let i = 0; i < pts.length - 1; i++) g.bone([pts[i][0], 3.75 + pts[i][1], -0.58], [pts[i + 1][0], 3.75 + pts[i + 1][1], -0.58], 0.035, 0.035, i % 2 ? 0xff7a40 : 0xffb070, { seg: 3 });
    }), 2);
    c.anchor(head, [0, 4.4, 0.55], 'head'); c.anchor(torso, [0, 3.0, 0.8], 'chest'); c.anchor(flame, [0, 5.0, 0], 'weapon_tip');
    c.anchor(armR, [H[0], H[1], H[2]], 'hand_r'); c.anchor(armL, [1.42, 2.3, 0.48], 'hand_l');
    // blade tip anchor lives on the sword joint (local coordinates relative to joint origin)
    const tip = new THREE.Object3D(); tip.position.set(0, -0.62 * 3.7, 0.78 * 3.7); sword.add(tip); c.attach.weapon_tip = tip;
    const rig = { torso, head, flame, armR, armL, sword, legL, legR, cape, chest, pauld, hollow, cracks, hollowGlow, phase: 1 };
    return rig;
  },
  extend(m, c, rig) {
    m.phase = 1;
    const apply = () => {
      const p = m.phase;
      rig.chest.visible = p < 3; rig.hollow.visible = p >= 3;
      rig.cracks.visible = p === 2; rig.hollowGlow.visible = p >= 3;
      rig.cape.visible = p < 3;
    };
    m.setPhase = (n) => { m.phase = Math.max(1, Math.min(3, n | 0)); apply(); };
    apply();
  },
  tick(r, a, c) {
    const { torso, head, flame, armR, armL, sword, legL, legR, cape } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const phase = c.m.phase;
    const wd = a.wd, sk = a.sk, ca = a.cast, sp = a.sp;
    const sw = a.sw * w * f;
    // legs
    legL.rotation.x = sw * 0.34 - 0.25 * sk + 0.15 * sp; legR.rotation.x = -sw * 0.34 + 0.3 * sk + 0.15 * sp;
    P(legL, 0, Math.max(0, -sw) * 0.14, 0); P(legR, 0, Math.max(0, sw) * 0.14, 0);
    // torso
    P(torso, 0, -Math.abs(a.cw) * 0.07 * w * f + Math.sin(t * 0.9) * 0.02 - 0.28 * sk - 0.75 * sp - 0.09 * wd, 0.4 * sk + 0.35 * sp);
    torso.rotation.set(0.02 + 0.04 * w - 0.22 * wd + 0.4 * sk + 0.5 * sp - 0.1 * ca, -0.4 * a.u + 0.0 + Math.sin(ph) * 0.1 * w * f + Math.sin(t * 0.4) * 0.03, Math.sin(ph) * 0.03 * w * f);
    legL.scale.y = legR.scale.y = 1 - 0.1 * sp;
    // sword arm
    const aSwing = a.u < 0 ? lerp(-0.2, -2.9, -a.u) : lerp(-0.2, 0.25, a.u);
    const tr = Math.sin(t * 35) * 0.012 * a.wi * a.wind;
    armR.rotation.set(aSwing * (1 - sp) - 1.45 * sp + Math.sin(t * 0.9) * 0.02 - sw * 0.3 + tr, 0.1 * a.u * 0 - 0.2 * sp, -0.05 - 0.28 * wd + 0.25 * sk - 1.1 * ca);
    sword.rotation.set(2.25 * sp + 0.15 * wd * 0 + Math.sin(t * 1.2) * 0.02 + 0.0, 0, 0.0 + 1.1 * ca);
    // left arm
    armL.rotation.set(-0.15 + sw * 0.3 - 0.55 * wd + 0.9 * sk - 0.5 * ca - 0.9 * sp, 0.0, 0.06 + 0.15 * wd + 1.3 * ca + 0.35 * sp);
    head.rotation.set(0.05 - 0.15 * wd + 0.1 * sk - 0.3 * ca - 0.35 * sp + Math.sin(t * 0.5) * 0.02, Math.sin(t * 0.35) * 0.08 + a.stun * Math.sin(t * 2.5) * 0.3, a.stun * 0.25 * Math.sin(t * 2));
    // cape
    cape.rotation.set(0.1 + 0.25 * w + Math.sin(t * 1.3) * 0.05 + 0.2 * sk - 0.1 * wd, 0, Math.sin(t * 0.9) * 0.04 + Math.sin(ph) * 0.05 * w);
    cape.scale.set(1, phase === 2 ? 0.5 : 1, 1);
    // glow driving
    const pf = phase === 1 ? 1.3 : phase === 2 ? 1.7 : 2.8;
    const fl = 1 + 0.08 * Math.sin(t * 9) + 0.06 * Math.sin(t * 15 + 1);
    let fs = pf * (fl + 0.5 * ca + 0.35 * a.kick * (ca + sp) + 0.3 * wd * a.wi);
    c.glow.color.setScalar(1 + (phase - 1) * 0.35 + 0.5 * wd * a.wi + 0.5 * ca + 0.3 * Math.sin(t * 2.2));
    c.m.getGlow2().color.setScalar(1.05 + 0.5 * ca + 0.7 * (phase - 1) + 0.3 * Math.sin(t * 7));
    c.m.getGlowA().color.setScalar(0.3 + 0.12 * Math.sin(t * 1.7) + 1.4 * wd * a.wi + 1.2 * sk + 0.8 * sp + 0.25 * (phase - 1));
    // ---- death: kneel, flame gone, collapse forward
    const d = a.die;
    if (d > 0.001) {
      const k = smooth(d / 0.5), col = smooth((d - 0.55) / 0.45);
      P(torso, 0, -1.05 * k, 0.15 * k);
      legL.scale.y = legR.scale.y = 1 - 0.5 * k; legL.rotation.x = -0.3 * k; legR.rotation.x = -0.1 * k;
      torso.rotation.x = 0.5 * k; head.rotation.x = 0.55 * k + 0.4 * col;
      armR.rotation.set(0.1 + 0.2 * k, 0, -0.1); sword.rotation.set(0, 0, 0);
      armL.rotation.set(0.3 * k, 0, 0.2);
      fs *= 1 - smooth(d * 2.2);
      c.glow.color.setScalar(Math.max(0.05, (1 - smooth((d - 0.3) / 0.5)) * 1.2));
      c.m.getGlowA().color.setScalar(Math.max(0, 0.4 * (1 - d * 2)));
      const fx = c.fx;
      fx.rotation.x = 1.5 * col; fx.position.y += 0.55 * col + 0.3 * col; fx.position.z += 1.0 * col;
    }
    flame.scale.set(fs * (1 + 0.1 * Math.sin(t * 11)), Math.max(0.0001, fs * (1 + 0.15 * Math.sin(t * 13 + 2))), fs * (1 + 0.1 * Math.sin(t * 9)));
    flame.rotation.y = t * 0.6;
    flame.visible = fs > 0.03;
  },
};

// ---------------------------------------------------------------- unlit sentry
const unlitSentry = {
  id: 'unlit_sentry', name: 'Unlit Sentry', radius: 0.55, height: 2.0, flying: false, family: 'construct', stride: 2.3, flinch: 0.8, die: 'none', dieDur: 0.9, riseDur: 1.3, sinkDepth: 0,
  build(c) {
    const ST = 0x717a92, ST2 = 0x4c5266, DK = 0x252835, RUST = 0x7a6050, BLUE = 0x4a72ff, BLUE2 = 0x2440c8;
    const torso = c.joint(c.fx, [0, 1.05, 0]);
    const head = c.joint(torso, [0, 1.62, 0]);
    const armL = c.joint(torso, [0.42, 1.55, 0]), armR = c.joint(torso, [-0.42, 1.55, 0]);
    const pole = c.joint(armR, [-0.5, 1.0, 0.3]);
    const legL = c.joint(c.fx, [0.2, 1.0, 0]), legR = c.joint(c.fx, [-0.2, 1.0, 0]);
    c.part(torso, c.G('torso', (g) => {
      g.box(0.62, 0.3, 0.42, 0, 1.1, 0, ST2);
      g.box(0.7, 0.6, 0.46, 0, 1.45, 0, ST); g.box(0.26, 0.42, 0.04, 0, 1.45, 0.24, DK);          // chest gap
      g.box(0.1, 0.5, 0.1, 0.28, 1.45, 0.22, ST2, { r: [0, 0, 0.1] }); g.box(0.1, 0.5, 0.1, -0.28, 1.45, 0.22, ST2, { r: [0, 0, -0.1] });
      g.cyl(0.24, 0.3, 0.2, 8, 0, 1.78, 0, ST2);
      g.box(0.6, 0.12, 0.44, 0, 0.92, 0, DK);
      for (const s of [-1, 1]) { g.sph(0.2, 0.14, 0.22, s * 0.47, 1.75, 0, ST, { seg: [6, 4] }); g.sph(0.22, 0.09, 0.24, s * 0.48, 1.62, 0, ST2, { seg: [6, 4] }); g.cone(0.05, 0.28, 4, s * 0.5, 1.95, 0, DK, { r: [0, 0, -s * 0.4] }); }
      for (let i = -2; i <= 2; i++) g.box(0.16, 0.4, 0.04, i * 0.16, 0.78, 0.2, i % 2 ? ST : ST2, { r: [0.12, 0, 0] });
      g.box(0.18, 0.24, 0.02, -0.15, 1.5, -0.24, RUST); g.box(0.2, 0.1, 0.02, 0.1, 1.2, 0.24, RUST);
    }));
    c.gl(torso, c.G('chestflame', (g) => {
      g.grad = 0; g.jit = 0.12;
      g.cone(0.14, 0.5, 5, 0, 1.4, 0.17, BLUE); g.cone(0.08, 0.36, 4, 0.1, 1.34, 0.18, 0x6a8aff); g.cone(0.09, 0.3, 4, -0.1, 1.34, 0.18, BLUE2);
      g.sph(0.06, 0.06, 0.04, 0, 1.6, 0.2, 0xa8c0ff, { seg: [4, 3] });
    }));
    c.part(head, c.G('head', (g) => {
      g.cyl(0.19, 0.21, 0.4, 8, 0, 1.92, 0, ST); g.sph(0.2, 0.12, 0.2, 0, 2.12, 0, ST, { seg: [8, 4] });
      g.box(0.42, 0.18, 0.08, 0, 1.92, 0.19, DK);           // visor cavity
      g.box(0.04, 0.4, 0.08, 0, 1.92, 0.2, ST2);
      g.box(0.4, 0.04, 0.06, 0, 2.02, 0.2, ST2);
      g.cone(0.05, 0.3, 4, 0, 2.28, -0.05, RUST, { r: [-0.4, 0, 0] });
      g.cyl(0.14, 0.17, 0.1, 6, 0, 1.68, 0, ST2);
    }));
    c.gl(head, c.G('visor', (g) => { g.grad = 0; g.jit = 0.1; g.cone(0.08, 0.3, 4, -0.09, 1.9, 0.18, BLUE); g.cone(0.08, 0.3, 4, 0.09, 1.9, 0.18, BLUE); g.box(0.34, 0.07, 0.04, 0, 1.92, 0.19, BLUE2); g.sph(0.04, 0.04, 0.03, 0.0, 1.95, 0.2, 0xb8ccff, { seg: [4, 3] }); }));
    c.part(armR, c.G('armR', (g) => {
      const sh = [-0.42, 1.62, 0], el = [-0.5, 1.28, 0.12], hd = [-0.5, 1.0, 0.3];
      g.bone(sh, el, 0.08, 0.07, ST2); g.sph(0.09, 0.09, 0.09, el[0], el[1], el[2], ST); g.bone(el, hd, 0.075, 0.07, ST); g.box(0.12, 0.13, 0.13, hd[0], hd[1] - 0.04, hd[2], DK);
    }));
    c.part(pole, c.G('halberd', (g) => {
      const x = -0.5, z = 0.3;
      g.bone([x, 0.0, z], [x, 2.35, z], 0.035, 0.03, 0x4a3a2c);
      g.box(0.07, 0.07, 0.07, x, 1.0, z, DK);
      // axe blade + spike + hook
      g.box(0.04, 0.38, 0.4, x, 2.2, z + 0.2, ST, { r: [0, 0, 0] }); g.cone(0.14, 0.36, 4, x, 2.22, z + 0.5, ST, { r: [1.57, 0, 0], s: [0.3, 1, 1.0] });
      g.cone(0.04, 0.4, 4, x, 2.65, z, ST); g.cone(0.03, 0.2, 3, x, 2.28, z - 0.18, ST2, { r: [-1.57, 0, 0] });
      g.cyl(0.05, 0.05, 0.12, 5, x, 2.1, z, DK);
      g.box(0.02, 0.2, 0.02, x, 2.15, z + 0.18, 0x20242e);
    }));
    c.part(armL, c.G('armL', (g) => {
      const sh = [0.42, 1.62, 0], el = [0.5, 1.28, 0.1], hd = [0.5, 1.0, 0.25];
      g.bone(sh, el, 0.08, 0.07, ST2); g.sph(0.09, 0.09, 0.09, el[0], el[1], el[2], ST); g.bone(el, hd, 0.075, 0.07, ST); g.box(0.12, 0.13, 0.13, hd[0], hd[1] - 0.04, hd[2], DK);
      for (let i = -1; i <= 1; i++) g.bone([hd[0] + i * 0.03, hd[1] - 0.08, hd[2]], [hd[0] + i * 0.04, hd[1] - 0.2, hd[2] + 0.06], 0.014, 0.01, DK, { seg: 3 });
    }));
    for (const [leg, s] of [[legL, 1], [legR, -1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.2;
        g.bone([x, 1.0, 0], [x, 0.58, 0.04], 0.12, 0.1, ST); g.sph(0.11, 0.11, 0.11, x, 0.56, 0.06, ST2);
        g.bone([x, 0.56, 0.05], [x, 0.1, 0.02], 0.1, 0.09, ST2); g.box(0.18, 0.12, 0.34, x, 0.06, 0.1, ST);
        g.box(0.12, 0.2, 0.03, x, 0.35, 0.1, RUST);
      }));
    }
    c.anchor(head, [0, 1.95, 0.25], 'head'); c.anchor(torso, [0, 1.45, 0.3], 'chest'); c.anchor(pole, [-0.5, 2.65, 0.3], 'weapon_tip');
    c.anchor(armR, [-0.5, 1.0, 0.3], 'hand_r'); c.anchor(armL, [0.5, 1.0, 0.25], 'hand_l');
    // scatter targets for the assembling "rise"
    const rnd = mulberry32(33);
    const sc = {};
    for (const [nm, j] of [['legL', legL], ['legR', legR], ['torso', torso], ['armL', armL], ['armR', armR], ['head', head], ['pole', pole]]) sc[nm] = { j, dx: (rnd() - 0.5) * 1.6, dy: -1.4 - rnd() * 1.4, dz: (rnd() - 0.5) * 1.6, rx: (rnd() - 0.5) * 3, ry: (rnd() - 0.5) * 3, rz: (rnd() - 0.5) * 3 };
    return { torso, head, armL, armR, pole, legL, legR, sc };
  },
  tick(r, a, c) {
    const { torso, head, armL, armR, pole, legL, legR, sc } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.7, a.sp * 0.6), sk = a.sk;
    const sw = a.sw * w * f;
    for (const k in sc) P(sc[k].j, 0, 0, 0);
    // stiff march
    legL.rotation.set(sw * 0.5, 0, 0); legR.rotation.set(-sw * 0.5, 0, 0);
    P(legL, 0, Math.max(0, -sw) * 0.1, 0); P(legR, 0, Math.max(0, sw) * 0.1, 0);
    P(torso, 0, -Math.abs(a.cw) * 0.03 * w * f + Math.sin(t * 1.3) * 0.006, 0.2 * sk);
    torso.rotation.set(0.02 - 0.15 * wd + 0.35 * sk, Math.sin(ph) * 0.12 * w * f + (-0.15 * wd), 0);
    const aSwing = a.u < 0 ? lerp(-0.25, -1.65, -a.u) : lerp(-0.25, -1.0, a.u);
    armR.rotation.set(aSwing + Math.sin(ph + 3) * 0.1 * w * f, -0.1 * wd, -0.05);
    armL.rotation.set(-0.15 - sw * 0.5 - 0.5 * wd + 0.6 * sk, 0, 0.05);
    const tilt = a.u < 0 ? lerp(0.0, -0.75, -a.u) : lerp(0.0, 1.9, a.u);
    pole.rotation.set(-armR.rotation.x + tilt + Math.sin(ph) * 0.05 * w, 0, 0);
    head.rotation.set(-0.12 * wd + 0.15 * sk, Math.sin(t * 0.4) * 0.12 + a.stun * Math.sin(t * 4) * 0.3, a.stun * 0.2 * Math.sin(t * 3));
    c.glow.color.setScalar(0.9 + 0.2 * Math.sin(t * 6) + 0.8 * wd * a.wi + 0.8 * sk);
    // dying: parts clatter apart
    const d = a.dieE;
    if (d > 0.001) {
      for (const k in sc) { const s = sc[k]; const q = smooth(d * 1.3); s.j.position.x += s.dx * 0.3 * q; s.j.position.z += s.dz * 0.3 * q; s.j.position.y -= 0.0; s.j.rotation.z += s.rz * 0.25 * q; }
      c.fx.position.y -= d * 0.0; c.fx.scale.y = 1 - 0.18 * d; c.glow.color.setScalar(Math.max(0, 1 - d * 1.5));
      torso.rotation.x += 0.4 * d; head.rotation.x += 0.5 * d;
      legL.rotation.x += 0.3 * d; legR.rotation.x += -0.3 * d;
    }
    // assembling out of the ground
    if (a.anim === 'rise') {
      const R = a.rise;
      const order = { legL: 0.0, legR: 0.05, torso: 0.25, armL: 0.45, armR: 0.5, pole: 0.55, head: 0.65 };
      for (const k in sc) {
        const s = sc[k];
        const pr = smooth((R * 1.5 - order[k]) / 0.55);
        const q = 1 - pr;
        s.j.position.x += s.dx * q; s.j.position.y += s.dy * q; s.j.position.z += s.dz * q;
        s.j.rotation.x += s.rx * q; s.j.rotation.y += s.ry * q; s.j.rotation.z += s.rz * q;
      }
      c.glow.color.setScalar(R * R);
    }
  },
};

// ---------------------------------------------------------------- shade
const shade = {
  id: 'shade', name: 'Shade', radius: 0.4, height: 1.0, flying: false, hover: 0.3, family: 'spirit', stride: 1.4, flinch: 1.6, die: 'shrink', dieDur: 0.45,
  build(c) {
    const BODY = 0x2c2046, EDGE = 0x5a4590, WISP = 0x3a2a60;
    const body = c.joint(c.fx, [0, 0.55, 0]);
    const arms = c.joint(body, [0, 0.62, 0.05]);
    const tails = c.joint(body, [0, 0.4, -0.1]);
    c.part(body, c.G('body', (g) => {
      g.sph(0.19, 0.2, 0.18, 0, 0.7, 0.02, BODY, { seg: [8, 5] });
      g.lathe([[0.001, 0.0], [0.07, 0.04], [0.14, 0.16], [0.18, 0.3], [0.16, 0.4]], 7, 0, 0.3, 0, BODY);
      for (const s of [-1, 1]) {
        g.cone(0.07, 0.34, 4, s * 0.13, 0.98, -0.02, EDGE, { r: [-0.2, 0, -s * 0.5] });
        g.cone(0.05, 0.22, 4, s * 0.19, 0.72, 0.0, EDGE, { r: [0, 0, -s * 1.4] });
      }
      g.cone(0.06, 0.12, 3, 0, 0.58, 0.14, 0x0a0710, { r: [Math.PI / 2, 0, 0] });
    }));
    c.gl(body, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.sph(0.06, 0.085, 0.03, s * 0.085, 0.73, 0.18, 0xffffff, { seg: [6, 4], r: [0, 0, s * 0.3] }); g.box(0.1, 0.018, 0.03, 0, 0.6, 0.18, 0xd8d0ff); }));
    c.part(arms, c.G('arms', (g) => {
      for (const s of [-1, 1]) {
        g.bone([s * 0.14, 0.64, 0.04], [s * 0.2, 0.5, 0.16], 0.04, 0.03, BODY, { seg: 4 }); g.bone([s * 0.2, 0.5, 0.16], [s * 0.16, 0.44, 0.3], 0.03, 0.02, BODY, { seg: 4 });
        for (const t of [-1, 0, 1]) g.cone(0.008, 0.08, 3, s * 0.16 + t * 0.02, 0.43, 0.34, EDGE, { r: [1.5, 0, 0] });
      }
    }));
    c.part(tails, c.G('tails', (g) => {
      const rnd = mulberry32(6);
      for (let i = 0; i < 6; i++) {
        const an = (i - 2.5) * 0.45;
        g.cone(0.07, 0.5 + rnd() * 0.3, 3, Math.sin(an) * 0.14, 0.2 - rnd() * 0.05, -0.1 - Math.abs(an) * 0.05, i % 2 ? WISP : BODY, { r: [-0.5 - rnd() * 0.3, 0, an * 0.5] });
      }
    }));
    c.anchor(body, [0, 0.75, 0.2], 'head'); c.anchor(body, [0, 0.6, 0.1], 'chest'); c.anchor(arms, [0, 0.44, 0.34], 'weapon_tip');
    return { body, arms, tails };
  },
  tick(r, a, c) {
    const { body, arms, tails } = r;
    const t = a.t + a.idp * 4, w = a.walk;
    const wd = Math.max(a.wd, a.cast, a.sp * 0.5), sk = a.sk;
    // flitting: quick lateral jitter and bobbing
    const fl = Math.sin(t * 7.3) * 0.05 + Math.sin(t * 11.1) * 0.03;
    P(body, fl * (1 + w), Math.sin(t * 3.1) * 0.07 + 0.1 + Math.abs(Math.sin(a.ph)) * 0.05 * w - 0.08 * wd, 0.7 * sk - 0.1 * wd);
    body.rotation.set(0.3 * w + 0.5 * sk - 0.2 * wd, Math.sin(t * 2.2) * 0.2, Math.sin(t * 5.3) * 0.12 + a.stun * Math.sin(t * 5) * 0.3);
    arms.rotation.set(-0.3 * wd - 0.9 * sk + Math.sin(t * 3) * 0.1, 0, 0);
    tails.rotation.set(-0.5 * w - 0.3 * sk + Math.sin(t * 4.2) * 0.2, Math.sin(t * 3.3) * 0.25, Math.sin(t * 2.7) * 0.15);
    tails.scale.set(1, 1 + 0.2 * w + 0.15 * Math.sin(t * 5), 1);
    c.glow.color.setScalar(1 + 0.4 * wd + 0.5 * sk);
  },
};

export const bossAndAdds = [orvane, unlitSentry, shade];
