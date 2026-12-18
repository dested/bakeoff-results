// Sunken Reach monsters: drowned, reed_crab, mire_wisp, tide_caller, bog_leech, drowned_knight
import { P } from './core.js';
import { sat, smooth, lerp, mulberry32 } from './kit.js';

const weed = (g, x, y, z, len, col, rnd, segs = 3) => {
  let px = x, py = y, pz = z;
  for (let i = 0; i < segs; i++) {
    const nx = px + (rnd() - 0.5) * 0.08, ny = py - len / segs, nz = pz + (rnd() - 0.3) * 0.06;
    g.bone([px, py, pz], [nx, ny, nz], 0.03 - i * 0.006, 0.026 - i * 0.006, col, { seg: 3 });
    px = nx; py = ny; pz = nz;
  }
};

// ---------------------------------------------------------------- drowned
const drowned = {
  id: 'drowned', name: 'Drowned', radius: 0.5, height: 1.9, flying: false, family: 'undead', stride: 2.0, flinch: 1.1, die: 'fall', riseDur: 1.3,
  build(c) {
    const SKIN = 0x7d9696, SKIN_D = 0x5a7474, RAG = 0x3a4a42, RAG2 = 0x2c3a36, WEED = 0x40703c, WEED2 = 0x2c5030, BARN = 0xd2cdb8;
    const torso = c.joint(c.fx, [0, 1.0, 0]);
    const head = c.joint(torso, [0, 1.55, 0.12]);
    const armL = c.joint(torso, [0.36, 1.5, 0.0]), armR = c.joint(torso, [-0.36, 1.5, 0.0]);
    const legL = c.joint(c.fx, [0.15, 0.9, 0]), legR = c.joint(c.fx, [-0.15, 0.9, 0]);
    c.part(torso, c.G('torso', (g) => {
      const rnd = mulberry32(4);
      g.sph(0.31, 0.34, 0.23, 0, 1.3, 0.0, SKIN);
      g.sph(0.28, 0.3, 0.22, 0, 1.0, 0.06, SKIN);
      g.sph(0.23, 0.22, 0.19, 0, 1.42, -0.2, SKIN_D);
      g.sph(0.16, 0.12, 0.17, 0.31, 1.46, 0, SKIN_D); g.sph(0.16, 0.12, 0.17, -0.31, 1.46, 0, SKIN_D);
      g.sph(0.27, 0.15, 0.21, 0, 0.88, 0, SKIN_D);
      g.lathe([[0.3, 0.2], [0.3, -0.05], [0.34, -0.38]], 8, 0, 1.08, 0, RAG);
      for (let i = 0; i < 8; i++) { const an = i / 8 * 6.28; g.cone(0.07, 0.2 + (i % 3) * 0.07, 3, Math.cos(an) * 0.33, 0.66, Math.sin(an) * 0.3, i % 2 ? RAG : RAG2, { r: [Math.PI, 0, 0] }); }
      g.box(0.22, 0.38, 0.03, 0, 0.7, 0.26, RAG2);
      for (let i = 0; i < 6; i++) { const x = -0.3 + i * 0.12; weed(g, x, 1.5 - (i % 2) * 0.1, 0.2 - (i % 3) * 0.2, 0.6 + (i % 3) * 0.15, i % 2 ? WEED : WEED2, rnd); }
      for (let i = 0; i < 14; i++) { const an = rnd() * 6.28, y = 1.0 + rnd() * 0.6; const rr = 0.29; g.cone(0.03, 0.09, 4, Math.cos(an) * rr * 0.9, y, Math.sin(an) * rr * 0.8 - 0.06, BARN, { r: [Math.sin(an) * 1.3, 0, -Math.cos(an) * 1.3], j: 0.1 }); }
    }));
    c.part(head, c.G('head', (g) => {
      const rnd = mulberry32(6);
      g.bone([0, 1.5, 0.03], [0, 1.64, 0.17], 0.08, 0.07, SKIN_D);
      g.sph(0.17, 0.2, 0.18, 0, 1.72, 0.2, SKIN);
      g.box(0.17, 0.08, 0.14, 0, 1.54, 0.3, SKIN_D, { r: [0.55, 0, 0] });
      for (const s of [-1, 1]) {
        g.sph(0.045, 0.05, 0.03, s * 0.075, 1.74, 0.355, 0x142020, { seg: [5, 4] });
        g.cone(0.04, 0.09, 4, s * 0.17, 1.7, 0.2, SKIN_D, { r: [0, 0, -s * 1.6] });
      }
      g.cone(0.035, 0.08, 4, 0, 1.68, 0.37, SKIN_D, { r: [1.2, 0, 0] });
      for (let i = 0; i < 4; i++) g.cone(0.025, 0.06, 4, 0.1 + i * 0.03, 1.8 + (i % 2) * 0.06, 0.12, BARN, { r: [0.3, 0, -0.8], j: 0.1 });
      for (let i = 0; i < 7; i++) weed(g, (i - 3) * 0.05, 1.88 - Math.abs(i - 3) * 0.015, 0.14 - (i % 2) * 0.12, 0.35 + (i % 3) * 0.12, i % 2 ? WEED : WEED2, rnd, 2);
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.box(0.045, 0.03, 0.02, s * 0.075, 1.74, 0.365, 0xd8f4ff); }));
    for (const [arm, s] of [[armL, 1], [armR, -1]]) {
      c.part(arm, c.G('arm' + s, (g) => {
        const rnd = mulberry32(9 + s);
        const sh = [s * 0.36, 1.52, 0], el = [s * 0.42, 1.14, 0.08], wr = [s * 0.42, 0.8, 0.26];
        g.bone(sh, el, 0.085, 0.07, SKIN); g.bone(el, wr, 0.07, 0.05, SKIN_D);
        g.sph(0.06, 0.07, 0.07, wr[0], wr[1] - 0.02, wr[2], SKIN_D);
        for (let i = -1; i <= 1; i++) g.bone([wr[0] + i * 0.03, wr[1] - 0.05, wr[2]], [wr[0] + i * 0.04, wr[1] - 0.2, wr[2] + 0.08], 0.018, 0.008, 0xc8d4cc, { seg: 3 });
        weed(g, el[0], el[1], el[2] - 0.03, 0.45, WEED, rnd);
        for (let i = 0; i < 3; i++) g.cone(0.03, 0.08, 4, s * (0.4 + i * 0.01), 1.38 - i * 0.12, 0.0 - 0.04, BARN, { r: [-0.3, 0, -s * 1.2] });
      }));
    }
    for (const [leg, s] of [[legL, 1], [legR, -1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.15;
        g.bone([x, 0.92, 0], [x + s * 0.02, 0.5, 0.1], 0.11, 0.08, SKIN); g.bone([x + s * 0.02, 0.5, 0.1], [x + s * 0.02, 0.08, 0.05], 0.075, 0.06, SKIN_D);
        g.box(0.12, 0.07, 0.28, x + s * 0.02, 0.035, 0.13, SKIN_D);
        g.cone(0.03, 0.08, 4, x + s * 0.1, 0.55, 0.12, BARN, { r: [0, 0, -s * 1.3] });
        g.bone([x, 0.45, 0.12], [x + 0.02, 0.1, 0.18], 0.03, 0.02, WEED, { seg: 3 });
      }));
    }
    c.anchor(head, [0, 1.75, 0.3], 'head'); c.anchor(torso, [0, 1.35, 0.2], 'chest');
    c.anchor(armR, [-0.42, 0.75, 0.3], 'hand_r'); c.anchor(armL, [0.42, 0.75, 0.3], 'hand_l'); c.anchor(armL, [0.4, 0.6, 0.6], 'weapon_tip');
    return { torso, head, armL, armR, legL, legR };
  },
  tick(r, a, c) {
    const { torso, head, armL, armR, legL, legR } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.5, a.sp * 0.6), sk = a.sk;
    const sw = a.sw * w * f;
    const rs = 1 - a.rise;   // rising out of the ground: lunge-forward reach
    legL.rotation.x = sw * 0.5 + 0.3 * rs; legR.rotation.x = -sw * 0.5 - 0.2 * rs;
    P(legL, 0, Math.max(0, -sw) * 0.06, 0); P(legR, 0, Math.max(0, sw) * 0.06, 0);
    P(torso, 0, Math.sin(t * 1.4) * 0.015 - Math.abs(a.cw) * 0.04 * w * f - 0.05 * wd, 0.2 * sk - 0.05 * wd);
    torso.rotation.set(0.28 + 0.08 * w - 0.35 * wd + 0.45 * sk + 0.8 * rs, Math.sin(ph) * 0.14 * w * f, Math.sin(ph) * 0.07 * w * f + Math.sin(t * 0.9) * 0.03);
    const ax = -0.2 - 2.15 * wd + 0.0 * sk;
    const arm = (a2, s) => {
      const lag = Math.sin(ph + (s > 0 ? 0 : Math.PI) + 0.8) * 0.4 * w * f;
      const pose = a.u < 0 ? lerp(-0.2, -2.35, -a.u) : lerp(-0.2, 0.15, a.u);
      a2.rotation.set(pose + lag - 1.3 * rs + Math.sin(t * 1.2 + s) * 0.04, s * -0.55 * sk, s * (0.12 + 0.38 * wd - 0.0 * sk) + s * 0.0 + Math.sin(t * 0.8 + s) * 0.03);
    };
    arm(armL, 1); arm(armR, -1);
    head.rotation.set(0.3 + 0.06 * Math.sin(t * 0.8) - 0.4 * wd - 0.3 * rs, Math.sin(t * 0.5) * 0.15, Math.sin(t * 0.6) * 0.14 + a.stun * Math.sin(t * 4) * 0.35);
  },
};

