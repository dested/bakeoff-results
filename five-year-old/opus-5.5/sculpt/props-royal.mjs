// The big royal things: castle, bath, stage, bed.
import { sphere, ellipsoid, box, limb, tube, torus, cone, extrude, lathe, move, scale, rot, mirrorX, mirrorZ, around, cut, both, join, shell, heart2, star2, circle2 } from './sdf.mjs';
import { kit, C, RAIN, V, bump, fat, keep, band, gore, sq, uni, shape, smin, smax, spline, rnd, candy, mixc, mix, clamp, smooth, puffHeart, puffStar, decal } from './props-kit.mjs';
const { sin, cos, PI, abs, max, min, hypot, atan2, sqrt } = Math;
export const royal = {};
const arch = (w, h) => (x, y) => { const Y = y - (h - w); return Y > 0 ? hypot(x, Y) - w : max(abs(x) - w, -h - y); }; // half width, half height

royal.castle = () => {
  const K = kit({ cell: 0.07, tris: 12000, aoR: 0.55, ground: true }), WALL = '#ffe9c8', TRIM = '#ffb9d2', WARM = '#ffd866', CO = '#ff6253', PE = '#6d7bee';
  const stone = ramp3(0, 5, '#ffd6b0', WALL, '#fff1da');
  const cyl = (x, z, r, y0, y1) => move(shape((a, b, c) => smax(hypot(a, c) - r - 0.10 * r * smooth(0.5, 0, b) , abs(b - (y1 - y0) / 2) - (y1 - y0) / 2, 0.06), [-r * 1.15, 0, -r * 1.15, r * 1.15, y1 - y0, r * 1.15]), x, y0, z);
  const roof = (x, y, z, r, h, color, tiers = 4, fin = 1) => {
    // overlapping skirts of scalloped tiles
    const n = Math.max(6, Math.round(r * 10.5)), nu = n * (r > 1 ? 4 : 3), prof = (t) => { const w = max(1 - t, 0); return r * (Math.pow(w, 1.06) + 0.09 * Math.pow(w, 7)); }, light = mixc(color, '#ffffff', 0.05), dark = mixc(color, '#4a2f9a', 0.22), lip = 0.045 + 0.03 * r;
    K.ghost(move(shape((a, b, c) => smax((hypot(a, c) - prof(clamp(b / h))) * h / hypot(h, r) * 0.9, -b, 0.04), [-r * 1.12, 0, -r * 1.12, r * 1.12, h, r * 1.12]), x, y, z));
    for (let k = 0; k < tiers; k++) {
      const t0 = k / tiers, t1 = min((k + 1.12) / tiers, 1), last = k === tiers - 1, dip = (u) => (k % 2 ? abs(sin(PI * u * n)) : abs(cos(PI * u * n))) ** 0.8 * 0.085 * (0.5 + r * 0.5) * (1 - t0 * 0.6);
      const P = (v, u, off = 0) => { const a = -u * 2 * PI, t = mix(t0, t1, v), rr = (last && v === 1 ? 0.012 : prof(t)) + (1 - v) * lip * (1 - t0 * 0.35) + off, yy = y + t * h - (1 - v) * dip(u) + 0.02; return [x + cos(a) * rr, yy, z + sin(a) * rr]; };
      K.surf((u, v) => P(v, u), nu, 1, (u, v) => mixc(light, dark, v), { closedU: true, about: [x, y - 0.2, z] });
      if (!k || r > 0.6) K.surf((u, v) => { const p = P(0, u, -lip * 1.6 * v); p[1] += v * 0.02; return p; }, nu, 1, dark, { closedU: true, up: -1 });
    }
    K.solo(move(torus(r * 0.88, 0.05), x, y - 0.03, z), TRIM, 0.05);
    if (fin) { K.bead([x, y + h + 0.06, z], 0.1 * fin, C.gold, { n: [0, 1, 0], seg: 10, rings: 6 }); K.bead([x, y + h + 0.2 * fin, z], [0.045, 0.045, 0.13 * fin], C.gold, { n: [0, 1, 0], seg: 7, rings: 4 }); }
  };
  const flag = (x, y, z, s, color) => { K.wire([[x, y, z], [x, y + 0.75 * s, z]], 0.026, C.gold, { seg: 1, sides: 6 }); const wave = (a) => 0.07 * sin(a * 7) * a / s; K.solo(move(shape((a, b, c) => { const u = a / (0.75 * s), e = max(-a, a - 0.75 * s), w = 0.24 * s * (1 - u * 0.25); return max(smax(abs(c - wave(a)) * 0.8 - 0.024, abs(b) - w, 0.03), e, (0.75 * s - a) * -1, (0.2 * s * (1 - abs(b) / w)) - (0.75 * s - a)); }, [0, -0.26 * s, -0.14, 0.78 * s, 0.26 * s, 0.14]), x, y + 0.5 * s, z), color, 0.036); };
  const win = (o, d, w, h, { up = [0, 1, 0], frame = TRIM } = {}) => { const p = K.hit(o, d); p.n = V.norm([p.n[0], 0, p.n[2]]); const b = [V.add(p.p, p.n, 0)][0], at = (f2, dep, color, cell, dy = 0) => { const n = p.n, a = V.cross(up, n); const R = h * 1.5 + 0.1; K.solo(shape((x, y, z) => { const q = [x - b[0], y - b[1] - dy, z - b[2]]; return smax(f2(V.dot(q, a), q[1]), abs(V.dot(q, n)) - dep, 0.025); }, [b[0] - R, b[1] - R, b[2] - R, b[0] + R, b[1] + R, b[2] + R]), color, cell); }; at(arch(w + 0.07, h + 0.07), 0.06, frame, 0.045); at(arch(w, h), 0.085, WARM, 0.04); K.wire([V.add([b[0], b[1] - h, b[2]], p.n, 0.09), V.add([b[0], b[1] + h, b[2]], p.n, 0.09)], 0.018, frame, { seg: 1, sides: 4 }); };
  const merlons = (r, y, x, z, n, off = 0, s = 1) => { for (let i = 0; i < n; i++) { const a = i * 2 * PI / n + off; K.add(move(rot(box(0.1 * s, 0.14 * s, 0.13 * s, 0.05), 0, -a, 0), x + cos(a) * r, y, z + sin(a) * r), stone, 0.02); } };

  // ---- ground and steps
  K.solo(move(shape((x, y, z) => smax(smax(hypot(max(abs(x) - 1.9, 0), z) - 1.62, abs(y) - 0.14, 0.12), -1, 0), [-3.55, -0.14, -1.65, 3.55, 0.14, 1.65]), 0, 0.12, 0), '#cfc4ee', 0.075);
  // ---- walls
  K.add(move(box(2.6, 0.95, 0.24, 0.08), 0, 1.1, 0.95), stone, 0).add(move(box(0.24, 0.95, 1.0, 0.08), 2.65, 1.1, 0), stone, 0).add(move(box(0.24, 0.95, 1.0, 0.08), -2.65, 1.1, 0), stone, 0).add(move(box(2.6, 0.95, 0.24, 0.08), 0, 1.1, -0.95), stone, 0);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.brick([s * (1.06 + i * 0.37), 2.08, 0.95], [0, 1, 0], 0.13, 0.22, 0.24, '#fff1da', 0.035, [0, 0, 1]);
  K.solo(move(uni(0, move(box(0.75, 0.05, 0.3, 0.05), -1.6, 0, 0), move(box(0.75, 0.05, 0.3, 0.05), 1.6, 0, 0)), 0, 1.86, 0.95), TRIM, 0.05);
  // ---- the keep and its towers
  K.add(cyl(0, -0.25, 1.06, 0, 4.15), stone, 0.02); K.add(cyl(-1.5, -0.35, 0.5, 0, 3.95), stone, 0.03); K.add(cyl(1.5, -0.4, 0.56, 0, 3.3), stone, 0.03);
  for (const s of [-1, 1]) K.add(cyl(s * 2.75, 0.9, 0.6, 0, 2.75), stone, 0.02);
  // gatehouse
  K.add(move(box(0.95, 1.25, 0.42, 0.09), 0, 1.35, 1.12), stone, 0.02);
  for (const s of [-1, 1]) K.add(cyl(s * 0.98, 1.24, 0.34, 0, 2.95), stone, 0.02);
  for (let i = -1; i <= 1; i++) K.brick([i * 0.4, 2.6, 1.34], [0, 1, 0], 0.14, 0.19, 0.26, '#fff1da', 0.035, [0, 0, 1]);
  // little hanging turret on the keep
  K.add(cyl(0.95, 0.52, 0.3, 3.5, 4.45), stone, 0.02).add(move(sq(sphere(0.31), 1, 1.2, 1), 0.95, 3.52, 0.52), stone, 0.03);
  // trims
  K.solo(move(torus(1.07, 0.06), 0, 3.45, -0.25), TRIM, 0.05); K.solo(uni(0, ...[-1, 1].map((s) => move(torus(0.61, 0.055), s * 2.75, 2.15, 0.9))), TRIM, 0.05); K.solo(move(torus(0.32, 0.04), 0.95, 3.58, 0.52), TRIM, 0.04);
  K.solo(move(box(0.64, 0.05, 0.1, 0.04), 0, 2.48, 1.52), TRIM, 0.045);
  // ---- roofs
  roof(0, 4.15, -0.25, 1.28, 2.15, PE, 5, 1.3); roof(-1.5, 3.95, -0.35, 0.68, 1.4, CO, 4); roof(1.5, 3.3, -0.4, 0.74, 1.45, CO, 4);
  for (const s of [-1, 1]) { roof(s * 2.75, 2.75, 0.9, 0.8, 1.45, s < 0 ? PE : PE, 4); roof(s * 0.98, 2.95, 1.24, 0.48, 1.05, CO, 4, 0.8); }
  roof(0.95, 4.45, 0.52, 0.42, 0.85, CO, 3, 0.7);
  flag(0, 6.42, -0.25, 0.8, CO); flag(-1.5, 5.45, -0.35, 0.75, C.butter); flag(2.75, 4.3, 0.9, 0.75, C.pink); flag(-2.75, 4.3, 0.9, 0.75, C.pink); flag(1.5, 4.85, -0.4, 0.7, C.butter);
  // ---- door
  const D = (f2, z0, dep, c, cell) => K.solo(move(shape((x, y, z) => smax(f2(x, y), abs(z) - dep, 0.03), [-0.85, -0.95, -dep, 0.85, 0.95, dep]), 0, 1.05, z0), c, cell);
  D(arch(0.62, 0.86), 1.52, 0.1, PE, 0.045); D(arch(0.49, 0.75), 1.56, 0.115, '#b0683f', 0.04);
  for (const x of [-0.25, 0, 0.25]) K.wire([[x, 0.36, 1.675], [x, x ? 1.56 : 1.72, 1.675]], 0.016, '#7d4630', { seg: 1, sides: 4 });
  for (const y of [0.62, 1.2]) for (const s of [-1, 1]) K.wire([[s * 0.44, y, 1.68], [s * 0.1, y, 1.68]], 0.034, C.gold, { seg: 1, sides: 6 }); for (const s of [-1, 1]) K.bead([s * 0.085, 0.92, 1.7], 0.055, C.gold, { seg: 8 });
  K.solo(move(puffHeart(0.42, 0.5, 0.37), 0, 2.16, 1.54), C.straw, 0.035);
  for (const [r, y] of [[0.98, 0.07], [0.78, 0.2]]) K.solo(move(shape((x, yy, z) => smax(hypot(x, z) - r, abs(yy) - 0.08, 0.05), [-r, -0.08, 0, r, 0.08, r]), 0, y, 1.35), y > 0.1 ? '#fff4e0' : '#e6dcfa', 0.055);
  // ---- windows
  for (const s of [-1, 1]) { win([s * 2.75, 1.45, 9], [0, 0, -1], 0.14, 0.27); win([s * 2.75, 2.46, 9], [0, 0, -1], 0.1, 0.14); win([s * 9, 1.6, 0.75], [-s, 0, 0], 0.14, 0.27); win([s * 0.98, 2.35, 9], [0, 0, -1], 0.1, 0.2); win([s * 1.72, 1.25, 9], [0, 0, -1], 0.15, 0.28); }
  win([-0.28, 3.02, 9], [0, 0, -1], 0.15, 0.27); win([0.28, 3.02, 9], [0, 0, -1], 0.15, 0.27); win([0, 3.8, 9], [0, 0, -1], 0.12, 0.17); win([-1.5, 3.4, 9], [0, 0, -1], 0.13, 0.25); win([-1.5, 2.6, 9], [0, 0, -1], 0.12, 0.2); win([1.56, 2.75, 9], [0, 0, -1], 0.14, 0.26); win([0.98, 4.05, 9], [0, 0, -1], 0.09, 0.17);
  win([0, 3.0, -9], [0, 0, 1], 0.18, 0.32); win([-1.5, 3.2, -9], [0, 0, 1], 0.13, 0.25); win([1.5, 2.6, -9], [0, 0, 1], 0.13, 0.25);
  // ---- a few bricks showing through
  for (const [x, y, w] of [[-3.0, 1.0, 1], [-2.5, 1.95, 0.8], [-2.95, 1.86, 0.7], [2.45, 0.95, 1], [3.02, 1.84, 0.9], [2.5, 1.98, 0.7], [-1.95, 1.62, 0.8], [1.36, 1.62, 0.8], [-0.72, 1.95, 0.9], [0.66, 2.12, 0.9], [-0.95, 1.2, 0.8], [1.02, 1.52, 0.8], [-0.62, 3.3, 1], [0.62, 2.95, 0.9], [-0.55, 3.72, 0.8], [0.38, 3.64, 0.8], [1.78, 2.35, 0.9], [-1.72, 3.05, 0.9]]) { const h = K.hit([x, y, 9], [0, 0, -1]); K.brick(h.p, h.n, 0.14 * w, 0.075, 0.03, '#ffcc9c'); }
  // ---- green puffs at its feet
  const G = ramp3(0, 0.9, '#3fae62', C.leaf, '#8fe06c'); for (const [x, z, r] of [[-1.35, 1.42, 0.3], [-1.75, 1.38, 0.4], [-2.16, 1.5, 0.27], [1.4, 1.42, 0.32], [1.82, 1.38, 0.42], [2.2, 1.52, 0.28], [-3.35, 1.05, 0.3], [3.37, 1.0, 0.32], [-3.2, 0.3, 0.42], [3.2, 0.2, 0.44]]) { K.bead([x, 0.22 + r * 0.45, z], [r, r, r * 0.95], G, { n: [0, 1, 0], seg: 11, rings: 7 }); K.ghost(move(sphere(r * 0.96), x, 0.22 + r * 0.45, z)); }
  [[-1.6, 0.6, 1.85], [-1.95, 0.45, 1.82], [1.55, 0.55, 1.85], [1.95, 0.68, 1.82]].forEach(([x, y, z], i) => { const h = K.hit([x, y, 6], [0, 0, -1]); K.bead(h.p, 0.06, i % 2 ? C.pink : C.butter, { seg: 7, rings: 4 }); });
  return K;
};
function ramp3(y0, y1, ...cs) { return (x, y) => { const t = clamp((y - y0) / (y1 - y0)) * (cs.length - 1), i = min(Math.floor(t), cs.length - 2); return mixc(cs[i], cs[i + 1], t - i); }; }

