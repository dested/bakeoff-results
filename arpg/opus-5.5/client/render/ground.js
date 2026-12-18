// Wickhollow — procedural ground textures (seamless 512x512 CanvasTextures), water & lava materials.
import * as THREE from 'three';

const S = 512;
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---- periodic value noise -------------------------------------------------------------------
function makeNoise(R) {
  const lat = new Map();
  function lattice(P) {
    if (!lat.has(P)) { const a = new Float32Array(P * P); for (let i = 0; i < a.length; i++) a[i] = R(); lat.set(P, a); }
    return lat.get(P);
  }
  // u,v in [0,1) ; P = period (cells per tile)
  function vnoise(u, v, P) {
    const L = lattice(P);
    const x = u * P, y = v * P;
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
    const a = L[y0 * P + x0], b = L[y0 * P + x1], c = L[y1 * P + x0], d = L[y1 * P + x1];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  }
  function fbm(u, v, P, oct = 4, gain = 0.5) {
    let s = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += vnoise(u, v, P << i) * a; n += a; a *= gain; }
    return s / n;
  }
  return { vnoise, fbm };
}
// ---- periodic voronoi (jittered grid) -------------------------------------------------------
function makeVoronoi(R, G, jitter = 0.9) {
  const pts = new Float32Array(G * G * 2);
  for (let i = 0; i < G * G; i++) { pts[i * 2] = 0.5 + (R() - 0.5) * jitter; pts[i * 2 + 1] = 0.5 + (R() - 0.5) * jitter; }
  // returns [F1, F2, cellId] in cell units
  const out = [0, 0, 0];
  return function (u, v) {
    const x = u * G, y = v * G;
    const xi = Math.floor(x), yi = Math.floor(y);
    let f1 = 1e9, f2 = 1e9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy;
      const wx = ((cx % G) + G) % G, wy = ((cy % G) + G) % G;
      const k = wy * G + wx;
      const px = cx + pts[k * 2], py = cy + pts[k * 2 + 1];
      const d = Math.hypot(px - x, py - y);
      if (d < f1) { f2 = f1; f1 = d; id = k; } else if (d < f2) f2 = d;
    }
    out[0] = f1; out[1] = f2; out[2] = id;
    return out;
  };
}
function hash1(n) { n = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); n ^= n >>> 15; return ((n >>> 0) % 10000) / 10000; }

// ---- theme generators: fill albedo (rgb 0..1), height (0..1), rough (0..1) per pixel ------------
const GEN = {};

GEN.town = (R, N, px) => {
  const vor = makeVoronoi(R, 18, 0.75);
  return (u, v, o) => {
    const [f1, f2, id] = vor(u, v);
    const edge = (f2 - f1) * 0.5; // distance to border (cell units)
    const r = hash1(id), r2 = hash1(id + 999);
    const h = smooth(0.0, 0.16, edge);
    const n = N.fbm(u, v, 32, 3), n2 = N.fbm(u, v, 8, 3);
    // stone colour: grey-brown variety
    let base = 0.36 + r * 0.16 + (n - 0.5) * 0.18;
    const warm = r2 * 0.06;
    o.r = base * (1.0 + warm); o.g = base * (0.96 + warm * 0.4); o.b = base * (0.9 - warm * 0.3);
    // dome shade
    const dome = 0.75 + 0.25 * smooth(0.0, 0.45, f2 - f1);
    o.r *= dome; o.g *= dome; o.b *= dome;
    // grime between stones: dark dirt
    const gap = 1 - h;
    const dirt = [0.16, 0.13, 0.1];
    o.r = lerp(o.r, dirt[0] * (0.8 + n2 * 0.5), gap); o.g = lerp(o.g, dirt[1] * (0.8 + n2 * 0.5), gap); o.b = lerp(o.b, dirt[2] * (0.8 + n2 * 0.5), gap);
    // large-scale grime/wear patches
    const wear = smooth(0.45, 0.75, n2);
    o.r *= 1 - wear * 0.25; o.g *= 1 - wear * 0.22; o.b *= 1 - wear * 0.18;
    // occasional mossy stones near gaps
    const moss = smooth(0.62, 0.8, N.fbm(u + 0.3, v, 16, 3)) * gap;
    o.r = lerp(o.r, 0.2, moss * 0.6); o.g = lerp(o.g, 0.25, moss * 0.6); o.b = lerp(o.b, 0.13, moss * 0.6);
    o.h = h * (0.75 + 0.25 * smooth(0, 0.45, f2 - f1)) + (n - 0.5) * 0.08;
    o.rough = 0.75 + gap * 0.2 - (1 - wear) * 0.05;
  };
};

