// Plants and things in the sky.
import { sphere, ellipsoid, box, limb, tube, torus, cone, extrude, lathe, move, scale, rot, mirrorX, mirrorZ, around, cut, both, join, shell, heart2, star2 } from './sdf.mjs';
import { kit, C, RAIN, V, bump, fat, keep, band, gore, sq, uni, shape, smin, smax, spline, rnd, candy, mixc, mix, clamp, smooth, puffHeart, puffStar, decal } from './props-kit.mjs';
import { fluff } from './props-hats.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
export const land = {};
const BARK = '#a8714f';
const trunk = (K, h, r, cell, k = 0.12) => K.on('trunk', cell).add(limb([0, r * 0.5, 0], [0, h, 0], r, r * 0.72), BARK, 0).add(uni(0.06, ...[0.3, 1.9, 3.4, 4.9].map((a) => limb([0, r * 0.9, 0], [cos(a) * r * 1.65, r * 0.28, sin(a) * r * 1.65], r * 0.5, r * 0.3))), BARK, k);
// greens run deeper below and fresher on top
const ramp = (y0, y1, ...cs) => { return (x, y, z) => { const t = clamp((y - y0) / (y1 - y0)) * (cs.length - 1), i = min(Math.floor(t), cs.length - 2); return mixc(cs[i], cs[i + 1], smooth(0, 1, t - i)); }; };

