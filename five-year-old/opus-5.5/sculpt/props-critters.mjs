import { sphere, ellipsoid, box, limb, tube, torus, cone, extrude, lathe, move, scale, rot, mirrorX, mirrorZ, around, cut, both, join, shell } from './sdf.mjs';
import { kit, C, RAIN, V, bump, fat, keep, band, gore, sq, uni, shape, smin, smax, spline, rnd, candy, mixc, mix, clamp, smooth, puffHeart } from './props-kit.mjs';
import { snailShell } from './props-hats.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
export const critters = {};

critters.snail_body = () => {
  const K = kit({ size: 0.87, cell: 0.022, tris: 2600, ground: true }), c = '#ffd9a0';
  const foot = keep(uni(0.06, sq(tube([[-0.4, 0.035, 0], [-0.22, 0.07, 0], [0.05, 0.085, 0], [0.24, 0.085, 0]], (t) => 0.03 + 0.085 * sin(PI * min(0.2 + t * 0.6, 0.62)), 8), 1, 1, 1.35), tube([[0.17, 0.08, 0], [0.27, 0.16, 0], [0.3, 0.29, 0]], 0.1, 5), move(ellipsoid(0.145, 0.135, 0.15), 0.3, 0.33, 0)), (x, y) => -y, 0.03);
  K.add(foot, c, 0);
  K.solo(keep(sq(tube([[-0.41, 0.02, 0], [-0.2, 0.02, 0], [0.1, 0.02, 0], [0.3, 0.02, 0]], (t) => 0.04 + 0.1 * sin(PI * min(0.15 + t * 0.6, 0.6)), 8), 1, 0.45, 1.42), (x, y) => -y, 0.01), '#ffb27a', 0.02);
  for (const s of [1, -1]) {
    K.wire([[0.27, 0.42, s * 0.065], [0.285, 0.52, s * 0.095], [0.3, 0.6, s * 0.11]], 0.03, c, { seg: 5, sides: 8 });
    const e = [0.31, 0.645, s * 0.112], f = V.norm([1, 0.08, s * 0.22]); K.bead(e, 0.083, C.white, { n: f, seg: 16, rings: 10 }); K.bead(V.add(e, f, 0.04), [0.056, 0.064, 0.054], C.ink, { n: f, seg: 16, rings: 8 });
    const r = V.cross([0, 1, 0], f); K.bead(V.add(V.add(V.add(e, f, 0.087), r, -0.017), [0, 1, 0], 0.024), [0.018, 0.018, 0.012], C.white, { n: f, seg: 8, rings: 4 });
  }
  K.face({ o: [0.3, 0.33, 0], f: [1, 0, 0], w: 0.09, y: 0.02, e: 0.0001, smile: 0.062, smileY: -0.02, cheek: 0.036, cheekX: 0.098, cheekY: -0.012, line: 0.15 });
  return K;
};
critters.snail_shell = () => { const K = kit({ size: 0.87, cell: 0.02, tris: 2400 }); snailShell(K, [-0.1, 0.36, 0], 0.29, [C.coral, C.butter], 0.018, { mouth: -0.6 }); return K; };

