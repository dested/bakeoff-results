// The porcelain cabinet. Each model returns {f, mask(x,y,z,o), ...}; o = signed distances
// [accent, gold, ink], negative inside. Design space is roughly final space; build.mjs normalises.
import { smin, smax, clamp, step, mix, at, ell, sph, torus, tube, cone, poly2, stroke2, cache2, spin, rev } from './sdf.mjs';
const { sqrt, abs, min, max, PI, sin, cos, atan2, exp } = Math;
const FAR = 9;
const ground = (f, k = 0.012) => (x, y, z) => smax(f(x, y, z), -y, k);

// ---------------------------------------------------------------- vessels
function moonjar() {
  const body = poly2([[0, 0.03], [0.16, 0.03], [0.2, 0.0], [0.24, 0.0], [0.256, 0.022], [0.262, 0.052], [0.37, 0.14], [0.495, 0.33], [0.525, 0.52], [0.47, 0.71], [0.35, 0.85], [0.262, 0.905], [0.25, 0.94], [0.252, 0.975], [0.232, 0.998], [0.208, 0.98], [0.2, 0.92], [0.2, 0.84], [0.14, 0.76], [0, 0.74]]);
  const g = cache2(body, 0.55, 0, 1);
  const f = (x, y, z) => { // ever so slightly out of true, as the real ones are
    const b = step(0.1, 0.5, y) * (1 - step(0.6, 0.95, y)), a = atan2(z, x);
    return g(sqrt(x * x + z * z) - 0.008 * b * cos(2 * a + 0.6), y);
  };
  return { f, hi: 4600, mask: (x, y, z, o) => { const r = sqrt(x * x + z * z); o[1] = max(0.958 - y, 0.19 - r); } };
}

function meiping() {
  const g = cache2(poly2([[0, 0.025], [0.11, 0.025], [0.14, 0.0], [0.168, 0.0], [0.182, 0.03], [0.178, 0.14], [0.2, 0.34], [0.265, 0.56], [0.312, 0.72], [0.29, 0.845], [0.19, 0.918], [0.09, 0.938], [0.072, 0.955], [0.082, 0.975], [0.098, 0.99], [0.09, 1.0], [0.06, 0.985], [0.048, 0.95], [0.05, 0.88], [0, 0.85]]), 0.33, 0, 1);
  return { f: spin(g), hi: 4200, mask: (x, y, z, o) => { o[1] = 0.966 - y; } };
}

function amphora() {
  const g = cache2(poly2([[0, 0.03], [0.1, 0.03], [0.13, 0.0], [0.165, 0.0], [0.17, 0.03], [0.1, 0.07], [0.085, 0.1], [0.15, 0.17], [0.255, 0.33], [0.3, 0.5], [0.265, 0.64], [0.15, 0.715], [0.105, 0.76], [0.098, 0.84], [0.118, 0.92], [0.165, 0.95], [0.172, 0.98], [0.145, 1.0], [0.105, 0.97], [0.06, 0.88], [0.05, 0.8], [0, 0.77]]), 0.33, 0, 1);
  const body = spin(g);
  const h = tube([[0.08, 0.875, 0, 0.032], [0.19, 0.905, 0, 0.032], [0.295, 0.86, 0, 0.03], [0.315, 0.76, 0, 0.029], [0.265, 0.665, 0, 0.032], [0.21, 0.6, 0, 0.036]]);
  const f = (x, y, z) => smin(body(x, y, z), h(abs(x), y, z), 0.05);
  return { f, R: 0.31, hi: 4800, mask: (x, y, z, o) => {
    const r = sqrt(x * x + z * z);
    o[0] = h(abs(x), y, z) - body(x, y, z); o[1] = min(max(0.945 - y, 0.11 - r), y - 0.032);
  } };
}

function gourd() {
  const g = cache2(poly2([[0, 0.025], [0.13, 0.025], [0.16, 0.0], [0.19, 0.0], [0.21, 0.03], [0.315, 0.14], [0.355, 0.285], [0.31, 0.43], [0.19, 0.525], [0.15, 0.565], [0.185, 0.615], [0.228, 0.7], [0.205, 0.79], [0.125, 0.86], [0.072, 0.91], [0.066, 0.955], [0.078, 0.985], [0.062, 1.0], [0.04, 0.985], [0.036, 0.94], [0.036, 0.87], [0, 0.84]]), 0.38, 0, 1);
  const body = spin(g), cord = torus(0, 0.562, 0, 0.158, 0.027);
  // a sash tied at the waist
  const bow = tube([[0, 0.562, 0.18, 0.022], [0.07, 0.61, 0.245, 0.024], [0.135, 0.6, 0.23, 0.026], [0.125, 0.545, 0.225, 0.024], [0.05, 0.55, 0.215, 0.02], [0, 0.56, 0.19, 0.02]]);
  const tail = tube([[0.01, 0.555, 0.2, 0.022], [0.05, 0.49, 0.262, 0.023], [0.065, 0.4, 0.338, 0.026], [0.085, 0.33, 0.358, 0.03]]);
  const knot = sph(0, 0.562, 0.2, 0.036);
  const sash = (x, y, z) => { const a = abs(x); return smin(smin(cord(x, y, z), knot(x, y, z), 0.03), min(bow(a, y, z), tail(a, y, z)), 0.02); };
  return { f: (x, y, z) => smin(body(x, y, z), sash(x, y, z), 0.014), hi: 4800, R: 0.36, mask: (x, y, z, o) => { o[0] = sash(x, y, z) - body(x, y, z) ; o[1] = 0.95 - y; } };
}

function gingerjar() {
  const g = cache2(poly2([[0, 0.025], [0.18, 0.025], [0.205, 0.0], [0.24, 0.0], [0.256, 0.03], [0.275, 0.12], [0.345, 0.3], [0.395, 0.47], [0.375, 0.62], [0.28, 0.715], [0.205, 0.74], [0, 0.745]]), 0.42, 0, 0.8);
  const l = cache2(poly2([[0, 0.72], [0.2, 0.72], [0.228, 0.73], [0.232, 0.76], [0.226, 0.82], [0.185, 0.885], [0.09, 0.918], [0, 0.924]]), 0.25, 0.7, 1);
  const k2 = cache2(poly2([[0, 0.9], [0.028, 0.905], [0.026, 0.93], [0.05, 0.955], [0.047, 0.985], [0.02, 1.0], [0, 1.0]]), 0.1, 0.88, 1);
  const body = spin(g), lid = spin(l), knob = spin(k2), bead = torus(0, 0.742, 0, 0.229, 0.028);
  return { f: (x, y, z) => smin(smin(smin(body(x, y, z), lid(x, y, z), 0.012), bead(x, y, z), 0.012), knob(x, y, z), 0.02), hi: 4600, mask: (x, y, z, o) => { o[0] = lid(x, y, z) - body(x, y, z); o[1] = min(knob(x, y, z) - lid(x, y, z), bead(x, y, z) - min(lid(x, y, z), body(x, y, z))); } };
}

