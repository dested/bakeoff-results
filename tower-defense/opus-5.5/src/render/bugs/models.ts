// The creatures. Rest pose faces +x, feet at y = 0, sizes in world units.
import * as THREE from 'three';
import type { EnemyKind } from '../../sim/kinds';
import { Geo, hx, mixc, mul, sstep, lerp, rng, PAT, RIG, type Skin, type V3, type RGB } from './geo';
import type { RigParams } from './shader';

export interface Model { body: Geo; wings?: Geo; rig: RigParams; tint?: RGB }
type Leg = NonNullable<RigParams['legs']>[number];
const TAU = Math.PI * 2;
const M = (px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new THREE.Vector3(s, s, s));
const flip = (p: number[], s: number): V3 => [p[0], p[1], p[2] * s];
const both = (f: (s: 1 | -1, i: 0 | 1) => void) => { f(1, 0); f(-1, 1); };

interface LegStyle { r: [number, number, number, number]; nv: number; fem?: number; col: RGB; col2?: RGB; col3?: RGB; rough?: number; coat?: number; pat?: number; fuzz?: number; spines?: number; nu?: number; metal?: number }
/** One jointed leg, mirrored. Segments overlap at the joints and are posed rigidly by the IK in the shader. */
function legPair(g: Geo, legs: Leg[], H: number[], K: number[], A: number[], F: number[], ph: number, st: LegStyle) {
  both((s, si) => {
    const i = legs.length, h = flip(H, s), k = flip(K, s), a = flip(A, s), f = flip(F, s);
    legs.push({ H: [...h], K: [...k], A: [...a], F: [...f], ph: ph + si * 0.5 });
    const seg = (p: V3, q: V3, r: number[], sg: number, col: RGB, n: number) => {
      const pts = r.map((rr, j) => { const t = j / (r.length - 1); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), rr]; });
      g.tube(pts, n, { col, rough: st.rough ?? 0.35, coat: st.coat ?? 0.6, metal: st.metal ?? 0, fuzz: st.fuzz ?? 0, pat: st.pat ?? 0, rig: [RIG.leg, i, sg] });
    };
    const [r0, r1, r2, r3] = st.r, fm = st.fem ?? 1.15;
    seg(h, k, [r0 * 0.8, r0 * fm, (r0 + r1) / 2 * fm, fm === 1 ? r1 : r1 * 0.85], 0, st.col, st.nv);
    seg(k, a, [r1 * 1.0, r1 * 0.95, r2 * 1.12], 1, st.col2 ?? st.col, st.nv);
    seg(a, f, [r2, r3], 2, st.col3 ?? st.col2 ?? st.col, Math.max(3, st.nv - 1));
    if (st.spines) {
      const d = new THREE.Vector3(a[0] - k[0], a[1] - k[1], a[2] - k[2]), L = d.length(); d.normalize();
      const side = new THREE.Vector3(0, 1, 0).cross(d).normalize();
      for (let n = 0; n < st.spines; n++) {
        const t = 0.15 + 0.8 * n / st.spines, sg = n % 2 ? 1 : -1, b = new THREE.Vector3(k[0], k[1], k[2]).addScaledVector(d, L * t);
        const e = b.clone().addScaledVector(side, sg * r1 * 2.6).addScaledVector(d, r1 * 1.6);
        g.tube([[b.x, b.y, b.z, r1 * 0.35], [e.x, e.y, e.z, 0]], 3, { col: mul(st.col, 0.6), rough: 0.4, rig: [RIG.leg, i, 1] });
      }
    }
  });
}
/** Antenna or other feeler, mirrored; swings about its first point. */
function feeler(g: Geo, pts: number[][], nv: number, s: Omit<Skin, 'rig' | 'uv'>, t0 = 0, idx = 0) {
  both(sd => {
    const q = pts.map(p => [p[0], p[1], p[2] * sd, p[3]]); const L = pts.length - 1;
    const a = new THREE.Vector3(q[0][0], q[0][1], q[0][2]); let R = 0; for (const p of q) R = Math.max(R, a.distanceTo(new THREE.Vector3(p[0], p[1], p[2])));
    g.tube(q, nv, { ...s, uv: [a.x, a.y, a.z], rig: (_u, _a, p) => [RIG.feeler, sd * (1 + idx), lerp(t0, 1, Math.min(1, a.distanceTo(new THREE.Vector3(p[0], p[1], p[2])) / R))] }, 0);
  });
  return L_(pts);
}
const L_ = (p: number[][]) => p.length;

const TRIPOD = [0, 0.5, 0.0];

// ------------------------------------------------------------------ ant
function ant(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const red = hx('#84331a'), dark = hx('#431a10'), leg = hx('#64261a');
  const shell = { rough: 0.34, coat: 0.75 };
  g.loft([[-0.25, 0.088, 0, 0, 0], [-0.235, 0.09, 0, 0.026, 0.024, 0.02], [-0.19, 0.1, 0, 0.058, 0.052, 0.046], [-0.135, 0.108, 0, 0.069, 0.06, 0.054], [-0.085, 0.105, 0, 0.056, 0.048, 0.045], [-0.05, 0.095, 0, 0.026, 0.022, 0.022], [-0.04, 0.09, 0, 0, 0, 0]], 11, 12,
    { col: (u) => mixc(dark, hx('#5e2414'), sstep(0.7, 1, u)), ...shell, rough: 0.26, coat: 1, pat: PAT.bands, uv: (u, a) => [u, a, 5] });
  g.loft([[-0.052, 0.088, 0, 0.012, 0.012], [-0.034, 0.098, 0, 0.02, 0.032, 0.014], [-0.014, 0.088, 0, 0.011, 0.011]], 4, 6, { col: red, ...shell }); // petiole
  g.loft([[-0.022, 0.092, 0, 0, 0], [0.0, 0.096, 0, 0.023, 0.02], [0.03, 0.104, 0, 0.031, 0.028, 0.026], [0.062, 0.112, 0, 0.036, 0.034, 0.03], [0.095, 0.112, 0, 0.026, 0.024, 0.022], [0.118, 0.11, 0, 0, 0]], 8, 9, { col: red, ...shell });
  g.loft([[0.104, 0.112, 0, 0, 0], [0.116, 0.113, 0, 0.04, 0.028], [0.15, 0.113, 0, 0.058, 0.042, 0.036], [0.19, 0.105, 0, 0.052, 0.036, 0.033], [0.222, 0.094, 0, 0.032, 0.022, 0.02], [0.238, 0.088, 0, 0, 0]], 8, 10, { col: u => mixc(red, hx('#5e1f0f'), u), ...shell });
  both(s => {
    g.loft([[0.212, 0.088, 0.024 * s, 0.011, 0.007], [0.245, 0.083, 0.026 * s, 0.009, 0.006], [0.262, 0.08, 0.004 * s, 0, 0]], 0, 4, { col: dark, rough: 0.3, coat: 0.6 }, { framed: true });
    g.ell([0.168, 0.12, 0.047 * s], [0.014, 0.012, 0.011], 4, 6, { col: hx('#050304'), rough: 0.12, coat: 1 });
  });
  feeler(g, [[0.2, 0.112, 0.02, 0.0065], [0.238, 0.15, 0.075, 0.006], [0.285, 0.132, 0.1, 0.0062], [0.335, 0.1, 0.112, 0.0075], [0.35, 0.09, 0.112, 0]], 4, { col: leg, rough: 0.4, coat: 0.4 });
  const st: LegStyle = { r: [0.0135, 0.0095, 0.0065, 0.004], nv: 5, col: leg, col2: mul(leg, 0.85), col3: mul(leg, 0.8) };
  legPair(g, legs, [0.082, 0.092, 0.022], [0.135, 0.155, 0.098], [0.19, 0.03, 0.15], [0.225, 0.004, 0.17], TRIPOD[0], st);
  legPair(g, legs, [0.045, 0.088, 0.024], [0.045, 0.16, 0.115], [0.03, 0.03, 0.19], [0.028, 0.004, 0.225], TRIPOD[1], st);
  legPair(g, legs, [0.01, 0.086, 0.02], [-0.065, 0.16, 0.1], [-0.15, 0.03, 0.17], [-0.19, 0.004, 0.195], TRIPOD[2], st);
  return { body: g, rig: { legs, stride: 0.26, duty: 0.6, lift: 0.035, bob: 0.005, roll: 0.03, yaw: 0.05, feel: [0.35, 0.25, 7], head: [0.1, 0.11, 0.18, 0.08, 0.03] } };
}