land.tree_round = () => {
  const K = kit({ cell: 0.085, tris: 3500, aoR: 0.5, ground: true }), g = ramp(1.1, 3.1, '#3fae62', C.leaf, '#8fe06c');
  trunk(K, 1.5, 0.25, 0.06); K.solo(uni(0.04, limb([0.1, 1.0, 0.05], [0.55, 1.4, 0.15], 0.1, 0.08)), BARK, 0.05);
  const B = [[0, 1.75, 0, 0.8], [-0.72, 1.5, 0.12, 0.5], [0.74, 1.55, 0.05, 0.52], [0.05, 1.45, 0.62, 0.5], [0, 1.5, -0.65, 0.5], [-0.42, 2.18, 0.2, 0.52], [0.48, 2.22, 0.05, 0.5], [0.05, 2.12, 0.45, 0.45], [0, 2.2, -0.42, 0.48], [0.02, 2.72, 0, 0.5]];
  for (const [x, y, z, r] of B) K.on('crown').add(move(sq(sphere(r), 1.03, 0.95, 1.03), x, y, z), g, 0.07);
  for (const [x, y, z] of [[-0.75, 1.4, 1], [0.35, 1.75, 1], [0.9, 1.45, 0.6], [-0.3, 2.3, 1], [0.35, 2.75, 0.8], [-1, 1.8, -0.3], [0.2, 1.7, -1], [0.8, 2.1, -0.7], [-0.4, 2.4, -1]]) { const h = K.hit([x * 4, y + 0.2, z * 4], [-x * 4, -0.2, -z * 4]); K.bead(V.add(h.p, h.n, 0.03), 0.125, C.coral, { seg: 10, rings: 6, n: [0, 1, 0] }); K.bead(V.add(h.p, [0, 1, 0], 0.13), [0.022, 0.02, 0.05], '#3fae5a', { n: [0, 1, 0], seg: 6, rings: 3 }); }
  return K;
};
land.tree_tall = () => {
  const K = kit({ cell: 0.085, tris: 2800, aoR: 0.45, ground: true });
  trunk(K, 1.0, 0.24, 0.06);
  // four plump gumdrops
  const T = [[0.66, 1.06, 1.4, '#2fae8f'], [1.55, 0.88, 1.25, '#3fc39b'], [2.36, 0.69, 1.08, '#63d6a6'], [3.06, 0.5, 0.94, '#93e8b8']];
  T.forEach(([y, r, h, c], i) => { const dome = shape((x, yy, z) => smax(ellipsoid(r, h, r)(x, yy, z), -yy, 0.34 * r) * 0.95, [-r, -0.02, -r, r, h, r]); K.solo(move(bump(dome, (x, yy, z) => 0.045 * r * smooth(h * 0.6, 0, yy) * cos(atan2(z, x) * 7 + i), 0.05), 0, y, 0), c, 0.07); });
  for (const [x, y, z, c] of [[0.5, 1.2, 1], [-0.75, 1.0, 1], [0.1, 1.95, 1], [-0.5, 2.7, 1], [0.6, 2.6, 0.8], [0.15, 3.35, 1], [1, 1.8, 0.1], [-1, 1.9, 0.2], [0.3, 1.2, -1], [-0.3, 2.1, -1], [0.2, 2.8, -1], [-0.15, 1.15, 1], [0.85, 0.95, 0.9], [-0.1, 2.75, 1]]) { const h = K.hit([x * 3, y, z * 3], [-x, 0, -z]); K.bead(V.add(h.p, h.n, 0.008), [0.075, 0.075, 0.045], '#f4fff2', { n: h.n, seg: 9, rings: 5 }); }
  return K;
};
land.tree_heart = () => {
  const K = kit({ cell: 0.075, tris: 2600, aoR: 0.45, ground: true });
  trunk(K, 1.3, 0.2, 0.05);
  K.add(move(puffHeart(1.62, 0.78, 0.385), 0, 1.95, 0), ramp(1.1, 2.9, '#ff6fae', C.pink, '#ffc0dd'), 0);
  const h = [[-0.45, 2.35, 1], [0.5, 2.1, 1], [0.05, 1.6, 1], [0.1, 2.15, -1], [-0.5, 2.1, -1], [0.45, 2.45, -1]]; const base = move(puffHeart(1.62, 0.78, 0.385), 0, 1.95, 0);
  h.forEach(([x, y, s], i) => decal(K, base, K.hit([x, y, s * 4], [0, 0, -s]), (a, b) => heart2(0.3 - 0.06 * (i % 3))(a, b) - 0.015, 0.3, C.white, { g: 0.03, cell: 0.032, spin: (i % 2 ? -0.3 : 0.3) * s }));
  return K;
};
land.bush = () => {
  const K = kit({ cell: 0.045, tris: 1800, aoR: 0.3, ground: true }), g = ramp(0, 0.85, '#3fae62', C.leaf, '#8fe06c');
  for (const [x, y, z, r] of [[0, 0.36, 0, 0.4], [-0.45, 0.24, 0.05, 0.29], [0.46, 0.25, 0.02, 0.3], [-0.2, 0.58, 0.02, 0.25], [0.24, 0.55, -0.04, 0.26], [0.1, 0.22, 0.3, 0.25], [-0.15, 0.22, -0.3, 0.25]]) K.add(keep(move(sphere(r), x, y, z), (a, b) => -b, 0.04), g, 0.035);
  [[-0.5, 0.35, 1], [0.05, 0.6, 1], [0.5, 0.3, 1], [0.8, 0.5, -0.4], [-0.3, 0.6, -1], [0.3, 0.35, -1]].forEach(([x, y, z]) => { const h = K.hit([x * 3, y + 0.5, z * 3], [-x * 2.3, -0.5, -z * 3]); for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5, t = V.norm(V.cross([0, 1, 0.1], h.n)), b = V.cross(h.n, t); K.bead(V.add(V.add(V.add(h.p, t, cos(a) * 0.052), b, sin(a) * 0.052), h.n, 0.014), [0.042, 0.042, 0.02], C.pink, { n: h.n, seg: 6, rings: 3 }); } K.bead(V.add(h.p, h.n, 0.026), [0.032, 0.032, 0.02], C.butter, { n: h.n, seg: 6, rings: 3 }); });
  return K;
};
const shroom = (cap, spot, cfg) => () => {
  const K = kit({ cell: 0.032, tris: 1800, aoR: 0.25, ground: true }), { y, r, h, tall = 1, lean = 0, tilt = 0 } = cfg;
  K.solo(uni(0.06, limb([0, 0.15, 0], [lean, y, 0], 0.17, 0.115), move(sq(sphere(0.18), 1.1, 0.8, 1.1), 0, 0.13, 0)), '#fff1d8', 0.03);
  const dome = move(rot(keep(shape((a, b, c) => ellipsoid(r, b > 0 ? h : h * 0.42, r)(a, b, c), [-r, -h * 0.42, -r, r, h, r]), () => -1, 0), 0, 0, tilt), lean, y, 0);
  K.solo(dome, cap, 0.033);
  K.solo(move(rot(sq(torus(r * 0.5, r * 0.36), 1, 0.3, 1), 0, 0, tilt), lean, y - h * 0.28, 0), '#ffe6c4', 0.033);
  const S = [[0.1, 0.55, 1, 0.12], [-0.75, 0.5, 0.75, 0.09], [0.85, 0.42, 0.5, 0.1], [0, 1.6, 0.1, 0.12], [-0.9, 0.55, -0.4, 0.11], [0.35, 0.5, -1, 0.12], [0.75, 1.1, -0.3, 0.07], [-0.4, 1.1, 0.6, 0.065], [-0.4, 0.4, -1, 0.07]];
  for (const [a, b, c, q] of S) { const p = K.hit([lean + a * 2, y + b * h * 2 / 0.6 * 0.6, c * 2], [-a, -b * h * 0.6, -c]); K.solo(both(fat(dome, 0.013), move(sphere(q * cfg.s), ...p.p), 0.014), spot, 0.02); }
  return K;
};
land.mushroom_red = shroom(C.straw, '#fffaf0', { y: 0.42, r: 0.43, h: 0.4, s: 1 });
land.mushroom_purple = shroom(C.grape, '#ffd6ec', { y: 0.46, r: 0.34, h: 0.42, s: 0.9, lean: 0.04, tilt: -0.12 });
land.mushroom_yellow = shroom(C.butter, '#ff9f3f', { y: 0.44, r: 0.47, h: 0.28, s: 0.85, lean: -0.03, tilt: 0.1 });

