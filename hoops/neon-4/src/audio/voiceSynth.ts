/**
 * Procedural 90s Arcade PA Announcer Formant Voice Synthesizer
 * Generates punchy stadium announcer callouts completely in code (zero audio files).
 */

interface Phoneme {
  dur: number;     // seconds
  f1: number;      // Formant 1 Hz
  f2: number;      // Formant 2 Hz
  f3: number;      // Formant 3 Hz
  voiced: number;  // 0..1 glottal excitation
  noise: number;   // 0..1 fricative/aspiration noise
  noiseFc: number; // bandpass center for noise
  amp: number;     // amplitude envelope target
  pitchMult: number; // relative pitch contour
}

// Formant lookup helper for punchy baritone male announcer
const P: Record<string, (dur: number, pitch?: number) => Phoneme> = {
  // Vowels
  AA: (d, p = 1.0) => ({ dur: d, f1: 720, f2: 1120, f3: 2450, voiced: 1, noise: 0.04, noiseFc: 2000, amp: 1.0, pitchMult: p }),
  AE: (d, p = 1.0) => ({ dur: d, f1: 660, f2: 1700, f3: 2400, voiced: 1, noise: 0.04, noiseFc: 2200, amp: 0.95, pitchMult: p }),
  AH: (d, p = 1.0) => ({ dur: d, f1: 620, f2: 1200, f3: 2400, voiced: 1, noise: 0.04, noiseFc: 2000, amp: 0.92, pitchMult: p }),
  AW: (d, p = 1.0) => ({ dur: d, f1: 560, f2: 860, f3: 2400, voiced: 1, noise: 0.04, noiseFc: 1800, amp: 1.0, pitchMult: p }),
  EH: (d, p = 1.0) => ({ dur: d, f1: 530, f2: 1840, f3: 2480, voiced: 1, noise: 0.04, noiseFc: 2400, amp: 0.95, pitchMult: p }),
  ER: (d, p = 1.0) => ({ dur: d, f1: 490, f2: 1350, f3: 1690, voiced: 1, noise: 0.05, noiseFc: 1800, amp: 0.9, pitchMult: p }),
  IH: (d, p = 1.0) => ({ dur: d, f1: 400, f2: 1990, f3: 2550, voiced: 1, noise: 0.04, noiseFc: 2600, amp: 0.9, pitchMult: p }),
  IY: (d, p = 1.0) => ({ dur: d, f1: 280, f2: 2280, f3: 3000, voiced: 1, noise: 0.05, noiseFc: 3000, amp: 0.92, pitchMult: p }),
  OW: (d, p = 1.0) => ({ dur: d, f1: 460, f2: 880, f3: 2400, voiced: 1, noise: 0.03, noiseFc: 1800, amp: 1.0, pitchMult: p }),
  UW: (d, p = 1.0) => ({ dur: d, f1: 310, f2: 860, f3: 2240, voiced: 1, noise: 0.03, noiseFc: 1800, amp: 1.0, pitchMult: p }),
  // Liquids / Nasals
  L:  (d, p = 1.0) => ({ dur: d, f1: 360, f2: 1050, f3: 2600, voiced: 0.85, noise: 0.02, noiseFc: 2000, amp: 0.72, pitchMult: p }),
  M:  (d, p = 1.0) => ({ dur: d, f1: 270, f2: 950, f3: 2200, voiced: 0.85, noise: 0.01, noiseFc: 1500, amp: 0.65, pitchMult: p }),
  N:  (d, p = 1.0) => ({ dur: d, f1: 280, f2: 1550, f3: 2450, voiced: 0.85, noise: 0.02, noiseFc: 2200, amp: 0.65, pitchMult: p }),
  R:  (d, p = 1.0) => ({ dur: d, f1: 420, f2: 1200, f3: 1620, voiced: 0.88, noise: 0.04, noiseFc: 1900, amp: 0.78, pitchMult: p }),
  W:  (d, p = 1.0) => ({ dur: d, f1: 310, f2: 720, f3: 2200, voiced: 0.85, noise: 0.03, noiseFc: 1500, amp: 0.72, pitchMult: p }),
  Y:  (d, p = 1.0) => ({ dur: d, f1: 290, f2: 2200, f3: 2900, voiced: 0.88, noise: 0.04, noiseFc: 2800, amp: 0.78, pitchMult: p }),
  // Fricatives & Plosives
  B:  (d, p = 1.0) => ({ dur: d, f1: 240, f2: 800, f3: 2000, voiced: 0.6, noise: 0.35, noiseFc: 900, amp: 0.85, pitchMult: p }),
  D:  (d, p = 1.0) => ({ dur: d, f1: 300, f2: 1700, f3: 2500, voiced: 0.55, noise: 0.4, noiseFc: 2400, amp: 0.82, pitchMult: p }),
  G:  (d, p = 1.0) => ({ dur: d, f1: 280, f2: 1400, f3: 2300, voiced: 0.55, noise: 0.35, noiseFc: 1700, amp: 0.8, pitchMult: p }),
  K:  (d, p = 1.0) => ({ dur: d, f1: 300, f2: 1500, f3: 2400, voiced: 0.0, noise: 0.78, noiseFc: 2300, amp: 0.78, pitchMult: p }),
  T:  (d, p = 1.0) => ({ dur: d, f1: 300, f2: 1800, f3: 2600, voiced: 0.0, noise: 0.82, noiseFc: 3400, amp: 0.75, pitchMult: p }),
  P:  (d, p = 1.0) => ({ dur: d, f1: 250, f2: 850, f3: 2100, voiced: 0.0, noise: 0.72, noiseFc: 1100, amp: 0.78, pitchMult: p }),
  S:  (d, p = 1.0) => ({ dur: d, f1: 350, f2: 1800, f3: 2700, voiced: 0.0, noise: 0.92, noiseFc: 5200, amp: 0.7, pitchMult: p }),
  SH: (d, p = 1.0) => ({ dur: d, f1: 350, f2: 1900, f3: 2600, voiced: 0.0, noise: 0.95, noiseFc: 2900, amp: 0.78, pitchMult: p }),
  F:  (d, p = 1.0) => ({ dur: d, f1: 350, f2: 1300, f3: 2300, voiced: 0.0, noise: 0.82, noiseFc: 4200, amp: 0.62, pitchMult: p }),
  V:  (d, p = 1.0) => ({ dur: d, f1: 320, f2: 1200, f3: 2200, voiced: 0.6, noise: 0.45, noiseFc: 3200, amp: 0.72, pitchMult: p }),
  H:  (d, p = 1.0) => ({ dur: d, f1: 500, f2: 1500, f3: 2400, voiced: 0.05, noise: 0.75, noiseFc: 2200, amp: 0.58, pitchMult: p }),
  JH: (d, p = 1.0) => ({ dur: d, f1: 320, f2: 1850, f3: 2550, voiced: 0.45, noise: 0.75, noiseFc: 2800, amp: 0.85, pitchMult: p }),
  Z:  (d, p = 1.0) => ({ dur: d, f1: 340, f2: 1750, f3: 2600, voiced: 0.5, noise: 0.65, noiseFc: 4500, amp: 0.7, pitchMult: p }),
  SP: (d) => ({ dur: d, f1: 400, f2: 1200, f3: 2400, voiced: 0, noise: 0, noiseFc: 2000, amp: 0, pitchMult: 1 }),
};