// ------------------------------------------------------------------ mite
function mite(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const c = hx('#e9cdb4'), pk = hx('#d29a86');
  g.loft([[-0.088, 0.05, 0, 0, 0], [-0.074, 0.052, 0, 0.045, 0.036, 0.028], [-0.022, 0.06, 0, 0.073, 0.056, 0.038], [0.032, 0.054, 0, 0.058, 0.042, 0.03], [0.066, 0.045, 0, 0.027, 0.02, 0.016], [0.086, 0.04, 0, 0, 0]], 8, 12, { col: (u, a) => mixc(mixc(c, pk, sstep(0.62, 1, u)), hx('#a8654e'), 0.65 * sstep(0.42, 0.12, Math.abs(u - 0.4) * 2.0 + Math.abs(a) * 0.9)), rough: 0.3, coat: 0.8, fuzz: 0.2 });
  const L = (H: number[], F: number[], ph: number) => both((s, si) => {
    const i = legs.length, h = flip(H, s), f = flip(F, s); legs.push({ H: [...h], K: [lerp(h[0], f[0], 0.5), 0.1, lerp(h[2], f[2], 0.5)], A: [f[0], f[1] + 0.02, f[2]], F: [...f], ph: ph + si * 0.5 });
    g.loft([[...h, 0.009, 0.009], [lerp(h[0], f[0], 0.55), lerp(h[1], f[1], 0.25), lerp(h[2], f[2], 0.55), 0.008, 0.008], [...f, 0, 0]], 0, 3, { col: mul(pk, 0.75), rough: 0.4, rig: [RIG.leg1, i, 0] }, { framed: true });
  });
  L([0.05, 0.04, 0.02], [0.1, 0, 0.05], 0); L([0.03, 0.04, 0.035], [0.055, 0, 0.09], 0.5); L([-0.01, 0.04, 0.04], [-0.02, 0, 0.1], 0.2); L([-0.04, 0.04, 0.035], [-0.09, 0, 0.08], 0.7);
  return { body: g, rig: { legs, stride: 0.12, duty: 0.55, lift: 0.015, bob: 0.004, yaw: 0.08, roll: 0.05 } };
}

// ------------------------------------------------------------------ fruit fly
function wingOutline(k: 'fly' | 'queen', s: number): V3[] {
  const P = k === 'fly'
    ? [[0.02, 0.012], [0.012, 0.07], [-0.01, 0.14], [-0.05, 0.185], [-0.1, 0.18], [-0.13, 0.14], [-0.125, 0.085], [-0.09, 0.04], [-0.04, 0.015]]
    : [[0, 0], [0.02, 0.1], [0, 0.21], [-0.07, 0.3], [-0.16, 0.31], [-0.22, 0.25], [-0.2, 0.15], [-0.13, 0.06], [-0.06, 0.01]];
  return P.map(p => [p[0], 0, p[1] * s] as V3);
}
function fly(): Model {
  const g = new Geo(), w = new Geo(), legs: Leg[] = [];
  const amb = hx('#c9822f'), dk = hx('#3a1a0a');
  const y0 = 0.1;
  g.loft([[-0.16, y0 - 0.035, 0, 0, 0], [-0.145, y0 - 0.03, 0, 0.022, 0.018], [-0.1, y0 - 0.014, 0, 0.044, 0.036, 0.034], [-0.05, y0, 0, 0.046, 0.04, 0.036], [-0.015, y0 + 0.006, 0, 0.028, 0.026], [0, y0 + 0.006, 0, 0, 0]], 10, 10,
    { col: (u, a) => { const s = (u * 5.2) % 1; return mixc(hx('#e0a045'), dk, u < 0.24 ? 0.95 : sstep(0.62, 0.35, s) * sstep(1, 0.6, Math.abs(a)) * 0.95); }, rough: 0.32, coat: 0.6 });
  g.loft([[-0.03, y0 + 0.008, 0, 0, 0], [-0.015, y0 + 0.012, 0, 0.03, 0.026], [0.025, y0 + 0.018, 0, 0.047, 0.044, 0.036], [0.065, y0 + 0.012, 0, 0.036, 0.034, 0.03], [0.085, y0 + 0.008, 0, 0, 0]], 5, 10, { col: (u, a) => mixc(amb, hx('#8a4a18'), 0.5 * sstep(0.3, 0.1, Math.abs(Math.abs(a) - 0.16) * 3)), rough: 0.34, coat: 0.7, fuzz: 0.2 });
  g.loft([[0.07, y0 + 0.004, 0, 0, 0], [0.08, y0 + 0.004, 0, 0.036, 0.032], [0.11, y0, 0, 0.046, 0.036, 0.034], [0.138, y0 - 0.008, 0, 0.03, 0.024, 0.028], [0.15, y0 - 0.014, 0, 0, 0]], 5, 8, { col: amb, rough: 0.35, coat: 0.5 });
  both(s => {
    g.ell([0.108, y0 + 0.006, 0.037 * s], [0.033, 0.038, 0.026], 6, 8, { col: hx('#b3150c'), rough: 0.22, coat: 1, pat: PAT.facets, fuzz: -0.10 });
    g.tube([[0.14, y0 + 0.002, 0.01 * s, 0.006], [0.162, y0 - 0.004, 0.018 * s, 0]], 4, { col: dk });
    const leg = (a: number[], b: number[], c: number[]) => { const q = (p: number[], r: number) => [p[0], p[1], p[2] * s, r]; g.tube([q(a, 0.007), q(b, 0.006), q(c, 0)], 3, { col: hx('#b06a26'), rough: 0.4, coat: 0.3 }); };
    leg([0.05, 0.085, 0.025], [0.085, 0.055, 0.07], [0.06, 0.0, 0.09]); leg([0.025, 0.08, 0.03], [0.02, 0.06, 0.095], [-0.015, 0.0, 0.11]); leg([0, 0.08, 0.025], [-0.06, 0.06, 0.08], [-0.11, 0.0, 0.08]);
    for (const k of [-1, 0, 1]) w.fan([0.03, y0 + 0.045, 0.02 * s], wingOutline('fly', s).map(p => [p[0] * 1.12 + 0.02, y0 + 0.045, p[2] * 1.18 + 0.02 * s]), 2, 12, { col: hx('#efe6d0'), rough: 0.18, pat: PAT.clear, rig: [RIG.ghost, k, k === 0 ? 0.25 : 1] }, () => 0, 0.0005, 1);
  });
  return { body: g, wings: w, rig: { legs, hover: 9, bob: 0.02, roll: 0.06, yaw: 0.05, pitch: 0.06, wing: [y0 + 0.045, 0.02, 0.62, 70], wing2: [0.42, 0] } };
}

// ------------------------------------------------------------------ weevil
function weevil(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const blue = hx('#3d62a8'), blk = hx('#141a2c');
  g.loft([[-0.275, 0.1, 0, 0, 0], [-0.262, 0.102, 0, 0.045, 0.04, 0.03], [-0.21, 0.115, 0, 0.106, 0.092, 0.07], [-0.13, 0.122, 0, 0.136, 0.118, 0.078], [-0.04, 0.12, 0, 0.132, 0.108, 0.076], [0.02, 0.116, 0, 0.108, 0.082, 0.065], [0.045, 0.115, 0, 0.07, 0.045, 0.04], [0.05, 0.115, 0, 0, 0]], 24, 32,
    { col: (u, a, p) => Math.abs(a) > 0.58 ? blk : blue, rough: 0.24, metal: 0.82, coat: 1, pat: PAT.elytra });
  g.loft([[0.02, 0.11, 0, 0, 0], [0.03, 0.112, 0, 0.074, 0.056], [0.075, 0.116, 0, 0.083, 0.068, 0.056], [0.13, 0.112, 0, 0.066, 0.054, 0.048], [0.165, 0.108, 0, 0.045, 0.036, 0.036], [0.175, 0.106, 0, 0, 0]], 12, 20, { col: hx('#2c4680'), rough: 0.3, metal: 0.75, coat: 1 }, {});
  g.loft([[0.14, 0.106, 0, 0, 0], [0.152, 0.106, 0, 0.042, 0.036], [0.19, 0.106, 0, 0.044, 0.038, 0.034], [0.222, 0.1, 0, 0.026, 0.024], [0.235, 0.096, 0, 0, 0]], 8, 14, { col: hx('#233a6c'), rough: 0.28, metal: 0.7, coat: 1 });
  g.loft([[0.2, 0.108, 0, 0.026, 0.024], [0.24, 0.106, 0, 0.0165, 0.016], [0.285, 0.092, 0, 0.0145, 0.0145], [0.325, 0.064, 0, 0.0145, 0.014], [0.35, 0.032, 0, 0.018, 0.013], [0.356, 0.018, 0, 0, 0]], 12, 10, { col: hx('#1a2440'), rough: 0.25, metal: 0.55, coat: 1 }, { framed: true, cos: false });
  both(s => g.ell([0.2, 0.118, 0.036 * s], [0.015, 0.014, 0.012], 6, 8, { col: hx('#040404'), rough: 0.08, coat: 1 }));
  feeler(g, [[0.275, 0.1, 0.012, 0.005], [0.3, 0.125, 0.075, 0.005], [0.345, 0.11, 0.1, 0.0065], [0.375, 0.095, 0.11, 0.013], [0.395, 0.085, 0.115, 0]], 6, { col: hx('#3a1c12'), rough: 0.4, coat: 0.5 });
  const st: LegStyle = { r: [0.02, 0.015, 0.011, 0.009], nv: 7, fem: 1.45, col: blk, col2: hx('#10131f'), col3: hx('#2a1710'), rough: 0.28, coat: 0.9, metal: 0.3 };
  legPair(g, legs, [0.1, 0.085, 0.045], [0.17, 0.14, 0.14], [0.215, 0.035, 0.185], [0.255, 0.006, 0.2], TRIPOD[0], st);
  legPair(g, legs, [-0.01, 0.08, 0.07], [0.0, 0.145, 0.185], [-0.02, 0.035, 0.24], [-0.02, 0.006, 0.285], TRIPOD[1], st);
  legPair(g, legs, [-0.1, 0.08, 0.07], [-0.17, 0.145, 0.175], [-0.235, 0.035, 0.22], [-0.275, 0.006, 0.245], TRIPOD[2], st);
  return { body: g, rig: { legs, stride: 0.26, duty: 0.64, lift: 0.035, bob: 0.006, roll: 0.05, yaw: 0.04, feel: [0.25, 0.2, 4], head: [0.13, 0.11, 0.14, 0.1, 0.05] } };
}