// ---------------------------------------------------------------- reed crab
const reedCrab = {
  id: 'reed_crab', name: 'Reed Crab', radius: 0.9, height: 1.0, flying: false, family: 'beast', stride: 3.5, flinch: 0.7, die: 'sink', dieDur: 0.8, riseDur: 0.9, sinkDepth: 1.3,
  build(c) {
    const SH = 0x5f7f55, SHD = 0x3e5a44, GREY = 0x6a7a85, CLAW = 0x6e8a5c, TIP = 0xd8d0b4, REED = 0x6f9a4a, CATT = 0x6a4a30;
    const shell = c.joint(c.fx, [0, 0.5, 0]);
    const legsL = c.joint(shell, [0.55, 0.5, 0]), legsR = c.joint(shell, [-0.55, 0.5, 0]);
    const clawL = c.joint(shell, [0.5, 0.55, 0.4]), clawR = c.joint(shell, [-0.5, 0.55, 0.4]);
    const pincL = c.joint(clawL, [0.55, 0.64, 1.1]), pincR = c.joint(clawR, [-0.55, 0.64, 1.1]);
    const guard = c.joint(shell, [0, 0.85, 1.3]);
    c.part(shell, c.G('shell', (g) => {
      const rnd = mulberry32(2);
      g.sph(0.8, 0.3, 0.64, 0, 0.55, 0, SH, { seg: [8, 5] });
      g.sph(0.7, 0.16, 0.56, 0, 0.62, 0.0, GREY, { seg: [8, 4] });
      g.cyl(0.8, 0.82, 0.07, 10, 0, 0.5, 0, SHD, { s: [1, 1, 0.8] });
      for (let i = 0; i < 7; i++) { const an = -2.4 + i * 0.8; g.cone(0.07, 0.22, 4, Math.sin(an) * 0.5, 0.78, Math.cos(an) * 0.3 - 0.1, SHD, { r: [0.2, 0, 0] }); }
      // reeds
      for (let i = 0; i < 7; i++) {
        const x = (rnd() - 0.5) * 0.9, z = -0.1 - rnd() * 0.4;
        g.cone(0.025, 0.5 + rnd() * 0.25, 3, x, 0.95, z, i % 3 ? REED : 0x587f3a, { r: [(rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.7], j: 0.1 });
      }
      g.cyl(0.02, 0.02, 0.35, 4, 0.3, 1.05, -0.35, CATT); g.cyl(0.04, 0.04, 0.16, 5, 0.3, 1.33, -0.35, CATT);
      // barnacles / shell nodules
      for (let i = 0; i < 6; i++) { const an = rnd() * 6.28, rr = 0.2 + rnd() * 0.5; g.cone(0.045, 0.07, 4, Math.cos(an) * rr, 0.7 - rr * 0.15, Math.sin(an) * rr * 0.7, 0xc8c2aa, { j: 0.1 }); }
      // eye stalks + mouth
      for (const s of [-1, 1]) { g.bone([s * 0.18, 0.72, 0.5], [s * 0.22, 0.97, 0.56], 0.04, 0.03, SHD, { seg: 4 }); g.sph(0.06, 0.06, 0.06, s * 0.22, 1.0, 0.57, SH, { seg: [5, 4] }); }
      g.box(0.3, 0.08, 0.1, 0, 0.5, 0.62, 0x2a3a30);
    }));
    c.gl(shell, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.sph(0.042, 0.042, 0.042, s * 0.22, 1.0, 0.61, 0xd0ff70, { seg: [5, 4] }); }));
    for (const [legs, s] of [[legsL, 1], [legsR, -1]]) {
      c.part(legs, c.G('legs' + s, (g) => {
        for (let i = 0; i < 4; i++) {
          const z0 = 0.3 - i * 0.2;
          g.bone([s * 0.6, 0.5, z0], [s * 1.0, 0.75, z0 - 0.04], 0.07, 0.055, SH, { seg: 4 });
          g.bone([s * 1.0, 0.75, z0 - 0.04], [s * 1.22, 0.0, z0 - 0.1], 0.055, 0.025, GREY, { seg: 4 });
        }
      }));
    }
    for (const [claw, pinc, s] of [[clawL, pincL, 1], [clawR, pincR, -1]]) {
      c.part(claw, c.G('claw' + s, (g) => {
        g.sph(0.2, 0.18, 0.2, s * 0.5, 0.55, 0.4, SH);
        g.bone([s * 0.5, 0.55, 0.4], [s * 0.82, 0.52, 0.62], 0.15, 0.13, SH); g.bone([s * 0.82, 0.52, 0.62], [s * 0.62, 0.54, 0.95], 0.13, 0.15, SH);
        g.sph(0.27, 0.21, 0.34, s * 0.55, 0.56, 1.12, CLAW);
        g.sph(0.2, 0.06, 0.27, s * 0.55, 0.72, 1.12, SHD);
        // fixed lower prong (curving inward)
        g.bone([s * 0.55, 0.52, 1.25], [s * 0.5, 0.46, 1.6], 0.15, 0.09, CLAW); g.bone([s * 0.5, 0.46, 1.6], [s * 0.38, 0.5, 1.82], 0.09, 0.02, TIP);
        for (let i = 0; i < 3; i++) g.cone(0.02, 0.07, 3, s * (0.5 - i * 0.03), 0.55, 1.4 + i * 0.12, TIP, { r: [0, 0, 0] });
      }));
      c.part(pinc, c.G('pinc' + s, (g) => {
        g.bone([s * 0.55, 0.66, 1.2], [s * 0.5, 0.64, 1.6], 0.14, 0.09, CLAW); g.bone([s * 0.5, 0.64, 1.6], [s * 0.37, 0.6, 1.82], 0.09, 0.02, TIP);
        for (let i = 0; i < 3; i++) g.cone(0.02, 0.07, 3, s * (0.5 - i * 0.03), 0.58, 1.4 + i * 0.12, TIP, { r: [Math.PI, 0, 0] });
      }));
    }
    c.gl(guard, c.G('guard', (g) => {
      g.grad = 0; g.jit = 0;
      g.tor(0.95, 0.045, 0, 0.85, 1.3, 0x6af0c0, { r: [0, 0, 0], arc: Math.PI, seg: [4, 16] });
      g.tor(0.75, 0.03, 0, 0.85, 1.3, 0x40c0ff, { r: [0, 0, 0], arc: Math.PI, seg: [4, 14] });
      g.poly([[-0.9, 0], [-0.55, 0.72], [0, 0.95], [0.55, 0.72], [0.9, 0]], 0.01, 0, 0.88, 1.3, 0x1a4a48, { r: [0, 0, 0] });
    }), 2);
    c.anchor(shell, [0, 1.0, 0.5], 'head'); c.anchor(shell, [0, 0.7, 0], 'chest'); c.anchor(pincR, [-0.4, 0.6, 1.8], 'hand_r'); c.anchor(pincL, [0.4, 0.6, 1.8], 'hand_l'); c.anchor(pincL, [0.0, 0.6, 1.8], 'weapon_tip');
    return { shell, legsL, legsR, clawL, clawR, pincL, pincR, guard };
  },
  tick(r, a, c) {
    const { shell, legsL, legsR, clawL, clawR, pincL, pincR, guard } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.6), sk = a.sk, g = a.sp;
    const sw = a.sw * w, cw = a.cw * w;
    shell.rotation.y = 1.3 * w * (1 - 0.0) * (1 - Math.max(g, a.wind, a.sk) * 0.5);
    P(shell, 0, Math.abs(sw) * 0.03 - 0.1 * g - 0.06 * wd + Math.sin(t * 1.8) * 0.01, 0.4 * sk);
    shell.rotation.x = -0.12 * wd + 0.06 * sk;
    shell.rotation.z = Math.sin(ph * 1.0) * 0.05 * w;
    legsL.rotation.set(0, cw * 0.3, sw * 0.28); legsR.rotation.set(0, -cw * 0.3, -sw * 0.28);
    // legs lift on the other phase
    legsL.rotation.z = Math.sin(ph) * 0.26 * w; legsR.rotation.z = -Math.sin(ph + Math.PI) * 0.26 * w;
    P(legsL, 0, 0, 0);
    // claws
    const idleSway = Math.sin(t * 1.3) * 0.04;
    const open = 0.18 + 0.1 * Math.sin(t * 0.9) + 0.6 * wd * (0.85 + 0.15 * a.wi) - 0.0;
    let pa = -open;
    if (a.u > 0) pa = -open * (1 - smooth(a.u * 1.6));      // snap shut at the strike peak
    pa = lerp(pa, 0, g);
    const tw = Math.sin(t * 45) * 0.03 * wd * a.wi;
    clawL.rotation.set(-0.4 * wd + 0.12 * sk + idleSway - 0.45 * g + Math.sin(ph) * 0.1 * w, -0.1 - 1.0 * g + (-0.15) * sk + tw, 0);
    clawR.rotation.set(-0.4 * wd + 0.12 * sk - idleSway - 0.45 * g - Math.sin(ph) * 0.1 * w, 0.1 + 1.0 * g + 0.15 * sk - tw, 0);
    P(clawL, 0, 0.1 * g, 0); P(clawR, 0, 0.2 * g, 0);
    pincL.rotation.x = pa; pincR.rotation.x = pa;
    pincL.rotation.y = 0; pincR.rotation.y = 0;
    // let pincer joints follow their claw: they are children of claw joints so they inherit rotation.
    guard.visible = g > 0.03;
    guard.scale.setScalar(0.4 + 0.6 * g);
    c.m.getGlowA().color.setScalar(g * (0.8 + 0.2 * Math.sin(t * 8)));
  },
};

