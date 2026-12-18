// Pure-DSP Klatt-style cascade/parallel formant synthesizer.
// No WebAudio dependency: parameter tracks in, Float32Array out.
//
// Source: KLGLOTT88-like glottal flow derivative (with polyBLEP at the closure
// instant), per-period jitter + shimmer, slow flutter, spectral tilt, aspiration
// and pitch-synchronous breath noise.
// Cascade: nasal pole/zero -> F1..F5 (+ fixed F6 for brightness), excited by
// voicing + aspiration.  Parallel: frication/burst noise -> peak-normalised
// resonators on F2..F6 + bypass, alternating signs.

export const SR = 24000;
/** Samples per parameter frame (2 ms at 24 kHz). */
export const FRAME = 48;
const BLOCK = 8; // coefficient/amplitude update interval (samples)

export const PARAMS = [
  'f0', 'av', 'ah', 'af', 'oq', 'tl', 'fl',
  'f1', 'f2', 'f3', 'f4', 'f5', 'b1', 'b2', 'b3', 'b4', 'b5',
  'fnp', 'bnp', 'fnz', 'bnz',
  'a2', 'a3', 'a4', 'a5', 'a6', 'ab', 'f6', 'bp6',
] as const;
export type ParamName = typeof PARAMS[number];
/**
 * One Float32Array per parameter, one value per frame.
 * Amplitudes (av, ah, af, a2..a6, ab) are LINEAR (1 = nominal), frequencies and
 * bandwidths in Hz, oq is the open quotient (0.3..0.9), tl spectral tilt in dB
 * at 3 kHz, fl flutter depth (percent).
 */
export type Tracks = Record<ParamName, Float32Array>;

export function makeTracks(nFrames: number): Tracks {
  const t = {} as Tracks;
  for (const p of PARAMS) t[p] = new Float32Array(nFrames);
  return t;
}

export interface SynthOptions {
  seed?: number;
  jitter?: number;   // relative period jitter (std), e.g. 0.008
  shimmer?: number;  // relative amplitude shimmer (std), e.g. 0.05
  breath?: number;   // pitch-synchronous breath noise relative to voicing
  gain?: number;     // output gain
}

/** Small deterministic PRNG (mulberry32). */
export function rng32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NYQ_SAFE = SR * 0.46;

