// Cinder Vaults monsters: ember_imp, cinder_hound, ash_sentinel, slag_spitter, lampless_priest, cinder_wraith
import { P } from './core.js';
import { sat, smooth, lerp, mulberry32 } from './kit.js';
import { buildCanine, tickCanine } from './canine.js';

const EMBER = 0xff7a20, EMBER2 = 0xffb040;
function crack(g, pts, r, col) { for (let i = 0; i < pts.length - 1; i++) g.bone(pts[i], pts[i + 1], r, r, col, { seg: 3, g: 0, j: 0 }); }

// ---------------------------------------------------------------- ember imp
const emberImp = {
  id: 'ember_imp', name: 'Ember Imp', radius: 0.4, height: 1.2, flying: true, hover: 0.55, family: 'demon', stride: 1.0, flinch: 1.5, die: 'drop',
  build(c) {
    const RED = 0x7a2418, DRED = 0x3a1214, BLK = 0x1c1012, BELLY = 0x9a3a20, WING = 0x4a1418, BONE = 0x2a1014;
    const body = c.joint(c.fx, [0, 0.85, 0]);
    const head = c.joint(body, [0, 1.05, 0.03]);
    const arms = c.joint(body, [0, 0.98, 0.02]);
    const wingL = c.joint(body, [0.1, 1.0, -0.06]), wingR = c.joint(body, [0.1, 1.0, -0.06]);
    wingR.position.x = -0.1; wingR.userData.rx = -0.1; wingR.scale.x = -1;
    const fire = c.joint(body, [0, 0.98, 0.5]);
    c.part(body, c.G('body', (g) => {
      g.sph(0.16, 0.21, 0.14, 0, 0.88, 0, RED);
      g.sph(0.13, 0.15, 0.1, 0, 0.84, 0.05, BELLY, { j: 0.04 });
      g.sph(0.12, 0.1, 0.12, 0, 0.68, -0.02, DRED);
      for (const s of [-1, 1]) {
        g.bone([s * 0.07, 0.68, 0], [s * 0.1, 0.5, 0.08], 0.04, 0.03, DRED, { seg: 4 }); g.bone([s * 0.1, 0.5, 0.08], [s * 0.1, 0.36, 0.0], 0.03, 0.02, DRED, { seg: 4 });
        for (const t of [-1, 1]) g.cone(0.008, 0.05, 3, s * 0.1 + t * 0.015, 0.34, 0.0, BLK, { r: [Math.PI, 0, 0] });
      }
      g.bone([0, 0.66, -0.06], [0, 0.5, -0.24], 0.03, 0.022, DRED, { seg: 4 }); g.bone([0, 0.5, -0.24], [0.02, 0.38, -0.2], 0.022, 0.012, DRED, { seg: 4 });
      g.poly([[0, 0.07], [0.06, 0], [0, -0.07], [-0.06, 0]], 0.012, 0.02, 0.36, -0.2, BLK, { r: [0.2, 0, 0] });
      for (let i = 0; i < 4; i++) g.cone(0.025, 0.07, 3, 0, 0.98 - i * 0.04, -0.14 - i * 0.005, BLK, { r: [-1.2, 0, 0] });
    }));
    c.gl(body, c.G('core', (g) => { g.grad = 0; g.jit = 0; g.sph(0.065, 0.075, 0.04, 0, 0.85, 0.125, EMBER2, { seg: [6, 4] }); g.sph(0.1, 0.11, 0.05, 0, 0.85, 0.105, EMBER, { seg: [6, 4] }); }));
    c.part(head, c.G('head', (g) => {
      g.sph(0.14, 0.13, 0.13, 0, 1.13, 0.04, RED);
      g.sph(0.07, 0.05, 0.08, 0, 1.08, 0.15, DRED);
      for (const s of [-1, 1]) {
        g.bone([s * 0.07, 1.22, 0.0], [s * 0.14, 1.34, -0.06], 0.035, 0.02, BLK, { seg: 4 }); g.bone([s * 0.14, 1.34, -0.06], [s * 0.1, 1.46, -0.04], 0.02, 0.006, BLK, { seg: 4 });
        g.cone(0.045, 0.2, 3, s * 0.17, 1.14, 0.0, DRED, { r: [0, 0, -s * 1.4] });
      }
      g.box(0.1, 0.018, 0.02, 0, 1.06, 0.2, 0x100808);
      for (let i = 0; i < 4; i++) g.cone(0.008, 0.03, 3, -0.036 + i * 0.024, 1.075, 0.205, 0xf0e6d0, { r: [Math.PI, 0, 0], j: 0 });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.055, 0.025, 0.02, s * 0.065, 1.16, 0.16, 0xffe060, { r: [0, 0, s * 0.45] }); }));
    c.part(arms, c.G('arms', (g) => {
      for (const s of [-1, 1]) {
        g.bone([s * 0.15, 0.98, 0.0], [s * 0.23, 0.88, 0.1], 0.04, 0.032, RED, { seg: 4 }); g.bone([s * 0.23, 0.88, 0.1], [s * 0.05, 0.94, 0.32], 0.032, 0.026, RED, { seg: 4 });
        g.sph(0.035, 0.03, 0.04, s * 0.04, 0.94, 0.34, DRED, { seg: [5, 4] });
        for (const t of [-1, 0, 1]) g.cone(0.007, 0.05, 3, s * 0.04 + t * 0.014, 0.95, 0.39, BLK, { r: [Math.PI / 2, 0, 0] });
      }
    }));
    const wingGeo = c.G('wing', (g) => {
      const mem = [[0, 0.1], [0.3, 0.3], [0.78, 0.26], [0.66, 0.02], [0.72, -0.2], [0.48, -0.08], [0.42, -0.34], [0.22, -0.12], [0, -0.1]];
      g.poly(mem, 0.012, 0.1, 1.0, -0.06, WING, { r: [Math.PI / 2, 0, 0], g: 0.2 });
      g.bone([0.1, 1.0, 0.04], [0.42, 1.0, 0.2], 0.022, 0.016, BLK, { seg: 3 }); g.bone([0.42, 1.0, 0.2], [0.88, 1.0, 0.2], 0.016, 0.008, BLK, { seg: 3 });
      g.bone([0.42, 1.0, 0.2], [0.82, 1.0, -0.1], 0.012, 0.007, BLK, { seg: 3 }); g.bone([0.42, 1.0, 0.2], [0.55, 1.0, -0.4], 0.012, 0.007, BLK, { seg: 3 });
    });
    c.part(wingL, wingGeo); c.part(wingR, wingGeo);
    c.gl(fire, c.G('fireball', (g) => {
      g.grad = 0; g.jit = 0.12;
      g.ico(0.12, 0, 0.98, 0.5, EMBER, { d: 1 }); g.ico(0.075, 0, 0.98, 0.5, 0xffe070, { d: 1 });
      for (let i = 0; i < 5; i++) { const an = i * 1.26; g.cone(0.04, 0.15, 4, Math.cos(an) * 0.1, 0.98 + Math.sin(an) * 0.1, 0.45, 0xff5a10, { r: [0, 0, an + 1.57 * 0 - 1.57] }); }
    }));
    c.anchor(head, [0, 1.15, 0.2], 'head'); c.anchor(body, [0, 0.86, 0.1], 'chest'); c.anchor(fire, [0, 0.98, 0.5], 'weapon_tip');
    c.anchor(arms, [0.05, 0.94, 0.34], 'hand_l'); c.anchor(arms, [-0.05, 0.94, 0.34], 'hand_r');
    return { body, head, arms, wingL, wingR, fire };
  },
  tick(r, a, c) {
    const { body, head, arms, wingL, wingR, fire } = r;
    const t = a.t + a.idp, w = a.walk;
    const wd = Math.max(a.wd, a.cast, a.sp * 0.6), sk = a.sk;
    a.fp = ((a.fp || 0) + a.dt * (10 + 5 * w + 4 * wd)) % (Math.PI * 2);
    const fl = Math.sin(a.fp);
    const dv = a.dieE;
    const ang = (0.2 + 0.7 * fl * (1 - 0.3 * wd)) * (1 - dv) + 1.2 * dv;
    wingL.rotation.z = ang; wingR.rotation.z = -ang;
    wingL.rotation.y = -0.2 * fl; wingR.rotation.y = 0.2 * fl;
    P(body, 0, Math.sin(t * 2.2) * 0.07 + fl * 0.035, 0.25 * sk - 0.05 * wd);
    body.rotation.set(0.18 * w + 0.3 * sk - 0.12 * wd, Math.sin(t * 0.8) * 0.12, Math.sin(t * 1.4) * 0.05 + a.stun * Math.sin(t * 5) * 0.2);
    head.rotation.set(-0.1 * wd + 0.1 * sk + Math.sin(t * 1.5) * 0.04, a.stun * Math.sin(t * 4) * 0.4, 0);
    arms.rotation.set(-0.45 * wd - 0.0 + 0.55 * sk + Math.sin(t * 3) * 0.04, 0, 0);
    P(arms, 0, 0.04 * wd, 0.12 * sk);
    // fireball charging between the hands
    const fs = Math.max(0.001, (0.15 + 0.95 * a.wind * (0.6 + 0.4 * a.wi)) * (1 - Math.min(1, sk * 1.6)));
    fire.scale.setScalar(fs); fire.visible = fs > 0.05;
    fire.rotation.set(t * 4, t * 3, 0);
    P(fire, 0, 0.04 * wd, 0.0);
    c.glow.color.setScalar(1 + 0.7 * wd * (0.6 + 0.4 * Math.sin(t * 20)));
  },
};

