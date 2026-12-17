// Sound-effect recipes for Pettifog: a wooden courthouse crossed with a game show. Everything here is synthesised
// from scratch (no samples) and deterministic (seeded per name + variant).
import {
  Biquad,
  TAU,
  addInto,
  alloc,
  clamp,
  finish,
  makeRng,
  hashStr,
  modal,
  mtof,
  noiseHit,
  reverb,
  saturate,
  smoothstep,
  thump,
  tone,
  vowelVoice,
  type Rng,
} from './dsp';

export const SFX_NAMES = [
  'tap', 'tick', 'pop', 'whoosh', 'paper', 'stamp', 'gavel', 'drumHit', 'cymbal', 'gasp', 'ooh', 'groan', 'applause',
  'buzzer', 'ding', 'fanfare', 'sadTrombone', 'cardFlip', 'typeClick', 'shutter', 'coin', 'boing', 'stingGuilty',
  'stingFree', 'knock', 'siren', 'wheelTick', 'success', 'error', 'nag', 'scribble', 'heartbeat', 'bell', 'laugh',
  'woosh2', 'confetti',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

interface Recipe {
  /** target peak after normalisation (0.6 - 0.9) */
  peak: number;
  /** number of slightly different renderings (cycled by the engine to avoid machine-gun repetition) */
  variants?: number;
  /** may be a generator: each `yield` is a safe point where a slow device can hand the thread back to the UI */
  make: (sr: number, rnd: Rng, v: number) => Float32Array | Generator<void, Float32Array, void>;
}

// ---------------------------------------------------------------------------------------------------------------------
// Local helpers
// ---------------------------------------------------------------------------------------------------------------------

/** Band-passed noise whose centre sweeps exponentially f0 -> f1, with a sin^2 bump envelope peaking at `pk` (0..1). */
function sweepNoise(
  out: Float32Array,
  sr: number,
  t0: number,
  rnd: Rng,
  o: { dur: number; f0: number; f1: number; q?: number; amp?: number; pk?: number; hp?: number; power?: number },
): void {
  const s0 = Math.floor(t0 * sr);
  const n = Math.min(Math.floor(o.dur * sr), out.length - s0);
  if (n <= 0) return;
  const q = o.q ?? 1.2;
  const bp = new Biquad('bp', sr, o.f0, q);
  const hp = o.hp ? new Biquad('hp', sr, o.hp, 0.7071) : null;
  const pk = o.pk ?? 0.5;
  const amp = o.amp ?? 1;
  const power = o.power ?? 1;
  const ratio = o.f1 / o.f0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 7) === 0) bp.set(o.f0 * Math.pow(ratio, u), q);
    const e = u < pk ? Math.sin((Math.PI / 2) * (u / pk)) : Math.cos((Math.PI / 2) * ((u - pk) / (1 - pk)));
    let x = bp.process(rnd() * 2 - 1);
    if (hp) x = hp.process(x);
    out[s0 + i] += x * amp * Math.pow(e * e, power);
  }
}

type Vowel = 'oo' | 'oh' | 'ah' | 'aw' | 'eh';
const VOWELS: Record<Vowel, [number, number, number]> = {
  oo: [300, 870, 2240],
  oh: [450, 800, 2830],
  ah: [750, 1150, 2600],
  aw: [590, 880, 2540],
  eh: [550, 1840, 2480],
};
const formantsOf = (v: Vowel, shift = 1): Array<[number, number, number]> => [
  [VOWELS[v][0] * shift, 5, 1],
  [VOWELS[v][1] * shift, 7, 0.9],
  [VOWELS[v][2] * shift, 9, 0.55],
];

/** A little crowd: several detuned "voices" sharing a pitch contour, staggered in time. */
function* crowd(
  out: Float32Array,
  sr: number,
  rnd: Rng,
  o: {
    t: number;
    dur: number;
    rel: number;
    att: number;
    f: number;
    ratios: number[];
    vowel: Vowel;
    contour: (u: number) => number; // u = t / dur -> pitch multiplier
    amp: number;
    breath?: number;
    stagger?: number;
    formantShift?: (t: number) => number;
    vibCents?: number;
    wave?: 'sawtooth' | 'square';
  },
): Generator<void, void, void> {
  for (let i = 0; i < o.ratios.length; i++) {
    yield;
    const det = 1 + (rnd() - 0.5) * 0.03;
    const start = o.t + rnd() * (o.stagger ?? 0.05);
    const dur = o.dur * (0.9 + rnd() * 0.2);
    vowelVoice(out, sr, rnd, {
      t: start,
      dur,
      f0: (t) => o.f * o.ratios[i] * det * o.contour(clamp(t / dur, 0, 1)),
      formants: formantsOf(o.vowel, 0.94 + rnd() * 0.12),
      amp: o.amp / Math.sqrt(o.ratios.length),
      a: o.att,
      r: o.rel,
      vibRate: 4.8 + rnd() * 1.6,
      vibCents: o.vibCents ?? 12 + rnd() * 10,
      breath: o.breath ?? 0.06,
      wave: o.wave,
      formantShift: o.formantShift,
    });
  }
}