// ---- flowers: white petals (tinted later), yellow heart, a short stem and two leaves
const stem = (K, top, pts) => { K.wire(pts || [[0, 0, 0], [0.015, 0.16, 0], [0, top, -0.01]], 0.026, C.leaf, { seg: 4, sides: 5 }); for (const s of [1, -1]) K.petal([s * 0.095, 0.095, 0.015], [0.045, 0.11, 0.02], s > 0 ? C.leaf : '#7ddb7a', { n: [-s * 0.5, 0.6, 0.6], up: [s, 0.7, 0.1], seg: 10, tip: 0.12 }); };
const ringOf = (K, c, n, num, R, rad, { cup = 0.2, off = 0, seg = 12, tip = 0, dz = 0 } = {}) => { n = V.norm(n); const a = V.norm(V.cross([0, 1, 0], n)), b = V.cross(n, a); for (let i = 0; i < num; i++) { const t = i * 2 * PI / num + off, d = V.add(V.add([0, 0, 0], a, cos(t)), b, sin(t)); K.petal(V.add(V.add(c, d, R), n, dz + R * cup * 0.5 + (i % 2) * 0.012), rad, C.white, { n: V.norm(V.add(n, d, -cup)), up: d, seg, tip }); } };
const FK = () => kit({ tris: 500, aoR: 0.12, cell: 0.03 });
land.flower_daisy = () => { const K = FK(), n = [0, 0.75, 1], c = [0, 0.42, 0.02]; stem(K, 0.42); K.ghost(move(sphere(0.06), ...c)); ringOf(K, c, n, 8, 0.15, [0.068, 0.1, 0.028], { cup: 0.25, off: 0.2 }); K.bead(V.add(c, V.norm(n), 0.025), [0.088, 0.088, 0.065], C.butter, { n, seg: 12, rings: 6 }); K.raw.at(-1).keepAll = true; return K; };
land.flower_tulip = () => { const K = FK(), c = [0, 0.42, 0.0]; stem(K, 0.34); K.ghost(move(sphere(0.09), 0, 0.4, 0)); for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + PI / 2, d = [cos(a), 0, sin(a)]; K.bead([d[0] * 0.066, 0.43, d[2] * 0.066], [0.1, 0.135, 0.062], C.white, { n: V.norm([d[0], 0.12, d[2]]), up: [d[0] * 0.1, 1, d[2] * 0.1], seg: 9, rings: 6 }); } for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 - PI / 2, d = [cos(a), 0, sin(a)]; K.petal([d[0] * 0.07, 0.455, d[2] * 0.07], [0.085, 0.13, 0.03], C.white, { n: d, seg: 10, tip: 0.1 }); } K.bead([0, 0.5, 0], [0.05, 0.05, 0.06], C.butter, { n: [0, 1, 0], seg: 7, rings: 4 }); return K; };
land.flower_bell = () => { const K = FK(); stem(K, 0, [[0, 0, 0], [-0.04, 0.22, 0], [0, 0.46, 0], [0.12, 0.54, 0.02], [0.2, 0.47, 0.03]]);
  for (const [x, y, z, s, l] of [[0.2, 0.36, 0.03, 1, 0.1], [-0.1, 0.35, 0.05, 0.85, -0.15], [0.03, 0.27, 0.12, 0.8, 0.0]]) { const pr = [[0.012, 0.1], [0.055, 0.085], [0.068, 0.03], [0.072, -0.03], [0.105, -0.07]].map(([a, b]) => [a * s, b * s]).reverse(); K.turn(pr, C.white, 9, { at: [x, y, z] }); K.raw.at(-1).keepAll = true; K.bead([x, y - 0.055 * s, z], [0.04 * s, 0.04 * s, 0.045 * s], C.butter, { n: [0, 1, 0], seg: 6, rings: 4 }); if (l) K.wire([[x, y + 0.09 * s, z], [x * 0.5 - 0.01, y + 0.13, z * 0.5]], 0.014, C.leaf, { seg: 2, sides: 4 }); }
  return K; };
