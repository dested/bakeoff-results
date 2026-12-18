// RIM RIOT audio — original music, written as step-sequencer patterns (16 steps per bar) and played by
// small synth voices. Works on any BaseAudioContext; the live engine schedules with a look-ahead window.
import { mtof } from './core.js';

const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function midi(tok) {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(tok);
  if (!m) return null;
  return 12 * (parseInt(m[3], 10) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

// ---- instruments: (k, out, t, freq(s), dur, vel) ----------------------------------------------------------------
const INST = {
  kick(k, out, t, f, dur, v) {
    k.tone(out, t, { f0: 168, f1: 47, glide: 0.075, a: 0.0015, d: 0.26, peak: 0.6 * v });
    k.tone(out, t, { type: 'triangle', f0: 320, f1: 90, glide: 0.02, a: 0.001, d: 0.03, peak: 0.35 * v });
  },
  snare(k, out, t, f, dur, v) {
    k.burst(out, t, { f0: 1900, q: 0.6, a: 0.001, d: 0.19, peak: 0.7 * v });
    k.burst(out, t, { ft: 'highpass', f0: 5200, q: 0.7, a: 0.001, d: 0.13, peak: 0.28 * v });
    k.tone(out, t, { type: 'triangle', f0: 215, f1: 165, glide: 0.05, a: 0.001, d: 0.1, peak: 0.5 * v });
  },
  clap(k, out, t, f, dur, v) {
    for (const dt of [0, 0.011, 0.023]) k.burst(out, t + dt, { f0: 1300, q: 1.3, a: 0.001, d: 0.028, peak: 0.45 * v });
    k.burst(out, t + 0.032, { f0: 1250, q: 1.1, a: 0.001, d: 0.16, peak: 0.42 * v });
  },
  hat(k, out, t, f, dur, v) { k.burst(out, t, { ft: 'highpass', f0: 8200, q: 0.9, a: 0.001, d: 0.04, peak: 0.32 * v }); },
  ohat(k, out, t, f, dur, v) { k.burst(out, t, { ft: 'highpass', f0: 7400, q: 0.9, a: 0.002, d: 0.24, peak: 0.24 * v }); },
  shaker(k, out, t, f, dur, v) { k.burst(out, t, { f0: 6800, q: 1.2, a: 0.012, d: 0.045, peak: 0.14 * v }); },
  rim(k, out, t, f, dur, v) {
    k.tone(out, t, { f0: 1720, a: 0.0008, d: 0.025, peak: 0.3 * v });
    k.tone(out, t, { type: 'triangle', f0: 470, a: 0.0008, d: 0.035, peak: 0.35 * v });
    k.burst(out, t, { ft: 'highpass', f0: 3000, q: 0.7, a: 0.0005, d: 0.012, peak: 0.25 * v });
  },
  cow(k, out, t, f, dur, v) {
    const bp = k.bq('bandpass', 900, 1.4); bp.connect(out);
    k.tone(bp, t, { type: 'square', f0: 587, a: 0.001, d: 0.14, peak: 0.3 * v });
    k.tone(bp, t, { type: 'square', f0: 845, a: 0.001, d: 0.11, peak: 0.3 * v });
  },
  tom(k, out, t, f, dur, v) {
    k.tone(out, t, { f0: f * 1.5, f1: f * 0.8, glide: 0.1, a: 0.002, d: 0.24, peak: 0.8 * v });
    k.burst(out, t, { f0: f * 4, q: 0.8, a: 0.001, d: 0.03, peak: 0.2 * v });
  },
  crash(k, out, t, f, dur, v) {
    k.burst(out, t, { ft: 'highpass', f0: 4200, q: 0.7, a: 0.002, d: 1.3, peak: 0.3 * v });
    k.burst(out, t, { f0: 8500, q: 1.5, a: 0.002, d: 0.8, peak: 0.2 * v });
  },
  // funky resonant synth bass
  bass(k, out, t, f, dur, v) {
    const end = t + dur + 0.08;
    const lp = k.bq('lowpass', 400, 6);
    k.xline(lp.frequency, t, [[0, Math.min(3200, f * 14)], [0.09, f * 4], [dur + 0.05, f * 2.2]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.005, 0.3 * v], [Math.max(0.03, dur * 0.7), 0.23 * v], [dur, 0.19 * v], [dur + 0.045, 0]]);
    const o1 = k.osc('sawtooth', f, t, end), o2 = k.osc('square', f, t, end); o2.detune.value = 9;
    const g2 = k.gain(0.45); o1.connect(lp); o2.connect(g2); g2.connect(lp);
    const sub = k.osc('sine', f, t, end); const sg = k.gain(0.4); sub.connect(sg); sg.connect(g);
    lp.connect(g); g.connect(out);
  },
  // short chord stab (brass/orchestra-hit flavour)
  stab(k, out, t, fs, dur, v) {
    const end = t + dur + 0.14;
    const lp = k.bq('lowpass', 500, 1.8);
    k.xline(lp.frequency, t, [[0, 500], [0.018, 4200], [dur + 0.1, 1100]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.006, 0.13 * v], [dur, 0.085 * v], [dur + 0.1, 0]]);
    for (const f of fs) for (const det of [-9, 8]) { const o = k.osc('sawtooth', f, t, end); o.detune.value = det; o.connect(lp); }
    lp.connect(g); g.connect(out);
  },
  // sustained brass section for fanfares
  brass(k, out, t, fs, dur, v) {
    const end = t + dur + 0.16;
    const lp = k.bq('lowpass', 500, 1.2);
    k.xline(lp.frequency, t, [[0, 600], [0.05, 3400], [dur + 0.1, 1800]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.025, 0.13 * v], [dur, 0.105 * v], [dur + 0.12, 0]]);
    for (const f of fs) for (const det of [-6, 7]) { const o = k.osc('sawtooth', f, t, end); o.detune.value = det; o.connect(lp); }
    lp.connect(g); g.connect(out);
  },
  organ(k, out, t, fs, dur, v) {
    const end = t + dur + 0.06;
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.004, 0.17 * v], [dur, 0.14 * v], [dur + 0.03, 0]]);
    for (const f of fs) { const o = k.osc('organ', f, t, end); o.detune.value = 4; o.connect(g); }
    k.burst(out, t, { f0: 2400, q: 1, a: 0.001, d: 0.012, peak: 0.05 * v }); // key click
    g.connect(out);
  },
  // electric piano-ish tine
  ep(k, out, t, fs, dur, v) {
    const len = Math.max(0.25, dur * 1.6), end = t + len + 0.05;
    const g = k.gain(0);
    k.perc(g.gain, t, 0.2 * v, 0.004, len);
    for (const f of fs) { const o = k.osc('ep', f, t, end); o.connect(g); }
    const trem = k.gain(1); const l = k.osc('sine', 5.2, t, end); const ld = k.gain(0.18); l.connect(ld); ld.connect(trem.gain);
    g.connect(trem); trem.connect(out);
  },
  // lead synth with delayed vibrato
  lead(k, out, t, f, dur, v) {
    const end = t + dur + 0.1;
    const lp = k.bq('lowpass', 1200, 2.5);
    k.xline(lp.frequency, t, [[0, 1400], [0.03, 5200], [dur + 0.06, 2400]]);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.008, 0.22 * v], [dur, 0.17 * v], [dur + 0.07, 0]]);
    const o1 = k.osc('pulse', f, t, end), o2 = k.osc('sawtooth', f, t, end); o2.detune.value = 11;
    const g2 = k.gain(0.4); o1.connect(lp); o2.connect(g2); g2.connect(lp);
    if (dur > 0.2) {
      const l = k.osc('sine', 5.6, t, end); const lg = k.gain(0);
      lg.gain.setValueAtTime(0, t + 0.14); lg.gain.linearRampToValueAtTime(f * 0.011, t + 0.3);
      l.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    }
    lp.connect(g); g.connect(out);
  },
  // plucky arpeggio voice
  pluck(k, out, t, f, dur, v) {
    const lp = k.bq('lowpass', 800, 3);
    k.xline(lp.frequency, t, [[0, 5000], [0.1, 700]]);
    lp.connect(out);
    k.tone(lp, t, { type: 'sawtooth', f0: f, a: 0.002, d: 0.13, peak: 0.3 * v });
  },
  pad(k, out, t, fs, dur, v) {
    const end = t + dur + 0.4;
    const lp = k.bq('lowpass', 1100, 0.7);
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.12, 0.05 * v], [dur, 0.05 * v], [dur + 0.35, 0]]);
    for (const f of fs) for (const det of [-11, 10]) { const o = k.osc('sawtooth', f, t, end); o.detune.value = det; o.connect(lp); }
    lp.connect(g); g.connect(out);
  },
};
const DRUM_VEL = { x: 0.8, X: 1.0, o: 0.45 };