function teapot() {
  const g = cache2(poly2([[0, 0.03], [0.2, 0.03], [0.235, 0.0], [0.285, 0.0], [0.3, 0.025], [0.302, 0.055], [0.4, 0.12], [0.515, 0.27], [0.53, 0.42], [0.455, 0.58], [0.315, 0.685], [0.265, 0.71], [0, 0.72]]), 0.56, 0, 0.8);
  const l = cache2(poly2([[0, 0.69], [0.22, 0.69], [0.272, 0.7], [0.278, 0.728], [0.25, 0.757], [0.16, 0.815], [0.06, 0.845], [0, 0.85]]), 0.3, 0.6, 0.9);
  const k2 = cache2(poly2([[0, 0.83], [0.036, 0.835], [0.032, 0.865], [0.066, 0.9], [0.072, 0.945], [0.045, 0.99], [0, 1.0]]), 0.1, 0.8, 1);
  const body = spin(g), lid = spin(l), knob = spin(k2);
  const spout = tube([[0.34, 0.27, 0, 0.17], [0.52, 0.31, 0, 0.135], [0.66, 0.42, 0, 0.095], [0.735, 0.56, 0, 0.07], [0.82, 0.69, 0, 0.064], [0.885, 0.745, 0, 0.074]]);
  const bore = tube([[0.775, 0.64, 0, 0.022], [0.83, 0.705, 0, 0.029], [0.885, 0.757, 0, 0.036], [0.96, 0.825, 0, 0.05]]);
  const cut = (x, y, z) => (x - 0.885) * 0.55 + (y - 0.765) * 0.83; // slice the mouth level-ish
  const hnd = tube([[-0.36, 0.6, 0, 0.05], [-0.52, 0.675, 0, 0.046], [-0.7, 0.7, 0, 0.046], [-0.82, 0.6, 0, 0.046], [-0.81, 0.43, 0, 0.044], [-0.68, 0.29, 0, 0.042], [-0.52, 0.235, 0, 0.046], [-0.42, 0.23, 0, 0.05]]);
  const thumb = ell(-0.745, 0.745, 0, 0.055, 0.032, 0.036, 0, 0, 28);
  const han = (x, y, z) => smin(hnd(x, y, z), thumb(x, y, z), 0.05);
  const spo = (x, y, z) => smax(smax(spout(x, y, z), cut(x, y, z), 0.03), -bore(x, y, z), 0.02);
  const f = (x, y, z) => {
    let d = smin(body(x, y, z), spo(x, y, z), 0.1);
    d = smin(d, han(x, y, z), 0.07);
    d = smin(d, lid(x, y, z), 0.03);
    return smin(d, knob(x, y, z), 0.03);
  };
  return { f, R: 0.53, hi: 5000, mask: (x, y, z, o) => {
    const b = body(x, y, z), L = lid(x, y, z);
    o[0] = min(L - b, han(x, y, z) - b);
    o[1] = min(knob(x, y, z) - L, max(-0.045 - cut(x, y, z), 0.7 - x));
  } };
}

// midline strokes give the plump round lip of real porcelain
function cupShape(hand = 1, fat = 1) {
  const st = stroke2([[0, 0.12, 0.09], [0.2, 0.12, 0.09], [0.42, 0.165, 0.09], [0.6, 0.3, 0.087], [0.69, 0.51, 0.08], [0.715, 0.73, 0.072], [0.765, 0.96, 0.068]].map(([a, b, c]) => [a, b, c * hand]));
  const ft = stroke2([[0.315, 0.03, 0.06], [0.3, 0.12, 0.09]]);
  const g = cache2((r, y) => smin(st(r, y), ft(r, y), 0.07), 0.82, 0, 1);
  const cav = cache2(poly2([[0, 0.12], [0.2, 0.12], [0.42, 0.165], [0.6, 0.3], [0.69, 0.51], [0.715, 0.73], [0.765, 0.96, 1], [0.8, 1.15, 1], [0, 1.15]]), 0.82, 0.1, 1.2);
  const body = spin(g), cv = spin(cav);
  const h = tube([[0.69, 0.79, 0, 0.062], [0.87, 0.865, 0, 0.06], [1.06, 0.83, 0, 0.06], [1.14, 0.67, 0, 0.06], [1.07, 0.49, 0, 0.058], [0.89, 0.355, 0, 0.058], [0.63, 0.31, 0, 0.066]].map(([a, b, c, r]) => [a, b, c, r * fat]));
  const curl = ell(1.07, 0.915, 0, 0.082, 0.045, 0.052, 0, 0, -28);
  const han = (x, y, z) => smax(smin(h(x, y, z), curl(x, y, z), 0.06), -cv(x, y, z), 0.01);
  return { body, han, f: (x, y, z) => smin(body(x, y, z), han(x, y, z), 0.07) };
}
function teacup() {
  const c = cupShape();
  return { f: c.f, R: 0.77, hi: 4800, h: 0.0145, mask: (x, y, z, o) => {
    const r = sqrt(x * x + z * z);
    o[0] = c.han(x, y, z) - c.body(x, y, z); o[1] = min(max(0.94 - y, r - 0.85), max(y - 0.032, 0.22 - r));
  } };
}

function jug() {
  const st = stroke2([[0, 0.075, 0.07], [0.15, 0.075, 0.07], [0.26, 0.12, 0.066], [0.335, 0.25, 0.06], [0.335, 0.4, 0.056], [0.25, 0.58, 0.052], [0.19, 0.72, 0.05], [0.2, 0.84, 0.048], [0.245, 0.95, 0.046]]);
  const ft = stroke2([[0.205, 0.022, 0.044], [0.2, 0.08, 0.07]]);
  const g = cache2((r, y) => smin(st(r, y), ft(r, y), 0.06), 0.4, 0, 1);
  const cv = cache2(poly2([[0, 0.075], [0.15, 0.075], [0.26, 0.12], [0.335, 0.25], [0.335, 0.4], [0.25, 0.58], [0.19, 0.72], [0.2, 0.84], [0.245, 0.95, 1], [0.28, 1.2, 1], [0, 1.2]]), 0.4, 0, 1.2);
  const warp = (G) => (x, y, z) => {
    const r = sqrt(x * x + z * z) + 1e-9, c = max(0, x / r), u = step(0.6, 1, y), c4 = c * c * c * c, b = max(0, -x / r);
    return G(r - 0.17 * u * c4 * c + 0.02 * u * (1 - c4) * (1 - b), y - u * (0.075 * c4 + 0.03 * b * b));
  };
  const body = warp(g), cav = warp(cv);
  const h = tube([[-0.2, 0.86, 0, 0.034], [-0.32, 0.935, 0, 0.034], [-0.455, 0.9, 0, 0.034], [-0.51, 0.75, 0, 0.034], [-0.47, 0.56, 0, 0.034], [-0.38, 0.42, 0, 0.034], [-0.29, 0.34, 0, 0.04]]);
  const han = (x, y, z) => smax(h(x, y, z), -cav(x, y, z), 0.01);
  return { f: (x, y, z) => smin(body(x, y, z), han(x, y, z), 0.05), R: 0.36, hi: 4800, mask: (x, y, z, o) => {
    const r = sqrt(x * x + z * z) + 1e-9, c = max(0, x / r), u = step(0.6, 1, y), b = max(0, -x / r);
    o[0] = han(x, y, z) - body(x, y, z); o[1] = max(0.925 - (y - u * (0.075 * c ** 4 + 0.03 * b * b)), -x - 0.3);
  } };
}

