import { sphere, ellipsoid, box, limb, tube, torus, cone, extrude, lathe, move, scale, rot, mirrorX, around, cut, both, join, shell, heart2, star2, circle2 } from './sdf.mjs';
import { kit, C, RAIN, V, bump, fat, keep, band, gore, sq, uni, shape, smin, smax, spline, rnd, candy, mixc, mix, clamp, smooth, puffHeart, puffStar, decal } from './props-kit.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
export const hats = {};
// soft fluffy ball made of little balls
export const fluff = (r, n = 14) => uni(r * 0.12, sphere(r * 0.78), ...Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, q = sqrt(1 - y * y), a = i * 2.39996; return move(sphere(r * 0.4), cos(a) * q * r * 0.62, y * r * 0.62, sin(a) * q * r * 0.62); }));

hats.hat_crown = () => {
  const K = kit({ cell: 0.024, tris: 3000 }), N = 5;
  const peak = (a) => { const t = abs((((a * N) / (2 * PI)) % 1 + 1) % 1 - 0.5) * 2; return t; };
  const wall = shape((x, y, z) => { const q = hypot(x, z), R = 0.365 + 0.12 * y + 0.12 * y * y, a = atan2(z, x), top = 0.19 + 0.27 * Math.pow(peak(a), 1.35); return smax(smax(abs(q - R) - 0.042, (y - top) * 0.62, 0.05), -y, 0.03) * 0.92; }, [-0.6, 0, -0.6, 0.6, 0.55, 0.6]);
  K.add(wall, C.gold, 0);
  K.solo(move(sq(torus(0.372, 0.062), 1, 0.95, 1), 0, 0.062, 0), C.gold, 0.022);
  K.solo(move(torus(0.422, 0.016), 0, 0.205, 0), C.gold2, 0.016);
  K.solo(keep(move(bump(ellipsoid(0.37, 0.3, 0.37), (x, y, z) => -0.018 * abs(cos(atan2(z, x) * 5)), 0), 0, 0.14, 0), (x, y) => 0.05 - y), C.grape, 0.03);
  for (let i = 0; i < N; i++) { const r = 0.448; K.bead([cos(i * 2 * PI / N) * r, 0.475, sin(i * 2 * PI / N) * r], 0.066, C.gold, { seg: 12, rings: 7, n: [0, 1, 0] }); }
  const J = [C.straw, C.turq, C.leaf, C.pink, C.sky];
  for (let i = 0; i < 10; i++) { const a = PI / 2 + i * 2 * PI / 10, o = [cos(a), 0, sin(a)], big = i % 2 === 0, h = K.hit([o[0] * 2, 0.125, o[2] * 2], [-o[0], 0, -o[2]]); K.bead(V.add(h.p, o, 0.004), big ? [0.052, 0.052, 0.034] : [0.026, 0.026, 0.022], big ? J[(i / 2) % 5] : C.white, { n: o, seg: big ? 12 : 8, rings: big ? 6 : 4 }); }
  return K;
};
hats.hat_party = () => {
  const K = kit({ cell: 0.024, tris: 2800 }); const co = move(cone(0.33, 0.36, 0.035, 0.03), 0, 0.35, 0);
  [C.sky, C.white, C.pink, C.white, C.butter, C.white].forEach((c, i) => K.solo(gore(co, 6, i, 6, 0.0015, (q, y) => y * 4.2, 0.01), c, 0.02));
  K.solo(move(bump(sq(torus(0.35, 0.05), 1, 0.9, 1), (x, y, z) => 0.016 * sin(atan2(z, x) * 14), 0.02), 0, 0.045, 0), C.coral, 0.019);
  K.solo(move(fluff(0.115), 0, 0.71, 0), C.butter, 0.018);
  return K;
};
hats.hat_top = () => {
  const K = kit({ cell: 0.026, tris: 2400 }), c = '#5b4bb0';
  const R = (y) => 0.31 + 0.07 * smooth(0.1, 0.62, y);
  K.add(shape((x, y, z) => { const q = hypot(x, z); return smax(q - R(y) + 0.0, abs(y - 0.31) - 0.31, 0.07) * 0.95; }, [-0.4, 0, -0.4, 0.4, 0.62, 0.4]), c, 0);
  K.add(shape((x, y, z) => { const q = hypot(x, z), a = atan2(z, x), up = 0.045 + 0.055 * smooth(0.3, 0.52, q) * (0.35 + 0.65 * cos(a) ** 2); return (hypot(max(q - 0.5, 0), y - up) - 0.04) * 0.9; }, [-0.55, 0, -0.55, 0.55, 0.16, 0.55]), c, 0.05);
  K.solo(shape((x, y, z) => smax(hypot(x, z) - R(y) - 0.014, abs(y - 0.155) - 0.062, 0.02), [-0.38, 0.09, -0.38, 0.38, 0.22, 0.38]), C.coral, 0.02);
  const pt = [0.2, 0.16, 0.28], n = V.norm([0.58, 0.1, 0.8]);
  for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5, t = [n[2], 0, -n[0]]; K.bead(V.add(V.add(pt, t, cos(a) * 0.062), [0, 1, 0], sin(a) * 0.062), [0.05, 0.05, 0.03], C.white, { n, seg: 9, rings: 5 }); } K.bead(V.add(pt, n, 0.022), [0.04, 0.04, 0.03], C.butter, { n, seg: 10, rings: 5 });
  return K;
};
hats.hat_wizard = () => {
  const K = kit({ cell: 0.027, tris: 3000 }), c = '#6f6be8';
  const body = uni(0.05, tube([[0, 0.06, 0], [0.0, 0.25, 0], [0.02, 0.46, 0], [0.12, 0.62, 0.01], [0.27, 0.66, 0.03], [0.36, 0.58, 0.05]], (t) => 0.335 * Math.pow(1 - t, 0.85) + 0.035, 14));
  const trim = keep(body, (x, y) => 0.02 - y, 0.02);
  K.add(trim, c, 0).add(shape((x, y, z) => { const q = hypot(x, z), a = atan2(z, x), up = 0.045 + 0.03 * sin(a * 3 + 1) * smooth(0.3, 0.55, q); return (hypot(max(q - 0.53, 0), y - up) - 0.037) * 0.9; }, [-0.6, 0, -0.6, 0.6, 0.14, 0.6]), c, 0.06);
  K.solo(shape((x, y, z) => smax(body(x, y, z) - 0.016, abs(y - 0.14) - 0.048, 0.02), [-0.4, 0.08, -0.4, 0.4, 0.2, 0.4]), C.gold, 0.02);
  const st = (o, d, s, r) => decal(K, body, K.hit(o, d), (x, y) => star2(s, 5, 0.52)(x, y) - s * 0.14, s * 1.15, C.butter, { g: 0.02, cell: 0.014, spin: r });
  st([0.04, 0.36, 2], [0, 0, -1], 0.085, 0.15); st([-0.9, 0.27, 1.5], [0.5, 0, -1], 0.052, 0.4); st([0.9, 0.28, 1.5], [-0.5, 0, -1], 0.06, -0.2); st([0.13, 0.55, 2], [0, 0, -1], 0.045, 0.3); st([-2, 0.4, 0], [1, 0, 0], 0.07, 0); st([0.04, 0.36, -2], [0, 0, 1], 0.085, 0); st([2, 0.36, 0], [-1, 0, 0], 0.06, 0.3); st([-1, 0.25, -1.5], [0.6, 0, 1], 0.055, 0.3);
  K.solo(move(puffStar(0.095, 0.4, 0.2, 0.75), 0.375, 0.55, 0.05), C.butter, 0.015);
  return K;
};
hats.hat_beanie = () => {
  const K = kit({ cell: 0.026, tris: 2200 }), dome = keep(move(sq(sphere(0.4), 1, 0.86, 1), 0, 0.05, 0), (x, y) => 0.05 - y, 0.01);
  [C.straw, C.butter, C.sky].forEach((c, i) => K.solo(gore(dome, 6, i, 3, 0.004, null, 0.025), c, 0.023));
  K.solo(move(bump(sq(torus(0.385, 0.052), 1, 1.0, 1), (x, y, z) => 0.006 * sin(atan2(z, x) * 30), 0.01), 0, 0.055, 0), C.peri, 0.018);
  K.solo(move(cone(0.035, 0.07, 0.05, 0.02), 0, 0.405, 0), C.gold, 0.014); K.wire([[0, 0.42, 0], [0, 0.47, 0]], 0.02, C.gold2, { seg: 2, sides: 8 });
  return K;
};
hats.hat_blades = () => {
  const K = kit({ cell: 0.018, tris: 1400 });
  const blade = shape((x, y, z) => { const t = clamp((x - 0.05) / 0.3), a = 0.5 - t * 0.1, Y = cos(a) * y - sin(a) * z, Z = sin(a) * y + cos(a) * z; return sq(limb([0.09, 0, 0], [0.265, 0, 0], 0.03, 0.06), 1, 0.4, 1.5)(x, Y, Z) * 0.9; }, [0, -0.09, -0.11, 0.38, 0.09, 0.11]);
  K.solo(blade, C.coral, 0.015); K.solo(rot(blade, 0, PI, 0), C.turq, 0.015);
  K.solo(sq(sphere(0.062), 1, 0.9, 1), C.butter, 0.014); K.solo(move(sphere(0.03), 0, 0.062, 0), C.gold2, 0.01);
  return K;
};
// Underpants. On the head. Waistband round the brow, the leg holes up top with proper frills.
hats.hat_pants = () => {
  const K = kit({ cell: 0.026, tris: 4600, aoR: 0.16 }), W = '#ffffff';
  const solid = uni(0.2, move(sq(sphere(0.46), 1.18, 0.7, 1.02), 0, 0.14, 0), move(box(0.27, 0.22, 0.36, 0.17), 0, 0.48, 0));
  const ax = V.norm([0.8, 0.6, 0.12]), c0 = [0.49, 0.52, 0.02], r = 0.285, bb = V.norm(V.cross(ax, [0, 0, 1])), cc = V.cross(ax, bb);
  const hole = (g) => (x, y, z) => { const p = [abs(x) - c0[0], y - c0[1], z - c0[2]], u = V.dot(p, bb), v = V.dot(p, cc), w = V.dot(p, ax); return max(hypot(u * 1.08, v * 0.98) - r - g, -w - 0.4); };
  const cloth = keep(keep(keep(solid, (x, y, z) => -solid(x, y, z) - 0.05, 0.01), (x, y, z) => -hole(0)(x, y, z), 0.02), (x, y) => 0.06 - y, 0.01);
  K.add(cloth, (x, y, z) => solid(x, y, z) < -0.028 ? [1, 0.72, 0.84] : [1, 1, 1], 0);
  // frills along the cut edge
  for (const s of [1, -1]) {
    const E = [], R = []; for (let i = 0; i < 40; i++) { const h = i * 2 * PI / 40, d = V.add(V.add([0, 0, 0], bb, cos(h) / 1.08), cc, sin(h) / 0.98); let o = V.add(V.add(c0, d, r - 0.006), ax, 0.7), t = 0; for (let q = 0; q < 80; q++) { const e = solid(...V.add(o, ax, -t)); if (e < 0.001 || t > 1.1) break; t += e * 0.8; } E.push(V.add(o, ax, -t)); R.push(d); }
    const n = 9, N = n * 7, at = (u, v, off = 0) => { const p = spline(E, u, true), d = V.norm(spline(R, u, true)), k = Math.pow(v, 0.8), w = sin(u * n * 2 * PI) * 0.04 * v; const q = V.add(V.add(p, ax, -0.02 + 0.085 * k + w * 0.9 + off), d, 0.075 * k - w * 0.55); return [q[0] * s, q[1], q[2]]; };
    K.surf((u, v) => at(u, v, 0.012), N, 2, C.pink, { closedU: true, flip: s > 0 }); K.surf((u, v) => at(u, v, -0.012), N, 2, '#ff86bb', { closedU: true, flip: s < 0 });
    const rim = []; for (let i = 0; i < N; i++) rim.push(at(i / N, 1)); K.wire(rim, 0.019, C.straw, { seg: N, sides: 5, closed: true });
  }
  // elastic waistband
  K.solo(move(bump(shape((x, y, z) => (hypot(max(abs(hypot(x / 1.17, z / 1.01) - 0.405) - 0.02, 0), max(abs(y) - 0.04, 0)) - 0.045), [-0.58, -0.087, -0.5, 0.58, 0.087, 0.5]), (x, y, z) => 0.009 * cos(atan2(z, x) * 24), 0.01), 0, 0.088, 0), C.pink, 0.02);
  // hearts, on the outside only
  const skin = keep(keep(solid, (x, y, z) => -solid(x, y, z) - 0.02, 0.01), (x, y, z) => -hole(0)(x, y, z), 0.02);
  const ht = (o, d, s, r = 0) => { const h = K.hit(o, d); return decal(K, skin, h, (x, y) => heart2(s)(x, y - s * 0.05) - s * 0.06, s, C.straw, { g: 0.014, cell: 0.014, spin: r }); };
  ht([0, 0.37, 3], [0, 0, -1], 0.2); ht([-0.3, 0.255, 3], [0, 0, -1], 0.13, 0.3); ht([0.3, 0.255, 3], [0, 0, -1], 0.13, -0.3); ht([0.02, 0.585, 3], [0, 0, -1], 0.12, -0.15);
  ht([3, 0.245, 0], [-1, 0, 0], 0.12, 0.2); ht([-3, 0.245, 0], [1, 0, 0], 0.12, -0.2); ht([0, 0.37, -3], [0, 0, 1], 0.2); ht([-0.3, 0.25, -3], [0, 0, 1], 0.12, -0.3); ht([0.3, 0.25, -3], [0, 0, 1], 0.12, 0.3);
  // a bow in front
  const bow = uni(0.015, mirrorX(rot(sq(limb([0.03, 0, 0], [0.1, 0.0, 0], 0.024, 0.052), 1, 1, 0.6), 0, 0, 0.2)), sphere(0.036), mirrorX(limb([0.01, -0.02, 0], [0.065, -0.08, 0.0], 0.016, 0.026)));
  K.solo(move(bow, 0, 0.1, 0.475), C.straw, 0.014);
  return K;
};
hats.hat_pan = () => {
  const K = kit({ cell: 0.027, tris: 2400 });
  const out = shape((x, y, z) => smax(hypot(x, z) - 0.43 + 0.03 * y, abs(y - 0.24) - 0.2, 0.1), [-0.45, 0.02, -0.45, 0.45, 0.46, 0.45]);
  K.add(out, C.coral, 0); K.solo(move(torus(0.425, 0.034), 0, 0.04, 0), C.cream, 0.02);
  K.solo(move(cone(0.02, 0.3, 0.28, 0.018), 0, 0.435, 0), mixc(C.coral, '#b03a4c', 0.35), 0.022); K.solo(move(torus(0.18, 0.012), 0, 0.452, 0), '#ff9a8c', 0.014);
  const hd = sq(tube([[0.36, 0.14, 0], [0.55, 0.17, 0], [0.8, 0.24, 0], [1.0, 0.26, 0]], (t) => 0.05 + 0.012 * sin(t * PI) + 0.02 * smooth(0.5, 1, t), 8), 1, 1, 1.35);
  K.solo(cut(hd, move(rot(cone(0.2, 0.034, 0.034, 0.01), 0.0, 0, -0.1), 0.975, 0.26, 0), 0.02), '#4b3d78', 0.021);
  K.solo(move(rot(cone(0.05, 0.085, 0.07, 0.02), 0, 0, -PI / 2 + 0.15), 0.46, 0.15, 0), C.gold, 0.02);
  return K;
};
hats.hat_cone = () => {
  const K = kit({ cell: 0.027, tris: 2000 }), R = (y) => 0.335 - 0.4 * (y - 0.08), H = 0.74;
  const co = shape((x, y, z) => smax(smax((hypot(x, z) - R(y)) * 0.93, y - H, 0.05), 0.04 - y, 0.01), [-0.36, 0.04, -0.36, 0.36, H, 0.36]);
  K.solo(co, C.tang, 0.024); for (const [a, b] of [[0.22, 0.37], [0.49, 0.6]]) K.solo(keep(band(fat(co, 0.014), a, b, 0.02), (x, y, z) => -co(x, y, z) - 0.03), C.white, 0.021);
  K.solo(move(box(0.46, 0.048, 0.46, 0.045), 0, 0.048, 0), '#ff8a2a', 0.027); K.solo(move(torus(0.335, 0.03), 0, 0.1, 0), '#ff8a2a', 0.02);
  return K;
};
hats.hat_flower = () => {
  const K = kit({ size: 0.9, cell: 0.026, tris: 3000 });
  K.solo(move(cone(0.17, 0.3, 0.37, 0.03), 0, 0.17, 0), '#f08a5c', 0.026); K.solo(move(cut(cone(0.065, 0.415, 0.43, 0.035), move(cone(0.06, 0.34, 0.36, 0.01), 0, 0.05, 0), 0.01), 0, 0.35, 0), '#f79a6c', 0.024); K.solo(move(sq(sphere(0.35), 1, 0.18, 1), 0, 0.36, 0), C.cocoa, 0.03);
  K.wire([[0, 0.36, 0], [0.02, 0.5, 0], [0, 0.64, 0.02]], 0.036, C.leaf, { seg: 6, sides: 8 });
  for (const s of [-1, 1]) K.solo(move(rot(sq(limb([0.05, 0, 0], [0.2, 0, 0], 0.045, 0.06), 1, 0.4, 1.1), 0, s > 0 ? -0.5 : PI + 0.5, 0.0), 0, 0.44, 0.02), s > 0 ? C.leaf : '#7ddb7a', 0.017);
  const c = [0, 0.71, 0.05], n = V.norm([0, 0.18, 1]), b = V.norm(V.cross(n, V.cross([0, 1, 0], n))), a = V.cross([0, 1, 0], n);
  for (let i = 0; i < 9; i++) { const t = i * 2 * PI / 9 + 0.17, d = V.add(V.add([0, 0, 0], a, cos(t)), b, sin(t)); K.bead(V.add(V.add(c, d, 0.195), n, -0.012 * (i % 2)), [0.078, 0.122, 0.042], C.white, { n: V.norm(V.add(n, d, -0.22)), up: d, seg: 10, rings: 6 }); }
  K.solo(move(sq(sphere(0.135), 1, 1, 0.75), ...V.add(c, n, 0.015)), C.butter, 0.02);
  K.face({ o: c, f: n, w: 0.052, y: 0.015, e: 0.027, smile: 0.042, smileY: -0.025, cheek: 0.022, cheekX: 0.092, cheekY: -0.025, blush: '#ff9a6b', line: 0.16 });
  return K;
};
hats.hat_chef = () => {
  const K = kit({ cell: 0.028, tris: 2600 }), W = '#fffdf8';
  K.solo(shape((x, y, z) => smax(hypot(x, z) - 0.365 - 0.03 * y, abs(y - 0.15) - 0.15, 0.05) - 0.007 * cos(atan2(z, x) * 22) * smooth(0.02, 0.08, y), [-0.4, 0, -0.4, 0.4, 0.31, 0.4]), W, 0.024);
  const p = [move(sphere(0.27), 0, 0.5, 0)]; for (let i = 0; i < 7; i++) { const a = i * 2 * PI / 7 + 0.3; p.push(move(sphere(0.205 + 0.02 * (i % 2)), cos(a) * 0.3, 0.45 + 0.025 * (i % 3), sin(a) * 0.3)); } for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.1; p.push(move(sphere(0.2), cos(a) * 0.14, 0.6, sin(a) * 0.14)); }
  K.solo(uni(0.045, ...p), W, 0.03); K.solo(move(torus(0.375, 0.022), 0, 0.035, 0), C.coral, 0.016);
  return K;
};
hats.hat_night = () => {
  const K = kit({ cell: 0.026, tris: 3000 });
  const P = [[0, 0.1, 0], [0.0, 0.3, 0], [0.08, 0.49, 0.01], [0.26, 0.56, 0.03], [0.44, 0.47, 0.06], [0.53, 0.28, 0.08], [0.55, 0.16, 0.09]];
  candy(K, P, (t) => 0.355 * Math.pow(1 - t, 0.8) + 0.05, 8, [C.peri, '#fffaf0'], { cell: 0.024, sub: 3, bulge: 0.035, clip: (x, y) => 0.06 - y });
  K.solo(move(bump(sq(torus(0.35, 0.078), 1, 0.95, 1), (x, y, z) => 0.012 * sin(atan2(z, x) * 11) + 0.006 * sin(y * 50), 0.02), 0, 0.075, 0), '#fffaf0', 0.023);
  K.solo(move(fluff(0.115), 0.555, 0.09, 0.09), C.pink, 0.018);
  return K;
};
// the snail's house: a plump bun with a fat swirl on both sides. o = centre, s = radius; lies in the xy plane, mouth down to +x
export const snailShell = (K, o, s, [c1, c2], cell, { mouth = -0.75, thick = 0.74, turns = 2.25 } = {}) => {
  const a = mouth, d = [cos(a), sin(a)], body = uni(s * 0.25, sq(sphere(s), 1, 1, thick), move(sq(sphere(s * 0.62), 1, 1, 0.9), d[0] * s * 0.52, d[1] * s * 0.52, 0));
  K.solo(move(body, ...o), c1, cell);
  for (const z of [1, -1]) {
    const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26, r = s * (1.0 - 0.95 * Math.pow(t, 0.82)), h = a + 0.25 + t * turns * 2 * PI; P.push([o[0] + cos(h) * r, o[1] + sin(h) * r, o[2] + z * s * thick * sqrt(max(0, 1.0 - (r / s) ** 2)) * 0.985]); }
    K.wire(P, (t) => s * (0.125 - 0.02 * t) * (0.75 + 0.25 * smooth(0, 0.1, t)), c2, { seg: 46, sides: 7 });
  }
  return K;
};
hats.hat_shell = () => {
  const K = kit({ cell: 0.028, tris: 3000 });
  snailShell(K, [0, 0.42, 0], 0.37, [C.coral, C.butter], 0.026, { mouth: -0.75, thick: 0.8 });
  K.solo(move(sq(sphere(0.3), 1.15, 0.42, 1), 0, 0.08, 0), '#ffd9a0', 0.028);
  K.solo(move(bump(sq(torus(0.31, 0.062), 1.1, 1, 0.98), (x, y, z) => 0.012 * sin(atan2(z, x) * 10), 0.015), 0, 0.058, 0), C.pink, 0.022);
  return K;
};