// ------------------------------------------------------------------ slug
function slug(): Model {
  const g = new Geo();
  const top = hx('#8f8a34'), side = hx('#bfa94a'), foot = hx('#e8c068'), dk = hx('#55521f');
  const col = (u: number, a: number): RGB => { const s = Math.abs(a); let c = mixc(mixc(dk, top, sstep(0, 0.25, s)), side, sstep(0.3, 0.6, s)); c = mixc(c, foot, sstep(0.62, 0.7, s)); return c; };
  g.loft([[-0.5, 0.012, 0, 0, 0], [-0.47, 0.018, 0, 0.022, 0.022, 0.014], [-0.36, 0.035, 0, 0.072, 0.066, 0.031], [-0.2, 0.05, 0, 0.122, 0.112, 0.046], [0.0, 0.055, 0, 0.15, 0.142, 0.051], [0.18, 0.055, 0, 0.145, 0.142, 0.051], [0.32, 0.055, 0, 0.11, 0.115, 0.05], [0.42, 0.06, 0, 0.084, 0.09, 0.05], [0.475, 0.062, 0, 0.056, 0.058, 0.04], [0.5, 0.062, 0, 0, 0]], 44, 26,
    { col, rough: 0.3, coat: 1, pat: PAT.slug }, { mod: (p, _u, a) => { const s = Math.abs(a); if (p[1] < 0.004) p[1] = 0.004; if (s > 0.6 && s < 0.82) p[2] *= 1.1; if (a * a < 0.012 && p[0] < 0.05) p[1] += 0.006; } });
  // mantle saddle with a lifted rear lip
  g.loft([[-0.03, 0.12, 0, 0, 0], [-0.02, 0.125, 0, 0.09, 0.074, 0.06], [0.05, 0.115, 0, 0.153, 0.104, 0.1], [0.17, 0.112, 0, 0.16, 0.106, 0.1], [0.28, 0.11, 0, 0.128, 0.082, 0.08], [0.335, 0.11, 0, 0.07, 0.042, 0.04], [0.35, 0.105, 0, 0, 0]], 20, 24, { col: (_u, a) => mixc(hx('#97802f'), hx('#c9a548'), sstep(0.15, 0.5, Math.abs(a))), rough: 0.26, coat: 1, pat: PAT.mantle });
  g.ell([0.13, 0.135, 0.152], [0.017, 0.013, 0.01], 6, 8, { col: hx('#1c1408'), rough: 0.2, coat: 1 });
  const stalk = hx('#7c6a2c');
  feeler(g, [[0.445, 0.115, 0.03, 0.02], [0.485, 0.175, 0.05, 0.0135], [0.525, 0.225, 0.07, 0.0105], [0.54, 0.242, 0.077, 0.014], [0.552, 0.256, 0.082, 0.013], [0.557, 0.262, 0.085, 0]], 8, { col: (u) => u > 0.86 ? hx('#0a0806') : stalk, rough: 0.22, coat: 1 });
  feeler(g, [[0.475, 0.055, 0.028, 0.012], [0.52, 0.045, 0.042, 0.008], [0.54, 0.04, 0.047, 0.008], [0.546, 0.038, 0.048, 0]], 6, { col: stalk, rough: 0.25, coat: 1 }, 0, 1);
  return { body: g, rig: { stride: 0, hover: 1.4, und: [0.035, 5.2, 0.05, 17], feel: [0.35, 0.3, 1.6], head: [0.3, 0.06, 0.16, 0.06, 0.2] } };
}

// ------------------------------------------------------------------ moth
function moth(): Model {
  const g = new Geo();
  const cream = hx('#cfc4b0'), dk = hx('#453830');
  const y = 0.1;
  // hindwings sit a little lower, then forewings
  both(s => {
    g.fan([-0.03, y - 0.004, 0.03 * s], ([[-0.02, 0.03], [-0.02, 0.16], [-0.06, 0.30], [-0.15, 0.365], [-0.25, 0.345], [-0.335, 0.27], [-0.36, 0.17], [-0.31, 0.09], [-0.2, 0.04], [-0.1, 0.025]] as number[][]).map(p => [p[0], y - 0.004, p[1] * s]), 4, 22,
      { col: mixc(cream, hx('#b99a78'), 0.4), rough: 0.85, pat: PAT.mothHind, rig: [RIG.wing, 1, 0] }, (r, v) => -0.02 * r * r + 0.004 * Math.sin(v * 40) * r);
    g.fan([0.06, y + 0.008, 0.03 * s], ([[0.095, 0.03], [0.16, 0.14], [0.195, 0.28], [0.19, 0.42], [0.15, 0.495], [0.06, 0.47], [-0.05, 0.415], [-0.115, 0.32], [-0.135, 0.2], [-0.12, 0.1], [-0.08, 0.03]] as number[][]).map(p => [p[0], y + 0.008, p[1] * s]), 5, 28,
      { col: cream, rough: 0.85, pat: PAT.mothFore, rig: [RIG.wing, 0, 0] }, (r, v) => 0.018 * Math.sin(r * Math.PI) - 0.015 * r * r + 0.003 * Math.sin(v * 44) * r);
    // feathered antennae: rachis with barbs
    const P = (t: number): number[] => [0.185 + 0.16 * t, y + 0.03 + 0.05 * Math.sin(t * 2.2), (0.018 + 0.15 * t - 0.035 * t * t) * s];
    const piv = P(0) as unknown as V3, rig = (t: number): V3 => [RIG.feeler, s, t];
    g.tube([0, 0.33, 0.66, 1].map((t, i) => [...P(t), i === 3 ? 0.001 : 0.0055]), 4, { col: dk, rough: 0.6, uv: piv, rig: (_u, _a, p) => rig((p[0] - 0.185) / 0.16) });
    for (let i = 1; i < 15; i++) {
      const t = i / 15, b = P(t), b2 = P(t + 0.045), L = 0.072 * Math.sin(Math.PI * (0.12 + 0.82 * t)) + 0.008;
      for (const q of [-1, 1]) {
        const tip = [b[0] + (q > 0 ? -0.35 : 0.85) * L, b[1] - 0.004, b[2] + (q > 0 ? 0.9 : -0.45) * L * s];
        for (const fl of [false, true]) g.surf(1, 1, (u, a) => (u === 0 ? (a < 0 ? b : b2) : tip) as unknown as V3, { col: hx('#8a6f50'), rough: 0.8, fuzz: 0.4, uv: piv, rig: () => rig(t) }, { up: true, flip: fl });
      }
    }
    g.ell([0.185, y - 0.002, 0.034 * s], [0.02, 0.021, 0.015], 6, 8, { col: hx('#120a08'), rough: 0.1, coat: 1, pat: PAT.facets });
    for (const L of [[0.1, 0.17, 0.09], [0.05, 0.03, 0.12], [0.0, -0.1, 0.1]]) g.tube([[L[0], y - 0.03, 0.025 * s, 0.008], [(L[0] + L[1]) / 2, y - 0.05, L[2] * s * 0.8, 0.006], [L[1], y - 0.09, L[2] * s, 0.002]], 4, { col: hx('#7a6248'), rough: 0.8, fuzz: 0.4 });
  });
  const v0 = g.verts, i0 = g.idx.length;
  const fur = (c: Skin['col'], len: number): Skin => ({ col: c, rough: 0.9, fuzz: 0.8, pat: PAT.fur, uv: (u) => [len * sstep(0, 0.08, u) * (0.5 + 0.5 * sstep(1, 0.8, u)), 0, 0] });
  g.loft([[-0.02, y, 0, 0, 0], [0.0, y, 0, 0.048, 0.044], [0.05, y + 0.006, 0, 0.066, 0.06, 0.05], [0.11, y + 0.006, 0, 0.06, 0.055, 0.048], [0.15, y + 0.002, 0, 0.042, 0.038], [0.18, y, 0, 0.038, 0.034], [0.205, y - 0.006, 0, 0.02, 0.018], [0.215, y - 0.008, 0, 0, 0]], 8, 10, fur((u, a) => mixc(u > 0.72 ? hx('#a8957c') : cream, dk, 0.8 * sstep(0.12, 0.04, Math.abs(Math.abs(a) - 0.2)) + (u > 0.6 && u < 0.7 ? 0.5 : 0)), 1));
  g.loft([[-0.31, y - 0.02, 0, 0, 0], [-0.29, y - 0.018, 0, 0.018, 0.016], [-0.2, y - 0.01, 0, 0.036, 0.034], [-0.1, y - 0.004, 0, 0.046, 0.044], [-0.01, y, 0, 0.044, 0.04], [0.01, y, 0, 0, 0]], 9, 8, fur((u) => mixc(hx('#a89880'), dk, 0.75 * sstep(0.45, 0.75, (u * 7) % 1) * sstep(1, 0.9, (u * 7) % 1)), 0.6));
  g.shells(v0, i0, 6);
  return { body: g, rig: { hover: 5, bob: 0.03, pitch: 0.05, yaw: 0.04, feel: [0.14, 0.14, 3], wing: [y, 0.03, 0.62, 26], wing2: [0.3, 0.9], fur: [0.042, 0.7, 190, 0.2] } };
}

