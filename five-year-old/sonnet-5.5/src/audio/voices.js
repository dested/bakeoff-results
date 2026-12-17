// Cute formant voices and animal noises.
import { TAU, Biquad, curve, wander, noise, tone, bell, blip, echo } from './dsp.js';
import { flap } from './farts.js';

// child-sized vocal tract: [F1, F2, F3] and per-formant gain
const VOWELS = {
  a: { f: [950, 1500, 3100], g: [1, 0.6, 0.2] },
  i: { f: [420, 2800, 3500], g: [1, 0.45, 0.25] },
  u: { f: [430, 1050, 2900], g: [1, 0.35, 0.07] },
  e: { f: [650, 2350, 3200], g: [1, 0.5, 0.22] },
  o: { f: [620, 1050, 3000], g: [1, 0.55, 0.1] },
  r: { f: [700, 1350, 1900], g: [1, 0.55, 0.2] },
  m: { f: [320, 1200, 2600], g: [1, 0.08, 0.04] },
  n: { f: [380, 1700, 2800], g: [1, 0.2, 0.1] },
  nasal: { f: [800, 1900, 2900], g: [0.7, 1, 0.45] },
};
const BW = [130, 180, 300];

function polyblep(p, dt) {
  if (p < dt) { const x = p / dt; return x + x - x * x - 1; }
  if (p > 1 - dt) { const x = (p - 1) / dt; return x * x + x + x + 1; }
  return 0;
}

/**
 * One voiced syllable. f0 and amp are curves over 0..1; vowels is [[t,'a'], [t,'u'], ...].
 */
export function vocal(out, sr, rng, o) {
  const {
    at = 0, dur, f0, vowels = [[0, 'a']], amp = [[0, 0], [0.1, 1], [0.7, 0.8], [1, 0]],
    breath = 0.04, vib = [0, 0], trem = [0, 0], jitter = 0.008, scale = 1, gain = 1, tilt = 2800,
  } = o;
  const start = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - start);
  const fc = curve(f0);
  const ac = curve(amp);
  const tracks = [0, 1, 2].map((k) => ({
    f: curve(vowels.map(([t, v]) => [t, VOWELS[v].f[k] * scale])),
    g: curve(vowels.map(([t, v]) => [t, VOWELS[v].g[k]])),
  }));
  const bands = [new Biquad(), new Biquad(), new Biquad()];
  const gains = [0, 0, 0];
  const src = new Biquad().lp(tilt, 0.6, sr);
  const warm = new Biquad().lp(600, 0.6, sr);
  const jw = wander(rng, 30, dur + 1);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const ts = i / sr;
    if ((i & 31) === 0) {
      for (let k = 0; k < 3; k++) {
        const f = tracks[k].f(t);
        bands[k].bp(f, f / BW[k], sr);
        gains[k] = tracks[k].g(t);
      }
    }
    let hz = fc(t) * (1 + jitter * jw(ts) * 4);
    if (vib[1]) hz *= 1 + vib[1] * Math.sin(TAU * vib[0] * ts);
    const dt = hz / sr;
    ph += dt;
    if (ph >= 1) ph -= 1;
    const saw = 2 * ph - 1 - polyblep(ph, dt);
    const s = src.run(saw) + (rng() * 2 - 1) * breath;
    let y = warm.run(s) * 0.22;
    for (let k = 0; k < 3; k++) y += bands[k].run(s) * gains[k] * 1.8;
    let env = ac(t) * Math.min(1, ts / 0.005, (n - i) / sr / 0.01);
    if (trem[1]) env *= 1 - trem[1] * (0.5 - 0.5 * Math.cos(TAU * trem[0] * ts));
    out[start + i] += y * env * gain;
  }
}

/** breathy "h" in front of a syllable */
function aspirate(out, sr, rng, at, dur, f, gain) {
  noise(out, sr, rng, { at, dur, f, q: 1.4, amp: [[0, 0], [0.5, 1], [1, 0]], gain });
}

