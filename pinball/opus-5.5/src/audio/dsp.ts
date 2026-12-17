/** Plain-JS synthesis helpers. Everything is rendered at 48 kHz into Float32Arrays (in a worker when possible). */
export const SR = 48000;
export const TAU = Math.PI * 2;

export interface Sample {
  ch: Float32Array[];
  /** seamless loop region, in samples */
  loop?: [number, number];
  /** true pitch of the recording, Hz */
  freq?: number;
}
export type Rng = () => number;

export function rng(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const db = (x: number) => Math.pow(10, x / 20);
export const buf = (sec: number) => new Float32Array(Math.max(64, Math.ceil(sec * SR)));

export interface Mode { f: number; a: number; t: number; ph?: number }

/** Sum of exponentially decaying sines: the basis of every struck or plucked sound here. `t` = time to -60 dB. */
export function modal(out: Float32Array, modes: Mode[], at = 0, pitch?: (t: number) => number, limit = 1e-5) {
  const B = 48, s0 = Math.round(at * SR), n = out.length;
  for (const m of modes) {
    if (!(m.f > 8) || m.f > SR * 0.42 || Math.abs(m.a) < limit) continue;
    const r = Math.exp(-6.9078 / (Math.max(0.002, m.t) * SR));
    let re = Math.cos(m.ph ?? 0) * m.a, im = Math.sin(m.ph ?? 0) * m.a;
    let w = (TAU * m.f) / SR, c = Math.cos(w) * r, s = Math.sin(w) * r;
    let i = s0;
    while (i < n) {
      if (pitch) { w = (TAU * m.f * pitch((i - s0) / SR)) / SR; c = Math.cos(w) * r; s = Math.sin(w) * r; }
      const e = Math.min(n, i + B);
      for (; i < e; i++) {
        out[i] += im;
        const t = re * c - im * s;
        im = re * s + im * c;
        re = t;
      }
      if (Math.abs(re) + Math.abs(im) < limit) break;
    }
  }
}

export type FilterType = 'lp' | 'hp' | 'bp' | 'peak' | 'hs' | 'ls';
export function coef(type: FilterType, f: number, q = 0.707, gainDb = 0) {
  const w = (TAU * Math.min(f, SR * 0.45)) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q), A = Math.pow(10, gainDb / 40);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'lp') { b1 = 1 - cs; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + cs); b0 = b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = a1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else {
    const sq = 2 * Math.sqrt(A) * al, k = type === 'hs' ? 1 : -1;
    b0 = A * (A + 1 + k * (A - 1) * cs + sq); b1 = -2 * k * A * (A - 1 + k * (A + 1) * cs); b2 = A * (A + 1 + k * (A - 1) * cs - sq);
    a0 = A + 1 - k * (A - 1) * cs + sq; a1 = 2 * k * (A - 1 - k * (A + 1) * cs); a2 = A + 1 - k * (A - 1) * cs - sq;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0] as const;
}
/** In-place biquad */
export function filt(x: Float32Array, type: FilterType, f: number, q = 0.707, gainDb = 0): Float32Array {
  const [b0, b1, b2, a1, a2] = coef(type, f, q, gainDb);
  return biquad(x, b0, b1, b2, a1, a2);
}
export function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number) {
  let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = b0 * v + z1;
    z1 = b1 * v - a1 * y + z2;
    z2 = b2 * v - a2 * y;
    x[i] = y;
  }
  return x;
}
/** Time-varying 2-pole low-pass / band-pass (TPT state variable filter) */
export function sweep(x: Float32Array, cutoff: (t: number) => number, q = 0.707, mode: 'lp' | 'bp' | 'hp' = 'lp') {
  let s1 = 0, s2 = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < x.length; i++) {
    if ((i & 15) === 0) {
      g = Math.tan((Math.PI * Math.min(Math.max(cutoff(i / SR), 15), SR * 0.42)) / SR);
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    x[i] = mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : x[i] - k * v1 - v2;
  }
  return x;
}
export function noise(n: number, r: Rng) {
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = r() * 2 - 1;
  return o;
}
/** Noise with an envelope, added to out */
export function burst(out: Float32Array, r: Rng, o: { at?: number; len: number; a: number; type?: FilterType; f?: number; q?: number; attack?: number; hp?: number; lp?: number; curve?: number }) {
  const s0 = Math.round((o.at ?? 0) * SR), n = Math.min(out.length - s0, Math.ceil(o.len * 1.6 * SR));
  if (n <= 0) return;
  const x = noise(n, r), att = Math.max(1, (o.attack ?? 0.0004) * SR), d = Math.exp(-6.9078 / (o.len * SR));
  if (o.f) filt(x, o.type ?? 'bp', o.f, o.q ?? 0.8);
  if (o.hp) filt(x, 'hp', o.hp);
  if (o.lp) filt(x, 'lp', o.lp);
  let e = 1;
  for (let i = 0; i < n; i++) {
    const a = i < att ? i / att : (e *= d);
    out[s0 + i] += x[i] * a * o.a * (i > n - 200 ? (n - i) / 200 : 1);
  }
}
export function mix(out: Float32Array, x: Float32Array, g = 1, at = 0) {
  const s = Math.round(at * SR), n = Math.min(x.length, out.length - s);
  for (let i = 0; i < n; i++) out[s + i] += x[i] * g;
  return out;
}
export function drive(x: Float32Array, amt: number, bias = 0) {
  const o = Math.tanh(bias * amt), k = 1 / Math.max(0.2, Math.tanh(amt));
  for (let i = 0; i < x.length; i++) x[i] = (Math.tanh((x[i] + bias) * amt) - o) * k;
  return x;
}
export function peak(x: Float32Array) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
export function scale(x: Float32Array, g: number) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
export function fade(x: Float32Array, inS: number, outS: number) {
  const a = Math.min(x.length, Math.round(inS * SR)), b = Math.min(x.length, Math.round(outS * SR)), n = x.length;
  for (let i = 0; i < a; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  return x;
}
/** Cut the silent tail of a one-shot */
export function trim(x: Float32Array, floor = 0.0008) {
  const p = peak(x) * floor;
  let n = x.length;
  while (n > 480 && Math.abs(x[n - 1]) < p) n--;
  return fade(n < x.length ? x.slice(0, Math.min(x.length, n + 240)) : x, 0, 0.004);
}
/** BS.1770 K-weighted copy (48 kHz coefficients): perceived loudness */
export function kWeight(x: Float32Array) {
  const y = Float32Array.from(x);
  biquad(y, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  return biquad(y, 1, -2, 1, -1.99004745483398, 0.99007225036621);
}
export function loudRms(chs: Float32Array[], from = 0, to = chs[0].length) {
  let e = 0;
  for (const c of chs) { const k = kWeight(c.subarray(0, to)); for (let i = from; i < to; i++) e += k[i] * k[i]; }
  return Math.sqrt(e / Math.max(1, to - from));
}
/** Scale so that the loudness in a window reaches `target`, while the peak stays under `max` */
export function level(s: Sample, target: number, from = 0, to = 0.35, max = 0.95): Sample {
  const a = Math.round(from * SR), b = Math.min(s.ch[0].length, Math.round(to * SR));
  let g = target / Math.max(1e-6, loudRms(s.ch, a, b));
  const p = Math.max(...s.ch.map(peak));
  if (p * g > max) g = max / p;
  for (const c of s.ch) scale(c, g);
  return s;
}