/** Two-pole resonator. `set` gives unity DC gain (cascade), `setPeak` unity gain at f (parallel). */
class Res {
  a = 0; b = 0; c = 0; y1 = 0; y2 = 0;
  set(f: number, bw: number): void {
    if (f > NYQ_SAFE) f = NYQ_SAFE;
    const r = Math.exp(-Math.PI * bw / SR);
    this.c = -r * r;
    this.b = 2 * r * Math.cos(2 * Math.PI * f / SR);
    this.a = 1 - this.b - this.c;
  }
  setPeak(f: number, bw: number): void {
    if (f > NYQ_SAFE) f = NYQ_SAFE;
    const r = Math.exp(-Math.PI * bw / SR);
    const th = 2 * Math.PI * f / SR;
    this.c = -r * r;
    this.b = 2 * r * Math.cos(th);
    const re = 1 - this.b * Math.cos(th) - this.c * Math.cos(2 * th);
    const im = this.b * Math.sin(th) + this.c * Math.sin(2 * th);
    this.a = Math.sqrt(re * re + im * im);
  }
  tick(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Two-zero antiresonator with unity DC gain (inverse of Res.set). */
class AntiRes {
  a = 1; b = 0; c = 0; x1 = 0; x2 = 0;
  set(f: number, bw: number): void {
    if (f > NYQ_SAFE) f = NYQ_SAFE;
    const r = Math.exp(-Math.PI * bw / SR);
    const C = -r * r;
    const B = 2 * r * Math.cos(2 * Math.PI * f / SR);
    const A = 1 - B - C;
    this.a = 1 / A; this.b = -B / A; this.c = -C / A;
  }
  tick(x: number): number {
    const y = this.a * x + this.b * this.x1 + this.c * this.x2;
    this.x2 = this.x1; this.x1 = x;
    return y;
  }
}

/** One-pole lowpass coefficient giving `db` attenuation at 3 kHz. */
function tiltCoef(db: number): number {
  if (db <= 0.05) return 0;
  const g2 = Math.pow(10, -db / 10);
  const c = Math.cos(2 * Math.PI * 3000 / SR);
  const p = (1 - g2 * c) / (1 - g2);
  return p - Math.sqrt(Math.max(0, p * p - 1));
}

/**
 * Resumable synthesizer: call `step(n)` repeatedly until it returns true.
 * Output accumulates in `out`.
 */
export class KlattSynth {
  readonly out: Float32Array<ArrayBuffer>;
  pos = 0;
  private readonly tr: Tracks;
  private readonly nFrames: number;
  private readonly rnd: () => number;
  private readonly jitter: number;
  private readonly shimmer: number;
  private readonly breath: number;
  private readonly gain: number;

  // source state
  private phase = 0;
  private perF0Mul = 1;
  private perAmp = 1;
  private perOq = 0.5;
  private prevG = 0;        // delayed sample (for polyBLEP pre-correction)
  private tiltY = 0;
  private noiseLp = 0;
  private prevWn = 0;

  // filters
  private readonly rnp = new Res(); private readonly rnz = new AntiRes();
  private readonly r1 = new Res(); private readonly r2 = new Res(); private readonly r3 = new Res();
  private readonly r4 = new Res(); private readonly r5 = new Res(); private readonly r6 = new Res();
  private readonly r7 = new Res(); private readonly r8 = new Res(); private readonly r9 = new Res(); private readonly r10 = new Res();
  // high-shelf biquad (higher-pole correction)
  private shB0 = 1; private shB1 = 0; private shB2 = 0; private shA1 = 0; private shA2 = 0;
  private shX1 = 0; private shX2 = 0; private shY1 = 0; private shY2 = 0;
  private readonly p2 = new Res(); private readonly p3 = new Res(); private readonly p4 = new Res();
  private readonly p5 = new Res(); private readonly p6 = new Res();
  private dcX = 0; private dcY = 0;

  // block-rate values
  private av = 0; private ah = 0; private af = 0; private f0 = 120; private oq = 0.5; private tc = 0; private fl = 0; private flut = 1;
  private ga2 = 0; private ga3 = 0; private ga4 = 0; private ga5 = 0; private ga6 = 0; private gab = 0;
  private dav = 0; private dah = 0; private daf = 0;

  constructor(tracks: Tracks, nFrames: number, opts: SynthOptions = {}) {
    this.tr = tracks;
    this.nFrames = nFrames;
    this.out = new Float32Array(nFrames * FRAME);
    this.rnd = rng32(opts.seed ?? 1234);
    this.jitter = opts.jitter ?? 0.008;
    this.shimmer = opts.shimmer ?? 0.05;
    this.breath = opts.breath ?? 0.06;
    this.gain = opts.gain ?? 0.05;
    // higher-pole correction: fixed upper formants of a ~17 cm tract so the
    // voiced spectrum does not collapse above F5 at a 24 kHz rate
    this.r6.set(4950, 600);
    this.r7.set(5950, 750);
    this.r8.set(6950, 900);
    this.r9.set(7950, 1000);
    this.r10.set(8950, 1100);
    this.setShelf(4200, 10);
  }

  private setShelf(fc: number, db: number): void {
    const A = Math.pow(10, db / 40), w = 2 * Math.PI * fc / SR, cw = Math.cos(w), sw = Math.sin(w);
    const alpha = sw / 2 * Math.SQRT2, s2 = 2 * Math.sqrt(A) * alpha;
    const a0 = (A + 1) - (A - 1) * cw + s2;
    this.shB0 = A * ((A + 1) + (A - 1) * cw + s2) / a0;
    this.shB1 = -2 * A * ((A - 1) + (A + 1) * cw) / a0;
    this.shB2 = A * ((A + 1) + (A - 1) * cw - s2) / a0;
    this.shA1 = 2 * ((A - 1) - (A + 1) * cw) / a0;
    this.shA2 = ((A + 1) - (A - 1) * cw - s2) / a0;
  }

  get done(): boolean { return this.pos >= this.out.length; }

  private gauss(): number {
    const r = this.rnd;
    return (r() + r() + r() + r() - 2) * 1.732;
  }

  private val(p: ParamName, fi: number, fr: number): number {
    const a = this.tr[p];
    const i = fi < this.nFrames - 1 ? fi : this.nFrames - 1;
    const j = i + 1 < this.nFrames ? i + 1 : i;
    return a[i] + (a[j] - a[i]) * fr;
  }

  private updateBlock(n: number): void {
    const fpos = n / FRAME;
    const fi = Math.floor(fpos);
    const fr = fpos - fi;
    const v = (p: ParamName) => this.val(p, fi, fr);
    // amplitude targets at end of the block -> per-sample deltas
    const fpos2 = (n + BLOCK) / FRAME;
    const fi2 = Math.floor(fpos2), fr2 = fpos2 - fi2;
    const av0 = v('av'), ah0 = v('ah'), af0 = v('af');
    this.av = av0; this.ah = ah0; this.af = af0;
    this.dav = (this.val('av', fi2, fr2) - av0) / BLOCK;
    this.dah = (this.val('ah', fi2, fr2) - ah0) / BLOCK;
    this.daf = (this.val('af', fi2, fr2) - af0) / BLOCK;
    this.f0 = v('f0');
    this.oq = v('oq');
    this.tc = tiltCoef(v('tl'));
    this.fl = v('fl');
    // slow quasi-random f0 flutter (Klatt88-style sum of sines), block rate
    const tw = 2 * Math.PI * n / SR;
    this.flut = 1 + this.fl * 0.01 * (Math.sin(tw * 12.7) + Math.sin(tw * 7.1) + Math.sin(tw * 4.7)) / 3;
    this.ga2 = v('a2'); this.ga3 = v('a3'); this.ga4 = v('a4'); this.ga5 = v('a5'); this.ga6 = v('a6'); this.gab = v('ab');

    const f1 = v('f1'), f2 = v('f2'), f3 = v('f3'), f4 = v('f4'), f5 = v('f5');
    this.r1.set(f1, v('b1'));
    this.r2.set(f2, v('b2'));
    this.r3.set(f3, v('b3'));
    this.r4.set(f4, v('b4'));
    this.r5.set(f5, v('b5'));
    this.rnp.set(v('fnp'), v('bnp'));
    this.rnz.set(v('fnz'), v('bnz'));
    if (this.af > 1e-4 || af0 > 1e-4) {
      this.p2.setPeak(f2, Math.max(160, v('b2') * 1.5));
      this.p3.setPeak(f3, Math.max(280, v('b3') * 2));
      this.p4.setPeak(f4, 450);
      this.p5.setPeak(f5, 600);
      this.p6.setPeak(v('f6'), v('bp6'));
    }
  }

  /** Render up to `max` samples. Returns true when finished. */
  step(max: number): boolean {
    const out = this.out;
    const end = Math.min(out.length, this.pos + max);
    for (let n = this.pos; n < end; n++) {
      if ((n % BLOCK) === 0) this.updateBlock(n);
      else { this.av += this.dav; this.ah += this.dah; this.af += this.daf; }

      // ---- glottal source ----
      const inc = (this.f0 * this.flut * this.perF0Mul) / SR;
      const prevPhase = this.phase;
      let ph = prevPhase + inc;
      let blepNow = 0; // correction for this sample
      let blepPrev = 0; // correction for the previous (delayed) sample
      const oqP = this.perOq;
      const amp = this.perAmp;
      // closure crossing within this sample
      if (prevPhase < oqP && ph >= oqP) {
        const d = (ph - oqP) / inc; // how far after the discontinuity this sample is (0..1)
        const U = amp; // upward jump from -amp to 0
        blepNow = -0.5 * U * (1 - d) * (1 - d);
        blepPrev = 0.5 * U * d * d;
      }
      if (ph >= 1) {
        ph -= 1;
        // new period
        this.perF0Mul = 1 + this.jitter * this.gauss();
        this.perAmp = Math.max(0, 1 + this.shimmer * this.gauss());
        this.perOq = Math.min(0.95, Math.max(0.2, this.oq));
      }
      this.phase = ph;
      let g = 0;
      const oqN = this.perOq;
      const open = ph < oqN;
      if (open) {
        const tau = ph / oqN;
        g = (2 * tau - 3 * tau * tau) * this.perAmp;
      }
      // polyBLEP with one-sample delay
      const gOut = this.prevG + blepPrev;
      this.prevG = g + blepNow;

      // spectral tilt
      this.tiltY = (1 - this.tc) * gOut + this.tc * this.tiltY;
      const voice = this.tiltY * this.av;

      // noise (slightly lowpassed white)
      const wn = this.gauss();
      this.noiseLp = 0.45 * wn + 0.55 * this.noiseLp;
      const nz = this.noiseLp;
      const openMod = open ? 1 : 0.35;
      const asp = nz * (this.ah + this.breath * this.av * openMod);

      // ---- cascade ----
      let x = voice * 1.0 + asp * 1.0;
      x = this.rnp.tick(x);
      x = this.rnz.tick(x);
      x = this.r1.tick(x);
      x = this.r2.tick(x);
      x = this.r3.tick(x);
      x = this.r4.tick(x);
      x = this.r5.tick(x);
      x = this.r6.tick(x);
      x = this.r7.tick(x);
      x = this.r8.tick(x);
      x = this.r9.tick(x);
      x = this.r10.tick(x);
      {
        const y = this.shB0 * x + this.shB1 * this.shX1 + this.shB2 * this.shX2 - this.shA1 * this.shY1 - this.shA2 * this.shY2;
        this.shX2 = this.shX1; this.shX1 = x; this.shY2 = this.shY1; this.shY1 = y;
        x = y;
      }
      const casc = x;

      // ---- parallel (frication) ----
      let par = 0;
      const dwn = wn - this.prevWn; // first difference: removes LF skirts of the resonators
      this.prevWn = wn;
      if (this.af > 1e-5) {
        const fmod = this.av > 0.05 ? (open ? 1 : 0.45) : 1;
        const g = this.af * fmod;
        const fn = dwn * g;
        par = this.ga2 * this.p2.tick(fn) - this.ga3 * this.p3.tick(fn) + this.ga4 * this.p4.tick(fn)
          - this.ga5 * this.p5.tick(fn) + this.ga6 * this.p6.tick(fn) + this.gab * wn * g;
      } else {
        // keep filters decaying
        this.p2.tick(0); this.p3.tick(0); this.p4.tick(0); this.p5.tick(0); this.p6.tick(0);
      }

      const y = casc * 0.1 + par * 0.04;
      // DC blocker
      const hp = y - this.dcX + 0.995 * this.dcY;
      this.dcX = y; this.dcY = hp;
      out[n] = hp * this.gain * 20;
    }
    this.pos = end;
    return this.pos >= out.length;
  }
}

/** Convenience: render tracks fully. */
export function synthesize(tracks: Tracks, nFrames: number, opts?: SynthOptions): Float32Array<ArrayBuffer> {
  const s = new KlattSynth(tracks, nFrames, opts);
  while (!s.step(1 << 20)) { /* loop */ }
  return s.out;
}
