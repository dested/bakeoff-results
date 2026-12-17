// Fart synthesis. A fart is a flapping valve: an irregular train of pressure pulses, each
// one kicking a short, lossy, wobbly resonance, with turbulent noise riding on the pulses.
// The irregularity (per-flap jitter, weak flaps, moving resonance) is what makes it a fart
// rather than a synth buzz.
import { TAU, Biquad, curve, wander, clamp, bell, blip, midiHz } from './dsp.js';

const DEFAULTS = {
  at: 0,
  jitter: 0.09,      // random period change per flap
  wobble: 0.1,       // slow random pitch drift
  wobRate: 9,
  shimmer: 0.45,     // random strength per flap
  sputter: 0,        // probability (or curve) of a flap nearly failing
  open: [0.22, 0.5], // fraction of each period the valve is open
  noise: 0.35,
  noiseCut: 2600,
  res: [[320, 3, 1], [760, 3.5, 0.7], [1500, 3, 0.25]], // [Hz, Q, gain, mulStart, mulEnd]
  resJit: 0.16,
  direct: 0.5,
  drive: 2.2,
  gate: 0.6,          // how completely each flap slaps shut and damps the ringing
  flutter: [27, 0.42],  // [Hz, depth] the rough "brrr" beating on top of the flaps
  lp: 4800,
  gain: 1,
  amp: [[0, 0], [0.04, 1], [0.8, 0.8], [1, 0]],
};

/** Mix one stretch of flapping into `out`. `f` and `amp` are curves over 0..1 of `dur`. */
export function flap(out, sr, rng, options) {
  const o = { ...DEFAULTS, ...options };
  const start = Math.round(o.at * sr);
  const n = Math.min(Math.round(o.dur * sr), out.length - start);
  const fc = curve(o.f);
  const ac = curve(o.amp);
  const sc = curve(o.sputter);
  const wobble = wander(rng, o.wobRate, o.dur + 1);
  const trem = wander(rng, o.wobRate * 2.7, o.dur + 1);
  const bands = o.res.map(() => new Biquad());
  const noiseLp = new Biquad().lp(o.noiseCut, 0.8, sr);
  const outLp = new Biquad().lp(o.lp, 0.7, sr);
  let phase = 1;
  let jit = 0;
  let strength = 1;
  let open = o.open[0];
  let prev = 0;
  let lowz = 0;
  const norm = Math.tanh(o.drive);
  let fl = rng();
  let slap = 1;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const ts = i / sr;
    const hz = clamp(fc(t) * (1 + o.wobble * wobble(ts)) * (1 + jit), 8, 1400);
    phase += hz / sr;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      jit = (rng() * 2 - 1) * o.jitter;
      strength = 1 - rng() * o.shimmer;
      if (rng() < sc(t)) strength *= 0.08;
      open = o.open[0] + rng() * (o.open[1] - o.open[0]);
      const rj = 1 + (rng() * 2 - 1) * o.resJit;
      for (let k = 0; k < bands.length; k++) {
        const [rf, q, , m0 = 1, m1 = 1] = o.res[k];
        bands[k].bp(rf * (m0 + (m1 - m0) * t) * rj, q, sr);
      }
    }
    // valve: swells open, snaps shut (the snap is where the buzz lives)
    let p = 0;
    if (phase < open) {
      const x = phase / open;
      p = 6.75 * x * x * (1 - x);
    }
    const pulse = p * strength;
    const air = noiseLp.run(rng() * 2 - 1) * (0.15 + pulse) * o.noise;
    const snap = (pulse - prev) * Math.min(14, sr / hz / 12);
    prev = pulse;
    const src = pulse - open * 0.56 * strength + snap * 0.5 + air;
    lowz += 0.12 * (src - lowz);
    let y = lowz * o.direct;
    for (let k = 0; k < bands.length; k++) y += bands[k].run(src) * o.res[k][2] * 1.6;
    y = Math.tanh(y * o.drive) / norm;
    fl += (o.flutter[0] * (1 + 0.3 * trem(ts))) / sr;
    const beat = 1 - o.flutter[1] * (0.5 - 0.5 * Math.cos(TAU * fl));
    const closed = phase - open - 0.12;
    slap += 0.25 * ((closed > 0 ? Math.exp(-closed * 6) : 1) - slap);
    y *= 1 - o.gate + o.gate * slap;
    const env = ac(t) * beat * (1 + 0.22 * trem(ts)) * Math.min(1, ts / 0.004, (n - i) / sr / 0.008);
    out[start + i] += outLp.run(y) * env * o.gain;
  }
  return out;
}