function candlestick() {
  const g = cache2(poly2([[0, 0.02], [0.19, 0.02], [0.22, 0.0], [0.252, 0.0], [0.268, 0.025], [0.24, 0.06], [0.14, 0.095], [0.075, 0.14], [0.068, 0.17], [0.1, 0.2], [0.1, 0.225], [0.06, 0.25], [0.058, 0.28], [0.1, 0.36], [0.105, 0.42], [0.065, 0.5], [0.048, 0.545], [0.08, 0.572], [0.08, 0.592], [0.05, 0.615], [0.07, 0.64], [0.165, 0.665], [0.18, 0.69], [0.165, 0.7], [0.1, 0.685], [0, 0.68]]), 0.3, 0, 0.75);
  const body = spin(g);
  const c = cache2(poly2([[0, 0.66], [0.07, 0.66], [0.072, 0.7], [0.066, 0.74], [0.064, 0.82], [0.06, 0.848], [0.04, 0.85], [0, 0.84]]), 0.1, 0.6, 0.9);
  const cs = spin(c), drip = tube([[0.052, 0.84, 0.02, 0.018], [0.066, 0.8, 0.026, 0.019], [0.066, 0.765, 0.027, 0.024]]), drip2 = tube([[-0.03, 0.84, 0.05, 0.018], [-0.032, 0.8, 0.062, 0.022]]);
  const candle = (x, y, z) => smin(cs(x, y, z), min(drip(x, y, z), drip2(x, y, z)), 0.03);
  const flame = tube([[0, 0.845, 0, 0.018], [0.004, 0.885, 0, 0.042], [-0.004, 0.93, 0, 0.032], [0.012, 0.985, 0, 0.012]]);
  return { f: (x, y, z) => smin(smin(body(x, y, z), candle(x, y, z), 0.02), flame(x, y, z), 0.02), hi: 4200, mask: (x, y, z, o) => {
    o[0] = candle(x, y, z) - body(x, y, z);
    const ring = (a, b) => max(a - y, y - b);
    o[1] = min(flame(x, y, z) - cs(x, y, z), ring(0.192, 0.235), ring(0.562, 0.602), max(ring(0.672, 0.72), 0.13 - sqrt(x * x + z * z)));
  } };
}

function bell() { // designed standing at 0..1, loop on top; build shifts it to -1..0
  const st = stroke2([[0, 0.79, 0.085], [0.12, 0.775, 0.08], [0.215, 0.7, 0.07], [0.26, 0.56, 0.062], [0.295, 0.36, 0.06], [0.35, 0.18, 0.06], [0.445, 0.06, 0.066]]);
  const rim = torus(0, 0.045, 0, 0.445, 0.044);
  const s = spin(cache2(st, 0.5, 0, 0.85)), loop = torus(0, 0.905, 0, 0.066, 0.029, 90), collar = torus(0, 0.812, 0, 0.055, 0.03);
  const stem = cone(0, 0.76, 0, 0.024, 0, 0.1, 0, 0.032), ball = sph(0, 0.03, 0, 0.088);
  const band = torus(0, 0.62, 0, 0.272, 0.028);
  const clap = (x, y, z) => smin(stem(x, y, z), ball(x, y, z), 0.04);
  const shell = (x, y, z) => smin(smin(s(x, y, z), rim(x, y, z), 0.05), band(x, y, z), 0.02);
  const top = (x, y, z) => smin(loop(x, y, z), collar(x, y, z), 0.03);
  return { f: (x, y, z) => min(smin(shell(x, y, z), top(x, y, z), 0.025), clap(x, y, z) + 0 * x), hang: true, hi: 4600, base: 0.49, h: 0.0115, mask: (x, y, z, o) => {
    const q = shell(x, y, z); o[0] = clap(x, y, z) - q; o[1] = min(top(x, y, z) - q, rim(x, y, z) - s(x, y, z), band(x, y, z) - s(x, y, z));
  } };
}

function cup_stack() {
  const c = cupShape(1.75, 1.4), full = spin(cache2(poly2([[0, 0.1], [0.4, 0.12], [0.6, 0.3], [0.68, 0.51], [0.71, 0.73], [0.75, 0.97, 1], [0, 1.03]]), 0.8, 0, 1.1, 1 / 110));
  const sp = stroke2([[0, 0.08, 0.13], [0.4, 0.07, 0.13], [0.62, 0.11, 0.13], [0.86, 0.2, 0.125], [1.08, 0.27, 0.12]]), sf = stroke2([[0.46, 0.03, 0.08], [0.45, 0.07, 0.12]]);
  const sau = spin(cache2((r, y) => smin(sp(r, y), sf(r, y), 0.06), 1.15, 0, 0.35, 1 / 110));
  // [x, y, z, tiltX, yaw, tiltZ, scale]; only the top cup is open, the others hold the next saucer
  const L = [[0, 0, 0, 0, 25, 0, 0.235], [0.028, 0.252, 0.012, 3, 150, -5, 0.222], [-0.022, 0.492, 0.02, -5, 275, 6, 0.21], [0.03, 0.72, -0.005, 8, 40, -8, 0.2]];
  const Cs = [], Ss = [], Rs = [];
  L.forEach(([x, y, z, a, b, d, s], i) => {
    Ss.push(at(sau, x, y, z, a, b, d, s)); Rs.push(at((u, v, w) => max(1.045 - v, v - 1.25, sqrt(u * u + w * w) - 0.86), x, y, z, a, b, d, s));
    Cs.push(at((u, v, w) => { const q = c.f(u, v - 0.1, w); return i < 3 ? smin(q, full(u, v - 0.1, w), 0.04) : q; }, x, y, z, a, b, d, s));
  });
  const all = (A, x, y, z) => min(A[0](x, y, z), A[1](x, y, z), A[2](x, y, z), A[3](x, y, z));
  return { f: (x, y, z) => smin(all(Ss, x, y, z), all(Cs, x, y, z), 0.012), imp: [1, 2, 1], aoGamma: 0.7, hi: 5000, lo: 900, h: 0.0085, R: 0.26, mask: (x, y, z, o) => { const S = all(Ss, x, y, z), C = all(Cs, x, y, z); o[0] = S - C; o[1] = max(all(Rs, x, y, z), C - S); } };
}

// ---------------------------------------------------------------- pagoda
function pagoda() {
  const P = 4, rho = (x, z) => { x = abs(x); z = abs(z); const m = max(x, z) + 1e-9, a = x / m, b = z / m; return m * (a ** P + b ** P) ** (1 / P); };
  // [eave radius, eave height, top radius, rise, corner lift]
  const T = [[0.435, 0.262, 0.205, 0.1, 0.1], [0.345, 0.492, 0.15, 0.09, 0.085], [0.265, 0.692, 0.02, 0.165, 0.07]];
  const tiers = T.map(([R, y, rt, H, l]) => [R, y, l, cache2(poly2([[0, 0.02], [R * 0.6, 0.016], [R * 0.9, -0.004], [R * 0.98, -0.01], [R, 0.011], [R * 0.955, 0.034], [R * 0.82, 0.046], [mix(rt, R, 0.45), 0.034 + H * 0.28], [mix(rt, R, 0.15), 0.03 + H * 0.68], [rt, 0.03 + H, 1], [0, 0.03 + H]]), R + 0.1, -0.1, H + 0.05)]);
  const walls = [[0.275, 0.05, 0.3], [0.2, 0.33, 0.53], [0.14, 0.55, 0.73]];
  const roofs = (x, y, z) => {
    let d = 9; const r = rho(x, z), c = (2 * abs(x * z)) / (x * x + z * z + 1e-6), c3 = c * c * c;
    for (const [R, y0, l, g] of tiers) { const u = min(1.2, r / R), e = g(r, y - y0 - l * c3 * u * u * u); if (e < d) d = e; }
    return d * 0.85;
  };
  const wall = (x, y, z) => { let d = 9; const r = rho(x, z); for (const [w, a, b] of walls) d = min(d, smax(r - w, max(a - y, y - b), 0.03)); return d * 0.9; };
  const plinth = (x, y, z) => { const r = rho(x, z); return smin(smax(r - 0.385, abs(y - 0.022) - 0.022, 0.04), smax(r - 0.325, abs(y - 0.05) - 0.045, 0.04), 0.03) * 0.9; };
  const fin = spin(cache2(poly2([[0, 0.83], [0.06, 0.855], [0.064, 0.872], [0.03, 0.888], [0.028, 0.9], [0.052, 0.922], [0.044, 0.952], [0.02, 0.97], [0.012, 1.0], [0, 1.004]]), 0.1, 0.8, 1));
  const win = (x, y, z) => { // arched openings on the four faces
    x = abs(x); z = abs(z); const a = min(x, z), q = (w, y0, y1) => { const t = y - y1; return t > 0 ? sqrt(a * a + t * t) - w : max(a - w, y0 - y); };
    return min(q(0.066, 0.06, 0.175), q(0.046, 0.385, 0.44), q(0.036, 0.595, 0.645));
  };
  return { f: (x, y, z) => { const wl = wall(x, y, z), w = smax(wl, -smax(win(x, y, z), -wl - 0.024, 0.006), 0.012); return smin(smin(smin(roofs(x, y, z), w, 0.025), plinth(x, y, z), 0.012), fin(x, y, z), 0.015); },
    hi: 5000, lo: 900, h: 0.0105, R: 0.43, aoGamma: 0.62, mask: (x, y, z, o) => {
      const r = roofs(x, y, z), w = min(wall(x, y, z), plinth(x, y, z)); o[0] = r - w; o[1] = fin(x, y, z) - r;
      o[2] = max(win(x, y, z) - 0.002, wall(x, y, z) + 0.005, 0.07 - y);
    } };
}