// ---------------------------------------------------------------- cinder hound
const cinderHound = {
  id: 'cinder_hound', name: 'Cinder Hound', radius: 0.6, height: 1.1, flying: false, family: 'beast', stride: 2.0, flinch: 1.0, die: 'fall', variants: 2,
  build(c) {
    const CR = 0xff7a18, CR2 = 0xffc040;
    return buildCanine(c, {
      S: 1.24, fur: 0x2a2428, dark: 0x16121a, light: 0x3a3036, eye: 0xffa030, ears: 'point', bristles: 5, glowBodyMat: 0,
      bodyExtra(g, S) {
        for (let i = 0; i < 5; i++) { g.cone(0.05, 0.14, 4, 0.0, 0.8, 0.32 - i * 0.15, 0x16121a, { r: [-0.4, 0, 0] }); }
        for (const s of [-1, 1]) g.cone(0.03, 0.12, 3, s * 0.1, 0.86, 0.4, 0x16121a, { r: [0.6, 0, -s * 0.6] });
      },
      glowBody(g) {
        for (const s of [-1, 1]) {
          crack(g, [[s * 0.2, 0.72, 0.34], [s * 0.215, 0.66, 0.26], [s * 0.205, 0.68, 0.14], [s * 0.22, 0.6, 0.05], [s * 0.2, 0.63, -0.08], [s * 0.215, 0.55, -0.18], [s * 0.19, 0.5, -0.3]], 0.011, CR);
          crack(g, [[s * 0.215, 0.62, 0.2], [s * 0.23, 0.55, 0.22], [s * 0.22, 0.5, 0.3]], 0.008, CR2);
          crack(g, [[s * 0.19, 0.74, -0.18], [s * 0.2, 0.68, -0.26], [s * 0.17, 0.62, -0.34]], 0.009, CR);
        }
        crack(g, [[0.0, 0.795, 0.3], [0.03, 0.79, 0.15], [-0.03, 0.785, 0.0], [0.02, 0.77, -0.14], [-0.02, 0.74, -0.28]], 0.012, CR2);
        crack(g, [[0.02, 0.68, 0.42], [0.0, 0.76, 0.4], [-0.03, 0.8, 0.34]], 0.01, CR);
      },
      glowTail(g) {
        g.cone(0.07, 0.22, 5, 0, 0.3, -0.95, CR, { r: [-2.6, 0, 0] }); g.cone(0.04, 0.14, 4, 0, 0.33, -0.97, CR2, { r: [-2.6, 0, 0] });
        for (let i = 0; i < 5; i++) g.ico(0.018 + (i % 2) * 0.01, Math.sin(i * 2.1) * 0.07, 0.4 - i * 0.03, -1.05 - i * 0.1, i % 2 ? CR : CR2, { d: 0 });
      },
      headGlow(g) { for (const s of [-1, 1]) crack(g, [[s * 0.06, 0.82, 0.62], [s * 0.04, 0.78, 0.7], [s * 0.05, 0.74, 0.77]], 0.006, CR); },
    });
  },
  tick(r, a, c) {
    tickCanine(r, a, c);
    const t = a.t, wd = Math.max(a.wd, a.cast * 0.5);
    c.glow.color.setScalar(1 + 0.2 * Math.sin(t * 4) + 1.3 * wd * (0.7 + 0.3 * Math.sin(t * 25)) + 0.5 * a.sk);
  },
};

