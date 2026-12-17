// Sound effects.
import { TAU, curve, tone, bell, noise, blip, echo, midiHz } from './dsp.js';

const V = (durs, make, extra = {}) => ({ dur: Array.isArray(durs) ? durs : [durs], make, ...extra });

export const CHIME_MIDI = [72, 74, 76, 79, 81, 84, 86, 88];   // pentatonic C D E G A ...
export const RAINBOW_MIDI = [72, 74, 76, 77, 79, 81, 83];     // the seven colours: C major

const GLOCK = [[1, 1, 1], [2.0, 0.18, 0.7], [3.0, 0.22, 0.4], [5.4, 0.08, 0.2]];
const XYLO = [[1, 1, 1], [3.0, 0.42, 0.28], [6.2, 0.14, 0.14], [2.0, 0.08, 0.5]];
const BRASS = [[1, 1], [2, 0.55], [3, 0.38], [4, 0.2], [5, 0.12], [6, 0.06]];
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];

function brass(out, sr, at, dur, midi, gain) {
  tone(out, sr, { at, dur, f: [[0, midiHz(midi) * 0.97], [0.08, midiHz(midi)], [1, midiHz(midi)]], harm: BRASS, amp: [[0, 0], [0.06, 1], [0.25, 0.7], [0.75, 0.6], [1, 0]], vib: [5.5, dur > 0.4 ? 0.006 : 0], gain });
}

function pluck(out, sr, at, midi, gain, dur = 0.9, decay = 0.3) {
  bell(out, sr, { at, f: midiHz(midi), dur, decay, gain, attack: 0.003, partials: [[1, 1, 1], [2, 0.4, 0.55], [3, 0.2, 0.35], [4, 0.09, 0.25]] });
}

function crackle(out, sr, rng, at, dur, count, gain, f = 2500) {
  for (let k = 0; k < count; k++) {
    noise(out, sr, rng, { at: at + rng() * dur, dur: 0.004 + rng() * 0.014, f: f * (0.5 + rng() * 1.2), q: 1.5 + rng() * 3, amp: [[0, 1], [1, 0]], gain: gain * (0.3 + rng() * 0.7) });
  }
}

