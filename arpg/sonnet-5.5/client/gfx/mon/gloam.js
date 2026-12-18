// Gloamwood monsters (part 1): jackal, jackal_alpha, scarecrow, bloatcap
import { P } from './core.js';
import { sat, smooth, lerp, mulberry32 } from './kit.js';
import { buildCanine, tickCanine } from './canine.js';

const BONE = 0xd9cfb4;

function crack(g, pts, r, col) {
  for (let i = 0; i < pts.length - 1; i++) g.bone(pts[i], pts[i + 1], r, r, col, { seg: 3, g: 0, j: 0 });
}

const jackal = {
  id: 'jackal', name: 'Dusk Jackal', radius: 0.45, height: 0.9, flying: false, family: 'beast', stride: 2.4, variants: 3, flinch: 1.3, die: 'fall',
  build(c) {
    const v = c.variant;
    return buildCanine(c, { S: 1, fur: [0x6a6478, 0x5e6878, 0x76675f][v], dark: 0x3a3447, light: 0x9d97a8, eye: 0xffb02e, ears: 'point', bristles: 7 });
  },
  tick(r, a, c) { tickCanine(r, a, c); },
};

const jackalAlpha = {
  id: 'jackal_alpha', name: 'Jackal Alpha', radius: 0.62, height: 1.25, flying: false, family: 'beast', stride: 1.9, variants: 2, flinch: 0.8, die: 'fall',
  build(c) {
    const v = c.variant;
    return buildCanine(c, {
      S: 1.38, fur: [0x5b5568, 0x575f6b][v], dark: 0x2e2a3a, light: 0x8a8498, eye: 0xffc040, ears: 'point', bristles: 9,
      mane(g, S, vv) {
        const rnd = mulberry32(5);
        for (let i = 0; i < 11; i++) {
          const an = (i / 11) * Math.PI * 2;
          const rr = 0.17;
          const x = Math.cos(an) * rr, y = 0.68 + Math.sin(an) * rr * 0.9;
          if (i === 5 || i === 6) continue;
          g.cone(0.05, 0.22 + rnd() * 0.12, 4, x * 1.0, y + 0.02, 0.4, BONE, { r: [-0.35 - Math.max(0, Math.sin(an)) * 0.3, 0, -Math.cos(an) * 0.9], j: 0.05 });
        }
        for (let i = 0; i < 6; i++) g.cone(0.06, 0.3 + rnd() * 0.14, 4, (rnd() - 0.5) * 0.08, 0.82 - i * 0.015, 0.34 - i * 0.07, BONE, { r: [-0.4, 0, 0], j: 0.05 });
      },
      bodyExtra(g) {
        // bone collar (ring of teeth/vertebrae) and scars
        g.tor(0.165, 0.032, 0, 0.66, 0.4, 0xe4dcc4, { r: [1.0, 0, 0], seg: [4, 9] });
        for (let i = 0; i < 5; i++) g.cone(0.025, 0.1, 3, -0.1 + i * 0.05, 0.56 - Math.abs(i - 2) * 0.01, 0.52, BONE, { r: [Math.PI - 0.3, 0, 0] });
        g.box(0.012, 0.015, 0.26, 0.205, 0.58, -0.02, 0xb07a70, { r: [0, 0, 0.1], g: 0, j: 0 });
        g.box(0.012, 0.015, 0.2, -0.2, 0.62, -0.1, 0xb07a70, { r: [0.5, 0, 0], g: 0, j: 0 });
        g.box(0.012, 0.012, 0.15, 0.2, 0.52, -0.2, 0xb07a70, { r: [-0.4, 0, 0.1], g: 0, j: 0 });
      },
      headExtra(g) {
        g.box(0.01, 0.1, 0.012, 0.075, 0.79, 0.64, 0xb07a70, { r: [0, 0, 0.5], g: 0, j: 0 });
      },
      glowBody(g) {
        const col = 0xff9a30;
        for (const s of [-1, 1]) {
          const x = s * 0.222;
          g.box(0.008, 0.075, 0.012, x, 0.64, 0.14, col); g.box(0.008, 0.012, 0.06, x, 0.62, 0.14, col);
          g.box(0.008, 0.05, 0.012, x, 0.62, 0.2, col, { r: [0.5, 0, 0] });
          g.box(0.008, 0.06, 0.012, x, 0.58, -0.22, col, { r: [-0.4, 0, 0] }); g.box(0.008, 0.012, 0.05, x, 0.55, -0.22, col);
        }
        g.box(0.05, 0.008, 0.012, 0, 0.805, 0.2, col);
      },
    });
  },
  tick(r, a, c) { tickCanine(r, a, c, { howlShake: true }); },
};

