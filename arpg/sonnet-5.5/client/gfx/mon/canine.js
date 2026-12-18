// Shared quadruped (canine) rig for jackal / jackal_alpha / cinder_hound.
import { P } from './core.js';
import { smooth } from './kit.js';

// o: { S, fur, dark, light, eye, ears:'point'|'flop', mane(g,S,v), collar(g), glowBody(g), glowExtra(g), brow }
export function buildCanine(c, o) {
  const S = o.S;
  const J = (p, x, y, z) => c.joint(p, [x * S, y * S, z * S]);
  const body = J(c.fx, 0, 0.55, 0);
  const head = J(body, 0, 0.72, 0.5);
  const jaw = J(head, 0, 0.68, 0.6);
  const legF = J(body, 0, 0.5, 0.22);
  const legR = J(body, 0, 0.5, -0.25);
  const tail = J(body, 0, 0.55, -0.4);
  const { fur, dark, light } = o;
  const v = c.variant;

  c.part(body, c.G('body', (g) => {
    g.k = S;
    g.sph(0.2, 0.2, 0.42, 0, 0.56, 0, fur);
    g.sph(0.21, 0.24, 0.22, 0, 0.56, 0.22, fur);
    g.sph(0.18, 0.18, 0.21, 0, 0.52, -0.27, fur);
    g.sph(0.15, 0.12, 0.3, 0, 0.46, 0.02, light, { j: 0.04 });
    g.bone([0, 0.6, 0.28], [0, 0.75, 0.5], 0.15, 0.1, fur);
    const n = o.bristles || 7;
    for (let i = 0; i < n; i++) {
      const z = 0.36 - i * (0.7 / n), y = 0.77 - i * 0.026 + (v === 1 ? 0.02 : 0);
      g.cone(0.045, 0.17 + (v === 1 ? 0.05 : 0), 4, 0, y + 0.04, z, dark, { r: [-0.55, 0, 0] });
    }
    if (o.mane) o.mane(g, S, v);
    // shoulder / haunch darker patches
    
    if (o.bodyExtra) o.bodyExtra(g, S, v);
  }));
  if (o.glowBody) c.gl(body, c.G('bodyglow', (g) => { g.k = S; g.grad = 0; g.jit = 0.1; o.glowBody(g, S, v); }), o.glowBodyMat || 0);

  c.part(head, c.G('head', (g) => {
    g.k = S;
    g.sph(0.135, 0.125, 0.15, 0, 0.76, 0.54, fur);
    g.bone([0, 0.745, 0.6], [0, 0.71, 0.81], 0.088, 0.05, fur);
    g.sph(0.04, 0.032, 0.04, 0, 0.715, 0.83, 0x15121a, { j: 0.02 });
    // brow ridge
    g.box(0.24, 0.035, 0.07, 0, 0.82, 0.6, dark, { r: [0.15, 0, 0] });
    if (o.ears === 'flop') {
      for (const s of [-1, 1]) g.cone(0.07, 0.2, 4, s * 0.12, 0.8, 0.47, dark, { r: [0.5, 0, -s * 1.0] });
    } else {
      for (const s of [-1, 1]) {
        g.cone(0.065, 0.28, 4, s * 0.085, 0.93, 0.5, dark, { r: [-0.25, 0, -s * 0.18] });
        g.cone(0.035, 0.17, 3, s * 0.085, 0.92, 0.53, light, { r: [-0.25, 0, -s * 0.18], j: 0.02 });
      }
    }
    // cheek fur tufts
    for (const s of [-1, 1]) g.cone(0.045, 0.16, 3, s * 0.13, 0.72, 0.52, light, { r: [-1.2, s * 0.5, -s * 0.9] });
    for (const s of [-1, 1]) g.cone(0.014, 0.05, 3, s * 0.045, 0.69, 0.79, 0xeee6d2, { r: [Math.PI, 0, 0], j: 0.02 });
    if (o.headExtra) o.headExtra(g, S, v);
  }));
  c.gl(head, c.G('eyes', (g) => {
    g.k = S; g.grad = 0; g.jit = 0;
    for (const s of [-1, 1]) g.box(0.052, 0.022, 0.035, s * 0.075, 0.785, 0.645, o.eye, { r: [0, 0, s * 0.45] });
    if (o.headGlow) o.headGlow(g, S, v);
  }));
  c.part(jaw, c.G('jaw', (g) => {
    g.k = S;
    g.bone([0, 0.685, 0.6], [0, 0.665, 0.79], 0.055, 0.035, light);
    for (const s of [-1, 1]) g.cone(0.014, 0.05, 3, s * 0.035, 0.7, 0.76, 0xeee6d2, { j: 0.02 });
  }));
  c.part(legF, c.G('legF', (g) => {
    g.k = S;
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      g.bone([x, 0.58, 0.22], [x, 0.3, 0.27], 0.085, 0.055, fur);
      g.bone([x, 0.3, 0.27], [x, 0.05, 0.22], 0.05, 0.035, dark);
      g.box(0.075, 0.045, 0.14, x, 0.022, 0.265, dark);
      for (const t of [-1, 0, 1]) g.cone(0.012, 0.045, 3, x + t * 0.022, 0.02, 0.34, 0xd8d0c0, { r: [Math.PI / 2, 0, 0], j: 0 });
    }
  }));
  c.part(legR, c.G('legR', (g) => {
    g.k = S;
    for (const s of [-1, 1]) {
      const x = s * 0.125;
      g.bone([x, 0.58, -0.25], [x, 0.32, -0.15], 0.115, 0.065, fur);
      g.bone([x, 0.32, -0.15], [x, 0.13, -0.35], 0.065, 0.04, fur);
      g.bone([x, 0.13, -0.35], [x, 0.04, -0.28], 0.038, 0.034, dark);
      g.box(0.075, 0.045, 0.14, x, 0.022, -0.24, dark);
    }
  }));
  c.part(tail, c.G('tail', (g) => {
    g.k = S;
    g.bone([0, 0.56, -0.4], [0, 0.5, -0.7], 0.075, 0.05, fur);
    g.bone([0, 0.5, -0.7], [0, 0.34, -0.9], 0.05, 0.02, dark);
  }));
  if (o.glowTail) c.gl(tail, c.G('tailglow', (g) => { g.k = S; g.grad = 0; g.jit = 0.1; o.glowTail(g, S, v); }));
  c.anchor(head, [0, 0.8 * S, 0.62 * S], 'head');
  c.anchor(body, [0, 0.62 * S, 0.2 * S], 'chest');
  c.anchor(head, [0, 0.72 * S, 0.85 * S], 'weapon_tip');
  c.anchor(head, [0, 0.7 * S, 0.7 * S], 'hand_r'); c.anchor(head, [0, 0.7 * S, 0.7 * S], 'hand_l');
  return { body, head, jaw, legF, legR, tail, S };
}

