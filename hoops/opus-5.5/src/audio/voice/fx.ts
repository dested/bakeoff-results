// Pure-DSP post processing: "arena PA" chain (band-limit, presence EQ, drive,
// fast compression, peak normalisation) and a generated arena impulse response.

import { rng32 } from './klatt';

/** RBJ biquad, direct form I, processed in place. */
class Biquad {
  b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; x1 = 0; x2 = 0; y1 = 0; y2 = 0;
  static make(type: 'hp' | 'lp' | 'peak' | 'lowshelf' | 'highshelf', f: number, q: number, gainDb: number, sr: number): Biquad {
    const bq = new Biquad();
    const w = 2 * Math.PI * f / sr, cw = Math.cos(w), sw = Math.sin(w);
    const alpha = sw / (2 * q);
    const A = Math.pow(10, gainDb / 40);
    let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    switch (type) {
      case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'peak': b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
      case 'lowshelf': {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) - (A - 1) * cw + s); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - s);
        a0 = (A + 1) + (A - 1) * cw + s; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - s; break;
      }
      case 'highshelf': {
        const s = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cw + s); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - s);
        a0 = (A + 1) - (A - 1) * cw + s; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - s; break;
      }
    }
    bq.b0 = b0 / a0; bq.b1 = b1 / a0; bq.b2 = b2 / a0; bq.a1 = a1 / a0; bq.a2 = a2 / a0;
    return bq;
  }
  run(x: Float32Array, from = 0, to = x.length): void {
    let { x1, x2, y1, y2 } = this;
    const { b0, b1, b2, a1, a2 } = this;
    for (let i = from; i < to; i++) {
      const xi = x[i];
      const y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = y;
      x[i] = y;
    }
    this.x1 = x1; this.x2 = x2; this.y1 = y1; this.y2 = y2;
  }
}

export interface PaOptions {
  drive?: number;      // saturation drive (1 = clean-ish, 3 = gritty)
  ratio?: number;      // compressor ratio
  threshDb?: number;   // compressor threshold relative to peak (dB)
  peakDb?: number;     // output peak (dBFS)
  presenceDb?: number; // 2.8 kHz boost
}

/**
 * Arena PA chain (in place), resumable so it can be time-sliced:
 * HP 120 Hz + presence EQ -> tanh drive -> fast peak compressor -> LP 7.6 kHz
 * -> edge fades + peak normalisation.
 */
export class PaProcessor {
  private readonly x: Float32Array;
  private readonly sr: number;
  private stage = 0;
  private pos = 0;
  private peak = 0;
  private readonly pre: Biquad[];
  private readonly post: Biquad;
  private readonly drive: number;
  private readonly ratioExp: number;
  private readonly thrLin: number;
  private readonly atk: number;
  private readonly rel: number;
  private readonly target: number;
  private env = 0;
  private gain = 1;

  constructor(x: Float32Array, sr: number, o: PaOptions = {}) {
    this.x = x; this.sr = sr;
    this.pre = [
      Biquad.make('hp', 120, 0.75, 0, sr),
      Biquad.make('peak', 2800, 1.1, o.presenceDb ?? 3, sr),
      Biquad.make('peak', 300, 1.0, -2, sr),
    ];
    this.post = Biquad.make('lp', 7600, 0.7, 0, sr);
    this.drive = o.drive ?? 1.8;
    this.ratioExp = 1 / (o.ratio ?? 2.5) - 1;
    this.thrLin = Math.pow(10, (o.threshDb ?? -10) / 20);
    this.atk = Math.exp(-1 / (0.0015 * sr));
    this.rel = Math.exp(-1 / (0.07 * sr));
    this.target = Math.pow(10, (o.peakDb ?? -3) / 20);
  }

  get done(): boolean { return this.stage >= 3; }