// ---- songs -------------------------------------------------------------------------------------------------------
// Drum tracks: 16-char strings ('x' hit, 'X' accent, 'o' ghost). Melodic tracks: 16 space-separated tokens per bar
// (note name, chord name from `chords`, '.' rest, '-' hold). pat[] wraps if shorter than the song.
const CH = {
  Em: 'e3 g3 b3 d4', C: 'c3 e3 g3 b3', D: 'd3 f#3 a3 d4', G: 'g3 b3 d4 g4', Am: 'a3 c4 e4 g4', B7: 'b2 d#3 a3 d4',
  Dm: 'd4 f4 a4 c5', G9: 'f4 a4 b4 d5', Bb: 'a#3 d4 f4 a4', A7: 'c#4 e4 g4 a4', F: 'f3 a3 c4 e4',
  DM: 'd4 f#4 a4 d5', GM: 'd4 g4 b4 d5', AM: 'e4 a4 c#5 e5', BbM: 'd4 f4 a#4 d5', CM: 'e4 g4 c5 e5',
};

const TITLE_BASS = [
  'e2 . . e2 . . e3 . . d3 e3 . . . b2 d3',
  'e2 . . e2 . . e3 . . . g2 . a2 . b2 .',
  'c2 . . c2 . . c3 . . g2 c3 . . . e2 g2',
  'd2 . . d2 . . d3 . . a2 d3 . . f#2 a2 b2',
  'e2 . . e2 . . e3 . . d3 e3 . g2 . a2 .',
  'g2 . . g2 . . g3 . . d3 g3 . . . b2 d3',
  'a2 . . a2 . . a3 . . e3 a3 . . . c3 e3',
  'b2 . . b2 . . b2 . d#3 . f#3 . a3 . b3 .',
];
const TITLE_LEAD = [
  'e5 - . e5 g5 . e5 . d5 . e5 - - . . .',
  '. . b4 . d5 . e5 . g5 - e5 . d5 . b4 .',
  'c5 - . c5 e5 . c5 . b4 . c5 - - . . .',
  '. . a4 . d5 . f#5 . a5 - f#5 . a5 . b5 -',
  'e5 - . d5 . b4 . . g4 . a4 . b4 - . .',
  'd5 - . b4 . g4 . . d5 . g5 . b5 - . .',
  'c5 - . a4 . e5 . . a5 . c6 . e6 - - .',
  'd#5 - . . f#5 - . . b4 . d#5 . f#5 . b5 -',
];
const TITLE_STAB = [
  '. . . Em . . Em . . . Em - . . . .',
  '. . . Em . . Em . . . . . Em . Em .',
  '. . . C . . C . . . C - . . . .',
  '. . . D . . D . . . . . D . D -',
  '. . . Em . . Em . . . Em - . . . .',
  '. . . G . . G . . . . . G . G .',
  '. . . Am . . Am . . . Am - . . . .',
  'B7 - . . B7 - . . B7 . B7 . B7 B7 B7 B7',
];