GEN.fields = (R, N, px) => {
  const vor = makeVoronoi(R, 7, 0.95);
  const vor2 = makeVoronoi(R, 19, 0.9);
  return (u, v, o) => {
    const n = N.fbm(u, v, 8, 5), n2 = N.fbm(u, v, 32, 3), n3 = N.fbm(u + 0.5, v + 0.2, 4, 3);
    let g = 0.42 + (n - 0.5) * 0.25 + (n2 - 0.5) * 0.1;
    // ash grey with slight brown in low areas
    const brown = smooth(0.4, 0.65, n3);
    o.r = g * lerp(1.0, 1.08, brown); o.g = g * lerp(0.99, 0.98, brown); o.b = g * lerp(1.0, 0.86, brown);
    // pale ash drifts
    const drift = smooth(0.55, 0.72, N.fbm(u, v, 16, 4));
    o.r = lerp(o.r, 0.5, drift * 0.5); o.g = lerp(o.g, 0.5, drift * 0.5); o.b = lerp(o.b, 0.5, drift * 0.5);
    // cracks (large polygons), broken up by noise
    const [a1, a2] = vor(u, v);
    const [b1, b2] = vor2(u, v);
    const crackW = 0.035 + 0.03 * N.vnoise(u, v, 16);
    let crack = (1 - smooth(0, crackW, a2 - a1)) * smooth(0.42, 0.62, N.fbm(u + 0.7, v, 8, 3));
    crack = Math.max(crack, (1 - smooth(0, 0.05, b2 - b1)) * smooth(0.55, 0.7, N.fbm(u, v + 0.4, 8, 3)) * 0.8);
    o.r *= 1 - crack * 0.5; o.g *= 1 - crack * 0.5; o.b *= 1 - crack * 0.48;
    // pebbles
    const peb = smooth(0.82, 0.86, N.vnoise(u, v, 128)) * 0.5;
    o.r += peb * 0.12; o.g += peb * 0.12; o.b += peb * 0.12;
    o.h = n * 0.6 + n2 * 0.2 - crack * 0.5 + peb * 0.2;
    o.rough = 0.92;
  };
};

GEN.mire = (R, N, px) => {
  return (u, v, o) => {
    const n = N.fbm(u, v, 8, 5), n2 = N.fbm(u, v, 32, 3);
    const wetN = N.fbm(u + 0.33, v + 0.71, 4, 4);
    const mossN = N.fbm(u + 0.1, v + 0.5, 8, 4);
    let g = 0.3 + (n - 0.5) * 0.14 + (n2 - 0.5) * 0.06;
    o.r = g * 1.08; o.g = g * 0.98; o.b = g * 0.78;
    const wet = smooth(0.53, 0.6, wetN);
    o.r = lerp(o.r, 0.17, wet * 0.7); o.g = lerp(o.g, 0.18, wet * 0.7); o.b = lerp(o.b, 0.15, wet * 0.7);
    const moss = smooth(0.52, 0.66, mossN) * (1 - wet);
    const mv = 0.75 + 0.5 * n2;
    o.r = lerp(o.r, 0.22 * mv, moss); o.g = lerp(o.g, 0.3 * mv, moss); o.b = lerp(o.b, 0.13 * mv, moss);
    // wet rim highlight
    const rim = smooth(0.45, 0.5, wetN) * (1 - smooth(0.5, 0.56, wetN));
    o.r += rim * 0.03; o.g += rim * 0.035; o.b += rim * 0.03;
    o.h = n * 0.5 + moss * 0.3 - wet * 0.3 + n2 * 0.1;
    o.rough = lerp(0.92, 0.4, wet) - moss * 0.05;
  };
};