// ------------------------------------------------------------------ roach
function roach(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const mah = hx('#7a3a1a'), dk = hx('#2c0f07');
  const y = 0.058;
  g.loft([[-0.345, y - 0.008, 0, 0, 0], [-0.33, y - 0.008, 0, 0.05, 0.016], [-0.25, y - 0.004, 0, 0.122, 0.03, 0.026], [-0.1, y, 0, 0.155, 0.036, 0.034], [0.06, y, 0, 0.145, 0.034, 0.034], [0.17, y, 0, 0.1, 0.03], [0.2, y, 0, 0, 0]], 16, 16, { col: (u, a) => mixc(hx('#4a1b0b'), dk, sstep(0.6, 0.35, (u * 9) % 1) * 0.8), rough: 0.3, coat: 0.9 }, { e: 0.85 });
  g.loft([[-0.365, y + 0.0, 0, 0, 0], [-0.35, y + 0.004, 0, 0.046, 0.012, 0.004], [-0.27, y + 0.014, 0, 0.1, 0.026, 0.006], [-0.12, y + 0.022, 0, 0.139, 0.036, 0.008], [0.03, y + 0.024, 0, 0.143, 0.038, 0.008], [0.12, y + 0.022, 0, 0.13, 0.034, 0.008], [0.16, y + 0.02, 0, 0.08, 0.02, 0.006], [0.17, y + 0.02, 0, 0, 0]], 24, 30, { col: mah, rough: 0.28, coat: 1, pat: PAT.roach });
  g.loft([[0.118, y + 0.03, 0, 0, 0], [0.126, y + 0.032, 0, 0.084, 0.022, 0.01], [0.165, y + 0.034, 0, 0.136, 0.036, 0.014], [0.215, y + 0.03, 0, 0.14, 0.036, 0.014], [0.262, y + 0.02, 0, 0.1, 0.025, 0.012], [0.284, y + 0.012, 0, 0.04, 0.01, 0.008], [0.29, y + 0.01, 0, 0, 0]], 16, 26, { col: hx('#5e2410'), rough: 0.2, coat: 1, pat: PAT.pronotum });
  g.loft([[0.23, y - 0.004, 0, 0, 0], [0.25, y - 0.002, 0, 0.044, 0.026], [0.29, y - 0.002, 0, 0.044, 0.026, 0.03], [0.32, y - 0.012, 0, 0.026, 0.018, 0.022], [0.33, y - 0.016, 0, 0, 0]], 8, 12, { col: dk, rough: 0.25, coat: 1 });
  both(s => {
    g.ell([0.288, y + 0.006, 0.036 * s], [0.02, 0.017, 0.012], 6, 8, { col: hx('#060303'), rough: 0.08, coat: 1 });
    g.loft([[-0.315, y, 0.055 * s, 0.01, 0.006], [-0.36, y + 0.008, 0.085 * s, 0.01, 0.006], [-0.41, y + 0.012, 0.11 * s, 0, 0]], 0, 6, { col: mah, rough: 0.35, coat: 0.6 }, { framed: true });
  });
  feeler(g, [[0.31, y + 0.004, 0.018, 0.0075], [0.38, y + 0.06, 0.075, 0.0062], [0.48, y + 0.085, 0.16, 0.0055], [0.6, y + 0.07, 0.235, 0.0046], [0.72, y + 0.03, 0.28, 0.0036], [0.83, y - 0.01, 0.29, 0.0016]], 5, { col: hx('#6b2c12'), rough: 0.4, coat: 0.4 });
  const leg = hx('#6a2b11');
  const st = (k: number): LegStyle => ({ r: [0.024 * k, 0.0125, 0.0085, 0.005], nv: 6, fem: 1.2, col: leg, col2: mul(leg, 0.7), col3: mul(leg, 0.6), rough: 0.3, coat: 0.8, spines: 7 });
  legPair(g, legs, [0.17, 0.045, 0.06], [0.265, 0.085, 0.165], [0.335, 0.02, 0.2], [0.385, 0.004, 0.2], TRIPOD[0], st(0.85));
  legPair(g, legs, [0.06, 0.045, 0.08], [0.06, 0.095, 0.215], [-0.02, 0.02, 0.28], [-0.065, 0.004, 0.31], TRIPOD[1], st(0.95));
  legPair(g, legs, [-0.05, 0.045, 0.08], [-0.17, 0.095, 0.205], [-0.32, 0.02, 0.25], [-0.395, 0.004, 0.27], TRIPOD[2], st(1));
  return { body: g, rig: { legs, stride: 0.42, duty: 0.55, lift: 0.03, bob: 0.004, roll: 0.03, yaw: 0.05, feel: [0.42, 0.18, 4.5], head: [0.2, 0.06, 0.05, 0.03, 0.06] } };
}

// ------------------------------------------------------------------ pillbug
function pillbug(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const L = 0.55, y0 = 0.03, R = 0.165, N = 12;
  const slate = hx('#71829c'), sl2 = hx('#56657d');
  // half width / height of the flat animal along x (-1..1)
  const W = (s: number) => 0.138 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(s), 3.2) * 0.72));
  const H = (s: number) => 0.132 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(s), 2.6) * 0.78));
  for (let i = 0; i < N; i++) {
    const s0 = -1 + 2 * i / N, s1 = -1 + 2 * (i + 1) / N, over = i === 0 ? 0 : 0.35 * (s1 - s0); // rear lip overlaps the plate behind
    const nu = 5, head = i === N - 1, tail = i === 0;
    g.surf(nu, 18, (u, a) => {
      const e = Math.abs(a) ** 5 * 0.42, s = lerp(lerp(s1 + 0.004, s0 - over, u), (s0 + s1) / 2 - 0.02, e), lip = u > 0.7 ? 1.06 : 1 + 0.02 * Math.sin(u * Math.PI);
      const th = a * Math.PI * 0.5, c = Math.max(0, Math.cos(th)), q = Math.sin(th);
      const k = u === 0 ? 0.93 : lip;
      const close = head && u === 0 ? 0.55 : tail && u === 1 ? 0.5 : 1;
      return [s * L / 2, y0 - 0.012 + H(s) * Math.pow(c, 0.86) * k * close, W(s) * Math.sign(q) * Math.pow(Math.abs(q), 0.9) * k * close];
    }, { col: (u, a) => mixc(head ? sl2 : slate, hx('#8d8778'), 0.45 * sstep(0.8, 1, Math.abs(a))), rough: 0.36, coat: 0.7, pat: PAT.slate, rig: u => [0, 0, u],
      uv: (u, a, p) => { const th = a * Math.PI * 0.5, k = u === 0 ? 0.95 : u > 0.7 ? 1.03 : 1; return [Math.max(0.012, R * Math.pow(Math.max(0, Math.cos(th)), 0.8) * k), R * 0.93 * Math.sin(th) * k, 0]; } }, { up: true });
  }
  // dark core that swells to fill the gaps between plates when rolled up (flagged by a negative uv.x)
  g.ell([0, 0.075, 0], [0.03, 0.03, 0.03], 8, 12, { col: hx('#1d1c20'), rough: 0.6, uv: [-1, 0, 0] });
  // belly
  g.loft([[-0.25, 0.03, 0, 0, 0], [-0.22, 0.035, 0, 0.07, 0.03, 0.01], [0, 0.04, 0, 0.11, 0.05, 0.015], [0.22, 0.035, 0, 0.07, 0.03, 0.01], [0.25, 0.03, 0, 0, 0]], 10, 10, { col: hx('#4a4640'), rough: 0.6, uv: [0, 0, 0] });
  both(s => {
    g.ell([0.245, 0.07, 0.052 * s], [0.012, 0.013, 0.01], 5, 7, { col: hx('#050505'), rough: 0.1, coat: 1, uv: [0, 0, 0] });
    g.tube([[0.255, 0.045, 0.03 * s, 0.009], [0.295, 0.075, 0.07 * s, 0.0075], [0.33, 0.06, 0.1 * s, 0.006], [0.365, 0.03, 0.115 * s, 0.002]], 5, { col: sl2, rough: 0.4, coat: 0.4, uv: [0, 0, 0] });
    g.tube([[-0.262, 0.03, 0.03 * s, 0.01], [-0.3, 0.02, 0.045 * s, 0.002]], 4, { col: sl2, rough: 0.5, uv: [0, 0, 0] });
  });
  for (let i = 0; i < 7; i++) {
    const x = 0.19 - i * 0.062, w = W(x / (L / 2)), sp = (3 - i) * 0.012;
    both((s, si) => {
      const k = legs.length, h: V3 = [x, 0.045, (w - 0.05) * s], f: V3 = [x + sp, 0, (w + 0.032) * s], m: V3 = [x + sp * 0.6, 0.05, (w + 0.012) * s];
      legs.push({ H: [...h], K: [...m], A: [f[0], 0.015, f[2]], F: [...f], ph: i / 7 * 1.5 + si * 0.5 });
      g.tube([[...h, 0.009], [...m, 0.0085], [...f, 0.003]], 4, { col: hx('#b9aa8e'), rough: 0.45, coat: 0.3, uv: [0, 0, 0], rig: [RIG.leg1, k, 0] });
    });
  }
  return { body: g, rig: { legs, stride: 0.16, duty: 0.6, lift: 0.014, bob: 0.003, roll: 0.02, yaw: 0.03, curl: [L, y0, R] } };
}