// ---------------------------------------------------------------- mire wisp
const mireWisp = {
  id: 'mire_wisp', name: 'Mire Wisp', radius: 0.45, height: 1.3, flying: true, hover: 0.5, family: 'spirit', stride: 1.0, flinch: 1.3, die: 'shrink', dieDur: 0.5,
  build(c) {
    const RUST = 0x7a4e30, RUST2 = 0x57392a, RUSTO = 0x9a5a2a;
    const lamp = c.joint(c.fx, [0, 0.85, 0]);
    const flame = c.joint(lamp, [0, 0.85, 0]);
    c.part(lamp, c.G('cage', (g) => {
      g.cyl(0.26, 0.2, 0.07, 6, 0, 0.5, 0, RUST2);
      g.cone(0.31, 0.2, 6, 0, 1.18, 0, RUST);
      g.cyl(0.05, 0.08, 0.1, 5, 0, 1.3, 0, RUST2);
      g.tor(0.07, 0.016, 0, 1.4, 0, RUSTO, { seg: [4, 8] });
      g.tor(0.05, 0.014, 0, 1.49, 0, RUST2, { r: [0, Math.PI / 2, 0], seg: [4, 8] });
      for (let i = 0; i < 6; i++) {
        if (i === 4) continue;
        const an = i / 6 * 6.28;
        g.bone([Math.cos(an) * 0.25, 0.53, Math.sin(an) * 0.25], [Math.cos(an) * 0.29, 1.1, Math.sin(an) * 0.29], 0.022, 0.02, i % 2 ? RUST : RUSTO, { seg: 4 });
      }
      g.tor(0.285, 0.018, 0, 0.8, 0, RUST2, { r: [Math.PI / 2, 0, 0], seg: [4, 12] });
      g.tor(0.29, 0.018, 0, 1.05, 0, RUST, { r: [Math.PI / 2, 0, 0], seg: [4, 12] });
      g.bone([0.2, 0.5, 0.1], [0.22, 0.36, 0.12], 0.015, 0.012, RUST2, { seg: 3 });
      g.tor(0.025, 0.007, 0.22, 0.34, 0.12, RUST2, { seg: [3, 6] });
      g.tor(0.025, 0.007, -0.15, 0.4, -0.18, RUSTO, { seg: [3, 6] });
      g.box(0.1, 0.08, 0.02, 0, 0.58, 0.27, RUST2);
    }));
    c.gl(flame, c.G('flame', (g) => {
      g.grad = 0; g.jit = 0.05;
      g.sph(0.13, 0.17, 0.13, 0, 0.82, 0, 0xc8ffd0, { seg: [7, 5] }); g.cone(0.1, 0.25, 6, 0, 1.05, 0, 0x9af0b0);
    }));
    c.gl(flame, c.G('flameO', (g) => {
      g.grad = 0; g.jit = 0.05;
      g.sph(0.2, 0.25, 0.2, 0, 0.84, 0, 0x1a8a46, { seg: [7, 5] }); g.cone(0.15, 0.36, 6, 0, 1.1, 0, 0x1a8a46);
      g.cone(0.07, 0.2, 4, 0.08, 0.6, 0.05, 0x1a8a46, { r: [Math.PI, 0, 0.3] });
    }), 2);
    c.anchor(flame, [0, 0.9, 0.3], 'weapon_tip'); c.anchor(lamp, [0, 1.1, 0], 'head'); c.anchor(lamp, [0, 0.85, 0], 'chest');
    return { lamp, flame };
  },
  tick(r, a, c) {
    const { lamp, flame } = r;
    const t = a.t + a.idp * 3, w = a.walk;
    const wd = Math.max(a.wd, a.cast * 0.6), sk = a.sk, sp = a.sp;
    const fl = 1 + 0.09 * Math.sin(t * 14) + 0.06 * Math.sin(t * 23);
    P(lamp, 0, Math.sin(t * 1.9) * 0.08 + 0.03 + 0.0 * w, -0.3 * sk + 0.05 * wd);
    lamp.rotation.set(0.15 * w + 0.3 * sk - 0.15 * wd, Math.sin(t * 0.7) * 0.3, Math.sin(t * 1.5) * 0.07 + Math.sin(t * 38) * 0.03 * wd + a.stun * Math.sin(t * 5) * 0.3);
    // flame swells in windup, flares forward on shot
    const s = fl * (1 + 0.55 * wd * a.wind * (0.85 + 0.15 * a.wi) + 0.2 * sk);
    flame.scale.set(s, s * (1 + 0.2 * sk), s * (1 + 0.5 * sk));
    flame.rotation.y = t * 1.5;
    // blink (special): shrink + flicker, game teleports it
    const bl = sp;
    const fk = bl > 0.02 ? (0.5 + 0.5 * Math.sin(t * 70)) : 1;
    const bs = Math.max(0.001, 1 - bl * 0.97) * (bl > 0.02 ? 0.4 + 0.6 * fk : 1);
    r.lamp.scale.setScalar(bs);
    c.glow.color.setScalar(1 + 1.1 * wd + 0.9 * sk);
    c.m.getGlowA().color.setScalar(0.6 + 0.12 * Math.sin(t * 9) + 0.8 * wd + 0.9 * sk);
  },
};

