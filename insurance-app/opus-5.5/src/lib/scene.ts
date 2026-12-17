// Web stand-in camera: paints a believable night, phone-flash viewfinder on a <canvas>.
// Browsers often have no camera, so "Take a photo" shows this instead and "takes" a photo from it.
// Pure module, no imports. Each (kind, size, shot) still is rendered once - a tiny 3D scene lit by a
// flash at the lens: per-pixel ray casting for ground, walls, water, tanks and hulls, flash-shaded
// surface strips for the car body - and cached. Every animation frame then just redraws that still
// with hand-held sway, live sensor grain and a lens vignette (a few ms at 720x960 on the CPU).

export type SceneKind = 'car' | 'house-water' | 'label' | 'boat' | 'generic';

type V3 = [number, number, number];
type G = CanvasRenderingContext2D;
type Cv = HTMLCanvasElement | OffscreenCanvas;
type Rnd = () => number;
type Mat = { a: V3; ks: number; sh: number; km: number };
type Cam = { p: V3; f: V3; r: V3; u: V3; F: number; ox: number; oy: number };
type Still = { cv: Cv; lights: number[][] }; // lights: [x, y, radius] blinking amber hazard lamps

const { sin, cos, abs, exp, sqrt, min, max, floor, atan2, PI } = Math;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a: V3): V3 => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const at = (p: V3, d: V3, t: number): V3 => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const tri = (v: number) => abs(v - floor(v) - 0.5);
const gs = (r: Rnd) => (r() + r() + r() - 1.5) * 1.4;