/** Brass-ish note: detuned saws through a lowpass that blats open. */
function brass(
  out: Float32Array,
  sr: number,
  t: number,
  dur: number,
  midi: number,
  amp: number,
  o: { open?: number; r?: number; bend?: number } = {},
): void {
  const f = mtof(midi);
  const open = o.open ?? 3400;
  tone(out, sr, {
    t,
    dur,
    f: o.bend ? (x) => f * (1 + o.bend! * Math.exp(-x / 0.1)) : f,
    wave: 'sawtooth',
    uni: [-8, 0, 8],
    amp,
    a: 0.022,
    d: 0.09,
    s: 0.82,
    r: o.r ?? 0.12,
    lp: (x) => 520 + (open - 520) * smoothstep(x / 0.08),
    lpQ: 0.9,
    vib: [5.2, 7, 0.18],
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// The recipes
// ---------------------------------------------------------------------------------------------------------------------

export const RECIPES: Record<SfxName, Recipe> = {
  // ---------------------------------------------------------------- UI-scale sounds
  tap: {
    peak: 0.7,
    variants: 3,
    make(sr, rnd, v) {
      const out = alloc(0.16, sr);
      const f = 560 * (1 + (v - 1) * 0.07);
      thump(out, sr, 0, { f0: f * 1.35, f1: f, pTau: 0.006, tau: 0.028 });
      modal(out, sr, 0, [[f * 2.4, 0.35, 0.014], [f * 3.9, 0.18, 0.008]]);
      noiseHit(out, sr, 0, rnd, { tau: 0.004, type: 'bp', f0: 1800, q: 0.9, amp: 0.35 });
      return out;
    },
  },
  tick: {
    peak: 0.6,
    variants: 2,
    make(sr, rnd, v) {
      const out = alloc(0.1, sr);
      const f = 2600 * (1 + v * 0.06);
      noiseHit(out, sr, 0, rnd, { tau: 0.0035, type: 'bp', f0: f * 1.2, q: 3, amp: 0.8 });
      modal(out, sr, 0, [[f, 0.55, 0.005], [f * 1.5, 0.25, 0.003], [900, 0.3, 0.006]]);
      return out;
    },
  },
  pop: {
    peak: 0.75,
    make(sr, rnd) {
      const out = alloc(0.16, sr);
      thump(out, sr, 0, { f0: 280, f1: 1150, pTau: 0.011, tau: 0.032, amp: 1 });
      noiseHit(out, sr, 0, rnd, { tau: 0.002, type: 'lp', f0: 3200, q: 0.7, amp: 0.3 });
      modal(out, sr, 0.004, [[2300, 0.12, 0.015]]);
      return out;
    },
  },
  whoosh: {
    peak: 0.7,
    make(sr, rnd) {
      const out = alloc(0.62, sr);
      sweepNoise(out, sr, 0, rnd, { dur: 0.55, f0: 320, f1: 3400, q: 1.3, pk: 0.55, power: 0.9 });
      sweepNoise(out, sr, 0.05, rnd, { dur: 0.45, f0: 900, f1: 5200, q: 0.8, amp: 0.35, pk: 0.5, hp: 1500 });
      return out;
    },
  },
  woosh2: {
    peak: 0.7,
    make(sr, rnd) {
      const out = alloc(0.42, sr);
      sweepNoise(out, sr, 0, rnd, { dur: 0.34, f0: 4200, f1: 480, q: 1.9, pk: 0.28, power: 0.9 });
      thump(out, sr, 0.1, { f0: 230, f1: 110, pTau: 0.05, tau: 0.06, amp: 0.2 });
      sweepNoise(out, sr, 0.03, rnd, { dur: 0.25, f0: 6500, f1: 2200, q: 0.9, amp: 0.3, pk: 0.3, hp: 2000 });
      return out;
    },
  },
  paper: {
    peak: 0.65,
    variants: 2,
    make(sr, rnd) {
      const dur = 0.6;
      const out = alloc(dur, sr);
      const grains = 54;
      for (let i = 0; i < grains; i++) {
        const u = Math.pow(rnd(), 0.9);
        const t = 0.01 + u * (dur - 0.12);
        // irregular loudness arc: two swells like a crumple-and-smooth
        const arc = 0.35 + 0.65 * Math.abs(Math.sin(u * 5.2 + 0.7));
        const a = (0.15 + 0.85 * rnd() * rnd()) * arc;
        noiseHit(out, sr, t, rnd, { type: 'bp', f0: 2200 + rnd() * 4800, q: 0.8, tau: 0.0015 + rnd() * 0.004, amp: a, dur: 0.02, atk: 0.0003 });
      }
      sweepNoise(out, sr, 0, rnd, { dur: dur - 0.05, f0: 2800, f1: 1900, q: 0.5, amp: 0.1, pk: 0.4, hp: 1200 });
      return out;
    },
  },
  cardFlip: {
    peak: 0.7,
    variants: 2,
    make(sr, rnd, v) {
      const out = alloc(0.2, sr);
      const k = 1 + v * 0.1;
      sweepNoise(out, sr, 0, rnd, { dur: 0.05, f0: 1500 * k, f1: 6000, q: 1.1, pk: 0.3 });
      sweepNoise(out, sr, 0.02, rnd, { dur: 0.035, f0: 5000, f1: 2500, q: 1, amp: 0.4, pk: 0.3 });
      noiseHit(out, sr, 0.055, rnd, { type: 'bp', f0: 3500, q: 1, tau: 0.004, amp: 0.6 });
      modal(out, sr, 0.055, [[260 * k, 0.45, 0.012]]);
      return out;
    },
  },
  typeClick: {
    peak: 0.62,
    variants: 3,
    make(sr, rnd, v) {
      const out = alloc(0.09, sr);
      const k = 1 + (v - 1) * 0.07;
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 2800 * k, q: 2, tau: 0.003, amp: 1 });
      modal(out, sr, 0, [[920 * k, 0.5, 0.007], [1900 * k, 0.3, 0.004]]);
      thump(out, sr, 0, { f0: 170, f1: 120, pTau: 0.01, tau: 0.015, amp: 0.25 });
      return out;
    },
  },
  wheelTick: {
    peak: 0.62,
    variants: 3,
    make(sr, rnd, v) {
      const out = alloc(0.07, sr);
      const k = 1 + (v - 1) * 0.08;
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 3000 * k, q: 4, tau: 0.002, amp: 1 });
      modal(out, sr, 0, [[1650 * k, 0.5, 0.004], [1150 * k, 0.3, 0.005]]);
      return out;
    },
  },
  scribble: {
    peak: 0.55,
    variants: 2,
    make(sr, rnd, v) {
      const out = alloc(0.62, sr);
      const strokes = 7 + v;
      let t = 0.02;
      for (let i = 0; i < strokes; i++) {
        const len = 0.05 + rnd() * 0.035;
        const up = i % 2 === 0;
        sweepNoise(out, sr, t, rnd, {
          dur: len,
          f0: up ? 3000 : 5200,
          f1: up ? 5200 : 3000,
          q: 1,
          amp: 0.6 + rnd() * 0.4,
          pk: 0.5,
          hp: 1800,
          power: 0.7,
        });
        t += len * 0.9 + rnd() * 0.02;
      }
      return out;
    },
  },
  shutter: {
    peak: 0.75,
    make(sr, rnd) {
      const out = alloc(0.24, sr);
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 3200, q: 1.4, tau: 0.006, amp: 1 });
      modal(out, sr, 0, [[1250, 0.6, 0.01], [4400, 0.4, 0.004]]);
      noiseHit(out, sr, 0.058, rnd, { type: 'bp', f0: 2300, q: 1.2, tau: 0.01, amp: 0.8 });
      modal(out, sr, 0.058, [[880, 0.6, 0.012], [3100, 0.3, 0.005]]);
      thump(out, sr, 0.058, { f0: 220, f1: 110, pTau: 0.01, tau: 0.02, amp: 0.3 });
      noiseHit(out, sr, 0.095, rnd, { type: 'hp', f0: 4000, q: 0.7, tau: 0.01, amp: 0.15 });
      return out;
    },
  },

  // ---------------------------------------------------------------- courtroom percussion
  stamp: {
    peak: 0.85,
    make(sr, rnd) {
      const out = alloc(0.5, sr);
      thump(out, sr, 0, { f0: 190, f1: 52, pTau: 0.03, tau: 0.075, amp: 0.8, dur: 0.4 });
      thump(out, sr, 0, { f0: 400, f1: 150, pTau: 0.012, tau: 0.03, amp: 0.4, dur: 0.15 });
      noiseHit(out, sr, 0, rnd, { type: 'lp', f0: 2400, q: 0.7, tau: 0.012, amp: 1.6 });
      noiseHit(out, sr, 0.004, rnd, { type: 'bp', f0: 700, q: 1, tau: 0.03, amp: 0.8, dur: 0.2 });
      modal(out, sr, 0, [[330, 0.5, 0.05], [520, 0.35, 0.03], [880, 0.2, 0.02]]);
      return reverb(out, sr, { rt60: 0.3, mix: 0.1, damp: 0.5 });
    },
  },
  gavel: {
    peak: 0.9,
    make(sr, rnd) {
      // THE sound of the app: crisp wooden crack on top, a hollow sound-block "thunk" underneath, a little room.
      const crack = alloc(1.15, sr);
      noiseHit(crack, sr, 0, rnd, { type: 'hp', f0: 1500, q: 0.7, tau: 0.0016, amp: 1.5, atk: 0.0002 });
      modal(crack, sr, 0, [[1050, 1.0, 0.02], [1670, 0.85, 0.014], [2480, 0.65, 0.01], [3560, 0.45, 0.007], [5200, 0.25, 0.004]], 1.1);
      noiseHit(crack, sr, 0, rnd, { type: 'bp', f0: 2300, q: 0.6, tau: 0.006, amp: 0.9 });
      // the tiny bounce of the head on the block
      modal(crack, sr, 0.088, [[1380, 0.18, 0.012], [2100, 0.14, 0.008], [3300, 0.09, 0.005]]);
      const out = alloc(1.15, sr);
      thump(out, sr, 0, { f0: 250, f1: 105, pTau: 0.018, tau: 0.055, amp: 0.85, dur: 0.4 });
      thump(out, sr, 0, { f0: 115, f1: 60, pTau: 0.03, tau: 0.11, amp: 0.5, dur: 0.6 });
      noiseHit(out, sr, 0.004, rnd, { type: 'lp', f0: 1400, q: 0.7, tau: 0.1, amp: 0.07, dur: 0.6, atk: 0.004 });
      for (let i = 0; i < out.length; i++) out[i] += crack[i];
      saturate(out, 1.5);
      // room: only the bright crack feeds the reverb, so the tail stays clean instead of boomy
      const room = reverb(crack, sr, { rt60: 0.45, mix: 0.1, damp: 0.55, size: 1.1, pre: 0.009, wetOnly: true });
      for (let i = 0; i < out.length; i++) out[i] += room[i];
      return out;
    },
  },
  drumHit: {
    peak: 0.85,
    make(sr, rnd) {
      const out = alloc(0.6, sr);
      thump(out, sr, 0, { f0: 190, f1: 88, pTau: 0.035, tau: 0.12, amp: 1, dur: 0.55 });
      thump(out, sr, 0, { f0: 420, f1: 190, pTau: 0.02, tau: 0.05, amp: 0.6, dur: 0.25 });
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 2600, q: 1.2, tau: 0.006, amp: 0.8 });
      noiseHit(out, sr, 0, rnd, { type: 'lp', f0: 500, q: 0.7, tau: 0.05, amp: 0.25 });
      return out;
    },
  },
  cymbal: {
    peak: 0.7,
    *make(sr, rnd) {
      const dur = 2.4;
      const out = alloc(dur, sr);
      const ratios = [1, 1.47, 1.82, 2.28, 2.84, 3.53, 4.4, 5.7, 7.3, 9.4, 12.1, 15.7];
      const parts: Array<[number, number, number]> = ratios.map((r) => {
        const f = 560 * r * (1 + (rnd() - 0.5) * 0.04);
        return [f, 0.35 + rnd() * 0.5, clamp(1.9 * Math.pow(900 / f, 0.5), 0.25, 1.7)];
      });
      for (let i = 0; i < parts.length; i += 3) {
        yield;
        modal(out, sr, 0, parts.slice(i, i + 3), 0.5);
      }
      yield;
      noiseHit(out, sr, 0, rnd, { type: 'hp', f0: 3000, q: 0.7, tau: 0.03, amp: 1.0, atk: 0.0006 });
      noiseHit(out, sr, 0, rnd, { type: 'hp', f0: 5500, q: 0.7, tau: 0.38, amp: 0.55, dur: 2.2, atk: 0.001 });
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 9500, q: 0.6, tau: 0.8, amp: 0.3, dur: 2.2, atk: 0.001 });
      return out;
    },
  },
  knock: {
    peak: 0.85,
    make(sr, rnd) {
      const out = alloc(1.0, sr);
      const times = [0, 0.23, 0.44];
      const amps = [0.95, 1, 0.85];
      times.forEach((t, i) => {
        const k = 1 + (rnd() - 0.5) * 0.06;
        thump(out, sr, t, { f0: 210 * k, f1: 120 * k, pTau: 0.012, tau: 0.028, amp: amps[i] });
        thump(out, sr, t, { f0: 120 * k, f1: 85 * k, pTau: 0.02, tau: 0.07, amp: 0.7 * amps[i], dur: 0.3 });
        noiseHit(out, sr, t, rnd, { type: 'lp', f0: 1200, q: 0.7, tau: 0.006, amp: 0.6 * amps[i] });
        modal(out, sr, t, [[460 * k, 0.55 * amps[i], 0.03], [790 * k, 0.3 * amps[i], 0.018], [1250 * k, 0.12 * amps[i], 0.01]]);
      });
      return reverb(out, sr, { rt60: 0.35, mix: 0.12, damp: 0.5 });
    },
  },
  heartbeat: {
    peak: 0.85,
    make(sr, rnd) {
      const out = alloc(0.75, sr);
      const beat = (t: number, a: number, k: number) => {
        thump(out, sr, t, { f0: 95 * k, f1: 52 * k, pTau: 0.02, tau: 0.055, amp: a, dur: 0.3 });
        thump(out, sr, t, { f0: 190 * k, f1: 105 * k, pTau: 0.015, tau: 0.04, amp: 0.85 * a, dur: 0.2 });
        noiseHit(out, sr, t, rnd, { type: 'lp', f0: 300, q: 0.7, tau: 0.02, amp: 0.15 * a });
      };
      beat(0, 1, 1);
      beat(0.21, 0.75, 1.1);
      return out;
    },
  },

  // ---------------------------------------------------------------- crowd
  gasp: {
    peak: 0.72,
    *make(sr, rnd) {
      const out = alloc(0.95, sr);
      // the sharp intake of breath
      sweepNoise(out, sr, 0, rnd, { dur: 0.45, f0: 900, f1: 2700, q: 1.1, amp: 0.9, pk: 0.4, power: 0.8 });
      sweepNoise(out, sr, 0.02, rnd, { dur: 0.4, f0: 3000, f1: 5200, q: 0.8, amp: 0.25, pk: 0.4, hp: 2000 });
      // a few voices going "ah!"
      yield* crowd(out, sr, rnd, {
        t: 0.06,
        dur: 0.2,
        rel: 0.32,
        att: 0.05,
        f: 250,
        ratios: [1, 1.26, 1.5, 0.84, 2.0],
        vowel: 'ah',
        contour: (u) => 0.82 + 0.3 * smoothstep(u * 2.2),
        amp: 1.1,
        breath: 0.4,
        stagger: 0.08,
        vibCents: 6,
      });
      return out;
    },
  },
  ooh: {
    peak: 0.62,
    *make(sr, rnd) {
      const out = alloc(2.1, sr);
      yield* crowd(out, sr, rnd, {
        t: 0,
        dur: 1.15,
        rel: 0.55,
        att: 0.14,
        f: 262,
        ratios: [1, 1.26, 1.5, 2.0, 0.75, 1.0],
        vowel: 'oo',
        contour: (u) => 1 + 0.07 * Math.sin(Math.PI * Math.min(1, u * 5)) - 0.3 * smoothstep((u - 0.1) / 0.9),
        amp: 1.4,
        breath: 0.07,
        stagger: 0.11,
        formantShift: (t) => 1 + 0.18 * smoothstep(t / 0.5),
      });
      sweepNoise(out, sr, 0.0, rnd, { dur: 0.9, f0: 1400, f1: 900, q: 0.7, amp: 0.05, pk: 0.4 });
      return out;
    },
  },
  groan: {
    peak: 0.62,
    *make(sr, rnd) {
      const out = alloc(2.2, sr);
      yield* crowd(out, sr, rnd, {
        t: 0,
        dur: 1.3,
        rel: 0.5,
        att: 0.18,
        f: 235,
        ratios: [1, 1.19, 1.5, 0.75, 1.0, 1.78],
        vowel: 'aw',
        contour: (u) => 1 + 0.1 * Math.sin(Math.PI * Math.min(1, u * 3)) - 0.38 * smoothstep((u - 0.2) / 0.8),
        amp: 1.4,
        breath: 0.06,
        stagger: 0.14,
        formantShift: (t) => 1 - 0.2 * smoothstep(t / 1.2),
      });
      return out;
    },
  },
  applause: {
    peak: 0.75,
    *make(sr, rnd) {
      const dur = 2.8;
      const out = alloc(dur, sr);
      // library of claps
      const kernels: Float32Array[] = [];
      for (let k = 0; k < 40; k++) {
        const kb = alloc(0.016, sr);
        noiseHit(kb, sr, 0, rnd, { type: 'bp', f0: 1000 + rnd() * 3400, q: 0.8 + rnd() * 0.8, tau: 0.0012 + rnd() * 0.0028, amp: 1, dur: 0.015, atk: 0.0002 });
        kernels.push(kb);
      }
      const envAt = (t: number) => {
        const swell = smoothstep(t / 0.5);
        const fall = t < 1.55 ? 1 : Math.exp(-(t - 1.55) / 0.5);
        const flutter = 0.85 + 0.15 * Math.sin(t * 11.3) * Math.sin(t * 4.1 + 1);
        return swell * fall * flutter;
      };
      const peakRate = 520;
      for (let i = 0; i < out.length; i++) {
        if ((i & 8191) === 0) yield;
        const t = i / sr;
        const e = envAt(t);
        if (rnd() < (peakRate * e) / sr) {
          const kb = kernels[(rnd() * kernels.length) | 0];
          const g = 0.2 + 0.8 * rnd() * rnd();
          const n = Math.min(kb.length, out.length - i);
          for (let j = 0; j < n; j++) out[i + j] += kb[j] * g;
        }
      }
      // the roar underneath
      const roar = new Biquad('bp', sr, 1700, 0.55);
      const roar2 = new Biquad('lp', sr, 5200, 0.7071);
      for (let i = 0; i < out.length; i++) {
        if ((i & 8191) === 0) yield;
        out[i] += roar2.process(roar.process(rnd() * 2 - 1)) * envAt(i / sr) * 0.45;
      }
      return out;
    },
  },
  laugh: {
    peak: 0.7,
    *make(sr, rnd) {
      const out = alloc(1.1, sr);
      const has = [0, 0.135, 0.265, 0.385, 0.49, 0.585];
      const hAmp = [1, 0.95, 0.85, 0.72, 0.58, 0.42];
      const voicesBase = [0.94, 1, 1.075, 1.19];
      for (const vr of voicesBase) {
        yield;
        const jitter = (rnd() - 0.5) * 0.02;
        has.forEach((t0, k) => {
          const t = t0 + jitter + (rnd() - 0.5) * 0.012;
          const P = 380 * vr * Math.pow(0.975, k);
          noiseHit(out, sr, Math.max(0, t - 0.012), rnd, { type: 'bp', f0: 2800, q: 0.7, tau: 0.018, amp: 0.1 * hAmp[k], dur: 0.05, atk: 0.004 });
          vowelVoice(out, sr, rnd, {
            t,
            dur: 0.07,
            f0: (x) => P * (1.06 - 0.2 * smoothstep(x / 0.085)),
            formants: [[820, 5, 1], [1250, 7, 0.9], [2700, 9, 0.5]],
            amp: 0.9 * hAmp[k],
            a: 0.01,
            r: 0.045,
            vibRate: 6,
            vibCents: 8,
            breath: 0.2,
          });
        });
      }
      return out;
    },
  },

  // ---------------------------------------------------------------- game-show furniture
  buzzer: {
    peak: 0.8,
    make(sr) {
      const dur = 0.66;
      const out = alloc(dur + 0.1, sr);
      const f = (t: number) => (t < dur - 0.11 ? 150 : 150 * (1 - 0.4 * (clamp((t - (dur - 0.11)) / 0.11, 0, 1))));
      tone(out, sr, { t: 0, dur, f, wave: 'sawtooth', uni: [-12, 0, 12], amp: 0.55, a: 0.006, d: 0.02, s: 1, r: 0.05, lp: 1900, lpQ: 1.1, trem: [41, 0.35] });
      tone(out, sr, { t: 0, dur, f: (t) => f(t) * 0.5, wave: 'square', amp: 0.42, a: 0.006, d: 0.02, s: 1, r: 0.05, lp: 700, trem: [41, 0.3] });
      return out;
    },
  },
  ding: {
    peak: 0.58,
    make(sr, rnd) {
      const out = alloc(1.9, sr);
      const f = 1318.5;
      modal(out, sr, 0, [[f, 1, 0.9], [f * 2.0, 0.45, 0.55], [f * 2.76, 0.35, 0.38], [f * 4.07, 0.18, 0.22], [f * 5.4, 0.12, 0.12], [f * 8.93, 0.06, 0.06]]);
      noiseHit(out, sr, 0, rnd, { type: 'hp', f0: 5000, q: 0.7, tau: 0.002, amp: 0.25 });
      return reverb(out, sr, { rt60: 0.7, mix: 0.12, damp: 0.3 });
    },
  },
  bell: {
    peak: 0.62,
    make(sr, rnd) {
      const out = alloc(1.7, sr);
      const f = 2350;
      modal(out, sr, 0, [[f, 1, 0.65], [f * 1.0025, 0.6, 0.65], [f * 1.52, 0.25, 0.4], [f * 2.76, 0.5, 0.35], [f * 5.4, 0.28, 0.18], [f * 8.93, 0.12, 0.08]]);
      noiseHit(out, sr, 0, rnd, { type: 'hp', f0: 4000, q: 0.7, tau: 0.002, amp: 0.45 });
      thump(out, sr, 0, { f0: 800, f1: 600, pTau: 0.01, tau: 0.01, amp: 0.15, dur: 0.05 });
      return reverb(out, sr, { rt60: 0.5, mix: 0.1, damp: 0.3 });
    },
  },
  success: {
    peak: 0.5,
    make(sr) {
      const out = alloc(1.1, sr);
      const note = (t: number, f: number, tau: number, a: number) =>
        modal(out, sr, t, [[f, a, tau], [f * 2, 0.32 * a, tau * 0.5], [f * 3, 0.12 * a, tau * 0.3], [f * 4.01, 0.08 * a, tau * 0.25]]);
      note(0, 523.25, 0.2, 0.8);
      note(0.11, 783.99, 0.5, 1);
      modal(out, sr, 0.11, [[3136, 0.12, 0.12]]);
      return reverb(out, sr, { rt60: 0.45, mix: 0.12 });
    },
  },
  error: {
    peak: 0.8,
    make(sr, rnd) {
      const out = alloc(0.6, sr);
      const bonk = (t: number, f: number, a: number) => {
        thump(out, sr, t, { f0: f * 1.28, f1: f, pTau: 0.07, tau: 0.07, amp: a, wave: 'triangle', dur: 0.3 });
        modal(out, sr, t, [[f * 2.3, 0.3 * a, 0.03], [f * 3.6, 0.12 * a, 0.015]]);
        noiseHit(out, sr, t, rnd, { type: 'lp', f0: 1500, q: 0.7, tau: 0.005, amp: 0.3 * a });
      };
      bonk(0, 200, 1);
      bonk(0.15, 152, 1);
      return out;
    },
  },
  nag: {
    peak: 0.7,
    make(sr) {
      const out = alloc(0.62, sr);
      const f1 = 987.77;
      const f2 = 1318.51;
      thump(out, sr, 0, { f0: f1 * 0.88, f1, pTau: 0.012, tau: 0.075, amp: 0.9, dur: 0.3 });
      modal(out, sr, 0, [[f1 * 2, 0.28, 0.05], [f1 * 3, 0.1, 0.03]]);
      thump(out, sr, 0.1, { f0: f2 * 0.88, f1: f2, pTau: 0.012, tau: 0.16, amp: 1, dur: 0.5 });
      modal(out, sr, 0.1, [[f2 * 2, 0.3, 0.1], [f2 * 3, 0.1, 0.05], [f2 * 4.02, 0.06, 0.04]]);
      return out;
    },
  },
  coin: {
    peak: 0.7,
    make(sr, rnd) {
      const dur = 1.15;
      const ring = alloc(dur, sr);
      modal(ring, sr, 0, [[2637, 1, 0.5], [3520, 0.55, 0.32], [6260, 0.35, 0.18], [7900, 0.18, 0.1], [2652, 0.5, 0.45]]);
      const out = alloc(dur, sr);
      // spinning coin: wobble accelerates as it settles
      let phi = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        const rate = 12 + 95 * Math.pow(Math.min(t / 1.0, 1), 2.4);
        phi += (TAU * rate) / sr;
        const depth = smoothstep((t - 0.05) / 0.2) * 0.55;
        out[i] = ring[i] * (1 - depth * 0.5 * (1 - Math.cos(phi)));
      }
      noiseHit(out, sr, 0, rnd, { type: 'hp', f0: 4500, q: 0.7, tau: 0.003, amp: 0.4 });
      thump(out, sr, 0, { f0: 600, f1: 420, pTau: 0.01, tau: 0.01, amp: 0.2, dur: 0.05 });
      modal(out, sr, 1.0, [[3100, 0.25, 0.02]]);
      return out;
    },
  },
  boing: {
    peak: 0.5,
    make(sr) {
      const dur = 0.62;
      const out = alloc(dur + 0.15, sr);
      const f = (t: number) => 230 * Math.pow(2, 0.85 * Math.exp(-t / 0.26) * Math.sin(TAU * 8.5 * t + 0.6));
      const shape = (t: number) => Math.exp(-t / 0.32);
      tone(out, sr, { t: 0, dur, f, wave: 'triangle', uni: [-6, 6], amp: 0.8, a: 0.004, d: 0.3, s: 1, r: 0.1, lp: 3200, shape });
      tone(out, sr, { t: 0, dur, f: (t) => f(t) * 2.01, wave: 'sine', amp: 0.3, a: 0.004, d: 0.3, s: 1, r: 0.1, shape });
      return out;
    },
  },
  siren: {
    peak: 0.55,
    make(sr) {
      const whoop = 0.46;
      const dur = whoop * 2;
      const out = alloc(dur + 0.08, sr);
      const f = (t: number) => {
        const u = (t % whoop) / whoop;
        return 520 * Math.pow(3, Math.pow(u, 1.4));
      };
      const shape = (t: number) => {
        const u = (t % whoop) / whoop;
        return 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.5);
      };
      tone(out, sr, { t: 0, dur, f, wave: 'sawtooth', uni: [-4, 4], amp: 0.6, a: 0.01, d: 0.05, s: 1, r: 0.06, lp: 2800, lpQ: 0.8, shape });
      tone(out, sr, { t: 0, dur, f: (t) => f(t) * 0.5, wave: 'sine', amp: 0.25, a: 0.01, d: 0.05, s: 1, r: 0.06, shape });
      return out;
    },
  },

  // ---------------------------------------------------------------- brass & stings
  fanfare: {
    peak: 0.82,
    *make(sr, rnd) {
      const out = alloc(3.1, sr);
      // da-da-da-DAAA da-DAAAAH
      const seq: Array<[number, number, number]> = [
        [0.0, 0.1, 67],
        [0.12, 0.1, 67],
        [0.24, 0.1, 67],
        [0.36, 0.2, 72],
        [0.6, 0.1, 67],
        [0.72, 0.14, 76],
      ];
      for (const [t, d, m] of seq) {
        yield;
        brass(out, sr, t, d, m, 0.5, { r: 0.05 });
        brass(out, sr, t, d, m - 12, 0.25, { r: 0.05, open: 2000 });
      }
      const T = 0.9;
      for (const [i, m] of [60, 67, 72, 76, 79].entries()) {
        yield;
        brass(out, sr, T, 1.1, m, i === 0 ? 0.4 : 0.34, { r: 0.45, bend: 0.025 });
      }
      yield;
      brass(out, sr, T, 1.1, 48, 0.4, { r: 0.45, open: 1800 });
      thump(out, sr, T, { f0: 125, f1: 68, pTau: 0.04, tau: 0.3, amp: 0.7, dur: 1.2 });
      noiseHit(out, sr, T, rnd, { type: 'hp', f0: 4500, q: 0.7, tau: 0.7, amp: 0.1, dur: 1.8, atk: 0.01 });
      return reverb(out, sr, { rt60: 0.9, mix: 0.2, damp: 0.4 });
    },
  },
  sadTrombone: {
    peak: 0.8,
    *make(sr) {
      const out = alloc(2.9, sr);
      const wah = (t: number, dur: number, m: number) => {
        const f0 = mtof(m);
        tone(out, sr, {
          t,
          dur,
          f: f0,
          wave: 'sawtooth',
          uni: [-7, 6],
          amp: 0.55,
          a: 0.04,
          d: 0.06,
          s: 0.85,
          r: 0.07,
          lp: (x) => 330 + 1900 * Math.pow(Math.sin(Math.PI * clamp(x / (dur + 0.05), 0, 1)), 2),
          lpQ: 2.4,
        });
      };
      wah(0.0, 0.34, 58);
      yield;
      wah(0.42, 0.34, 57);
      yield;
      wah(0.84, 0.34, 56);
      yield;
      // the long sad one
      const f0 = mtof(55);
      tone(out, sr, {
        t: 1.28,
        dur: 1.05,
        f: (x) => f0 * (1 - 0.07 * smoothstep((x - 0.5) / 0.55)),
        wave: 'sawtooth',
        uni: [-7, 6],
        amp: 0.55,
        a: 0.05,
        d: 0.1,
        s: 0.85,
        r: 0.25,
        lp: (x) => 380 + 1250 * smoothstep(x / 0.28) * (1 - 0.65 * smoothstep((x - 0.55) / 0.5)),
        lpQ: 2.2,
        vib: [5.3, 30, 0.3],
      });
      return reverb(out, sr, { rt60: 0.5, mix: 0.1 });
    },
  },
  stingGuilty: {
    peak: 0.9,
    *make(sr, rnd) {
      const out = alloc(1.9, sr);
      thump(out, sr, 0, { f0: 112, f1: 62, pTau: 0.05, tau: 0.45, amp: 0.9, dur: 1.2 });
      noiseHit(out, sr, 0, rnd, { type: 'lp', f0: 400, q: 0.7, tau: 0.04, amp: 0.5 });
      const chord = [48, 51, 54, 60];
      for (const [i, m] of chord.entries()) {
        yield;
        const f0 = mtof(m);
        tone(out, sr, {
          t: 0.02,
          dur: 0.9,
          f: (x) => f0 * (1 + 0.04 * Math.exp(-x / 0.14) - 0.025 * smoothstep((x - 0.5) / 0.5)),
          wave: 'sawtooth',
          uni: [-9, 0, 9],
          amp: i === 3 ? 0.2 : 0.3,
          a: 0.06,
          d: 0.15,
          s: 0.85,
          r: 0.4,
          lp: (x) => 260 + 1500 * smoothstep(x / 0.28) * (1 - 0.55 * smoothstep((x - 0.7) / 0.5)),
          lpQ: 1.2,
        });
      }
      tone(out, sr, { t: 0.02, dur: 0.9, f: mtof(36), wave: 'sine', amp: 0.5, a: 0.04, d: 0.1, s: 0.9, r: 0.4 });
      tone(out, sr, { t: 0.02, dur: 0.9, f: mtof(36) * 2, wave: 'triangle', amp: 0.25, a: 0.04, d: 0.1, s: 0.9, r: 0.4 });
      return reverb(out, sr, { rt60: 1.1, mix: 0.25, damp: 0.5 });
    },
  },
  stingFree: {
    peak: 0.7,
    *make(sr, rnd) {
      const out = alloc(1.9, sr);
      for (const [i, m] of [72, 76, 79].entries()) brass(out, sr, i * 0.07, 0.07, m, 0.4, { r: 0.04, open: 4200 });
      const T = 0.23;
      for (const m of [60, 72, 76, 79, 84]) {
        yield;
        brass(out, sr, T, 0.65, m, 0.3, { r: 0.4, open: 5000 });
      }
      modal(out, sr, T, [[2093, 0.5, 0.6], [4186, 0.18, 0.3], [5587, 0.1, 0.2], [6272, 0.1, 0.15]]);
      noiseHit(out, sr, T, rnd, { type: 'hp', f0: 6000, q: 0.7, tau: 0.25, amp: 0.1, dur: 0.9 });
      thump(out, sr, T, { f0: 150, f1: 80, pTau: 0.03, tau: 0.15, amp: 0.5, dur: 0.6 });
      return reverb(out, sr, { rt60: 0.9, mix: 0.2, damp: 0.35 });
    },
  },
  confetti: {
    peak: 0.8,
    make(sr, rnd) {
      const out = alloc(1.6, sr);
      thump(out, sr, 0, { f0: 150, f1: 60, pTau: 0.02, tau: 0.05, amp: 1, dur: 0.3 });
      noiseHit(out, sr, 0, rnd, { type: 'lp', f0: 3500, q: 0.7, tau: 0.012, amp: 1.2 });
      noiseHit(out, sr, 0, rnd, { type: 'bp', f0: 1800, q: 0.7, tau: 0.06, amp: 0.7 });
      noiseHit(out, sr, 0.02, rnd, { type: 'hp', f0: 2500, q: 0.7, tau: 0.25, amp: 0.4, dur: 1.2, atk: 0.012 });
      for (let i = 0; i < 40; i++) {
        const t = 0.04 + 1.2 * Math.pow(rnd(), 1.8);
        const f = 3500 + rnd() * 5500;
        modal(out, sr, t, [[f, (0.1 + 0.3 * rnd()) * (1 - t / 1.6), 0.006 + rnd() * 0.025]]);
      }
      return reverb(out, sr, { rt60: 0.5, mix: 0.14 });
    },
  },
};

