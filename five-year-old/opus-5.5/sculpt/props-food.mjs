import { sphere, ellipsoid, box, limb, tube, torus, cone, extrude, lathe, move, scale, rot, mirrorX, around, cut, both, join, shell } from './sdf.mjs';
import { kit, C, RAIN, V, bump, fat, keep, band, gore, sq, uni, shape, smin, smax, spline, rnd, candy, mixc, mix, clamp, smooth, puffHeart } from './props-kit.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
export const food = {};
const cherry = (K, x, y, z, r, lean = 0.1) => {
  K.solo(move(sq(sphere(r), 1.06, 0.95, 1.06), x, y, z), C.straw, r / 6);
  K.wire([[x, y + r * 0.8, z], [x + lean * 0.25, y + r * 1.7, z], [x + lean, y + r * 2.5, z]], (t) => 0.014 + t * 0.008, C.leaf, { seg: 6, sides: 6 });
};
const leafShape = (l, w, h = 0.03) => bump(move(ellipsoid(l / 2, h, w / 2), l / 2, 0, 0), (x, y, z) => 0.012 * (1 - Math.exp(-((z / 0.012) ** 2))) - 0.012, 0.012);

food.strawberry = () => {
  const K = kit({ cell: 0.024, tris: 2800 });
  K.add(limb([0, 0.07, 0], [0, -0.26, 0], 0.295, 0.11), C.straw, 0).add(limb([0, 0.1, 0], [0, -0.1, 0], 0.295, 0.22), C.straw, 0.1);
  const seeds = []; [[0.13, 8, 0], [0, 8, 0.5], [-0.13, 7, 0], [-0.255, 5, 0.5]].forEach(([y, n, o]) => { for (let i = 0; i < n; i++) { const a = ((i + o) / n) * 2 * PI + 0.2; seeds.push(K.hit([cos(a) * 2, y + 0.1, sin(a) * 2], [-cos(a) * 2, -0.1, -sin(a) * 2])); } });
  for (const h of seeds) K.bead(V.add(h.p, h.n, 0.002), [0.022, 0.034, 0.016], C.butter, { n: h.n, seg: 8, rings: 4 });
  K.solo(uni(0.03, ...[0, 1, 2, 3, 4, 5].map((i) => rot(tube([[0, 0.345, 0], [0.14, 0.37, 0], [0.25, 0.28, 0], [0.31, 0.2, 0]], (t) => 0.062 * sin(PI * (0.25 + t * 0.7)) + 0.005, 6), 0, i * PI / 3 + 0.25, 0)), move(sq(sphere(0.13), 1, 0.4, 1), 0, 0.345, 0)), C.leaf, 0.02);
  K.wire([[0, 0.36, 0], [0.01, 0.43, 0], [0.06, 0.49, 0.02]], (t) => 0.032 + 0.014 * t, '#3fae5a', { seg: 6, sides: 8 });
  return K;
};
food.blueberry = () => {
  const K = kit({ cell: 0.02, tris: 2800 });
  const B = [[-0.19, -0.1, 0.06, 0.235, '#5c74ea', [-0.35, 0.65, 0.65]], [0.2, -0.12, 0.02, 0.215, '#7a6cf0', [0.45, 0.6, 0.65]], [0.02, 0.16, -0.06, 0.2, '#4f8af0', [0.1, 0.75, 0.65]]];
  for (const [x, y, z, r, c, n] of B) {
    const m = V.norm(n), L = (a) => V.add([x, y, z], m, a);
    K.on('b' + x).add(move(sq(sphere(r), 1.04, 0.96, 1.04), x, y, z), c, 0).carve(move(sphere(r * 0.36), ...L(r * 1.06)), 0.03, '#3d3a9c');
    const a = V.norm(V.cross([0, 1, 0.01], m)), b = V.cross(m, a);
    const crown = []; for (let i = 0; i < 5; i++) { const t = i * 2 * PI / 5 + 0.3, d = V.add(V.add([0, 0, 0], a, cos(t)), b, sin(t)); crown.push(limb(V.add(L(r * 0.9), d, r * 0.36), V.add(L(r * 1.06), d, r * 0.5), r * 0.17, r * 0.085)); }
    K.solo(uni(0.045, ...crown), mixc(c, '#ffffff', 0.28), 0.014);
  }
  K.solo(move(rot(leafShape(0.34, 0.22, 0.032), 0.5, 0.5, 0.5), 0.06, 0.28, -0.1), C.leaf, 0.018);
  K.solo(move(rot(leafShape(0.26, 0.17, 0.03), 0.5, 2.6, 0.35), -0.02, 0.29, -0.1), '#7ddb7a', 0.018);
  return K;
};
const pie2 = (r, half) => { const s = sin(half), c = cos(half); return (X, Y) => { const x = abs(X), y = -Y, l = hypot(x, y) - r, t = clamp(x * s + y * c, 0, r), m = hypot(x - s * t, y - c * t); return max(l, m * Math.sign(c * x - s * y)); }; };
food.watermelon = () => {
  const K = kit({ cell: 0.022, tris: 2400 }), O = 0.36, half = 0.72, H = 0.15;
  const ring = (a, b, h, e) => move(extrude((x, y) => smax(pie2(b, half)(x, y), a - hypot(x, y), 0.02), h, 0.8, e), 0, O, 0);
  K.solo(move(extrude((x, y) => pie2(0.6, half - 0.0)(x, y) , H, 0.62, 0.05), 0, O, 0), '#ff5468');
  K.solo(ring(0.575, 0.645, H + 0.004, 0.03), '#f4ffd9'); K.solo(ring(0.635, 0.755, H + 0.014, 0.05), '#3fb863');
  const S = [[0, 0.17], [-0.12, 0.03], [0.12, 0.03], [0, -0.1], [-0.23, -0.12], [0.23, -0.12]];
  for (const s of [1, -1]) for (const [x, y] of S) K.bead([x * 1.02, y, s * (H + 0.002)], [0.032, 0.05, 0.022], C.ink, { n: [0, 0, s], up: [-x * 0.9, 0.5 - y, 0], seg: 10, rings: 5 });
  return K;
};
food.chilli = () => {
  const K = kit({ size: 0.95, cell: 0.018, tris: 2400 });
  const P = [[-0.2, 0.2, 0], [-0.17, 0.02, 0.03], [-0.02, -0.16, 0.03], [0.2, -0.2, 0], [0.37, -0.08, -0.02], [0.4, 0.03, -0.02]];
  K.add(tube(P, (t) => 0.155 * Math.pow(max(1 - t, 0), 0.55) + 0.016, 16), C.straw, 0);
  K.solo(uni(0.03, ...[0, 1, 2, 3, 4].map((i) => move(rot(limb([0, 0.035, 0], [0.165, -0.055, 0], 0.05, 0.032), 0, i * 2 * PI / 5 + 0.6, 0), -0.2, 0.315, 0)), move(sq(sphere(0.12), 1, 0.5, 1), -0.2, 0.325, 0)), C.leaf, 0.016);
  K.wire([[-0.2, 0.36, 0], [-0.2, 0.44, 0], [-0.13, 0.51, 0.02]], (t) => 0.032 + t * 0.012, '#3fae5a', { seg: 6, sides: 8 });
  K.face({ o: [-0.14, 0.06, 0], w: 0.07, y: 0.03, e: 0.042, tall: 1.2, smile: 0.055, smileY: -0.045, skew: 0.35, cheek: 0.03, cheekX: 0.115, cheekY: -0.045, wink: true, line: 0.16 });
  return K;
};
food.peas = () => {
  const K = kit({ size: 0.9, cell: 0.019, tris: 2900 });
  const arc = (x) => -0.1 + x * x * 0.62, P = [-0.45, -0.28, 0, 0.28, 0.45].map((x) => [x, arc(x), -0.03]);
  const pod = sq(tube(P, (t) => 0.02 + 0.145 * Math.pow(sin(PI * clamp(t, 0.01, 0.99)), 0.7), 12), 1, 1.12, 1.05);
  const inn = sq(tube(P.map(([x, y]) => [x * 0.93, y + 0.005, 0.07]), (t) => 0.01 + 0.128 * Math.pow(sin(PI * clamp(t, 0.01, 0.99)), 0.7), 12), 1, 1.1, 1.05);
  K.add(pod, '#4bbd63', 0).carve(inn, 0.02, '#b9ee9a');
  K.solo(uni(0.02, limb([-0.45, arc(0.45) - 0.01, -0.03], [-0.52, arc(0.45) + 0.13, -0.03], 0.034, 0.028), move(ellipsoid(0.07, 0.05, 0.07), -0.44, arc(0.45), -0.03)), '#2f9d55', 0.016);
  K.wire([[0.45, arc(0.45), -0.03], [0.5, arc(0.5) + 0.03, -0.03], [0.49, arc(0.5) + 0.1, -0.02]], (t) => 0.022 - t * 0.01, '#4bbd63', { seg: 6, sides: 6 });
  [[-0.315, 0.084], [-0.17, 0.108], [0, 0.13], [0.17, 0.108], [0.315, 0.084]].forEach(([x, r], i) => K.solo(move(sphere(r), x, arc(x) * 1.02 + 0.012, 0.09), i % 2 ? '#8fe05a' : '#a6ea62', 0.017));
  return K;
};
food.icecream = () => {
  const K = kit({ size: 0.86, cell: 0.021, tris: 3000 });
  const co = cone(0.2, 0.05, 0.215, 0.035);
  K.solo(move(co, 0, -0.22, 0), '#f7b866', 0.02);
  for (const d of [1, -1]) for (let i = 0; i < 5; i++) K.wire([0, 1, 2, 3].map((j) => { const t = j / 3, y = -0.395 + t * 0.36, r = mix(0.06, 0.205, t), a = i * 2 * PI / 5 + d * (t * 1.5); return [cos(a) * r, y, sin(a) * r]; }), 0.0125, '#dd8a3e', { seg: 5, sides: 4 });
  K.solo(move(torus(0.2, 0.038), 0, -0.02, 0), '#e8984a', 0.018);
  const skirt = (x0, y0, r, n, o) => uni(0.03, move(sphere(r), x0, y0, 0), ...Array.from({ length: n }, (_, i) => { const a = i * 2 * PI / n + o; return move(sphere(0.06 + 0.014 * (i % 2)), x0 + cos(a) * r * 0.87, y0 - r * 0.46 - (i % 3) * 0.016, sin(a) * r * 0.87); }));
  K.solo(skirt(0, 0.09, 0.245, 8, 0.2), C.mint); K.solo(skirt(0.01, 0.315, 0.2, 7, 0), C.pink);
  const cs = [C.butter, C.sky, C.white, C.coral]; K.scatter(13, (h, i) => K.bead(h.p, [0.015, 0.035, 0.015], cs[i % 4], { n: h.n, up: [sin(i * 9), cos(i * 9), 0.3], seg: 8, rings: 4 }), { o: [0.01, 0.3, 0], y0: 0.05, y1: 0.8, seed: 0.9 });
  cherry(K, 0.02, 0.545, 0.01, 0.08, 0.07);
  return K;
};
food.popcorn = () => {
  const K = kit({ cell: 0.024, tris: 3000 });
  const tub = cut(cone(0.235, 0.2, 0.285, 0.025), move(cone(0.22, 0.17, 0.262, 0.02), 0, 0.06, 0), 0.015);
  const scal = keep(tub, (x, y, z) => y - 0.195 - 0.035 * cos(atan2(z, x) * 10), 0.02);
  for (const i of [0, 1]) K.solo(move(gore(i ? fat(scal, 0.005) : scal, 10, i, 2, 0.001), 0, -0.15, 0), i ? C.straw : '#fffaf0', 0.021);
  const R = rnd(11), pop = (x, y, z, s, i) => { // three puffs, a small one, and a toasted middle
    const f = [], o = R() * 6, l = V.norm([x * 1.5, 0.5, z * 1.5]), a = V.norm(V.cross([0.3, 1, 0.1], l)), b = V.cross(l, a);
    for (let j = 0; j < 4; j++) { const t = o + j * PI / 2, d = V.add(V.add([0, 0, 0], a, cos(t)), b, sin(t)); f.push(move(sphere(s * (j % 2 ? 0.5 : 0.6)), ...V.add(V.add([x, y, z], d, s * 0.52), l, s * 0.1 * (j % 2)))); }
    K.solo(uni(0.012, ...f), i % 3 === 1 ? '#ffe08a' : i % 3 === 2 ? '#fff0bd' : '#fffaf0', 0.019); K.bead(V.add([x, y, z], l, s * 0.33), s * 0.34, '#ffc648', { n: l, seg: 8, rings: 5 }); };
  for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; pop(cos(a) * 0.2, 0.1 + 0.02 * (i % 2), sin(a) * 0.2, 0.135, i); }
  for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + 0.9; pop(cos(a) * 0.105, 0.235, sin(a) * 0.105, 0.135, i + 1); }
  pop(0.01, 0.345, 0.02, 0.125, 0); pop(0.3, -0.31, 0.2, 0.09, 1);
  return K;
};
food.cupcake = () => {
  const K = kit({ size: 0.94, cell: 0.022, tris: 3000 });
  K.solo(move(bump(cone(0.15, 0.17, 0.26, 0.02), (x, y, z) => 0.013 * cos(atan2(z, x) * 14), 0.015), 0, -0.22, 0), C.turq, 0.018);
  const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * 2.75 * 2 * PI; P.push([cos(a) * 0.205 * (1 - t) ** 0.8, -0.055 + t * 0.32, sin(a) * 0.205 * (1 - t) ** 0.8]); }
  K.add(tube(P, (t) => mix(0.105, 0.05, t), 46), C.pink, 0).add(move(cone(0.15, 0.2, 0.04, 0.03), 0, 0.05, 0), C.pink, 0.02);
  const cs = [C.butter, C.white, C.turq, C.coral, C.leaf]; K.scatter(16, (h, i) => K.bead(h.p, [0.013, 0.03, 0.013], cs[i % 5], { n: h.n, up: [sin(i * 9), cos(i * 9), 0.3], seg: 7, rings: 4 }), { o: [0, -0.02, 0], y0: 0.1, y1: 0.72, seed: 0.4 });
  cherry(K, -0.07, 0.275, 0.07, 0.068, -0.06);
  K.solo(move(cone(0.1, 0.026, 0.026, 0.012), 0.06, 0.32, -0.03), C.white, 0.014);
  K.wire(Array.from({ length: 7 }, (_, i) => [0.06 + cos(i * 1.25) * 0.026, 0.25 + i * 0.026, -0.03 + sin(i * 1.25) * 0.026]), 0.009, C.peri, { seg: 16, sides: 5 });
  K.solo(move(limb([0, 0, 0], [0.01, 0.075, 0], 0.036, 0.008), 0.06, 0.455, -0.03), C.tang, 0.012); K.bead([0.06, 0.452, -0.004], [0.018, 0.03, 0.014], '#fff2a0', { seg: 8 });
  return K;
};
food.lollipop = () => {
  const K = kit({ cell: 0.021, tris: 3000 }), R = 0.29, Y = 0.1;
  const disc = rot(uni(0, sq(sphere(R), 1, 0.3, 1), cone(0.075, R, R, 0.07)), 0, 0, 0);
  RAIN.forEach((c, i) => K.solo(move(rot(gore(disc, 6, i, 6, 0.003, (q) => q * 11, 0.014), PI / 2, 0, 0), 0, Y, 0), c, 0.013));
  K.wire([[0, Y - 0.2, 0], [0, -0.3, 0], [0, -0.46, 0]], 0.034, '#fffaf0', { seg: 4, sides: 10 });
  const bow = uni(0.02, mirrorX(rot(sq(limb([0.02, 0, 0], [0.11, 0.015, 0], 0.022, 0.052), 1, 1, 0.7), 0, 0, 0.25)), sphere(0.036), mirrorX(limb([0.01, -0.02, 0.01], [0.075, -0.12, 0.02], 0.016, 0.026)));
  K.solo(move(bow, 0, -0.235, 0.03), C.peri, 0.014);
  return K;
};
food.banana = () => {
  const K = kit({ cell: 0.02, tris: 2600 });
  const P = [[-0.1, -0.42, 0], [-0.02, -0.26, 0], [0.02, -0.04, 0], [0.0, 0.2, 0], [-0.1, 0.4, 0]], at = (t) => spline(P, t);
  K.solo(tube([at(0.45), at(0.6), at(0.75), at(0.9), at(1)], (t) => 0.112 - 0.055 * t * t, 8), '#fff0c4', 0.02);
  K.add(tube([at(0.06), at(0.2), at(0.35), at(0.5)], (t) => 0.06 + 0.075 * Math.pow(sin(min(t * 1.25, 1) * PI / 2), 0.8), 8), C.butter, 0);
  K.solo(limb(at(0), at(0.09), 0.036, 0.05), '#9a7a3c', 0.016);
  const o = at(0.48);
  for (let i = 0; i < 4; i++) {
    const L = 1 - 0.1 * (i % 2), flap = sq(tube([[0.07, -0.02, 0], [0.135, 0.09 * L, 0], [0.235, 0.1 * L, 0], [0.315, -0.02, 0], [0.335, -0.14 * L, 0]], (t) => 0.034 * (1 - t * 0.35), 9), 1, 1, 2.5);
    const inner = sq(tube([[0.1, 0.02, 0], [0.145, 0.12 * L, 0], [0.24, 0.125 * L, 0], [0.335, -0.01, 0], [0.352, -0.11 * L, 0]], (t) => 0.02 * (1 - t * 0.35), 9), 1, 1, 3.1);
    const p = (f) => move(rot(f, 0, i * PI / 2 + 0.55, 0), o[0], o[1], 0);
    K.add(p(flap), C.butter, 0.03); K.solo(p(inner), '#fff3c9', 0.013);
  }
  return K;
};
food.donut = () => {
  const K = kit({ cell: 0.024, tris: 2900 }), T = (f) => rot(f, 1.05, 0, 0.12);
  const ring = sq(torus(0.222, 0.148), 1, 0.92, 1);
  K.solo(T(ring), '#f0b46c', 0.026);
  const glaze = keep(sq(torus(0.222, 0.163), 1, 0.94, 1), (x, y, z) => { const a = atan2(z, x), q = hypot(x, z); return (q > 0.222 ? -0.012 + 0.035 * sin(a * 7 + sin(a * 2)) : 0.0 + 0.02 * sin(a * 4)) - y; }, 0.035);
  K.solo(T(glaze), C.pink, 0.02);
  const cs = [C.white, C.butter, C.turq, C.straw, C.peri], n = 21;
  for (let i = 0; i < n; i++) { const a = i * 2.39996, w = [-0.075, 0.015, 0.1][i % 3], l = [cos(a) * (0.222 + w), 1, sin(a) * (0.222 + w)];
    const M = (v) => { const cx = cos(1.05), sx = sin(1.05), cz = cos(0.12), sz = sin(0.12); const [x, y, z] = v, y1 = cx * y - sx * z, z1 = sx * y + cx * z; return [cz * x - sz * y1, sz * x + cz * y1, z1]; };
    const h = K.hit(M(l), M([0, -1, 0])); K.bead(V.add(h.p, h.n, 0.004), [0.017, 0.04, 0.017], cs[i % 5], { n: h.n, up: M([cos(i * 2.1), 0, sin(i * 2.1)]), seg: 8, rings: 4 }); }
  return K;
};
food.cheese = () => {
  const K = kit({ cell: 0.023, tris: 2600 });
  const tri = (x, y) => { // a fat wedge seen from above, the point to the left
    const a = [-0.42, 0.06], b = [0.33, 0.3], c = [0.33, -0.28], E = (p, q) => ((x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0])) / hypot(q[0] - p[0], q[1] - p[1]); return smax(smax(-E(a, b), -E(b, c), 0.08), -E(c, a), 0.08); };
  const W = move(rot(extrude((x, y) => tri(x, y), 0.19, 0.45, 0.045), PI / 2, 0, 0), 0, -0.06, 0);
  K.add(W, C.butter, 0);
  for (const [x, y, z, r] of [[-0.12, -0.02, 0.24, 0.085], [0.17, -0.13, 0.32, 0.11], [0.12, 0.1, 0.33, 0.06], [0.34, 0.02, -0.06, 0.1], [0.33, -0.12, 0.14, 0.055], [0.1, 0.16, 0.02, 0.1], [-0.12, 0.14, 0.04, 0.055], [0.24, 0.14, 0.16, 0.055], [0.1, -0.05, -0.24, 0.1], [-0.28, -0.15, 0.14, 0.05], [0.22, 0.14, -0.14, 0.05]]) K.carve(move(sphere(r), x, y, z), 0.02, '#f7ae3c');
  for (const [x, z, s] of [[-0.14, -0.03, 0.8], [0.06, 0.06, 1.05], [0.24, 0.0, 0.85]]) K.wire([0, 1, 2, 3, 4].map((i) => [x + (i % 2 ? 0.035 : -0.035) * s, 0.19 + i * 0.058 * s, z]), (t) => 0.02 * s * sin(PI * (0.12 + 0.84 * t)) + 0.005, '#8ad86a', { seg: 14, sides: 6 });
  return K;
};
// ---- the egg, whole and cracked
const eggF = (g = 0) => limb([0, -0.065, 0], [0, 0.14, 0], 0.315 + g, 0.205 + g);
const SPOTS = [[0.1, -0.02, 1, 0.13, C.pink], [-0.75, 0.5, 0.7, 0.1, C.sky], [0.75, 0.62, 0.5, 0.11, C.butter], [-0.75, -0.45, 0.75, 0.12, C.butter], [0.85, -0.4, 0.35, 0.13, C.mint], [0.0, 1.1, 0.5, 0.09, C.mint], [0.2, -0.95, 0.65, 0.1, C.sky], [0.5, 0.2, -0.9, 0.14, C.pink], [-0.6, 0.15, -0.8, 0.13, C.mint], [-1, 0.1, 0.05, 0.1, C.coral], [0, -0.6, -0.9, 0.12, C.butter], [-0.1, 0.8, -0.65, 0.1, C.sky]];
const eggMake = (K, clip) => {
  const full = eggF(0); K.solo(clip(full, 0), C.cream, 0.024);
  for (const [x, y, z, r, c] of SPOTS) { const d = V.norm([x, y, z]); let t = 0.6; const e = full; for (let i = 0; i < 60; i++) t -= e(d[0] * t, d[1] * t + 0.02, d[2] * t) * 0.9; K.solo(clip(both(eggF(0.009), move(sphere(r), d[0] * t, d[1] * t + 0.02, d[2] * t), 0.012), 1), c, 0.017); }
  return K;
};
food.egg = () => eggMake(kit({ cell: 0.024, tris: 2800 }), (f) => f);
// the cracked halves: two thin skins and a zigzag rim, plus the same spots, clipped
const N = 9, zig = (a) => { const u = (a / (2 * PI)) * N, t = abs(u - Math.floor(u) - 0.5) * 4 - 1; return 0.03 + 0.06 * t; };
const eggR = (y, g) => { let a = 0, b = 0.5; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (eggF(g)(c, y, 0) < 0) a = c; else b = c; } return a; };
const half = (s) => {
  const K = kit({ cell: 0.02, tris: 2400, aoR: 0.15 }), T = 0.036, out = (x, y, z) => s * (y - zig(atan2(z, x))) * 0.72;
  K.ghost(keep(keep(eggF(0), (x, y, z) => -eggF(-T)(x, y, z), 0.002), out, 0.002));
  const skin = (g) => { const pole = s < 0 ? 0.345 + g : -0.38 - g; return (u, v) => { const a = -u * 2 * PI, e = zig(a < 0 ? a + 2 * PI : a), y = mix(pole, e, 1 - cos(v * PI / 2)), r = v < 1e-6 ? 0 : eggR(y, g); return [cos(a) * r, y, sin(a) * r]; }; };
  K.surf(skin(0), N * 6, 8, C.cream, { closedU: true, about: [0, 0, 0] }); K.surf(skin(-T), N * 6, 5, '#ffe3a8', { closedU: true, about: [0, 0, 0], inside: true });
  K.surf((u, v) => { const a = skin(0)(u, 1), b = skin(-T)(u, 1); return V.add(a, V.add(b, a, -1), v); }, N * 6, 1, '#fff9ec', { closedU: true, up: s });
  for (const [x, y, z, r, c] of SPOTS) { const d = V.norm([x, y, z]); let t = 0.6; for (let i = 0; i < 60; i++) t -= eggF(0)(d[0] * t, d[1] * t + 0.02, d[2] * t) * 0.9; const p = [d[0] * t, d[1] * t + 0.02, d[2] * t]; if (s * (p[1] - zig(atan2(p[2], p[0]))) > r * 0.9) continue; K.solo(keep(keep(both(eggF(0.009), move(sphere(r), ...p), 0.012), (a, b, e) => -eggF(-0.02)(a, b, e), 0.004), out, 0.006), c, 0.015); }
  return K;
};
food.eggtop = () => half(-1); food.eggbottom = () => half(1);
