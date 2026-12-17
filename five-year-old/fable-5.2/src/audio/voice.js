// Little creature voices: a glottal pulse train through a small, chipmunk-sized throat.

import { TAU, clamp, curve, dcBlock, fadeEdges, level, sat } from './dsp.js';

// first three formants of an adult; `size` scales them up for tiny creatures
const VOWEL = {
  a: [760, 1250, 2600], e: [480, 1900, 2600], i: [300, 2300, 3000], o: [470, 860, 2500], u: [330, 780, 2300],
  aw: [600, 950, 2500], uh: [560, 1200, 2450], m: [240, 900, 2100], ae: [680, 1700, 2500],
};

/**
 * One utterance. f: pitch curve (Hz), vow: [[u,'a'],...] vowel path, env: loudness curve,
 * breath: aspiration, growl: [rate, depth] for snores and grumbles.
 */
export function sing(out, sr, { t = 0, len = 0.3, f, vow = [[0, 'a']], env = [[0, 0], [0.1, 1], [0.8, 0.8], [1, 0]], amp = 0.5, size = 1.5, breath = 0.12, voiced = 1, vib = null, growl = null, seed = 5, soft = 0.5, lp = 6000 }) {
  const n0 = Math.round(t * sr), N = Math.floor(len * sr);
  let s = seed | 0 || 9;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) * 2.3283064365e-10;
  const path = [0, 1, 2].map((k) => vow.map(([u, v]) => [u, VOWEL[v][k] * size]));
  const Q = [5, 8, 9], G = [1, 0.75, 0.35];
  const b0 = [0, 0, 0], a1 = [0, 0, 0], a2 = [0, 0, 0], y1 = [0, 0, 0], y2 = [0, 0, 0];
  let x1 = 0, x2 = 0, ph = 0, e = 0, de = 0, hz = 200, l = 0, g1 = 0, v = voiced, jit = 1, nl = 0;
  const lk = 1 - Math.exp((-TAU * lp) / sr);
  for (let i = 0; i < N; i++) {
    if ((i & 31) === 0) {
      const u = i / N, ti = i / sr;
      hz = curve(f, u);
      if (vib) hz *= 1 + vib[1] * Math.sin(TAU * vib[0] * ti);
      let et = curve(env, Math.min(1, (i + 32) / N));
      if (growl) et *= 1 - growl[1] * (0.5 + 0.5 * Math.sin(TAU * growl[0] * ti));
      de = (et - e) / 32;
      v = typeof voiced === 'number' ? voiced : curve(voiced, u);
      for (let m = 0; m < 3; m++) {
        // a formant never sits far below the pitch, or tiny voices would lose their body
        const fr = Math.max(curve(path[m], u), m === 0 ? hz * 1.02 : 0);
        const w = (TAU * clamp(fr, 60, sr * 0.42)) / sr, al = Math.sin(w) / (2 * Q[m]), a0 = 1 + al;
        b0[m] = al / a0; a1[m] = (-2 * Math.cos(w)) / a0; a2[m] = (1 - al) / a0;
      }
    }
    e += de;
    ph += (hz * jit) / sr;
    if (ph >= 1) { ph -= 1; jit = 1 + (rnd() - 0.5) * 0.02; }
    // Rosenberg-like glottal flow, differentiated
    const g = ph < 0.42 ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / 0.42) : ph < 0.62 ? Math.cos(((Math.PI / 2) * (ph - 0.42)) / 0.2) : 0;
    const dg = (g - g1) * (sr / hz) * 0.16;
    g1 = g;
    const nz = rnd() * 2 - 1;
    nl += 0.4 * (nz - nl);
    const x = ((dg * (1 - soft * 0.5) + g * soft * 0.5) * v + (nz - nl) * breath * (0.35 + 0.65 * (v ? g : 1))) * e;
    let y = x * 0.12;
    for (let m = 0; m < 3; m++) {
      const q = b0[m] * (x - x2) - a1[m] * y1[m] - a2[m] * y2[m];
      y2[m] = y1[m]; y1[m] = q;
      y += q * G[m] * 2;
    }
    x2 = x1; x1 = x;
    l += lk * (y - l);
    const j = n0 + i;
    if (j >= 0 && j < out.length) out[j] += sat(l * 1.2) * amp;
  }
}

export function finish(out, sr, target = 0.15, ceil = 0.85, a = 0.001, r = 0.012) {
  dcBlock(out, sr, 40);
  level(out, sr, target, ceil);
  return fadeEdges(out, sr, a, r);
}