GEN.vaults = (R, N, px) => {
  // irregular flagstone rows
  const rows = 8, rh = 1 / rows;
  const cuts = [];
  for (let r = 0; r < rows; r++) {
    const c = []; let x = R() * 0.2;
    while (x < 1 + 1e-6) { c.push(x); x += 0.12 + R() * 0.12; }
    // make last stone wrap nicely: drop cut too close to first+1
    if (c.length > 1 && (1 + c[0]) - c[c.length - 1] < 0.08) c.pop();
    cuts.push(c);
  }
  return (u, v, o) => {
    const r = Math.min(rows - 1, Math.floor(v * rows));
    const fy = v * rows - r;
    const c = cuts[r];
    let k = 0; // stone index: largest cut <= u (wrapping)
    let left = c[c.length - 1] - 1, right = c[0];
    for (let i = 0; i < c.length; i++) { if (c[i] <= u) { k = i + 1; left = c[i]; right = i + 1 < c.length ? c[i + 1] : c[0] + 1; } }
    if (k === 0) k = c.length; // wrapped stone
    const dx = Math.min(u - left, right - u) * rows; // distance to vertical joint in row units
    const dy = Math.min(fy, 1 - fy);
    const ed = Math.min(dx, dy);
    const sid = r * 100 + (k % c.length);
    const sr = hash1(sid), sr2 = hash1(sid + 77);
    const n = N.fbm(u, v, 16, 4), n2 = N.fbm(u, v, 64, 2);
    let g = 0.26 + sr * 0.08 + (n - 0.5) * 0.12 + (n2 - 0.5) * 0.05;
    o.r = g * 1.02; o.g = g * 0.97; o.b = g * 1.0;
    const bevel = smooth(0.0, 0.08, ed);
    o.r *= 0.55 + 0.45 * bevel; o.g *= 0.55 + 0.45 * bevel; o.b *= 0.55 + 0.45 * bevel;
    // joint glow: faint ember in some joints
    const veinMask = smooth(0.52, 0.7, N.fbm(u + 0.2, v + 0.6, 4, 3));
    const joint = 1 - smooth(0.0, 0.035, ed);
    // crack veins through stones (ridged noise)
    const rn = Math.abs(N.fbm(u, v, 8, 4) - 0.5);
    const vein = (1 - smooth(0.0, 0.018, rn)) * smooth(0.45, 0.65, N.fbm(u + 0.9, v + 0.1, 4, 3));
    const em = Math.max(joint * veinMask, vein) * (0.7 + 0.3 * sr2);
    o.r = lerp(o.r, 0.75, em * 0.75); o.g = lerp(o.g, 0.22, em * 0.75); o.b = lerp(o.b, 0.05, em * 0.75);
    o.em = em;
    o.h = bevel * 0.7 + n * 0.3;
    o.rough = 0.8 - sr * 0.15;
  };
};