// ---------------------------------------------------------------- scarecrow
const scarecrow = {
  id: 'scarecrow', name: 'Gourd Scarecrow', radius: 0.45, height: 2.0, flying: false, family: 'plant', stride: 2.2, flinch: 1, die: 'fall',
  build(c) {
    const COAT = 0x5b4766, COAT2 = 0x6e5638, WOOD = 0x65492f, STRAW = 0xc9a84a, PUMP = 0xb9692a, HAT = 0x362b45;
    const body = c.joint(c.fx, [0, 0.95, 0]);
    const head = c.joint(body, [0, 1.52, 0]);
    const armL = c.joint(body, [0.3, 1.38, 0]);
    const bow = c.joint(armL, [0.4, 0.84, 0.12]);
    const armR = c.joint(body, [-0.3, 1.38, 0]);
    const foreR = c.joint(armR, [-0.34, 1.12, 0.04]);
    const legs = c.joint(c.fx, [0, 0.62, 0]);
    c.part(body, c.G('body', (g) => {
      g.lathe([[0.36, -0.36], [0.33, -0.1], [0.27, 0.3], [0.2, 0.48], [0.1, 0.52]], 8, 0, 0.95 + 0.0, 0, COAT);
      // ragged hem
      for (let i = 0; i < 10; i++) {
        const an = (i / 10) * Math.PI * 2, rr = 0.34;
        g.cone(0.06, 0.2 + (i % 3) * 0.06, 3, Math.cos(an) * rr, 0.62 - (i % 3) * 0.03, Math.sin(an) * rr, i % 2 ? COAT : COAT2, { r: [Math.PI, 0, 0] });
      }
      // patches + belt rope
      g.box(0.16, 0.2, 0.03, 0.1, 1.0, 0.26, COAT2, { r: [0.25, 0, 0.1] });
      g.tor(0.29, 0.025, 0, 1.12, 0, 0x8a6c3a, { r: [Math.PI / 2, 0, 0], seg: [3, 8] });
      // crossbar + shoulders
      g.box(0.86, 0.07, 0.09, 0, 1.4, 0, WOOD);
      g.sph(0.16, 0.1, 0.12, 0.26, 1.4, 0, COAT); g.sph(0.16, 0.1, 0.12, -0.26, 1.4, 0, COAT);
      // straw bits
      const rnd = mulberry32(11);
      for (let i = 0; i < 9; i++) {
        const an = rnd() * 6.28, y = 0.66 + rnd() * 0.5;
        g.cone(0.012, 0.18, 3, Math.cos(an) * 0.3, y, Math.sin(an) * 0.3, STRAW, { r: [Math.sin(an) * 1.2, 0, -Math.cos(an) * 1.2], j: 0.1 });
      }
      for (let i = 0; i < 7; i++) {
        const an = (i / 7) * 6.28;
        g.cone(0.018, 0.22, 3, Math.cos(an) * 0.13, 1.5, Math.sin(an) * 0.13, STRAW, { r: [Math.sin(an) * 0.9, 0, -Math.cos(an) * 0.9], j: 0.1 });
      }
    }));
    c.part(head, c.G('head', (g) => {
      g.sph(0.3, 0.27, 0.29, 0, 1.68, 0, PUMP, { seg: [9, 6] });
      g.sph(0.24, 0.275, 0.24, 0.0, 1.68, 0, 0xc47a30, { r: [0, 0.4, 0], seg: [6, 5], j: 0.1 });
      g.cyl(0.04, 0.05, 0.12, 5, 0.02, 1.97, 0, 0x4d5a2e, { r: [0, 0, 0.3] });
      // small battered cap
      g.cyl(0.2, 0.27, 0.05, 8, -0.03, 1.9, -0.04, HAT, { r: [0.25, 0, 0.18] });
      g.cone(0.17, 0.34, 6, -0.12, 2.0, -0.12, HAT, { r: [0.4, 0, 0.5] });
      g.cyl(0.215, 0.215, 0.035, 8, -0.03, 1.915, -0.04, 0x9a7336, { r: [0.25, 0, 0.18] });
      // straw hair
      for (let i = 0; i < 7; i++) {
        const an = 1.2 + i * 0.6;
        g.cone(0.02, 0.22, 3, Math.cos(an) * 0.24, 1.78, Math.sin(an) * 0.2, STRAW, { r: [Math.sin(an) * 1.0, 0, -Math.cos(an) * 1.0 - 1.4 * Math.cos(an)], j: 0.1 });
      }
    }));
    c.gl(head, c.G('face', (g) => {
      g.grad = 0; g.jit = 0.0;
      const F = 0xffa21f;
      const zs = (x, y) => 0.292 * Math.sqrt(Math.max(0.02, 1 - (x / 0.3) ** 2 - ((y - 1.68) / 0.27) ** 2)) + 0.012;
      const tri = (x, y, sx, rot) => g.poly([[-0.05 * sx, 0.0], [0.05 * sx, 0.0], [0, 0.085]], 0.04, x, y, zs(x, y), F, { r: [-0.2, rot, 0] });
      tri(-0.105, 1.7, 1, 0.35); tri(0.105, 1.7, 1, -0.35);
      g.poly([[-0.03, 0], [0.03, 0], [0, 0.055]], 0.04, 0, 1.65, zs(0, 1.65), F, { r: [-0.1, 0, Math.PI] });
      g.poly([[-0.15, 0.03], [-0.11, -0.03], [-0.07, 0.015], [-0.035, -0.04], [0.0, 0.015], [0.035, -0.04], [0.07, 0.015], [0.11, -0.03], [0.15, 0.03], [0.1, 0.05], [-0.1, 0.05]], 0.04, 0, 1.58, zs(0, 1.58) - 0.01, F, { r: [-0.1, 0, 0] });
    }));
    c.part(armL, c.G('armL', (g) => {
      g.bone([0.3, 1.4, 0], [0.38, 1.12, 0.04], 0.085, 0.07, COAT);
      g.bone([0.38, 1.12, 0.04], [0.4, 0.88, 0.1], 0.07, 0.055, COAT2);
      g.box(0.08, 0.09, 0.08, 0.4, 0.82, 0.12, WOOD);
      for (let i = 0; i < 5; i++) g.cone(0.014, 0.16, 3, 0.4 + (i - 2) * 0.02, 0.86, 0.1 + (i % 2) * 0.03, STRAW, { r: [0.4 * (i - 2), 0, (i - 2) * 0.35], j: 0.1 });
    }));
    c.part(bow, c.G('bow', (g) => {
      g.grad = 0.1;
      const x = 0.4, y = 0.84, z = 0.12;
      for (const s of [-1, 1]) {
        g.bone([x, y + s * 0.0, z + 0.08], [x, y + s * 0.2, z + 0.1], 0.034, 0.03, 0x7a5430);
        g.bone([x, y + s * 0.2, z + 0.1], [x, y + s * 0.4, z + 0.05], 0.03, 0.024, 0x7a5430);
        g.bone([x, y + s * 0.4, z + 0.05], [x, y + s * 0.55, z - 0.02], 0.024, 0.016, 0x7a5430);
      }
      g.box(0.05, 0.12, 0.06, x, y, z + 0.08, 0x3b2a1c);
    }));
    const strj = c.joint(bow, [0.4, 0.84, 0.12]);
    c.gl(strj, c.G('string', (g) => {
      g.grad = 0; g.jit = 0;
      const x = 0.4, y = 0.84, z = 0.12;
      g.bone([x, y + 0.55, z - 0.02], [x, y, z - 1], 0.008, 0.01, 0xe8dcc0, { seg: 3 });
      g.bone([x, y - 0.55, z - 0.02], [x, y, z - 1], 0.008, 0.01, 0xe8dcc0, { seg: 3 });
      g.bone([x, y, z - 1], [x, y, z + 0.4], 0.012, 0.012, 0xd8c8a0, { seg: 3 });
      g.cone(0.03, 0.09, 4, x, y, z + 0.42, 0xffb838, { r: [Math.PI / 2, 0, 0] });
      g.box(0.05, 0.002, 0.08, x, y, z - 0.93, 0xc8e0a0);
    }));
    // string/arrow geometry is scaled in z around the bow joint origin => shift pivot: arrow built relative to grip (z-1..z+0.4)
    c.part(armR, c.G('armR', (g) => {
      g.bone([-0.3, 1.4, 0], [-0.34, 1.12, 0.04], 0.085, 0.07, COAT);
      g.sph(0.07, 0.07, 0.07, -0.34, 1.12, 0.04, COAT);
    }));
    c.part(foreR, c.G('foreR', (g) => {
      g.bone([-0.34, 1.12, 0.04], [-0.37, 0.88, 0.1], 0.07, 0.055, COAT2);
      g.box(0.08, 0.09, 0.08, -0.38, 0.82, 0.12, WOOD);
      for (let i = 0; i < 5; i++) g.cone(0.014, 0.16, 3, -0.37 + (i - 2) * 0.02, 0.86, 0.1 + (i % 2) * 0.03, STRAW, { r: [0.4 * (i - 2), 0, (i - 2) * 0.35], j: 0.1 });
    }));
    c.part(legs, c.G('legs', (g) => {
      for (const s of [-1, 1]) {
        g.bone([s * 0.11, 0.66, 0], [s * 0.1, 0.12, 0.02], 0.065, 0.045, 0x6a5538);
        g.box(0.11, 0.09, 0.22, s * 0.1, 0.045, 0.06, 0x2a2231);
        for (let i = 0; i < 4; i++) g.cone(0.014, 0.14, 3, s * 0.1 + (i - 1.5) * 0.03, 0.14, 0.02, STRAW, { r: [0.3, 0, (i - 1.5) * 0.5], j: 0.1 });
      }
    }));
    c.anchor(head, [0, 1.7, 0.1], 'head'); c.anchor(body, [0, 1.25, 0.1], 'chest');
    c.anchor(armL, [0.4, 0.84, 0.12], 'hand_l'); c.anchor(armR, [-0.38, 0.84, 0.12], 'hand_r');
    c.anchor(bow, [0.4, 0.84, 0.5], 'weapon_tip');
    return { body, head, armL, armR, foreR, bow, legs, str: strj };
  },
  tick(r, a, c) {
    const { body, head, armL, armR, foreR, bow, legs, str } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.7, a.sp * 0.5), sk = a.sk;
    let bz = Math.sin(t * 1.3) * 0.025, by = 0, bry = 0, brx = 0;
    // stiff walk: rocking hobble
    bz += Math.sin(ph) * 0.07 * w * f;
    by += Math.abs(Math.sin(ph)) * 0.05 * w * f;
    P(body, 0, by, 0);
    body.rotation.set(brx + 0.03 * Math.sin(t * 0.9) - 0.06 * sk, bry - 0.45 * wd + 0.2 * sk, bz);
    legs.rotation.z = Math.sin(ph) * 0.14 * w; legs.rotation.x = Math.cos(ph) * 0.12 * w; P(legs, 0, by * 0.5, 0);
    legs.rotation.y = 0;
    // bow arm: hangs, then extends forward
    const ex = -1.5 * wd - 0.3 * sk * 0;
    armL.rotation.set(ex + Math.sin(t * 1.1) * 0.03 + Math.sin(ph) * 0.15 * w * f, -0.5 * wd, 0.0 + (1 - wd) * -0.05);
    bow.rotation.x = -ex * 0.95 - 0.0;
    bow.rotation.y = 0;
    // draw amount: pulled with windup, released on strike
    const d = 0.05 + 0.43 * wd * (0.9 + 0.1 * a.wi) + (a.wd > 0.9 ? Math.sin(t * 30) * 0.005 : 0);
    str.scale.set(1, 1, Math.max(0.05, d));
    // draw arm: elbow out/back, forearm forward to the string
    armR.rotation.set(0.0 + Math.sin(t * 1.2 + 1) * 0.03 - Math.sin(ph) * 0.15 * w * f, 0.9 * wd - 0.0, -1.55 * wd);
    foreR.rotation.set(-1.75 * wd, 0, 0);
    // follow-through
    armR.rotation.y += -0.4 * sk; armR.rotation.z += 0.3 * sk;
    foreR.rotation.x += 1.2 * sk;
    head.rotation.set(0.04 * Math.sin(t * 0.8) + 0.08 * wd, 0.4 * wd + Math.sin(t * 0.6) * 0.1, a.stun * Math.sin(t * 4) * 0.3);
  },
};


