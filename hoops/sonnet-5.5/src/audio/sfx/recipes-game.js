// Game-state sounds: horns, whistles, UI blips, turbo/fire and arcade stingers.
import { mtof, rn } from '../core/util.js';

const chord = (v, notes, o) => {
  const bus = v.bus({ lp: o.lp ?? 3200, shape: o.shape, gain: 1 });
  for (const n of notes) {
    for (const det of [-9, 9]) {
      v.tone({ type: o.type || 'sawtooth', f: mtof(n), det, t: o.t, a: o.a ?? 0.006, hold: o.hold ?? 0, d: o.d ?? 0.35, g: (o.g ?? 0.2) / notes.length * 2.2, dest: bus });
    }
  }
};

export const gameRecipes = {
  // end-of-game / end-of-quarter arena horn (~1.5 s): detuned saws + square, hard-clipped
  buzzer(v, o) {
    const p = o.pitch;
    const bus = v.bus({ shape: 'clip5', lp: 3400 });
    const parts = [[220, 'sawtooth', 0], [222.2, 'sawtooth', 0], [110.5, 'square', 0], [441, 'sawtooth', -6], [331, 'square', 4]];
    for (const [f, type, det] of parts) {
      v.tone({ type, f: f * p, to: f * p * 0.985, sweep: 1.6, det, a: 0.006, hold: 1.2, d: 0.28, g: 0.35, dest: bus, am: [63, 0.22, 'square'] });
    }
    v.noiseBurst({ kind: 'white', bp: [1600, null, 0.8], a: 0.01, hold: 1.2, d: 0.28, g: 0.06 });
    v.tone({ type: 'sawtooth', f: 55 * p, a: 0.01, hold: 1.2, d: 0.25, g: 0.3, lp: 400 });
  },
  // shot-clock horn (~0.7 s): higher, nasal, honking
  shotclock(v, o) {
    const p = o.pitch;
    const bus = v.bus({ shape: 'clip4' });
    for (const [f, type, det, g] of [[466, 'square', 0, 0.3], [470.5, 'square', 0, 0.3], [932, 'sawtooth', 0, 0.2], [1398, 'square', 6, 0.08]]) {
      v.tone({ type, f: f * p, det, a: 0.004, hold: 0.5, d: 0.12, g, dest: bus, bp: [1500, null, 0.7], am: [14, 0.12] });
    }
    v.noiseBurst({ kind: 'white', bp: [2200, null, 1.2], a: 0.004, hold: 0.5, d: 0.12, g: 0.05 });
  },
  // countdown / last-seconds beep
  beep(v, o) {
    const p = o.pitch;
    v.tone({ type: 'square', f: 1046 * p, a: 0.001, hold: 0.05, d: 0.03, g: 0.45, lp: 4200, shape: 'crush6' });
    v.tone({ type: 'sine', f: 2093 * p, a: 0.001, hold: 0.04, d: 0.03, g: 0.1 });
  },
  // referee pea whistle
  whistle(v, o) {
    const p = o.pitch;
    v.tone({ f: 2650 * p, to: 2950 * p, sweep: 0.06, a: 0.015, hold: 0.33, d: 0.09, g: 0.5, am: [24, 0.4], vib: [5.5, 25] });
    v.tone({ f: 2890 * p, to: 3180 * p, sweep: 0.06, a: 0.015, hold: 0.33, d: 0.09, g: 0.35, am: [27, 0.5] });
    v.noiseBurst({ kind: 'white', bp: [4300, null, 2], a: 0.015, hold: 0.33, d: 0.09, g: 0.18 });
  },

  // ---- UI -----------------------------------------------------------------------------------------------------------
  ui(v, o) {
    const p = o.pitch;
    v.tone({ type: 'square', f: 1175 * p, a: 0.001, hold: 0.015, d: 0.03, g: 0.3, lp: 5200, shape: 'crush6' });
  },
  uiok(v, o) {
    const p = o.pitch;
    [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => v.tone({ type: 'square', f: f * p, t: i * 0.045, a: 0.001, hold: 0.02, d: i === 3 ? 0.2 : 0.045, g: 0.26, lp: 5200, shape: 'crush6' }));
    v.tone({ type: 'triangle', f: 2637 * p, t: 0.135, a: 0.001, d: 0.2, g: 0.1 });
  },
  uiback(v, o) {
    const p = o.pitch;
    [659.3, 440].forEach((f, i) => v.tone({ type: 'square', f: f * p, t: i * 0.05, a: 0.001, hold: 0.02, d: 0.06, g: 0.26, lp: 4000, shape: 'crush6' }));
  },
  coin(v, o) {
    const p = o.pitch;
    v.tone({ type: 'square', f: 987.8 * p, a: 0.001, hold: 0.045, d: 0.01, g: 0.3, lp: 6000, shape: 'crush7' });
    v.tone({ type: 'square', f: 1318.5 * p, t: 0.055, a: 0.001, hold: 0.12, d: 0.3, g: 0.3, lp: 6000, shape: 'crush7' });
    v.tone({ type: 'sine', f: 2637 * p, t: 0.055, a: 0.001, d: 0.3, g: 0.08 });
  },
  // shot-meter tick (pitch rises toward the sweet spot)
  tick(v, o) {
    const p = o.pitch;
    v.tone({ f: 1750 * p, a: 0.0005, d: 0.022, g: 0.45 });
    v.noiseBurst({ kind: 'white', hp: 4500, a: 0.0003, d: 0.006, g: 0.2 });
  },
  // perfect-release ding: bell + sparkle
  perfect(v, o) {
    const p = o.pitch;
    v.ring(1568 * p, [[1, 0.5, 1], [2.01, 0.28, 0.65], [3.02, 0.2, 0.4], [4.2, 0.13, 0.25]], { d: 0.7, g: 0.8 });
    [1976, 2349, 2637, 3136].forEach((f, i) => v.tone({ type: 'triangle', f: f * p, t: 0.03 + i * 0.04, a: 0.002, d: 0.18, g: 0.09 }));
  },

  // ---- turbo / fire ----------------------------------------------------------------------------------------------------
  turboOn(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'white', bp: [450 * p, 3600 * p, 1], a: 0.09, d: 0.17, g: 0.65 });
    v.tone({ type: 'sawtooth', f: 125 * p, to: 540 * p, sweep: 0.22, a: 0.06, d: 0.17, g: 0.26, lp: [500, 2400, 1] });
    v.tone({ type: 'square', f: 250 * p, to: 1080 * p, sweep: 0.2, a: 0.06, d: 0.15, g: 0.06, lp: 3000, shape: 'crush5' });
  },
  turboEmpty(v, o) {
    const p = o.pitch;
    [0, 0.075, 0.16, 0.265].forEach((t, i) => {
      const g = 1 - i * 0.18;
      v.noiseBurst({ kind: 'white', t, bp: [560 - i * 70, null, 2.5], a: 0.002, d: 0.045, g: 0.55 * g });
      v.tone({ type: 'square', f: (190 - i * 20) * p, to: (100 - i * 10) * p, t, a: 0.002, d: 0.05, g: 0.25 * g, lp: 700 });
    });
  },
  // ignition: whump + roaring whoosh + rising saw
  fireOn(v, o) {
    const p = o.pitch;
    const dist = v.bus({ shape: 'clip3', lp: 3000 });
    v.tone({ f: 75 * p, to: 34 * p, sweep: 0.45, a: 0.003, d: 0.55, g: 0.9, dest: dist });
    v.noiseBurst({ kind: 'brown', lp: [400, 120], a: 0.003, d: 0.5, g: 0.85 });
    v.noiseBurst({ kind: 'white', bp: [260, 2800, 0.8], a: 0.3, d: 0.8, g: 0.85 });
    v.noiseBurst({ kind: 'pink', t: 0.1, bp: [900, 400, 0.6], a: 0.2, d: 0.9, g: 0.5 });
    v.tone({ type: 'sawtooth', f: 85 * p, to: 880 * p, sweep: 0.55, a: 0.3, d: 0.6, g: 0.28, lp: [350, 3200, 1], shape: 'clip3' });
    v.noiseBurst({ kind: 'crackle', t: 0.15, hp: 1800, a: 0.05, d: 1.1, g: 0.85 });
    for (let i = 0; i < 7; i++) v.tone({ f: rn(2200, 6500) * p, t: rn(0.25, 1.0), a: 0.001, d: rn(0.04, 0.12), g: 0.07 });
  },
  // sizzle out
  fireOut(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'white', hp: [3500, 8500], a: 0.03, d: 0.75, g: 0.55 });
    v.noiseBurst({ kind: 'crackle', hp: 2800, a: 0.01, d: 0.8, g: 0.85 });
    v.tone({ f: 420 * p, to: 70 * p, sweep: 0.6, a: 0.01, d: 0.55, g: 0.25, type: 'triangle' });
    v.noiseBurst({ kind: 'pink', bp: [1400, 300, 0.8], a: 0.02, d: 0.5, g: 0.3 });
  },

  // ---- arcade stingers -------------------------------------------------------------------------------------------------
  // "ta-DA!": two brass stabs + sparkle run
  cheerStab(v, o) {
    const p = o.pitch;
    const k = 12 * Math.log2(p);   // pitch option in semitones for the chords
    v.noiseBurst({ kind: 'white', hp: 3200, a: 0.001, d: 0.1, g: 0.35 });
    chord(v, [60 + k, 64 + k, 67 + k, 72 + k], { a: 0.006, d: 0.16, g: 0.55, lp: 3600 });
    chord(v, [67 + k, 71 + k, 74 + k, 79 + k], { t: 0.15, a: 0.006, hold: 0.12, d: 0.5, g: 0.65, lp: 4200 });
    v.tone({ type: 'sine', f: mtof(55 + k), to: mtof(43 + k), t: 0.15, a: 0.002, d: 0.4, g: 0.6 });
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => v.tone({ type: 'triangle', f: f * p, t: 0.3 + i * 0.045, a: 0.002, d: 0.25, g: 0.1 }));
  },
  // buzzer-beater: impact + crash + big major chord + rising shimmer
  buzzerBeater(v, o) {
    const p = o.pitch;
    const k = 12 * Math.log2(p);
    const dist = v.bus({ shape: 'clip3', lp: 3000 });
    v.tone({ f: 100 * p, to: 36 * p, sweep: 0.45, a: 0.001, d: 0.7, g: 0.9, dest: dist });
    v.noiseBurst({ kind: 'white', hp: [2600, 5500], a: 0.001, d: 1.4, g: 0.55 });
    v.noiseBurst({ kind: 'brown', lp: 500, a: 0.001, d: 0.4, g: 0.7 });
    chord(v, [48 + k, 55 + k, 60 + k, 64 + k, 67 + k, 72 + k], { t: 0.02, a: 0.01, hold: 0.45, d: 0.7, g: 0.8, lp: 3000 });
    chord(v, [72 + k, 76 + k, 79 + k], { t: 0.36, a: 0.01, hold: 0.25, d: 0.6, g: 0.5, lp: 5000 });
    v.ring(1568 * p, [[1, 0.35, 1], [2.01, 0.2, 0.7], [3.02, 0.12, 0.5]], { t: 0.02, d: 1.0, g: 0.7 });
    [1047, 1319, 1568, 2093, 2637, 3136, 4186].forEach((f, i) => v.tone({ type: 'triangle', f: f * p, t: 0.1 + i * 0.05, a: 0.002, d: 0.35, g: 0.08 }));
  },
};