// ---------------------------------------------------------------- ash sentinel
const ashSentinel = {
  id: 'ash_sentinel', name: 'Ash Sentinel', radius: 1.4, height: 4.0, flying: false, family: 'construct', stride: 0.9, flinch: 0.15, die: 'fall', dieDur: 1.3, fallLift: 0.8,
  build(c) {
    const B1 = 0x3e3b49, B2 = 0x55526a, ASH = 0x8e8c9c, ASH2 = 0x6f6d80, DK = 0x24222c;
    const torso = c.joint(c.fx, [0, 2.0, 0]);
    const head = c.joint(torso, [0, 3.5, 0.15]);
    const armL = c.joint(torso, [1.35, 3.25, 0]), armR = c.joint(torso, [-1.35, 3.25, 0]);
    const legL = c.joint(c.fx, [0.6, 1.9, 0]), legR = c.joint(c.fx, [-0.6, 1.9, 0]);
    c.part(torso, c.G('torso', (g) => {
      g.box(1.5, 1.0, 1.0, 0, 2.2, 0, B1);                                    // pelvis block
      g.box(1.9, 1.5, 1.3, 0, 3.0, 0.02, B2);                                  // chest slab
      g.box(1.5, 0.35, 1.0, 0, 3.85, -0.05, B1);                               // upper back slab
      g.box(1.0, 0.7, 0.9, 0, 3.5, -0.55, ASH2, { r: [0.2, 0, 0] });         // back hump
      g.cyl(0.2, 0.26, 0.9, 6, -0.55, 4.2, -0.6, DK);                           // chimney
      g.cyl(0.26, 0.2, 0.1, 6, -0.55, 4.7, -0.6, B2);
      // chest furnace frame
      g.box(1.1, 1.0, 0.1, 0, 3.0, 0.7, DK); g.box(0.12, 1.0, 0.16, -0.28, 3.0, 0.72, B2); g.box(0.12, 1.0, 0.16, 0.0, 3.0, 0.72, B2); g.box(0.12, 1.0, 0.16, 0.28, 3.0, 0.72, B2);
      g.box(1.2, 0.12, 0.2, 0, 3.55, 0.72, B2); g.box(1.2, 0.12, 0.2, 0, 2.48, 0.72, B2);
      for (const s of [-1, 1]) {
        g.box(1.0, 0.6, 1.1, s * 1.25, 3.55, 0, B2, { r: [0, 0, -s * 0.12] });  // shoulder slab
        g.box(0.5, 0.4, 0.8, s * 1.5, 3.9, 0.0, ASH2, { r: [0, 0, -s * 0.3] });
        g.cone(0.18, 0.7, 4, s * 1.5, 4.3, 0, B1, { r: [0, 0, -s * 0.3] });
        g.box(0.6, 0.7, 0.9, s * 0.45, 1.55, 0, B1);
      }
      g.box(1.7, 0.18, 1.1, 0, 2.72, 0, DK);
      // cracked rubble ash patches
      g.box(0.5, 0.4, 0.2, -0.6, 3.1, 0.62, ASH, { r: [0, 0.2, 0.15] }); g.box(0.3, 0.5, 0.2, 0.7, 2.2, 0.52, ASH2, { r: [0, -0.2, -0.1] });
    }));
    c.gl(torso, c.G('furnace', (g) => {
      g.grad = 0; g.jit = 0.12;
      g.box(0.95, 0.85, 0.06, 0, 3.0, 0.68, EMBER);
      g.box(0.6, 0.5, 0.07, 0, 3.0, 0.7, 0xffc040);
      crack(g, [[-0.9, 2.75, 0.52], [-0.7, 2.62, 0.55], [-0.5, 2.7, 0.6]], 0.03, EMBER);
      crack(g, [[0.9, 3.4, 0.62], [0.72, 3.25, 0.66], [0.55, 3.35, 0.7]], 0.03, EMBER);
      crack(g, [[-0.4, 2.0, 0.5], [-0.3, 2.3, 0.5], [-0.45, 2.55, 0.5]], 0.03, EMBER);
      crack(g, [[0.2, 4.0, -0.4], [0.35, 3.8, -0.45], [0.2, 3.6, -0.5]], 0.03, EMBER);
      g.box(0.3, 0.02, 0.5, 0, 2.2, 0.5, EMBER);
    }));
    c.part(head, c.G('head', (g) => {
      g.box(0.7, 0.55, 0.6, 0, 3.6, 0.1, B2); g.box(0.74, 0.14, 0.5, 0, 3.92, 0.05, B1);
      g.box(0.6, 0.12, 0.2, 0, 3.52, 0.42, DK);
      g.cone(0.1, 0.4, 4, 0.3, 4.1, 0.05, B1, { r: [0, 0, -0.2] }); g.cone(0.1, 0.5, 4, -0.25, 4.15, 0.0, B1, { r: [0, 0, 0.25] });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; g.box(0.5, 0.07, 0.03, 0, 3.66, 0.41, 0xffa030); g.box(0.2, 0.05, 0.03, 0, 3.66, 0.425, 0xffe080); }));
    for (const [arm, s] of [[armL, 1], [armR, -1]]) {
      c.part(arm, c.G('arm' + s, (g) => {
        const x = s * 1.35;
        g.box(0.7, 1.0, 0.75, x, 2.75, 0, B1, { r: [0, 0, s * 0.04] });
        g.box(0.6, 0.18, 0.8, x, 2.15, 0, DK);
        g.box(0.62, 0.95, 0.68, x, 1.55, 0.06, B2);
        g.box(0.85, 0.75, 0.85, x, 0.75, 0.15, B1);
        for (let i = 0; i < 3; i++) g.box(0.2, 0.28, 0.1, x - 0.28 + i * 0.28, 0.45, 0.6, ASH2);
        g.box(0.5, 0.3, 0.6, x, 3.18, 0.05, ASH2);
      }));
      c.gl(arm, c.G('armg' + s, (g) => {
        g.grad = 0; g.jit = 0.1; const x = s * 1.35;
        crack(g, [[x + 0.36, 2.95, 0.2], [x + 0.2, 2.6, 0.38], [x + 0.35, 2.35, 0.4]], 0.028, EMBER);
        g.box(0.62, 0.05, 0.62, x, 2.06, 0.05, EMBER);
        crack(g, [[x - 0.3, 1.9, 0.42], [x - 0.1, 1.5, 0.42], [x - 0.25, 1.2, 0.4]], 0.028, EMBER);
        g.box(0.6, 0.04, 0.8, x, 1.12, 0.17, EMBER2);
      }));
    }
    for (const [leg, s] of [[legL, 1], [legR, -1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.6;
        g.box(0.85, 0.9, 0.9, x, 1.45, 0, B2); g.box(0.9, 0.2, 0.95, x, 0.95, 0.0, DK);
        g.box(0.72, 0.75, 0.8, x, 0.55, 0.05, B1); g.box(0.9, 0.22, 1.25, x, 0.11, 0.25, B2);
        g.box(0.3, 0.3, 0.2, x, 1.3, 0.5, ASH2, { r: [0.2, 0, 0] });
        g.box(0.3, 0.04, 0.9, x, 1.0, 0.0, EMBER2, { g: 0 });
      }));
    }
    c.anchor(head, [0, 3.7, 0.4], 'head'); c.anchor(torso, [0, 3.0, 0.8], 'chest');
    c.anchor(armR, [-1.35, 0.7, 0.2], 'hand_r'); c.anchor(armL, [1.35, 0.7, 0.2], 'hand_l'); c.anchor(armR, [0, 0.3, 0.9], 'weapon_tip');
    return { torso, head, armL, armR, legL, legR };
  },
  tick(r, a, c) {
    const { torso, head, armL, armR, legL, legR } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.6, a.sp * 0.8), sk = a.sk;
    const sw = a.sw * w * f;
    legL.rotation.x = sw * 0.38; legR.rotation.x = -sw * 0.38;
    P(legL, 0, Math.max(0, -sw) * 0.18, 0); P(legR, 0, Math.max(0, sw) * 0.18, 0);
    P(torso, 0, -Math.abs(a.cw) * 0.1 * w * f + Math.sin(t * 0.9) * 0.015 - 0.5 * sk, 0.2 * sk);
    torso.rotation.set(0.03 + 0.05 * w - 0.3 * wd + 0.78 * sk, Math.sin(ph) * 0.1 * w * f, Math.sin(ph) * 0.04 * w * f);
    const tr = Math.sin(t * 30) * 0.02 * a.wi * a.wind;
    // fists overhead then slam
    const ang = a.u < 0 ? lerp(-0.05, -3.0, -a.u) : lerp(-0.05, 0.55, a.u);
    armL.rotation.set(ang - sw * 0.4 + tr + Math.sin(t * 0.7) * 0.02, 0.0, -0.06 + 0.0 * wd - 0.1 * wd);
    armR.rotation.set(ang + sw * 0.4 - tr + Math.sin(t * 0.7 + 1) * 0.02, 0.0, 0.06 + 0.1 * wd);
    head.rotation.set(-0.1 * wd + 0.2 * sk + Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.4) * 0.1 + a.stun * Math.sin(t * 3) * 0.2, 0);
    c.glow.color.setScalar(0.85 + 0.15 * Math.sin(t * 2.2) + 1.0 * wd * a.wi + 0.8 * sk + 0.25 * w);
  },
};