// ---- bath time
royal.tub = () => {
  const K = kit({ cell: 0.062, tris: 6000, aoR: 0.45, ground: true }), L = 1.1;
  const Q = (x, z) => hypot(max(abs(x) - L, 0), z), R = (y) => { const t = clamp((y - 0.3) / 1.2); return 0.5 + 0.5 * sqrt(1 - (1 - t) ** 2) + 0.06 * smooth(0.75, 1, t); };
  const solid = (g) => (x, y, z) => smax((Q(x, z) - R(y) - g) * 0.82, 0.32 - g - y, 0.3), bb = [-2.2, 0.28, -1.1, 2.2, 1.5, 1.1];
  K.solo(shape((x, y, z) => smax(smax(solid(0)(x, y, z), -solid(-0.1)(x, y, z), 0.01), y - 1.5, 0.01), bb), C.pink, 0.06);
  K.solo(shape((x, y, z) => smax(smax(solid(-0.035)(x, y, z), -solid(-0.135)(x, y, z), 0.02), y - 1.5, 0.01), bb), '#fff8ea', 0.062);
  K.solo(shape((x, y, z) => hypot(Q(x, z) - 1.02, y - 1.5) - 0.1, [-2.24, 1.4, -1.14, 2.24, 1.6, 1.14]), '#fff8ea', 0.05);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * 1.2, z = b * 0.56; K.solo(uni(0.05, tube([[x, 0.56, z], [x + a * 0.2, 0.42, z + b * 0.16], [x + a * 0.2, 0.2, z + b * 0.16], [x + a * 0.26, 0.12, z + b * 0.22]], (t) => 0.17 - 0.09 * sin(PI * min(t * 1.15, 1)), 7), move(sq(sphere(0.15), 1, 0.75, 1), x + a * 0.28, 0.113, z + b * 0.24), ...[-0.5, 0.5].map((o) => move(sphere(0.07), x + a * (0.4 - o * b * a * 0.16), 0.07, z + b * (0.36 + o * b * a * 0.16)))), C.gold, 0.04); }
  const base = shape((x, y, z) => solid(0)(x, y, z), bb);
  for (const s of [1, -1]) [[0, 0.98, 0.46], [-0.95, 1.02, 0.34], [0.95, 1.02, 0.34]].forEach(([x, y, r], i) => decal(K, base, K.hit([x, y, s * 5], [0, 0, -s]), (a, b) => heart2(r)(a, b) - 0.02, r, C.white, { g: 0.03, cell: 0.034 }));
  // gold tap at the +x end
  K.wire([[2.12, 1.55, 0], [2.14, 1.86, 0], [2.0, 2.04, 0], [1.8, 2.0, 0], [1.74, 1.84, 0]], (t) => 0.075 + 0.012 * t, C.gold, { seg: 12, sides: 10 }); K.solo(move(cone(0.05, 0.14, 0.12, 0.03), 2.12, 1.63, 0), C.gold, 0.04);
  for (const s of [1, -1]) { K.wire([[2.1, 1.58, s * 0.28], [2.1, 1.74, s * 0.28]], 0.05, C.gold, { seg: 1, sides: 8 }); K.bead([2.1, 1.82, s * 0.28], [0.1, 0.1, 0.075], s > 0 ? C.coral : C.sky, { n: [0, 1, 0], seg: 12, rings: 6 }); }
  return K;
};
royal.soap = () => { const K = kit({ cell: 0.02, tris: 1500 }); const b = box(0.3, 0.115, 0.2, 0.095); K.solo(b, C.mint, 0.022); decal(K, b, { p: [0, 0.115, 0], n: [0, 1, 0] }, (x, y) => heart2(0.17)(x, y) - 0.01, 0.2, '#c8f7e1', { g: 0.016, up: [0, 0, -1] });
  [[-0.2, 0.17, 0.1, 0.075], [-0.1, 0.16, 0.16, 0.05], [-0.26, 0.13, 0.02, 0.05], [0.22, 0.14, -0.1, 0.06], [0.27, 0.13, 0.0, 0.04], [0.24, 0.02, 0.17, 0.055], [0.15, -0.03, 0.2, 0.035]].forEach(([x, y, z, r], i) => { K.bead([x, y, z], r, i % 2 ? '#d7f3ff' : '#f3fbff', { seg: 12, rings: 7 }); K.bead([x - r * 0.45, y + r * 0.55, z + r * 0.62], [r * 0.2, r * 0.2, r * 0.1], C.white, { n: [-0.45, 0.55, 0.62], seg: 6, rings: 3 }); }); return K; };
