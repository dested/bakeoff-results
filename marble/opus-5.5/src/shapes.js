// Pottery geometry. Plates are built from wedge-shaped shards that fit together exactly,
// so a plate can break along lines that were there all along.
import * as THREE from 'three';
import { Rng } from './rng.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (c, w, x) => Math.max(0, 1 - ((x - c) / w) ** 2);

class Builder {
  constructor() { this.p = []; this.n = []; this.s = []; this.f = []; this.uv = []; this.idx = []; }
  // A parametric patch. fn(a, b) -> [x, y, z]; extra(a, b) -> [f0, f1, f2, f3]
  patch(fn, na, nb, shard, extra, flip = false) {
    const base = this.p.length / 3, e = 1e-3;
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
      const a = i / na, b = j / nb, P = fn(a, b);
      const A0 = fn(Math.max(0, a - e), b), A1 = fn(Math.min(1, a + e), b), B0 = fn(a, Math.max(0, b - e)), B1 = fn(a, Math.min(1, b + e));
      const da = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], db = [B1[0] - B0[0], B1[1] - B0[1], B1[2] - B0[2]];
      let n = [da[1] * db[2] - da[2] * db[1], da[2] * db[0] - da[0] * db[2], da[0] * db[1] - da[1] * db[0]];
      const l = Math.hypot(...n); n = l < 1e-9 ? [0, flip ? -1 : 1, 0] : n.map((x) => (flip ? -x : x) / l);
      this.p.push(...P); this.n.push(...n); this.s.push(...shard); this.f.push(...extra(a, b)); this.uv.push(0, 0);
    }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) {
      const q = base + j * (na + 1) + i, r = q + na + 1;
      if (flip) this.idx.push(q, r, q + 1, q + 1, r, r + 1); else this.idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('shard', new THREE.Float32BufferAttribute(this.s, 4));
    g.setAttribute('face', new THREE.Float32BufferAttribute(this.f, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    return g;
  }
}

/**
 * A round-ish solid of pottery. outline(θ) is the edge distance (max 1), top(ρ)/bot(ρ) the surfaces,
 * hole the inner radius as a fraction. Broken into `wedges` shards with jagged seams.
 */
export function dish({ outline = () => 1, top, bot, hole = 0, wedges = 7, nr = 12, na = 7, seed = 1, detail = 1 }) {
  const r = new Rng(seed), B = new Builder();
  nr = Math.max(4, Math.round(nr * detail)); na = Math.max(3, Math.round(na * detail));
  const cuts = []; let a = r.next() * 6.28;
  for (let k = 0; k < wedges; k++) { cuts.push(a); a += (6.283 / wedges) * r.range(0.7, 1.3); }
  const scale = 6.283185 / (a - cuts[0]); for (let k = 0; k < wedges; k++) cuts[k] = cuts[0] + (cuts[k] - cuts[0]) * scale;
  cuts.push(cuts[0] + 6.283185);
  const jag = cuts.map(() => [r.range(5, 11), r.range(0, 6), r.range(0.04, 0.09)]);
  const ang = (k, rho) => { const j = jag[k % wedges]; return cuts[k] + j[2] * Math.sin(rho * j[0] + j[1]) * Math.min(1, rho * 3); };
  const rho0 = hole || 0.002;
  for (let k = 0; k < wedges; k++) {
    const th = (rho, t) => ang(k, rho) + (ang(k + 1, rho) - ang(k, rho)) * t;
    const P = (rho, t, h) => { const q = th(rho, t), R = outline(q) * rho; return [Math.cos(q) * R, h, Math.sin(q) * R]; };
    const mid = (cuts[k] + cuts[k + 1]) / 2, cr = (rho0 + 1) / 2 * outline(mid) * 0.8;
    const shard = [Math.cos(mid) * cr, (top(0.6) + bot(0.6)) / 2, Math.sin(mid) * cr, r.next()];
    const width = (rho) => (ang(k + 1, rho) - ang(k, rho)) * rho * outline(th(rho, 0.5));
    const R = (x) => rho0 + (1 - rho0) * x;
    B.patch((x, t) => P(R(x), t, top(R(x))), nr, na, shard, (x, t) => [R(x), t, 0, width(R(x))], true);
    B.patch((x, t) => P(R(x), t, bot(R(x))), nr, na, shard, (x, t) => [R(x), t, 1, width(R(x))]);
    B.patch((t, v) => P(1, t, top(1) + (bot(1) - top(1)) * v), na, 2, shard, () => [1, 0.5, 1, 1]);
    if (hole) B.patch((t, v) => P(rho0, t, top(rho0) + (bot(rho0) - top(rho0)) * v), na, 2, shard, () => [rho0, 0.5, 1, 1], true);
    B.patch((x, v) => P(R(x), 0, top(R(x)) + (bot(R(x)) - top(R(x))) * v), nr, 1, shard, () => [1, 0, 2, 1]);
    B.patch((x, v) => P(R(x), 1, top(R(x)) + (bot(R(x)) - top(R(x))) * v), nr, 1, shard, () => [1, 0, 2, 1], true);
  }
  return B.geometry();
}

/** A turned shape. prof is a list of [radius, height] from bottom to top. */
export function lathe(prof, seg = 40, detail = 1, opts = {}) {
  const B = new Builder(); seg = Math.max(12, Math.round(seg * detail));
  const pts = smoothProfile(prof, Math.max(10, Math.round(prof.length * 5 * detail)));
  const H = Math.max(...prof.map((p) => p[1])), L = Math.min(...prof.map((p) => p[1]));
  const n = pts.length - 1;
  const at = (t) => { const x = Math.min(n - 1e-6, Math.max(0, t * n)), k = Math.floor(x), f = x - k; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]; };
  B.patch((a, t) => { const q = at(t), th = a * 6.283185; return [Math.cos(th) * q[0], q[1], Math.sin(th) * q[0]]; }, seg, n, [0, 0, 0, 0],
    (a, t) => [a, (at(t)[1] - L) / (H - L || 1), 3, opts.band ?? 1], true);
  return B.geometry();
}
function smoothProfile(prof, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (prof.length - 1), k = Math.min(prof.length - 2, Math.floor(t)), f = t - k;
    const p0 = prof[Math.max(0, k - 1)], p1 = prof[k], p2 = prof[k + 1], p3 = prof[Math.min(prof.length - 1, k + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    out.push([Math.max(0, cr(p0[0], p1[0], p2[0], p3[0])), cr(p0[1], p1[1], p2[1], p3[1])]);
  }
  return out;
}

const superE = (ax, az, n) => (q) => { const c = Math.abs(Math.cos(q)) / ax, s = Math.abs(Math.sin(q)) / az; return Math.pow(Math.pow(c, n) + Math.pow(s, n), -1 / n); };
const poly = (k, round = 0.08, rot = 0) => (q) => { const s = 6.283185 / k, a = ((q + rot) % s + s) % s - s / 2; return Math.cos(s / 2) / Math.cos(a) * (1 - round) + round * 0.95; };
const star = (q) => { const s = 6.283185 / 8, a = ((q % s) + s) % s - s / 2; return 0.78 + 0.22 * Math.pow(Math.abs(Math.cos(a * 4)), 0.5) * (Math.abs(a) < s / 4 ? 1 : 1); };
const petals = (k, d) => (q) => 1 - d + d * Math.pow(Math.abs(Math.cos(q * k / 2)), 0.6);

const plateTop = (x) => 0.13 * ss(0.6, 0.96, x) + 0.03 * bump(0.98, 0.04, x);
const plateBot = (x) => -0.1 - 0.06 * bump(0.48, 0.06, x) + 0.2 * ss(0.62, 1.02, x);
const discTop = (x) => -0.05 * ss(0.9, 1, x);
const discBot = () => -0.34;

export function buildShapes(detail = 1) {
  const g = {};
  g.plate = dish({ top: plateTop, bot: plateBot, seed: 3, detail });
  g.lotus = dish({ outline: petals(12, 0.06), top: plateTop, bot: plateBot, seed: 4, detail, na: 9 });
  g.octa = dish({ outline: poly(8, 0.15), top: plateTop, bot: plateBot, seed: 5, detail });
  g.platter = dish({ top: (x) => 0.1 * ss(0.75, 0.97, x) + 0.03 * bump(0.98, 0.03, x), bot: (x) => -0.12 + 0.16 * ss(0.8, 1, x), wedges: 9, nr: 14, seed: 6, detail, na: 8 });
  g.saucer = dish({ top: (x) => 0.2 * ss(0.4, 0.95, x) + 0.02 * bump(0.98, 0.03, x), bot: (x) => -0.12 + 0.28 * ss(0.5, 1, x), wedges: 5, seed: 7, detail });
  g.bowl = dish({ top: (x) => 0.62 * ss(0.3, 1.0, x) * (0.6 + 0.4 * x), bot: (x) => -0.14 + 0.66 * ss(0.38, 1.04, x) * (0.6 + 0.4 * x), wedges: 7, seed: 8, detail });
  g.puck = dish({ top: discTop, bot: discBot, seed: 9, detail });
  g.square = dish({ outline: superE(1, 1, 7), top: discTop, bot: discBot, seed: 10, detail, wedges: 6 });
  g.hex = dish({ outline: poly(6, 0.1, 0), top: discTop, bot: discBot, seed: 11, detail, wedges: 6 });
  g.star = dish({ outline: star, top: discTop, bot: discBot, seed: 12, detail, wedges: 8, na: 9 });
  g.tray = dish({ outline: superE(1, 0.4, 6), top: (x) => 0.13 * ss(0.88, 0.99, x), bot: (x) => -0.2 + 0.25 * ss(0.92, 1, x), wedges: 9, nr: 12, na: 9, seed: 13, detail });
  g.slab = dish({ outline: superE(1, 0.75, 5), top: (x) => -0.05 * ss(0.92, 1, x), bot: () => -0.3, wedges: 6, seed: 14, detail });
  g.ring = dish({ hole: 0.347, top: (x) => 0.1 * bump(1, 0.09, x) + 0.08 * bump(0.347, 0.08, x), bot: (x) => -0.12 + 0.12 * bump(1, 0.1, x), wedges: 7, nr: 8, na: 9, seed: 15, detail });
  g.stem = lathe([[0.32, -40], [0.32, -6], [0.36, -2.2], [0.5, -1.7], [0.3, -1.4], [0.24, -0.9], [0.4, -0.5], [0.62, -0.18], [0.5, -0.06]], 20, detail, { band: 0 });
  g.bottle = lathe([[0.0, 0], [0.62, 0.0], [0.7, 0.1], [0.95, 0.45], [1.0, 0.6], [0.8, 0.78], [0.34, 0.86], [0.3, 0.95], [0.42, 1.0], [0.0, 1.0]], 28, detail);
  g.jar = lathe([[0.55, 0], [0.6, 0.55], [0.8, 0.7], [1.0, 0.83], [0.95, 0.93], [0.6, 0.98], [0.62, 1.0], [0.0, 1.0]], 28, detail);
  g.bell = lathe([[0.0, 0.08], [1.0, 0.0], [0.92, 0.1], [0.66, 0.45], [0.56, 0.8], [0.4, 0.96], [0.12, 1.0], [0.0, 1.0]], 28, detail);
  g.drip = lathe([[1.0, 0], [1.0, 1]], 16, detail, { band: 0 });
  g.vases = [
    lathe([[0.0, 0], [0.5, 0], [0.62, 0.25], [1.0, 0.55], [0.78, 0.78], [0.3, 0.88], [0.28, 0.97], [0.38, 1.0], [0, 1]], 40, detail),
    lathe([[0.0, 0], [0.6, 0], [0.9, 0.18], [1.0, 0.38], [0.72, 0.62], [0.24, 0.72], [0.2, 0.92], [0.32, 1.0], [0, 1]], 40, detail),
    lathe([[0.0, 0], [0.7, 0], [1.0, 0.3], [0.9, 0.5], [0.5, 0.56], [0.82, 0.72], [0.62, 0.9], [0.4, 0.96], [0, 0.97]], 40, detail),
    lathe([[0.0, 0], [0.5, 0], [0.8, 0.4], [1.0, 0.75], [0.8, 0.95], [0.82, 1.0], [0, 1]], 40, detail),
    lathe([[0.0, 0], [0.82, 0], [1.0, 0.12], [1.0, 0.2], [0.6, 0.24], [0.6, 0.3], [0, 0.3]], 40, detail),
  ];
  g.bead = new THREE.IcosahedronGeometry(0.17, 2);
  g.hoop = new THREE.TorusGeometry(1.25, 0.085, 10, 48);
  g.grain = new THREE.IcosahedronGeometry(1, 0);
  return g;
}