export const FX = {
  pop: V([0.13, 0.12, 0.14, 0.11], (out, sr, rng, v) => {
    const f = [430, 520, 360, 610][v];
    blip(out, sr, { at: 0.001, f0: f, f1: f * 3.4, dur: 0.065, attack: 0.002, harm2: 0.08, shape: 0.8 });
    noise(out, sr, rng, { at: 0, dur: 0.008, f: 3200, q: 0.9, amp: [[0, 1], [1, 0]], gain: 0.9 });
    bell(out, sr, { at: 0.035, f: f * 4.02, dur: 0.08, decay: 0.022, gain: 0.16, partials: [[1, 1, 1]] });
  }),
  bubble: V([0.2, 0.22, 0.18], (out, sr, rng, v) => {
    const f = [240, 190, 310][v];
    blip(out, sr, { f0: f, f1: f * 2.7, dur: out.length / sr, attack: 0.018, harm2: 0.1, shape: 1.3 });
  }),
  tap: V([0.09], (out, sr) => {
    bell(out, sr, { f: midiHz(79), dur: 0.09, decay: 0.022, attack: 0.004, partials: [[1, 1, 1], [2, 0.15, 0.6]] });
  }),
  boing: V([0.7, 0.62], (out, sr, rng, v) => {
    const d = out.length / sr;
    const base = v ? 210 : 165;
    let ph = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      const hz = base * (1 + 0.9 * (t / d)) * (1 + 0.42 * Math.exp(-t * 4.2) * Math.sin(TAU * 17 * t));
      ph += (TAU * hz) / sr;
      out[i] = (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.18 * Math.sin(3 * ph)) * Math.exp(-t * 4.5) * Math.min(1, t / 0.004);
    }
  }),
  sparkle: V([0.8, 0.8, 0.8], (out, sr, rng, v) => {
    for (let k = 0; k < 9; k++) {
      const m = PENTA[5 + Math.floor(rng() * 8)];
      bell(out, sr, { at: k * 0.055 + rng() * 0.02, f: midiHz(m + (v === 2 ? 2 : 0)), dur: 0.3, decay: 0.08, gain: 0.6 + rng() * 0.4, partials: GLOCK });
    }
  }),
  magic: V([1.8, 1.8], (out, sr, rng, v) => {
    const notes = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
    const list = v ? [...notes, 93, 96] : notes;
    list.forEach((m, k) => pluck(out, sr, k * 0.048, m, 0.55 + k * 0.012, 0.9, 0.28));
    for (let k = 0; k < 12; k++) bell(out, sr, { at: 0.75 + rng() * 0.6, f: midiHz(PENTA[6 + Math.floor(rng() * 7)]), dur: 0.35, decay: 0.09, gain: 0.25, partials: GLOCK });
    echo(out, sr, 0.14, 0.3, 0.3);
  }),
  chime: V([0.9], (out, sr, rng, v, note) => {
    bell(out, sr, { f: midiHz(CHIME_MIDI[note]), dur: 0.9, decay: 0.28, partials: GLOCK });
  }, { notes: 8 }),
  rainbow: V([0.7], (out, sr, rng, v, note) => {
    bell(out, sr, { f: midiHz(RAINBOW_MIDI[note]), dur: 0.7, decay: 0.21, partials: XYLO });
    noise(out, sr, rng, { dur: 0.012, f: 2200, q: 1, amp: [[0, 1], [1, 0]], gain: 0.25 });
  }, { notes: 7 }),
  fanfare: V([2.2], (out, sr, rng) => {
    const seq = [[0, 0.16, 67], [0.16, 0.16, 72], [0.32, 0.16, 76], [0.48, 0.3, 79], [0.8, 0.15, 76], [0.96, 1.2, 79]];
    for (const [at, dur, m] of seq) brass(out, sr, at, dur, m, 0.55);
    for (const m of [60, 64, 67, 72]) brass(out, sr, 0.96, 1.2, m, 0.24);
    for (const [at, dur, m] of seq) bell(out, sr, { at, f: midiHz(m + 12), dur: 0.5, decay: 0.15, gain: 0.3, partials: GLOCK });
    for (let k = 0; k < 14; k++) bell(out, sr, { at: 1.0 + k * 0.07, f: midiHz(PENTA[5 + (k * 3) % 8]), dur: 0.35, decay: 0.1, gain: 0.2, partials: GLOCK });
  }),
  gift: V([1.5], (out, sr) => {
    for (const m of [67, 71, 74]) brass(out, sr, 0, 0.17, m, 0.32);
    for (const m of [72, 76, 79, 84]) brass(out, sr, 0.22, 1.0, m, 0.3);
    [84, 88, 91, 96, 100].forEach((m, k) => bell(out, sr, { at: 0.28 + k * 0.07, f: midiHz(m), dur: 0.8, decay: 0.22, gain: 0.36, partials: GLOCK }));
  }),
  splash: V([0.85, 0.75], (out, sr, rng, v) => {
    noise(out, sr, rng, { dur: 0.55, type: 'lp', f: [[0, 6000 - v * 900], [0.3, 2200], [1, 500]], q: 0.8, amp: [[0, 0], [0.03, 1], [0.3, 0.45], [1, 0]], gain: 1 });
    for (let k = 0; k < 16; k++) {
      const f = 500 + rng() * 1300;
      blip(out, sr, { at: 0.06 + rng() * rng() * 0.65, f0: f, f1: f * 1.9, dur: 0.035 + rng() * 0.04, gain: 0.18 + rng() * 0.22 });
    }
  }),
  whoosh: V([0.6, 0.55], (out, sr, rng, v) => {
    noise(out, sr, rng, { dur: out.length / sr, f: v ? [[0, 2600], [0.5, 900], [1, 400]] : [[0, 350], [0.55, 2400], [1, 800]], q: 1.8, amp: [[0, 0], [0.5, 1], [1, 0]] });
  }),
  launch: V([1.7], (out, sr, rng) => {
    noise(out, sr, rng, { dur: 1.7, f: [[0, 220], [0.8, 3200], [1, 3800]], q: 1.4, amp: [[0, 0], [0.15, 0.6], [0.7, 1], [1, 0]], gain: 1.2 });
    tone(out, sr, { dur: 1.5, f: [[0, 180], [0.3, 260], [1, 1350]], harm: [[1, 1], [2, 0.3], [3, 0.12]], vib: [14, 0.03], amp: [[0, 0], [0.2, 0.7], [0.85, 0.8], [1, 0]], gain: 0.35 });
    for (let k = 0; k < 9; k++) bell(out, sr, { at: 0.55 + k * 0.11, f: midiHz(PENTA[3 + k]), dur: 0.3, decay: 0.08, gain: 0.2, partials: GLOCK });
  }),
  thud: V([0.28, 0.3], (out, sr, rng, v) => {
    tone(out, sr, { dur: 0.25, f: [[0, 190 - v * 25], [0.35, 95], [1, 62]], harm: [[1, 1], [2, 0.35], [3, 0.15]], amp: [[0, 1], [0.35, 0.4], [1, 0]], attack: 0.005 });
    noise(out, sr, rng, { dur: 0.12, type: 'lp', f: 700, q: 0.7, amp: [[0, 1], [0.3, 0.35], [1, 0]], gain: 0.7 });
  }),
  rain: V([2.4, 2.4], (out, sr, rng) => {
    noise(out, sr, rng, { dur: 2.4, f: 2600, q: 0.6, amp: [[0, 0], [0.2, 1], [0.75, 1], [1, 0]], gain: 0.35 });
    for (let k = 0; k < 130; k++) {
      const at = rng() * 2.25;
      const fade = Math.min(1, at / 0.4, (2.35 - at) / 0.5);
      const f = 1100 + rng() * 2600;
      blip(out, sr, { at, f0: f, f1: f * 1.35, dur: 0.012 + rng() * 0.02, gain: (0.12 + rng() * 0.45) * fade, attack: 0.001 });
    }
  }),
  crunch: V([0.32, 0.36, 0.3], (out, sr, rng, v) => {
    crackle(out, sr, rng, 0, 0.07, 14, 1.3, 2200 + v * 300);
    crackle(out, sr, rng, 0.11, 0.12, 14, 0.9, 1600 + v * 200);
    tone(out, sr, { dur: 0.08, f: [[0, 220], [1, 110]], gain: 0.4 });
  }),
  grow: V([0.9], (out, sr) => {
    tone(out, sr, { dur: 0.9, f: [[0, 200], [0.7, 700], [1, 1050]], harm: [[1, 1], [2, 0.25], [3, 0.1]], vib: [12, 0.055], amp: [[0, 0], [0.1, 0.6], [0.8, 1], [1, 0]] });
    [72, 76, 79, 84].forEach((m, k) => bell(out, sr, { at: 0.12 + k * 0.17, f: midiHz(m), dur: 0.25, decay: 0.08, gain: 0.25, partials: GLOCK }));
  }),
  shrink: V([0.85], (out, sr) => {
    tone(out, sr, { dur: 0.85, f: [[0, 1100], [0.3, 640], [1, 170]], harm: [[1, 1], [2, 0.25], [3, 0.1]], vib: [12, 0.055], amp: [[0, 0], [0.08, 1], [0.7, 0.7], [1, 0]] });
    [84, 79, 76, 72].forEach((m, k) => bell(out, sr, { at: 0.08 + k * 0.16, f: midiHz(m), dur: 0.22, decay: 0.07, gain: 0.25, partials: GLOCK }));
  }),
  slurp: V([0.75, 0.85], (out, sr, rng, v) => {
    const d = out.length / sr;
    const fc = curve([[0, 450], [0.8, 2100 + v * 400], [1, 2600]]);
    const tmp = new Float32Array(out.length);
    noise(tmp, sr, rng, { dur: d, f: [[0, 450], [0.8, 2100 + v * 400], [1, 2600]], q: 6, amp: [[0, 0], [0.15, 1], [0.85, 0.9], [1, 0]] });
    let ph = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      ph += (TAU * fc(t / d) * 0.5) / sr;
      const gurgle = 0.45 + 0.55 * Math.max(0, Math.sin(TAU * (19 + 8 * v) * t));
      out[i] += (tmp[i] * 2 + 0.12 * Math.sin(ph)) * gurgle * Math.min(1, t / 0.05, (d - t) / 0.03);
    }
    blip(out, sr, { at: d - 0.09, f0: 320, f1: 1100, dur: 0.07, gain: 0.7 });
  }),
  freeze: V([1.2], (out, sr, rng) => {
    for (let k = 0; k < 22; k++) {
      const f = 2100 + rng() * 2600 + (22 - k) * 60;
      bell(out, sr, { at: k * 0.032 + rng() * 0.02, f, dur: 0.35, decay: 0.09, gain: 0.45 * (1 - k / 35), partials: [[1, 1, 1], [1.51, 0.4, 0.6], [2.37, 0.2, 0.4]] });
    }
    noise(out, sr, rng, { dur: 0.8, type: 'hp', f: 5200, q: 0.7, amp: [[0, 0], [0.3, 1], [1, 0]], gain: 0.12 });
    echo(out, sr, 0.11, 0.3, 0.3);
  }),
  fire: V([1.1, 1.0], (out, sr, rng) => {
    const d = out.length / sr;
    noise(out, sr, rng, { dur: d, type: 'lp', f: [[0, 300], [0.3, 1900], [1, 500]], q: 0.9, amp: [[0, 0], [0.25, 1], [0.6, 0.6], [1, 0]], gain: 1.1 });
    crackle(out, sr, rng, 0.15, d - 0.25, 40, 0.8, 2800);
  }),
  popcorn: V([1.5, 1.5], (out, sr, rng) => {
    let at = 0.01;
    let k = 0;
    while (at < 1.38) {
      const f = 450 + rng() * 650;
      blip(out, sr, { at, f0: f, f1: f * 2.6, dur: 0.035, gain: 0.55 + rng() * 0.45, attack: 0.0015 });
      noise(out, sr, rng, { at, dur: 0.012, f: 2500 + rng() * 2000, q: 1, amp: [[0, 1], [1, 0]], gain: 0.8 });
      // a few, then a flurry, then stragglers
      const mid = 1 - Math.abs(at - 0.65) / 0.75;
      at += 0.025 + rng() * (0.19 - 0.15 * Math.max(0, mid));
      k++;
    }
  }),
  click: V([0.045], (out, sr, rng) => {
    bell(out, sr, { f: 1650, dur: 0.045, decay: 0.008, partials: [[1, 1, 1], [0.5, 0.5, 1.2]] });
    noise(out, sr, rng, { dur: 0.006, f: 3000, q: 1, amp: [[0, 1], [1, 0]], gain: 0.4 });
  }),
  squeak: V([0.45, 0.4, 0.5], (out, sr, rng, v) => {
    const f = [950, 1150, 820][v];
    const harm = [[1, 1], [2, 0.45], [3, 0.3], [4, 0.1]];
    tone(out, sr, { dur: 0.17, f: [[0, f * 0.8], [0.4, f * 1.25], [1, f * 1.2]], harm, amp: [[0, 0], [0.15, 1], [0.8, 0.8], [1, 0]], vib: [45, 0.015] });
    tone(out, sr, { at: 0.2, dur: out.length / sr - 0.2, f: [[0, f * 1.1], [1, f * 0.7]], harm, amp: [[0, 0], [0.15, 0.7], [0.7, 0.5], [1, 0]], vib: [45, 0.015] });
    noise(out, sr, rng, { dur: 0.3, f: f * 2.5, q: 3, gain: 0.15 });
  }),
  drum: V([0.35, 0.3], (out, sr, rng, v) => {
    const f = v ? 240 : 175;
    tone(out, sr, { dur: out.length / sr, f: [[0, f * 1.7], [0.12, f], [1, f * 0.72]], harm: [[1, 1], [1.59, 0.35], [2.14, 0.18]], amp: [[0, 1], [0.2, 0.45], [0.5, 0.15], [1, 0]], attack: 0.002 });
    noise(out, sr, rng, { dur: 0.05, f: 1400, q: 0.8, amp: [[0, 1], [1, 0]], gain: 0.7 });
  }),
  twinkle: V([0.9, 0.9, 0.9], (out, sr, rng, v) => {
    const seq = [[91, 96, 93, 100], [96, 91, 98, 103], [93, 100, 96, 98]][v];
    seq.forEach((m, k) => bell(out, sr, { at: k * 0.12, f: midiHz(m), dur: 0.5, decay: 0.15, partials: GLOCK, gain: 1 - k * 0.12 }));
  }),
};