  /** Process up to `max` samples of the current stage. Returns true when finished. */
  step(max: number): boolean {
    const x = this.x, n = x.length;
    if (this.stage >= 3) return true;
    const a = this.pos, b = Math.min(n, a + max);
    if (this.stage === 0) {
      for (const f of this.pre) f.run(x, a, b);
      let p = this.peak;
      for (let i = a; i < b; i++) { const v = Math.abs(x[i]); if (v > p) p = v; }
      this.peak = p;
    } else if (this.stage === 1) {
      const k = this.drive, norm = 1 / Math.tanh(k), inv = 1 / (this.gain || 1);
      const { atk, rel, thrLin, ratioExp } = this;
      let env = this.env, p = this.peak;
      for (let i = a; i < b; i++) {
        let v = Math.tanh(k * x[i] * inv) * norm;
        const av = Math.abs(v);
        env = av > env ? atk * env + (1 - atk) * av : rel * env + (1 - rel) * av;
        if (env > thrLin) v *= Math.pow(env / thrLin, ratioExp);
        x[i] = v;
      }
      this.post.run(x, a, b);
      for (let i = a; i < b; i++) { const v = Math.abs(x[i]); if (v > p) p = v; }
      this.env = env; this.peak = p;
    } else {
      const g = this.target / (this.peak || 1);
      const fade = Math.min(n >> 2, Math.round(0.004 * this.sr));
      for (let i = a; i < b; i++) {
        let w = g;
        if (i < fade) w *= i / fade;
        if (i >= n - fade) w *= (n - 1 - i) / fade;
        x[i] *= w;
      }
    }
    this.pos = b;
    if (b >= n) {
      this.stage++;
      this.pos = 0;
      if (this.stage === 1) { this.gain = this.peak || 1; this.peak = 0; }
    }
    return this.stage >= 3;
  }
}

/** Arena PA chain, in place (one shot). Returns the buffer. */
export function paChain<T extends Float32Array>(x: T, sr: number, o: PaOptions = {}): T {
  const p = new PaProcessor(x, sr, o);
  while (!p.step(1 << 20)) { /* run */ }
  return x;
}

/**
 * Stereo arena impulse response: a few early reflections, a distinct slapback
 * off the far wall (~115 ms), and a darkening diffuse tail (RT60 ~ 1.25 s).
 */
export function makeArenaIR(sr: number, seconds = 1.9, seed = 77): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const n = Math.round(seconds * sr);
  const out: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] = [new Float32Array(n), new Float32Array(n)];
  const rt60 = 1.25;
  for (let ch = 0; ch < 2; ch++) {
    const r = rng32(seed + ch * 101);
    const y = out[ch];
    // diffuse tail: noise, two bands with different decay (HF dies faster)
    let lp = 0;
    let lowDecay = 1, hiDecay = 1;
    const dl = Math.exp(-6.9 / (rt60 * sr)), dh = Math.exp(-6.9 / (rt60 * 0.45 * sr));
    const onsetN = 0.03 * sr;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      lp += 0.08 * (w - lp);
      const onset = i < onsetN ? i / onsetN : 1;
      y[i] = onset * (lp * 1.3 * lowDecay + (w - lp) * 0.45 * hiDecay) * 0.35;
      lowDecay *= dl; hiDecay *= dh;
    }
    // early reflections
    for (let e = 0; e < 10; e++) {
      const t = 0.008 + r() * 0.05;
      const i = Math.round(t * sr);
      if (i < n) y[i] += (r() < 0.5 ? -1 : 1) * (0.5 - t * 4) * 0.8;
    }
    // slapback + its second bounce
    const slap = [[0.112 + ch * 0.006, 0.55], [0.226 + ch * 0.009, 0.25]];
    for (const [t, g] of slap) {
      const i0 = Math.round(t * sr);
      for (let k = 0; k < 24 && i0 + k < n; k++) y[i0 + k] += g * Math.exp(-k / 5) * (k % 2 ? -0.4 : 1);
    }
  }
  // normalise energy
  let e = 0;
  for (const y of out) for (let i = 0; i < n; i++) e += y[i] * y[i];
  const g = 1 / Math.sqrt(e / 2);
  for (const y of out) for (let i = 0; i < n; i++) y[i] *= g;
  return out;
}