royal.bomb = () => { const K = kit({ cell: 0.018, tris: 1400, ao: 0.5, aoR: 0.06 }), W = C.white, s = sphere(0.232); K.add(bump(s, (x, y, z) => { const q = hypot(x, y), a = atan2(y, x); return z > 0 ? 0 : 0.016 * smooth(-0.3, 0.6, cos(a * 3 + q * 22)) * smooth(0.0, 0.05, q) * smooth(0, 0.08, -z); }, 0.02), W, 0); decal(K, s, { p: [0, 0, 0.232], n: [0, 0, 1] }, (x, y) => star2(0.15, 5, 0.55)(x, y) - 0.016, 0.2, W, { g: 0.024 }); K.solo(both(shell(sphere(0.236), 0.014), shape((x, y, z) => abs(z + 0.02) - 0.02, [-1, -1, -0.04, 1, 1, 0.0]), 0.01), W, 0.016); return K; };
royal.sponge = () => { const K = kit({ cell: 0.02, tris: 1800 }); const b = move(box(0.32, 0.1, 0.21, 0.06), 0, 0.045, 0); K.on('y').add(b, C.butter, 0); const R = rnd(5); for (let i = 0; i < 26; i++) { const f = i % 3, x = (R() - 0.5) * 0.54, z = (R() - 0.5) * 0.34, y = 0.0 + R() * 0.1, r = 0.022 + R() * 0.026; K.carve(move(sphere(r), ...(f === 0 ? [x, 0.152, z] : f === 1 ? [x, y, (i % 2 ? 1 : -1) * 0.215] : [(i % 2 ? 1 : -1) * 0.325, y, z])), 0.01, '#f0ac34'); } K.solo(move(bump(box(0.325, 0.05, 0.215, 0.04), (x, y, z) => 0.006 * sin(x * 60) * sin(z * 60), 0.01), 0, -0.095, 0), C.pink, 0.022); return K; };
royal.shower = () => { const K = kit({ cell: 0.026, tris: 2200 }); K.wire([[0, 0, 0], [0, -0.18, 0], [0, -0.34, 0]], 0.075, C.gold, { seg: 2, sides: 12 }); K.solo(move(cone(0.045, 0.14, 0.11, 0.035), 0, -0.05, 0), C.gold, 0.025); K.solo(move(sphere(0.12), 0, -0.36, 0), C.gold2, 0.024);
  K.solo(move(shape((x, y, z) => smax((hypot(x, z) - 0.12 - 0.36 * smooth(0.14, -0.14, y)) * 0.75, abs(y) - 0.15, 0.06), [-0.5, -0.15, -0.5, 0.5, 0.15, 0.5]), 0, -0.56, 0), C.gold, 0.028); K.solo(move(torus(0.455, 0.06), 0, -0.69, 0), C.gold, 0.026); K.solo(move(cone(0.04, 0.41, 0.41, 0.03), 0, -0.71, 0), C.cream, 0.03);
  for (const [n, r] of [[1, 0], [6, 0.15], [11, 0.3]]) for (let i = 0; i < n; i++) { const a = i * 2 * PI / n; K.bead([cos(a) * r, -0.745, sin(a) * r], [0.034, 0.034, 0.028], C.turq, { n: [0, -1, 0], seg: 7, rings: 4 }); } return K; };