export const SONGS = {
  title: {
    bpm: 116, swing: 0.2, bars: 8, gain: 0.62, tracks: [
      { inst: 'kick', vol: 1.0, pat: ['x..x..x...x..x..', 'x..x..x..xx.....', 'x..x..x...x..x..', 'x..x..x..xx...x.'] },
      { inst: 'snare', vol: 0.9, pat: ['....X..o....X...', '....X..o....X..o', '....X..o....X...', '....X..o....X.xx'] },
      { inst: 'clap', vol: 0.7, pat: ['....x.......x...'] },
      { inst: 'hat', vol: 0.8, pat: ['X.xoX.xoX.xoX.x.', 'X.xoX.xoX.xoX.xo'] },
      { inst: 'ohat', vol: 0.7, pat: ['..............x.', '................'] },
      { inst: 'cow', vol: 0.35, pat: ['................', '................', '................', '................', '..x...x...x..x..', '..x...x...x..x..', '..x...x...x..x..', '..x...x.x.x.x.x.'] },
      { inst: 'crash', vol: 0.8, pat: ['X...............', '................', '................', '................'] },
      { inst: 'tom', vol: 0.6, pat: ['................', '................', '................', '................', '................', '................', '................', '............g2 e2 d2 b1'], melodic: true },
      { inst: 'bass', vol: 1.0, pat: TITLE_BASS },
      { inst: 'stab', vol: 1.0, pat: TITLE_STAB, chords: true, len: 0.8 },
      { inst: 'lead', vol: 1.0, pat: TITLE_LEAD, echo: 0.22 },
      { inst: 'organ', vol: 0.55, chords: true, len: 0.5, pat: [
        '. . . . . . . . . . . . . . . .', '. . . . . . . . . . Em . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . D . . . . .',
        'Em . . . . . . . Em . . . . . . .', 'G . . . . . . . G . . . . . . .', 'Am . . . . . . . Am . . . . . . .', '. . . . . . . . . . . . . . . .'] },
    ],
  },
  menu: {
    bpm: 116, swing: 0.2, bars: 8, gain: 0.55, tracks: [
      { inst: 'kick', vol: 0.7, pat: ['x.........x.....', 'x......x..x.....'] },
      { inst: 'rim', vol: 0.8, pat: ['....x.......x...', '....x.......x..o'] },
      { inst: 'hat', vol: 0.55, pat: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.xox.x.'] },
      { inst: 'shaker', vol: 0.8, pat: ['.x.x.x.x.x.x.x.x'] },
      { inst: 'bass', vol: 0.8, pat: [
        'e2 - . . . . e2 . . . e3 . . . b2 .', 'e2 - . . . . e2 . . . g2 . a2 . b2 .',
        'c2 - . . . . c2 . . . c3 . . . g2 .', 'd2 - . . . . d2 . . . d3 . . f#2 a2 .',
        'e2 - . . . . e2 . . . e3 . . . b2 .', 'g2 - . . . . g2 . . . g3 . . . d3 .',
        'a2 - . . . . a2 . . . a3 . . . e3 .', 'b2 - . . . . b2 . . . f#3 . a3 . b3 .'] },
      { inst: 'ep', vol: 1.0, chords: true, pat: [
        'Em - - - - - . Em - - . . . . . .', 'Em - - - - - . Em - - . . . . Em .',
        'C - - - - - . C - - . . . . . .', 'D - - - - - . D - - . . . . D .',
        'Em - - - - - . Em - - . . . . . .', 'G - - - - - . G - - . . . . G .',
        'Am - - - - - . Am - - . . . . . .', 'B7 - - - - - . B7 - - . . B7 . B7 .'] },
      { inst: 'pad', vol: 0.8, chords: true, pat: [
        'Em - - - - - - - - - - - - - - -', '. . . . . . . . . . . . . . . .', 'C - - - - - - - - - - - - - - -', 'D - - - - - - - - - - - - - - -',
        'Em - - - - - - - - - - - - - - -', 'G - - - - - - - - - - - - - - -', 'Am - - - - - - - - - - - - - - -', 'B7 - - - - - - - - - - - - - - -'] },
      { inst: 'lead', vol: 0.5, echo: 0.3, pat: [
        'e5 - . e5 g5 . e5 . d5 . e5 - - . . .', '. . . . . . . . . . . . . . . .',
        'c5 - . c5 e5 . c5 . b4 . c5 - - . . .', '. . . . . . . . . . . . a4 . b4 .',
        'e5 - . d5 . b4 . . g4 . a4 . b4 - . .', '. . . . . . . . . . . . . . . .',
        'c5 - . a4 . e5 . . a5 - - - . . . .', '. . . . . . . . b4 . d#5 . f#5 - - .'] },
    ],
  },
  game: {
    bpm: 106, swing: 0.17, bars: 8, gain: 0.42, tracks: [
      { inst: 'kick', vol: 1.0, pat: ['x.....x...x.....', 'x.....x..x.x....'] },
      { inst: 'snare', vol: 0.8, pat: ['....X.......X...', '....X.......X..o'] },
      { inst: 'hat', vol: 0.7, pat: ['x.xox.x.x.xox.x.', 'x.x.x.xox.x.x.xo'] },
      { inst: 'ohat', vol: 0.5, pat: ['................', '..............x.'] },
      { inst: 'shaker', vol: 0.6, pat: ['.x.x.x.x.x.x.x.x'] },
      { inst: 'bass', vol: 1.0, pat: [
        'd2 . . d2 . . . f2 . g2 . . a2 . c3 .', 'd2 . . d2 . . . c3 d3 . . a2 . c3 . .',
        'g2 . . g2 . . . f2 . g2 . . b2 . d3 .', 'g2 . . g2 . . . d3 f3 . . d3 . b2 a2 .',
        'd2 . . d2 . . . f2 . g2 . . a2 . c3 .', 'd2 . . d2 . . . c3 d3 . . a2 . c3 . .',
        'a#2 . . a#2 . . . a2 . a#2 . . d3 . f3 .', 'a2 . . a2 . . . g2 . a2 . . c#3 . e3 g3'] },
      { inst: 'organ', vol: 0.8, chords: true, len: 0.55, pat: [
        '. . Dm . . . . Dm . . Dm . . . . .', '. . Dm . . . . Dm . . . . . Dm . .',
        '. . G9 . . . . G9 . . G9 . . . . .', '. . G9 . . . . G9 . . . . . G9 . .',
        '. . Dm . . . . Dm . . Dm . . . . .', '. . Dm . . . . Dm . . . . . Dm . .',
        '. . Bb . . . . Bb . . Bb . . . . .', '. . A7 . . . . A7 . . A7 . A7 . A7 .'] },
      { inst: 'pluck', vol: 0.7, pat: [
        '. . . . . . . . . . . . . . . .', '. . . . . . . . a4 . c5 d5 . . . .',
        '. . . . . . . . . . . . . . . .', '. . . . . . . . d5 . f5 d5 . g5 . .',
        '. . . . . . . . . . . . . . . .', '. . . . . . . . a4 . c5 d5 . f5 . .',
        '. . . . . . . . . . . . . . . .', 'e5 . . . c#5 . . . a4 . c#5 . e5 . g5 .'] },
    ],
  },
  tense: {
    bpm: 132, swing: 0, bars: 8, gain: 0.5, tracks: [
      { inst: 'kick', vol: 1.0, pat: ['x...x...x...x...', 'x...x...x...x.x.', 'x...x...x...x...', 'x...x...x..xx.x.'] },
      { inst: 'snare', vol: 0.85, pat: ['....X.......X...', '....X.......X...', '....X.......X...', '....X.......Xoxx'] },
      { inst: 'clap', vol: 0.6, pat: ['....x.......x...'] },
      { inst: 'hat', vol: 0.75, pat: ['xoxoxoxoxoxoxoxo'] },
      { inst: 'ohat', vol: 0.6, pat: ['..x...x...x...x.'] },
      { inst: 'crash', vol: 0.7, pat: ['X...............', '................', '................', '................'] },
      { inst: 'bass', vol: 1.0, pat: [
        'e2 . e2 e3 . e2 e2 . e2 e3 . e2 e2 . g2 a2', 'e2 . e2 e3 . e2 e2 . e2 e3 . e2 d3 . e3 .',
        'c2 . c2 c3 . c2 c2 . c2 c3 . c2 c2 . e2 g2', 'b1 . b1 b2 . b1 b1 . b1 b2 . b1 d#2 . f#2 a2',
        'e2 . e2 e3 . e2 e2 . e2 e3 . e2 e2 . g2 a2', 'g2 . g2 g3 . g2 g2 . g2 g3 . g2 g2 . b2 d3',
        'f2 . f2 f3 . f2 f2 . f2 f3 . f2 f2 . a2 c3', 'b1 . b1 b2 . b1 b1 . b1 b2 . b1 d#2 f#2 a2 b2'] },
      { inst: 'pluck', vol: 0.6, pat: [
        'e4 b4 e5 b4 g4 b4 e5 b4 e4 b4 e5 b4 g4 b4 e5 b4', 'e4 b4 e5 b4 g4 b4 e5 b4 e4 b4 e5 b4 g4 b4 e5 b4',
        'c4 g4 c5 g4 e4 g4 c5 g4 c4 g4 c5 g4 e4 g4 c5 g4', 'b3 f#4 b4 f#4 d#4 f#4 a4 f#4 b3 f#4 b4 f#4 d#4 f#4 a4 f#4',
        'e4 b4 e5 b4 g4 b4 e5 b4 e4 b4 e5 b4 g4 b4 e5 b4', 'g4 d5 g5 d5 b4 d5 g5 d5 g4 d5 g5 d5 b4 d5 g5 d5',
        'f4 c5 f5 c5 a4 c5 f5 c5 f4 c5 f5 c5 a4 c5 f5 c5', 'b3 f#4 b4 f#4 d#4 f#4 a4 f#4 b3 f#4 b4 f#4 d#4 f#4 a4 f#4'] },
      { inst: 'stab', vol: 0.9, chords: true, len: 0.8, pat: [
        'Em . . Em . . Em . . . . . . . . .', '. . . Em . . Em . . . . . Em . . .',
        'C . . C . . C . . . . . . . . .', 'B7 . . B7 . . B7 . . . B7 . B7 . B7 .',
        'Em . . Em . . Em . . . . . . . . .', 'G . . G . . G . . . . . G . . .',
        'F . . F . . F . . . . . . . . .', 'B7 . . B7 . . B7 . B7 . B7 . B7 B7 B7 B7'] },
      { inst: 'lead', vol: 0.8, echo: 0.2, pat: [
        'b5 - - - . . g5 . a5 - - - . . g5 .', 'e5 - - - . . . . . . b4 . e5 . g5 .',
        'c6 - - - . . b5 . g5 - - - . . e5 .', 'f#5 - - - . . a5 . b5 - d#6 - f#6 - - -',
        'b5 - - - . . g5 . a5 - - - . . g5 .', 'd6 - - - . . b5 . g5 - - - . . d5 .',
        'c6 - - - . . a5 . f5 - - - a5 . c6 .', 'b4 . b4 . d#5 . d#5 . f#5 . f#5 . a5 . b5 .'] },
    ],
  },
  victory: {
    bpm: 124, swing: 0.1, bars: 4, gain: 0.6, tracks: [
      { inst: 'kick', vol: 1.0, pat: ['x...x...x...x...', 'x...x...x...x.x.', 'x...x...x...x...', 'x..x..x.x...x...'] },
      { inst: 'snare', vol: 0.85, pat: ['....X.......X...', '....X.......X.xx', '....X.......X...', '....X..x..x.Xxxx'] },
      { inst: 'clap', vol: 0.6, pat: ['....x.......x...'] },
      { inst: 'hat', vol: 0.7, pat: ['x.x.x.x.x.x.x.x.'] },
      { inst: 'ohat', vol: 0.6, pat: ['..x...x...x...x.'] },
      { inst: 'crash', vol: 0.9, pat: ['X...............', '................', 'X...............', 'X...............'] },
      { inst: 'bass', vol: 1.0, pat: [
        'd2 . d2 d2 d2 . d3 . d2 . d2 d2 d2 . a2 .', 'g2 . g2 g2 g2 . g3 . a2 . a2 a2 a2 . e3 .',
        'a#2 . a#2 a#2 a#2 . a#3 . c3 . c3 c3 c3 . c4 .', 'd3 . d3 d3 d3 . d2 . d2 . a2 . d3 . . .'] },
      { inst: 'brass', vol: 1.0, chords: true, pat: [
        'DM - - . DM . DM - - - - - . . . .', 'GM - - . GM . GM - AM - - - - - . .',
        'BbM - - . BbM . BbM - CM - - . CM . CM -', 'DM - - - - - - - - - - - . . . .'] },
      { inst: 'lead', vol: 1.0, echo: 0.2, pat: [
        'd5 . d5 d5 f#5 - a5 - d6 - - - a5 - f#5 -', 'g5 . g5 g5 b5 - d6 - c#6 - - - a5 - e5 -',
        'a#5 . a#5 a#5 d6 - f6 - e6 . e6 e6 g6 - e6 -', 'f#6 - - - - - d6 - a5 - d6 - f#6 - - -'] },
    ],
  },
};
export const SONG_NAMES = Object.keys(SONGS);

function compile(song) {
  if (song._c) return song._c;
  const total = song.bars * 16;
  const steps = [];
  for (let i = 0; i < total; i++) steps.push([]);
  for (const tr of song.tracks) {
    const fn = INST[tr.inst];
    const drum = typeof tr.pat[0] === 'string' && !tr.pat[0].includes(' ') && !tr.melodic && !tr.chords;
    for (let bar = 0; bar < song.bars; bar++) {
      const src = tr.pat[bar % tr.pat.length];
      if (drum) {
        for (let s = 0; s < 16; s++) {
          const c = src[s];
          if (DRUM_VEL[c]) steps[bar * 16 + s].push({ fn, f: 0, len: 1, vel: DRUM_VEL[c] * tr.vol, tr });
        }
        continue;
      }
      let toks = src.trim().split(/\s+/);
      if (toks.length !== 16 && toks.length === 1) toks = src.split(''); // compact drum-like string with notes at the end
      if (toks.length !== 16) { // mixed: leading dots as single chars then spaced notes
        const lead = /^(\.*)(.*)$/.exec(src.replace(/\s+/g, ' ').trim());
        toks = lead[1].split('').concat(lead[2].trim().split(' ').filter(Boolean));
        while (toks.length < 16) toks.push('.');
      }
      let last = null;
      for (let s = 0; s < 16; s++) {
        const tk = toks[s];
        if (tk === '.' || tk === undefined) { last = null; continue; }
        if (tk === '-') { if (last) last.len += 1; continue; }
        let f;
        if (tr.chords) { const ch = CH[tk]; if (!ch) { last = null; continue; } f = ch.split(' ').map((n) => mtof(midi(n))); }
        else { const m = midi(tk); if (m === null) { last = null; continue; } f = mtof(m); }
        last = { fn, f, len: 1, vel: tr.vol, tr };
        steps[bar * 16 + s].push(last);
      }
    }
  }
  song._c = { steps, total, stepDur: 60 / song.bpm / 4 };
  return song._c;
}

// A song player: owns an output gain; `schedule(until)` queues every step that starts before `until`.
export function createSongPlayer(k, dest, name) {
  const song = SONGS[name];
  if (!song) return null;
  const { steps, total, stepDur } = compile(song);
  const ctx = k.ctx;
  const out = k.gain(0);
  const body = k.gain(song.gain);
  body.connect(out); out.connect(dest);
  // tempo-synced echo for leads
  const echoIn = k.gain(1), dl = k.delay(stepDur * 3, 1.5), fb = k.gain(0.33), elp = k.bq('lowpass', 2600, 0.6);
  echoIn.connect(dl); dl.connect(elp); elp.connect(fb); fb.connect(dl); elp.connect(body);
  const sends = new Map();
  function busFor(tr) {
    if (!tr.echo) return body;
    let b = sends.get(tr);
    if (!b) { b = k.gain(1); b.connect(body); const s = k.gain(tr.echo); b.connect(s); s.connect(echoIn); sends.set(tr, b); }
    return b;
  }
  const p = {
    name, song, out, step: 0, nextT: 0, started: false, stopAt: Infinity, stepDur,
    start(t0, fade = 0.25) {
      p.step = 0; p.nextT = t0; p.started = true;
      out.gain.cancelScheduledValues(t0);
      out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(1, t0 + fade);
    },
    fadeOut(t, fade = 0.7) {
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, fade / 3.5);
      p.stopAt = t + fade * 1.6;
    },
    fadeIn(t, fade = 0.4) {
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(1, t, fade / 3);
      p.stopAt = Infinity;
    },
    // skip ahead (keeping the bar phase) if the clock ran past us, e.g. after a suspended context or throttled timers
    resync(now) {
      if (p.nextT < now + 0.005) {
        const skip = Math.ceil((now + 0.02 - p.nextT) / stepDur);
        p.step = (p.step + skip) % total; p.nextT += skip * stepDur;
      }
    },
    schedule(until) {
      let n = 0;
      while (p.nextT < until && p.nextT < p.stopAt && n++ < 256) {
        const tt = p.nextT + (p.step % 2 ? song.swing * stepDur : 0);
        const evs = steps[p.step];
        for (let i = 0; i < evs.length; i++) {
          const e = evs[i];
          const dur = e.len * stepDur * (e.tr.len || (e.len > 1 ? 0.96 : 0.86));
          try { e.fn(k, busFor(e.tr), tt, e.f, dur, e.vel); } catch (err) { /* never let one voice break the sequencer */ }
        }
        p.step = (p.step + 1) % total; p.nextT += stepDur;
      }
    },
    // time of the next bar line at or after t (for syncing chants)
    nextBeat() { return p.nextT + ((4 - (p.step % 4)) % 4) * stepDur; },
    dispose() { try { out.disconnect(); } catch (e) { /* ok */ } },
  };
  return p;
}
