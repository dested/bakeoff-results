// Sample-level building blocks. Pure maths, no WebAudio: runs in a worker (and in Node for tests).

export const TAU = Math.PI * 2;
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const db = (d: number) => 10 ** (d / 20);

/** What a renderer hands back: 1 or 2 channels, optional sustain loop in seconds. */
export interface Sample { ch: Float32Array<ArrayBuffer>[]; loop?: [number, number]; energy?: number }

export class Rng {
  private s: number;
  constructor(seed: number) { this.s = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) | 0 || 1; for (let i = 0; i < 6; i++) this.u(); }
  /** 0..1 */
  u() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x; return (x >>> 0) / 4294967296; }
  /** -1..1 */
  b() { return this.u() * 2 - 1; }
  range(a: number, b: number) { return a + (b - a) * this.u(); }
  /** multiply by 1 ± amt */
  j(x: number, amt: number) { return x * (1 + this.b() * amt); }
}

export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };

/** Zero-delay state variable filter. */
export class Svf {
  private a = 0; private b = 0; private k = 1; private a1 = 1; private a2 = 0; private a3 = 0;
  lp = 0; bp = 0; hp = 0;
  constructor(private sr: number, f = 1000, q = 0.707) { this.set(f, q); }
  set(f: number, q: number) {
    const g = Math.tan((Math.PI * clamp(f, 5, this.sr * 0.47)) / this.sr);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x: number) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
    return v2;
  }
}

export type FMode = 'lp' | 'hp' | 'bp';
export function filt(x: Float32Array<ArrayBuffer>, sr: number, mode: FMode, f: number, q = 0.707) {
  const s = new Svf(sr, f, q);
  for (let i = 0; i < x.length; i++) { s.run(x[i]); x[i] = s[mode]; }
  return x;
}
/** Peaking EQ built from the SVF band output. gain in dB. */
export function peak(x: Float32Array<ArrayBuffer>, sr: number, f: number, q: number, gain: number) {
  const s = new Svf(sr, f, q), g = db(gain) - 1;
  for (let i = 0; i < x.length; i++) { const d = x[i]; s.run(d); x[i] = d + g * s.bp; }
  return x;
}

export const buf = (sr: number, secs: number) => new Float32Array(Math.max(1, Math.ceil(sr * secs)));

export function mix(dst: Float32Array<ArrayBuffer>, src: Float32Array<ArrayBuffer>, g = 1, at = 0) {
  const n = Math.min(src.length, dst.length - at);
  for (let i = Math.max(0, -at); i < n; i++) dst[at + i] += src[i] * g;
  return dst;
}