// ---------------------------------------------------------------- animals
function bull() {
  const barrel = ell(0, 0.47, -0.14, 0.285, 0.265, 0.43), chest = ell(0, 0.5, 0.18, 0.3, 0.31, 0.29), hump = ell(0, 0.765, 0.13, 0.18, 0.19, 0.27, 14), rump = ell(0, 0.49, -0.42, 0.25, 0.25, 0.225);
  const neck = cone(0, 0.61, 0.28, 0.25, 0, 0.48, 0.5, 0.195), dew = tube([[0, 0.3, 0.3, 0.07], [0, 0.265, 0.43, 0.06], [0, 0.28, 0.55, 0.05]]);
  const head = cone(0, 0.455, 0.575, 0.17, 0, 0.275, 0.755, 0.112), muz = ell(0, 0.228, 0.79, 0.135, 0.092, 0.1, 35), poll = ell(0, 0.585, 0.585, 0.125, 0.085, 0.095);
  const horn = tube([[0.08, 0.585, 0.575, 0.072], [0.21, 0.6, 0.585, 0.069], [0.34, 0.625, 0.64, 0.058], [0.41, 0.705, 0.745, 0.042], [0.4, 0.815, 0.825, 0.02]]);
  const ear = ell(0.245, 0.475, 0.52, 0.105, 0.034, 0.058, 20, 25, -26), brow = ell(0.102, 0.478, 0.712, 0.07, 0.029, 0.045, 25, 28, 27);
  const eye = sph(0.124, 0.43, 0.703, 0.035), nos = ell(0.056, 0.238, 0.882, 0.027, 0.018, 0.022, 0, 20, 30);
  const ring = torus(0, 0.155, 0.872, 0.06, 0.0175, 72);
  const legs = [
    tube([[0.15, 0.42, 0.24, 0.13], [0.165, 0.26, 0.33, 0.088], [0.168, 0.13, 0.36, 0.066], [0.17, 0.055, 0.385, 0.07]]),
    tube([[-0.15, 0.42, 0.24, 0.13], [-0.165, 0.29, 0.37, 0.092], [-0.168, 0.2, 0.35, 0.07], [-0.17, 0.135, 0.275, 0.066]]),
    tube([[0.14, 0.46, -0.42, 0.165], [0.16, 0.29, -0.46, 0.1], [0.165, 0.17, -0.53, 0.068], [0.168, 0.055, -0.555, 0.07]]),
    tube([[-0.14, 0.46, -0.4, 0.165], [-0.16, 0.28, -0.37, 0.1], [-0.165, 0.16, -0.42, 0.068], [-0.168, 0.055, -0.405, 0.07]])];
  const hoof = [cone(0.17, 0.07, 0.39, 0.074, 0.17, 0.035, 0.4, 0.091), ((h) => (x, y, z) => smax(h(x, y, z), (0.095 - y) * 0.53 + (0.225 - z) * 0.85 - 0.03, 0.02))(cone(-0.17, 0.12, 0.265, 0.07, -0.171, 0.085, 0.21, 0.086)), cone(0.168, 0.07, -0.553, 0.074, 0.168, 0.035, -0.543, 0.091), cone(-0.168, 0.07, -0.403, 0.074, -0.168, 0.035, -0.393, 0.091)];
  const cuff = (x, y, z) => { // hooves are painted up to a clean line
    const lift = max((y - 0.128) * 0.53 + (z - 0.262) * 0.85, x + 0.05, sqrt((x + 0.17) ** 2 + (y - 0.1) ** 2 + (z - 0.24) ** 2) - 0.13);
    return min(lift, max(y - 0.088, 0.02 - max(x, -z)));
  };
  const tail = tube([[0, 0.6, -0.59, 0.055], [0, 0.7, -0.735, 0.04], [0.015, 0.845, -0.755, 0.035], [0.03, 0.93, -0.635, 0.034], [0.035, 0.875, -0.525, 0.034]]), tuft = ell(0.035, 0.825, -0.5, 0.056, 0.08, 0.056, -14);
  const nearest = (A, x, y, z) => { let d = 9; for (const q of A) { const e = q(x, y, z); if (e < d) d = e; } return d; };
  const f = (x, y, z) => {
    const a = abs(x);
    let d = smin(smin(barrel(x, y, z), chest(x, y, z), 0.18), rump(x, y, z), 0.2);
    d = smin(d, hump(x, y, z), 0.22);
    let h = smin(smin(head(x, y, z), muz(x, y, z), 0.07), poll(x, y, z), 0.07);
    h = smin(h, brow(a, y, z), 0.035);
    d = smin(smin(d, smin(neck(x, y, z), dew(x, y, z), 0.14), 0.18), h, 0.1);
    d = smin(d, horn(a, y, z), 0.035); d = smin(d, ear(a, y, z), 0.035);
    for (let i = 0; i < 4; i++) { d = smin(d, legs[i](x, y, z), i < 2 ? 0.1 : 0.15); d = smin(d, hoof[i](x, y, z), 0.012); }
    d = smin(d, smin(tail(x, y, z), tuft(x, y, z), 0.04), 0.05);
    d = smax(d, -nos(a, y, z), 0.012);
    d = smin(d, eye(a, y, z), 0.008); d = smin(d, ring(x, y, z), 0.008);
    return smax(d, -y, 0.012);
  };
  return { f, hi: 8000, lo: 900, h: 0.0125, center: [0, 0, 0.09], mask: (x, y, z, o) => {
    const a = abs(x); o[0] = min(ear(a, y, z) - 0.004, tuft(x, y, z) - 0.006);
    o[1] = min(ring(x, y, z) - 0.006, max(horn.len * 0.62 - horn.t(a, y, z), horn(a, y, z) - 0.02));
    o[2] = min(eye(a, y, z) - 0.004, nos(a, y, z) - 0.006, cuff(x, y, z));
  } };
}