// ---------------------------------------------------------------- tide caller
const tideCaller = {
  id: 'tide_caller', name: 'Tide Caller', radius: 0.5, height: 2.1, flying: false, family: 'beast', stride: 2.6, flinch: 1.1, die: 'fall',
  build(c) {
    const ROBE = 0x35525c, ROBE2 = 0x233a44, SKINF = 0x5f9288, FIN = 0x4a8a86, FINO = 0xd8885a, DRIFT = 0xa59a82, CORAL = 0xd8695a, CORAL2 = 0xe8dcc8;
    const body = c.joint(c.fx, [0, 1.0, 0]);
    const head = c.joint(body, [0, 1.72, 0.1]);
    const armR = c.joint(body, [-0.3, 1.62, 0.0]), armL = c.joint(body, [0.3, 1.62, 0.0]);
    const staff = c.joint(armR, [-0.4, 1.0, 0.3]);
    c.part(body, c.G('body', (g) => {
      g.lathe([[0.52, 0.0], [0.4, 0.5], [0.3, 1.0], [0.27, 1.45], [0.2, 1.68], [0.001, 1.72]], 8, 0, 0.0, 0, ROBE);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.28, rr = 0.5; g.cone(0.1, 0.25 + (i % 3) * 0.08, 3, Math.cos(an) * rr, 0.1, Math.sin(an) * rr, i % 2 ? ROBE : ROBE2, { r: [Math.PI, 0, 0] }); }
      g.sph(0.18, 0.1, 0.18, 0.3, 1.62, 0, ROBE2); g.sph(0.18, 0.1, 0.18, -0.3, 1.62, 0, ROBE2);
      g.tor(0.3, 0.03, 0, 1.12, 0.0, 0xc8b890, { r: [Math.PI / 2, 0, 0], seg: [3, 8] });
      for (let i = 0; i < 5; i++) { const an = -0.7 + i * 0.35; g.cone(0.035, 0.07, 5, Math.sin(an) * 0.3, 1.1, Math.cos(an) * 0.3, CORAL2, { r: [1.5, 0, 0], j: 0.1 }); }
      // back fin + tail fins
      g.poly([[0, 0], [0.2, 0.55], [0.05, 0.9], [-0.15, 0.6], [-0.2, 0.0]], 0.03, 0, 1.0, -0.28, FIN, { r: [0, Math.PI / 2, 0], s: [1, 1, 1] });
      g.poly([[0, 0], [0.35, -0.55], [-0.02, -0.5]], 0.03, 0, 0.7, -0.4, FINO, { r: [0, Math.PI / 2, 0] });
      for (const s of [-1, 1]) g.box(0.02, 0.1, 0.01, s * 0.1, 1.74, 0.17, 0x142830);
    }));
    c.part(head, c.G('head', (g) => {
      g.bone([0, 1.62, 0.02], [0, 1.8, 0.14], 0.1, 0.09, SKINF);
      g.sph(0.15, 0.17, 0.27, 0, 1.92, 0.2, SKINF, { seg: [8, 5] });
      g.sph(0.1, 0.07, 0.12, 0, 1.82, 0.42, SKINF);
      g.box(0.14, 0.022, 0.1, 0, 1.79, 0.46, 0x20343a);
      for (const s of [-1, 1]) { g.cone(0.015, 0.05, 3, s * 0.03, 1.8, 0.5, 0xeee6d2, { r: [Math.PI, 0, 0] }); g.sph(0.09, 0.09, 0.09, s * 0.14, 1.94, 0.24, 0x2a4a46, { seg: [6, 4] }); g.bone([s * 0.04, 1.77, 0.46], [s * 0.08, 1.5, 0.5], 0.01, 0.006, 0xc8e0d0, { seg: 3 }); g.bone([s * 0.14, 1.85, 0.26], [s * 0.18, 1.55, 0.2], 0.012, 0.005, 0xc8e0d0, { seg: 3 }); }
      // head crest fin
      g.poly([[0.0, 0.0], [0.05, 0.3], [-0.08, 0.5], [-0.24, 0.3], [-0.3, 0.0]], 0.03, 0, 2.02, 0.28, FIN, { r: [0, Math.PI / 2, 0] });
      g.poly([[0.0, 0.0], [-0.12, 0.2], [-0.24, 0.12]], 0.025, 0, 2.18, 0.02, FINO, { r: [0, Math.PI / 2, 0] });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) g.sph(0.06, 0.06, 0.06, s * 0.16, 1.95, 0.27, 0x40ffd8, { seg: [6, 4] }); }));
    c.part(armR, c.G('armR', (g) => {
      const sh = [-0.3, 1.64, 0], el = [-0.4, 1.35, 0.1], hd = [-0.4, 1.05, 0.3];
      g.bone(sh, el, 0.07, 0.055, ROBE); g.bone(el, hd, 0.055, 0.04, SKINF); g.sph(0.06, 0.06, 0.06, hd[0], hd[1], hd[2], SKINF);
      g.poly([[0, 0], [0.12, -0.2], [0.02, -0.34], [-0.02, -0.1]], 0.015, el[0] - 0.04, el[1] - 0.02, el[2] - 0.05, FIN, { r: [0, 0.5, 0] });
    }));
    c.part(armL, c.G('armL', (g) => {
      const sh = [0.3, 1.64, 0], el = [0.4, 1.35, 0.1], hd = [0.4, 1.05, 0.3];
      g.bone(sh, el, 0.07, 0.055, ROBE); g.bone(el, hd, 0.055, 0.04, SKINF); g.sph(0.06, 0.06, 0.06, hd[0], hd[1], hd[2], SKINF);
      g.poly([[0, 0], [-0.12, -0.2], [-0.02, -0.34], [0.02, -0.1]], 0.015, el[0] + 0.04, el[1] - 0.02, el[2] - 0.05, FIN, { r: [0, -0.5, 0] });
      for (let i = -1; i <= 1; i++) g.bone([hd[0] + i * 0.025, hd[1], hd[2]], [hd[0] + i * 0.04, hd[1] - 0.12, hd[2] + 0.08], 0.012, 0.006, SKINF, { seg: 3 });
    }));
    c.part(staff, c.G('staff', (g) => {
      const x = -0.4, z = 0.3;
      g.bone([x, 0.0, z], [x + 0.03, 1.2, z], 0.045, 0.035, DRIFT); g.bone([x + 0.03, 1.2, z], [x, 2.15, z], 0.035, 0.03, DRIFT);
      g.cone(0.05, 0.1, 4, x, 0.02, z, 0x3a3228, { r: [Math.PI, 0, 0] });
      for (let i = 0; i < 4; i++) g.cone(0.025, 0.06, 4, x + 0.03, 0.25 + i * 0.07, z + 0.03, 0xd8d2b8, { r: [0.3, 0, 0.6], j: 0.1 });
      // coral crown
      const tips = [[-0.26, 2.52, 0.0], [0.0, 2.6, 0.18], [0.24, 2.5, 0.0], [0.05, 2.45, -0.24], [-0.12, 2.38, 0.2]];
      tips.forEach((tp, i) => {
        g.bone([x, 2.12, z], [x + tp[0] * 0.5, 2.3, z + tp[2] * 0.5], 0.035, 0.028, i % 2 ? CORAL : CORAL2);
        g.bone([x + tp[0] * 0.5, 2.3, z + tp[2] * 0.5], [x + tp[0], tp[1], z + tp[2]], 0.028, 0.012, i % 2 ? CORAL : CORAL2);
        g.cone(0.02, 0.1, 3, x + tp[0] * 0.7, 2.42, z + tp[2] * 0.7, CORAL, { r: [0, 0, 0.7] });
      });
    }));
    c.gl(staff, c.G('pearl', (g) => { g.grad = 0; g.jit = 0; g.ico(0.085, -0.4, 2.36, 0.3, 0x40f0d0, { d: 1 }); }));
    c.gl(staff, c.G('pearlA', (g) => { g.grad = 0; g.jit = 0; g.ico(0.17, -0.4, 2.36, 0.3, 0x1a8a88, { d: 1 }); }), 2);
    c.anchor(head, [0, 1.95, 0.4], 'head'); c.anchor(body, [0, 1.5, 0.2], 'chest'); c.anchor(staff, [-0.4, 2.36, 0.3], 'weapon_tip');
    c.anchor(armR, [-0.4, 1.05, 0.3], 'hand_r'); c.anchor(armL, [0.4, 1.05, 0.3], 'hand_l');
    return { body, head, armR, armL, staff };
  },
  tick(r, a, c) {
    const { body, head, armR, armL, staff } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = a.wd, ca = a.cast, kick = a.kick;
    P(body, 0, Math.abs(a.sw) * 0.04 * w * f + Math.sin(t * 1.4) * 0.012, 0);
    body.rotation.set(0.05 + 0.05 * w - 0.12 * wd + 0.15 * ca + 0.25 * a.sk, Math.sin(ph) * 0.06 * w * f, Math.sin(ph) * 0.05 * w * f);
    // windup: both arms up; cast: staff arm forward then jab
    const rx = -0.12 - 2.6 * wd - 1.15 * ca - 0.4 * a.sk + 0.05 * Math.sin(ph) * w;
    armR.rotation.set(rx + Math.sin(t * 1.1) * 0.03 + 0.5 * kick * ca, 0.15 * wd, -0.1 * wd);
    armL.rotation.set(-0.12 - 2.7 * wd - 0.9 * ca - 0.6 * a.sk - Math.sin(ph) * 0.2 * w * f, -0.15 * wd, 0.1 + 0.2 * wd);
    // staff counter-rotates to stay (mostly) upright, tilts forward on cast / jab
    staff.rotation.x = -armR.rotation.x * 0.9 + 0.65 * ca + 0.3 * kick * ca - 0.0 * wd;
    P(staff, 0, 0, 0);
    head.rotation.set(-0.1 * wd - 0.2 * ca + 0.04 * Math.sin(t * 0.8), Math.sin(t * 0.5) * 0.18 + a.stun * Math.sin(t * 4) * 0.35, a.stun * 0.2 * Math.sin(t * 3));
    const g = 0.55 + 0.15 * Math.sin(t * 5) + 1.5 * wd * a.wi + 1.3 * ca + 1.2 * kick * ca;
    c.glow.color.setScalar(1 + 0.8 * wd + 1.0 * ca);
    c.m.getGlowA().color.setScalar(g);
  },
};

