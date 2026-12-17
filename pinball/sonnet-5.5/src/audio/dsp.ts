// Small offline DSP kit: everything percussive or mechanical is rendered once into an
// AudioBuffer with plain maths, so playing it later costs one buffer source and a gain.

export type Rand = () => number;

/** mulberry32: deterministic, so two offline renders of the same events are identical */
export function makeRand(seed: number): Rand {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export type FilterKind = 'lp' | 'hp' | 'bp';
type Freq = number | ((t: number) => number);

/** state variable filter (TPT), in place; the cutoff may move over time */
export function svf(d: Float32Array, sr: number, kind: FilterKind, freq: Freq, q = 0.707): void {
  let ic1 = 0;
  let ic2 = 0;
  const k = 1 / q;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  const moving = typeof freq === 'function';
  for (let i = 0; i < d.length; i++) {
    if (i === 0 || (moving && (i & 15) === 0)) {
      const f = typeof freq === 'function' ? freq(i / sr) : freq;
      const g = Math.tan((Math.PI * clamp(f, 10, sr * 0.45)) / sr);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const x = d[i];
    const v3 = x - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    d[i] = kind === 'lp' ? v2 : kind === 'bp' ? v1 * k : x - k * v1 - v2;
  }
}

export interface NoiseOpts {
  at?: number;
  amp: number;
  tau: number; // exponential decay time constant, seconds
  attack?: number;
  hold?: number; // seconds at full level before the decay starts
  kind?: FilterKind;
  f?: Freq;
  q?: number;
}

/** a mono sound being built up layer by layer */
export class Wave {
  sr: number;
  d: Float32Array;

  constructor(sr: number, seconds: number) {
    this.sr = sr;
    this.d = new Float32Array(Math.ceil(sr * seconds));
  }

  /** decaying sine partial */
  tone(f: number, amp: number, tau: number, at = 0, attack = 0.0006): this {
    const { sr, d } = this;
    const i0 = Math.floor(at * sr);
    const w = (2 * Math.PI * f) / sr;
    for (let i = i0; i < d.length; i++) {
      const t = (i - i0) / sr;
      if (t > tau * 9) break;
      d[i] += amp * Math.sin(w * (i - i0)) * Math.exp(-t / tau) * (t < attack ? t / attack : 1);
    }
    return this;
  }

  /** sine whose pitch glides exponentially from f0 to f1 */
  sweep(f0: number, f1: number, ftau: number, amp: number, tau: number, at = 0, attack = 0.001): this {
    const { sr, d } = this;
    const i0 = Math.floor(at * sr);
    let ph = 0;
    for (let i = i0; i < d.length; i++) {
      const t = (i - i0) / sr;
      if (t > tau * 9) break;
      ph += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / ftau))) / sr;
      d[i] += amp * Math.sin(ph) * Math.exp(-t / tau) * (t < attack ? t / attack : 1);
    }
    return this;
  }

  noise(rand: Rand, o: NoiseOpts): this {
    const { sr, d } = this;
    const at = o.at ?? 0;
    const attack = o.attack ?? 0.0003;
    const hold = o.hold ?? 0;
    const i0 = Math.floor(at * sr);
    const len = Math.min(d.length - i0, Math.ceil((attack + hold + o.tau * 8) * sr));
    if (len <= 0) return this;
    const tmp = new Float32Array(len);
    for (let i = 0; i < len; i++) tmp[i] = rand() * 2 - 1;
    if (o.kind) svf(tmp, sr, o.kind, o.f ?? 1000, o.q ?? 0.707);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let env = t < attack ? t / attack : 1;
      if (t > attack + hold) env = Math.exp(-(t - attack - hold) / o.tau);
      d[i0 + i] += tmp[i] * env * o.amp;
    }
    return this;
  }

  /** arbitrary generator, fn(t) with t counted from `at` */
  gen(fn: (t: number) => number, at = 0, seconds = this.d.length / this.sr): this {
    const { sr, d } = this;
    const i0 = Math.floor(at * sr);
    const end = Math.min(d.length, i0 + Math.ceil(seconds * sr));
    for (let i = i0; i < end; i++) d[i] += fn((i - i0) / sr);
    return this;
  }

  mix(other: Wave, amp = 1, at = 0): this {
    const i0 = Math.floor(at * this.sr);
    for (let i = 0; i < other.d.length && i0 + i < this.d.length; i++) this.d[i0 + i] += other.d[i] * amp;
    return this;
  }

  filter(kind: FilterKind, f: Freq, q = 0.707): this {
    svf(this.d, this.sr, kind, f, q);
    return this;
  }

  /** soft saturation: more body and bite for a given peak level */
  drive(k: number): this {
    let peak = 0;
    for (let i = 0; i < this.d.length; i++) peak = Math.max(peak, Math.abs(this.d[i]));
    if (!peak) return this;
    const n = Math.tanh(k);
    for (let i = 0; i < this.d.length; i++) this.d[i] = Math.tanh((this.d[i] / peak) * k) / n;
    return this;
  }

  /** peak-normalise and taper the ends so nothing clicks */
  done(peak = 0.9, fadeOut = 0.008): this {
    const d = this.d;
    let m = 0;
    for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
    const g = m > 0 ? peak / m : 0;
    const nOut = Math.min(d.length, Math.floor(fadeOut * this.sr));
    const nIn = Math.min(d.length, 12);
    for (let i = 0; i < d.length; i++) d[i] *= g;
    for (let i = 0; i < nOut; i++) d[d.length - 1 - i] *= i / nOut;
    for (let i = 0; i < nIn; i++) d[i] *= i / nIn;
    return this;
  }

  toBuffer(ctx: BaseAudioContext): AudioBuffer {
    const b = ctx.createBuffer(1, this.d.length, this.sr);
    b.getChannelData(0).set(this.d);
    return b;
  }
}

/** stereo impulse response: decorrelated noise that darkens as it dies away */
export function impulseResponse(
  ctx: BaseAudioContext,
  rand: Rand,
  seconds: number,
  opts: { bright: number; dark: number; predelay: number },
): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.ceil(sr * (seconds + opts.predelay));
  const pre = Math.floor(sr * opts.predelay);
  const out = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = out.getChannelData(ch);
    const body = new Float32Array(len - pre);
    for (let i = 0; i < body.length; i++) {
      const t = i / sr;
      body[i] = (rand() * 2 - 1) * Math.exp((-6.9 * t) / seconds) * Math.min(1, t / 0.004);
    }
    svf(body, sr, 'lp', (t) => opts.dark + (opts.bright - opts.dark) * Math.exp((-3 * t) / seconds), 0.6);
    svf(body, sr, 'hp', 180, 0.6);
    d.set(body, pre);
    // a few early reflections
    for (let r = 0; r < 6; r++) {
      const at = pre + Math.floor(sr * (0.005 + rand() * 0.04));
      if (at < len) d[at] += (rand() < 0.5 ? -1 : 1) * (0.5 - r * 0.06);
    }
    let e = 0;
    for (let i = 0; i < len; i++) e += d[i] * d[i];
    const g = e > 0 ? 1 / Math.sqrt(e) : 0;
    for (let i = 0; i < len; i++) d[i] *= g;
  }
  return out;
}