// ---------------------------------------------------------------------------------------------------------------------

export function sfxVariants(name: SfxName): number {
  return RECIPES[name].variants ?? 1;
}

/** Render one sound effect. Deterministic for a given (name, sampleRate, variant). */
export function renderSfx(name: SfxName, sampleRate: number, variant = 0): Float32Array {
  const r = RECIPES[name];
  const v = variant % (r.variants ?? 1);
  const rnd = makeRng(hashStr(`sfx:${name}:${v}`));
  const made = r.make(sampleRate, rnd, v);
  let buf: Float32Array;
  if (made instanceof Float32Array) buf = made;
  else {
    let step = made.next();
    while (!step.done) step = made.next();
    buf = step.value;
  }
  return finish(buf, sampleRate, r.peak, { fadeOut: Math.min(0.02, buf.length / sampleRate / 6) });
}

/** Same as renderSfx, but as a stepper: call .next() repeatedly (yielding the thread in between); returns the buffer when done. */
export function* renderSfxSteps(name: SfxName, sampleRate: number, variant = 0): Generator<void, Float32Array, void> {
  const r = RECIPES[name];
  const v = variant % (r.variants ?? 1);
  const rnd = makeRng(hashStr(`sfx:${name}:${v}`));
  const made = r.make(sampleRate, rnd, v);
  const buf = made instanceof Float32Array ? made : yield* made;
  return finish(buf, sampleRate, r.peak, { fadeOut: Math.min(0.02, buf.length / sampleRate / 6) });
}