// ------------------------------------------------------------------ puffball & spore
function mouldBall(g: Geo, c: V3, R: V3, nu: number, nv: number, sh: number, seed: number, base: RGB) {
  const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const v0 = g.verts, i0 = g.idx.length;
  g.ell(c, R, nu, nv, { col: base, rough: 0.95, fuzz: 0.7, pat: PAT.mould, uv: (_u, a, p) => [p[1] < c[1] - R[1] * 0.75 ? 0.4 : 1, a, 0] }, undefined, p => {
    const l = Math.hypot(p[0] / R[0], p[1] / R[1], p[2] / R[2]); const x = p[0] / R[0] / l, y = p[1] / R[1] / l, z = p[2] / R[2] / l;
    const k = 1 + 0.085 * Math.sin(x * 4.1 + ph[0]) * Math.sin(z * 4.7 + ph[1]) + 0.06 * Math.sin(y * 5.3 + ph[2] + x * 3) + 0.05 * Math.sin(z * 7.1 + x * 6.3 + ph[3]);
    p[0] *= k; p[1] *= k; p[2] *= k;
  });
  g.shells(v0, i0, sh);
}
function puffball(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const bg = hx('#3f8f83'), stalk = hx('#cfc9ab');
  const c: V3 = [0, 0.28, 0], R: V3 = [0.27, 0.215, 0.25];
  mouldBall(g, c, R, 11, 15, 7, 7, bg);
  // pin-mould sporangia
  const r = rng(11);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399963 + r() * 0.4, e = 0.15 + 1.25 * Math.sqrt((i + 0.5) / 18), d = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)];
    const b = [0, 1, 2].map(k => c[k] + d[k] * R[k] * 0.95), L = 0.075 + 0.05 * r(), t = [0, 1, 2].map(k => b[k] + d[k] * L + (k === 1 ? 0.02 : (r() - 0.5) * 0.03));
    const rig: V3 = [RIG.feeler, (i % 2 ? 1 : -1) * (1 + i % 3), 0.8], piv = b as unknown as V3;
    g.tube([[...b, 0.0055], [...t, 0.004]], 3, { col: stalk, rough: 0.5, coat: 0.3, uv: piv, rig });
    const rr = 0.017 + 0.010 * r(); g.ell(t as unknown as V3, [rr, rr, rr], 4, 5, { col: i % 4 === 0 ? hx('#e0cf86') : hx('#173236'), rough: 0.28, coat: 0.9, uv: piv, rig });
  }
  const st: LegStyle = { r: [0.036, 0.027, 0.023, 0.036], nv: 7, fem: 1.0, col: stalk, col2: hx('#b9c0a2'), col3: hx('#8fae9c'), rough: 0.6, coat: 0.25, fuzz: 0.3 };
  legPair(g, legs, [0.12, 0.15, 0.1], [0.19, 0.12, 0.185], [0.2, 0.035, 0.205], [0.21, 0.012, 0.215], 0, st);
  legPair(g, legs, [0.0, 0.14, 0.12], [0.0, 0.12, 0.235], [0, 0.035, 0.26], [0, 0.012, 0.27], 0.5, st);
  legPair(g, legs, [-0.12, 0.15, 0.1], [-0.19, 0.12, 0.185], [-0.2, 0.035, 0.205], [-0.21, 0.012, 0.215], 0, st);
  return { body: g, rig: { legs, stride: 0.24, duty: 0.62, lift: 0.03, bob: 0.02, roll: 0.07, yaw: 0.05, pulse: [0.06, 0.2, 3.2], feel: [0.25, 0.25, 2.6], fur: [0.06, 0.12, 125, 0.3] } };
}
function spore(): Model {
  const g = new Geo();
  mouldBall(g, [0, 0.08, 0], [0.07, 0.064, 0.068], 8, 11, 7, 3, hx('#459a8a'));
  return { body: g, rig: { stride: 0.22, bob: 0.025, roll: 0.12, pitch: 0.12, pulse: [0.07, 0.07, 6], fur: [0.034, 0.12, 190, 0.1] } };
}

// ------------------------------------------------------------------ spider
function spider(): Model {
  const g = new Geo(), legs: Leg[] = [];
  const dk = hx('#33241d'), br = hx('#5a3a24');
  g.loft([[-0.35, 0.15, 0, 0, 0], [-0.335, 0.155, 0, 0.055, 0.05, 0.04], [-0.27, 0.17, 0, 0.13, 0.11, 0.085], [-0.18, 0.187, 0, 0.182, 0.15, 0.11], [-0.085, 0.187, 0, 0.178, 0.138, 0.105], [-0.02, 0.175, 0, 0.12, 0.085, 0.075], [0.02, 0.16, 0, 0.04, 0.035], [0.03, 0.155, 0, 0, 0]], 22, 26, { col: dk, rough: 0.42, coat: 0.55, fuzz: 0.35, pat: PAT.spider }, { e: 0.95 });
  g.tube([[-0.31, 0.13, 0.015, 0.016], [-0.345, 0.11, 0.02, 0.004]], 5, { col: br }); g.tube([[-0.31, 0.13, -0.015, 0.016], [-0.345, 0.11, -0.02, 0.004]], 5, { col: br });
  g.loft([[-0.02, 0.135, 0, 0, 0], [-0.005, 0.138, 0, 0.055, 0.035], [0.05, 0.145, 0, 0.1, 0.06, 0.045], [0.12, 0.148, 0, 0.098, 0.062, 0.045], [0.18, 0.15, 0, 0.064, 0.055, 0.04], [0.22, 0.146, 0, 0.05, 0.045, 0.036], [0.238, 0.14, 0, 0, 0]], 14, 18, { col: (u, a) => mixc(mixc(hx('#553a29'), dk, sstep(0.0, 0.3, Math.abs(a)) * 0.75), hx('#8c6234'), u > 0.62 && Math.abs(a) < 0.2 ? 0.5 : 0), rough: 0.35, coat: 0.7, fuzz: 0.3 });
  both(s => {
    for (const e of [[0.225, 0.176, 0.014, 0.0135], [0.215, 0.182, 0.038, 0.011], [0.232, 0.158, 0.026, 0.012], [0.19, 0.19, 0.05, 0.01]]) g.ell([e[0], e[1], e[2] * s], [e[3], e[3], e[3]], 5, 7, { col: hx('#080506'), rough: 0.05, coat: 1 });
    g.loft([[0.215, 0.145, 0.026 * s, 0.022, 0.02], [0.245, 0.115, 0.028 * s, 0.026, 0.022], [0.25, 0.075, 0.026 * s, 0.016, 0.014], [0.24, 0.055, 0.016 * s, 0, 0]], 6, 8, { col: hx('#4a1f12'), rough: 0.25, coat: 1 }, { framed: true });
    g.tube([[0.19, 0.13, 0.055 * s, 0.014], [0.27, 0.15, 0.085 * s, 0.013], [0.315, 0.09, 0.075 * s, 0.014], [0.33, 0.05, 0.065 * s, 0.006]], 6, { col: br, rough: 0.4, coat: 0.4, fuzz: 0.3 });
  });
  const st: LegStyle = { r: [0.033, 0.025, 0.0175, 0.007], nv: 7, fem: 1.15, col: hx('#3d2a20'), col2: hx('#3a281e'), col3: hx('#241813'), rough: 0.4, coat: 0.5, fuzz: 0.4 };
  const P: [number[], number[], number[], number[], number][] = [
    [[0.15, 0.13, 0.065], [0.31, 0.33, 0.2], [0.465, 0.11, 0.3], [0.52, 0.004, 0.325], 0],
    [[0.105, 0.13, 0.082], [0.18, 0.345, 0.275], [0.25, 0.115, 0.45], [0.275, 0.004, 0.5], 0.5],
    [[0.06, 0.13, 0.082], [0.0, 0.33, 0.265], [-0.06, 0.11, 0.42], [-0.085, 0.004, 0.465], 0.05],
    [[0.02, 0.13, 0.065], [-0.17, 0.345, 0.235], [-0.36, 0.115, 0.36], [-0.415, 0.004, 0.395], 0.55],
  ];
  for (const p of P) {
    const v0 = g.verts; legPair(g, legs, p[0], p[1], p[2], p[3], p[4], st);
    // ochre bands: band coordinate along each segment, computed from the rest pose
    for (let v = v0; v < g.verts; v++) {
      const i = g.rig[v * 4 + 1], sg = g.rig[v * 4 + 2], l = legs[i], a = sg < 0.5 ? l.H : sg < 1.5 ? l.K : l.A, b = sg < 0.5 ? l.K : sg < 1.5 ? l.A : l.F;
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [g.pos[v * 3] - a[0], g.pos[v * 3 + 1] - a[1], g.pos[v * 3 + 2] - a[2]];
      g.piv[v * 4] = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2); g.rig[v * 4 + 3] = PAT.legband;
    }
  }
  return { body: g, rig: { legs, stride: 0.5, duty: 0.62, lift: 0.07, bob: 0.012, roll: 0.03, yaw: 0.03, pitch: 0.02, pulse: [0.012, 0.15, 2] } };
}

