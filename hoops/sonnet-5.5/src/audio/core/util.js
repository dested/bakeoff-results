// Small shared helpers for the audio module (no WebAudio dependencies, safe to import from node).

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dbToGain = (db) => Math.pow(10, db / 20);
export const gainToDb = (g) => 20 * Math.log10(Math.max(g, 1e-9));
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Uniform random in [a, b). */
export const rn = (a, b) => a + Math.random() * (b - a);
/** Random pick from an array. */
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/** Deterministic PRNG (mulberry32): rng(seed)() -> [0,1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Soft-clip transfer curve (tanh) for WaveShaperNode. `k` = drive, output is normalised to +-1. */
export function softClipCurve(k, n = 1024) {
  const c = new Float32Array(n);
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / norm;
  }
  return c;
}

/** Asymmetric clip (adds even harmonics: gritty/"tube"). */
export function asymClipCurve(k, bias = 0.25, n = 1024) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * (x + bias)) - Math.tanh(k * bias);
  }
  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(c[i]));
  for (let i = 0; i < n; i++) c[i] /= m;
  return c;
}

/** Staircase (bit-crush) transfer curve with `bits` of resolution. */
export function crushCurve(bits, n = 2049) {
  const c = new Float32Array(n);
  const steps = Math.pow(2, bits - 1);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  return c;
}

const warned = new Set();
/** console.warn each distinct message only once (unknown names would otherwise spam the console every frame). */
export function warnOnce(msg) {
  if (warned.has(msg)) return;
  warned.add(msg);
  console.warn('[audio] ' + msg);
}