GEN.cathedral = (R, N, px) => {
  const T = 6; // tiles per texture (8 world units -> ~1.33m tiles)
  const vor = makeVoronoi(R, 9, 0.9);
  const vor2 = makeVoronoi(R, 24, 0.9);
  const vorId = (u, v) => vor2(u, v)[2];
  const broken = new Set();
  for (let i = 0; i < 2; i++) broken.add(Math.floor(R() * T * T));
  return (u, v, o) => {
    const tx = Math.floor(u * T), ty = Math.floor(v * T);
    const fx = u * T - tx, fy = v * T - ty;
    const tid = ty * T + tx;
    const ed = Math.min(fx, 1 - fx, fy, 1 - fy);
    const checker = (tx + ty) % 2;
    const tr = hash1(tid + 5);
    const n = N.fbm(u, v, 16, 4), n2 = N.fbm(u, v, 64, 2);
    // marble with veins
    const tur = N.fbm(u + tr, v, 8, 5);
    const vein = Math.pow(Math.abs(Math.sin((u * 3 + v * 2 + tur * 4 + tr * 6) * Math.PI)), 0.25);
    let g = checker ? 0.62 : 0.69;
    g += (tr - 0.5) * 0.06 + (n - 0.5) * 0.08;
    g *= 0.82 + 0.18 * vein;
    o.r = g * 1.0; o.g = g * 0.98; o.b = g * 0.95;
    if (checker) { o.r *= 0.94; o.g *= 0.95; o.b *= 1.0; }
    const bevel = smooth(0.0, 0.035, ed);
    const grout = 1 - smooth(0.0, 0.015, ed);
    o.r *= 0.7 + 0.3 * bevel; o.g *= 0.7 + 0.3 * bevel; o.b *= 0.7 + 0.3 * bevel;
    o.r = lerp(o.r, 0.12, grout); o.g = lerp(o.g, 0.11, grout); o.b = lerp(o.b, 0.1, grout);
    // cracks
    const [f1, f2] = vor(u, v);
    const crack = (1 - smooth(0, 0.025, f2 - f1)) * smooth(0.56, 0.66, N.fbm(u + 0.4, v + 0.4, 8, 3));
    o.r *= 1 - crack * 0.6; o.g *= 1 - crack * 0.6; o.b *= 1 - crack * 0.6;
    let h = bevel * 0.6 + vein * 0.05 - crack * 0.4;
    // broken tiles -> rubble & dirt
    if (broken.has(tid) && hash1(vorId(u, v) + 31) < 0.55) {
      const rub = N.fbm(u, v, 64, 3);
      const d = 0.32 + rub * 0.16;
      o.r = d * 1.05; o.g = d; o.b = d * 0.92;
      const chip = smooth(0.6, 0.66, N.vnoise(u, v, 96));
      o.r += chip * 0.2; o.g += chip * 0.2; o.b += chip * 0.19;
      h = 0.1 + rub * 0.2 + chip * 0.2;
    }
    // dust
    const dust = smooth(0.42, 0.8, N.fbm(u + 0.6, v + 0.2, 4, 4)) * 0.55 + n2 * 0.05;
    o.r = lerp(o.r, 0.58, dust * 0.5); o.g = lerp(o.g, 0.56, dust * 0.5); o.b = lerp(o.b, 0.52, dust * 0.5);
    o.h = h;
    o.rough = 0.55 + dust * 0.4 + grout * 0.3;
  };
};