const PHRASES: Record<string, Phoneme[]> = {
  BOOM: [P.B(0.05, 1.3), P.UW(0.24, 1.25), P.UW(0.14, 0.92), P.M(0.14, 0.82)],
  ON_FIRE: [
    P.AA(0.11, 1.08), P.N(0.06, 1.1), P.SP(0.03),
    P.F(0.07, 1.25), P.AA(0.14, 1.38), P.IY(0.08, 1.25), P.ER(0.18, 0.92),
  ],
  HEATING_UP: [
    P.H(0.05, 1.15), P.IY(0.11, 1.24), P.T(0.04, 1.2), P.IH(0.07, 1.12), P.N(0.06, 1.08), P.SP(0.03),
    P.AH(0.12, 1.3), P.P(0.05, 1.15),
  ],
  SWISH: [P.S(0.08, 1.15), P.W(0.06, 1.22), P.IH(0.12, 1.28), P.SH(0.16, 1.05)],
  SKYHIGH: [
    P.S(0.07, 1.1), P.K(0.04, 1.2), P.AA(0.11, 1.26), P.IY(0.07, 1.34), P.SP(0.02),
    P.H(0.05, 1.35), P.AA(0.14, 1.44), P.IY(0.12, 1.08),
  ],
  MONSTER: [
    P.M(0.06, 1.15), P.AA(0.16, 1.32), P.N(0.06, 1.22), P.S(0.07, 1.15), P.T(0.04, 1.12), P.ER(0.16, 0.88),
  ],
  REJECTED: [
    P.R(0.06, 1.05), P.IY(0.08, 1.14), P.JH(0.06, 1.28), P.EH(0.14, 1.38), P.K(0.04, 1.2), P.T(0.04, 1.1), P.IH(0.08, 0.96), P.D(0.06, 0.86),
  ],
  DOWNTOWN: [
    P.D(0.05, 1.15), P.AA(0.11, 1.24), P.UW(0.08, 1.14), P.N(0.06, 1.08), P.SP(0.02),
    P.T(0.05, 1.28), P.AA(0.14, 1.36), P.UW(0.09, 1.12), P.N(0.1, 0.88),
  ],
  ALLEY_OOP: [
    P.AE(0.1, 1.18), P.L(0.05, 1.2), P.IY(0.09, 1.26), P.SP(0.03),
    P.UW(0.2, 1.38), P.UW(0.09, 1.08), P.P(0.05, 0.95),
  ],
  RIMBREAKER: [
    P.R(0.06, 1.15), P.IH(0.09, 1.24), P.M(0.06, 1.2),
    P.B(0.05, 1.32), P.R(0.06, 1.34), P.EH(0.12, 1.36), P.IY(0.06, 1.25), P.K(0.04, 1.15), P.ER(0.16, 0.88),
  ],
  OH_MY: [
    P.OW(0.18, 1.22), P.SP(0.03), P.M(0.06, 1.3), P.AA(0.16, 1.42), P.IY(0.12, 1.05),
  ],
  STEAL: [P.S(0.08, 1.18), P.T(0.04, 1.25), P.IY(0.16, 1.32), P.L(0.11, 0.96)],
  SHOVED: [P.SH(0.09, 1.15), P.AH(0.16, 1.25), P.V(0.08, 1.05), P.D(0.06, 0.88)],
  GOALTENDING: [
    P.G(0.05, 1.12), P.OW(0.12, 1.22), P.L(0.06, 1.18),
    P.T(0.05, 1.26), P.EH(0.11, 1.28), P.N(0.06, 1.15), P.D(0.05, 1.08), P.IH(0.08, 0.98), P.N(0.08, 0.88),
  ],
  OVERTIME: [
    P.OW(0.12, 1.22), P.V(0.06, 1.24), P.ER(0.09, 1.26),
    P.T(0.05, 1.34), P.AA(0.15, 1.4), P.IY(0.08, 1.24), P.M(0.12, 0.92),
  ],
  BUZZER_BEATER: [
    P.B(0.05, 1.2), P.AH(0.11, 1.3), P.Z(0.06, 1.25), P.ER(0.09, 1.2), P.SP(0.03),
    P.B(0.05, 1.35), P.IY(0.12, 1.42), P.T(0.04, 1.3), P.ER(0.16, 0.94),
  ],
  TIPOFF: [P.T(0.04, 1.2), P.IH(0.09, 1.26), P.P(0.04, 1.18), P.SP(0.02), P.AW(0.14, 1.28), P.F(0.09, 0.95)],
  VIOLATION: [P.V(0.06, 1.1), P.AA(0.1, 1.18), P.L(0.05, 1.16), P.EH(0.12, 1.24), P.SH(0.08, 1.12), P.AH(0.08, 0.95), P.N(0.08, 0.86)],
};