function cat() {
  const body = ell(0, 0.27, -0.01, 0.235, 0.29, 0.215), belly = ell(0, 0.2, 0.06, 0.2, 0.19, 0.19), haunch = ell(0.165, 0.13, 0.07, 0.115, 0.13, 0.17);
  const head = ell(0, 0.685, 0.02, 0.265, 0.21, 0.215), cheek = ell(0.1, 0.625, 0.12, 0.12, 0.09, 0.11), muzz = ell(0.034, 0.628, 0.222, 0.044, 0.034, 0.03);
  const ear = tube([[0.155, 0.82, 0.005, 0.095], [0.185, 0.905, 0.0, 0.052], [0.203, 0.965, -0.003, 0.018]]), inner = ell(0.175, 0.89, 0.062, 0.042, 0.062, 0.03, -18, 8, -16);
  const foot = ell(0.125, 0.045, 0.235, 0.078, 0.055, 0.1);
  const armU = tube([[0.18, 0.4, 0.03, 0.085], [0.3, 0.45, 0.07, 0.074], [0.365, 0.56, 0.1, 0.068], [0.372, 0.68, 0.12, 0.066], [0.366, 0.755, 0.145, 0.07]]), paw = ell(0.364, 0.778, 0.175, 0.073, 0.062, 0.085, 25);
  const armD = tube([[-0.18, 0.41, 0.04, 0.085], [-0.24, 0.31, 0.12, 0.07], [-0.2, 0.235, 0.215, 0.062], [-0.135, 0.235, 0.26, 0.062]]);
  const coin = ell(-0.035, 0.215, 0.262, 0.085, 0.125, 0.032, -10, 0, 14);
  const collar = torus(0, 0.495, 0.015, 0.19, 0.036, 6), neck = ell(0, 0.495, 0.01, 0.2, 0.075, 0.19, 6), bell = sph(0, 0.452, 0.23, 0.052);
  const tail = tube([[-0.08, 0.1, -0.19, 0.07], [-0.2, 0.07, -0.25, 0.062], [-0.31, 0.08, -0.16, 0.056], [-0.335, 0.11, -0.03, 0.052], [-0.3, 0.13, 0.06, 0.05]]);
  const eye = tube([[0.062, 0.693, 0.25, 0.0145], [0.085, 0.718, 0.24, 0.0155], [0.113, 0.722, 0.225, 0.0155], [0.138, 0.7, 0.205, 0.0145]]);
  const nose = ell(0, 0.655, 0.247, 0.023, 0.016, 0.016);
  const wh = (a, y, z) => { // painted on the cheeks: distance in the xy view, not depth
    const s = (x0, y0, x1, y1) => { const t = clamp(((a - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)); return sqrt((a - x0 - t * (x1 - x0)) ** 2 + (y - y0 - t * (y1 - y0)) ** 2) - 0.0125; };
    return max(min(s(0.165, 0.65, 0.262, 0.672), s(0.162, 0.606, 0.25, 0.592)), 0.02 - z, a - 0.275);
  };
  const f = (x, y, z) => {
    const a = abs(x);
    let d = smin(smin(body(x, y, z), belly(x, y, z), 0.1), haunch(a, y, z), 0.06);
    d = smin(d, armD(x, y, z), 0.05); d = smin(d, smin(armU(x, y, z), paw(x, y, z), 0.04), 0.07);
    d = smin(d, foot(a, y, z), 0.03); d = smin(d, tail(x, y, z), 0.035);
    let h = smin(head(x, y, z), cheek(a, y, z), 0.09); h = smin(h, smax(ear(a, y, z), -inner(a, y, z), 0.025), 0.05); h = smin(h, muzz(a, y, z), 0.03);
    h = smin(h, nose(x, y, z), 0.01); h = min(h, eye(a, y, z) + 0.004);
    d = smin(smin(d, neck(x, y, z), 0.06), h, 0.06); d = smin(d, collar(x, y, z), 0.024);
    d = smin(d, coin(x, y, z), 0.016); d = smin(d, bell(x, y, z), 0.012);
    return smax(d, -y, 0.012);
  };
  return { f, hi: 5000, R: 0.3, h: 0.011, imp: [5, 5, 130], mask: (x, y, z, o, lod) => {
    const a = abs(x); o[0] = min(collar(x, y, z) - 0.004, max(inner(a, y, z) - 0.008, 0.06 - z * 1.0 - 0.06));
    o[1] = min(bell(x, y, z) - 0.004, coin(x, y, z) - 0.004);
    o[2] = min(eye(a, y, z) - 0.003, nose(x, y, z) - 0.003, lod ? 9 : wh(a, y, z)); // whiskers are too fine for the far version
  } };
}

function elephant() {
  const body = ell(0, 0.42, -0.1, 0.265, 0.255, 0.33), chest = ell(0, 0.43, 0.12, 0.23, 0.22, 0.2), head = ell(0, 0.6, 0.27, 0.185, 0.185, 0.175), dome = ell(0.07, 0.72, 0.25, 0.1, 0.085, 0.11), cheek = ell(0.09, 0.52, 0.35, 0.09, 0.08, 0.09);
  const trunk = tube([[0, 0.585, 0.38, 0.115], [0, 0.5, 0.5, 0.092], [0, 0.505, 0.625, 0.074], [0, 0.61, 0.7, 0.061], [0, 0.75, 0.7, 0.052], [0, 0.87, 0.675, 0.047], [0, 0.945, 0.72, 0.048], [0, 0.965, 0.775, 0.052]]);
  const bore = tube([[0, 0.962, 0.765, 0.018], [0, 0.975, 0.84, 0.034]]);
  const earD = ell(0.3, 0.575, 0.2, 0.18, 0.215, 0.04, 0, 28, 12), earL = ell(0.27, 0.45, 0.215, 0.09, 0.13, 0.038, 0, 28, 18);
  const tusk = tube([[0.085, 0.49, 0.41, 0.034], [0.11, 0.44, 0.49, 0.031], [0.118, 0.435, 0.57, 0.024], [0.112, 0.47, 0.635, 0.013]]);
  const leg = [tube([[0.135, 0.36, 0.14, 0.125], [0.14, 0.2, 0.15, 0.102], [0.14, 0.03, 0.155, 0.108]]), tube([[0.14, 0.36, -0.24, 0.135], [0.143, 0.2, -0.265, 0.104], [0.143, 0.03, -0.26, 0.11]])];
  const tail = tube([[0, 0.5, -0.41, 0.03], [0, 0.42, -0.465, 0.025], [0.01, 0.31, -0.475, 0.023], [0.03, 0.235, -0.495, 0.025]]), tuft = ell(0.035, 0.205, -0.5, 0.032, 0.05, 0.032, 10);
  const eye = sph(0.138, 0.628, 0.39, 0.025), toes = [0.06, 0.14, 0.22].flatMap((t, i) => [ell(t, 0.03, 0.155 + [0.075, 0.108, 0.075][i], 0.028, 0.036, 0.02), ell(t + 0.003, 0.03, -0.26 + [0.075, 0.108, 0.075][i], 0.028, 0.036, 0.02)]);
  const tas = [sph(0.238, 0.302, -0.245, 0.029), sph(0.243, 0.302, 0.035, 0.029)];
  const bod = (x, y, z) => { const a = abs(x); let d = smin(body(x, y, z), chest(x, y, z), 0.14); return smin(d, smin(leg[0](a, y, z), leg[1](a, y, z), 0.02), 0.08); };
  const reg = (x, y, z) => smax(abs(z + 0.105) - 0.155, 0.335 - y, 0.04); // extent of the cloth
  const shell = (x, y, z) => smin(body(x, y, z), chest(x, y, z), 0.14) - 0.018;
  const pad = ell(0, 0.68, -0.105, 0.115, 0.05, 0.13);
  const cloth = (x, y, z) => smax(shell(x, y, z), reg(x, y, z), 0.016);
  const ears = (x, y, z) => smin(earD(x, y, z), earL(x, y, z), 0.06);
  const f = (x, y, z) => {
    const a = abs(x);
    let d = bod(x, y, z);
    d = smin(d, cloth(x, y, z), 0.008); d = smin(d, pad(x, y, z), 0.035);
    let h = smin(smin(head(x, y, z), dome(a, y, z), 0.07), cheek(a, y, z), 0.07); h = smin(h, trunk(x, y, z), 0.08);
    h = smin(h, tusk(a, y, z), 0.02); d = smin(d, h, 0.1); d = smin(d, ears(a, y, z), 0.04);
    d = smin(d, min(tas[0](a, y, z), tas[1](a, y, z)), 0.01);
    d = smin(d, smin(tail(x, y, z), tuft(x, y, z), 0.03), 0.03); d = smin(d, eye(a, y, z), 0.006);
    for (const t of toes) d = smin(d, t(a, y, z), 0.008);
    d = smax(d, -bore(x, y, z), 0.015);
    return smax(d, -y, 0.012);
  };
  return { f, hi: 5000, lo: 900, h: 0.0115, R: 0.48, center: [0, 0, 0.1], mask: (x, y, z, o) => {
    const a = abs(x), c = cloth(x, y, z), r = reg(x, y, z), b = bod(x, y, z);
    o[0] = min(max(c - 0.014, r - 0.004), pad(x, y, z) - 0.02, max(earD(a, y, z) + 0.004 - 0.02 + 0.016, ears(a, y, z) + 0.03));
    o[1] = min(max(c - 0.014, abs(r + 0.022) - 0.024), min(tas[0](a, y, z), tas[1](a, y, z)) - 0.004, max(tusk(a, y, z) - 0.006, tusk.len * 0.6 - tusk.t(a, y, z)));
    let t = 9; for (const q of toes) t = min(t, q(a, y, z));
    o[2] = min(eye(a, y, z) - 0.004, tuft(x, y, z) - 0.004, t - 0.003);
  } };
}

function hare() {
  const body = ell(0, 0.25, -0.08, 0.175, 0.235, 0.225, -14), chest = ell(0, 0.3, 0.06, 0.135, 0.19, 0.13, 8), haunch = ell(0.135, 0.145, -0.09, 0.095, 0.145, 0.175);
  const head = ell(0, 0.565, 0.1, 0.12, 0.115, 0.145, 14), muz = ell(0, 0.525, 0.205, 0.066, 0.056, 0.062), cheek = ell(0.055, 0.53, 0.15, 0.065, 0.06, 0.07);
  const earR = tube([[0.045, 0.64, 0.05, 0.034], [0.068, 0.74, 0.02, 0.052], [0.088, 0.85, -0.005, 0.054], [0.098, 0.95, -0.02, 0.03], [0.1, 0.995, -0.025, 0.012]]);
  const earL = tube([[-0.045, 0.64, 0.05, 0.034], [-0.075, 0.74, 0.02, 0.05], [-0.105, 0.835, 0.01, 0.053], [-0.155, 0.895, 0.045, 0.046], [-0.205, 0.875, 0.085, 0.034], [-0.235, 0.825, 0.105, 0.015]]);
  const inR = tube([[0.052, 0.7, 0.075, 0.012], [0.07, 0.76, 0.07, 0.025], [0.088, 0.85, 0.048, 0.026], [0.098, 0.93, 0.012, 0.01]]), inL = tube([[-0.058, 0.7, 0.075, 0.012], [-0.08, 0.76, 0.07, 0.025], [-0.108, 0.82, 0.062, 0.026], [-0.155, 0.865, 0.09, 0.02], [-0.195, 0.855, 0.12, 0.012]]);
  const fore = tube([[0.07, 0.27, 0.12, 0.062], [0.072, 0.14, 0.165, 0.042], [0.072, 0.045, 0.185, 0.04]]), pawF = ell(0.072, 0.034, 0.215, 0.044, 0.036, 0.062), hind = ell(0.155, 0.036, 0.065, 0.052, 0.04, 0.135);
  const scut = sph(0, 0.135, -0.315, 0.078), eye = ell(0.098, 0.585, 0.165, 0.021, 0.027, 0.025, 0, 35), nose = ell(0, 0.545, 0.262, 0.02, 0.013, 0.014);
  const collar = torus(0, 0.44, 0.06, 0.105, 0.019, 20), tag = sph(0, 0.395, 0.177, 0.028);
  const ears = (x, y, z) => min(smax(earR(x, y, z), -inR(x, y, z), 0.02), smax(earL(x, y, z), -inL(x, y, z), 0.02));
  const f = (x, y, z) => {
    const a = abs(x);
    let d = smin(body(x, y, z), chest(x, y, z), 0.1); d = smin(d, haunch(a, y, z), 0.045);
    d = smin(d, smin(fore(a, y, z), pawF(a, y, z), 0.03), 0.04); d = smin(d, hind(a, y, z), 0.025); d = smin(d, scut(x, y, z), 0.025);
    let h = smin(smin(head(x, y, z), cheek(a, y, z), 0.05), muz(x, y, z), 0.05); h = smin(h, ears(x, y, z), 0.04); h = smin(h, eye(a, y, z), 0.006); h = smin(h, nose(x, y, z), 0.008);
    d = smin(d, h, 0.07); d = smin(d, collar(x, y, z), 0.02); d = smin(d, tag(x, y, z), 0.01);
    return smax(d, -y, 0.012);
  };
  return { f, hi: 5000, h: 0.0105, center: [0, 0, -0.03], mask: (x, y, z, o) => {
    const a = abs(x); o[0] = min(inR(x, y, z), inL(x, y, z)) - 0.006; o[0] = min(o[0], scut(x, y, z) - 0.006);
    o[1] = min(collar(x, y, z) - 0.004, tag(x, y, z) - 0.004);
    o[2] = min(eye(a, y, z) - 0.004, nose(x, y, z) - 0.004);
  } };
}

function songbird() {
  const body = ell(0, 0.42, 0.0, 0.285, 0.265, 0.33, 12), head = ell(0, 0.685, 0.17, 0.195, 0.185, 0.195), breast = ell(0, 0.42, 0.13, 0.25, 0.24, 0.23);
  const beak = tube([[0, 0.67, 0.33, 0.062], [0, 0.662, 0.41, 0.036], [0, 0.65, 0.475, 0.012]]);
  const tail = at((x, y, z) => { const w = mix(0.05, 0.115, clamp((z + 0.02) / 0.4)); return 0.9 * (smax(smax(abs(x) - w, abs(y) - 0.012, 0.03), max(abs(z - 0.17) - 0.23, z - 0.32 - 0.75 * abs(x)), 0.04) - 0.02); }, 0, 0.56, -0.24, -128, 0, 0);
  const wing = ell(0.258, 0.44, -0.06, 0.062, 0.145, 0.24, 24, 8, 8), wt = tube([[0.265, 0.45, -0.1, 0.075], [0.235, 0.5, -0.28, 0.05], [0.185, 0.565, -0.4, 0.018]]);
  const eye = sph(0.142, 0.722, 0.292, 0.032), base = spin(cache2(poly2([[0, 0], [0.2, 0.0], [0.225, 0.015], [0.21, 0.05], [0.15, 0.085], [0.12, 0.13], [0.13, 0.19], [0, 0.22]]), 0.3, 0, 0.25));
  const wings = (x, y, z) => smin(wing(x, y, z), wt(x, y, z), 0.07);
  const f = (x, y, z) => {
    const a = abs(x);
    let d = smin(smin(body(x, y, z), breast(x, y, z), 0.12), head(x, y, z), 0.13);
    d = smin(d, tail(x, y, z), 0.09); d = smin(d, wings(a, y, z), 0.018); d = smin(d, beak(x, y, z), 0.025); d = smin(d, eye(a, y, z), 0.008);
    return smin(d, base(x, y, z), 0.03);
  };
  return { f, hi: 4600, R: 0.36, mask: (x, y, z, o) => {
    const a = abs(x), b = min(body(x, y, z), breast(x, y, z)); o[0] = min(wings(a, y, z) - 0.006, tail(x, y, z) - smin(b, 9, 1) + 0.0);
    o[1] = min(beak(x, y, z) - 0.01, max(y - 0.045, -y - 1)); o[2] = eye(a, y, z) - 0.004;
  } };
}

function koi() {
  // a fat carp bent like a C in the xy plane, flank to the front, riding a curl of wave
  const pts = [[-0.36, 0.865, 0.05, 0.072], [-0.315, 0.765, 0.045, 0.122], [-0.235, 0.61, 0.03, 0.165], [-0.11, 0.47, 0.01, 0.176], [0.05, 0.405, 0, 0.15], [0.19, 0.45, 0, 0.105], [0.27, 0.56, 0.0, 0.066], [0.295, 0.66, 0.0, 0.048]];
  const spine = tube(pts);
  const sq = (x, y, z) => spine(x, y, z * 1.22) * 0.9;
  const flat = (f, s, zo = 0) => (x, y, z) => f(x, y, (z - zo) * s) / (1 + 0.28 * (s - 1)); // flattened fins
  const tailA = flat(tube([[0.29, 0.65, 0, 0.05], [0.305, 0.77, 0.01, 0.07], [0.27, 0.9, 0.03, 0.072], [0.18, 0.99, 0.05, 0.03]]), 1.9), tailB = flat(tube([[0.29, 0.65, 0, 0.05], [0.365, 0.745, -0.01, 0.07], [0.455, 0.81, -0.03, 0.07], [0.555, 0.815, -0.05, 0.028]]), 1.9);
  const dors = flat(tube([[-0.14, 0.7, 0.02, 0.04], [-0.07, 0.71, 0.01, 0.07], [0.01, 0.645, 0, 0.075], [0.085, 0.58, 0, 0.06], [0.15, 0.535, 0, 0.035]]), 1.9);
  const pec = ell(-0.27, 0.46, 0.19, 0.078, 0.14, 0.032, -42, 0, -34), pec2 = ell(-0.27, 0.46, -0.17, 0.078, 0.14, 0.032, 42, 0, -34), anal = flat(tube([[0.19, 0.42, 0, 0.04], [0.28, 0.37, 0, 0.045], [0.34, 0.385, 0, 0.018]]), 1.8);
  const lip = torus(-0.375, 0.918, 0.048, 0.036, 0.0185, 0, 0, 26), mouth = ell(-0.382, 0.935, 0.048, 0.028, 0.05, 0.026, 0, 0, 26);
  const eye = (x, y, z) => { const c = abs(z - 0.046); return sqrt((x + 0.318) ** 2 + (y - 0.82) ** 2 + (c - 0.073) ** 2) - 0.03; };
  const barb = tube([[-0.405, 0.85, 0.095, 0.0175], [-0.45, 0.815, 0.125, 0.0165], [-0.452, 0.755, 0.145, 0.0145]], 5);
  const mound = ell(0, 0.0, 0, 0.36, 0.15, 0.25), curl1 = tube([[0.28, 0.07, 0.03, 0.075], [0.335, 0.17, 0.04, 0.062], [0.295, 0.265, 0.05, 0.05], [0.215, 0.265, 0.06, 0.042], [0.2, 0.205, 0.065, 0.034]]), curl2 = tube([[-0.25, 0.06, 0.06, 0.08], [-0.335, 0.14, 0.07, 0.06], [-0.35, 0.225, 0.07, 0.045], [-0.29, 0.265, 0.075, 0.037]]), swell = ell(-0.02, 0.17, 0.0, 0.17, 0.17, 0.15), curl3 = tube([[0.05, 0.08, 0.16, 0.08], [0.09, 0.16, 0.21, 0.055], [0.06, 0.225, 0.2, 0.042], [0.01, 0.215, 0.205, 0.034]]);
  const wave = (x, y, z) => smin(smin(smin(mound(x, y, z), swell(x, y, z), 0.12), min(curl1(x, y, z), curl2(x, y, z)), 0.07), curl3(x, y, z), 0.06);
  const fins = (x, y, z) => min(smin(tailA(x, y, z), tailB(x, y, z), 0.03), dors(x, y, z), min(pec(x, y, z), pec2(x, y, z), anal(x, y, z)));
  const fish = (x, y, z) => { let d = smin(sq(x, y, z), lip(x, y, z), 0.03); d = smax(d, -mouth(x, y, z), 0.015); return d; };
  const f = (x, y, z) => {
    let d = smin(fish(x, y, z), fins(x, y, z), 0.035); d = smin(d, min(barb(x, y, z), barb(x, y, 0.1 - z)), 0.012); d = smin(d, eye(x, y, z), 0.006);
    return smax(smin(d, wave(x, y, z), 0.025), -y, 0.012);
  };
  return { f, hi: 5000, h: 0.0115, R: 0.36, mask: (x, y, z, o) => {
    const b = fish(x, y, z); o[0] = min(fins(x, y, z) - b + 0.008, wave(x, y, z) - min(b, fins(x, y, z)));
    const spot = min(sph(-0.2, 0.83, 0.05, 0.115)(x, y, z), sph(-0.03, 0.6, 0.14, 0.11)(x, y, z), sph(-0.06, 0.58, -0.12, 0.1)(x, y, z), sph(0.21, 0.56, 0.02, 0.085)(x, y, z));
    o[1] = min(max(spot, b - 0.01, b - fins(x, y, z)), lip(x, y, z) - 0.006, min(barb(x, y, z), barb(x, y, 0.1 - z)) - 0.004);
    o[2] = eye(x, y, z) - 0.004;
  } };
}

function owl() {
  const body = ell(0, 0.4, 0, 0.3, 0.39, 0.265), head = ell(0, 0.725, 0.01, 0.272, 0.205, 0.235), tuft = tube([[0.15, 0.83, 0.05, 0.07], [0.2, 0.92, 0.045, 0.04], [0.235, 0.99, 0.03, 0.014]]);
  const disc = ell(0.105, 0.735, 0.195, 0.125, 0.125, 0.052, -6, 22), dish = ell(0.112, 0.738, 0.272, 0.088, 0.09, 0.045, -6, 22), ring = torus(0.108, 0.737, 0.235, 0.072, 0.0165, 84, 22, 0), eye = sph(0.107, 0.737, 0.222, 0.044);
  const beak = tube([[0, 0.71, 0.235, 0.03], [0, 0.665, 0.272, 0.028], [0, 0.615, 0.268, 0.01]]);
  const wing = ell(0.275, 0.42, -0.02, 0.065, 0.26, 0.17, 10, 0, 7), wtip = tube([[0.28, 0.35, -0.06, 0.06], [0.25, 0.2, -0.13, 0.045], [0.2, 0.09, -0.19, 0.02]]);
  const tail = ell(0, 0.1, -0.2, 0.11, 0.1, 0.1, -30), toe = [0.055, 0.105, 0.155].map((x, i) => ell(x, 0.03, 0.215 - (i === 2 ? 0.012 : 0), 0.026, 0.034, 0.062)), foot = spin(cache2(poly2([[0, 0], [0.19, 0.0], [0.21, 0.02], [0.2, 0.07], [0, 0.1]]), 0.3, 0, 0.2));
  const wings = (x, y, z) => smin(wing(x, y, z), wtip(x, y, z), 0.08), toes = (x, y, z) => min(toe[0](x, y, z), toe[1](x, y, z), toe[2](x, y, z));
  const f = (x, y, z) => {
    const a = abs(x);
    let d = smin(body(x, y, z), head(x, y, z), 0.1); d = smin(d, tuft(a, y, z), 0.07); d = smin(d, tail(x, y, z), 0.06); d = smin(d, foot(x, y, z), 0.05);
    d = smin(d, smax(disc(a, y, z), -dish(a, y, z), 0.02), 0.025); d = smin(d, wings(a, y, z), 0.016);
    d = smin(d, eye(a, y, z), 0.006); d = smin(d, ring(a, y, z), 0.008); d = smin(d, beak(x, y, z), 0.012); d = smin(d, toes(a, y, z), 0.01);
    return smax(d, -y, 0.012);
  };
  return { f, hi: 4800, mask: (x, y, z, o) => {
    const a = abs(x); o[0] = min(wings(a, y, z) - 0.006, max(tuft(a, y, z) - 0.01, 0.86 - y));
    o[1] = min(ring(a, y, z) - 0.005, beak(x, y, z) - 0.006, toes(a, y, z) - 0.004); o[2] = eye(a, y, z) - 0.005;
  } };
}

function dancer() {
  const sk = cache2(poly2([[0, 0.05], [0.2, 0.04], [0.275, 0.004], [0.318, 0.004], [0.322, 0.035], [0.285, 0.11], [0.225, 0.22], [0.15, 0.36], [0.085, 0.46], [0.052, 0.515], [0.045, 0.55], [0, 0.56]]), 0.36, 0, 0.6);
  const sway = (f) => (x, y, z) => f(x - 0.028 * sin(y * 5.2) * step(0.1, 0.6, y), y, z);
  const skirt = (x, y, z) => { const r = sqrt(x * x + z * z), a = atan2(z, x), u = 1 - step(0.05, 0.5, y); return 0.9 * sk(r * (1 + 0.055 * u * cos(7 * a + 5 * y)), y + 0.012 * u * cos(7 * a + 5 * y) * step(0.1, 0.3, r)); };
  const waist = tube([[0, 0.5, 0, 0.05], [0, 0.565, 0.0, 0.05], [0, 0.635, 0.006, 0.068], [0, 0.69, 0.0, 0.055]]), sh = ell(0, 0.69, 0, 0.088, 0.034, 0.045), bust = ell(0.032, 0.635, 0.04, 0.036, 0.036, 0.034), neck = cone(0, 0.69, 0, 0.026, 0, 0.765, 0.004, 0.024);
  const head = ell(0, 0.81, 0.006, 0.055, 0.067, 0.06), hair = ell(0, 0.828, -0.013, 0.063, 0.064, 0.062), bun = sph(0, 0.89, -0.045, 0.036), nose = ell(0, 0.802, 0.066, 0.009, 0.012, 0.01);
  const armR = tube([[0.078, 0.692, 0, 0.032], [0.158, 0.735, 0.008, 0.0275], [0.196, 0.815, 0.018, 0.025], [0.165, 0.9, 0.028, 0.022], [0.1, 0.958, 0.032, 0.02], [0.045, 0.982, 0.032, 0.018]]);
  const armL = tube([[-0.078, 0.692, 0, 0.032], [-0.158, 0.73, 0.008, 0.0275], [-0.2, 0.805, 0.018, 0.025], [-0.172, 0.89, 0.028, 0.022], [-0.11, 0.95, 0.032, 0.02], [-0.05, 0.978, 0.032, 0.018]]);
  const belt = torus(0, 0.518, 0, 0.053, 0.017), neckl = torus(0, 0.715, 0.004, 0.034, 0.01, 12);
  const hairF = (x, y, z) => smin(smax(hair(x, y, z), z - 0.03 - (y - 0.83) * 0.4, 0.01), bun(x, y, z), 0.012);
  const top = (x, y, z) => smin(smin(waist(x, y, z), sh(x, y, z), 0.04), bust(abs(x), y, z), 0.03);
  const g = (x, y, z) => {
    let d = smin(skirt(x, y, z), top(x, y, z), 0.04); d = smin(d, neck(x, y, z), 0.025); d = smin(d, min(armR(x, y, z), armL(x, y, z)), 0.025);
    let h = smin(head(x, y, z), nose(x, y, z), 0.012); h = smin(h, hairF(x, y, z), 0.005); d = smin(d, h, 0.012);
    d = smin(d, belt(x, y, z), 0.01); return smin(d, neckl(x, y, z), 0.006);
  };
  return { f: sway(g), hi: 5000, h: 0.0095, R: 0.32, mask: (X, y, z, o) => {
    const x = X - 0.028 * sin(y * 5.2) * step(0.1, 0.6, y);
    const t = top(x, y, z); o[0] = max(t - skirt(x, y, z), t - min(armR(x, y, z), armL(x, y, z)) - 0.0, y - 0.7, t - 0.02);
    o[1] = min(belt(x, y, z) - 0.004, neckl(x, y, z) - 0.003, max(skirt(x, y, z) - 0.02, y - 0.04, 0.2 - sqrt(x * x + z * z))); o[2] = hairF(x, y, z) - 0.003;
  } };
}

// ---------------------------------------------------------------- shards
function shard(poly, rimAt, bend) {
  // a broken piece of plate: dished slab cut by a jagged polygon; rimAt = plate rim radius and centre
  const N = poly.length, T = 0.045;
  const p2 = (x, z) => { let best = 9, ins = false; for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) ins = !ins; const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); best = min(best, (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2); } return ins ? -sqrt(best) : sqrt(best); };
  const [cx, cz, R] = rimAt;
  const hgt = (r) => bend * step(0.15 * R, R, r) * 1.0;
  let n = 0, A = [0, 0, 0, 0, 0, 0, 0, 0]; // least-squares plane under the piece
  for (let x = -0.6; x < 0.65; x += 0.02) for (let z = -0.6; z < 0.65; z += 0.02) if (p2(x, z) < 0) { const h = hgt(sqrt((x - cx) ** 2 + (z - cz) ** 2)); n++; A[0] += x; A[1] += z; A[2] += h; A[3] += x * x; A[4] += x * z; A[5] += z * z; A[6] += x * h; A[7] += z * h; }
  const [mx, mz, mh] = A.map((v) => v / n), xx = A[3] / n - mx * mx, xz = A[4] / n - mx * mz, zz = A[5] / n - mz * mz, xh = A[6] / n - mx * mh, zh = A[7] / n - mz * mh, dt = xx * zz - xz * xz, bx = (xh * zz - zh * xz) / dt, bz = (zh * xx - xh * xz) / dt;
  const f = (x, y, z) => {
    const r = sqrt((x - cx) ** 2 + (z - cz) ** 2), s = 0.92 * (abs(y - (hgt(r) - mh - bx * (x - mx) - bz * (z - mz))) - T);
    const slab = smax(s, r - R, 0.07); // the surviving original rim is round
    return smax(slab, p2(x, z), 0.032);
  };
  return { f, shard: true, hi: 900, lo: 900, h: 0.0125, mask: (x, y, z, o) => { const r = sqrt((x - cx) ** 2 + (z - cz) ** 2); o[1] = R - 0.05 - r; } };
}