// ------------------------------------------------------------------ queen ant
function queen(): Model {
  const g = new Geo(), w = new Geo(), legs: Leg[] = [];
  const red = hx('#6b2a12'), dk = hx('#3a160c'), gold = hx('#d9962e');
  g.loft([[-0.6, 0.15, 0, 0, 0], [-0.585, 0.155, 0, 0.045, 0.04], [-0.5, 0.185, 0, 0.145, 0.13, 0.115], [-0.37, 0.205, 0, 0.21, 0.188, 0.155], [-0.23, 0.21, 0, 0.212, 0.188, 0.155], [-0.11, 0.195, 0, 0.155, 0.135, 0.125], [-0.04, 0.18, 0, 0.065, 0.055, 0.055], [-0.02, 0.175, 0, 0, 0]], 24, 24, { col: hx('#3d160a'), rough: 0.25, metal: 0.3, coat: 1, pat: PAT.queen, uv: (u, a) => [u, a, 5.3] });
  g.loft([[-0.045, 0.17, 0, 0.026, 0.026], [-0.005, 0.185, 0, 0.042, 0.068, 0.03], [0.03, 0.17, 0, 0.024, 0.024]], 6, 10, { col: red, rough: 0.28, coat: 1, metal: 0.35 });
  g.loft([[0.005, 0.175, 0, 0, 0], [0.03, 0.18, 0, 0.055, 0.05], [0.1, 0.2, 0, 0.085, 0.085, 0.065], [0.18, 0.205, 0, 0.088, 0.085, 0.065], [0.25, 0.195, 0, 0.058, 0.05, 0.05], [0.285, 0.19, 0, 0, 0]], 12, 16, { col: (u, a) => mixc(red, gold, 0.75 * sstep(0.14, 0.03, Math.abs(Math.abs(a) - 0.17)) * sstep(0.15, 0.3, u)), rough: 0.26, coat: 1, metal: 0.4 });
  g.loft([[0.258, 0.195, 0, 0, 0], [0.275, 0.2, 0, 0.085, 0.06], [0.35, 0.2, 0, 0.122, 0.088, 0.07], [0.43, 0.18, 0, 0.106, 0.072, 0.066], [0.495, 0.16, 0, 0.062, 0.042, 0.04], [0.52, 0.15, 0, 0, 0]], 14, 18, { col: (u) => mixc(red, dk, 0.5 * u), rough: 0.26, coat: 1, metal: 0.3 });
  both(s => {
    g.loft([[0.47, 0.145, 0.045 * s, 0.022, 0.014], [0.535, 0.135, 0.055 * s, 0.021, 0.013], [0.575, 0.128, 0.03 * s, 0.013, 0.009], [0.59, 0.124, 0.002 * s, 0, 0]], 8, 8, { col: dk, rough: 0.25, coat: 1 }, { framed: true });
    g.ell([0.385, 0.21, 0.098 * s], [0.03, 0.026, 0.022], 8, 10, { col: hx('#0a0504'), rough: 0.08, coat: 1 });
    // small vestigial wings held up and back
    const hinge: V3 = [0.16, 0.275, 0.05 * s];
    w.fan(hinge, wingOutline('queen', s).map(p => [p[0] * 0.95 + 0.16, 0.275 + Math.abs(p[2]) * 0.35, p[2] * 0.8 + 0.05 * s]), 4, 18, { col: hx('#f2d79a'), rough: 0.16, pat: PAT.clear, rig: [RIG.wing, 0, 0] }, r => 0.015 * Math.sin(r * 3), 0.0005, 1);
  });
  // crown: gilded spikes fanned over the brow, taller in the middle
  for (let i = -3; i <= 3; i++) {
    const a = i / 3, z = 0.098 * Math.sin(a * 1.15), x = 0.318 - 0.05 * a * a - 0.0, yb = 0.275 - 0.045 * a * a, h = i % 2 === 0 ? 0.165 - 0.03 * Math.abs(a) : 0.1;
    g.tube([[x, yb - 0.01, z, 0.021], [x - 0.012, yb + h * 0.35, z * 1.16, 0.0135], [x - 0.035, yb + h, z * 1.5, 0]], 6, { col: gold, rough: 0.24, metal: 0.95, coat: 0.6, fuzz: -0.12 });
  }
  g.tube(Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * 2 - 1; return [0.32 - 0.05 * a * a, 0.283 - 0.052 * a * a, 0.108 * Math.sin(a * 1.2), k === 0 || k === 10 ? 0.004 : 0.0125]; }), 6, { col: gold, rough: 0.28, metal: 0.95, coat: 0.6, fuzz: -0.1 });
  feeler(g, [[0.455, 0.2, 0.04, 0.0125], [0.53, 0.28, 0.15, 0.011], [0.62, 0.25, 0.2, 0.0115], [0.71, 0.19, 0.225, 0.013], [0.735, 0.175, 0.228, 0]], 6, { col: red, rough: 0.35, coat: 0.7 });
  const st: LegStyle = { r: [0.028, 0.019, 0.0135, 0.008], nv: 7, col: red, col2: dk, col3: dk, rough: 0.3, coat: 0.9, metal: 0.2 };
  legPair(g, legs, [0.2, 0.165, 0.055], [0.31, 0.29, 0.215], [0.42, 0.055, 0.32], [0.49, 0.008, 0.355], TRIPOD[0], st);
  legPair(g, legs, [0.12, 0.16, 0.06], [0.12, 0.3, 0.25], [0.085, 0.055, 0.4], [0.08, 0.008, 0.47], TRIPOD[1], st);
  legPair(g, legs, [0.05, 0.16, 0.05], [-0.1, 0.3, 0.24], [-0.27, 0.055, 0.37], [-0.35, 0.008, 0.42], TRIPOD[2], st);
  return { body: g, wings: w, rig: { legs, stride: 0.5, duty: 0.65, lift: 0.06, bob: 0.012, roll: 0.03, yaw: 0.03, pulse: [0.016, 0.17, 2.2], feel: [0.3, 0.2, 2.6], head: [0.25, 0.195, 0.14, 0.07, 0.06], wing: [0.275, 0.05, 0.10, 9], wing2: [0.12, 0.6] } };
}

