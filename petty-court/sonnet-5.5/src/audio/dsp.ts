// Platform-free DSP primitives for Pettifog's synthesised sound. No imports, no I/O, fully deterministic.
// Everything writes into plain Float32Array buffers; callers pass the sample rate explicitly.

export const TAU = Math.PI * 2;
export type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth';
export type Rng = () => number;

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32 */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const db = (d: number) => Math.pow(10, d / 20);

export function alloc(seconds: number, sr: number): Float32Array {
  return new Float32Array(Math.max(1, Math.ceil(seconds * sr)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Oscillators (PolyBLEP band-limited saw/square so 22-32 kHz rendering stays clean)
// ---------------------------------------------------------------------------------------------------------------------

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

export function oscSample(wave: Wave, phase: number, dt: number): number {
  switch (wave) {
    case 'sine':
      return Math.sin(TAU * phase);
    case 'triangle':
      return 4 * Math.abs(phase - 0.5) - 1;
    case 'sawtooth':
      return 2 * phase - 1 - polyBlep(phase, dt);
    case 'square': {
      let v = phase < 0.5 ? 1 : -1;
      v += polyBlep(phase, dt);
      const p2 = phase + 0.5 >= 1 ? phase - 0.5 : phase + 0.5;
      v -= polyBlep(p2, dt);
      return v;
    }
  }
}

export class Osc {
  phase: number;
  constructor(public wave: Wave, phase0 = 0) {
    this.phase = phase0;
  }
  next(freq: number, sr: number): number {
    const dt = Math.min(0.45, Math.abs(freq) / sr);
    const v = oscSample(this.wave, this.phase, dt);
    this.phase += dt;
    if (this.phase >= 1) this.phase -= 1;
    return v;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// RBJ biquad
// ---------------------------------------------------------------------------------------------------------------------

export type FType = 'lp' | 'hp' | 'bp' | 'notch' | 'peak';

export class Biquad {
  b0 = 1;
  b1 = 0;
  b2 = 0;
  a1 = 0;
  a2 = 0;
  z1 = 0;
  z2 = 0;
  constructor(public type: FType, public sr: number, freq: number, public q = 0.7071, public gainDb = 0) {
    this.set(freq, q, gainDb);
  }
  set(freq: number, q: number = this.q, gainDb: number = this.gainDb): void {
    this.q = q;
    this.gainDb = gainDb;
    const f = Math.min(Math.max(freq, 8), this.sr * 0.47);
    const w0 = (TAU * f) / this.sr;
    const cw = Math.cos(w0);
    const sw = Math.sin(w0);
    const alpha = sw / (2 * Math.max(q, 0.05));
    let b0 = 1,
      b1 = 0,
      b2 = 0,
      a0 = 1,
      a1 = 0,
      a2 = 0;
    switch (this.type) {
      case 'lp':
        b1 = 1 - cw;
        b0 = b2 = b1 / 2;
        a0 = 1 + alpha;
        a1 = -2 * cw;
        a2 = 1 - alpha;
        break;
      case 'hp':
        b1 = -(1 + cw);
        b0 = b2 = (1 + cw) / 2;
        a0 = 1 + alpha;
        a1 = -2 * cw;
        a2 = 1 - alpha;
        break;
      case 'bp': // constant 0 dB peak gain
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * cw;
        a2 = 1 - alpha;
        break;
      case 'notch':
        b0 = 1;
        b1 = -2 * cw;
        b2 = 1;
        a0 = 1 + alpha;
        a1 = -2 * cw;
        a2 = 1 - alpha;
        break;
      case 'peak': {
        const A = Math.pow(10, gainDb / 40);
        b0 = 1 + alpha * A;
        b1 = -2 * cw;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cw;
        a2 = 1 - alpha / A;
        break;
      }
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
  }
  process(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
  reset(): void {
    this.z1 = this.z2 = 0;
  }
}

/** Run a whole buffer through a filter (in place). */
export function filterInPlace(buf: Float32Array, f: Biquad): Float32Array {
  for (let i = 0; i < buf.length; i++) buf[i] = f.process(buf[i]);
  return buf;
}

// ---------------------------------------------------------------------------------------------------------------------
// Envelopes
// ---------------------------------------------------------------------------------------------------------------------

/** Linear ADSR with a squared release. `dur` is the gate time (seconds); the release runs after it. */
export function adsr(t: number, dur: number, a: number, d: number, s: number, r: number): number {
  if (t < 0) return 0;
  if (t < dur) {
    if (t < a) return t / a;
    if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
    return s;
  }
  const tr = t - dur;
  if (tr >= r) return 0;
  const l = dur < a ? dur / a : dur < a + d ? 1 - (1 - s) * ((dur - a) / d) : s;
  const k = 1 - tr / r;
  return l * k * k;
}

export const smoothstep = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------------------------------------------------------------
// Voices that add into a buffer
// ---------------------------------------------------------------------------------------------------------------------

/** Pitched drum / thump: sine (or triangle) with an exponential pitch drop and exponential amplitude decay. */
export function thump(
  out: Float32Array,
  sr: number,
  t0: number,
  o: { f0: number; f1: number; pTau: number; tau: number; amp?: number; dur?: number; wave?: 'sine' | 'triangle'; atk?: number },
): void {
  const amp = o.amp ?? 1;
  const dur = o.dur ?? o.tau * 7;
  const s0 = Math.floor(t0 * sr);
  const n = Math.min(Math.floor(dur * sr), out.length - s0);
  if (n <= 0) return;
  const atk = Math.max(1, Math.floor((o.atk ?? 0.0006) * sr));
  const am = Math.exp(-1 / (o.tau * sr));
  const pm = Math.exp(-1 / (o.pTau * sr));
  let env = 1;
  let pe = 1;
  let ph = 0;
  const tri = o.wave === 'triangle';
  for (let i = 0; i < n; i++) {
    const f = o.f1 + (o.f0 - o.f1) * pe;
    ph += f / sr;
    if (ph >= 1) ph -= 1;
    const s = tri ? 4 * Math.abs(ph - 0.5) - 1 : Math.sin(TAU * ph);
    out[s0 + i] += amp * s * env * (i < atk ? i / atk : 1);
    env *= am;
    pe *= pm;
  }
}

/** Filtered noise burst with exponential decay and an optional exponential filter sweep f0 -> f1. */
export function noiseHit(
  out: Float32Array,
  sr: number,
  t0: number,
  rnd: Rng,
  o: {
    tau: number;
    amp?: number;
    dur?: number;
    type?: FType;
    f0: number;
    f1?: number;
    fTau?: number;
    q?: number;
    atk?: number;
  },
): void {
  const amp = o.amp ?? 1;
  const dur = o.dur ?? o.tau * 7;
  const s0 = Math.floor(t0 * sr);
  const n = Math.min(Math.floor(dur * sr), out.length - s0);
  if (n <= 0) return;
  const q = o.q ?? 1;
  const filt = new Biquad(o.type ?? 'bp', sr, o.f0, q);
  const atk = Math.max(1, Math.floor((o.atk ?? 0.0004) * sr));
  const am = Math.exp(-1 / (o.tau * sr));
  const sweep = o.f1 !== undefined;
  const fm = Math.exp(-1 / ((o.fTau ?? dur / 3) * sr));
  let fe = 1;
  let env = 1;
  for (let i = 0; i < n; i++) {
    if (sweep && (i & 7) === 0) filt.set(o.f1! + (o.f0 - o.f1!) * fe, q);
    fe *= fm;
    out[s0 + i] += amp * env * filt.process(rnd() * 2 - 1) * (i < atk ? i / atk : 1);
    env *= am;
  }
}

/** Bank of exponentially decaying sines (struck wood / metal / bell). Parts are [freq, amp, tau]. */
export function modal(out: Float32Array, sr: number, t0: number, parts: ReadonlyArray<readonly [number, number, number]>, amp = 1): void {
  const s0 = Math.floor(t0 * sr);
  if (s0 >= out.length) return;
  for (const [f, a, tau] of parts) {
    if (f >= sr * 0.48) continue;
    const n = Math.min(Math.floor(tau * 7 * sr), out.length - s0);
    const w = (TAU * f) / sr;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const m = Math.exp(-1 / (tau * sr));
    let x = a * amp;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const nx = (x * c - y * s) * m;
      const ny = (x * s + y * c) * m;
      x = nx;
      y = ny;
      out[s0 + i] += y;
    }
  }
}

export interface ToneOpts {
  t: number;
  dur: number;
  f: number | ((t: number) => number);
  wave?: Wave;
  amp?: number;
  a?: number;
  d?: number;
  s?: number;
  r?: number;
  /** vibrato: [rateHz, depthCents, delaySec] */
  vib?: [number, number, number];
  /** unison detunes in cents */
  uni?: number[];
  lp?: number | ((t: number) => number);
  lpQ?: number;
  hp?: number;
  /** amplitude tremolo [rateHz, depth 0..1] */
  trem?: [number, number];
  /** extra amplitude shaping over time since note start */
  shape?: (t: number) => number;
  phase0?: number;
}

const CTRL = 16; // control-rate block size (samples): pitch/filter/envelope are evaluated once per block and interpolated

/** General subtractive voice: unison oscillators -> lowpass (optionally swept) -> ADSR. Control-rate modulation. */
export function tone(out: Float32Array, sr: number, o: ToneOpts): void {
  const s0 = Math.floor(o.t * sr);
  if (s0 >= out.length) return;
  const a = o.a ?? 0.01;
  const d = o.d ?? 0.1;
  const s = o.s ?? 0.8;
  const r = o.r ?? 0.05;
  const n = Math.min(Math.floor((o.dur + r) * sr), out.length - s0);
  if (n <= 0) return;
  const uni = o.uni ?? [0];
  const nv = uni.length;
  const wave = o.wave ?? 'sawtooth';
  const oscs = uni.map((_, i) => new Osc(wave, ((o.phase0 ?? 0) + i * 0.381) % 1));
  const mult = uni.map((c) => Math.pow(2, c / 1200));
  const amp = (o.amp ?? 0.5) / Math.sqrt(nv);
  const lpIsFn = typeof o.lp === 'function';
  const lpQ = o.lpQ ?? 0.8;
  const lp = o.lp === undefined ? null : new Biquad('lp', sr, lpIsFn ? (o.lp as (t: number) => number)(0) : (o.lp as number), lpQ);
  const hp = o.hp ? new Biquad('hp', sr, o.hp, 0.7071) : null;
  const fIsFn = typeof o.f === 'function';
  const vib = o.vib;
  const trem = o.trem;
  const LN2_1200 = Math.LN2 / 1200;
  let gPrev = 0;
  let f = fIsFn ? (o.f as (t: number) => number)(0) : (o.f as number);
  for (let i0 = 0; i0 < n; i0 += CTRL) {
    const t = i0 / sr;
    if (fIsFn) f = (o.f as (t: number) => number)(t);
    let fm = f;
    if (vib) {
      const vt = t - vib[2];
      if (vt > 0) fm *= 1 + vib[1] * LN2_1200 * Math.sin(TAU * vib[0] * vt) * Math.min(1, vt / 0.25);
    }
    if (lp && lpIsFn) lp.set((o.lp as (t: number) => number)(t), lpQ);
    let g = amp * adsr(t, o.dur, a, d, s, r);
    if (trem) g *= 1 - trem[1] * 0.5 * (1 - Math.cos(TAU * trem[0] * t));
    if (o.shape) g *= o.shape(t);
    const dg = (g - gPrev) / CTRL;
    let gi = gPrev;
    gPrev = g;
    const iEnd = Math.min(n, i0 + CTRL);
    for (let i = i0; i < iEnd; i++) {
      let x = 0;
      for (let k = 0; k < nv; k++) x += oscs[k].next(fm * mult[k], sr);
      if (lp) x = lp.process(x);
      if (hp) x = hp.process(x);
      gi += dg;
      out[s0 + i] += x * gi;
    }
  }
}

/** Formant "choir" voice: detuned saw -> parallel formant bandpasses. Used for crowd oohs, groans and laughs. */
export function vowelVoice(
  out: Float32Array,
  sr: number,
  rnd: Rng,
  o: {
    t: number;
    dur: number;
    f0: (t: number) => number; // fundamental over time since start
    formants: Array<[number, number, number]>; // [freq, q, gain]
    amp: number;
    a: number;
    r: number;
    vibRate?: number;
    vibCents?: number;
    breath?: number;
    wave?: Wave;
    shape?: (t: number) => number;
    formantShift?: (t: number) => number;
  },
): void {
  const s0 = Math.floor(o.t * sr);
  const n = Math.min(Math.floor((o.dur + o.r) * sr), out.length - s0);
  if (n <= 0) return;
  const osc = new Osc(o.wave ?? 'sawtooth', rnd());
  const nf = o.formants.length;
  const filts = o.formants.map(([f, q]) => new Biquad('bp', sr, f, q));
  const gains = o.formants.map((f) => f[2]);
  const vibRate = o.vibRate ?? 5.5;
  const vibPh = rnd() * TAU;
  const vibK = ((o.vibCents ?? 14) * Math.LN2) / 1200;
  const breath = o.breath ?? 0;
  let gPrev = 0;
  for (let i0 = 0; i0 < n; i0 += CTRL) {
    const t = i0 / sr;
    const f = o.f0(t) * (1 + vibK * Math.sin(TAU * vibRate * t + vibPh) * Math.min(1, t / 0.2));
    if (o.formantShift) {
      const k = o.formantShift(t);
      for (let j = 0; j < nf; j++) filts[j].set(o.formants[j][0] * k, o.formants[j][1]);
    }
    const g = o.amp * adsr(t, o.dur, o.a, 0.05, 1, o.r) * (o.shape ? o.shape(t) : 1);
    const dg = (g - gPrev) / CTRL;
    let gi = gPrev;
    gPrev = g;
    const iEnd = Math.min(n, i0 + CTRL);
    for (let i = i0; i < iEnd; i++) {
      const src = osc.next(f, sr) + (breath ? breath * (rnd() * 2 - 1) : 0);
      let y = 0;
      for (let j = 0; j < nf; j++) y += filts[j].process(src) * gains[j];
      gi += dg;
      out[s0 + i] += y * gi;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Effects (operate on whole buffers)
// ---------------------------------------------------------------------------------------------------------------------

export function addInto(dst: Float32Array, src: Float32Array, atSec: number, sr: number, gain = 1): void {
  const s0 = Math.floor(atSec * sr);
  const n = Math.min(src.length, dst.length - s0);
  for (let i = 0; i < n; i++) dst[s0 + i] += src[i] * gain;
}

export function mixInto(dst: Float32Array, src: Float32Array, gain = 1): void {
  const n = Math.min(src.length, dst.length);
  for (let i = 0; i < n; i++) dst[i] += src[i] * gain;
}

/** Small Schroeder/Moorer-style mono reverb. Returns a new buffer (same length): dry + mix * wet. */
export function* reverbSteps(
  src: Float32Array,
  sr: number,
  o: { rt60?: number; mix?: number; damp?: number; pre?: number; size?: number; wetOnly?: boolean } = {},
): Generator<void, Float32Array, void> {
  const rt60 = o.rt60 ?? 0.8;
  const mix = o.mix ?? 0.25;
  const damp = o.damp ?? 0.35;
  const size = o.size ?? 1;
  const pre = Math.floor((o.pre ?? 0.008) * sr);
  const scale = (sr / 44100) * size;
  const combDelays = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => Math.max(8, Math.floor(d * scale)));
  const apDelays = [556, 441, 341].map((d) => Math.max(4, Math.floor(d * scale)));
  const combs = combDelays.map((len) => ({
    buf: new Float32Array(len),
    idx: 0,
    lp: 0,
    g: Math.pow(10, (-3 * (len / sr)) / rt60),
  }));
  const aps = apDelays.map((len) => ({ buf: new Float32Array(len), idx: 0 }));
  const out = new Float32Array(src.length);
  const preBuf = new Float32Array(Math.max(1, pre));
  let pi = 0;
  const inv = 1 / combs.length;
  for (let i = 0; i < src.length; i++) {
    if ((i & 16383) === 16383) yield;
    let x = src[i];
    if (pre > 0) {
      const delayed = preBuf[pi];
      preBuf[pi] = x;
      pi = (pi + 1) % preBuf.length;
      x = delayed;
    }
    let wet = 0;
    for (let c = 0; c < combs.length; c++) {
      const cb = combs[c];
      const y = cb.buf[cb.idx];
      cb.lp = y * (1 - damp) + cb.lp * damp;
      cb.buf[cb.idx] = x * 0.3 + cb.lp * cb.g;
      cb.idx = cb.idx + 1 === cb.buf.length ? 0 : cb.idx + 1;
      wet += y;
    }
    wet *= inv;
    for (let a = 0; a < aps.length; a++) {
      const ap = aps[a];
      const bufd = ap.buf[ap.idx];
      const y = bufd - wet;
      ap.buf[ap.idx] = wet + bufd * 0.5;
      ap.idx = ap.idx + 1 === ap.buf.length ? 0 : ap.idx + 1;
      wet = y;
    }
    out[i] = (o.wetOnly ? 0 : src[i]) + wet * mix * 3.2;
  }
  return out;
}

export function reverb(src: Float32Array, sr: number, o: { rt60?: number; mix?: number; damp?: number; pre?: number; size?: number; wetOnly?: boolean } = {}): Float32Array {
  const g = reverbSteps(src, sr, o);
  let st = g.next();
  while (!st.done) st = g.next();
  return st.value;
}

/** Simple chorus (in place-ish): adds a slowly modulated short delay for width/ensemble feel. */
export function chorus(src: Float32Array, sr: number, o: { depth?: number; rate?: number; delay?: number; mix?: number } = {}): Float32Array {
  const base = (o.delay ?? 0.014) * sr;
  const depth = (o.depth ?? 0.004) * sr;
  const rate = o.rate ?? 0.35;
  const mix = o.mix ?? 0.8;
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const d = base + depth * Math.sin((TAU * rate * i) / sr);
    const p = i - d;
    const i0 = Math.floor(p);
    const fr = p - i0;
    const a0 = i0 >= 0 ? src[i0] : 0;
    const a1 = i0 + 1 >= 0 ? src[i0 + 1] : 0;
    out[i] = src[i] + mix * (a0 + (a1 - a0) * fr);
  }
  return out;
}

/** 2x linear upsample followed by a gentle lowpass (for cheap half-rate pads). */
export function upsample2(src: Float32Array, sr: number): Float32Array {
  const out = new Float32Array(src.length * 2);
  for (let i = 0; i < src.length; i++) {
    const n = i + 1 < src.length ? src[i + 1] : src[i];
    out[2 * i] = src[i];
    out[2 * i + 1] = (src[i] + n) * 0.5;
  }
  const lp = new Biquad('lp', sr, sr * 0.2, 0.7071);
  const lp2 = new Biquad('lp', sr, sr * 0.2, 0.7071);
  for (let i = 0; i < out.length; i++) out[i] = lp2.process(lp.process(out[i]));
  return out;
}

/** Feedback echo (in place). */
export function echo(buf: Float32Array, sr: number, time: number, fb: number, mix: number, lpHz = 4000): Float32Array {
  const d = Math.max(1, Math.floor(time * sr));
  const lp = new Biquad('lp', sr, lpHz, 0.7071);
  const line = new Float32Array(d);
  let idx = 0;
  for (let i = 0; i < buf.length; i++) {
    const delayed = line[idx];
    line[idx] = lp.process(buf[i] + delayed * fb);
    idx = idx + 1 === d ? 0 : idx + 1;
    buf[i] += delayed * mix;
  }
  return buf;
}

export function saturate(buf: Float32Array, drive: number): Float32Array {
  const k = 1 / Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive) * k;
  return buf;
}

export function peakOf(buf: Float32Array): number {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > p) p = a;
  }
  return p;
}

/**
 * Final polish for every one-shot: DC block, scale to `peak`, 0.4 ms fade-in (inaudible, kills clicks) and a short
 * cosine fade-out so truncated tails never click.
 */
export function finish(buf: Float32Array, sr: number, peak: number, o: { fadeOut?: number; dcBlock?: boolean } = {}): Float32Array {
  if (o.dcBlock !== false) {
    const R = 1 - (TAU * 14) / sr;
    let px = 0;
    let py = 0;
    for (let i = 0; i < buf.length; i++) {
      const x = buf[i];
      const y = x - px + R * py;
      px = x;
      py = y;
      buf[i] = y;
    }
  }
  const p = peakOf(buf);
  if (p > 1e-9) {
    const g = peak / p;
    for (let i = 0; i < buf.length; i++) buf[i] *= g;
  }
  const fi = Math.min(buf.length, Math.max(2, Math.floor(0.0004 * sr)));
  for (let i = 0; i < fi; i++) buf[i] *= i / fi;
  const fo = Math.min(buf.length, Math.max(2, Math.floor((o.fadeOut ?? 0.012) * sr)));
  for (let i = 0; i < fo; i++) {
    const k = i / fo;
    buf[buf.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * k);
  }
  buf[buf.length - 1] = 0;
  return buf;
}