// ---------------------------------------------------------------- bloatcap
const CAP_PTS = [[0.001, 0.97], [0.36, 0.99], [0.53, 1.03], [0.59, 1.1], [0.53, 1.19], [0.38, 1.26], [0.17, 1.31], [0.001, 1.33]];
function domeY(r) {
  for (let i = 1; i < CAP_PTS.length; i++) {
    const a = CAP_PTS[i - 1], b = CAP_PTS[i];
    if (r <= b[0] || i === CAP_PTS.length - 1) { const t = sat((r - a[0]) / (b[0] - a[0] || 1)); return lerp(a[1], b[1], t); }
  }
  return 1.3;
}
const bloatcap = {
  id: 'bloatcap', name: 'Bloatcap', radius: 0.7, height: 1.3, flying: false, family: 'plant', stride: 3.2, flinch: 1, die: 'sink', dieDur: 0.7,
  build(c) {
    const STEM = 0xc9bd9c, CAP = 0x7e3f8c, CAPD = 0x4d2c5a, SPOT = 0xe8dcb4;
    const body = c.joint(c.fx, [0, 0.5, 0]);
    const cap = c.joint(body, [0, 1.0, 0]);
    const legL = c.joint(c.fx, [0.17, 0.32, 0]), legR = c.joint(c.fx, [-0.17, 0.32, 0]);
    const puffJ = c.joint(cap, [0, 1.15, 0]);
    c.part(body, c.G('stalk', (g) => {
      g.lathe([[0.001, 0.28], [0.27, 0.32], [0.33, 0.5], [0.3, 0.7], [0.21, 0.95], [0.001, 1.0]], 8, 0, 0, 0, STEM);
      g.cone(0.3, 0.1, 8, 0, 0.5, 0, 0xa59a7c, { r: [Math.PI, 0, 0], s: [1.3, 1, 1.3] });
      for (const s of [-1, 1]) {
        g.bone([s * 0.27, 0.66, 0.04], [s * 0.45, 0.5, 0.17], 0.085, 0.075, STEM);
        g.sph(0.09, 0.08, 0.09, s * 0.46, 0.49, 0.18, 0xb4a888);
      }
      g.box(0.16, 0.03, 0.04, 0, 0.5, 0.31, 0x3a2a44, { r: [0, 0, 0] });
    }));
    c.part(cap, c.G('cap', (g) => {
      g.lathe(CAP_PTS, 10, 0, 0, 0, CAP);
      g.cyl(0.58, 0.38, 0.09, 10, 0, 0.97, 0, CAPD, { g: 0 });
      const rnd = mulberry32(21);
      const sp = [[0.3, 0.2], [0.34, 2.0], [0.52, 3.0], [0.55, 4.4], [0.45, 5.4], [0.2, 4.0], [0.1, 0.9], [0.55, 1.0]];
      for (const [r, an] of sp) { const x = Math.cos(an) * r, z = Math.sin(an) * r; g.sph(0.1 + rnd() * 0.04, 0.045, 0.1 + rnd() * 0.04, x, domeY(r) - 0.005, z, SPOT, { seg: [6, 3], j: 0.04, r: [Math.sin(an) * r * 0.9, 0, -Math.cos(an) * r * 0.9] }); }
    }));
    c.gl(cap, c.G('shell', (g) => { g.grad = 0; g.jit = 0; g.lathe(CAP_PTS.map((p) => [p[0] * 1.03, p[1] * 1.0 + 0.008]), 10, 0, 0, 0, 0xc08a20); }), 2);
    c.gl(body, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.07, 0.05, 0.03, s * 0.115, 0.64, 0.26, 0xd8ff50, { r: [0, 0, s * 0.3] }); }));
    c.part(legL, c.G('legL', (g) => { g.cyl(0.11, 0.13, 0.32, 6, 0.17, 0.16, 0, 0xb4a888); g.sph(0.15, 0.07, 0.2, 0.17, 0.05, 0.05, 0x8d8268); }));
    c.part(legR, c.G('legR', (g) => { g.cyl(0.11, 0.13, 0.32, 6, -0.17, 0.16, 0, 0xb4a888); g.sph(0.15, 0.07, 0.2, -0.17, 0.05, 0.05, 0x8d8268); }));
    c.gl(puffJ, c.G('puff', (g) => {
      g.grad = 0; g.jit = 0.15;
      const rnd = mulberry32(8);
      for (let i = 0; i < 22; i++) { const an = rnd() * 6.28, rr = 0.15 + rnd() * 0.7; g.ico(0.04 + rnd() * 0.05, Math.cos(an) * rr, 1.1 + (rnd() - 0.2) * 0.5, Math.sin(an) * rr, i % 2 ? 0x6a9a28 : 0x9a8a38, { d: 0 }); }
    }), 2);
    c.anchor(cap, [0, 1.38, 0], 'head'); c.anchor(body, [0, 0.8, 0.2], 'chest'); c.anchor(cap, [0, 1.2, 0], 'weapon_tip');
    return { body, cap, legL, legR, puffJ };
  },
  tick(r, a, c) {
    const { body, cap, legL, legR, puffJ } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast, a.sp * 0.6), sk = a.sk;
    const sw = a.sw * w * f;
    legL.rotation.x = sw * 0.7; legR.rotation.x = -sw * 0.7;
    P(legL, 0, Math.max(0, -sw) * 0.07, 0); P(legR, 0, Math.max(0, sw) * 0.07, 0);
    const bob = Math.abs(a.sw) * 0.05 * w * f + Math.sin(t * 2.2) * 0.012;
    P(body, 0, bob, 0);
    body.rotation.z = Math.sin(ph) * 0.09 * w * f;
    body.rotation.x = 0.06 * w;
    const pulse = 0.5 + 0.5 * Math.sin(t * (9 + 28 * a.wi));
    // swell
    let sxz = 1 + 0.045 * Math.sin(t * 2.0) + 0.38 * wd * a.wind * (0.8 + 0.2 * pulse) + 0.0;
    let sy = 1 + 0.03 * Math.sin(t * 2.0 + 1) + 0.28 * wd * a.wind;
    // burst: cap pops flat, spores out
    sxz += 0.55 * sk - 0.0; sy -= 0.75 * sk;
    cap.scale.set(sxz, sy, sxz);
    cap.rotation.z = -body.rotation.z * 1.4 + Math.sin(t * 1.3) * 0.02; cap.rotation.x = -0.14 + Math.sin(t * 1.1) * 0.02;
    body.scale.set(1 + 0.12 * wd, 1 - 0.1 * wd * a.wind - 0.1 * sk, 1 + 0.12 * wd);
    body.position.x += Math.sin(t * 45) * 0.012 * wd * a.wi;
    // fuse flash
    c.m.getGlowA().color.setScalar(a.wind * a.wi * (0.35 + 0.65 * pulse) + 0.1 * a.wind + 0.9 * sk);
    const pb = Math.max(sk, a.sp * 0);
    puffJ.scale.setScalar(0.4 + 1.0 * pb); puffJ.visible = pb > 0.02;
    puffJ.userData.k = pb;
    // puff shares the additive material: brightness driven above (windup flash vs burst). fine.
    // stun wobble
    cap.rotation.z += Math.sin(t * 5) * 0.12 * a.stun;
    body.rotation.z += Math.sin(t * 3.7) * 0.08 * a.stun;
  },
};

export const gloam1 = [jackal, jackalAlpha, scarecrow, bloatcap];