// ---------------------------------------------------------------- bog leech
const bogLeech = {
  id: 'bog_leech', name: 'Bog Leech', radius: 0.35, height: 0.5, flying: false, family: 'slime', stride: 4.0, flinch: 1.5, die: 'sink', dieDur: 0.6, riseDur: 0.8, sinkDepth: 0.8,
  build(c) {
    const SK = 0x2c4a2c, SK2 = 0x3a5e30, BELLY = 0x7a8a4a, SPOT = 0x9aa244, TEETH = 0xeee6d0;
    const rear = c.joint(c.fx, [0, 0.2, -0.62]);
    const mid = c.joint(rear, [0, 0.2, -0.18]);
    const front = c.joint(mid, [0, 0.2, 0.2]);
    const rp = [0.05, 0.1, 0.15, 0.18, 0.2, 0.21, 0.2, 0.18, 0.15, 0.11, 0.08];
    const seg = (g, lo, hi) => {
      for (let i = lo; i < hi; i++) {
        const z = -0.65 + i * 0.125, r = rp[i];
        g.sph(r * 0.95, r * 0.8, 0.095, 0, r * 0.8, z, i % 2 ? SK2 : SK, { seg: [7, 5] });
        g.sph(r * 0.7, r * 0.3, 0.1, 0, r * 0.25, z, BELLY, { seg: [6, 3], g: 0.1 });
        if (i > 1 && i < 9) g.sph(r * 0.3, 0.02, 0.05, 0, r * 1.6 - 0.01, z, SPOT, { seg: [5, 3], j: 0.05 });
      }
    };
    c.part(rear, c.G('rear', (g) => seg(g, 0, 3)));
    c.part(mid, c.G('mid', (g) => seg(g, 3, 6)));
    c.part(front, c.G('front', (g) => {
      seg(g, 6, 11);
      // sucker mouth ring with teeth
      g.tor(0.085, 0.035, 0, 0.17, 0.74, SK2, { seg: [5, 9] });
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.28; g.cone(0.014, 0.05, 3, Math.cos(an) * 0.07, 0.17 + Math.sin(an) * 0.07, 0.76, TEETH, { r: [Math.PI / 2, 0, 0], j: 0.05 }); }
      g.cyl(0.06, 0.06, 0.02, 8, 0, 0.17, 0.72, 0x4a1416, { r: [Math.PI / 2, 0, 0], g: 0 });
    }));
    c.gl(front, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; for (const s of [-1, 1]) for (const k of [0, 1]) g.sph(0.014, 0.014, 0.014, s * (0.07 + k * 0.03), 0.28 + k * 0.01, 0.6 - k * 0.07, 0xff6040, { seg: [4, 3] }); }));
    c.anchor(front, [0, 0.17, 0.78], 'weapon_tip'); c.anchor(front, [0, 0.25, 0.6], 'head'); c.anchor(mid, [0, 0.3, 0], 'chest');
    return { rear, mid, front };
  },
  tick(r, a, c) {
    const { rear, mid, front } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free;
    const wd = Math.max(a.wd, a.cast * 0.5, a.sp * 0.5), sk = a.sk;
    const und = Math.sin(a.ph * 1.0) * 0.55 * w * f + Math.sin(t * 1.4) * 0.12;
    const und2 = Math.sin(a.ph + 1.2) * 0.45 * w * f + Math.sin(t * 1.6 + 1) * 0.1;
    // inch-worm: scale the chain along z while moving
    const inch = 1 + Math.sin(a.ph * 0.5) * 0.14 * w * f;
    rear.rotation.set(-0.15 * wd + 0.04 * a.stun, und * 0.5 + 0.4 * wd, 0);
    mid.rotation.set(-0.45 * wd + 0.1 * sk, und2 - 0.5 * wd, 0);
    front.rotation.set(-1.1 * wd + 0.9 * sk + Math.sin(t * 2) * 0.06 + a.stun * Math.sin(t * 4) * 0.3, -und * 0.6 + Math.sin(t * 30) * 0.04 * wd * a.wi, 0);
    P(rear, 0, 0.0, 0.6 * sk + 0.0);
    rear.scale.set(1, 1, inch); mid.scale.set(1, 1 + 0.15 * wd, inch);
    P(mid, 0, 0.1 * wd, 0.0);
  },
};