// ---------------------------------------------------------------- slag spitter
const slagSpitter = {
  id: 'slag_spitter', name: 'Slag Spitter', radius: 0.8, height: 1.5, flying: false, family: 'beast', stride: 2.6, flinch: 0.7, die: 'sink', dieDur: 0.9,
  build(c) {
    const CR = 0x241f22, CR2 = 0x171316, SK = 0x4a2a22, BEL = 0x7a3a1c;
    const body = c.joint(c.fx, [0, 0.55, 0]);
    const head = c.joint(body, [0, 0.72, 0.6]);
    const pouch = c.joint(head, [0, 0.7, 0.9]);
    const legF = c.joint(body, [0, 0.45, 0.4]), legR = c.joint(body, [0, 0.45, -0.4]);
    c.part(body, c.G('body', (g) => {
      const rnd = mulberry32(7);
      g.sph(0.52, 0.34, 0.68, 0, 0.58, 0, CR, { seg: [8, 5] });
      g.sph(0.4, 0.2, 0.55, 0, 0.42, 0.04, BEL, { seg: [7, 4], g: 0.1 });
      for (let i = 0; i < 12; i++) { const x = (rnd() - 0.5) * 0.7, z = (rnd() - 0.5) * 1.0; g.ico(0.1 + rnd() * 0.08, x, 0.84 - Math.abs(x) * 0.35, z, i % 2 ? CR2 : CR, { d: 0, s: [1, 0.7, 1] }); }
      g.bone([0, 0.52, -0.55], [0, 0.4, -1.0], 0.2, 0.06, CR, { seg: 5 });
      g.ico(0.12, 0, 0.6, -0.7, CR2, { d: 0 });
      g.bone([0, 0.5, 0.55], [0, 0.7, 0.72], 0.26, 0.24, CR, { seg: 6 });
    }));
    c.gl(body, c.G('cracks', (g) => {
      g.grad = 0; g.jit = 0.08;
      crack(g, [[-0.35, 0.8, 0.4], [-0.15, 0.86, 0.28], [-0.05, 0.84, 0.1], [-0.2, 0.82, -0.1], [-0.1, 0.8, -0.3]], 0.025, EMBER);
      crack(g, [[0.35, 0.8, 0.3], [0.2, 0.86, 0.1], [0.3, 0.8, -0.1], [0.15, 0.82, -0.3], [0.25, 0.76, -0.5]], 0.025, EMBER);
      crack(g, [[0.0, 0.88, 0.5], [0.05, 0.9, 0.2], [-0.02, 0.9, -0.1], [0.04, 0.84, -0.45]], 0.03, EMBER2);
      crack(g, [[0.5, 0.65, 0.2], [0.52, 0.55, 0.0], [0.48, 0.6, -0.25]], 0.02, EMBER);
      crack(g, [[-0.5, 0.62, 0.15], [-0.52, 0.55, -0.1], [-0.46, 0.62, -0.3]], 0.02, EMBER);
      g.cone(0.07, 0.2, 4, 0, 0.42, -1.04, EMBER, { r: [-1.57, 0, 0] });
    }));
    c.part(head, c.G('head', (g) => {
      g.sph(0.38, 0.25, 0.36, 0, 0.85, 0.88, CR, { seg: [8, 5] });
      g.sph(0.3, 0.12, 0.3, 0, 0.68, 0.95, SK, { seg: [7, 4] });
      g.bone([0, 0.8, 1.05], [0, 0.78, 1.28], 0.25, 0.2, CR, { seg: 6 });
      for (const s of [-1, 1]) {
        g.sph(0.1, 0.1, 0.1, s * 0.22, 1.08, 0.88, CR2, { seg: [6, 4] });
        g.cone(0.05, 0.2, 4, s * 0.3, 0.95, 0.75, CR2, { r: [0, 0, -s * 1.0] });
      }
      for (let i = 0; i < 3; i++) g.ico(0.06, (i - 1) * 0.13, 1.06, 0.7, CR2, { d: 0 });
    }));
    c.gl(head, c.G('headg', (g) => {
      g.grad = 0; g.jit = 0.05;
      for (const s of [-1, 1]) g.sph(0.05, 0.07, 0.04, s * 0.23, 1.1, 0.95, 0xffe060, { seg: [5, 4] });
      g.box(0.46, 0.035, 0.04, 0, 0.72, 1.3, EMBER); g.box(0.36, 0.03, 0.2, 0, 0.74, 1.2, 0xffb040);
      crack(g, [[-0.3, 0.95, 0.75], [-0.1, 1.0, 0.8], [0.0, 0.97, 0.68]], 0.018, EMBER);
    }));
    c.gl(pouch, c.G('pouch', (g) => {
      g.grad = 0; g.jit = 0.06;
      g.sph(0.2, 0.17, 0.22, 0, 0.7, 0.92, EMBER, { seg: [7, 5] }); g.sph(0.13, 0.1, 0.14, 0, 0.7, 0.95, 0xffc050, { seg: [6, 4] });
    }), 1);
    for (const [leg, zc, nm] of [[legF, 0.4, 'F'], [legR, -0.4, 'R']]) {
      c.part(leg, c.G('leg' + nm, (g) => {
        const front = zc > 0;
        for (const s of [-1, 1]) {
          if (!front) g.sph(0.22, 0.26, 0.3, s * 0.5, 0.48, zc, CR, { seg: [6, 4] });
          g.bone([s * 0.4, 0.5, zc], [s * 0.88, 0.26, zc + (front ? 0.08 : -0.12)], front ? 0.16 : 0.17, 0.12, CR, { seg: 5 });
          g.bone([s * 0.88, 0.26, zc + (front ? 0.08 : -0.12)], [s * 0.98, 0.04, zc + (front ? 0.25 : 0.0)], 0.12, 0.09, SK, { seg: 5 });
          g.box(0.3, 0.06, 0.36, s * 1.0, 0.03, zc + (front ? 0.36 : 0.1), CR2);
          for (const t of [-1, 0, 1]) g.cone(0.035, 0.13, 4, s * 1.0 + t * 0.1, 0.04, zc + (front ? 0.6 : 0.34), 0x6a5a50, { r: [Math.PI / 2, 0, 0] });
        }
      }));
    }
    c.anchor(head, [0, 0.85, 1.3], 'weapon_tip'); c.anchor(head, [0, 1.0, 0.9], 'head'); c.anchor(body, [0, 0.75, 0.2], 'chest');
    return { body, head, pouch, legF, legR };
  },
  tick(r, a, c) {
    const { body, head, pouch, legF, legR } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.7, a.sp * 0.6), sk = a.sk;
    const hop = Math.abs(a.sw) * w * f;
    legF.rotation.x = a.sw * 0.55 * w * f; legR.rotation.x = -a.sw * 0.55 * w * f;
    P(body, 0, hop * 0.07 - 0.04 * wd + Math.sin(t * 1.8) * 0.012, 0.15 * sk - 0.08 * wd);
    body.rotation.set(-0.08 * wd + 0.08 * sk + Math.sin(ph * 2) * 0.03 * w, Math.sin(ph) * 0.1 * w * f, Math.sin(ph) * 0.05 * w * f);
    head.rotation.set(-0.65 * wd + 0.5 * sk + Math.sin(t * 1.3) * 0.03, a.stun * Math.sin(t * 4) * 0.4 + Math.sin(t * 0.6) * 0.1, a.stun * 0.2 * Math.sin(t * 3));
    P(head, 0, 0.1 * wd, 0.2 * sk);
    // throat pouch swells in windup, collapses on the spit
    const ps = 1 + 0.9 * a.wind * (0.6 + 0.4 * a.wi) * (1 - sk) + 0.06 * Math.sin(t * 2.2) - 0.35 * sk;
    pouch.scale.set(ps, ps, ps);
    c.glow.color.setScalar(0.9 + 0.15 * Math.sin(t * 3) + 0.4 * wd + 0.5 * sk);
    c.m.getGlow2().color.setScalar(0.8 + 0.9 * wd * (0.7 + 0.3 * Math.sin(t * (8 + 14 * a.wi))) + 0.4 * Math.sin(t * 2.5) * 0.3);
  },
};