/** Simple 2-pole resonant bandpass filter state */
class BiquadBP {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  process(x: number, fc: number, q: number, sr: number): number {
    const w0 = (2 * Math.PI * Math.min(sr * 0.44, Math.max(80, fc))) / sr;
    const alpha = Math.sin(w0) / (2 * q);
    const b0 = alpha;
    const b2 = -alpha;
    const a0 = 1 + alpha;
    const a1 = -2 * Math.cos(w0);
    const a2 = 1 - alpha;

    const y = (b0 * x + b2 * this.x2 - a1 * this.y1 - a2 * this.y2) / a0;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

export class ArcadeVoiceSynth {
  private cache = new Map<string, AudioBuffer>();

  public getBuffer(ctx: AudioContext, key: string): AudioBuffer | null {
    const seq = PHRASES[key];
    if (!seq) return null;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const sr = ctx.sampleRate;
    const tailSec = 0.24; // Stadium PA echo tail
    const speechDur = seq.reduce((acc, ph) => acc + ph.dur, 0);
    const totalSamples = Math.ceil((speechDur + tailSec) * sr);
    const buf = ctx.createBuffer(1, totalSamples, sr);
    const out = buf.getChannelData(0);

    const bp1 = new BiquadBP();
    const bp2 = new BiquadBP();
    const bp3 = new BiquadBP();
    const bpNoise = new BiquadBP();

    // Base announcer baritone fundamental (~128Hz)
    const baseF0 = 128;
    let glottalPhase = 0;
    let randState = 48271;
    const nextNoise = () => {
      randState = (randState * 16807) % 2147483647;
      return (randState / 1073741823.5) - 1;
    };

    // Smoothed parameter state for seamless coarticulation
    let curF1 = seq[0].f1;
    let curF2 = seq[0].f2;
    let curF3 = seq[0].f3;
    let curVoiced = 0;
    let curNoise = 0;
    let curNoiseFc = seq[0].noiseFc;
    let curAmp = 0;
    let curPitch = seq[0].pitchMult;

    let sampleIdx = 0;
    const speechSamples = Math.floor(speechDur * sr);

    // Precompute phoneme boundaries
    const starts: number[] = [];
    let accT = 0;
    for (const ph of seq) {
      starts.push(accT * sr);
      accT += ph.dur;
    }

    let phIdx = 0;
    const smooth = 1 - Math.exp(-1 / (sr * 0.012));

    for (let i = 0; i < speechSamples; i++) {
      while (phIdx + 1 < seq.length && i >= starts[phIdx + 1]) {
        phIdx++;
      }
      const target = seq[phIdx];
      curF1 += (target.f1 - curF1) * smooth;
      curF2 += (target.f2 - curF2) * smooth;
      curF3 += (target.f3 - curF3) * smooth;
      curVoiced += (target.voiced - curVoiced) * smooth;
      curNoise += (target.noise - curNoise) * smooth;
      curNoiseFc += (target.noiseFc - curNoiseFc) * smooth;
      curAmp += (target.amp - curAmp) * smooth;
      curPitch += (target.pitchMult - curPitch) * smooth;

      // Slight expressive stadium vibrato + pitch glide
      const f0 = baseF0 * curPitch * (1 + 0.012 * Math.sin((i / sr) * 34));
      glottalPhase += f0 / sr;
      if (glottalPhase >= 1) glottalPhase -= 1;

      // Rich LF-style glottal pulse (bright harmonic buzz!)
      const p = glottalPhase;
      const glottal = p < 0.62 ? Math.sin((p / 0.62) * Math.PI) * 1.4 - 0.35 : -0.35 * (1 - (p - 0.62) / 0.38);
      const n = nextNoise();

      const src = glottal * curVoiced + n * curNoise * 0.25;
      const formants =
        bp1.process(src, curF1, 5.5, sr) * 1.35 +
        bp2.process(src, curF2, 7.5, sr) * 0.95 +
        bp3.process(src, curF3, 9.5, sr) * 0.45;
      const fric = bpNoise.process(n, curNoiseFc, 2.2, sr) * curNoise * 0.55;

      // Soft arcade ROM saturation for megaphone punch!
      const raw = (formants + fric) * curAmp * 2.2;
      out[sampleIdx++] = Math.tanh(raw);
    }

    // Add crisp arena PA slapback echo (85ms & 165ms)
    const d1 = Math.floor(0.082 * sr);
    const d2 = Math.floor(0.155 * sr);
    for (let i = totalSamples - 1; i >= 0; i--) {
      let s = out[i];
      if (i >= d1) s += out[i - d1] * 0.28;
      if (i >= d2) s += out[i - d2] * 0.14;
      out[i] = Math.tanh(s * 0.92);
    }

    this.cache.set(key, buf);
    return buf;
  }
}