// ---------------------------------------------------------------- drowned knight
const drownedKnight = {
  id: 'drowned_knight', name: 'Drowned Knight', radius: 0.7, height: 2.4, flying: false, family: 'undead', stride: 1.7, flinch: 0.5, die: 'fall', dieDur: 1.1, fallLift: 0.8,
  build(c) {
    const ST = 0x625f5a, ST2 = 0x47443f, RUST = 0x7b4a2e, PAT = 0x3f6b66, SHELL = 0xd2cbb2, WEED = 0x2f5c3a, WEED2 = 0x3d7040, DK = 0x24231f;
    const torso = c.joint(c.fx, [0, 1.15, 0]);
    const head = c.joint(torso, [0, 1.98, 0]);
    const armR = c.joint(torso, [-0.62, 1.82, 0]), armL = c.joint(torso, [0.62, 1.82, 0]);
    const legR = c.joint(c.fx, [-0.24, 1.1, 0]), legL = c.joint(c.fx, [0.24, 1.1, 0]);
    c.part(torso, c.G('torso', (g) => {
      const rnd = mulberry32(12);
      g.sph(0.46, 0.45, 0.34, 0, 1.58, 0.0, ST);
      for (let i = 0; i < 3; i++) g.box(0.58 - i * 0.03, 0.12, 0.38, 0, 1.28 - i * 0.11, 0.0, i % 2 ? ST2 : ST);
      g.box(0.48, 0.06, 0.32, 0, 1.1, 0, DK);
      for (const s of [-1, 1]) {
        g.sph(0.3, 0.2, 0.3, s * 0.6, 1.85, 0, ST, { seg: [7, 4] }); g.sph(0.34, 0.14, 0.33, s * 0.62, 1.74, 0, ST2, { seg: [7, 4] });
        g.cone(0.07, 0.2, 4, s * 0.66, 2.02, 0.0, RUST, { r: [0, 0, -s * 0.3] });
      }
      g.cyl(0.28, 0.34, 0.14, 8, 0, 1.92, 0, ST2);
      // tassets
      for (let i = 0; i < 5; i++) { const an = -0.9 + i * 0.45; g.box(0.24, 0.38, 0.05, Math.sin(an) * 0.34, 0.92, Math.cos(an) * 0.28, i % 2 ? ST : ST2, { r: [0.15 * Math.cos(an), -an, 0] }); }
      // rust + patina + shells + weed
      g.box(0.18, 0.2, 0.02, 0.15, 1.58, 0.34, RUST, { r: [0.1, 0.2, 0.2] }); g.box(0.14, 0.12, 0.02, -0.2, 1.4, 0.34, PAT, { r: [0, -0.2, -0.3] }); g.box(0.2, 0.16, 0.02, -0.05, 1.7, 0.31, PAT, { r: [-0.2, 0.1, 0.1] });
      for (let i = 0; i < 7; i++) { const an = rnd() * 6.28, y = 1.2 + rnd() * 0.7; g.cone(0.035, 0.08, 4, Math.cos(an) * 0.4, y, Math.sin(an) * 0.3, SHELL, { r: [Math.sin(an) * 1.3, 0, -Math.cos(an) * 1.3], j: 0.1 }); }
      for (let i = 0; i < 6; i++) weed(g, -0.5 + i * 0.2, 1.9 - (i % 2) * 0.05, 0.28 - (i % 3) * 0.08, 0.7 + (i % 3) * 0.15, i % 2 ? WEED : WEED2, rnd);
      g.sph(0.09, 0.07, 0.09, -0.62, 2.0, 0.05, 0xd8695a, { seg: [5, 4] }); g.sph(0.07, 0.06, 0.07, -0.55, 2.04, -0.05, 0xe8dcc8, { seg: [5, 4] });
    }));
    c.part(head, c.G('head', (g) => {
      g.cyl(0.21, 0.23, 0.5, 8, 0, 2.2, 0, ST);
      g.cyl(0.2, 0.2, 0.04, 8, 0, 2.47, 0, ST2);
      g.box(0.4, 0.04, 0.04, 0, 2.28, 0.22, ST2);
      g.box(0.04, 0.4, 0.04, 0, 2.18, 0.225, ST2);
      for (let i = 0; i < 4; i++) g.box(0.012, 0.03, 0.02, 0.1, 2.1 - i * 0.04, 0.225, DK);
      g.cone(0.07, 0.42, 5, 0, 2.62, -0.1, RUST, { r: [-0.5, 0, 0] });
      g.box(0.16, 0.12, 0.02, -0.12, 2.3, 0.22, PAT, { r: [0, 0.2, 0.2] });
      for (let i = 0; i < 4; i++) g.cone(0.025, 0.06, 5, -0.17 + i * 0.03, 2.4 - i * 0.02, 0.17, SHELL, { r: [1.3, 0, 0] });
      g.bone([0.2, 2.35, 0.0], [0.28, 1.95, 0.05], 0.03, 0.02, WEED, { seg: 3 });
    }));
    c.gl(head, c.G('eyes', (g) => { g.grad = 0; g.jit = 0; g.box(0.32, 0.035, 0.02, 0, 2.275, 0.235, 0x6ad8ff); g.box(0.02, 0.035, 0.015, 0, 2.275, 0.243, 0xffffff); }));
    c.part(armR, c.G('armR', (g) => {
      const sh = [-0.62, 1.82, 0], el = [-0.72, 1.4, 0.12], hd = [-0.7, 1.0, 0.34];
      g.bone(sh, el, 0.13, 0.11, ST); g.sph(0.13, 0.13, 0.13, el[0], el[1], el[2], ST2); g.bone(el, hd, 0.11, 0.1, ST2); g.box(0.16, 0.16, 0.16, hd[0], hd[1], hd[2], ST);
      // long mace held forward & up: dir
      const d = [0, 0.55, 0.83], b0 = [hd[0], hd[1] - 0.15, hd[2] - 0.2], tip = [hd[0], hd[1] + d[1] * 1.45, hd[2] + d[2] * 1.45];
      g.bone(b0, tip, 0.045, 0.04, 0x4a3a28);
      g.sph(0.14, 0.14, 0.14, tip[0], tip[1], tip[2], ST2, { seg: [6, 4] });
      for (let i = 0; i < 5; i++) { const an = i / 5 * 6.28; g.cone(0.04, 0.16, 3, tip[0] + Math.cos(an) * 0.14, tip[1] + Math.sin(an) * 0.14 * 0.55, tip[2] + Math.sin(an) * 0.14 * 0.83, RUST, { r: [Math.sin(an) * 0.9, 0, -Math.cos(an) * 1.4] }); }
      g.cone(0.05, 0.2, 4, tip[0], tip[1] + 0.2 * d[1] + 0.08, tip[2] + 0.2 * d[2] + 0.1, ST, { r: [1.0, 0, 0] });
      g.box(0.04, 0.03, 0.04, hd[0], hd[1] + 0.05, hd[2] + 0.1, DK);
      weed(g, tip[0], tip[1] - 0.1, tip[2] - 0.05, 0.4, WEED, mulberry32(3), 2);
    }));
    c.part(armL, c.G('armL', (g) => {
      const sh = [0.62, 1.82, 0], el = [0.7, 1.45, 0.14], hd = [0.66, 1.25, 0.42];
      g.bone(sh, el, 0.13, 0.11, ST); g.sph(0.13, 0.13, 0.13, el[0], el[1], el[2], ST2); g.bone(el, hd, 0.11, 0.1, ST2);
      // tower shield (curved: three panels)
      const cx = 0.62, cy = 1.28, cz = 0.62;
      g.box(0.4, 1.5, 0.09, cx, cy, cz, ST2);
      g.box(0.3, 1.46, 0.09, cx + 0.33, cy, cz - 0.06, ST2, { r: [0, -0.35, 0] }); g.box(0.3, 1.46, 0.09, cx - 0.33, cy, cz - 0.06, ST2, { r: [0, 0.35, 0] });
      g.box(0.5, 0.07, 0.12, cx, cy + 0.76, cz + 0.0, ST); g.box(0.5, 0.07, 0.12, cx, cy - 0.76, cz, ST);
      g.box(0.08, 1.5, 0.12, cx, cy, cz + 0.02, ST);
      g.box(0.22, 0.34, 0.03, cx - 0.14, cy + 0.25, cz + 0.06, RUST, { r: [0, 0, 0.1] }); g.box(0.24, 0.24, 0.03, cx + 0.2, cy - 0.3, cz + 0.05, PAT, { r: [0, -0.2, -0.2] });
      // faded emblem: snuffed candle
      g.box(0.07, 0.3, 0.02, cx - 0.14, cy + 0.12, cz + 0.08, 0x2a2926); g.cone(0.04, 0.07, 4, cx - 0.14, cy + 0.32, cz + 0.08, 0x2a2926);
      for (let i = 0; i < 4; i++) g.cone(0.035, 0.08, 4, cx + (i % 3 - 1) * 0.24, cy - 0.7 + (i * 0.37) % 1.1 + 0.2, cz + 0.07, SHELL, { r: [1.4, 0, 0], j: 0.1 });
      g.bone([cx + 0.2, cy + 0.7, cz + 0.08], [cx + 0.22, cy - 0.1, cz + 0.12], 0.03, 0.02, WEED, { seg: 3 });
    }));
    for (const [leg, s] of [[legL, 1], [legR, -1]]) {
      c.part(leg, c.G('leg' + s, (g) => {
        const x = s * 0.24;
        g.bone([x, 1.12, 0], [x, 0.62, 0.08], 0.17, 0.13, ST); g.sph(0.15, 0.15, 0.15, x, 0.62, 0.1, ST2);
        g.bone([x, 0.62, 0.1], [x, 0.14, 0.04], 0.13, 0.12, ST2); g.box(0.22, 0.12, 0.42, x, 0.06, 0.14, ST);
        g.box(0.16, 0.14, 0.02, x, 0.35, 0.14, RUST, { r: [0.1, 0, 0] });
        g.cone(0.03, 0.07, 5, x + s * 0.1, 0.5, 0.1, SHELL, { r: [0, 0, -s * 1.4] });
        g.bone([x, 0.8, 0.12], [x + 0.03, 0.4, 0.16], 0.03, 0.02, WEED, { seg: 3 });
      }));
    }
    c.anchor(head, [0, 2.3, 0.3], 'head'); c.anchor(torso, [0, 1.6, 0.35], 'chest');
    c.anchor(armR, [-0.7, 1.0, 0.34], 'hand_r'); c.anchor(armL, [0.66, 1.25, 0.5], 'hand_l'); c.anchor(armR, [-0.7, 1.8, 1.55], 'weapon_tip');
    return { torso, head, armR, armL, legR, legL };
  },
  tick(r, a, c) {
    const { torso, head, armR, armL, legR, legL } = r;
    const t = a.t + a.idp, w = a.walk, f = a.free, ph = a.ph;
    const wd = Math.max(a.wd, a.cast * 0.5, a.sp * 0.7), sk = a.sk;
    const sw = a.sw * w * f;
    const paw = a.wind * Math.max(0, Math.sin(t * (7 + 9 * a.wi)));
    legL.rotation.x = sw * 0.45 - 0.5 * sk + 0.2 * wd; legR.rotation.x = -sw * 0.45 + 0.6 * sk + 0.2 * wd + 0.0;
    legR.rotation.x += paw * 0.7;   // pawing foot
    legL.scale.y = legR.scale.y = 1 - 0.18 * wd;
    P(legL, 0, Math.max(0, -sw) * 0.08 - 0.0, 0); P(legR, 0, Math.max(0, sw) * 0.08, 0);
    P(torso, 0, -0.18 * wd + Math.sin(t * 1.3) * 0.012 - Math.abs(a.cw) * 0.03 * w * f, 0.95 * sk + 0.1 * wd);
    torso.rotation.set(0.04 + 0.05 * w + 0.28 * wd + 0.2 * sk, Math.sin(ph) * 0.08 * w * f, Math.sin(ph) * 0.04 * w * f);
    // shield arm: forward & centred when bracing
    armL.rotation.set(-0.12 - 0.85 * wd - 0.4 * sk + Math.sin(ph) * 0.15 * w * f, -0.55 * wd, 0.05 - 0.1 * wd);
    // mace arm: drawn back when bracing, swings down-forward on the strike
    armR.rotation.set(-0.15 + 0.55 * wd - 1.0 * sk + Math.sin(ph + 3) * 0.2 * w * f, 0.2 * wd, -0.05);
    head.rotation.set(0.1 * wd + 0.05 * Math.sin(t * 0.8) - 0.05 * sk, Math.sin(t * 0.5) * 0.12 + a.stun * Math.sin(t * 4) * 0.3, a.stun * 0.15 * Math.sin(t * 3));
    c.glow.color.setScalar(1 + 0.6 * wd + 0.7 * sk + 0.15 * Math.sin(t * 3));
  },
};

export const sunken = [drowned, reedCrab, mireWisp, tideCaller, bogLeech, drownedKnight];