// ---- show time
royal.stage = () => {
  const K = kit({ cell: 0.08, tris: 5000, aoR: 0.5 }); K.ghost(uni(0, move(cone(0.22, 6.07, 6.07, 0.06), 0, 0.22, 0), move(cone(0.22, 5.07, 5.07, 0.06), 0, 0.67, 0)));
  const S = 72, flat = (r1, r0, y, c) => K.surf((u, v) => { const a = -u * 2 * PI, r = mix(r1, r0, v); return [cos(a) * r, y, sin(a) * r]; }, S, 1, c, { closedU: true, up: 1 }), side = (r, y0, y1, c) => K.turn([[r, y0], [r, y0 + 0.02], [r + 0.02, (y0 + y1) / 2], [r, y1]], c, S), lip = (r, y, c) => K.turn([[r - 0.02, y - 0.15], [r + 0.07, y - 0.12], [r + 0.09, y - 0.06], [r + 0.05, y - 0.008], [r - 0.1, y], [r - 0.14, y]], c, S);
  side(6.1, 0, 0.32, C.coral); lip(6.1, 0.45, '#fff2da'); flat(5.96, 5.05, 0.45, '#ffe6bd'); side(5.1, 0.45, 0.77, C.coral); lip(5.1, 0.9, '#fff2da');
  flat(4.96, 4.5, 0.9, '#ffe6bd'); flat(4.52, 4.16, 0.92, '#ff7fb0'); flat(4.5, 3.2, 0.9, '#ffe6bd'); flat(3.2, 0.6, 0.9, '#ffe6bd');
  for (let i = 0; i < 44; i++) { const a = i * 2 * PI / 44; K.bead([cos(a) * 6.11, 0.17, sin(a) * 6.11], [0.09, 0.09, 0.07], C.gold, { n: [cos(a), 0, sin(a)], seg: 7, rings: 4 }); } for (let i = 0; i < 36; i++) { const a = i * 2 * PI / 36; K.bead([cos(a) * 5.11, 0.62, sin(a) * 5.11], [0.09, 0.09, 0.07], C.gold, { n: [cos(a), 0, sin(a)], seg: 7, rings: 4 }); }
  const star = (R, q) => { const P = []; for (let i = 0; i < 5; i++) for (const [a, r] of [[-0.11, 0.93], [0, 1], [0.11, 0.93], [PI / 5, q]]) { const h = i * 2 * PI / 5 + a + PI / 2; P.push([cos(h) * r * R, sin(h) * r * R]); } return P; };
  K.tile(star(2.75, 0.56), 0.895, 0.93, '#ffd24a'); K.tile(star(1.75, 0.56), 0.93, 0.95, '#ffe68a');
  return K;
};
royal.shellback = () => {
  const K = kit({ cell: 0.1, tris: 8000, aoR: 0.5, ao: 0.3 }), N = 11, A = 1.72, O = [0, 0.75];
  const rib = (u) => { const w = u * N; return Math.sqrt(abs(sin(PI * w)) + 0.02); };
  const Rad = (u) => { const ph = (u - 0.5) * 2; return (6.1 - 0.35 * Math.pow(abs(ph), 3) + 0.0) * (0.945 + 0.065 * rib(u)); };
  const pt = (off) => (u, v) => { const ph = (u - 0.5) * 2 * A, vv = 0.07 + 0.93 * v, r = Rad(u) * vv, q = vv * vv; return [sin(ph) * r, max(O[1] + cos(ph) * r, 0.0), -1.5 + 2.2 * q + (0.42 * vv * (rib(u) - 0.5)) + off - 0.35 * smooth(0.93, 1, vv) * 0]; };
  const col = (u, v) => { const t = smooth(0.1, 1.05, v); const c = t < 0.5 ? mixc('#ff6fae', '#ff9ecb', t * 2) : mixc('#ff9ecb', '#ffd96a', t * 2 - 1); return mixc(c, '#ffffff', 0.18 * max(0, rib(u) - 0.55) * 2); };
  K.surf(pt(0), N * 8, 10, col); K.surf(pt(-0.2), N * 6, 4, (u, v) => mixc('#e86fa6', '#ff9ecb', v)); { const b = K.raw.at(-1); for (let i = 0; i < b.N.length; i++) b.N[i] *= -1; }
  const rim = []; for (let i = 0; i <= N * 8; i++) rim.push(pt(-0.08)(i / (N * 8), 1)); K.wire(rim, 0.13, C.cream, { seg: N * 7, sides: 6 });
  for (let i = 0; i < N; i++) { const q = pt(-0.02)(i / N, 1); if (i) { K.bead(q, 0.24, '#fff0a0', { seg: 10, rings: 6 }); K.bead(V.add(q, [0, 0, -0.1]), [0.3, 0.3, 0.14], C.gold, { seg: 10, rings: 5 }); } }
  // a string of pearls along the foot, so it sits on the boards
  for (let i = 0; i < 8; i++) { const t = i / 7, r = mix(0.46, 0.27, t), p = pt(0.12)(0, mix(0.36, 0.95, t)); for (const s of [-1, 1]) K.bead([s * abs(p[0]), r * 0.92, p[2] + r * 0.5], r, i % 2 ? '#ffe08a' : '#ffb3d2', { seg: 11, rings: 7 }); }
  K.solo(uni(0.1, limb([-1.7, 0.42, -1.2], [1.7, 0.42, -1.2], 0.42, 0.42), move(sq(sphere(0.85), 1.1, 0.72, 0.6), 0, 0.66, -1.15)), C.pink, 0.1); for (const s of [-1, 1]) { K.solo(move(sphere(0.5), s * 1.85, 0.48, -1.1), '#ffe08a', 0.09); }
  K.solo(move(puffHeart(0.95, 0.6, 0.38), 0, 0.72, -0.55), C.coral, 0.07);
  return K;
};
royal.drum = () => {
  const K = kit({ cell: 0.045, tris: 3200, aoR: 0.25, ground: true }); K.solo(move(shape((x, y, z) => smax(hypot(x, z) - 0.6 - 0.035 * cos(y * 3), abs(y) - 0.45, 0.04), [-0.65, -0.45, -0.65, 0.65, 0.45, 0.65]), 0, 0.5, 0), C.straw, 0.045);
  for (const y of [0.1, 0.9]) K.solo(move(shape((x, yy, z) => hypot(max(abs(hypot(x, z) - 0.62) - 0.015, 0), max(abs(yy) - 0.045, 0)) - 0.045, [-0.69, -0.1, -0.69, 0.69, 0.1, 0.69]), 0, y, 0), C.gold, 0.034);
  K.solo(move(bump(cone(0.05, 0.59, 0.585, 0.04), (x, y, z) => 0.012 * (1 - hypot(x, z) / 0.6), 0.02), 0, 0.945, 0), '#fff8ea', 0.04);
  const n = 8, P = []; for (let i = 0; i < n * 2; i++) { const a = i * PI / n; P.push([cos(a) * 0.66, i % 2 ? 0.79 : 0.21, sin(a) * 0.66]); }
  for (let i = 0; i < n * 2; i++) { const a = P[i], b = P[(i + 1) % (n * 2)], m = [(a[0] + b[0]) / 2 * 1.03, 0.5, (a[2] + b[2]) / 2 * 1.03]; K.wire([a, m, b], 0.026, C.gold, { seg: 2, sides: 6 }); K.bead([a[0] * 1.015, a[1], a[2] * 1.015], 0.052, i % 2 ? '#fff8ea' : C.gold2, { seg: 8, rings: 5 }); } return K;
};
royal.trumpet = () => {
  const K = kit({ cell: 0.022, tris: 4200, aoR: 0.18 }), Y = 0.16, Rb = (x) => 0.042 + 0.25 * Math.pow(clamp((x - 0.3) / 0.6), 2.6);
  K.ghost(shape((x, y, z) => { const q = hypot(y - Y, z); return smax((x > 0.45 ? abs(q - Rb(x) + 0.012) - 0.014 : q - Rb(x)) * 0.72, abs(x - 0.08) - 0.82, 0.012); }, [-0.74, Y - 0.3, -0.3, 0.9, Y + 0.3, 0.3]));
  const horn = (x0, x1, g) => (u, v) => { const x = mix(x0, x1, v), r = Rb(x) - g, a = u * 2 * PI; return [x, Y + sin(a) * r, cos(a) * r]; };
  K.surf(horn(-0.74, 0.34, 0), 14, 1, C.gold, { closedU: true, flip: true }); K.surf(horn(0.34, 0.905, 0), 26, 12, C.gold, { closedU: true, flip: true }); K.surf(horn(0.42, 0.905, 0.014), 26, 9, (u, v) => mixc('#d9822b', C.gold2, smooth(0, 0.9, v)), { closedU: true });
  K.solo(move(rot(torus(0.288, 0.03), 0, 0, PI / 2), 0.9, Y, 0), C.gold, 0.02);
  K.solo(uni(0.02, move(rot(cone(0.055, 0.085, 0.045, 0.02), 0, 0, -PI / 2 + PI), -0.83, Y, 0), limb([-0.8, Y, 0], [-0.7, Y, 0], 0.034, 0.042)), C.gold2, 0.016);
  for (const [x, r] of [[-0.62, 0.066], [-0.42, 0.06], [0.36, 0.068]]) K.solo(move(sq(sphere(r), 0.62, 1.12, 1.12), x, Y, 0), C.gold2, 0.016);
  // the second run of tube, tucked below
  K.wire([[0.28, Y, 0], [0.42, Y - 0.05, 0.0], [0.4, Y - 0.12, 0], [0.22, Y - 0.13, 0], [-0.1, Y - 0.13, 0], [-0.42, Y - 0.13, 0], [-0.58, Y - 0.11, 0], [-0.58, Y - 0.03, 0], [-0.48, Y, 0]], 0.033, C.gold, { seg: 22, sides: 9 });
  // banner
  const bz = (x, y) => 0.022 * sin(x * 11 + y * 5) * smooth(0, -0.25, y), ban = (g, w, h) => shape((x, y, z) => { const a = abs(x) - w, b = max(y, -h - y + 0.0 + 0.14 * (abs(x) / w) * -1 + 0.14 - 0.0), e = abs(z - bz(x, y)) - 0.016 - g; return smax(smax(a, b, 0.03), e * 0.9, 0.014); }, [-w, -h - 0.02, -0.07, w, 0, 0.07]);
  K.solo(move(ban(0, 0.3, 0.6), -0.08, Y - 0.14, 0), C.gold, 0.02); K.solo(move(ban(0.008, 0.262, 0.545), -0.08, Y - 0.14, 0), C.coral, 0.02);
  for (const s of [1, -1]) K.solo(move(sq(puffHeart(0.25, 1, 0.37), 1, 1, 0.22), -0.08, Y - 0.33, s * 0.024), C.cream, 0.016);
  for (const s of [-1, 1]) K.bead([-0.08 + s * 0.285, Y - 0.755, 0], 0.036, C.gold2, { seg: 8 });
  return K;
};
royal.spot = () => {
  const K = kit({ cell: 0.03, tris: 2000 }); K.solo(shape((x, y, z) => smax((hypot(x, z) - 0.2 - 0.09 * smooth(0.2, -0.3, y)) * 0.9, abs(y) - 0.28, 0.08), [-0.32, -0.28, -0.32, 0.32, 0.28, 0.32]), C.peri, 0.032); K.solo(move(torus(0.285, 0.045), 0, -0.27, 0), C.gold, 0.026); K.solo(move(sq(sphere(0.26), 1, 0.35, 1), 0, -0.26, 0), '#fff3b0', 0.03);
  for (let i = 0; i < 4; i++) K.solo(rot(move(rot(box(0.2, 0.15, 0.02, 0.018), -0.5, 0, 0), 0, -0.42, 0.36), 0, i * PI / 2, 0), '#5a4b96', 0.026);
  for (const y of [0.05, 0.14]) K.solo(move(torus(0.22, 0.02), 0, y, 0), '#5f6bd8', 0.018); K.bead([0, 0.28, 0], [0.09, 0.09, 0.06], C.gold, { n: [0, 1, 0] });
  K.wire([[-0.34, 0, 0], [-0.36, 0.2, 0], [-0.24, 0.42, 0], [0, 0.48, 0], [0.24, 0.42, 0], [0.36, 0.2, 0], [0.34, 0, 0]], 0.034, C.gold, { seg: 18, sides: 8 }); for (const s of [-1, 1]) K.bead([s * 0.33, 0, 0], [0.075, 0.075, 0.06], C.coral, { n: [s, 0, 0] }); K.wire([[0, 0.48, 0], [0, 0.62, 0]], 0.045, C.gold2, { seg: 1, sides: 8 }); return K;
};
// ---- bed time
royal.bed = () => {
  const K = kit({ cell: 0.05, tris: 4000, aoR: 0.35, ground: true });
  K.solo(move(box(1.2, 0.13, 0.78, 0.07), 0, 0.3, 0), C.peri, 0.05); K.solo(move(box(1.18, 0.14, 0.74, 0.11), 0.02, 0.46, 0), '#fff8ea', 0.05);
  const head = (s, h, c, x, cell) => K.solo(move(rot(extrude((x, y) => heart2(s)(x, y) - 0.06, h, s, 0.05), 0, PI / 2, 0), x, 1.02, 0), c, cell); head(1.36, 0.085, C.peri, -1.2, 0.05); head(1.02, 0.115, C.pink, -1.2, 0.045);
  K.solo(move(box(0.07, 0.42, 0.6, 0.06), -1.2, 0.45, 0), C.peri, 0.05); for (const s of [-1, 1]) { K.solo(move(cone(0.4, 0.085, 0.07, 0.03), -1.2, 0.4, s * 0.74), '#fff8ea', 0.04); K.bead([-1.2, 0.88, s * 0.74], 0.115, C.gold, { seg: 12, rings: 7 }); K.solo(move(cone(0.36, 0.085, 0.07, 0.03), 1.2, 0.36, s * 0.74), '#fff8ea', 0.04); K.bead([1.2, 0.8, s * 0.74], 0.115, C.gold, { seg: 12, rings: 7 }); }
  K.solo(move(rot(extrude((z, y) => smax(abs(z) - 0.68, abs(y) - 0.2 - 0.12 * cos(z * 2.2), 0.06), 0.06, 0.72, 0.05), 0, PI / 2, 0), 1.2, 0.42, 0), C.peri, 0.045); K.bead([1.27, 0.5, 0], [0.12, 0.12, 0.05], C.gold, { n: [1, 0, 0], seg: 12 });
  const q = (x, z) => { return 0.022 * (1 - Math.exp(-((sin((x + z) * 7) / 0.28) ** 2))) * (1 - Math.exp(-((sin((x - z) * 7) / 0.28) ** 2))); };
  K.solo(bump(move(box(0.8, 0.16, 0.79, 0.12), 0.3, 0.465, 0), (x, y, z) => q(x, z), 0.03), '#a9b4ff', 0.042); K.solo(move(box(0.13, 0.172, 0.805, 0.1), -0.48, 0.47, 0), '#fffaf0', 0.045);
  return K;
};
royal.pillow = () => { const K = kit({ cell: 0.03, tris: 1100 }), g = (x, z) => max(0, 1 - (x / 0.42) ** 2) * max(0, 1 - (z / 0.28) ** 2); K.solo(shape((x, y, z) => (smax(smax(abs(x) - 0.4 + 0.05 * (1 - (z / 0.28) ** 2), abs(z) - 0.27 + 0.03 * (1 - (x / 0.42) ** 2), 0.06), abs(y) - 0.02 - 0.12 * sqrt(g(x, z)), 0.05)) * 0.7, [-0.44, -0.16, -0.3, 0.44, 0.16, 0.3]), '#fffaf0', 0.028); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.bead([a * 0.375, 0, b * 0.245], 0.042, C.pink, { seg: 8 }); for (const s of [1, -1]) K.solo(move(rot(sq(puffHeart(0.24, 1, 0.37), 1, 1, 0.3), -PI / 2, 0, 0), 0, s * 0.125, 0), C.pink, 0.02); return K; };
royal.lantern = () => { const K = kit({ cell: 0.026, tris: 1800 }); K.ghost(move(sq(sphere(0.25), 1, 0.86, 1), 0, -0.34, 0)); K.surf((u, v) => { const t = PI * (0.1 + 0.8 * v), r = 0.255 * Math.pow(sin(t), 0.75) + 0.016 * abs(sin(PI * 7 * v)), a = u * 2 * PI; return [cos(a) * r, -0.34 - cos(t) * 0.225, sin(a) * r]; }, 24, 28, (u, v) => mixc('#ffe9a8', '#ffc861', abs(v - 0.5) * 1.8), { closedU: true, about: [0, -0.34, 0] }); for (const [y, a, b] of [[-0.12, 0.13, 0.09], [-0.555, 0.09, 0.12]]) K.solo(move(cone(0.032, a, b, 0.02), 0, y, 0), C.gold, 0.02); K.solo(move(rot(torus(0.038, 0.014), PI / 2, 0, 0), 0, -0.045, 0), C.gold2, 0.011); K.wire([[0, -0.57, 0], [0, -0.63, 0]], (t) => 0.02 + t * 0.018, C.coral, { seg: 2, sides: 8 }); const b = move(sq(sphere(0.268), 1, 0.9, 1), 0, -0.34, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 2; decal(K, b, K.hit([cos(a) * 2, -0.34, sin(a) * 2], [-cos(a), 0, -sin(a)]), (x, y) => star2(0.1, 5, 0.52)(x, y) - 0.014, 0.13, '#fffbe6', { g: 0.016, cell: 0.016 }); } return K; };
royal.teddy = () => {
  const K = kit({ cell: 0.02, tris: 2800, ground: true }), c = '#c9b3f5';
  const head = move(sq(sphere(0.155), 1.12, 0.98, 0.98), 0, 0.395, 0.01);
  K.add(uni(0.03, move(sq(sphere(0.15), 1, 1.08, 0.92), 0, 0.155, 0)), c, 0).add(head, c, 0.02);
  for (const s of [1, -1]) { K.add(limb([s * 0.11, 0.23, 0.02], [s * 0.2, 0.13, 0.08], 0.05, 0.056), c, 0.02).add(limb([s * 0.08, 0.06, 0.06], [s * 0.145, 0.06, 0.18], 0.062, 0.066), c, 0.02).add(move(sq(sphere(0.052), 1, 1, 0.7), s * 0.125, 0.525, 0), c, 0.02); K.bead([s * 0.127, 0.527, 0.03], [0.03, 0.03, 0.014], C.pink, { n: [s * 0.2, 0.1, 1] }); K.bead([s * 0.153, 0.062, 0.236], [0.04, 0.044, 0.018], C.pink, { n: [s * 0.3, 0, 1], seg: 10 }); }
  K.solo(move(sq(sphere(0.1), 1, 1.05, 0.5), 0, 0.15, 0.1), C.cream, 0.018); K.solo(move(sq(sphere(0.078), 1.1, 0.75, 0.7), 0, 0.355, 0.125), C.cream, 0.016);
  candy(K, [[0, 0.52, 0.04], [0, 0.585, 0.06], [0, 0.655, 0.08]], (t) => 0.042 * (1 - t * 0.8), 4, [C.gold, '#ffe08a'], { cell: 0.01, sub: 2, bulge: 0.12, groove: 0.004 });
  for (const [x, y, z, col] of [[0.0, 0.55, -0.05, C.pink], [0.03, 0.5, -0.12, C.coral], [0.0, 0.42, -0.16, C.butter], [-0.05, 0.54, 0.05, C.pink], [0.05, 0.54, 0.045, C.coral]]) K.solo(move(sphere(0.042), x, y, z), col, 0.015);
  K.bead([0, 0.385, 0.18], [0.02, 0.015, 0.012], C.ink, { seg: 8 }); K.face({ o: [0, 0.4, 0], w: 0.075, y: 0.02, e: 0.024, smile: 0.026, smileY: -0.045, cheek: 0.022, cheekX: 0.118, cheekY: -0.03, line: 0.2 });
  return K;
};