// generic canine animation. opts: crouch(0..) etc.
export function tickCanine(r, a, c, o = {}) {
  const { body, head, jaw, legF, legR, tail } = r;
  const S = r.S;
  const w = a.walk, f = a.free, ph = a.ph, t = a.t + a.idp;
  const wd = Math.max(a.wd, a.cast * 0.6), sk = a.sk, sp = a.sp;
  const run = w * (1 - 0.7 * (1 - f));
  // idle
  let by = Math.sin(t * 2.1) * 0.012 * S;
  let pitch = Math.sin(t * 1.6) * 0.02;
  let hx = Math.sin(t * 0.9) * 0.05, hy = Math.sin(t * 0.7) * 0.18 * (1 - w), jawA = 0.02 + 0.015 * Math.sin(t * 2.1);
  let tx = 0.15, ty = Math.sin(t * 2.4) * 0.3 * (1 - w);
  let lf = 0, lr = 0, bz = 0, crouch = 0, hz = 0;
  // run: bounding gait
  lf = Math.sin(ph) * 0.95 * run; lr = Math.sin(ph + 2.5) * 0.95 * run;
  by += (-0.05 * run + Math.abs(Math.cos(ph)) * 0.035 * run) * S;
  pitch += Math.cos(ph) * 0.1 * run;
  hx += 0.12 * run - Math.cos(ph) * 0.05 * run; tx = lerpN(tx, -0.45, run);
  ty += Math.sin(ph) * 0.2 * run;
  // wound-up crouch (windup)
  crouch += wd;
  by -= 0.2 * wd * S; pitch += 0.15 * wd; hx += 0.3 * wd; jawA += 0.25 * wd; tx -= 0.5 * wd;
  lf += 0.35 * wd; lr += -0.2 * wd; bz -= 0.1 * wd * S;
  // strike: lunge bite
  by += 0.13 * sk * S; bz += 0.55 * sk * S; pitch += -0.18 * sk;
  lf += -1.15 * sk; lr += 1.05 * sk; hx += -0.15 * sk; jawA += 0.85 * sk; tx -= 0.4 * sk;
  // special (howl)
  pitch += -0.32 * sp; hx += -1.0 * sp; jawA += 0.55 * sp; tx -= 0.2 * sp; lf += 0.25 * sp; bz -= 0.03 * sp * S; by += 0.03 * sp * S;
  if (o.howlShake) hy += Math.sin(t * 14) * 0.03 * sp;
  // stun
  hz += Math.sin(t * 4.5) * 0.35 * a.stun; hy += Math.sin(t * 3.1) * 0.3 * a.stun;
  pitch += Math.sin(t * 2.7) * 0.06 * a.stun;
  // tremble while winding up
  const tr = Math.sin(t * 55) * 0.018 * a.wi * a.wind;
  P(body, tr, by, bz);
  body.rotation.x = pitch;
  body.rotation.z = tr * 3;
  head.rotation.set(hx, hy, hz);
  jaw.rotation.x = jawA;
  legF.rotation.x = lf; legR.rotation.x = lr;
  const sc = 1 - 0.28 * crouch;
  legF.scale.y = sc; legR.scale.y = sc;
  tail.rotation.set(tx, ty, 0);
  const bs = 1 + 0.03 * Math.sin(t * 2.6);
  body.scale.set(1, bs, 1);
}

function lerpN(a, b, t) { return a + (b - a) * t; }