land.flower_sun = () => { const K = FK(), n = [0, 0.6, 1], c = [0, 0.42, 0.02]; stem(K, 0.42); K.ghost(move(sphere(0.06), ...c)); ringOf(K, c, n, 11, 0.16, [0.05, 0.092, 0.024], { cup: 0.15, seg: 8, tip: 0.25 }); K.bead(V.add(c, V.norm(n), 0.02), [0.118, 0.118, 0.075], C.gold, { n, seg: 13, rings: 6 }); K.raw.at(-1).keepAll = true; return K; };
land.grass = () => { const K = kit({ tris: 160, aoR: 0.12 }); [[0, 0.36, 0.02, 0.0, 0.0], [-0.06, 0.27, -0.16, 0.03, 0.4], [0.06, 0.3, 0.16, 0.0, -0.4], [-0.03, 0.2, -0.13, 0.12, 0.8], [0.045, 0.19, 0.11, 0.13, -0.8]].forEach(([x, h, dx, dz], i) => K.wire([[x, 0, dz * 0.4], [x + dx * 0.16, h * 0.5, dz * 0.55], [x + dx * 0.55, h * 0.84, dz * 0.8], [x + dx * 1.2, h, dz]], (t) => [0.036, 0.043, 0.03, 0.005][Math.round(t * 3)], ['#58c96b', '#46b862', '#7ddb7a', '#6fd673', '#46b862'][i], { seg: 3, sides: 3, flat: 0.8 })); return K; };
land.rock = () => { const K = kit({ cell: 0.045, tris: 700, aoR: 0.3, ground: true }); const f = (a, b, c, r) => rot(box(a, b, c, r), 0.15, 0.4, -0.12); const stone = keep(uni(0.05, move(f(0.36, 0.27, 0.3, 0.17), -0.06, 0.2, 0), move(rot(box(0.2, 0.17, 0.2, 0.12), 0, 0.3, 0.2), 0.34, 0.11, 0.1), move(rot(box(0.12, 0.09, 0.12, 0.07), 0, 0.8, 0), -0.4, 0.06, 0.2)), (x, y) => -y, 0.03); K.add(stone, ramp(0, 0.5, '#9d93c8', '#b9b2dc', '#d3cdee'), 0); K.solo(keep(fat(stone, 0.022), (x, y, z) => (0.34 + 0.05 * sin(atan2(z, x + 0.08) * 5)) - y, 0.03), '#7ddb7a', 0.035); return K; };