// ---------------------------------------------------------------------------------------------------------------------
// Drum roll
// ---------------------------------------------------------------------------------------------------------------------

function snareKernel(sr: number, rnd: Rng, accent: boolean): Float32Array {
  const k = alloc(accent ? 0.32 : 0.12, sr);
  thump(k, sr, 0, { f0: 250 + rnd() * 30, f1: 175, pTau: 0.01, tau: accent ? 0.05 : 0.026, amp: 0.55, dur: accent ? 0.2 : 0.1 });
  noiseHit(k, sr, 0, rnd, { type: 'bp', f0: 3000 + rnd() * 600, q: 0.6, tau: accent ? 0.09 : 0.03, amp: 1, atk: 0.0003 });
  noiseHit(k, sr, 0, rnd, { type: 'hp', f0: 6500, q: 0.7, tau: accent ? 0.07 : 0.02, amp: 0.3 });
  return k;
}

/** Stepper version of renderRoll (yields every few hits so a slow device can stay responsive). */
export function* renderRollSteps(durationMs: number, sampleRate: number): Generator<void, Float32Array, void> {
  const sr = sampleRate;
  const dur = Math.max(0.4, durationMs / 1000);
  const rnd = makeRng(hashStr(`roll:${Math.round(durationMs)}`));
  const out = alloc(dur + 0.4, sr);
  const kernels = [0, 1, 2, 3].map(() => snareKernel(sr, rnd, false));
  const accent = snareKernel(sr, rnd, true);
  yield;
  let t = 0;
  let k = 0;
  while (t < dur - 0.045) {
    const u = t / dur;
    const rate = 8 * Math.pow(5, Math.pow(u, 1.15));
    const g = (0.1 + 0.9 * Math.pow(u, 1.5)) * (k % 2 === 0 ? 1 : 0.86) * (0.88 + 0.24 * rnd());
    addInto(out, kernels[(rnd() * kernels.length) | 0], t, sr, g);
    t += (1 / rate) * (0.94 + 0.12 * rnd());
    k++;
    if (k % 10 === 0) yield;
  }
  addInto(out, accent, Math.max(0, dur - 0.02), sr, 1.7);
  return finish(out, sr, 0.8, { fadeOut: 0.05 });
}