function rng(seed: number): Rnd {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function mk(w: number, h: number): [Cv, G] {
  const c: Cv = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w; c.height = h;
  return [c, (c as HTMLCanvasElement).getContext('2d') as G];
}

// linear light -> sRGB byte with a soft shoulder, so blown flash highlights roll off like a phone's.
const LUT = new Uint8ClampedArray(4096);
for (let i = 0; i < 4096; i++) { let v = 4 * (i / 4095) ** 2; v = v < 0.72 ? v : 0.72 + 0.28 * (1 - exp(-(v - 0.72) / 0.28)); LUT[i] = 255 * v ** (1 / 2.2) + 0.5; }
const lut = (v: number) => LUT[v <= 0 ? 0 : v >= 4 ? 4095 : (sqrt(v * 0.25) * 4095) | 0];
const css = (v: V3, a = 1) => `rgba(${lut(v[0])},${lut(v[1])},${lut(v[2])},${a})`;

// Tileable 256x256 value-noise fBm (0..1), detail from `cell` px down to 1 px. Cached.
const tiles = new Map<number, Float32Array>();
function fbm(seed: number, cell: number): Float32Array {
  const key = seed * 512 + cell, hit = tiles.get(key);
  if (hit) return hit;
  const n = 256, o = new Float32Array(n * n), r = rng(seed);
  let amp = 1, tot = 0;
  for (let c = cell; c >= 1; c /= 2, amp *= 0.6) {
    const m = n / c, gr = new Float32Array(m * m).map(r);
    for (let y = 0; y < n; y++) {
      const fy = y / c, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * m, r1 = ((y0 + 1) % m) * m;
      for (let x = 0; x < n; x++) {
        const fx = x / c, x0 = fx | 0, x1 = (x0 + 1) % m, tx0 = fx - x0, sx = tx0 * tx0 * (3 - 2 * tx0);
        const a = gr[r0 + x0] + (gr[r0 + x1] - gr[r0 + x0]) * sx, b = gr[r1 + x0] + (gr[r1 + x1] - gr[r1 + x0]) * sx;
        o[y * n + x] += amp * (a + (b - a) * sy);
      }
    }
    tot += amp;
  }
  for (let i = 0; i < n * n; i++) o[i] /= tot;
  tiles.set(key, o);
  return o;
}
const tx = (t: Float32Array, u: number, v: number) => t[((v | 0) & 255) * 256 + ((u | 0) & 255)];

let grainTiles: Cv[] = [];
function grain(): Cv[] {
  if (grainTiles.length) return grainTiles;
  const r = rng(5);
  for (let k = 0; k < 3; k++) {
    const [c, g] = mk(192, 192), img = g.createImageData(192, 192), a = img.data;
    for (let i = 0; i < a.length; i += 4) {
      const v = r() + r() + r() - 1.5, on = v > 0 ? 255 : 0;
      a[i] = on; a[i + 1] = on ? 255 - r() * 60 : 0; a[i + 2] = on; a[i + 3] = abs(v) * 32;
    }
    g.putImageData(img, 0, 0); grainTiles.push(c);
  }
  return grainTiles;
}

// ---------------------------------------------------------------- camera, flash, ray casting
let FL = 2; // flash power of the scene being painted (its exposure)
function cam(pos: V3, look: V3, w: number, h: number, roll = 0, zoom = 1): Cam {
  const f = nrm(sub(look, pos)), r0 = nrm(cross(f, [0, 1, 0])), u0 = cross(r0, f), c = cos(roll), s = sin(roll);
  return { p: pos, f, r: mix(scl(r0, c), scl(u0, s), 0.5).map((v) => v * 2) as V3, u: mix(scl(u0, c), scl(r0, -s), 0.5).map((v) => v * 2) as V3, F: max(w, h) * 0.75 * zoom, ox: w / 2, oy: h / 2 };
}
function P(c: Cam, p: V3): [number, number] {
  const d = sub(p, c.p), z = max(1e-3, dot(d, c.f));
  return [c.ox + (c.F * dot(d, c.r)) / z, c.oy - (c.F * dot(d, c.u)) / z];
}
/** Flash light reflected by a surface point p (normal n, albedo a, gloss ks/sh) toward the camera. */
function lit(c: Cam, p: V3, n: V3, m: Mat): V3 {
  const l = sub(c.p, p), d2 = dot(l, l), d = sqrt(d2), ndl = max(0, dot(n, l) / d), cb = max(0, -dot(c.f, l) / d);
  const I = (FL * cb * cb * cb) / d2, sp = I * m.ks * ndl ** m.sh, mt = (I * m.km * ndl ** 5) / (max(m.a[0], m.a[1], m.a[2]) || 1);
  return [0, 1, 2].map((k) => m.a[k] * (I * ndl + 0.003) + sp + mt * m.a[k]) as V3;
}
/** Per-pixel renderer at 1/sc resolution: fn gets the unit view ray and accumulates linear light in o. */
function trace(c: Cam, w: number, h: number, sc: number, fn: (d: V3, o: V3, i: number) => void): Cv {
  const W = Math.ceil(w / sc), H = Math.ceil(h / sc), [cv, g] = mk(W, H), img = g.createImageData(W, H), a = img.data, d: V3 = [0, 0, 0], o: V3 = [0, 0, 0];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const X = ((x + 0.5) * sc - c.ox) / c.F, Y = ((y + 0.5) * sc - c.oy) / c.F;
    for (let k = 0; k < 3; k++) d[k] = c.f[k] + c.r[k] * X - c.u[k] * Y;
    const l = sqrt(dot(d, d)); d[0] /= l; d[1] /= l; d[2] /= l; o[0] = o[1] = o[2] = 0;
    fn(d, o, i); a[i * 4] = lut(o[0]); a[i * 4 + 1] = lut(o[1]); a[i * 4 + 2] = lut(o[2]); a[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
/** Flash light at a hit point q (normal n) as seen along unit ray d; adds k * radiance into o. */
function flash(c: Cam, q: V3, n: V3, a: V3, ks: number, sh: number, o: V3, k = 1) {
  const l = sub(c.p, q), d2 = dot(l, l), dl = sqrt(d2), ndl = max(0, dot(n, l) / dl), cb = max(0, -dot(c.f, l) / dl), I = (FL * cb * cb * cb) / d2, s = I * ks * ndl ** sh;
  for (let j = 0; j < 3; j++) o[j] += k * (a[j] * (I * ndl + 0.002) + s);
}
function boxHit(p: V3, d: V3, b: number[]): [number, number] {
  let tn = -1e9, tf = 1e9, ax = 0;
  for (let k = 0; k < 3; k++) { const i = 1 / d[k], t0 = (b[2 * k] - p[k]) * i, t1 = (b[2 * k + 1] - p[k]) * i; if (min(t0, t1) > tn) { tn = min(t0, t1); ax = k; } tf = min(tf, max(t0, t1)); }
  return tn < tf && tn > 1e-4 ? [tn, ax] : [1e9, 0];
}
function sky(d: V3, o: V3) { // night sky over a ragged spruce/pine tree line
  const az = atan2(d[0], d[2]) * 34, k = floor(az), T = fbm(12, 64), e = d[1];
  const top = 0.012 + 0.05 * tx(T, k * 13, 7) * (1 - 2 * abs(az - k - 0.5)) ** 1.3 + 0.006 * (tx(T, az * 40, e * 2000) - 0.5);
  const v = e < top ? 0.0004 : 0.0016 + 0.005 * exp(-max(0, e) * 7);
  o[0] = v * 0.7; o[1] = v * 0.85; o[2] = v * 1.3;
}
function glow(g: G, x: number, y: number, r: number, rgb: string, a: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.2, `rgba(${rgb},${a * 0.4})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
}
function path(g: G, pts: number[][], close = true) {
  g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath();
}

// ---------------------------------------------------------------- car: front right corner of a dark green wagon
// Car space in metres: front right corner at the origin, x to the car's right, y up, z toward the rear.
// Body surface = plan outline (u: arc length from the front centre, round the corner, down the side)
// pushed in by a vertical profile (s: 0 bumper lip .. 1 rolled onto the hood) and by the impact dent.
const CR = 0.3, L1 = 0.62, LA = L1 + (PI * CR) / 2, UW = LA + 0.65; // UW: front wheel centre, z = 0.95
const PROF = [[0.12, 0.3], [0.05, 0.35], [0.015, 0.41], [0, 0.47], [-0.005, 0.53], [0, 0.59], [0.012, 0.65], [0.03, 0.71], [0.05, 0.77], [0.075, 0.82], [0.11, 0.86], [0.17, 0.885], [0.26, 0.9]];
function prof(s: number): number[] {
  const k = clamp(s) * 12, i = min(11, floor(k)), t = k - i, a = PROF[max(0, i - 1)], b = PROF[i], c = PROF[i + 1], d = PROF[min(12, i + 2)];
  return [0, 1].map((j) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))));
}
const sOf = (y: number) => { let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (prof(m)[1] < y) lo = m; else hi = m; } return lo; };
function dent(u: number, y: number) { // deer strike: pushed-in bumper corner with creases
  const a = u - 0.9, b = y - 0.67, e = exp(-(a * a) / 0.014 - (b * b) / 0.011);
  return e < 0.002 ? 0 : e * (0.05 + 0.04 * (tri(a * 11 + b * 16) + 0.7 * tri(a * 17 - b * 9 + 0.3) + 0.5 * tri(a * 31 + b * 6 + 0.6)));
}
function body(u: number, s: number, ex = 0): V3 {
  const au = abs(u), [ins0, y] = prof(s);
  let x: number, z: number, nx: number, nz: number;
  if (au < L1) { const q = au / L1, k = 1 - q * q, dz = (0.14 * q * k) / L1, l = sqrt(1 + dz * dz); x = au - 0.92; z = -0.035 * k * k; nx = dz / l; nz = -1 / l; }
  else if (au < LA) { const a = (au - L1) / CR; x = CR * sin(a) - CR; z = CR - CR * cos(a); nx = sin(a); nz = -cos(a); }
  else { x = 0; z = CR + au - LA; nx = 1; nz = 0; }
  const ins = ins0 + ex + (u > 0.5 ? dent(u, y) : 0);
  x -= nx * ins; z -= nz * ins;
  return [u < 0 ? -1.84 - x : x, y, z];
}
const bnorm = (u: number, s: number, ex = 0) => nrm(cross(sub(body(u, s + 0.003, ex), body(u, s - 0.003, ex)), sub(body(u + 0.003, s, ex), body(u - 0.003, s, ex))));
const M = (a: V3, ks: number, sh: number, km = 0): Mat => ({ a, ks, sh, km });
const PAINT = M([0.011, 0.036, 0.022], 0.7, 70, 0.06), CLAD = M([0.026, 0.027, 0.029], 0.06, 9), SCUF = M([0.09, 0.1, 0.095], 0.04, 6);
const CHROME = M([0.32, 0.33, 0.35], 1.1, 14, 0.25), BLACK = M([0.006, 0.006, 0.007], 0.3, 25), LENS = M([0, 0, 0], 1.5, 45, 0.15), RUBBER = M([0.022, 0.022, 0.023], 0.05, 6);
const scuffed = (u: number, y: number) => ((u - 0.95) / 0.12) ** 2 + ((y - 0.6) / 0.065) ** 2 + 1.6 * (tx(fbm(14, 16), u * 300, y * 300) - 0.5) < 1;
const bodyMat = (u: number, y: number) => (y < 0.47 + 0.004 * sin(u * 40) ? CLAD : u > 0.7 && scuffed(u, y) ? SCUF : PAINT);

/** Paints body surface u0..u1 as thin vertical strips, each a gradient of flash-lit samples down the profile. */
function strips(g: G, c: Cam, pm: (p: V3) => number[], u0: number, u1: number, du: number, ns: number, mat: (u: number, y: number) => Mat, ex = 0) {
  for (let u = u0; u < u1 - 1e-9; u += du) {
    const um = u + du / 2;
    if (dot(bnorm(um, 0.5, ex), sub(c.p, body(um, 0.5, ex))) < -0.02) continue;
    g.beginPath();
    for (let k = 0; k <= ns; k++) { const q = pm(body(u - du * 0.3, k / ns, ex)); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }
    for (let k = ns; k >= 0; k--) { const q = pm(body(u + du * 1.3, k / ns, ex)); g.lineTo(q[0], q[1]); }
    const A = pm(body(um, 0, ex)), B = pm(body(um, 1, ex)), ax = B[0] - A[0], ay = B[1] - A[1], L = ax * ax + ay * ay || 1, gr = g.createLinearGradient(A[0], A[1], B[0], B[1]);
    for (let k = 0, last = 0; k <= ns; k++) {
      const p = body(um, k / ns, ex), q = pm(p);
      last = clamp(((q[0] - A[0]) * ax + (q[1] - A[1]) * ay) / L, last, 1);
      gr.addColorStop(last, css(lit(c, p, bnorm(um, k / ns, ex), mat(um, p[1]))));
    }
    g.fillStyle = gr; g.fill();
  }
}
const HL = [0.34, 0.8, 0.5, 0.826, 0.7, 0.838, 0.88, 0.835, 1.0, 0.822, 1.05, 0.79, 1.03, 0.735, 0.97, 0.7, 0.84, 0.69, 0.68, 0.705, 0.52, 0.74, 0.4, 0.772];
const GRILLE = [0, 0.81, 0.31, 0.81, 0.37, 0.775, 0.345, 0.64, 0.28, 0.565, 0, 0.565];

function carBody(g: G, c: Cam, mir: boolean, r: Rnd, px: number) {
  const pm = (p: V3) => P(c, mir ? [p[0], -p[1], p[2]] : p);
  const uv = (u: number, y: number, ex = 0) => pm(body(u, sOf(y), ex));
  const shape = (pts: number[], ex = 0) => { const q: number[][] = []; for (let i = 0; i < pts.length; i += 2) q.push(uv(pts[i], pts[i + 1], ex)); path(g, q); };
  const poly = (pts: V3[]) => path(g, pts.map(pm));
  const ring = (u: number, y: number, rr: number, ex = 0, n = 20) => { const q: number[][] = []; for (let k = 0; k < n; k++) q.push(uv(u + rr * cos((k / n) * 2 * PI), y + rr * sin((k / n) * 2 * PI), ex)); path(g, q); };
  const sym = (pts: number[], sg: number) => pts.map((v, i) => (i % 2 ? v : v * sg));
  const q = mir ? 3 : 1, ns = mir ? 16 : 56;
  if (!mir) { // windshield, A-pillar, side glass and hood: further from the flash, so nearly black
    const gl = (pts: V3[], top: string) => { poly(pts); const A = pm(pts[0]), B = pm(pts[3]), gr = g.createLinearGradient(A[0], A[1], B[0], B[1]); gr.addColorStop(0, 'rgb(5,6,7)'); gr.addColorStop(0.55, top); gr.addColorStop(1, 'rgb(4,5,6)'); g.fillStyle = gr; g.fill(); };
    gl([[-0.2, 0.99, 1.18], [-1.64, 0.99, 1.18], [-1.5, 1.48, 2.02], [-0.34, 1.48, 2.02]], 'rgb(16,20,26)');
    gl([[0, 0.93, 1.25], [0, 0.93, 2.95], [-0.2, 1.42, 2.75], [-0.24, 1.44, 2.05]], 'rgb(12,15,19)');
    poly([[-0.2, 0.99, 1.18], [-0.02, 0.92, 1.18], [-0.22, 1.48, 2.02], [-0.34, 1.48, 2.02]]); g.fillStyle = css(lit(c, [-0.1, 1.2, 1.6], nrm([0.7, 0.55, -0.4]), PAINT)); g.fill();
    const hood: V3[] = []; for (let u = -1.0; u <= LA + 0.88; u += 0.04) hood.push(body(u, 1));
    hood.push([-0.2, 0.99, 1.18], [-1.64, 0.99, 1.18]); poly(hood);
    const hn = nrm([0, 1, -0.12]), A = body(0.5, 1), B: V3 = [-0.6, 0.99, 1.18], pa = pm(A), pb = pm(B), gr = g.createLinearGradient(pa[0], pa[1], pb[0], pb[1]);
    gr.addColorStop(0, css(lit(c, A, hn, PAINT))); gr.addColorStop(1, css(lit(c, B, hn, PAINT))); g.fillStyle = gr; g.fill();
  }
  strips(g, c, pm, -1.0, 0.7, 0.012 * q, ns, bodyMat);
  strips(g, c, pm, 0.7, 1.12, mir ? 0.03 : 0.004, mir ? 16 : 96, bodyMat);
  strips(g, c, pm, 1.12, LA + 2.7, 0.014 * q, ns, bodyMat);
  // front wheel seen through the arch: dark well, tread, sidewall, machined 5-spoke alloy
  const arch: V3[] = []; for (let k = 0; k <= 24; k++) { const a = (PI * k) / 24; arch.push(body(UW + 0.45 * cos(a), sOf(0.36 + 0.45 * sin(a)))); }
  arch.push([0.05, -0.05, 0.5], [0.05, -0.05, 1.4]);
  g.save(); poly(arch); g.clip(); g.fillStyle = 'rgb(3,3,4)'; g.fill();
  const WY = 0.345, WZ = 0.95, wp = (x: number, a: number, rr = 0.335): V3 => [x, WY + rr * sin(a), WZ + rr * cos(a)], disc = (x: number, rr: number) => { const p: V3[] = []; for (let k = 0; k < 40; k++) p.push(wp(x, (k / 40) * 2 * PI, rr)); poly(p); };
  for (let k = 0; k < 64; k++) { const a = ((k + 0.5) / 64) * 2 * PI, n: V3 = [0, sin(a), cos(a)], pc = wp(-0.18, a); if (dot(n, sub(c.p, pc)) <= 0) continue; poly([wp(-0.06, a - 0.06), wp(-0.06, a + 0.06), wp(-0.3, a + 0.06), wp(-0.3, a - 0.06)]); g.fillStyle = css(lit(c, pc, n, RUBBER)); g.fill(); }
  disc(-0.06, 0.335); g.fillStyle = css(lit(c, wp(-0.06, 1, 0.3), nrm([1, 0.2, -0.2]), RUBBER)); g.fill();
  disc(-0.045, 0.235); g.fillStyle = css(lit(c, wp(-0.05, 0.8, 0.1), nrm([1, 0.1, -0.3]), M([0.3, 0.31, 0.32], 0.5, 10))); g.fill();
  for (let j = 0; j < 5; j++) { const a0 = j * 1.2566 + 0.35, p: V3[] = []; for (let k = 0; k <= 6; k++) p.push(wp(-0.06, a0 + (k / 6) * 0.8, 0.205)); for (let k = 6; k >= 0; k--) p.push(wp(-0.07, a0 + 0.1 + (k / 6) * 0.6, 0.08)); poly(p); g.fillStyle = 'rgb(5,5,6)'; g.fill(); }
  disc(-0.04, 0.05); g.fillStyle = css(lit(c, wp(-0.04, 0, 0), [1, 0, 0], M([0.06, 0.06, 0.065], 0.3, 20))); g.fill();
  g.restore();
  const flare: V3[] = []; for (let k = 0; k <= 26; k++) { const a = -0.12 + ((PI + 0.24) * k) / 26; flare.push(body(UW + 0.52 * cos(a), sOf(0.36 + 0.5 * sin(a)), -0.012)); }
  for (let k = 26; k >= 0; k--) { const a = -0.12 + ((PI + 0.24) * k) / 26; flare.push(body(UW + 0.45 * cos(a), sOf(0.36 + 0.45 * sin(a)), -0.012)); }
  g.save(); poly(flare); g.clip(); strips(g, c, pm, UW - 0.56, UW + 0.56, 0.02 * q, 24, () => CLAD, -0.012); g.restore();
  // lower intake, grille with chrome wing bar, front plate (retro-reflective: flares white in a flash)
  shape([-0.5, 0.44, 0.5, 0.44, 0.46, 0.34, -0.46, 0.34], 0.01); g.fillStyle = 'rgb(4,4,5)'; g.fill();
  const grille = [...GRILLE, ...sym(GRILLE, -1).reverse().flatMap((_, i, a) => (i % 2 ? [] : [a[i + 1], a[i]]))];
  g.save(); shape(grille); g.clip(); strips(g, c, pm, -0.4, 0.4, 0.02 * q, 20, () => BLACK, 0.03);
  if (!mir) for (let y = 0.588; y < 0.8; y += 0.026) { g.lineWidth = 2.2 * px; g.strokeStyle = css(lit(c, body(0.15, sOf(y)), [0, 0.4, -0.9], CLAD)); path(g, [-0.38, -0.2, 0, 0.2, 0.38].map((u) => uv(u, y, 0.015)), false); g.stroke(); }
  g.restore();
  g.save(); shape([-0.42, 0.765, 0.42, 0.765, 0.44, 0.792, -0.44, 0.792], -0.005); g.clip(); strips(g, c, pm, -0.45, 0.45, 0.01 * q, 12, () => CHROME, -0.005); g.restore();
  if (!mir) { ring(0, 0.778, 0.05, -0.01, 24); g.fillStyle = css(lit(c, body(0, sOf(0.778)), [0, 0, -1], CHROME)); g.fill(); ring(0, 0.778, 0.04, -0.012, 24); g.fillStyle = 'rgb(8,14,30)'; g.fill(); }
  shape([-0.16, 0.56, 0.16, 0.56, 0.16, 0.46, -0.16, 0.46], -0.01); g.fillStyle = css(scl(lit(c, body(0, sOf(0.51)), [0, 0, -1], M([2.4, 2.4, 2.3], 0, 1)), mir ? 0.5 : 1)); g.fill();
  if (!mir) { const a = uv(0.15, 0.545, -0.01), b = uv(-0.15, 0.545, -0.01), d = uv(0.15, 0.475, -0.01); g.save(); g.setTransform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]); g.scale(1 / 300, 1 / 70); g.fillStyle = 'rgba(25,35,80,0.85)'; g.font = 'bold 62px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.fillText('TML 482', 150, 66); g.restore(); }
  // headlights (left one intact; right one smashed by the strike)
  for (const sg of [1, -1]) {
    const hl = sym(HL, sg), lo = sg > 0 ? 0.33 : -1.06, hi = sg > 0 ? 1.06 : -0.33, hole = [0.9, 0.735];
    const holeP: number[] = []; const hr = rng(9); for (let k = 0; k < 13; k++) { const a = (k / 13) * 2 * PI, rr = 0.026 + hr() * 0.028; holeP.push(hole[0] + rr * cos(a) * 1.2, hole[1] + rr * sin(a)); }
    g.save(); shape(hl); g.clip();
    strips(g, c, pm, lo, hi, 0.01 * q, 24, () => M([0.012, 0.012, 0.014], 0.4, 20), 0.03);
    g.save(); shape(sym([0.84, 0.83, 1.02, 0.825, 1.05, 0.76, 0.98, 0.715, 0.84, 0.725], sg), 0.025); g.clip(); strips(g, c, pm, lo, hi, 0.008 * q, 24, () => CHROME, 0.025); g.restore();
    ring(0.73 * sg, 0.772, 0.034, 0.02); g.fillStyle = css(lit(c, body(0.73 * sg, sOf(0.772)), nrm([0.3 * sg, 0.2, -1]), M([0.004, 0.005, 0.008], 2, 200))); g.fill();
    ring(0.73 * sg, 0.772, 0.04, 0.02); g.lineWidth = 2 * px; g.strokeStyle = css(lit(c, body(0.73 * sg, sOf(0.772)), [0, 0, -1], CHROME)); g.stroke();
    const cring: number[][] = []; for (let k = 0; k <= 18; k++) { const a = 0.9 + (k / 18) * 4.5; cring.push(uv(0.73 * sg + 0.058 * cos(a) * sg, 0.772 + 0.05 * sin(a), 0.02)); }
    path(g, cring, false); g.lineWidth = 3.4 * px; g.strokeStyle = 'rgba(200,205,210,0.55)'; g.stroke();
    shape(sym([0.85, 0.7, 0.99, 0.708, 1.03, 0.74, 0.98, 0.722, 0.86, 0.716], sg), 0.01); g.fillStyle = css(lit(c, body(0.95 * sg, sOf(0.71)), [0.6 * sg, 0, -0.8], M([0.25, 0.08, 0.0], 0.6, 30))); g.fill();
    g.save();
    if (sg > 0) { g.beginPath(); g.rect(-1e4, -1e4, 3e4, 3e4); shape(holeP); g.clip('evenodd'); }
    g.globalCompositeOperation = 'lighter'; strips(g, c, pm, lo, hi, 0.006 * q, 30, () => LENS, -0.004); g.restore();
    if (sg > 0 && !mir) { // smashed lens: hole into the housing, radial cracks catching the flash
      shape(holeP); g.fillStyle = 'rgb(2,2,3)'; g.fill(); g.lineWidth = 1.3 * px; g.strokeStyle = 'rgba(235,242,250,0.75)'; g.stroke();
      for (let k = 0; k < 14; k++) {
        let a = (k / 14) * 2 * PI + r() * 0.4, cu = hole[0] + 0.05 * cos(a) * 1.2, cy = hole[1] + 0.045 * sin(a); const pts = [uv(cu, cy, -0.004)];
        for (let j = 0; j < 4 + r() * 5; j++) { a += (r() - 0.5) * 0.7; cu += cos(a) * (0.012 + r() * 0.02); cy += sin(a) * (0.008 + r() * 0.012); pts.push(uv(cu, cy, -0.004)); }
        path(g, pts, false); g.lineWidth = 2.4 * px; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.stroke(); g.lineWidth = 1 * px; g.strokeStyle = `rgba(240,248,255,${0.45 + r() * 0.4})`; g.stroke();
      }
      for (let k = 0; k < 4; k++) { const rr = 0.07 + k * 0.025, a0 = r() * 6, pts: number[][] = []; for (let j = 0; j < 6; j++) pts.push(uv(hole[0] + rr * cos(a0 + j * 0.12) * 1.2, hole[1] + rr * 0.8 * sin(a0 + j * 0.12), -0.004)); path(g, pts, false); g.lineWidth = 0.9 * px; g.strokeStyle = 'rgba(230,240,250,0.4)'; g.stroke(); }
    }
    g.restore(); shape(hl); g.lineWidth = 1.6 * px; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.stroke();
    // fog lamp in the black lower bumper
    shape(sym([0.66, 0.435, 0.95, 0.432, 0.98, 0.37, 0.68, 0.36], sg), 0.01); g.fillStyle = 'rgb(5,5,6)'; g.fill();
    ring(0.81 * sg, 0.398, 0.034, 0.01); g.fillStyle = css(lit(c, body(0.81 * sg, sOf(0.4)), nrm([0.4 * sg, 0, -1]), M([0.2, 0.2, 0.2], 1.2, 20))); g.fill();
    ring(0.81 * sg, 0.398, 0.022, 0.005); g.fillStyle = css(lit(c, body(0.81 * sg, sOf(0.4)), nrm([0.3 * sg, 0.1, -1]), M([0.03, 0.03, 0.03], 2, 60))); g.fill();
  }
  if (mir) return;
  // impact damage on the bumper corner: scraped clear coat, bare plastic, a crack, a sprung seam
  g.lineCap = 'round';
  for (let k = 0; k < 110; k++) {
    let u = 0.93 + gs(r) * 0.07, y = 0.6 + gs(r) * 0.04; if (y < 0.485 || y > 0.69) continue;
    const a = -0.25 + gs(r) * 0.15, L = 0.01 + r() * r() * 0.09, pts = [uv(u, y)]; for (let j = 0; j < 3; j++) { u += cos(a) * L / 3; y += sin(a) * L / 3 + (r() - 0.5) * 0.002; pts.push(uv(u, y)); }
    path(g, pts, false); g.lineWidth = (0.5 + r() * 1.3) * px; g.strokeStyle = css(lit(c, body(u, sOf(y)), bnorm(u, sOf(y)), M([0.35, 0.36, 0.34], 0, 1)), 0.25 + r() * 0.6); g.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const cu = 0.88 + r() * 0.16, cy = 0.54 + r() * 0.12, pts: number[] = []; for (let j = 0; j < 9; j++) { const a = (j / 9) * 2 * PI, rr = (0.006 + r() * 0.016) * (k ? 1 : 1.8); pts.push(cu + rr * cos(a) * 1.6, cy + rr * sin(a)); }
    shape(pts); g.fillStyle = css(lit(c, body(cu, sOf(cy)), bnorm(cu, sOf(cy)), M([0.05, 0.05, 0.05], 0.05, 5))); g.fill(); g.lineWidth = 0.9 * px; g.strokeStyle = css(lit(c, body(cu, sOf(cy)), bnorm(cu, sOf(cy)), M([0.4, 0.4, 0.38], 0, 1)), 0.8); g.stroke();
  }
  const crack: number[][] = []; for (let j = 0, u = 0.86, y = 0.69; j < 12; j++, u += 0.009 + r() * 0.008, y -= 0.017) crack.push(uv(u + (r() - 0.5) * 0.008, y));
  path(g, crack, false); g.lineWidth = 3 * px; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.stroke(); g.translate(0, -1.2 * px); g.lineWidth = 1 * px; g.strokeStyle = 'rgba(190,200,195,0.5)'; g.stroke(); g.translate(0, 1.2 * px);
  shape([LA + 0.12, 0.5, LA + 0.128, 0.5, LA + 0.15, 0.85, LA + 0.125, 0.86]); g.fillStyle = 'rgb(2,2,2)'; g.fill();
  path(g, [uv(LA + 0.118, 0.5, -0.01), uv(LA + 0.12, 0.86, -0.02)], false); g.lineWidth = 1.4 * px; g.strokeStyle = 'rgba(120,150,135,0.6)'; g.stroke();
}

function paintCar(g: G, w: number, h: number, shot: number, r: Rnd, lights: number[][]) {
  FL = 2.3;
  const S = [[1.55, 0.62, 1.3, 0.58, 0.02, 1], [2.3, 0.78, 1.5, 0.52, -0.035, 1], [1.05, 0.5, 1.12, 0.66, 0.05, 1.05]][shot] ?? [1.1 + r(), 0.45 + r() * 0.4, 1.1 + r() * 0.4, 0.52 + r() * 0.14, (r() - 0.5) * 0.1, 1];
  const look: V3 = [-0.3, S[3], 0.1], c = cam([look[0] + S[0] * sin(S[1]), S[2], look[2] - S[0] * cos(S[1])], look, w, h, S[4], S[5]), px = max(w, h) / 960;
  // the car mirrored in the wet road: rendered coarse, smeared vertically, read back per pixel
  const sc = 2, W = Math.ceil(w / sc), H = Math.ceil(h / sc), [rc, rg] = mk(W, H), [bc, bg] = mk(W, max(8, H >> 3));
  rg.scale(1 / sc, 1 / sc); carBody(rg, c, true, rng(3), px); bg.drawImage(rc, 0, 0, W, bc.height);
  rg.setTransform(1, 0, 0, 1, 0, 0); rg.clearRect(0, 0, W, H); rg.drawImage(bc, 0, 0, W, H);
  const refl = rg.getImageData(0, 0, W, H).data, T1 = fbm(11, 8), T2 = fbm(12, 64), cp = c.p;
  g.drawImage(trace(c, w, h, sc, (d, o, i) => {
    if (d[1] > -0.003) return sky(d, o);
    const t = -cp[1] / d[1], gx = cp[0] + t * d[0], gz = cp[2] + t * d[2], ndl = -d[1], I = (FL * dot(c.f, d) ** 3) / (t * t);
    const n = tx(T1, gx * 260, gz * 260), st = tx(T1, gx * 900 + 91, gz * 900 + 7), wet = sstep(0.47, 0.6, tx(T2, gx * 12, gz * 12 + 50));
    let alb = (0.04 + 0.12 * (n - 0.5) + (st > 0.64 ? 0.05 : 0)) * (1 - 0.35 * wet), gloss = I * (0.06 + 0.3 * wet) * ndl ** (6 + 30 * wet);
    const edge = gx - 1.55 - 0.15 * tx(T2, 5, gz * 30); // gravel then grass past the shoulder
    if (edge > 0) { alb = edge > 0.5 ? 0.03 + 0.05 * st : 0.07 * (0.4 + st); gloss *= 0.2; }
    const line = abs(gx + 2.35) < 0.06 ? 1.3 * sstep(0.3, 0.42, tx(T2, gx * 50, gz * 9)) : 0; // worn edge line, retro-reflective
    if (st > 0.69) gloss += I * 0.5 * wet * ((st - 0.69) * 20) ** 2; // wet stone glints
    const fr = (0.12 + 0.5 * wet) * (0.4 + 0.6 * (1 - ndl) ** 2), k = i * 4;
    for (let j = 0; j < 3; j++) o[j] = (alb * (j === 2 ? 1.05 : 1) + line) * I * ndl + gloss + fr * (refl[k + j] / 255) ** 2.2 + 0.0015 * (1 - ndl);
  }), 0, 0, w, h);
  g.save(); g.filter = `blur(${7 * px}px)`; path(g, [[0.04, 0, -0.02], [-1.84, 0, 0.06], [-1.84, 0, 3], [0.04, 0, 3], [0.06, 0, 0.3]].map((p) => P(c, p as V3))); g.fillStyle = 'rgba(0,0,0,0.85)'; g.fill(); g.restore();
  carBody(g, c, false, r, px);
  // debris on the road: shattered lens, black trim, a few painted flakes, glinting in the flash
  for (let i = 0; i < 95; i++) {
    const big = i < 4, kind = r(), gx = 0.12 - abs(gs(r)) * 0.5 - r() * 0.45, gz = -0.05 - abs(gs(r)) * 0.35 - r() * 0.3;
    const sz = big ? 0.03 + r() * 0.03 : 0.004 + r() * r() * 0.028, nv = 3 + floor(r() * 4), rot = r() * 7, b = r() ** 2, pts: number[][] = [];
    for (let j = 0; j < nv; j++) { const a = rot + (j / nv) * 2 * PI + r() * 0.7, rr = sz * (0.4 + r() * 0.8); pts.push(P(c, [gx + rr * cos(a), 0.004, gz + rr * sin(a)])); }
    const p0: V3 = [gx, 0.004, gz], tn = nrm([gs(r) * 0.4, 1, gs(r) * 0.4 - 0.3]);
    path(g, pts);
    if (kind < 0.55) { g.fillStyle = `rgba(205,220,230,${0.05 + 0.3 * b})`; g.fill(); g.lineWidth = 0.9 * px; g.strokeStyle = `rgba(255,255,255,${0.3 + 0.6 * b})`; g.stroke(); }
    else { g.fillStyle = css(lit(c, p0, tn, kind < 0.88 ? M([0.03, 0.03, 0.032], 0.5, 12) : PAINT)); g.fill(); g.lineWidth = 0.8 * px; g.strokeStyle = `rgba(200,205,210,${0.1 + 0.3 * b})`; g.stroke(); }
    if (r() < 0.3) glow(g, pts[0][0], pts[0][1], (3 + 7 * b) * px, '255,250,240', 0.5 + 0.5 * b);
  }
  for (let i = 0; i < 140; i++) { const q = P(c, [0.15 - abs(gs(r)) * 0.6 - r() * 0.4, 0.003, -0.04 - abs(gs(r)) * 0.45 - r() * 0.3]); g.fillStyle = `rgba(235,240,245,${0.2 + r() * 0.6})`; g.fillRect(q[0], q[1], 1.2 * px, 1.2 * px); }
  const hz = P(c, body(0.95, sOf(0.71))), hm = P(c, [0.0, -0.71, 0.2]);
  lights.push([hz[0], hz[1], 26 * px, 0.85], [hm[0], hm[1], 40 * px, 0.25]);
}

// ---------------------------------------------------------------- basement with standing water (ray cast)
type Room = { wl: number; bz: number; rx: number; heater: number[] | null; rust: number; box: number[] | null; floor: number };
function paintRoom(g: G, w: number, h: number, c: Cam, o: Room) {
  const T = fbm(31, 32), F8 = fbm(33, 4), cp = c.p, [hx, hz, hr] = o.heater ?? [0, 0, 0];
  let id = 0, bax = 0;
  const hit = (p: V3, d: V3): number => {
    let t = 1e9; id = 0;
    const pl = (q: number, k: number) => { if (q > 1e-4 && q < t) { t = q; id = k; } };
    if (d[2] > 0) pl((o.bz - p[2]) / d[2], 1);
    if (d[0] > 0) pl((o.rx - p[0]) / d[0], 2); else pl((-2.6 - p[0]) / d[0], 3);
    if (d[1] > 0) pl((2.3 - p[1]) / d[1], 4); else pl(-p[1] / d[1], 7);
    if (hr) { const ox = p[0] - hx, oz = p[2] - hz, a = d[0] * d[0] + d[2] * d[2], b = ox * d[0] + oz * d[2], disc = b * b - a * (ox * ox + oz * oz - hr * hr); if (disc > 0) { const q = (-b - sqrt(disc)) / a; if (p[1] + q * d[1] < 1.5) pl(q, 5); } }
    if (o.box) { const [q, ax] = boxHit(p, d, o.box); pl(q, 6); if (id === 6) bax = ax; }
    return t;
  };
  const wall = (s: number, y: number): V3 => { // painted drywall with a wicked-up flood line
    const ys = o.wl + 0.2 + 0.12 * tx(T, s * 25, 9), v = 0.58 + 0.08 * tx(F8, s * 500, y * 500);
    let a: V3 = y < 0.095 ? [0.62, 0.61, 0.58] : [v, v * 0.97, v * 0.9];
    if (y < ys) a = [a[0] * 0.8, a[1] * 0.73, a[2] * 0.58];
    const band = exp(-(((y - ys) / 0.007) ** 2)) * (0.6 + 0.4 * tx(T, s * 90, 3));
    if (y > 0.09 && y < 0.1) a = scl(a, 0.55);
    return [a[0] * (1 - band * 0.45), a[1] * (1 - band * 0.55), a[2] * (1 - band * 0.7)];
  };
  const shade = (q: V3, k: number, out: V3, tint: V3 | null) => {
    let n: V3 = [0, 1, 0], a: V3 = [0.3, 0.3, 0.3], ks = 0.03, sh = 8;
    if (id === 1) { n = [0, 0, -1]; a = wall(q[0], q[1]); }
    else if (id === 2) { n = [-1, 0, 0]; a = wall(q[2] + 7, q[1]); }
    else if (id === 3) { n = [1, 0, 0]; a = wall(q[2] + 3, q[1]); }
    else if (id === 4) { n = [0, -1, 0]; a = [0.2, 0.18, 0.16]; }
    else if (id === 5) {
      n = nrm([q[0] - hx, 0, q[2] - hz]); const ang = atan2(q[0] - hx, hz - q[2]), y = q[1]; ks = 0.3; sh = 35;
      a = scl([0.56, 0.55, 0.5], 0.92 + 0.12 * tx(T, ang * 30, y * 40));
      if (ang > -0.95 && ang < -0.4 && y > 0.24 && y < 0.42) a = (((y - 0.24) * 55) % 1 < 0.35 && tx(F8, ang * 400, y * 300) > 0.42) ? [0.15, 0.15, 0.15] : [0.75, 0.75, 0.72];
      const rs = o.rust * sstep(0.45, 0.02, y - 0.1 * tx(T, ang * 30, 5)) * (0.5 + tx(T, ang * 70, y * 30));
      a = mix(a, [0.24, 0.1, 0.035], clamp(rs)); ks *= 1 - clamp(rs);
    } else if (id === 6) {
      n = [0, 0, 0]; n[bax] = bax === 1 ? 1 : -1; if (bax === 0 && c.p[0] > (o.box as number[])[1]) n[0] = 1;
      const v = 0.85 + 0.3 * tx(F8, q[0] * 300 + q[2] * 300, q[1] * 300); a = [0.46 * v, 0.34 * v, 0.2 * v];
      if (bax === 1 && abs(q[0] - ((o.box as number[])[0] + (o.box as number[])[1]) / 2) < 0.03) { a = [0.6, 0.52, 0.36]; ks = 0.3; sh = 40; }
      if (q[1] < o.wl + 0.06 + 0.04 * tx(T, q[0] * 40 + q[2] * 40, 1)) a = scl(a, 0.55);
    } else if (id === 7) {
      if (o.floor === 1) { const v = 0.2 + 0.14 * tx(F8, q[0] * 700, q[2] * 700) + 0.05 * tx(T, q[0] * 20, q[2] * 20); a = [v * 1.05, v, v * 0.88]; }
      else { const pl = floor(q[0] / 0.19), zz = q[2] + pl * 0.53, seam = q[0] / 0.19 - pl < 0.03 || zz / 1.25 - floor(zz / 1.25) < 0.01 ? 0.35 : 1, gv = (0.7 + 0.6 * (tx(T, zz * 10 + pl * 40, q[0] * 260) - 0.5) + 0.25 * (tx(T, pl * 31, 7) - 0.5)) * seam; a = [0.34 * gv, 0.22 * gv, 0.12 * gv]; }
    }
    const tmp: V3 = [0, 0, 0]; flash(c, q, n, a, ks, sh, tmp);
    for (let j = 0; j < 3; j++) out[j] += tmp[j] * k * (tint ? tint[j] : 1);
  };
  g.drawImage(trace(c, w, h, 2, (d, out) => {
    const t = hit(cp, d), wt = d[1] < 0 ? (o.wl - cp[1]) / d[1] : 1e9;
    if (wt > t) return shade(at(cp, d, t), 1, out, null);
    const p = at(cp, d, wt), n = nrm([(tx(T, p[0] * 60, p[2] * 60) - 0.5) * 0.14, 1, (tx(T, p[0] * 60 + 99, p[2] * 60 + 31) - 0.5) * 0.14]);
    const cs = max(0, -dot(d, n)), fr = min(0.9, 0.14 + 0.86 * (1 - cs) ** 3), rd = sub(d, scl(n, 2 * dot(d, n)));
    const t2 = hit(p, rd); if (t2 < 1e8) shade(at(p, rd, t2), fr * 1.4, out, null);
    shade(at(p, d, hit(p, d)), (1 - fr) * 0.85 * 0.45, out, [0.86, 0.8, 0.6]);
    const I = (FL * dot(c.f, d) ** 3) / (wt * wt), s = I * (0.7 * cs ** 900 + 0.04 * cs ** 40);
    out[0] += s; out[1] += s; out[2] += s;
  }), 0, 0, w, h);
}
function paintBasement(g: G, w: number, h: number, shot: number, r: Rnd) {
  FL = 1.6;
  const S = [[-0.2, 1.6, 0.3, 0.45, 0.15, 2.5], [0.4, 1.35, 1.3, 0.75, 0.3, 3.2], [-0.1, 1.55, 0.8, 0.25, 0.0, 2.1]][shot % 3], j = shot < 3 ? 0 : (r() - 0.5) * 0.4;
  paintRoom(g, w, h, cam([S[0] + j, S[1], S[2]], [S[3] + j, S[4], S[5]], w, h, (r() - 0.5) * 0.05), { wl: 0.05, bz: 3.2, rx: 1.45, heater: [1.0, 2.78, 0.27], rust: 0.6, box: shot === 1 ? [-0.6, -0.15, 0, 0.32, 2.3, 2.75] : null, floor: 0 });
}

// ---------------------------------------------------------------- rating label on a water heater (close-up)
function paintLabel(g: G, w: number, h: number, shot: number) {
  FL = 0.085;
  const LW = 0.15, LH = 0.085, TW = 900, TH = 510, [lc, lg] = mk(TW, TH), f = 'Arial, Helvetica, sans-serif';
  lg.fillStyle = '#f3f1ea'; lg.fillRect(0, 0, TW, TH); lg.fillStyle = '#111'; lg.fillRect(18, 18, TW - 36, 64);
  lg.fillStyle = '#f3f1ea'; lg.font = `bold 38px ${f}`; lg.fillText('RESIDENTIAL GAS WATER HEATER', 40, 64);
  lg.fillStyle = '#141414'; lg.font = `bold 42px ${f}`; lg.fillText('MODEL  XG40T06EC36U1', 40, 160); lg.fillText('SERIAL  1408A021734', 40, 232);
  lg.font = `bold 42px ${f}`; lg.fillText('MFD 04/2014', 40, 298); lg.font = `24px ${f}`;
  ['40 U.S. GAL    NATURAL GAS    36,000 BTU/HR', 'MAX. WORKING PRESSURE 150 PSI    TEST 300 PSI', 'FOR INDOOR INSTALLATION ONLY. SEE MANUAL.'].forEach((s, i) => lg.fillText(s, 40, 360 + i * 34));
  for (let x = 600, k = 0; x < 860; k++) { const bw = 2 + ((k * 7) % 5) * 1.6; if (k % 2 === 0) lg.fillRect(x, 140, bw, 150); x += bw; }
  lg.strokeStyle = '#222'; lg.lineWidth = 3; lg.strokeRect(10, 10, TW - 20, TH - 20);
  const L = lg.getImageData(0, 0, TW, TH).data, T = fbm(41, 32), F8 = fbm(42, 2), RR = 0.28, sk = 0.05 - 0.025 * (shot % 3), cx = -0.13 - 0.03 * (shot % 2);
  const c = cam([cx, 0.405 + 0.02 * (shot % 3), -0.55], [0.0, 0.385, -0.28], w, h, 0.06 - 0.025 * (shot % 4));
  g.drawImage(trace(c, w, h, 1, (d, o) => {
    const p = c.p, a = d[0] * d[0] + d[2] * d[2], b = p[0] * d[0] + p[2] * d[2], disc = b * b - a * (p[0] * p[0] + p[2] * p[2] - RR * RR);
    if (disc < 0) { const v = 0.004 * (1 + d[1]); o[0] = v; o[1] = v * 0.9; o[2] = v * 0.8; return; }
    const t = (-b - sqrt(disc)) / a, q = at(p, d, t), n: V3 = [q[0] / RR, 0, q[2] / RR], su = -atan2(q[0], -q[2]) * RR, du = su + 0.08, dv = 0.43 - q[1];
    const lu = (du * cos(sk) + dv * sin(sk)) / LW, lv = (dv * cos(sk) - du * sin(sk)) / LH, dirt = 0.9 + 0.12 * tx(T, su * 900, q[1] * 900);
    let al: V3, ks = 0.12, sh = 20;
    if (lu >= 0 && lu < 1 && lv >= 0 && lv < 1) {
      const X = lu * (TW - 1), Y = lv * (TH - 1), x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, i0 = (y0 * TW + x0) * 4, i1 = i0 + TW * 4;
      al = [0, 1, 2].map((k) => (((L[i0 + k] * (1 - fx) + L[i0 + 4 + k] * fx) * (1 - fy) + (L[i1 + k] * (1 - fx) + L[i1 + 4 + k] * fx) * fy) / 255) ** 2.2 * 0.8 * dirt) as V3; ks = 0.55; sh = 260;
    } else if (lu > 0.04 && lu < 0.96 && lv > -1.3 && lv < -0.12) { const s = (lv * 6) % 1 > -0.3 || lu > 0.3 ? 1 : 0.1; al = scl([0.7, 0.55, 0.04], s * dirt); }
    else al = scl([0.2, 0.25, 0.3], dirt * (0.85 + 0.2 * tx(F8, su * 2000, q[1] * 200)));
    const ndl = max(0, -dot(n, d)), I = (FL * dot(c.f, d) ** 3) / (t * t);
    for (let k = 0; k < 3; k++) o[k] = al[k] * I * ndl + I * (ks * ndl ** sh + 0.04 * ndl ** 12);
  }), 0, 0, w, h);
}

// ---------------------------------------------------------------- aluminium boat hull on its trailer, dented
function paintBoat(g: G, w: number, h: number, shot: number, r: Rnd) {
  FL = 2.4;
  const S = [[2.0, 1.25, -0.4], [2.7, 1.45, 0.3], [1.6, 1.05, 0.1]][shot % 3], j = shot < 3 ? 0 : (r() - 0.5) * 0.5;
  const c = cam([S[0], S[1], S[2] + j], [0.85, 0.8, 0.75], w, h, (r() - 0.5) * 0.06), cp = c.p, T = fbm(51, 32), F8 = fbm(52, 2), T2 = fbm(12, 64);
  const [nc, ng] = mk(512, 80); ng.font = 'bold 66px Arial, Helvetica, sans-serif'; ng.fillText('MN 4471 KR', 6, 68); const NUM = ng.getImageData(0, 0, 512, 80).data;
  const X = (y: number, z: number) => (0.78 + 0.24 * (y - 0.6)) * (z < 1 ? 1 : sqrt(max(0, 1 - ((z - 1) / 1.45) ** 2)));
  const chine = (z: number) => 0.6 + 0.32 * sstep(0.7, 2.45, z), gun = (z: number) => 1.2 + 0.1 * sstep(0.8, 2.4, z);
  const parts = [[0.6, 0.68, 0.4, 0.5, -3, 2.6], [0.42, 0.6, 0.5, 0.6, -2.5, 2.2], [0.68, 1.02, 0.62, 0.66, -1.1, -0.15], [0.99, 1.02, 0.36, 0.64, -1.1, -0.15]];
  g.drawImage(trace(c, w, h, 2, (d, o) => {
    let t = 1e9, id = 0, ax = 0, q: V3 = [0, 0, 0];
    const den = d[0] - 0.24 * d[1];
    if (den < 0) { // hull side: plane hit first, then march into the tapering bow
      let s = (0.78 - 0.144 - cp[0] + 0.24 * cp[1]) / den;
      for (let k = 0; k < 90 && s > 0; k++, s += 0.012) { const p = at(cp, d, s); if (p[1] < 0.3 || p[1] > 1.45 || p[2] > 2.5) break; if (p[0] <= X(p[1], p[2]) && p[1] > chine(p[2]) - 0.14 && p[1] < gun(p[2])) { t = s; id = 1; q = p; break; } if (p[2] < 1) break; }
    }
    parts.forEach((b, k) => { const [s, a] = boxHit(cp, d, b); if (s < t) { t = s; id = 2 + k; ax = a; } });
    { const oy = cp[1] - 0.3, oz = cp[2] + 0.62, a = d[1] * d[1] + d[2] * d[2], b = oy * d[1] + oz * d[2], disc = b * b - a * (oy * oy + oz * oz - 0.09); if (disc > 0) { const s = (-b - sqrt(disc)) / a, x = cp[0] + s * d[0]; if (s < t && x > 0.72 && x < 0.98) { t = s; id = 6; } } }
    if (d[1] < 0 && -cp[1] / d[1] < t) { t = -cp[1] / d[1]; id = 7; }
    if (!id) return sky(d, o);
    q = at(cp, d, t);
    let n: V3 = [0, 1, 0], al: V3 = [0.2, 0.2, 0.2], ks = 0.05, sh = 8;
    if (id === 1) {
      const y = q[1], z = q[2], dz = z - 0.35, dy = y - 0.93, e = exp(-(dz * dz) / 0.02 - (dy * dy) / 0.008), fold = e * 3 * (tri(dz * 9 + dy * 5) - 0.25);
      const strake = [0.82, 1.02].reduce((m, ys) => m + (abs(y - ys) < 0.012 ? (y - ys) * 30 : 0), 0);
      n = nrm([1, -0.24 + e * dy * 7 + strake + fold * 0.3, e * dz * 4 + (z > 1 ? (z - 1) * 0.5 : 0) + fold * 0.4]);
      const br = 0.93 + 0.1 * tx(F8, z * 6, y * 40), ox = 0.9 + 0.12 * tx(T, z * 20, y * 20); al = scl([0.42, 0.44, 0.46], br * ox); ks = 0.45 * br; sh = 16;
      if (y < chine(z)) { n = nrm([0.4, -1, 0]); al = scl(al, 0.6); }
      if (z > 1.15 && z < 1.95 && y > 0.98 && y < 1.1) { const u = ((1.95 - z) / 0.8) * 511, v = ((1.1 - y) / 0.12) * 79; if (NUM[((v | 0) * 512 + (u | 0)) * 4 + 3] > 128) { al = [0.01, 0.01, 0.012]; ks = 0.2; } }
      if (y > gun(z) - 0.04) { n = nrm([1, 1.2, 0]); al = [0.5, 0.5, 0.52]; ks = 0.8; sh = 30; }
    } else if (id === 2 || id === 5) { n = [0, 0, 0]; n[ax] = d[ax] > 0 ? -1 : 1; al = scl([0.32, 0.33, 0.33], 0.7 + 0.5 * tx(F8, q[2] * 300, q[1] * 300)); ks = 0.3; sh = 12; }
    else if (id === 3) { n = [0, 0, 0]; n[ax] = d[ax] > 0 ? -1 : 1; al = [0.08, 0.09, 0.08]; }
    else if (id === 4) { n = [0, 1, 0]; al = [0.32, 0.33, 0.34]; ks = 0.5; sh = 20; }
    else if (id === 6) { n = nrm([0, q[1] - 0.3, q[2] + 0.62]); al = [0.02, 0.02, 0.022]; if (sqrt((q[1] - 0.3) ** 2 + (q[2] + 0.62) ** 2) < 0.18) al = [0.35, 0.35, 0.33]; ks = 0.1; }
    else { const st = tx(F8, q[0] * 160, q[2] * 160), gr = sstep(0.4, 0.7, tx(T2, q[0] * 8, q[2] * 8)); al = mix([0.16 * (0.5 + st), 0.15 * (0.5 + st), 0.13 * (0.5 + st)], [0.05, 0.08 * (0.5 + st), 0.03], gr); }
    flash(c, q, n, al, ks, sh, o);
  }), 0, 0, w, h);
  const px = max(w, h) / 960; // rivet rows along the strakes and ribs
  for (const ys of [0.84, 1.04]) for (let z = -2.2; z < 2.0; z += 0.045) { const xx = X(ys, z) + 0.004, q = P(c, [xx, ys, z]); if (z > 0.15 && z < 0.55 && abs(ys - 0.93) < 0.15) continue; glow(g, q[0], q[1], 2.6 * px, '210,215,220', 0.5); }
  g.lineCap = 'round'; for (let k = 0; k < 14; k++) { const z = 0.2 + r() * 0.4, y = 0.86 + r() * 0.12, a = P(c, [X(y, z) + 0.003, y, z]), b = P(c, [X(y, z + 0.08) + 0.003, y + (r() - 0.5) * 0.03, z + 0.05 + r() * 0.12]); path(g, [a, b], false); g.lineWidth = px * (0.6 + r()); g.strokeStyle = `rgba(230,235,240,${0.2 + r() * 0.4})`; g.stroke(); }
  const pl = P(c, [-12, 3, 30]); glow(g, pl[0], pl[1], 30 * px, '255,190,110', 0.5);
}

// ---------------------------------------------------------------- generic: dim room, nothing in focus
function paintGeneric(g: G, w: number, h: number, shot: number, r: Rnd) {
  const sw = max(8, (w / 14) | 0), sh = max(8, (h / 14) | 0), [s, sg] = mk(sw, sh), [m, mg] = mk(sw * 3, sh * 3), k = shot % 3;
  sg.fillStyle = '#17140f'; sg.fillRect(0, 0, sw, sh); sg.fillStyle = '#0b0a08'; sg.fillRect(0, sh * 0.68, sw, sh);
  sg.fillStyle = '#26211a'; sg.fillRect(sw * (0.12 + k * 0.1), sh * 0.15, sw * 0.22, sh * 0.53);
  sg.fillStyle = '#1b2430'; sg.fillRect(sw * 0.62, sh * 0.2, sw * 0.25, sh * 0.25);
  sg.fillStyle = '#060504'; sg.fillRect(sw * 0.3, sh * (0.55 + 0.03 * k), sw * 0.38, sh * 0.08); sg.fillRect(sw * 0.33, sh * 0.6, sw * 0.04, sh * 0.25); sg.fillRect(sw * 0.62, sh * 0.6, sw * 0.04, sh * 0.25);
  glow(sg, sw * (0.78 - k * 0.2), sh * 0.5, sw * 0.25, '255,170,90', 0.7);
  mg.drawImage(s, 0, 0, sw * 3, sh * 3); g.drawImage(m, 0, 0, w, h);
  for (let i = 0; i < 4; i++) glow(g, w * r(), h * (0.2 + 0.4 * r()), w * (0.03 + r() * 0.04), '255,200,140', 0.12);
}

// ---------------------------------------------------------------- frame cache + public API
const PAINT_FNS: Record<SceneKind, (g: G, w: number, h: number, shot: number, r: Rnd, lights: number[][]) => void> = { car: paintCar, 'house-water': paintBasement, label: paintLabel, boat: paintBoat, generic: paintGeneric };
const stills = new Map<string, Still>();
function still(kind: SceneKind, w: number, h: number, shot: number): Still {
  const key = `${kind}:${w}x${h}:${shot}`;
  let s = stills.get(key);
  if (!s) {
    const [cv, g] = mk(w, h), lights: number[][] = [];
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    (PAINT_FNS[kind] ?? paintGeneric)(g, w, h, shot, rng(shot * 7919 + kind.length * 131 + 1), lights);
    s = { cv, lights }; stills.set(key, s);
    if (stills.size > 4) stills.delete(stills.keys().next().value as string);
  }
  return s;
}

/** Draws one viewfinder frame of `kind` at time t (seconds). shotIndex (0, 1, 2...) varies the composition. */
export function paintScene(ctx: CanvasRenderingContext2D, w: number, h: number, kind: SceneKind, t: number, shotIndex: number): void {
  w = Math.round(w); h = Math.round(h);
  if (w < 2 || h < 2) return;
  const s = still(kind, w, h, max(0, shotIndex | 0)), k = min(w, h) / 720;
  const dx = (2.8 * sin(t * 1.3) + 1.6 * sin(t * 2.9 + 1.3) + 0.5 * sin(t * 7.1)) * k, dy = (2.4 * sin(t * 1.1 + 2) + 1.4 * sin(t * 3.3 + 0.4) + 0.5 * sin(t * 6.3 + 1)) * k;
  ctx.save();
  ctx.translate(w / 2 + dx, h / 2 + dy); ctx.rotate(0.0045 * sin(t * 0.8 + 0.5) + 0.0022 * sin(t * 2.1 + 2.2)); ctx.scale(1.045, 1.045); ctx.translate(-w / 2, -h / 2);
  ctx.drawImage(s.cv, 0, 0, w, h);
  if ((t % 0.9) < 0.45) for (const [x, y, rr, a] of s.lights) glow(ctx, x, y, rr, '255,150,35', a);
  ctx.restore();
  ctx.save(); // live sensor grain
  const tiles = grain(), n = floor(t * 30), ox = (n * 73) % 192, oy = (n * 151) % 192;
  ctx.globalAlpha = kind === 'label' ? 0.5 : 0.9; ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(tiles[n % 3], 'repeat') as CanvasPattern; ctx.fillRect(ox, oy, w, h);
  ctx.restore();
  const v = ctx.createRadialGradient(w / 2, h / 2, min(w, h) * 0.32, w / 2, h / 2, sqrt(w * w + h * h) * 0.55);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}

/** Small amber date/time stamp in the bottom-right corner, like a camera overlay. */
export function stampPhoto(ctx: CanvasRenderingContext2D, w: number, h: number, text: string): void {
  const k = min(w, h) / 720;
  ctx.save();
  ctx.font = `600 ${max(10, 21 * k)}px "Courier New", ui-monospace, monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(255,110,0,0.7)'; ctx.shadowBlur = 5 * k; ctx.fillStyle = '#ffb347';
  ctx.fillText(text, w - 20 * k, h - 20 * k);
  ctx.restore();
}