// ---------------------------------------------------------------- lampless priest
const lamplessPriest = {
  id: 'lampless_priest', name: 'Lampless Priest', radius: 0.5, height: 2.2, flying: false, family: 'undead', stride: 2.4, flinch: 1.0, die: 'fall',
  build(c) {
    const ROBE = 0x45434f, ROBE2 = 0x2e2c38, TRIM = 0x7a7686, IRON = 0x77758a, BLUE = 0x7ac8ff;
    const body = c.joint(c.fx, [0, 0.9, 0]);
    const head = c.joint(body, [0, 1.55, 0.04]);
    const armR = c.joint(body, [-0.3, 1.5, 0.0]), armL = c.joint(body, [0.3, 1.5, 0.0]);
    const censer = c.joint(armR, [-0.42, 0.95, 0.4]);
    c.part(body, c.G('body', (g) => {
      g.lathe([[0.5, 0.0], [0.42, 0.5], [0.3, 1.0], [0.26, 1.35], [0.2, 1.58], [0.001, 1.62]], 8, 0, 0.0, 0, ROBE);
      for (let i = 0; i < 8; i++) { const an = i / 8 * 6.28; g.cone(0.1, 0.24 + (i % 3) * 0.06, 3, Math.cos(an) * 0.48, 0.1, Math.sin(an) * 0.48, i % 2 ? ROBE : ROBE2, { r: [Math.PI, 0, 0] }); }
      g.sph(0.2, 0.12, 0.2, 0.3, 1.5, 0, ROBE2); g.sph(0.2, 0.12, 0.2, -0.3, 1.5, 0, ROBE2);
      g.box(0.14, 1.2, 0.03, 0, 0.8, 0.31, TRIM, { r: [0.12, 0, 0] });         // stole
      g.cone(0.08, 0.2, 4, 0, 0.16, 0.38, TRIM, { r: [Math.PI + 0.12, 0, 0] });
      g.tor(0.3, 0.025, 0, 1.0, 0, IRON, { r: [Math.PI / 2, 0, 0], seg: [3, 8] });
      for (let i = 0; i < 4; i++) g.tor(0.025, 0.008, -0.12 + i * 0.08, 0.9 + (i % 2) * 0.03, 0.3, IRON, { seg: [3, 6] });
    }));
    c.part(head, c.G('head', (g) => {
      g.lathe([[0.001, 0.0], [0.24, 0.0], [0.27, 0.15], [0.22, 0.45], [0.12, 0.62], [0.001, 0.7]], 8, 0, 1.4, 0.02, ROBE2);      // hood
      g.cone(0.1, 0.3, 5, 0, 2.05, -0.12, ROBE2, { r: [-0.7, 0, 0] });
      g.sph(0.2, 0.2, 0.12, 0, 1.68, 0.1, 0x07060a, { seg: [7, 5], g: 0 });                 // dark void face
      // extinguished lantern headdress (iron cage on the crown of the hood)
      g.cyl(0.24, 0.2, 0.06, 6, 0, 1.97, 0.0, IRON);
      g.cone(0.27, 0.2, 6, 0, 2.38, 0.0, IRON);
      g.tor(0.07, 0.02, 0, 2.54, 0, IRON, { seg: [3, 8] });
      for (let i = 0; i < 6; i++) { const an = i / 6 * 6.28; g.bone([Math.cos(an) * 0.21, 2.0, Math.sin(an) * 0.21], [Math.cos(an) * 0.24, 2.3, Math.sin(an) * 0.24], 0.022, 0.022, IRON, { seg: 4 }); }
      g.tor(0.23, 0.015, 0, 2.15, 0, IRON, { r: [Math.PI / 2, 0, 0], seg: [3, 10] });
      g.cyl(0.14, 0.14, 0.3, 6, 0, 2.15, 0, 0x2a3036, { g: 0 });
      g.box(0.35, 0.05, 0.02, 0, 1.97, 0.14, TRIM);
    }));
    c.gl(head, c.G('eyes', (g) => {
      g.grad = 0; g.jit = 0.1;
      for (const s of [-1, 1]) g.box(0.07, 0.04, 0.02, s * 0.08, 1.72, 0.215, 0xe8f6ff, { r: [0, 0, s * 0.3] });
      g.cone(0.1, 0.34, 5, 0, 1.78, 0.14, 0x4aa0ff); g.cone(0.06, 0.3, 4, 0.1, 1.74, 0.16, 0x7ac8ff, { r: [0, 0, -0.3] }); g.cone(0.06, 0.3, 4, -0.1, 1.74, 0.16, 0x7ac8ff, { r: [0, 0, 0.3] });
      g.cone(0.04, 0.22, 4, 0, 1.76, 0.2, 0xd8f0ff); g.sph(0.07, 0.06, 0.04, 0, 1.6, 0.18, 0x3a78c8, { seg: [5, 4] });
    }));
    c.gl(head, c.G('lanternGlow', (g) => { g.grad = 0; g.jit = 0; g.sph(0.15, 0.16, 0.15, 0, 2.14, 0, 0xa0d8ff, { seg: [6, 4] }); g.cone(0.1, 0.24, 5, 0, 2.34, 0, 0xc8ecff); }), 2);
    c.part(armR, c.G('armR', (g) => {
      g.bone([-0.3, 1.5, 0], [-0.4, 1.15, 0.15], 0.1, 0.085, ROBE); g.cone(0.14, 0.34, 6, -0.4, 1.05, 0.2, ROBE2, { r: [Math.PI + 0.3, 0, 0] });
      g.bone([-0.4, 1.1, 0.18], [-0.42, 0.95, 0.4], 0.07, 0.04, 0x8a8a96); g.sph(0.05, 0.05, 0.05, -0.42, 0.95, 0.4, 0x8a8a96);
    }));
    c.part(armL, c.G('armL', (g) => {
      g.bone([0.3, 1.5, 0], [0.4, 1.15, 0.15], 0.1, 0.085, ROBE); g.cone(0.14, 0.34, 6, 0.4, 1.05, 0.2, ROBE2, { r: [Math.PI + 0.3, 0, 0] });
      g.bone([0.4, 1.1, 0.18], [0.42, 0.95, 0.38], 0.07, 0.04, 0x8a8a96); g.sph(0.05, 0.05, 0.05, 0.42, 0.95, 0.38, 0x8a8a96);
      for (let i = -1; i <= 1; i++) g.bone([0.42 + i * 0.025, 0.95, 0.4], [0.43 + i * 0.04, 0.85, 0.5], 0.012, 0.006, 0x8a8a96, { seg: 3 });
    }));
    c.part(censer, c.G('censer', (g) => {
      const x = -0.42;
      g.bone([x, 0.95, 0.4], [x, 0.58, 0.42], 0.01, 0.01, IRON, { seg: 3 });
      g.sph(0.1, 0.09, 0.1, x, 0.5, 0.42, IRON, { seg: [7, 4] }); g.cone(0.1, 0.1, 6, x, 0.6, 0.42, IRON);
      g.tor(0.1, 0.012, x, 0.5, 0.42, 0x55525e, { r: [Math.PI / 2, 0, 0], seg: [3, 10] });
    }));
    c.gl(censer, c.G('ember', (g) => { g.grad = 0; g.jit = 0; g.sph(0.05, 0.05, 0.05, -0.42, 0.48, 0.42, BLUE, { seg: [5, 4] }); for (const s of [-1, 1]) g.sph(0.025, 0.025, 0.025, -0.42 + s * 0.09, 0.5, 0.42, 0xc8ecff, { seg: [4, 3] }); }));
    c.anchor(head, [0, 2.3, 0], 'head'); c.anchor(body, [0, 1.3, 0.25], 'chest'); c.anchor(censer, [-0.42, 0.5, 0.42], 'weapon_tip');
    c.anchor(armR, [-0.42, 0.95, 0.4], 'hand_r'); c.anchor(armL, [0.42, 0.95, 0.38], 'hand_l');
    return { body, head, armR, armL, censer };
  },
  tick(r, a, c) {
    const { body, head, armR, armL, censer } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const ca = Math.max(a.cast, a.wd * 0.9, a.sp), sk = a.sk;
    P(body, 0, Math.abs(a.sw) * 0.035 * w * f + Math.sin(t * 1.3) * 0.012, 0);
    body.rotation.set(0.04 + 0.04 * w - 0.12 * ca + 0.2 * sk, Math.sin(ph) * 0.06 * w * f + Math.sin(t * 0.5) * 0.04 * (1 - ca), Math.sin(ph) * 0.05 * w * f + Math.sin(t * (2 + 8 * a.wi)) * 0.04 * a.wd);
    // both arms raised on cast / chant (windup: partial, swaying)
    const up = Math.max(a.cast, a.wd * 0.75, a.sp);
    armR.rotation.set(-0.1 - 2.25 * up - 0.3 * a.kick * a.cast + 0.15 * Math.sin(ph) * w * f, 0.0, -0.15 - 0.5 * up + Math.sin(t * 6) * 0.05 * a.wd);
    armL.rotation.set(-0.1 - 2.25 * up - 0.3 * a.kick * a.cast - 0.2 * Math.sin(ph) * w * f, 0.0, 0.15 + 0.5 * up - Math.sin(t * 6) * 0.05 * a.wd);
    censer.rotation.set(Math.sin(t * 2.0) * 0.25 + Math.sin(ph) * 0.4 * w - 0.3 * up, 0, Math.sin(t * 1.5) * 0.2);
    head.rotation.set(-0.1 * ca + 0.05 * Math.sin(t * 0.7), Math.sin(t * 0.4) * 0.2 + a.stun * Math.sin(t * 4) * 0.3, a.stun * 0.2 * Math.sin(t * 3));
    c.glow.color.setScalar(0.9 + 0.2 * Math.sin(t * 3.1) + 0.9 * ca);
    c.m.getGlowA().color.setScalar(0.04 + 0.03 * Math.sin(t * 2) + 1.5 * a.cast + 0.9 * a.wd * a.wi + 0.6 * a.sp);
  },
};