/** Snare roll that accelerates ~8 Hz -> ~40 Hz and crescendos, ending on an accent at `durationMs`. */
export function renderRoll(durationMs: number, sampleRate: number): Float32Array {
  const g = renderRollSteps(durationMs, sampleRate);
  let st = g.next();
  while (!st.done) st = g.next();
  return st.value;
}

// ---------------------------------------------------------------------------------------------------------------------
// Speech blips (Animal-Crossing style)
// ---------------------------------------------------------------------------------------------------------------------

const BLIP_PATTERN = [0, 0.55, -0.25, 0.9, -0.6, 0.3, -0.9, 0.6, -0.1, 0.75, -0.45, 0.2];
/** Gentle deterministic pitch pattern in -1..1 for a character index. */
export function blipPattern(charIndex: number): number {
  const n = BLIP_PATTERN.length;
  return BLIP_PATTERN[((Math.floor(charIndex) % n) + n) % n];
}
/** Quantise a pattern value to one of 5 steps (-1, -0.5, 0, 0.5, 1) so blips can be cached per voice. */
export function blipStep(p: number): number {
  return Math.round(clamp(p, -1, 1) * 2) / 2;
}

export interface BlipVoice {
  pitch: number;
  timbre: 'square' | 'sine' | 'triangle' | 'sawtooth';
  rate: number;
  wobble: number;
}