// ---- sky
const cloudy = (B, flat) => () => {
  const K = kit({ cell: 0.07, tris: 2500, aoR: 0.4, ao: 0.3 });
  for (const [x, y, z, r] of B) for (const s of z ? [1, -1] : [1]) K.add(keep(move(sphere(r), x, y, z * s), (a, b) => flat - b, 0.16), C.white, 0.03);
  K.paint((p, n) => mixc('#ffffff', '#e2d6fb', smooth(0.25, -0.8, n[1]))); return K;
};
land.cloud_a = cloudy([[0, 0.22, 0, 0.56], [-0.52, 0.02, 0, 0.42], [0.55, 0.05, 0, 0.45], [-0.92, -0.14, 0, 0.27], [0.97, -0.12, 0, 0.28], [-0.2, 0.0, 0.3, 0.38], [0.28, -0.02, 0.3, 0.38], [0.68, -0.14, 0.2, 0.26], [-0.6, -0.14, 0.2, 0.26]], -0.36);
land.cloud_b = cloudy([[-0.42, 0.28, 0, 0.5], [0.2, 0.06, 0, 0.42], [0.66, 0.0, 0, 0.36], [1.02, -0.12, 0, 0.23], [-0.92, 0.0, 0, 0.34], [-0.5, 0.0, 0.28, 0.38], [0.1, -0.08, 0.26, 0.32], [0.55, -0.12, 0.2, 0.26]], -0.34);
land.cloud_c = cloudy([[-0.5, 0.1, 0, 0.42], [0.08, 0.3, 0, 0.44], [0.6, 0.16, 0, 0.4], [-0.96, -0.08, 0, 0.28], [1.0, -0.06, 0, 0.27], [-0.2, -0.02, 0.26, 0.34], [0.36, -0.02, 0.28, 0.34], [-0.14, 0.62, 0, 0.26]], -0.32);
land.star = () => { const K = kit({ cell: 0.024, tris: 1100 }); K.add(puffStar(0.32, 0.44, 0.22, 0.72), C.butter, 0); return K; };
land.moon = () => {
  const K = kit({ cell: 0.05, tris: 4000, aoR: 0.35 }), at = (d) => [0.22 + cos(d * PI / 180) * 0.6, Math.sin(d * PI / 180) * 0.6, 0];
  const A = []; for (let d = 98; d <= 322; d += 16) A.push(at(d));
  K.add(sq(tube(A, (t) => 0.06 + 0.36 * Math.pow(sin(PI * clamp(t * 0.96 + 0.02)), 0.85), 20), 1, 1, 0.9), '#ffe58a', 0);
  for (const [x, y, r] of [[-0.02, -0.72, 0.1], [0.22, -0.62, 0.06], [-0.5, 0.33, 0.08]]) { const h = K.hit([x, y, 3], [0, 0, -1]); K.carve(move(sphere(r), ...V.add(h.p, h.n, r * 0.6)), 0.04, '#ffd045'); }
  K.face({ o: [-0.4, -0.12, 0], f: [-0.1, 0, 1], w: 0.15, y: 0.08, e: 0.088, sleepy: true, smile: 0.1, smileY: -0.12, cheek: 0.08, cheekX: 0.27, cheekY: -0.1, line: 0.17 });
  const o = at(130), n = V.norm(V.add(at(122), at(138), -1)), e = Math.atan2(n[1], n[0]);
  const P = [at(128), V.add(at(112), [0, 0.05, 0.02]), [0.2, 0.76, 0.04], [0.5, 0.82, 0.08], [0.76, 0.66, 0.12], [0.84, 0.4, 0.14]];
  candy(K, P, (t) => 0.33 * Math.pow(1 - t, 0.62) + 0.06, 7, [C.peri, '#fffaf0'], { cell: 0.034, sub: 4, bulge: 0.05, clip: (x, y, z) => -((x - o[0]) * n[0] + (y - o[1]) * n[1]) });
  K.solo(move(rot(sq(torus(0.335, 0.115), 1, 1, 0.97), 0, 0, e - PI / 2), ...o), '#fffaf0', 0.036);
  K.solo(move(fluff(0.15), 0.85, 0.28, 0.15), C.coral, 0.03); return K;
};
land.sun = () => {
  const K = kit({ cell: 0.05, tris: 4000, aoR: 0.3 }), ball = sq(sphere(0.62), 1, 1, 0.62);
  K.solo(ball, '#ffd24a', 0.045);
  for (let i = 0; i < 12; i++) { const a = i * 2 * PI / 12, big = i % 2 === 0, d = [cos(a), sin(a)], f = limb([d[0] * 0.66, d[1] * 0.66, 0], [d[0] * (big ? 0.92 : 0.83), d[1] * (big ? 0.92 : 0.83), 0], big ? 0.135 : 0.1, big ? 0.07 : 0.062); K.solo(f, big ? C.tang : '#ffb43c', 0.036); }
  K.face({ w: 0.2, y: 0.07, e: 0.085, tall: 1.25, smile: 0.16, smileY: -0.06, cheek: 0.085, cheekX: 0.36, cheekY: -0.08, blush: '#ff9a6b', line: 0.12 }); return K;
};
land.balloon = () => {
  const K = kit({ cell: 0.06, tris: 3600, aoR: 0.4 });
  const env = uni(0.25, move(sphere(1.02), 0, 0.48, 0), limb([0, 0.2, 0], [0, -0.66, 0], 0.82, 0.24));
  const g = keep(env, (x, y) => -0.78 - y, 0.03); [C.straw, C.tang, C.butter, C.leaf, C.turq, C.sky, C.grape, C.pink].forEach((c, i) => K.solo(gore(bump(g, (x, y, z) => 0.035 * abs(cos(atan2(z, x) * 4)), 0.04), 8, i, 8, 0.004, null, 0.03), c, 0.05));
  K.solo(move(torus(0.23, 0.05), 0, -0.79, 0), C.gold, 0.032);
  K.solo(move(cut(box(0.31, 0.2, 0.31, 0.09), move(box(0.24, 0.17, 0.24, 0.05), 0, 0.1, 0), 0.02), 0, -1.28, 0), '#c98a52', 0.032); K.solo(move(sq(torus(0.29, 0.05), 1, 1, 1), 0, -1.09, 0), C.gold, 0.028);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.wire([[a * 0.15, -0.78, b * 0.15], [a * 0.22, -1.12, b * 0.22]], 0.022, '#fffaf0', { seg: 4, sides: 5 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, d = [cos(a), 0, sin(a)]; K.bead([d[0] * 0.36, -1.22, d[2] * 0.36], 0.08, C.coral, { seg: 8 }); } return K;
};
land.heart = () => { const K = kit({ cell: 0.02, tris: 900 }); K.add(puffHeart(0.49, 0.8, 0.37), C.coral, 0); return K; };
land.note = () => { const K = kit({ cell: 0.02, tris: 1000 }), W = C.white; K.add(uni(0.015, move(rot(sq(sphere(0.095), 1.25, 0.9, 0.8), 0, 0, 0.35), -0.14, -0.17, 0), move(rot(sq(sphere(0.095), 1.25, 0.9, 0.8), 0, 0, 0.35), 0.13, -0.12, 0), limb([-0.05, -0.16, 0], [-0.05, 0.16, 0], 0.032), limb([0.22, -0.11, 0], [0.22, 0.2, 0], 0.032), sq(limb([-0.05, 0.16, 0], [0.22, 0.205, 0], 0.055, 0.055), 1, 1, 0.75)), W, 0); return K; };