/** Decaying sine, phase 0 (no click). t60 = seconds to -60 dB. */
export function ping(dst: Float32Array<ArrayBuffer>, sr: number, at: number, f: number, amp: number, t60: number, phase = 0) {
  if (f > sr * 0.46 || f <= 0 || t60 <= 0) return;
  const s = Math.max(0, Math.round(at * sr)), r = Math.exp(-6.9078 / (t60 * sr)), w = (TAU * f) / sr;
  const c = 2 * r * Math.cos(w), r2 = r * r;
  let y2 = (amp * Math.sin(phase - w)) / r, y1 = amp * Math.sin(phase);
  const n = Math.min(dst.length, s + Math.ceil(t60 * 1.25 * sr));
  for (let i = s; i < n; i++) { dst[i] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
}

/** Sine with an exponential pitch drop and exponential decay: the core of every thump and kick. */
export function thump(dst: Float32Array<ArrayBuffer>, sr: number, at: number, f0: number, f1: number, drop: number, t60: number, amp: number, attack = 0.0008) {
  const s = Math.round(at * sr), n = Math.min(dst.length - s, Math.ceil(t60 * 1.25 * sr));
  const kd = Math.exp(-1 / (drop * sr)), ka = Math.exp(-6.9078 / (t60 * sr));
  let ph = 0, d = 1, a = amp; const at1 = Math.max(1, attack * sr);
  for (let i = 0; i < n; i++) {
    ph += (TAU * (f1 + (f0 - f1) * d)) / sr; d *= kd; a *= ka;
    dst[s + i] += Math.sin(ph) * a * (i < at1 ? i / at1 : 1);
  }
}

/** Filtered noise burst with attack and exponential decay. */
export function burst(dst: Float32Array<ArrayBuffer>, sr: number, at: number, rng: Rng, o: { f: number; q?: number; mode?: FMode; t60: number; amp: number; attack?: number; f2?: number }) {
  const s = Math.round(at * sr), n = Math.min(dst.length - s, Math.ceil(o.t60 * 1.25 * sr));
  const sv = new Svf(sr, o.f, o.q ?? 0.8), ka = Math.exp(-6.9078 / (o.t60 * sr)), mode = o.mode ?? 'bp';
  const at1 = Math.max(1, (o.attack ?? 0.0002) * sr);
  let a = o.amp;
  for (let i = 0; i < n; i++) {
    if (o.f2 && (i & 31) === 0) sv.set(o.f * (o.f2 / o.f) ** (i / n), o.q ?? 0.8);
    sv.run(rng.b()); a *= ka;
    dst[s + i] += sv[mode] * a * (i < at1 ? i / at1 : 1);
  }
}

/** Half-sine contact force pulse. Short = hard = bright. Area-normalised. */
export function contact(dst: Float32Array<ArrayBuffer>, sr: number, at: number, ms: number, amp: number) {
  const s = Math.round(at * sr), n = Math.max(2, Math.round((ms / 1000) * sr)), g = (amp * Math.PI) / 2 / n;
  for (let i = 0; i < n && s + i < dst.length; i++) dst[s + i] += Math.sin((Math.PI * (i + 0.5)) / n) * g;
}

export type Mode = [freq: number, amp: number, t60: number];
/** Run a force signal through a bank of resonances (a body). */
export function resonate(force: Float32Array<ArrayBuffer>, sr: number, modes: Mode[], out = new Float32Array(force.length), g = 1) {
  const n = force.length;
  for (const [f, amp, t60] of modes) {
    if (f > sr * 0.45) continue;
    const r = Math.exp(-6.9078 / (t60 * sr)), w = (TAU * f) / sr, c = 2 * r * Math.cos(w), r2 = r * r;
    const b = amp * g * Math.sin(w); // impulse response = amp·rⁿ·sin(w(n+1))
    let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) { const y = force[i] * b + c * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}

const blep = (t: number, dt: number) => {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
};
export type Wave = 'saw' | 'square' | 'tri' | 'sine';
/** Band-limited oscillator value at phase t (0..1) with increment dt. */
export function osc(w: Wave, t: number, dt: number, pw = 0.5) {
  if (w === 'saw') return 2 * t - 1 - blep(t, dt);
  if (w === 'sine') return Math.sin(TAU * t);
  if (w === 'tri') { const x = 4 * Math.abs(t - 0.5) - 1; return x; }
  let v = t < pw ? 1 : -1; v += blep(t, dt); let u = t - pw; if (u < 0) u += 1; v -= blep(u, dt); return v - (2 * pw - 1);
}

export const softclip = (x: number) => Math.tanh(x);
export function drive(x: Float32Array<ArrayBuffer>, g: number) { const n = Math.tanh(g); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g) / n; return x; }

export function peakOf(chs: Float32Array<ArrayBuffer>[]) { let p = 0; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > p) p = a; } return p; }
export function scale(chs: Float32Array<ArrayBuffer>[], g: number) { for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= g; }
export function fadeEnds(chs: Float32Array<ArrayBuffer>[], sr: number, outMs = 8) {
  for (const c of chs) { const n = Math.min(c.length, Math.round((outMs / 1000) * sr)); for (let i = 0; i < n; i++) c[c.length - 1 - i] *= i / n; }
}

/** Roughly K-weighted (BS.1770) copy, for level matching by ear-like loudness. */
export function kweight(x: Float32Array<ArrayBuffer>, sr: number) {
  const y = x.slice(), hp = new Svf(sr, 50, 0.5), sh = new Svf(sr, 1600, 0.7);
  for (let i = 0; i < y.length; i++) { hp.run(y[i]); const h = hp.hp; sh.run(h); y[i] = h + 0.58 * sh.hp; }
  return y;
}
/** Loudest short-window weighted RMS over both channels (power sum). */
export function loudness(chs: Float32Array<ArrayBuffer>[], sr: number, win = 0.12) {
  const w = chs.map((c) => kweight(c, sr)), n = w[0].length, W = Math.min(n, Math.round(win * sr)); let s = 0, best = 0;
  for (let i = 0; i < n; i++) {
    for (const c of w) { s += c[i] * c[i]; if (i >= W) s -= c[i - W] * c[i - W]; }
    if (s > best) best = s;
  }
  return Math.sqrt(best / W);
}

/** Turn the region [ls, le] of a finished render into a click-free loop and cut the rest off. */
export function makeLoop(chs: Float32Array<ArrayBuffer>[], sr: number, ls: number, le: number, f0: number, correlated: boolean): Sample {
  const per = sr / f0, s = Math.round(ls * sr), len = Math.round(Math.round(((le - ls) * sr) / per) * per);
  const e = Math.min(s + len, chs[0].length), xf = Math.min(s, Math.round(len * (correlated ? 0.1 : 0.4)));
  const out = chs.map((c) => {
    const o = c.slice(0, e + 8);
    for (let i = 0; i < xf; i++) {
      const t = (i + 1) / xf, a = correlated ? 1 - t : Math.cos((t * Math.PI) / 2), b = correlated ? t : Math.sin((t * Math.PI) / 2);
      o[e - xf + i] = c[e - xf + i] * a + c[s - xf + i] * b;
    }
    for (let i = 0; i < 8 && e + i < o.length; i++) o[e + i] = c[s + i];
    return o;
  });
  return { ch: out, loop: [s / sr, e / sr] };
}
