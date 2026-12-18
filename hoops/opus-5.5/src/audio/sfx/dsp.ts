// Small DSP toolkit used to pre-render every sound of the game into plain Float32Arrays.
// Pure functions / tiny classes, no Web Audio dependency (so it also runs in node for tests).

export const TAU = Math.PI * 2;

// Shared white-noise table: reading noise from a table is ~5x faster than a PRNG per sample.
const NOISE_N = 1 << 18, NOISE_MASK = NOISE_N - 1;
let NOISE: Float32Array = new Float32Array(0); // filled lazily (only the thread that renders needs it)
function initNoise() {
  NOISE = new Float32Array(NOISE_N);
  let x = 0x2545f491;
  for (let i = 0; i < NOISE_N; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; NOISE[i] = x * 4.656612873077393e-10; }
}

/** mulberry32 PRNG for control randomness + table-based white noise (`bi`). */
export class Rng {
  private s: number;
  private ni: number;
  private nc: number;
  constructor(seed = 1) {
    if (NOISE.length === 0) initNoise();
    this.s = (seed >>> 0) || 1;
    this.ni = 0; this.nc = 0;
    this.ni = (this.next() * NOISE_N) | 0;
  }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** white noise sample in -1..1 (table based; jumps to a random place every 4096 reads) */
  bi(): number {
    if (++this.nc === 4096) { this.nc = 0; this.ni = (this.next() * NOISE_N) | 0; }
    const v = NOISE[this.ni];
    this.ni = (this.ni + 1) & NOISE_MASK;
    return v;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(n: number): number { return Math.floor(this.next() * n); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  gauss(): number { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.7320508; }
}

// ---- fast math ----
const SIN_N = 4096;
const SIN_T = new Float32Array(SIN_N + 1);
for (let i = 0; i <= SIN_N; i++) SIN_T[i] = Math.sin(TAU * i / SIN_N);
/** sine of a phase given in cycles (any real number), table based */
export function fsin(ph: number): number {
  ph -= Math.floor(ph);
  const x = ph * SIN_N, i = x | 0, f = x - i;
  return SIN_T[i] + (SIN_T[i + 1] - SIN_T[i]) * f;
}
/** fast tanh approximation (Pade, clamped) */
export function ftanh(x: number): number {
  if (x > 3) return 1; if (x < -3) return -1;
  const x2 = x * x;
  return x * (27 + x2) / (27 + 9 * x2);
}

export const mk = (sr: number, sec: number) => new Float32Array(Math.max(1, Math.round(sr * sec)));
export const dbToGain = (db: number) => Math.pow(10, db / 20);
export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** RBJ biquad (direct form 1, fine for occasional coefficient changes). */
export class Biquad {
  b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0;
  x1 = 0; x2 = 0; y1 = 0; y2 = 0;
  private set(b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) {
    const i = 1 / a0;
    this.b0 = b0 * i; this.b1 = b1 * i; this.b2 = b2 * i; this.a1 = a1 * i; this.a2 = a2 * i;
    return this;
  }
  lp(sr: number, f: number, q = 0.707) {
    const w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this.set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  }
  hp(sr: number, f: number, q = 0.707) {
    const w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this.set((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  }
  /** band pass, 0 dB peak gain */
  bp(sr: number, f: number, q = 1) {
    const w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this.set(al, 0, -al, 1 + al, -2 * c, 1 - al);
  }
  peak(sr: number, f: number, q: number, db: number) {
    const A = Math.pow(10, db / 40), w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    return this.set(1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
  }
  hshelf(sr: number, f: number, db: number) {
    const A = Math.pow(10, db / 40), w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), s = Math.sin(w);
    const al = s / 2 * Math.SQRT2, sq = 2 * Math.sqrt(A) * al;
    return this.set(A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq),
      (A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq);
  }
  lshelf(sr: number, f: number, db: number) {
    const A = Math.pow(10, db / 40), w = TAU * Math.min(f, sr * 0.49) / sr, c = Math.cos(w), s = Math.sin(w);
    const al = s / 2 * Math.SQRT2, sq = 2 * Math.sqrt(A) * al;
    return this.set(A * ((A + 1) - (A - 1) * c + sq), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sq),
      (A + 1) + (A - 1) * c + sq, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sq);
  }
  tick(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
  /** filter buf[from..to) in place */
  run(buf: Float32Array, from = 0, to = buf.length): Float32Array {
    let x1 = this.x1, x2 = this.x2, y1 = this.y1, y2 = this.y2;
    const b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2;
    for (let i = from; i < to; i++) {
      const x = buf[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      buf[i] = y;
    }
    this.x1 = x1; this.x2 = x2; this.y1 = y1; this.y2 = y2;
    return buf;
  }
}

/** Topology-preserving state variable filter (Simper). Stable under fast modulation. */
export class Svf {
  private ic1 = 0; private ic2 = 0;
  private a1 = 0; private a2 = 0; private a3 = 0; private k = 1;
  lp = 0; bp = 0; hp = 0;
  set(sr: number, f: number, q: number) {
    const g = Math.tan(Math.PI * Math.min(f, sr * 0.47) / sr);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
    return this;
  }
  /** processes one sample, returns normalized band pass (0 dB peak); lp/hp available after */
  tick(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = x - this.k * v1 - v2;
    return v1 * this.k;
  }
}

/** One-pole low pass (cheap smoothing / tone darkening). */
export class OnePole {
  y = 0; a = 0;
  set(sr: number, f: number) { this.a = Math.exp(-TAU * f / sr); return this; }
  tick(x: number) { return (this.y = x + this.a * (this.y - x)); }
}

/**
 * Bank of 2-pole resonators ("modes"). Each mode: [freqHz, t60Seconds, amplitude].
 * The excitation (short burst) is fed in at `at` (samples) and the free decay is computed only
 * as long as the mode is audible. Output is added into `out`.
 */
export function modes(out: Float32Array, sr: number, exc: Float32Array, at: number, list: ReadonlyArray<readonly [number, number, number]>) {
  const n = out.length;
  for (const [f, t60, amp] of list) {
    if (f >= sr * 0.48 || amp === 0) continue;
    const w = TAU * f / sr;
    const r = Math.exp(-6.9078 / (t60 * sr));
    const c1 = 2 * r * Math.cos(w), c2 = -r * r;
    const g = amp * Math.sin(w) * 1.0;
    const end = Math.min(n, at + exc.length + Math.ceil(t60 * 1.1 * sr));
    let y1 = 0, y2 = 0;
    const el = exc.length;
    for (let i = at; i < end; i++) {
      const j = i - at;
      const x = j < el ? exc[j] * g : 0;
      const y = x + c1 * y1 + c2 * y2;
      y2 = y1; y1 = y;
      out[i] += y;
    }
  }
}

/** decaying noise burst (excitation), optional one-pole low pass for softer contacts */
export function burst(sr: number, rng: Rng, sec: number, tau: number, lpHz = 0): Float32Array {
  const b = mk(sr, sec);
  const lp = new OnePole().set(sr, lpHz || sr * 0.45);
  const k = Math.exp(-1 / (tau * sr));
  let e = 1;
  let en = 0;
  for (let i = 0; i < b.length; i++) { const v = lpHz ? lp.tick(rng.bi() * e) : rng.bi() * e; b[i] = v; en += v * v; e *= k; }
  return scale(b, 1 / Math.sqrt(en + 1e-12)); // unit energy
}

/** half-sine contact pulse of the given duration (soft impact, rubber ball); unit DC sum */
export function pulse(sr: number, sec: number): Float32Array {
  const b = mk(sr, sec);
  let s = 0;
  for (let i = 0; i < b.length; i++) { b[i] = Math.sin(Math.PI * (i + 0.5) / b.length); s += b[i]; }
  return scale(b, 1 / s);
}

/** a + b*gb (arrays of different length allowed) */
export function combine(a: Float32Array, b: Float32Array, gb: number): Float32Array {
  const o = new Float32Array(Math.max(a.length, b.length));
  o.set(a);
  for (let i = 0; i < b.length; i++) o[i] += b[i] * gb;
  return o;
}

/** Sine "thump" with exponential pitch glide f0 -> f1 (time constant glide), amp env attack/decay. */
export function thump(out: Float32Array, sr: number, at: number, f0: number, f1: number, glide: number, decay: number, amp: number, attack = 0.001) {
  const n = Math.min(out.length, at + Math.ceil(decay * 8 * sr));
  let ph = 0;
  const kg = Math.exp(-1 / (glide * sr)), kd = Math.exp(-1 / (decay * sr)), ka = Math.exp(-1 / (attack * sr));
  let gl = 1, ed = 1, ea = 1;
  for (let i = at; i < n; i++) {
    const f = f1 + (f0 - f1) * gl;
    ph += f / sr; if (ph > 1) ph -= 1;
    out[i] += fsin(ph) * (1 - ea) * ed * amp;
    gl *= kg; ed *= kd; ea *= ka;
  }
}

/** Band-passed noise with a time-varying centre frequency fc(t) and envelope env(t); added to out. */
export function sweptNoise(out: Float32Array, sr: number, rng: Rng, at: number, len: number,
  fc: (t: number) => number, q: number | ((t: number) => number), env: (t: number) => number, amp: number, mode: 'bp' | 'lp' | 'hp' = 'bp') {
  const svf = new Svf();
  const end = Math.min(out.length, at + len);
  let e = 0;
  for (let i = at; i < end; i++) {
    const j = i - at;
    if ((j & 31) === 0) {
      const t = j / sr;
      svf.set(sr, fc(t), typeof q === 'number' ? q : q(t));
      e = env(t);
    }
    const bpv = svf.tick(rng.bi());
    const v = mode === 'bp' ? bpv : mode === 'lp' ? svf.lp : svf.hp;
    out[i] += v * e * amp;
  }
}

/** attack/decay envelope helper: linear attack `a`, exponential decay with time constant `d` */
export const envAD = (a: number, d: number) => (t: number) => (t < a ? t / a : Math.exp(-(t - a) / d));
/** smooth bell envelope peaking at `p`, width `w` */
export const envBell = (p: number, wl: number, wr = wl) => (t: number) => {
  const x = (t - p) / (t < p ? wl : wr);
  return Math.exp(-x * x);
};

/** PolyBLEP residual for band-limited saw/square. */
export function blep(t: number, dt: number): number {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

/** Karplus-Strong plucked string added to out. */
export function karplus(out: Float32Array, sr: number, rng: Rng, at: number, f: number, t60: number, amp: number, bright = 0.5, len = 0) {
  const N = Math.max(2, Math.round(sr / f));
  const line = new Float32Array(N);
  const lp = new OnePole().set(sr, 1500 + bright * 9000);
  for (let i = 0; i < N; i++) line[i] = lp.tick(rng.bi());
  // loop gain per period to reach -60 dB at t60
  const g = Math.exp(-6.9078 / (t60 * f));
  const end = Math.min(out.length, at + (len ? Math.round(len * sr) : Math.ceil(t60 * sr)));
  let idx = 0, prev = 0;
  const s = 0.5 + 0.45 * bright; // averaging weight (brightness of the loop)
  for (let i = at; i < end; i++) {
    const cur = line[idx];
    const nv = (cur * s + prev * (1 - s)) * g;
    prev = cur;
    line[idx] = nv;
    idx++; if (idx >= N) idx = 0;
    out[i] += cur * amp;
  }
}

// ---------------- buffer utilities ----------------

export function mixInto(dst: Float32Array, src: Float32Array, at: number, gain = 1) {
  const n = Math.min(src.length, dst.length - at);
  for (let i = Math.max(0, -at); i < n; i++) dst[at + i] += src[i] * gain;
}

export function scale(buf: Float32Array, g: number) { for (let i = 0; i < buf.length; i++) buf[i] *= g; return buf; }

export function peakOf(buf: Float32Array): number {
  let p = 0;
  for (let i = 0; i < buf.length; i++) { const a = buf[i] < 0 ? -buf[i] : buf[i]; if (a > p) p = a; }
  return p;
}

/** tanh soft clip with drive, output re-normalized so that input of 1 stays ~1 */
export function softClip(buf: Float32Array, drive: number) {
  const k = 1 / ftanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = ftanh(buf[i] * drive) * k;
  return buf;
}

export function fadeIn(buf: Float32Array, sr: number, sec: number) {
  const n = Math.min(buf.length, Math.round(sec * sr));
  for (let i = 0; i < n; i++) buf[i] *= i / n;
  return buf;
}
export function fadeOut(buf: Float32Array, sr: number, sec: number) {
  const n = Math.min(buf.length, Math.round(sec * sr));
  const s = buf.length - n;
  for (let i = 0; i < n; i++) { const x = 1 - i / n; buf[s + i] *= x * x; }
  return buf;
}

export function highpass(buf: Float32Array, sr: number, f: number, q = 0.707) { return new Biquad().hp(sr, f, q).run(buf); }
export function lowpass(buf: Float32Array, sr: number, f: number, q = 0.707) { return new Biquad().lp(sr, f, q).run(buf); }

/** Trim trailing near-silence (keeps a short fade). */
export function trimTail(buf: Float32Array, sr: number, thresh = 0.0008): Float32Array {
  let end = buf.length;
  while (end > 1 && Math.abs(buf[end - 1]) < thresh) end--;
  end = Math.min(buf.length, end + Math.round(0.01 * sr));
  const out = buf.length === end ? buf : buf.slice(0, end);
  return fadeOut(out, sr, Math.min(0.02, end / sr / 4));
}

/**
 * Approximate loudness: K-weighted (shelf +4 dB above ~1.6 kHz, HP ~60 Hz) maximum short-term RMS
 * over 100 ms windows, in dBFS. Used to normalise all one-shots to a consistent level.
 */
export function loudnessDb(buf: Float32Array, sr: number): number {
  const tmp = buf.slice();
  new Biquad().hshelf(sr, 1600, 4).run(tmp);
  new Biquad().hp(sr, 60, 0.5).run(tmp);
  const w = Math.max(1, Math.round(0.1 * sr)), hop = Math.max(1, w >> 2);
  let best = 0;
  const csum = new Float64Array(tmp.length + 1);
  for (let i = 0; i < tmp.length; i++) csum[i + 1] = csum[i] + tmp[i] * tmp[i];
  if (tmp.length <= w) best = csum[tmp.length] / w;
  for (let s = 0; s + w <= tmp.length; s += hop) {
    const e = (csum[s + w] - csum[s]) / w;
    if (e > best) best = e;
  }
  return 10 * Math.log10(best + 1e-12);
}

/** Make a buffer loop seamlessly: `extra` seconds rendered past the loop end are cross-faded into the head. */
export function loopify(buf: Float32Array, sr: number, extraSec: number): Float32Array {
  const x = Math.round(extraSec * sr);
  const L = buf.length - x;
  const out = buf.slice(0, L);
  for (let i = 0; i < x; i++) {
    const t = i / x;
    const a = Math.sin(t * Math.PI / 2), b = Math.cos(t * Math.PI / 2); // equal power
    out[i] = buf[i] * a + buf[L + i] * b;
  }
  return out;
}

/** smooth random LFO in ~0..1 (sum of a few random-phase sines) */
export function makeLfo(rng: Rng, rateLo: number, rateHi: number) {
  const f1 = rng.range(rateLo, rateHi), f2 = rng.range(rateLo, rateHi) * 1.37, f3 = rng.range(rateLo, rateHi) * 0.61;
  const p1 = rng.next() * TAU, p2 = rng.next() * TAU, p3 = rng.next() * TAU;
  return (t: number) => 0.5 + (Math.sin(TAU * f1 * t + p1) * 0.5 + Math.sin(TAU * f2 * t + p2) * 0.3 + Math.sin(TAU * f3 * t + p3) * 0.2) * 0.5;
}