const mul = (points, k) => points.map(([t, v]) => [t, v * k]);

// ---- variants -------------------------------------------------------------

const SMALL = [
  { dur: 0.34, f: [[0, 120], [0.25, 175], [1, 235]], res: [[380, 4, 1], [900, 4, 0.7], [1700, 3, 0.25]] },
  { dur: 0.42, f: [[0, 190], [0.6, 120], [1, 85]], sputter: [[0, 0], [0.65, 0], [1, 0.4]] },
  { dur: 0.46, f: [[0, 140], [0.3, 200], [0.55, 95], [0.62, 180], [1, 150]], amp: [[0, 0], [0.05, 1], [0.45, 0.8], [0.53, 0.05], [0.6, 1], [0.85, 0.7], [1, 0]] },
  { dur: 0.3, f: [[0, 95], [0.5, 150], [1, 280]], res: [[300, 4, 1], [1000, 4, 0.8], [2000, 3, 0.2]] },
  { dur: 0.4, f: [[0, 230], [0.2, 165], [1, 120]], open: [0.15, 0.3], noise: 0.5 },
];

const MED = [
  { dur: 0.75, f: [[0, 90], [0.2, 140], [0.5, 105], [0.75, 130], [1, 70]], sputter: [[0, 0], [0.7, 0.05], [1, 0.45]] },
  { dur: 0.85, f: [[0, 160], [0.35, 95], [0.65, 150], [1, 230]], res: [[340, 4, 1, 1, 1.5], [820, 4, 0.8, 1, 0.8], [1600, 3, 0.25]] },
  { dur: 0.68, f: [[0, 60], [0.25, 110], [1, 130]], wobble: 0.22, wobRate: 13 },
  { dur: 0.9, f: [[0, 130], [0.4, 115], [0.5, 70], [0.6, 160], [1, 80]], amp: [[0, 0], [0.03, 1], [0.4, 0.85], [0.47, 0.15], [0.55, 1], [0.82, 0.8], [1, 0]], sputter: [[0, 0], [0.75, 0], [1, 0.5]] },
  { dur: 0.7, f: [[0, 210], [0.5, 135], [1, 55]], res: [[280, 3, 1], [650, 3, 0.8], [1300, 3, 0.3]], sputter: [[0, 0], [0.6, 0], [1, 0.3]] },
];

const DEEP_RES = [[140, 3, 0.55], [330, 3.5, 1], [720, 3.5, 1], [1500, 3, 0.36]];

const BIG = [
  { dur: 1.5, f: [[0, 70], [0.12, 125], [0.4, 62], [0.55, 105], [0.8, 55], [1, 40]], res: [[220, 3, 0.8], [520, 3.5, 1.1, 1, 1.4], [1200, 3, 0.55]], wobble: 0.16, sputter: [[0, 0.03], [0.7, 0.05], [1, 0.4]], amp: [[0, 0], [0.02, 1], [0.75, 0.85], [1, 0]] },
  { dur: 1.65, f: [[0, 130], [0.3, 75], [0.5, 90], [0.7, 150], [0.82, 75], [1, 52]], res: [[260, 3, 0.8, 1, 1.6], [640, 4, 1.1, 1.2, 0.8], [1400, 3, 0.55]], wobble: 0.2, wobRate: 7, sputter: [[0, 0], [0.55, 0.05], [1, 0.45]] },
  { dur: 1.45, f: [[0, 45], [0.2, 90], [0.6, 115], [1, 180]], res: DEEP_RES, direct: 0.3, wobble: 0.18, amp: [[0, 0], [0.03, 0.7], [0.5, 1], [0.93, 0.9], [1, 0]] },
];