// ---- canvas strokes (wrapped) ----------------------------------------------------------------
function wrapDraw(ctx, x, y, r, fn) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue;
    ctx.save(); ctx.translate(x + ox, y + oy); fn(ctx); ctx.restore();
  }
}
const DECOR = {
  fields(ctx, R) {
    // dead grass tufts
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S, n = 5 + Math.floor(R() * 7);
      const hue = R();
      wrapDraw(ctx, x, y, 20, c => {
        for (let k = 0; k < n; k++) {
          const a = -Math.PI / 2 + (R() - 0.5) * 1.8, L = 6 + R() * 12;
          c.strokeStyle = `rgba(${130 + hue * 30 | 0},${118 + hue * 20 | 0},${88 + hue * 10 | 0},${0.55 + R() * 0.3})`;
          c.lineWidth = 1 + R() * 0.8;
          c.beginPath(); c.moveTo((R() - 0.5) * 4, 0); c.quadraticCurveTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5, Math.cos(a + 0.3) * L, Math.sin(a + 0.2) * L * 0.8); c.stroke();
        }
      });
    }
    // small stones
    for (let i = 0; i < 40; i++) {
      const x = R() * S, y = R() * S, r = 1.5 + R() * 3;
      wrapDraw(ctx, x, y, 6, c => { c.fillStyle = 'rgba(30,28,26,0.5)'; c.beginPath(); c.ellipse(1, 1, r, r * 0.7, 0, 0, 7); c.fill(); c.fillStyle = `rgba(${120 + R() * 40 | 0},${118 + R() * 30 | 0},${112 + R() * 30 | 0},0.9)`; c.beginPath(); c.ellipse(0, 0, r, r * 0.7, R(), 0, 7); c.fill(); });
    }
  },
  mire(ctx, R) {
    // twigs & roots
    for (let i = 0; i < 26; i++) {
      const x = R() * S, y = R() * S;
      wrapDraw(ctx, x, y, 40, c => {
        c.strokeStyle = `rgba(${40 + R() * 20 | 0},${34 + R() * 14 | 0},${24 + R() * 8 | 0},0.8)`;
        c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(0, 0);
        let px = 0, py = 0;
        for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 22; py += (R() - 0.5) * 22; c.lineTo(px, py); }
        c.stroke();
      });
    }
    // moss tufts
    for (let i = 0; i < 60; i++) {
      const x = R() * S, y = R() * S;
      wrapDraw(ctx, x, y, 10, c => { c.fillStyle = `rgba(${50 + R() * 30 | 0},${70 + R() * 30 | 0},${30 + R() * 10 | 0},0.5)`; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc((R() - 0.5) * 8, (R() - 0.5) * 8, 1 + R() * 2.5, 0, 7); c.fill(); } });
    }
  },
  town(ctx, R) {
    for (let i = 0; i < 30; i++) {
      const x = R() * S, y = R() * S;
      wrapDraw(ctx, x, y, 14, c => { c.fillStyle = `rgba(20,18,15,${0.15 + R() * 0.15})`; c.beginPath(); c.ellipse(0, 0, 6 + R() * 8, 4 + R() * 5, R() * 3, 0, 7); c.fill(); });
    }
  },
  vaults(ctx, R) {
    for (let i = 0; i < 30; i++) {
      const x = R() * S, y = R() * S;
      wrapDraw(ctx, x, y, 6, c => { c.fillStyle = `rgba(${70 + R() * 30 | 0},${62 + R() * 20 | 0},${58 + R() * 20 | 0},0.7)`; c.beginPath(); c.ellipse(0, 0, 1.5 + R() * 2.5, 1 + R() * 2, R() * 3, 0, 7); c.fill(); });
    }
  },
  cathedral(ctx, R) {
    // scattered rubble chips and pale dust specks
    for (let i = 0; i < 50; i++) {
      const x = R() * S, y = R() * S, r = 1 + R() * 3;
      wrapDraw(ctx, x, y, 6, c => { c.fillStyle = `rgba(${150 + R() * 40 | 0},${146 + R() * 40 | 0},${138 + R() * 40 | 0},0.8)`; c.beginPath(); c.moveTo(-r, 0); c.lineTo(0, -r * 0.8); c.lineTo(r, r * 0.3); c.lineTo(-r * 0.2, r); c.closePath(); c.fill(); });
    }
  },
};