// ------------------------------------------------------------------ rodents
interface Rodent { rat: boolean; body: number[][]; ear: { p: V3; r: number; rx: number; ry: number; rz: number }; eye: V3; eyeR: number; back: RGB; belly: RGB; skin: RGB; furN: number; nose: V3; tail: number[][]; }
function rodent(d: Rodent): Geo {
  const g = new Geo();
  const r = d.rat, x0 = d.body[0][0], x1 = d.body[d.body.length - 1][0];
  const v0 = g.verts, i0 = g.idx.length;
  const headX = d.eye[0];
  const furSkin = (lenF: (u: number, a: number, p: V3) => number, colF: Skin['col'], rig?: Skin['rig']): Skin => ({ col: colF, rough: 0.82, fuzz: d.rat ? 0.45 : 0.6, pat: PAT.fur, uv: (u, a, p) => [lenF(u, a, p), a, 0], rig });
  const bodyCol: Skin['col'] = (_u, a, p) => {
    const s = Math.abs(a); let c = mixc(mixc(mul(d.back, r ? 0.45 : 0.72), d.back, sstep(0.05, 0.35, s)), d.belly, sstep(0.5, 0.78, s));
    c = mixc(c, d.skin, 0.85 * sstep(x1 - 0.09, x1 - 0.015, p[0])); return c;
  };
  g.loft(d.body, d.rat ? 30 : 28, 20, furSkin((_u, _a, p) => { const h = sstep(x1 - 0.03, headX - 0.15, p[0]); const ruff = d.rat ? 1 + 0.6 * sstep(0.32, 0.05, Math.abs(_a)) * sstep(-0.9, 0.0, p[0]) * sstep(0.62, 0.35, p[0]) : 1; const cr = d.rat ? sstep(0.17, 0.235, Math.hypot(p[0] - 0.735, p[2])) : 1, bel = Math.abs(_a) > 0.84 ? 0 : 1; return cr * bel * ruff * lerp(0.12, 1, h) * sstep(x0 - 0.01, x0 + 0.08, p[0]) * (p[0] > x1 - 0.03 ? 0 : 1); }, bodyCol), { cos: false });
  return finishRodent(g, d, v0, i0, furSkin);
}
function finishRodent(g: Geo, d: Rodent, v0: number, i0: number, furSkin: (l: (u: number, a: number, p: V3) => number, c: Skin['col'], rig?: Skin['rig']) => Skin): Geo {
  const r = d.rat, k = r ? 1.5 : 1;
  both(s => {
    // haunch and shoulder masses
    const hp: V3 = r ? [-0.72, 0.4, 0.3 * s] : [-0.5, 0.27, 0.21 * s], hr: V3 = r ? [0.36, 0.34, 0.17] : [0.23, 0.215, 0.115];
    g.ell(hp, hr, 8, 10, furSkin((u, _a, p) => (p[2] * s < hp[2] * s - 0.02 ? 0 : 0.8), (_u, _a, p) => mixc(d.back, d.belly, sstep(hp[1] - hr[1] * 0.2, hp[1] - hr[1], p[1]))), M(0, 0, 0, 0, 0.12 * s, 0.35));
    const sp: V3 = r ? [0.42, 0.42, 0.24 * s] : [0.24, 0.27, 0.155 * s], sr: V3 = r ? [0.23, 0.27, 0.14] : [0.13, 0.15, 0.08];
    g.ell(sp, sr, 7, 9, furSkin((_u, _a, p) => (p[2] * s < sp[2] * s - 0.02 ? 0 : 0.7), (_u, _a, p) => mixc(d.back, d.belly, sstep(sp[1] - sr[1] * 0.1, sp[1] - sr[1], p[1]))), M(0, 0, 0, 0, 0, -0.4));
  });
  g.shells(v0, i0, r ? 6 : 7);
  both(s => {
    // ears: closed cup, pink inside
    const e = d.ear, m = M(e.p[0], e.p[1], e.p[2] * s, e.rx * s, e.ry * s, e.rz);
    g.surf(10, 16, (u, a) => {
      const th = a * Math.PI, front = u < 0.5, rr = Math.sin(Math.min(1, (front ? u : 1 - u) * 2) * Math.PI / 2), q = (front ? u * 2 : (1 - u) * 2);
      let R = e.r * (1 + 0.06 * Math.cos(2 * th)); const low = sstep(0.3, 1, -Math.cos(th)); R *= 1 - 0.18 * low;
      if (r && s > 0) { const t = (th - 0.75); R *= 1 - 0.42 * Math.exp(-(t * t) / 0.018) - 0.12 * Math.exp(-((th + 0.5) ** 2) / 0.01); }
      const y = Math.cos(th) * R * rr, z = Math.sin(th) * R * rr, cup = -0.30 * e.r * (1 - q * q) * (1 + 0.2 * low), x = (front ? cup : cup - e.r * 0.085) + 0.1 * e.r * rr;
      const v = new THREE.Vector3(x, y + e.r * 0.85, z).applyMatrix4(m); return [v.x, v.y, v.z];
    }, { col: (u) => { const inr = u < 0.5; return inr ? mixc(mul(d.skin, 0.72), d.skin, sstep(0.0, 0.4, u)) : mixc(d.skin, mixc(d.back, d.skin, 0.25), sstep(0.5, 0.62, u)); }, rough: 0.55, fuzz: 0.45, pat: PAT.skin });
    // eyes
    const ey = d.eye, er = d.eyeR;
    g.ell([ey[0], ey[1], ey[2] * s], [er * 1.15, er, er * 0.8], 8, 12, r ? { col: hx('#1a0405'), rough: 0.05, coat: 1 } : { col: hx('#0a0507'), rough: 0.05, coat: 1 }, M(0, 0, 0, 0, 0.35 * s, -0.2));
    if (r) g.ell([ey[0] + er * 0.34, ey[1] + er * 0.26, (ey[2] + er * 0.42) * s], [er * 0.62, er * 0.58, er * 0.42], 6, 10, { col: hx('#e0140a'), rough: 0.1, coat: 1, fuzz: -1.0 });
    // brow / eyelid rim
    g.tube(Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * TAU * 0.5 + Math.PI * 0.02; return [ey[0] - Math.cos(t) * er * 1.3, ey[1] + Math.sin(t) * er * (r ? 0.95 : 1.05) - er * 0.1, (ey[2] + er * 0.25 - Math.sin(t) * er * 0.3) * s, i === 0 || i === 8 ? 0.002 : er * (r ? 0.3 : 0.2)]; }), 5, { col: mul(r ? d.back : d.skin, r ? 0.5 : 0.5), rough: 0.6 });
    // whiskers
    const R = rng(r ? 5 : 9);
    for (let i = 0; i < (r ? 8 : 7); i++) {
      const bx = d.nose[0] - 0.05 * k - 0.016 * k * (i % 4), by = d.nose[1] - 0.012 * k + 0.02 * k * Math.floor(i / 4) - 0.012 * k, bz = (0.04 + 0.006 * (i % 4)) * k, L = (0.26 + 0.1 * R()) * (r ? 1.45 : 1), el = -0.25 + 0.2 * i / 2 - (i % 4) * 0.12, az = 0.55 + 0.22 * (i % 4) + 0.1 * R();
      const dir = [Math.cos(az) * 0.5 - 0.15, 0.28 + el * 0.5, Math.sin(az)]; const P = (t: number, rr: number) => [bx + dir[0] * L * t - 0.14 * L * t * t, by + dir[1] * L * t - 0.18 * L * t * t, (bz + dir[2] * L * t) * s, rr];
      const pv = P(0, 0); g.tube([P(0, 0.0052 * Math.sqrt(k)), P(0.5, 0.004 * Math.sqrt(k)), P(1, 0.0012)], 3, { col: r ? hx('#8d8378') : hx('#d8cfc0'), rough: 0.4, uv: [pv[0], pv[1], pv[2]], rig: (_u, _a, p) => [RIG.feeler, s * (1 + i % 3), Math.min(1, Math.abs(p[2] - pv[2]) / L)] });
    }
  });
  // nose: two lobes and a pad
  const n = d.nose; both(s => g.ell([n[0], n[1], n[2] + 0.014 * k * s], [0.024 * k, 0.021 * k, 0.02 * k], 6, 8, { col: mul(d.skin, r ? 0.75 : 1.05), rough: 0.28, coat: 0.8, pat: PAT.skin }));
  // tail
  const x = d.tail[0][0], xe = d.tail[d.tail.length - 1][0];
  const ty = (q: number) => { let i = 0; while (i < d.tail.length - 2 && q < d.tail[i + 1][0]) i++; const a = d.tail[i], b = d.tail[i + 1]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (a[0] - q) / (a[0] - b[0])))); };
  g.tube(d.tail, 10, { col: (u) => mixc(mul(d.skin, r ? 0.6 : 0.85), mul(d.skin, r ? 0.45 : 0.8), u), rough: 0.5, coat: 0.15, fuzz: 0.1, pat: PAT.ringtail, rig: (_u, _a, p) => [RIG.tail, 0, Math.min(1, Math.max(0, (x - p[0]) / (x - xe)))], uv: (_u, _a, p) => [r ? 52 : 46, ty(p[0]), 0] }, r ? 36 : 34);
  return g;
}
function paw(g: Geo, i: number, A: V3, F: V3, w: number, len: number, col: RGB, claws?: RGB) {
  // sole plus four toes, all riding on the toe segment
  const s: Skin = { col, rough: 0.45, coat: 0.3, pat: PAT.skin, rig: [RIG.leg, i, 2] };
  g.loft([[A[0] - w * 0.3, A[1] - 0.004, A[2], 0, 0], [A[0], A[1] - 0.004, A[2], w * 0.6, w * 0.55, A[1] * 0.5], [lerp(A[0], F[0], 0.6), lerp(A[1], F[1], 0.5), lerp(A[2], F[2], 0.6), w * 0.95, w * 0.5, w * 0.22], [F[0], F[1], F[2], w * 0.7, w * 0.3, w * 0.2], [F[0] + w * 0.2, F[1], F[2], 0, 0]], 6, 8, s);
  for (let t = 0; t < 4; t++) {
    const a = (t - 1.5) * 0.36, z = (t - 1.5) * w * 0.42, L = len * (t === 1 || t === 2 ? 1 : 0.8), y = F[1] + 0.004;
    const p = (q: number, h: number, r: number) => [F[0] - w * 0.1 + Math.cos(a) * L * q, y + h, F[2] + z + Math.sin(a) * L * q, r];
    g.tube([p(0, 0.004, w * 0.2), p(0.5, w * 0.22, w * 0.19), p(0.85, 0, w * 0.2), p(1, -0.002, w * 0.1)], 5, s);
    if (claws) g.tube([p(0.95, 0.004, w * 0.1), p(1.22, -0.002, 0)], 4, { ...s, col: claws, pat: 0, rough: 0.3, coat: 0.6 });
  }
}
function rodentLegs(g: Geo, legs: Leg[], r: boolean, skin: RGB, back: RGB) {
  const add = (H: number[], K: number[], A: number[], F: number[], ph: number, rad: number[], w: number, len: number) => both((s, si) => {
    const i = legs.length, h = flip(H, s), k = flip(K, s), a = flip(A, s), f = flip(F, s); legs.push({ H: [...h], K: [...k], A: [...a], F: [...f], ph: ph + si * 0.5 });
    const sk = (sg: number, c: Skin['col']): Skin => ({ col: c, rough: 0.8, fuzz: 0.5, rig: [RIG.leg, i, sg] });
    const T = (p: V3, q: V3, t: number, rr: number) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t), rr];
    g.tube([T(h, k, 0, rad[0]), T(h, k, 0.5, rad[0] * 1.05), T(h, k, 1, rad[1])], 9, sk(0, back));
    g.tube([T(k, a, -0.02, rad[1] * 1.02), T(k, a, 0.5, rad[1] * 0.8), T(k, a, 1.03, rad[2])], 9, sk(1, (u) => mixc(back, skin, sstep(0.4, 0.8, u))));
    paw(g, i, a, f, w, len, skin, r ? hx('#1c1512') : undefined);
  });
  if (r) {
    add([0.5, 0.36, 0.2], [0.36, 0.24, 0.27], [0.46, 0.085, 0.26], [0.6, 0.02, 0.27], 0.5, [0.085, 0.065, 0.04], 0.058, 0.11);
    add([-0.72, 0.4, 0.28], [-0.5, 0.33, 0.37], [-0.67, 0.12, 0.43], [-0.41, 0.02, 0.48], 0, [0.12, 0.082, 0.045], 0.064, 0.13);
  } else {
    add([0.28, 0.23, 0.12], [0.2, 0.15, 0.165], [0.29, 0.055, 0.16], [0.375, 0.014, 0.165], 0.5, [0.058, 0.044, 0.026], 0.036, 0.07);
    add([-0.5, 0.25, 0.18], [-0.36, 0.2, 0.24], [-0.46, 0.075, 0.275], [-0.27, 0.014, 0.315], 0, [0.085, 0.062, 0.03], 0.038, 0.08);
  }
}
function mouse(): Model {
  const legs: Leg[] = [], skin = hx('#eaa79c'), back = hx('#918b88');
  const g = rodent({
    rat: false, back, belly: hx('#ddd3c5'), skin, furN: 70,
body: [[-0.85, 0.27, 0, 0, 0], [-0.82, 0.28, 0, 0.1, 0.1], [-0.7, 0.31, 0, 0.215, 0.21, 0.2], [-0.5, 0.335, 0, 0.285, 0.28, 0.255], [-0.25, 0.345, 0, 0.283, 0.29, 0.27], [0.0, 0.335, 0, 0.235, 0.245, 0.245], [0.18, 0.33, 0, 0.192, 0.2, 0.2], [0.32, 0.345, 0, 0.19, 0.2, 0.185], [0.46, 0.345, 0, 0.2, 0.195, 0.165], [0.58, 0.32, 0, 0.168, 0.162, 0.13], [0.69, 0.283, 0, 0.112, 0.115, 0.092], [0.78, 0.255, 0, 0.066, 0.072, 0.056], [0.83, 0.246, 0, 0.034, 0.036], [0.845, 0.245, 0, 0, 0]],
    ear: { p: [0.33, 0.45, 0.14], r: 0.178, rx: 0.66, ry: -0.55, rz: 0.36 }, eye: [0.585, 0.385, 0.145], eyeR: 0.043, nose: [0.838, 0.252, 0],
    tail: [[-0.8, 0.25, 0, 0.04], [-0.95, 0.19, 0, 0.034], [-1.2, 0.1, 0, 0.027], [-1.5, 0.06, 0, 0.021], [-1.8, 0.05, 0, 0.015], [-2.05, 0.06, 0, 0.008], [-2.12, 0.062, 0, 0]],
  });
  rodentLegs(g, legs, false, skin, mul(back, 1.05));
  return { body: g, rig: { legs, stride: 0.85, duty: 0.48, lift: 0.075, bob: 0.03, roll: 0.03, yaw: 0.045, pitch: 0.045, feel: [0.12, 0.14, 11], head: [0.22, 0.33, 0.13, 0.09, 0.22], tail: [-0.8, 0.3, 4.2, 4], pulse: [0.012, 0.3, 7], fur: [0.055, 0.85, 135, 0.28] } };
}
function rat(): Model {
  const legs: Leg[] = [], skin = hx('#b87a74'), back = hx('#4d4a50');
  const g = rodent({
    rat: true, back, belly: hx('#7b716c'), skin, furN: 50,
body: [[-1.3, 0.38, 0, 0, 0], [-1.26, 0.39, 0, 0.13, 0.12], [-1.08, 0.44, 0, 0.275, 0.26, 0.27], [-0.8, 0.49, 0, 0.36, 0.35, 0.36], [-0.45, 0.52, 0, 0.365, 0.38, 0.39], [-0.1, 0.54, 0, 0.335, 0.42, 0.39], [0.2, 0.55, 0, 0.345, 0.46, 0.38], [0.42, 0.54, 0, 0.335, 0.4, 0.35], [0.6, 0.505, 0, 0.29, 0.275, 0.28], [0.76, 0.48, 0, 0.275, 0.25, 0.225], [0.92, 0.45, 0, 0.232, 0.21, 0.18], [1.06, 0.405, 0, 0.162, 0.168, 0.135], [1.18, 0.37, 0, 0.112, 0.125, 0.09], [1.26, 0.352, 0, 0.065, 0.072, 0.055], [1.285, 0.35, 0, 0, 0]],
    ear: { p: [0.53, 0.68, 0.25], r: 0.185, rx: 0.85, ry: -0.55, rz: 0.42 }, eye: [0.95, 0.57, 0.185], eyeR: 0.047, nose: [1.28, 0.36, 0],
    tail: [[-1.2, 0.36, 0, 0.085], [-1.38, 0.28, 0, 0.072], [-1.7, 0.14, 0, 0.056], [-2.1, 0.075, 0, 0.042], [-2.5, 0.06, 0, 0.029], [-2.85, 0.06, 0, 0.015], [-2.98, 0.06, 0, 0]],
  });
  rodentLegs(g, legs, true, skin, mul(back, 1.05));
  // lower jaw and long yellow incisors
  g.loft([[0.86, 0.3, 0, 0, 0], [0.92, 0.29, 0, 0.09, 0.05], [1.08, 0.265, 0, 0.065, 0.045, 0.04], [1.17, 0.262, 0, 0.035, 0.03, 0.025], [1.19, 0.262, 0, 0, 0]], 8, 10, { col: mixc(back, skin, 0.4), rough: 0.7, fuzz: 0.4 });
  both(s => {
    g.loft([[1.2, 0.315, 0.021 * s, 0.021, 0.018], [1.258, 0.275, 0.021 * s, 0.021, 0.017], [1.275, 0.215, 0.019 * s, 0.0195, 0.014], [1.262, 0.165, 0.016 * s, 0.014, 0.004]], 8, 8, { col: (u) => mixc(hx('#a8641a'), hx('#e0b54a'), u), rough: 0.25, coat: 1 }, { framed: true });
    g.loft([[1.15, 0.27, 0.015 * s, 0.014, 0.013], [1.2, 0.285, 0.014 * s, 0.014, 0.012], [1.228, 0.315, 0.012 * s, 0.008, 0.004]], 5, 6, { col: hx('#d09a35'), rough: 0.25, coat: 1 }, { framed: true });
  });
  // the crown: a bottle cap, crimps bent outward, wired on at a tilt
  const cm = M(0.73, 0.80, 0, 0.09, 0, -0.15), R = 0.172, T = 13, hgt = 0.185;
  const P = (p: [number, number, number]): V3 => { const v = new THREE.Vector3(...p).applyMatrix4(cm); return [v.x, v.y, v.z]; };
  const prof = (o: number) => [[0.0, 0.004 + o], [0.8, 0.004 + o], [0.96, 0.018], [1.0, 0.05], [1.03, 0.105], [1.12, hgt]];
  for (const inner of [false, true]) g.surf(5, T * 4, (u, a) => {
    const i = Math.round(u * 5), q = prof(inner ? 0.008 : 0)[i], th = a * Math.PI, cr = Math.cos(th * T), w = i === 5 ? 0.06 : i === 4 ? 0.06 : i === 3 ? 0.03 : 0;
    const rr = R * (q[0] + cr * w) - (inner ? 0.006 : 0), up = q[1] + (i === 5 ? cr * 0.05 : 0) + (i === 5 && th > 1.1 && th < 1.6 ? -0.045 : 0);
    return P([Math.cos(th) * rr, up, Math.sin(th) * rr]);
  }, { col: inner ? (u) => mixc(hx('#c99a3a'), hx('#f2cf6a'), u) : (u) => (u > 0.95 ? hx('#f2cf6a') : u > 0.7 ? hx('#d8a843') : hx('#a81f18')), rough: 0.3, metal: inner ? 0.95 : 0.75, coat: inner ? 0.2 : 0.8, pat: PAT.cap, fuzz: -0.1 }, { up: true, flip: !inner });
  const wire: Skin = { col: hx('#c98a4a'), rough: 0.3, metal: 0.95 };
  for (const o of [0, Math.PI]) g.tube(Array.from({ length: 28 }, (_, i) => { const t = (i / 27) * TAU, q = t * 9 + o; const rr = R * 1.03 + 0.011 * Math.cos(q); const p = P([Math.cos(t) * rr, 0.028 + 0.011 * Math.sin(q), Math.sin(t) * rr]); return [...p, 0.0075]; }), 4, wire);
  both(s => g.tube([[...P([0.0, 0.03, 0.19 * s]), 0.0085], [0.745, 0.62, 0.275 * s, 0.0085], [0.765, 0.47, 0.305 * s, 0.0085], [0.79, 0.32, 0.24 * s, 0.0085], [0.8, 0.23, 0.0, 0.0085]], 4, wire, 7));
  return { body: g, rig: { legs, stride: 1.15, duty: 0.6, lift: 0.085, bob: 0.03, roll: 0.045, yaw: 0.04, pitch: 0.02, feel: [0.1, 0.12, 8], head: [0.4, 0.5, 0.13, 0.07, 0.3], tail: [-1.2, 0.34, 3.0, 2.2], pulse: [0.018, 0.45, 3], fur: [0.085, 0.95, 92, 0.35], special: 1 } };
}

export const MODELS: Record<EnemyKind, () => Model> = { ant, mite, fly, weevil, slug, moth, roach, pillbug, puffball, spore, spider, queen, mouse, rat };