const SQUEAK_RES = [[900, 5, 1], [1800, 5, 0.6], [3100, 4, 0.2]];
const squeak = (dur, f, extra = {}) => ({
  dur, f, res: SQUEAK_RES, jitter: 0.035, wobble: 0.07, wobRate: 16, shimmer: 0.3,
  noise: 0.25, noiseCut: 5000, direct: 0.35, open: [0.2, 0.35], lp: 7000, flutter: [31, 0.2], gate: 0.3, ...extra,
});
const SQUEAK = [
  squeak(0.28, [[0, 330], [1, 620]]),
  squeak(0.36, [[0, 520], [0.3, 640], [1, 330]]),
  squeak(0.42, [[0, 290], [0.45, 500], [0.6, 390], [1, 560]]),
  squeak(0.22, [[0, 480], [0.5, 590], [1, 500]]),
  squeak(0.5, [[0, 260], [0.7, 330], [1, 700]], { sputter: [[0, 0.25], [0.35, 0], [1, 0]] }),
];

const wet = (dur, f, extra = {}) => ({
  dur, f, jitter: 0.2, shimmer: 0.7, sputter: 0.1, noise: 1.1, noiseCut: 4200,
  res: [[420, 2.5, 1], [1100, 2.5, 0.8], [2400, 2, 0.45]], resJit: 0.4, open: [0.3, 0.65],
  lp: 6500, drive: 2.6, wobble: 0.18, wobRate: 14, flutter: [19, 0.25], gate: 0.45, ...extra,
});
const WET = [
  wet(0.8, [[0, 32], [0.3, 42], [1, 26]]),
  wet(0.65, [[0, 46], [0.5, 36], [1, 58]]),
  wet(1.0, [[0, 26], [0.25, 40], [0.7, 33], [1, 18]], { sputter: [[0, 0.05], [0.7, 0.15], [1, 0.45]] }),
  wet(0.55, [[0, 55], [1, 34]], { res: [[550, 3, 1], [1400, 3, 0.9], [2900, 2, 0.45]] }),
  wet(0.9, [[0, 28], [0.45, 66], [1, 30]]),
];

function mega(i) {
  return (out, sr, rng) => {
    const d = out.length / sr;
    const k = i ? 1.18 : 1;
    // wind-up: separate flaps getting faster
    flap(out, sr, rng, { at: 0, dur: d * 0.2, f: [[0, 11], [0.6, 22], [1, 62 * k]], open: [0.18, 0.3], sputter: 0, shimmer: 0.2, noise: 0.5, res: [[260, 4, 1], [700, 4, 0.9], [1500, 3, 0.35]], amp: [[0, 0.8], [1, 0.9]], gain: 0.9 });
    // the launch
    flap(out, sr, rng, { at: d * 0.18, dur: d * 0.54, f: mul([[0, 62], [0.22, 165], [0.45, 80], [0.66, 140], [0.82, 66], [1, 52]], k), res: [[190, 3, 1], [480, 3.5, 0.9, 0.8, 1.9], [1100, 3.5, 0.45, 1, 1.5], [2100, 3, 0.15]], wobble: 0.17, wobRate: 8, sputter: 0.04, noise: 0.55, amp: [[0, 0.6], [0.12, 1], [0.9, 0.9], [1, 0.5]] });
    // running out of puff
    flap(out, sr, rng, { at: d * 0.7, dur: d * 0.17, f: mul([[0, 55], [0.5, 34], [1, 13]], k), sputter: 0.1, open: [0.2, 0.4], amp: [[0, 0.8], [0.8, 0.6], [1, 0]] });
    // ...and the last little squeak
    flap(out, sr, rng, squeak(d * 0.11, mul([[0, 270], [0.55, 360], [1, 720]], k), { at: d * 0.885, gain: 0.75, amp: [[0, 0], [0.08, 1], [0.8, 0.8], [1, 0]] }));
  };
}

function bubbleFart(i) {
  return (out, sr, rng) => {
    const d = out.length / sr;
    flap(out, sr, rng, { dur: d * 0.75, f: [[0, 55], [0.4, 78 + i * 14], [1, 44]], lp: 650, res: [[180, 3, 1], [380, 4, 0.7]], noise: 0.4, gain: 0.5, sputter: 0.08 });
    let t = 0.03;
    while (t < d - 0.12) {
      const f0 = 180 + rng() * rng() * 520;
      const len = 0.045 + rng() * 0.08;
      blip(out, sr, { at: t, f0, f1: f0 * (1.6 + rng() * 1.1), dur: len, gain: 0.35 + rng() * 0.5, harm2: 0.25, shape: 1.4 });
      t += 0.018 + rng() * 0.06;
    }
  };
}