export function blipKey(voice: BlipVoice, step: number): string {
  return `${Math.round(voice.pitch)}|${voice.timbre}|${Math.round(voice.wobble * 100)}|${Math.round(voice.rate)}|${step}`;
}

/** One short pitched blip (35-60 ms). `step` is in -1..1 (use blipStep(blipPattern(i)) when caching). */
export function renderBlip(voice: BlipVoice, step: number, sampleRate: number): Float32Array {
  const sr = sampleRate;
  const f = voice.pitch * (1 + step * voice.wobble * 0.7);
  const dur = clamp(0.8 / Math.max(6, voice.rate), 0.035, 0.06);
  const n = Math.max(8, Math.floor(dur * sr));
  const out = new Float32Array(n);
  const wave = voice.timbre;
  const lpF = wave === 'sine' ? 0 : wave === 'triangle' ? clamp(f * 10, 2000, 4500) : clamp(f * 7, 1100, 3300);
  const lp = lpF ? new Biquad('lp', sr, lpF, 0.7071) : null;
  const low = f < 260;
  // blip pitch shape: a tiny chirp down into the note, like a talking "bup"
  const tau = dur * 0.42;
  const atk = Math.floor(0.003 * sr);
  let ph = 0;
  let ph2 = 0;
  let ph3 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const fi = f * (1 + 0.05 * Math.exp(-t / 0.012));
    ph += fi / sr;
    ph2 += (fi * 2) / sr;
    ph3 += (fi * 3) / sr;
    if (ph >= 1) ph -= 1;
    if (ph2 >= 1) ph2 -= 1;
    if (ph3 >= 1) ph3 -= 1;
    let x: number;
    const dt = fi / sr;
    switch (wave) {
      case 'sine':
        x = Math.sin(TAU * ph);
        break;
      case 'triangle':
        x = 4 * Math.abs(ph - 0.5) - 1;
        break;
      case 'sawtooth': {
        const bl = ph < dt ? (ph / dt) * 2 - (ph / dt) * (ph / dt) - 1 : ph > 1 - dt ? ((ph - 1) / dt) * ((ph - 1) / dt) + 2 * ((ph - 1) / dt) + 1 : 0;
        x = 2 * ph - 1 - bl;
        break;
      }
      default: {
        const p2 = ph + 0.5 >= 1 ? ph - 0.5 : ph + 0.5;
        const b1 = ph < dt ? (ph / dt) * 2 - (ph / dt) * (ph / dt) - 1 : ph > 1 - dt ? ((ph - 1) / dt) * ((ph - 1) / dt) + 2 * ((ph - 1) / dt) + 1 : 0;
        const b2 = p2 < dt ? (p2 / dt) * 2 - (p2 / dt) * (p2 / dt) - 1 : p2 > 1 - dt ? ((p2 - 1) / dt) * ((p2 - 1) / dt) + 2 * ((p2 - 1) / dt) + 1 : 0;
        x = (ph < 0.5 ? 1 : -1) + b1 - b2;
      }
    }
    if (low) {
      // low voices vanish on phone speakers: borrow some upper harmonics (the ear still hears the fundamental)
      if (wave === 'sine' || wave === 'triangle') x += 0.55 * Math.sin(TAU * ph2) + 0.3 * Math.sin(TAU * ph3);
      else x += 0.25 * Math.sin(TAU * ph2);
    }
    if (lp) x = lp.process(x);
    const env = (i < atk ? i / atk : 1) * Math.exp(-t / tau);
    out[i] = x * env;
  }
  const fade = Math.min(n, Math.floor(0.005 * sr));
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return finish(out, sr, 0.3, { fadeOut: 0.004 });
}