// ---- build ---------------------------------------------------------------------------------
const THEMES = ['town', 'fields', 'mire', 'vaults', 'cathedral'];
const SEEDS = { town: 11, fields: 23, mire: 37, vaults: 41, cathedral: 53 };
const _data = new Map();
function compute(theme) {
  if (!GEN[theme]) theme = 'fields';
  if (_data.has(theme)) return _data.get(theme);
  const R = mulberry32(SEEDS[theme] * 7919);
  const N = makeNoise(mulberry32(SEEDS[theme] * 131));
  const f = GEN[theme](R, N);
  const alb = new Float32Array(S * S * 3), hgt = new Float32Array(S * S), rgh = new Float32Array(S * S);
  const o = { r: 0, g: 0, b: 0, h: 0, rough: 0.9, em: 0 };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    o.em = 0;
    f((x + 0.5) / S, (y + 0.5) / S, o);
    const i = y * S + x;
    alb[i * 3] = o.r; alb[i * 3 + 1] = o.g; alb[i * 3 + 2] = o.b; hgt[i] = o.h; rgh[i] = o.rough;
  }
  const d = { theme, alb, hgt, rgh };
  _data.set(theme, d);
  return d;
}
function canvas() {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(S, S);
  const c = document.createElement('canvas'); c.width = S; c.height = S; return c;
}
const _tex = new Map();
export function makeGroundTexture(theme) {
  if (_tex.has(theme)) return _tex.get(theme);
  const d = compute(theme);
  const cv = canvas();
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const { alb, hgt } = d;
  const k = theme === 'cathedral' ? 1.6 : theme === 'town' ? 2.6 : 2.0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    // fake top-left light from height gradient
    const hx = hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x + S - 1) % S)];
    const hy = hgt[((y + 1) % S) * S + x] - hgt[((y + S - 1) % S) * S + x];
    const sh = 1 + (-hx * 0.7 - hy * 0.7) * k;
    for (let c = 0; c < 3; c++) {
      const val = clamp01(alb[i * 3 + c] * sh);
      img.data[i * 4 + c] = Math.round(Math.pow(val, 1 / 1.0) * 255);
    }
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (DECOR[theme]) DECOR[theme](ctx, mulberry32(SEEDS[theme] * 17));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  _tex.set(theme, tex);
  return tex;
}
// Roughness map (use as material.roughnessMap with material.roughness = 1). Linear colour space.
const _rough = new Map();
export function makeGroundNormalOrRough(theme) {
  if (_rough.has(theme)) return _rough.get(theme);
  const d = compute(theme);
  const cv = canvas();
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const r = Math.round(clamp01(d.rgh[i]) * 255);
    img.data[i * 4] = r; img.data[i * 4 + 1] = r; img.data[i * 4 + 2] = r; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  tex.userData.kind = 'roughness';
  _rough.set(theme, tex);
  return tex;
}
// Optional bump/height map (use as material.bumpMap, bumpScale ~ 1..3).
const _bump = new Map();
export function makeGroundBump(theme) {
  if (_bump.has(theme)) return _bump.get(theme);
  const d = compute(theme);
  const cv = canvas();
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < S * S; i++) { mn = Math.min(mn, d.hgt[i]); mx = Math.max(mx, d.hgt[i]); }
  for (let i = 0; i < S * S; i++) {
    const r = Math.round(((d.hgt[i] - mn) / (mx - mn || 1)) * 255);
    img.data[i * 4] = r; img.data[i * 4 + 1] = r; img.data[i * 4 + 2] = r; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  _bump.set(theme, tex);
  return tex;
}

export const GROUND_TINT = {
  town: 0xd2c8b8,
  fields: 0xc4c2bc,
  mire: 0xc8d0b8,
  vaults: 0xc0b4ac,
  cathedral: 0xc8c6c8,
};

// Convenience: a ready ground material for a theme (repeat = world units per tile handled by caller via texture.repeat).
export function makeGroundMaterial(theme) {
  const map = makeGroundTexture(theme);
  return new THREE.MeshStandardMaterial({
    map, color: GROUND_TINT[theme] ?? 0xffffff,
    roughnessMap: makeGroundNormalOrRough(theme), roughness: 1, metalness: 0,
    bumpMap: makeGroundBump(theme), bumpScale: 1.5,
  });
}