function sparkleFart(i) {
  return (out, sr, rng) => {
    const spec = [
      { dur: 0.7, f: [[0, 110], [0.4, 180], [1, 130]] },
      { dur: 0.75, f: [[0, 200], [0.5, 120], [1, 260]] },
      { dur: 0.65, f: [[0, 90], [1, 210]] },
    ][i];
    flap(out, sr, rng, spec);
    const notes = [84, 88, 91, 93, 96, 100, 103];
    for (let k = 0; k < 9; k++) {
      bell(out, sr, { at: 0.18 + k * 0.085 + rng() * 0.02, f: midiHz(notes[(k + i * 2) % notes.length]), dur: 0.55, decay: 0.16, gain: 0.17 * (1 - k * 0.05) });
    }
  };
}

function trumpetFart(i) {
  return (out, sr, rng) => {
    const d = out.length / sr;
    const brass = {
      res: [[560, 4, 1], [1150, 5, 1], [2500, 5, 0.45]], jitter: 0.025, shimmer: 0.25,
      open: [0.14, 0.22], noise: 0.22, direct: 0.3, drive: 3, lp: 6500, wobRate: 11, flutter: [28, 0.22], gate: 0.35,
    };
    if (i === 0) {
      flap(out, sr, rng, { ...brass, dur: d * 0.28, f: [[0, 190], [0.3, 250], [1, 235]] });
      flap(out, sr, rng, { ...brass, at: d * 0.31, dur: d * 0.69, f: [[0, 250], [0.18, 392], [0.75, 375], [1, 180]], wobble: 0.05 });
    } else {
      flap(out, sr, rng, { ...brass, dur: d, f: [[0, 150], [0.25, 420], [0.45, 330], [0.65, 450], [0.85, 300], [1, 120]], wobble: 0.13, sputter: [[0, 0], [0.8, 0], [1, 0.4]] });
    }
  };
}

/** Tuned fart: steady pitch (so a tune comes through) with fart texture in the resonances. */
export const NOTE_MIDI = [48, 50, 52, 55, 57, 60, 62, 64];
function tuned(note) {
  return (out, sr, rng) => {
    const hz = midiHz(NOTE_MIDI[note]);
    flap(out, sr, rng, {
      dur: out.length / sr,
      f: [[0, hz * 0.88], [0.09, hz * 1.005], [0.2, hz], [0.82, hz], [1, hz * 0.93]],
      jitter: 0.012, wobble: 0.006, shimmer: 0.35, noise: 0.3, open: [0.24, 0.36], resJit: 0.12, flutter: [24, 0.28], gate: 0.45,
      res: [[hz * 2, 3, 0.9], [hz * 4.1, 4, 0.75], [1350, 3, 0.25]], direct: 0.8,
      amp: [[0, 0], [0.035, 1], [0.78, 0.78], [1, 0]],
    });
  };
}

const many = (list) => ({ dur: list.map((s) => s.dur), make: (out, sr, rng, v) => flap(out, sr, rng, list[v]) });
const custom = (durs, factory) => ({ dur: durs, make: (out, sr, rng, v) => factory(v)(out, sr, rng) });

export const FARTS = {
  fart_small: many(SMALL),
  fart_med: many(MED),
  fart_big: many(BIG),
  fart_mega: custom([3.2, 2.9], mega),
  fart_squeak: many(SQUEAK),
  fart_wet: many(WET),
  fart_bubble: custom([1.0, 0.85, 1.15], bubbleFart),
  fart_sparkle: custom([1.1, 1.15, 1.05], sparkleFart),
  fart_trumpet: custom([1.0, 1.15], trumpetFart),
  fart_deep: many([
    { dur: 0.95, f: [[0, 58], [0.3, 46], [0.7, 52], [1, 33]], res: DEEP_RES, direct: 0.3, open: [0.16, 0.3], noise: 0.45, sputter: [[0, 0], [0.7, 0], [1, 0.35]] },
    { dur: 1.2, f: [[0, 38], [0.4, 68], [1, 40]], res: DEEP_RES, direct: 0.3, open: [0.16, 0.3], noise: 0.45, wobble: 0.16 },
    { dur: 0.8, f: [[0, 76], [0.5, 50], [1, 62]], res: DEEP_RES, direct: 0.3, open: [0.2, 0.36], noise: 0.4 },
  ]),
  fartnote: { dur: NOTE_MIDI.map(() => 0.46), notes: 8, make: (out, sr, rng, v, note) => tuned(note)(out, sr, rng) },
};