critters.bird = () => {
  const K = kit({ size: 0.9, cell: 0.022, tris: 2600 }), c = C.turq;
  const body = uni(0.08, move(sq(sphere(0.245), 1.02, 0.98, 1), 0, 0.33, 0), move(sphere(0.17), 0, 0.45, 0.01), limb([0, 0.28, -0.14], [0, 0.36, -0.33], 0.1, 0.05));
  K.add(body, c, 0);
  K.add(uni(0.02, limb([0, 0.6, 0], [0, 0.69, -0.03], 0.03, 0.026), limb([0.01, 0.6, 0.02], [0.05, 0.665, 0.0], 0.026, 0.02), limb([-0.01, 0.6, 0.02], [-0.05, 0.665, 0.0], 0.026, 0.02)), c, 0.04);
  K.solo(keep(fat(body, 0.008), (x, y, z) => ellipsoid(0.175, 0.165, 0.3)(x, y - 0.25, z - 0.2), 0.015), C.cream, 0.018);
  K.solo(move(rot(sq(limb([0, 0, 0], [0, 0, 0.075], 0.052, 0.016), 1.2, 0.8, 1), 0.12, 0, 0), 0, 0.425, 0.195), C.tang, 0.013);
  for (const s of [-1, 1]) { K.wire([[s * 0.085, 0.14, 0.03], [s * 0.09, 0.05, 0.04]], 0.024, C.tang, { seg: 2, sides: 7 }); K.solo(move(uni(0.012, ...[-0.5, 0, 0.5].map((a) => limb([0, 0, 0], [sin(a) * 0.085, -0.004, cos(a) * 0.085], 0.024, 0.022))), s * 0.09, 0.025, 0.03), C.tang, 0.013); }
  K.face({ o: [0, 0.43, 0], w: 0.108, y: 0.03, e: 0.042, tall: 1.2, smile: 0, cheek: 0.036, cheekX: 0.15, cheekY: -0.055 });
  return K;
};
critters.bird_wing = () => {
  const K = kit({ size: 0.9, cell: 0.018, tris: 900 }), f = (dx, a, l, r) => rot(sq(limb([0.03, 0, 0], [l, 0, 0], 0.05, r), 1, 0.45, 1), 0, a, 0);
  K.solo(uni(0.03, f(0, -0.02, 0.25, 0.062), f(0, -0.42, 0.2, 0.055), f(0, -0.85, 0.14, 0.05)), '#27aeb6', 0.016);
  K.solo(move(uni(0.03, f(0, 0.06, 0.15, 0.062), f(0, -0.5, 0.1, 0.055)), 0, 0.014, 0.012), '#5fd9d6', 0.016);
  return K;
};
critters.duck = () => {
  const K = kit({ size: 0.88, cell: 0.026, tris: 2800 }), c = C.butter;
  const body = uni(0.07, move(sq(sphere(0.28), 0.98, 0.72, 1.22), 0, 0.06, -0.04), limb([0, 0.12, -0.2], [0, 0.31, -0.4], 0.15, 0.035), move(sphere(0.215), 0, 0.42, 0.17));
  K.add(body, c, 0).add(uni(0.02, limb([0, 0.6, 0.15], [0, 0.69, 0.1], 0.035, 0.025), limb([0.02, 0.6, 0.15], [0.05, 0.665, 0.12], 0.025, 0.018)), c, 0.03);
  for (const s of [1, -1]) { const w = (a, l, r) => limb([s * 0.265, 0.13, 0.06], [s * 0.3, 0.13 + a, 0.06 - l], 0.065, r); K.solo(sq(uni(0.03, w(0.1, 0.27, 0.04), w(0.0, 0.25, 0.04), w(-0.08, 0.18, 0.04)), 1, 1, 1), '#ffcb3d', 0.02); }
  const b = (y, l, t, q) => move(rot(sq(sphere(1), 0.115 * q, t, l), q < 1 ? 0.16 : -0.12, 0, 0), 0, y, 0.375);
  K.solo(b(0.41, 0.125, 0.034, 1), C.tang, 0.016); K.solo(b(0.372, 0.1, 0.026, 0.8), '#f5802f', 0.016);
  K.face({ o: [0, 0.42, 0.17], w: 0.115, y: 0.055, e: 0.047, tall: 1.2, smile: 0, cheek: 0.04, cheekX: 0.16, cheekY: -0.035 });
  return K;
};
critters.whale = () => {
  const K = kit({ size: 0.9, cell: 0.065, tris: 5000, aoR: 0.5 }), c = C.sky;
  const body = uni(0.18, move(sq(sphere(0.86), 1.12, 0.94, 1), 0.48, 0, 0), tube([[-0.1, -0.02, 0], [-0.75, 0.02, 0], [-1.2, 0.28, 0], [-1.4, 0.62, 0]], (t) => 0.62 * Math.pow(1 - t, 0.9) + 0.1, 10));
  K.add(body, c, 0);
  K.add(mirrorZ(sq(tube([[-1.4, 0.64, 0.0], [-1.48, 0.8, 0.22], [-1.6, 0.86, 0.46], [-1.78, 0.8, 0.62]], (t) => 0.1 + 0.09 * sin(PI * (0.15 + t * 0.7)) - 0.03 * t, 7), 1, 1, 1)), c, 0.12);
  const bel = keep(bump(body, (x, y, z) => 0.028 - 0.02 * Math.exp(-((((((z / 0.2) % 1) + 1) % 1 - 0.5) / 0.16) ** 2)), 0.04), (x, y, z) => (y + 0.2 + 0.1 * x * x * 0.25 - 0.26 * smooth(0.6, 1.4, x)) * 0.9, 0.03);
  K.solo(keep(bel, (x) => -0.85 - x, 0.05), C.cream, 0.05);
  for (const s of [1, -1]) K.solo(sq(tube([[0.35, -0.42, s * 0.72], [0.2, -0.56, s * 1.0], [-0.05, -0.62, s * 1.22]], (t) => 0.15 + 0.06 * sin(PI * t) - 0.07 * t, 6), 1, 1, 1), '#4fb0ea', 0.045);
  K.face({ o: [0.55, 0.02, 0], f: [1, 0, 0], w: 0.6, y: 0.1, e: 0.115, tall: 1.2, smile: 0.36, smileY: 0.06, cheek: 0.11, cheekX: 0.7, cheekY: -0.1, far: 5, line: 0.075 });
  K.solo(move(sq(torus(0.1, 0.045), 1.1, 0.8, 1), 0.42, 0.79, 0), '#4fb0ea', 0.035);
  for (const s of [-1, 1]) { const P = [[0.42, 0.78, 0], [0.42, 1.0, s * 0.02], [0.42, 1.16, s * 0.13], [0.42, 1.12, s * 0.3], [0.42, 1.0, s * 0.35]]; K.wire(P, (t) => 0.062 - 0.02 * t, '#d9f4ff', { seg: 9, sides: 8 }); K.bead([0.42, 0.95, s * 0.36], 0.07, '#d9f4ff', { seg: 9 }); }
  return K;
};
critters.bee = () => {
  const K = kit({ cell: 0.015, tris: 2000 }), body = sq(sphere(0.15), 1.22, 1, 1);
  const cols = [['#4a3866', -0.2, -0.105], [C.butter, -0.105, -0.045], ['#4a3866', -0.045, 0.02], [C.butter, 0.02, 0.2]];
  for (const [c, a, b] of cols) K.solo(keep(fat(body, c === C.butter ? 0.004 : 0), (x) => max(a - x, x - b) + 0.001, 0.014), c, 0.013);
  K.solo(limb([-0.17, 0, 0], [-0.225, 0.0, 0], 0.024, 0.006), '#4a3866', 0.011);
  for (const s of [1, -1]) { K.solo(move(rot(sq(limb([0, 0.03, 0], [-0.03, 0.14, 0], 0.03, 0.07), 1, 1, 0.3), s * 0.75, 0, 0.0), -0.01, 0.12, s * 0.035), '#e4f6ff', 0.013); K.solo(move(rot(sq(limb([0, 0.02, 0], [-0.07, 0.07, 0], 0.025, 0.045), 1, 1, 0.3), s * 0.95, 0, 0.3), -0.045, 0.115, s * 0.035), '#c9ecff', 0.012);
    K.wire([[0.12, 0.11, s * 0.04], [0.16, 0.18, s * 0.06], [0.2, 0.2, s * 0.075]], 0.009, '#4a3866', { seg: 5, sides: 5 }); K.bead([0.205, 0.202, s * 0.077], 0.02, '#4a3866', { seg: 8 }); }
  K.face({ o: [0.04, 0, 0], f: [1, 0, 0], w: 0.07, y: 0.025, e: 0.03, smile: 0.035, smileY: -0.02, cheek: 0.022, cheekX: 0.105, cheekY: -0.02, line: 0.16 });
  return K;
};