// ---------------------------------------------------------------- cinder wraith
const cinderWraith = {
  id: 'cinder_wraith', name: 'Cinder Wraith', radius: 0.5, height: 2.0, flying: true, hover: 0.45, ghost: true, family: 'undead', stride: 1.0, flinch: 1.3, die: 'shrink', dieDur: 0.8,
  build(c) {
    const ROBE = 0x5a5e7a, ROBE2 = 0x383b52, ROBE3 = 0x7a7e9c, BONE = 0xc6c2b6, POLE = 0x5a4a3c;
    c.m.glow.transparent = true;
    const body = c.joint(c.fx, [0, 1.1, 0]);
    const head = c.joint(body, [0, 1.5, 0.05]);
    const tails = c.joint(body, [0, 0.95, 0]);
    const armR = c.joint(body, [-0.3, 1.35, 0.0]), armL = c.joint(body, [0.3, 1.35, 0.0]);
    c.part(body, c.G('body', (g) => {
      g.lathe([[0.4, 0.0], [0.33, 0.2], [0.27, 0.5], [0.22, 0.75], [0.001, 0.82]], 8, 0, 0.95, 0, ROBE);
      g.sph(0.2, 0.12, 0.17, 0.27, 1.62, 0, ROBE2); g.sph(0.2, 0.12, 0.17, -0.27, 1.62, 0, ROBE2);
      g.sph(0.2, 0.2, 0.15, 0, 1.3, -0.14, ROBE2);
      g.tor(0.26, 0.03, 0, 1.1, 0, 0x7a6a4a, { r: [Math.PI / 2, 0, 0], seg: [3, 8] });
      for (let i = 0; i < 6; i++) { const an = i / 6 * 6.28; g.cone(0.06, 0.2, 3, Math.cos(an) * 0.4, 0.95, Math.sin(an) * 0.4, ROBE3, { r: [Math.PI, 0, 0] }); }
    }));
    c.part(tails, c.G('tails', (g) => {
      const rnd = mulberry32(14);
      for (let i = 0; i < 9; i++) {
        const an = i / 9 * 6.28 + 0.3, rr = 0.2 + (i % 3) * 0.06, len = 0.5 + rnd() * 0.5;
        const x = Math.cos(an) * rr, z = Math.sin(an) * rr;
        g.cone(0.09, len, 3, x * 1.3, 0.95 - len / 2, z * 1.3, i % 2 ? ROBE : ROBE2, { r: [Math.sin(an) * 0.18, 0, -Math.cos(an) * 0.18 - 0.0] });
      }
      g.cone(0.12, 0.7, 4, 0, 0.55, -0.15, ROBE2, { r: [-0.35, 0, 0] });
    }));
    c.part(head, c.G('head', (g) => {
      g.lathe([[0.001, 0.0], [0.22, 0.0], [0.24, 0.12], [0.2, 0.34], [0.1, 0.5], [0.001, 0.56]], 8, 0, 1.38, 0.03, ROBE2);
      g.cone(0.09, 0.28, 5, 0, 1.98, -0.1, ROBE2, { r: [-0.8, 0, 0] });
      g.sph(0.14, 0.15, 0.1, 0, 1.55, 0.14, 0x08080c, { seg: [6, 5], g: 0 });
      g.box(0.1, 0.06, 0.04, 0, 1.46, 0.2, BONE, { r: [0.2, 0, 0] });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.075, 0.045, 0.02, s * 0.065, 1.57, 0.235, 0xff8a28, { r: [0, 0, s * 0.4] }); }));
    c.part(armR, c.G('armR', (g) => {
      g.bone([-0.3, 1.38, 0], [-0.38, 1.1, 0.12], 0.08, 0.06, ROBE); g.bone([-0.38, 1.1, 0.12], [-0.4, 0.85, 0.3], 0.06, 0.035, BONE);
      g.sph(0.05, 0.05, 0.05, -0.4, 0.84, 0.31, BONE);
      for (let i = -1; i <= 1; i++) g.bone([-0.4 + i * 0.025, 0.84, 0.31], [-0.4 + i * 0.03, 0.72, 0.4], 0.012, 0.006, BONE, { seg: 3 });
      // snuffed lamp pole
      g.bone([-0.4, 0.2, 0.32], [-0.4, 2.0, 0.32], 0.035, 0.03, POLE);
      g.cyl(0.07, 0.05, 0.1, 6, -0.4, 2.05, 0.32, 0x2a2a30); g.cone(0.09, 0.1, 6, -0.4, 2.15, 0.32, 0x2a2a30); g.tor(0.03, 0.01, -0.4, 2.23, 0.32, 0x2a2a30, { seg: [3, 6] });
      g.box(0.13, 0.1, 0.13, -0.4, 1.95, 0.32, 0x3a3a44, { g: 0 });
    }));
    c.part(armL, c.G('armL', (g) => {
      g.bone([0.3, 1.38, 0], [0.4, 1.12, 0.14], 0.08, 0.06, ROBE); g.bone([0.4, 1.12, 0.14], [0.42, 0.88, 0.3], 0.06, 0.035, BONE);
      g.sph(0.05, 0.05, 0.05, 0.42, 0.87, 0.31, BONE);
      for (let i = -1; i <= 1; i++) g.bone([0.42 + i * 0.025, 0.87, 0.31], [0.43 + i * 0.04, 0.72, 0.42], 0.012, 0.006, BONE, { seg: 3 });
    }));
    c.gl(tails, c.G('embers', (g) => {
      g.grad = 0; g.jit = 0.1; const rnd = mulberry32(2);
      for (let i = 0; i < 9; i++) { const an = rnd() * 6.28, rr = 0.1 + rnd() * 0.35; g.ico(0.018 + rnd() * 0.02, Math.cos(an) * rr, 0.25 + rnd() * 0.6, Math.sin(an) * rr, i % 2 ? 0xff7a20 : 0xffb040, { d: 0 }); }
    }));
    c.gl(armR, c.G('lampember', (g) => { g.grad = 0; g.jit = 0; g.sph(0.025, 0.03, 0.025, -0.4, 1.95, 0.32, 0xff6a20, { seg: [4, 3] }); }));
    c.anchor(head, [0, 1.6, 0.25], 'head'); c.anchor(body, [0, 1.3, 0.2], 'chest'); c.anchor(armR, [-0.4, 2.2, 0.32], 'weapon_tip');
    c.anchor(armR, [-0.4, 0.84, 0.31], 'hand_r'); c.anchor(armL, [0.42, 0.87, 0.31], 'hand_l');
    return { body, head, armR, armL, tails };
  },
  tick(r, a, c) {
    const { body, head, armR, armL, tails } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free;
    const wd = Math.max(a.wd, a.cast * 0.6), sk = a.sk, sp = a.sp;
    P(body, 0, Math.sin(t * 1.6) * 0.08, 0.3 * sk - 0.08 * wd);
    body.rotation.set(0.15 * w + 0.35 * sk - 0.15 * wd, Math.sin(t * 0.6) * 0.15, Math.sin(t * 1.1) * 0.05 + a.stun * Math.sin(t * 4) * 0.15);
    tails.rotation.set(-0.35 * w + Math.sin(t * 2.3) * 0.12, 0, Math.sin(t * 1.7) * 0.15 + Math.sin(a.ph) * 0.1 * w);
    tails.scale.set(1 + Math.sin(t * 3) * 0.06, 1 + Math.sin(t * 2.1 + 1) * 0.12 + 0.25 * w, 1 + Math.sin(t * 3) * 0.06);
    armR.rotation.set(-0.25 - 1.7 * wd + 1.3 * sk * 0 + 1.9 * sk + Math.sin(t * 1.2) * 0.04, -0.15 * sk, -0.08 + 0.15 * wd);
    armL.rotation.set(-0.35 - 1.9 * wd - 1.5 * sk * 0 + 1.6 * sk - 1.3 * a.cast + Math.sin(t * 1.3 + 1) * 0.05, 0.25 * sk, 0.1);
    head.rotation.set(0.05 + 0.15 * sk - 0.1 * wd, Math.sin(t * 0.5) * 0.2, a.stun * 0.2 * Math.sin(t * 3));
    // phase shift: thin, flicker, translucent
    const fk = sp > 0.02 ? (0.5 + 0.5 * Math.sin(t * 55)) : 1;
    const op = 1 - sp * (0.7 + 0.15 * (1 - fk));
    c.lit.opacity = Math.max(0.12, op);
    c.m.glow.opacity = Math.max(0.2, 1 - sp * 0.65 * (0.6 + 0.4 * fk));
    r.body.parent.scale.x = 1 - 0.55 * sp;      // thin sliver
    c.glow.color.setScalar(1 + 0.3 * Math.sin(t * 5) + 0.6 * wd + 0.8 * sk + 0.5 * sp);
  },
};

export const cinder = [emberImp, cinderHound, ashSentinel, slagSpitter, lamplessPriest, cinderWraith];