function syllables(out, sr, rng, list, common = {}) {
  for (const s of list) vocal(out, sr, rng, { ...common, ...s });
}

const V = (durs, make) => ({ dur: durs, make });

export const VOICES = {
  giggle: V([0.95, 0.85, 1.05], (out, sr, rng, v) => {
    const base = [520, 580, 480][v];
    const vow = [['i', 'i'], ['e', 'i'], ['i', 'e']][v];
    const count = [6, 5, 7][v];
    for (let k = 0; k < count; k++) {
      const at = 0.03 + k * 0.125 + rng() * 0.012;
      const p = base * (1 + 0.18 * Math.sin(k * 1.7 + v) - k * 0.018);
      aspirate(out, sr, rng, at, 0.045, 2600, 0.12);
      vocal(out, sr, rng, { at: at + 0.025, dur: 0.085, f0: [[0, p * 1.12], [0.4, p * 1.2], [1, p * 0.92]], vowels: [[0, vow[k % 2]]], breath: 0.1, scale: 1.08, gain: 1 - k * 0.06 });
    }
  }),
  laugh: V([1.15, 1.05], (out, sr, rng, v) => {
    for (let k = 0; k < 6 - v; k++) {
      const at = 0.02 + k * 0.175;
      const p = (v ? 430 : 390) * Math.pow(0.95, k);
      aspirate(out, sr, rng, at, 0.06, 1500, 0.18);
      vocal(out, sr, rng, { at: at + 0.035, dur: k === 5 - v ? 0.19 : 0.12, f0: [[0, p], [0.3, p * 1.14], [1, p * 0.86]], vowels: [[0, v ? 'e' : 'a']], breath: 0.09, gain: 1 - k * 0.05 });
    }
  }),
  wheee: V([1.25, 1.1], (out, sr, rng, v) => {
    const d = out.length / sr;
    vocal(out, sr, rng, {
      dur: d, f0: v ? [[0, 420], [0.3, 640], [0.6, 560], [1, 860]] : [[0, 390], [0.4, 780], [0.75, 720], [1, 450]],
      vowels: [[0, 'u'], [0.18, 'i'], [1, 'i']], vib: [6.5, 0.035], breath: 0.05,
      amp: [[0, 0], [0.08, 0.8], [0.4, 1], [0.8, 0.8], [1, 0]],
    });
  }),
  ooh: V([0.75, 0.85], (out, sr, rng, v) => {
    vocal(out, sr, rng, {
      dur: out.length / sr, f0: v ? [[0, 330], [0.5, 350], [1, 520]] : [[0, 360], [0.35, 540], [1, 340]],
      vowels: [[0, 'u'], [0.5, 'o'], [1, 'u']], vib: [5.5, 0.02], breath: 0.07,
    });
  }),
  yum: V([0.95, 0.85], (out, sr, rng, v) => {
    const p = v ? 380 : 340;
    vocal(out, sr, rng, { dur: 0.25, f0: [[0, p * 0.9], [1, p]], vowels: [[0, 'm']], amp: [[0, 0], [0.2, 0.8], [1, 0.7]], gain: 0.4 });
    vocal(out, sr, rng, { at: 0.24, dur: out.length / sr - 0.24, f0: [[0, p * 1.1], [0.25, p * 1.45], [1, p * 0.95]], vowels: [[0, 'i'], [0.2, 'a'], [0.5, 'a'], [0.75, 'm'], [1, 'm']], amp: [[0, 0.5], [0.15, 1], [0.6, 0.8], [1, 0]], vib: [5, 0.015] });
  }),
  munch: V([0.9, 0.85, 0.95], (out, sr, rng, v) => {
    for (let k = 0; k < 3; k++) {
      const at = 0.02 + k * 0.29;
      const f = [1500, 1200, 1900][(k + v) % 3];
      for (let g = 0; g < 7; g++) {
        noise(out, sr, rng, { at: at + g * 0.014 + rng() * 0.008, dur: 0.02 + rng() * 0.02, f: f * (0.6 + rng()), q: 2.5, amp: [[0, 1], [1, 0]], gain: 0.55 });
      }
      vocal(out, sr, rng, { at: at + 0.06, dur: 0.17, f0: [[0, 300 + v * 20], [1, 260]], vowels: [[0, 'a'], [0.4, 'm'], [1, 'm']], gain: 0.5, breath: 0.05 });
      tone(out, sr, { at, dur: 0.07, f: [[0, 260], [1, 130]], gain: 0.4 });
    }
  }),
  bleh: V([0.8, 0.9], (out, sr, rng, v) => {
    const d = out.length / sr;
    noise(out, sr, rng, { dur: 0.03, f: 600, q: 1, amp: [[0, 1], [1, 0]], gain: 0.8 });
    vocal(out, sr, rng, { at: 0.02, dur: d - 0.02, f0: [[0, 390 + v * 40], [0.25, 420], [1, 210]], vowels: [[0, 'e'], [0.6, 'e'], [1, 'a']], trem: [v ? 17 : 13, 0.65], breath: 0.16 });
    flap(out, sr, rng, { at: d * 0.45, dur: d * 0.5, f: [[0, 34], [1, 24]], noise: 0.9, gain: 0.22, res: [[600, 2.5, 1], [1600, 2.5, 0.8]] });
  }),
  sneeze: V([1.6, 1.5], (out, sr, rng, v) => {
    const k = v ? 1.12 : 1;
    vocal(out, sr, rng, { dur: 0.3, f0: [[0, 340 * k], [1, 440 * k]], vowels: [[0, 'a']], breath: 0.25, gain: 0.45 });
    vocal(out, sr, rng, { at: 0.42, dur: 0.38, f0: [[0, 390 * k], [1, 580 * k]], vowels: [[0, 'a']], breath: 0.25, gain: 0.65 });
    aspirate(out, sr, rng, 0.83, 0.12, 2000, 0.3);
    noise(out, sr, rng, { at: 0.98, dur: 0.24, f: [[0, 3600], [1, 2500]], q: 1.3, amp: [[0, 0], [0.08, 1], [0.6, 0.6], [1, 0]], gain: 1.7 });
    vocal(out, sr, rng, { at: 1.08, dur: out.length / sr - 1.1, f0: [[0, 660 * k], [1, 280 * k]], vowels: [[0, 'u'], [1, 'u']], breath: 0.12, amp: [[0, 0], [0.1, 1], [0.6, 0.7], [1, 0]] });
  }),
  burp: V([0.6, 0.75, 0.5], (out, sr, rng, v) => {
    const d = out.length / sr;
    const base = [125, 105, 160][v];
    vocal(out, sr, rng, { dur: d, f0: [[0, base], [0.3, base * 1.3], [1, base * 0.7]], vowels: [[0, 'o'], [0.4, 'a'], [1, 'r']], jitter: 0.07, trem: [31, 0.55], breath: 0.1, scale: 0.85, amp: [[0, 0], [0.05, 1], [0.75, 0.85], [1, 0]] });
    flap(out, sr, rng, { dur: d * 0.9, f: [[0, base * 0.6], [1, base * 0.4]], jitter: 0.2, gain: 0.3 });
  }),
  hiccup: V([0.32, 0.34, 0.3], (out, sr, rng, v) => {
    const p = [430, 480, 390][v];
    aspirate(out, sr, rng, 0.0, 0.05, 1800, 0.3);
    vocal(out, sr, rng, { at: 0.04, dur: 0.14, f0: [[0, p], [0.6, p * 1.35], [1, p * 2.1]], vowels: [[0, 'i'], [1, 'e']], amp: [[0, 0], [0.2, 1], [0.92, 0.9], [1, 0]] });
    noise(out, sr, rng, { at: 0.225, dur: 0.035, f: 900, q: 1.5, amp: [[0, 1], [1, 0]], gain: 0.5 });
  }),
  yawn: V([1.9, 1.7], (out, sr, rng, v) => {
    const d = out.length / sr;
    vocal(out, sr, rng, { dur: d, f0: v ? [[0, 290], [0.3, 470], [1, 240]] : [[0, 320], [0.35, 440], [0.75, 300], [1, 230]], vowels: [[0, 'a'], [0.55, 'a'], [0.8, 'o'], [0.93, 'm'], [1, 'm']], breath: 0.22, amp: [[0, 0], [0.3, 1], [0.6, 0.85], [1, 0]], vib: [4, 0.012] });
    aspirate(out, sr, rng, 0, d * 0.5, 1300, 0.12);
  }),
  snore: V([2.3, 2.5], (out, sr, rng, v) => {
    flap(out, sr, rng, { at: 0.05, dur: 1.0, f: [[0, 27], [1, 34 + v * 4]], jitter: 0.12, noise: 1.3, noiseCut: 1400, res: [[270, 3, 1], [620, 3, 0.7], [1200, 2, 0.25]], lp: 2200, amp: [[0, 0], [0.6, 1], [1, 0]] });
    tone(out, sr, { at: 1.25, dur: 0.85, f: [[0, 1100 + v * 120], [1, 620]], amp: [[0, 0], [0.3, 1], [1, 0]], vib: [7, 0.012], gain: 0.13 });
    noise(out, sr, rng, { at: 1.2, dur: 0.95, f: [[0, 1200], [1, 600]], q: 2, amp: [[0, 0], [0.3, 1], [1, 0]], gain: 0.3 });
  }),
  neigh: V([1.3, 1.15], (out, sr, rng, v) => {
    const d = out.length / sr;
    const k = v ? 1.12 : 1;
    vocal(out, sr, rng, { dur: d * 0.82, f0: [[0, 620 * k], [0.12, 1050 * k], [0.45, 780 * k], [1, 390 * k]], vowels: [[0, 'i'], [0.5, 'e'], [1, 'e']], vib: [11.5, 0.085], trem: [11.5, 0.6], breath: 0.1, amp: [[0, 0], [0.1, 1], [0.7, 0.75], [1, 0]] });
    flap(out, sr, rng, { at: d * 0.8, dur: d * 0.19, f: [[0, 30], [1, 22]], noise: 1.2, res: [[500, 2, 1], [1300, 2, 0.6]], gain: 0.3 });
  }),
  hum: V([1.5, 1.6, 1.45], (out, sr, rng, v) => {
    const tunes = [[392, 440, 523, 392], [523, 440, 392, 330], [330, 392, 523, 440]][v];
    let at = 0;
    const lens = [0.28, 0.28, 0.32, 0.52];
    tunes.forEach((f, k) => {
      vocal(out, sr, rng, { at, dur: Math.min(lens[k], out.length / sr - at), f0: [[0, f * 0.96], [0.2, f], [1, f]], vowels: [[0, 'm']], vib: [5.5, k === 3 ? 0.02 : 0], breath: 0.02 });
      at += lens[k];
    });
  }),
  gasp: V([0.5, 0.55], (out, sr, rng, v) => {
    noise(out, sr, rng, { dur: 0.3, f: [[0, 900], [1, 2400 + v * 300]], q: 1.8, amp: [[0, 0], [0.8, 1], [1, 0]], gain: 0.9 });
    vocal(out, sr, rng, { at: 0.08, dur: out.length / sr - 0.1, f0: [[0, 380], [1, 720 + v * 80]], vowels: [[0, 'a']], breath: 0.3, amp: [[0, 0], [0.4, 0.7], [0.8, 1], [1, 0]] });
  }),
  kiss: V([0.65, 0.6], (out, sr, rng, v) => {
    vocal(out, sr, rng, { dur: 0.24, f0: [[0, 360 + v * 40], [1, 420 + v * 40]], vowels: [[0, 'm']], amp: [[0, 0], [0.3, 0.7], [1, 0.5]] });
    tone(out, sr, { at: 0.26, dur: 0.06, f: [[0, 900], [1, 2600]], amp: [[0, 0.3], [0.7, 1], [1, 0]], gain: 0.9 });
    noise(out, sr, rng, { at: 0.315, dur: 0.035, f: 2800, q: 1.2, amp: [[0, 1], [1, 0]], gain: 1.3 });
    vocal(out, sr, rng, { at: 0.34, dur: 0.22, f0: [[0, 520], [1, 400]], vowels: [[0, 'u'], [1, 'a']], breath: 0.3, gain: 0.55 });
  }),

  // ---- animals ------------------------------------------------------------
  frog: V([0.75, 0.8], (out, sr, rng, v) => {
    const croak = (at, dur, f, r0, r1, g) => flap(out, sr, rng, { at, dur, f, jitter: 0.02, wobble: 0.02, shimmer: 0.15, noise: 0.12, open: [0.12, 0.18], res: [[r0, 7, 1], [r1, 8, 0.8]], resJit: 0.03, direct: 0.2, gain: g, amp: [[0, 0], [0.1, 1], [0.8, 0.9], [1, 0]] });
    const k = v ? 1.15 : 1;
    croak(0.02, 0.22, [[0, 72 * k], [1, 96 * k]], 520 * k, 1300 * k, 1);
    croak(0.3, 0.38, [[0, 95 * k], [1, 130 * k]], 850 * k, 1900 * k, 1);
  }),
  duck: V([0.7, 0.55], (out, sr, rng, v) => {
    const q = (at, p, len) => vocal(out, sr, rng, { at, dur: len, f0: [[0, p * 0.95], [0.2, p * 1.08], [1, p * 0.78]], vowels: [[0, 'u'], [0.15, 'nasal'], [0.7, 'nasal'], [1, 'e']], jitter: 0.03, breath: 0.12, tilt: 5000, amp: [[0, 0], [0.12, 1], [0.75, 0.7], [1, 0]] });
    q(0.02, 340 + v * 50, 0.2);
    q(0.27, 320 + v * 50, v ? 0.24 : 0.17);
    if (!v) q(0.47, 300, 0.2);
  }),
  pig: V([0.85, 0.8], (out, sr, rng, v) => {
    const oink = (at, p) => {
      flap(out, sr, rng, { at, dur: 0.1, f: [[0, 48], [1, 62]], noise: 1.4, noiseCut: 3000, res: [[900, 3, 1], [1700, 3, 0.7]], gain: 0.55 });
      vocal(out, sr, rng, { at: at + 0.08, dur: 0.24, f0: [[0, p], [0.45, p * 1.5], [1, p * 1.05]], vowels: [[0, 'o'], [0.5, 'i'], [1, 'n']], breath: 0.1, jitter: 0.02, tilt: 4200 });
    };
    oink(0.02, 250 + v * 40);
    oink(0.42, 270 + v * 40);
  }),
  elephant: V([1.3, 1.2], (out, sr, rng, v) => {
    const d = out.length / sr;
    const k = v ? 1.15 : 1;
    vocal(out, sr, rng, { dur: d, f0: [[0, 260 * k], [0.18, 610 * k], [0.4, 540 * k], [0.62, 660 * k], [1, 430 * k]], vowels: [[0, 'o'], [0.2, 'nasal'], [0.8, 'nasal'], [1, 'u']], tilt: 6000, vib: [13, 0.035], jitter: 0.02, breath: 0.15, amp: [[0, 0], [0.12, 0.8], [0.25, 1], [0.8, 0.85], [1, 0]] });
    flap(out, sr, rng, { dur: d * 0.9, f: [[0, 130 * k], [0.2, 300 * k], [1, 215 * k]], jitter: 0.03, res: [[700, 4, 1], [1500, 5, 0.8]], open: [0.15, 0.22], gain: 0.3 });
  }),
  sheep: V([1.0, 0.9], (out, sr, rng, v) => {
    const p = v ? 420 : 330;
    vocal(out, sr, rng, { dur: out.length / sr, f0: [[0, p * 0.95], [0.2, p * 1.05], [1, p * 0.9]], vowels: [[0, 'm'], [0.1, 'e'], [0.6, 'a'], [1, 'e']], vib: [8, 0.045], trem: [8, 0.7], breath: 0.1, amp: [[0, 0], [0.1, 1], [0.75, 0.8], [1, 0]] });
  }),
  whale: V([2.4, 2.6], (out, sr, rng, v) => {
    const d = out.length / sr;
    const f = v ? [[0, 420], [0.3, 300], [0.55, 640], [0.8, 520], [1, 380]] : [[0, 220], [0.35, 520], [0.55, 470], [1, 250]];
    tone(out, sr, { dur: d * 0.8, f, harm: [[1, 1], [2, 0.3], [3, 0.14]], vib: [4.5, 0.022], amp: [[0, 0], [0.2, 1], [0.7, 0.75], [1, 0]] });
    noise(out, sr, rng, { dur: d * 0.7, f: 700, q: 3, gain: 0.08 });
    echo(out, sr, 0.23, 0.42, 0.4);
  }),
  dragon: V([1.3, 1.2], (out, sr, rng, v) => {
    const k = v ? 1.14 : 1;
    vocal(out, sr, rng, { dur: 0.85, f0: [[0, 260 * k], [0.25, 360 * k], [1, 230 * k]], vowels: [[0, 'r'], [0.3, 'a'], [0.75, 'a'], [1, 'r']], trem: [24, 0.55], jitter: 0.025, breath: 0.2, amp: [[0, 0], [0.15, 1], [0.7, 0.8], [1, 0]] });
    vocal(out, sr, rng, { at: 0.95, dur: 0.22, f0: [[0, 520 * k], [1, 780 * k]], vowels: [[0, 'a'], [1, 'u']], breath: 0.1, gain: 0.6 });
    noise(out, sr, rng, { at: 0.3, dur: 0.8, f: [[0, 800], [0.4, 1900], [1, 700]], q: 0.9, amp: [[0, 0], [0.4, 1], [1, 0]], gain: 0.18 });
  }),
  cat: V([0.8, 0.9, 0.55], (out, sr, rng, v) => {
    const p = [520, 470, 640][v];
    vocal(out, sr, rng, { dur: out.length / sr, f0: [[0, p], [0.3, p * 1.5], [0.6, p * 1.35], [1, p * 0.9]], vowels: [[0, 'm'], [0.12, 'i'], [0.45, 'a'], [0.8, 'o'], [1, 'u']], vib: [6, 0.015], breath: 0.06 });
  }),
  alien: V([1.0, 0.95, 1.1], (out, sr, rng, v) => {
    const sets = [
      [[660, 990], [880, 520], [520, 1320], [990, 990], [700, 1500]],
      [[1200, 700], [700, 1100], [1400, 1400], [600, 1600]],
      [[500, 750], [750, 500], [500, 750], [750, 500], [900, 1800]],
    ][v];
    const d = out.length / sr;
    const step = d / sets.length;
    sets.forEach(([a, b], k) => {
      const start = Math.round(k * step * sr);
      const n = Math.round(step * 0.82 * sr);
      let ph = 0;
      let mp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const hz = a + (b - a) * t * t;
        mp += (TAU * hz * 1.5) / sr;
        ph += (TAU * hz * (1 + 0.04 * Math.sin((TAU * 17 * i) / sr))) / sr;
        out[start + i] += Math.sin(ph + 1.3 * Math.sin(mp) * (1 - t * 0.5)) * Math.min(1, t * 18, (1 - t) * 6);
      }
    });
    echo(out, sr, 0.09, 0.25, 0.25);
  }),
  octopus: V([0.95, 1.05], (out, sr, rng, v) => {
    let at = 0.02;
    const d = out.length / sr;
    for (let k = 0; at < d - 0.2; k++) {
      const hi = 260 + rng() * 260 + v * 50;
      const up = k % 2 === 0;
      vocal(out, sr, rng, { at, dur: 0.15, f0: up ? [[0, hi * 0.45], [1, hi]] : [[0, hi], [1, hi * 0.4]], vowels: up ? [[0, 'u'], [1, 'a']] : [[0, 'a'], [1, 'u']], breath: 0.03, scale: 0.8, trem: [28, 0.6] });
      blip(out, sr, { at: at + 0.1, f0: hi * 0.7, f1: hi * 2.2, dur: 0.07, gain: 0.45, shape: 2 });
      at += 0.17 + rng() * 0.05;
    }
  }),
  fish: V([0.75, 0.6, 0.8], (out, sr, rng, v) => {
    const count = 3 - (v === 1 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const at = 0.02 + k * 0.23;
      const f = (210 + v * 40) * (1 + k * 0.18);
      blip(out, sr, { at, f0: f, f1: f * 2.6, dur: 0.17, gain: 1, attack: 0.02, harm2: 0.2, shape: 1.8 });
      noise(out, sr, rng, { at: at + 0.14, dur: 0.02, f: 1800, q: 2, amp: [[0, 1], [1, 0]], gain: 0.25 });
    }
  }),
  bird: V([0.75, 0.6, 0.85], (out, sr, rng, v) => {
    const chirps = [
      [[0, 0.09, 2400, 3600], [0.13, 0.09, 2600, 3900], [0.34, 0.2, 3800, 2500]],
      [[0, 0.14, 3200, 2200], [0.22, 0.22, 2300, 4100]],
      [[0, 0.07, 3000, 3700], [0.1, 0.07, 3000, 3700], [0.2, 0.07, 3000, 3700], [0.42, 0.24, 2500, 3300]],
    ][v];
    for (const [at, dur, a, b] of chirps) tone(out, sr, { at, dur, f: [[0, a], [0.6, (a + b) / 2 + 250], [1, b]], harm: [[1, 1], [2, 0.12]], amp: [[0, 0], [0.2, 1], [0.8, 0.8], [1, 0]], vib: [34, 0.025] });
  }),
  penguin: V([0.85, 0.8], (out, sr, rng, v) => {
    const h = (at, dur, p) => vocal(out, sr, rng, { at, dur, f0: [[0, p], [0.2, p * 1.18], [1, p * 0.85]], vowels: [[0, 'nasal'], [1, 'o']], trem: [21, 0.5], tilt: 5200, jitter: 0.02, breath: 0.1 });
    const p = v ? 470 : 400;
    h(0.02, 0.17, p);
    h(0.22, 0.14, p * 1.15);
    h(0.4, out.length / sr - 0.42, p * 0.95);
  }),
  crab: V([0.8, 0.75], (out, sr, rng, v) => {
    const pattern = v ? [0, 0.07, 0.14, 0.3, 0.37, 0.52, 0.66] : [0, 0.12, 0.3, 0.37, 0.44, 0.62];
    pattern.forEach((at, k) => {
      const f = (k % 2 ? 1900 : 2500) + v * 200;
      bell(out, sr, { at: at + 0.01, f, dur: 0.07, decay: 0.012, partials: [[1, 1, 1], [1.83, 0.6, 0.6], [0.51, 0.4, 1.4]] });
      noise(out, sr, rng, { at: at + 0.01, dur: 0.012, f: 3400, q: 2, amp: [[0, 1], [1, 0]], gain: 0.9 });
    });
  }),
};