export const MODELS = {
  moonjar, meiping, amphora, gourd, gingerjar, teapot, teacup, jug, candlestick, bell, pagoda, bull, cat, elephant, hare, songbird, koi, owl, dancer, cup_stack,
  shard0: () => shard([[-0.46, 0.6], [-0.36, -0.06], [-0.2, -0.16], [-0.12, -0.4], [0.06, -0.27], [0.2, -0.34], [0.27, -0.1], [0.44, 0.02], [0.5, 0.6]], [0, -0.75, 1.05], 0.2),
  shard1: () => shard([[-0.5, 0.06], [-0.36, -0.22], [-0.2, -0.25], [-0.08, -0.42], [0.2, -0.36], [0.29, -0.2], [0.5, -0.1], [0.4, 0.12], [0.42, 0.3], [0.14, 0.3], [0.0, 0.42], [-0.16, 0.3], [-0.34, 0.31]], [0.3, -1.1, 1.75], 0.4),
  shard2: () => shard([[-0.2, -0.5], [0.0, -0.42], [0.1, -0.2], [0.24, -0.1], [0.2, 0.08], [0.3, 0.3], [0.08, 0.36], [-0.04, 0.5], [-0.2, 0.3], [-0.3, 0.26], [-0.22, 0.02], [-0.3, -0.16]], [-0.9, 0.2, 1.6], 0.35),
};