// ---- water ---------------------------------------------------------------------------------
let _waterNormal = null;
function waterNormalTexture() {
  if (_waterNormal) return _waterNormal;
  const R = mulberry32(991);
  const N = makeNoise(R);
  const W = 256;
  const h = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) h[y * W + x] = N.fbm(x / W, y / W, 4, 4, 0.55);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = W;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, W);
  const k = 6;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = (h[y * W + ((x + 1) % W)] - h[y * W + ((x + W - 1) % W)]) * k;
    const dy = (h[((y + 1) % W) * W + x] - h[((y + W - 1) % W) * W + x]) * k;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * W + x) * 4;
    img.data[i] = Math.round((-dx / len * 0.5 + 0.5) * 255);
    img.data[i + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
    img.data[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  _waterNormal = tex;
  return tex;
}
// Dark murky water. Update `material.uniforms.time.value = seconds` each frame for drifting ripples.
// UVs of the plane drive the ripple scale (texture.repeat 3x per UV unit); for large planes set
// material.normalMap.repeat to (planeWidth/4, planeDepth/4).
export function makeWaterMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2e403a, roughness: 0.12, metalness: 0.2,
    normalMap: waterNormalTexture(), normalScale: new THREE.Vector2(0.45, 0.45),
    transparent: true, opacity: 0.9, depthWrite: false,
    emissive: 0x13241f, emissiveIntensity: 1,
  });
  mat.uniforms = { time: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.time = mat.uniforms.time;
    shader.fragmentShader = 'uniform float time;\n' + shader.fragmentShader.replace(
      'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
      `vec3 mapN1 = texture2D( normalMap, vNormalMapUv + vec2( time * 0.013, time * 0.009 ) ).xyz * 2.0 - 1.0;
       vec3 mapN2 = texture2D( normalMap, vNormalMapUv * 1.37 + vec2( -time * 0.011, time * 0.015 ) ).xyz * 2.0 - 1.0;
       vec3 mapN = normalize( vec3( mapN1.xy + mapN2.xy, mapN1.z * mapN2.z ) );`
    );
  };
  mat.customProgramCacheKey = () => 'wick-water';
  mat.userData.update = (t) => { mat.uniforms.time.value = t; };
  return mat;
}

// ---- lava ----------------------------------------------------------------------------------
// Animated lava (world-space pattern, so any plane size works). Update `material.uniforms.time.value`.
export function makeLavaMaterial() {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, intensity: { value: 1.0 } }]);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vW;
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        #ifdef USE_INSTANCING
          wp = modelMatrix * instanceMatrix * vec4( position, 1.0 );
        #endif
        vW = wp.xz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float time;
      uniform float intensity;
      varying vec2 vW;
      #include <common>
      #include <fog_pars_fragment>
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
      }
      float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += vn(p) * a; p = p * 2.03 + 1.7; a *= 0.5; } return s; }
      vec2 cell(vec2 p) {
        vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 o = vec2(h2(i + g), h2(i + g + 17.3));
          o = 0.5 + 0.4 * sin(time * 0.35 + 6.2831 * o);
          float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        return vec2(d1, d2);
      }
      void main() {
        vec2 p = vW * 0.55;
        vec2 warp = vec2(fb(p + time * 0.05), fb(p.yx - time * 0.04));
        vec2 c = cell(p + warp * 1.2);
        float edge = c.y - c.x;
        float glow = 1.0 - smoothstep(0.0, 0.2, edge);
        float n = fb(p * 2.0 + warp * 2.0 - time * 0.08);
        float pulse = 0.85 + 0.15 * sin(time * 1.7 + n * 6.0);
        vec3 crust = mix(vec3(0.03, 0.012, 0.01), vec3(0.16, 0.035, 0.012), n);
        vec3 hot = mix(vec3(0.9, 0.12, 0.01), vec3(1.8, 0.65, 0.12), glow * glow);
        float k = clamp(glow * pulse + smoothstep(0.6, 0.95, n) * 0.3, 0.0, 1.0);
        vec3 col = mix(crust, hot, k) * intensity;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.update = (t) => { mat.uniforms.time.value = t; };
  return mat;
}
