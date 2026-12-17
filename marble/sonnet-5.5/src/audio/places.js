// The ten places: harmony, tune and groove.
//
// tune: 8 bars of 8 half-beat slots. Even slots are the bounces on the beat (the tune proper); odd slots are
// what a half-beat bounce plays ('.' = a passing note chosen automatically).
// groove(g) is called once per beat and schedules that beat, including its off-beats.
// Offsets are in beats. g.rest / g.intro / g.busy (build or peak) / g.peak describe the section.

import { note, stack, above, below } from './theory.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const scaleOf = (root, ivs = MAJOR) => ivs.map((i) => (root + i) % 12);

function bars(list) {
  return list.map((bar) => bar.split(' ').map((t) => (t === '.' ? null : note(t))));
}

// low root in the bass register
const low = (g, p = g.ch.bass) => above(p, 38);
const fifth = (g) => above((g.ch.root + 7) % 12, 40);

export const PLACES = {
  nursery: {
    scale: scaleOf(0),
    lead: 'marimba',
    shine: 'glock',
    leadGain: 1.06,
    mix: 0.87, // backing trim, set by loudness measurement
    chords: ['C', 'F', 'C', 'G7', 'Am', 'F', 'C|G7', 'C'],
    tunes: [
      bars([
        'E5 . G5 . A5 . G5 .',
        'F5 . A5 . C6 . A5 .',
        'G5 . E5 . C5 . E5 .',
        'D5 . G5 . F5 E5 D5 .',
        'E5 . A5 . C6 . A5 .',
        'F5 . A5 . C6 . D6 .',
        'E6 . C6 . D6 . B5 .',
        'C6 . G5 . E5 . C5 .',
      ]),
      bars([
        'C6 . B5 C6 G5 . E5 .',
        'A5 . F5 . A5 . C6 .',
        'G5 . C6 . E6 . C6 .',
        'D6 . B5 . G5 . A5 B5',
        'C6 . A5 . E5 . A5 .',
        'A5 . C6 . F6 . C6 .',
        'E6 . G5 . D6 . F5 .',
        'C6 . E5 . G5 . C5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      if (b === 0) g.tone('bass', low(g), 0, 0.34, 0, 1.4);
      if (b === 2) g.tone('bass', fifth(g), 0, 0.26, 0, 1.2);
      if (b === 3 && g.busy) g.tone('bass', fifth(g) - 3 + 1, 0.5, 0.14, 0, 0.5);
      const c = stack(g.ch.pcs, 60, 4);
      const style = g.take % 3; // a new run brings a different accompaniment under the same tune
      if (style === 0 && (b === 1 || b === 3)) {
        g.tone('kalimba', c[1], 0, 0.085, -0.35);
        g.tone('kalimba', c[2], 0.02, 0.07, -0.2);
      } else if (style === 1) {
        g.tone('toypiano', c[1], 0.5, 0.042, -0.3);
        g.tone('toypiano', c[2], 0.5, 0.036, -0.15);
      } else if (style === 2) {
        g.tone('kalimba', c[[0, 2, 1, 2][b]], 0, 0.06, -0.4);
        g.tone('kalimba', c[[1, 3, 2, 3][b]], 0.5, 0.045, -0.1);
      }
      if (b === 0 && g.bar % 2 === 0 && !g.rest) g.tone('toypiano', c[0], 0, 0.06, 0.25);
      if (g.rest) {
        if (b === 0) g.pad([c[0], c[2]], 0, 4, 0.02);
      } else {
        if (!g.intro || g.bar > 0) g.perc('shaker', 0.5, 0.055 + 0.03 * g.I, 0.3, 1, b % 2);
        if (g.busy) g.perc('shaker', 0, 0.035, 0.3, 1.15, 1);
        if (g.busy && (b === 0 || b === 2)) g.perc('kick', 0, 0.2);
        if (g.busy && (b === 1 || b === 3)) g.perc('wb', 0, 0.06, -0.4, 0.9);
      }
      if (g.bar % 4 === 3 && b === 3 && !g.rest) {
        g.perc('wb', 0.5, 0.09, 0.4, 1.2);
        g.perc('wb', 0.75, 0.07, 0.4, 1.5);
      }
      if (g.bar % 4 === 0 && b === 0 && !g.rest) g.tone('glock', above(g.ch.root, 84), 0.5, 0.05, 0.45);
      if (g.peak) g.tone('toypiano', c[(b * 1 + 1) % c.length] + 12, 0.5, 0.045, 0.4);
    },
  },

  music: {
    scale: scaleOf(5),
    lead: 'xylo',
    shine: 'glock',
    leadGain: 1.22,
    mix: 0.9, // backing trim, set by loudness measurement
    chords: ['F', 'Bb', 'F', 'C7', 'Dm', 'Bb', 'C7', 'F'],
    tunes: [
      bars([
        'A5 . C6 . F5 . A5 .',
        'D6 C6 Bb5 . F5 . D5 .',
        'C6 . A5 . F5 G5 A5 .',
        'E5 . G5 . Bb5 . G5 .',
        'F5 . A5 . D6 . A5 .',
        'Bb5 . D6 . F6 . D6 .',
        'E6 . C6 . Bb5 . G5 .',
        'F5 . A5 . C6 . F6 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 57, 4);
      // oom-pah
      if (b === 0 || b === 2) {
        g.tone('bass', b === 0 ? low(g) : fifth(g), 0, 0.33, 0, 0.8);
        if (!g.rest) g.perc('kick', 0, 0.22);
      } else {
        for (let i = 0; i < 3; i++) g.tone('reed', c[i], 0, 0.04, -0.3 + i * 0.12, 0.28);
        if (!g.rest) g.perc('brush', 0, 0.075, 0.2);
      }
      if (g.busy) {
        g.perc('shaker', 0.5, 0.05 + 0.03 * g.I, 0.35, 1, b % 2);
        if (b === 1 || b === 3) g.perc('snare', 0, 0.05, 0.1);
      }
      if (g.peak) g.tone('toypiano', c[(b + 1) % 3] + 12, 0.5, 0.05, 0.3);
      if (g.bar % 4 === 3 && b === 3 && !g.rest) for (let i = 0; i < 4; i++) g.perc('snare', i / 4, 0.035 + i * 0.022, 0.1, 1.05);
      if (g.bar % 4 === 0 && b === 0 && g.bar > 0) g.perc('tink', 0, 0.05, 0.5, 0.55);
    },
  },

  garden: {
    scale: scaleOf(2),
    lead: 'kalimba',
    shine: 'glock',
    leadGain: 1.03,
    mix: 0.96, // backing trim, set by loudness measurement
    chords: ['D', 'G', 'D', 'A', 'Bm', 'G', 'A', 'D'],
    tunes: [
      bars([
        'F#5 . A5 . B5 . A5 .',
        'G5 . B5 . D6 . B5 .',
        'A5 . F#5 . D5 E5 F#5 .',
        'E5 . A5 . C#6 . B5 A5',
        'D6 . B5 . F#5 . B5 .',
        'B5 . G5 . D5 . G5 .',
        'A5 . C#6 . E6 . C#6 .',
        'D6 . A5 . F#5 . D5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 57, 4);
      const roll = [0, 2, 1, 3, 2, 3, 1, 2];
      g.tone('kalimba', c[roll[b * 2]], 0, 0.075, -0.4);
      if (!g.rest && (!g.intro || g.bar > 0)) g.tone('kalimba', c[roll[b * 2 + 1]], 0.5, 0.055, 0.4);
      if (b === 0) g.tone('bass', low(g), 0, 0.32, 0, 1.8);
      if (b === 2 && !g.rest) g.tone('bass', fifth(g), 0, 0.2, 0, 1.2);
      if (!g.rest) {
        g.perc('shaker', 0.5, 0.045 + 0.03 * g.I, 0.25, 0.9, b % 2);
        if (g.busy) {
          g.perc('shaker', 0.25, 0.022, 0.25, 1.1, 1);
          g.perc('shaker', 0.75, 0.03, 0.25, 1.1, 0);
          if (b === 0 || b === 2) g.perc('kick', 0, 0.15);
          if (b === 3) g.perc('wb', 0.5, 0.07, -0.3, 1.3);
        }
      }
      if (b === 0 && g.bar % 2 === 1) g.pad([c[0], c[1]], 0, 3.5, 0.018);
      if (g.r() < (g.rest ? 0.3 : 0.14)) g.perc('chirp', g.r() * 0.6, 0.03 + g.r() * 0.025, g.r() * 1.6 - 0.8, 0.9 + g.r() * 0.25, Math.floor(g.r() * 3));
    },
  },

  trains: {
    scale: scaleOf(7, [0, 2, 4, 5, 7, 9, 10, 11]),
    lead: 'toypiano',
    shine: 'glock',
    leadGain: 0.96,
    mix: 0.85, // backing trim, set by loudness measurement
    chords: ['G', 'G', 'C', 'G', 'Em', 'C', 'D7', 'G'],
    tunes: [
      bars([
        'D5 . G5 . B5 . G5 .',
        'D6 . B5 . G5 . A5 B5',
        'C6 . E6 . C6 . G5 .',
        'B5 . D6 . B5 . G5 .',
        'E5 . G5 . B5 . E6 .',
        'E6 . C6 . G5 . E5 .',
        'F#5 . A5 . C6 . A5 .',
        'G5 . B5 . D6 . G5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 55, 4);
      const acc = [0.17, 0.065, 0.1, 0.065];
      for (let i = 0; i < 4; i++) {
        if (g.rest && i % 2) continue;
        const v = acc[i] * (b % 2 ? 0.8 : 1) * (0.8 + 0.35 * g.I);
        g.perc('chug', i / 4, v, i < 2 ? -0.25 : 0.25, i === 0 ? 0.85 : 1.15, i % 2);
      }
      // walking bass
      const walk = [0, 4, 7, 9];
      const step = g.ch.pcs.includes((g.ch.root + 3) % 12) && b === 1 ? 3 : walk[b];
      g.tone('bass', above(g.ch.root, 38) + step, 0, b === 0 ? 0.32 : 0.23, 0, 0.8);
      if ((b === 1 || b === 3) && !g.rest) for (let i = 0; i < 3; i++) g.tone('reed', c[i], 0.5, 0.025, -0.3 + i * 0.3, 0.16);
      if (b === 0 && g.bar % 2 === 1 && !g.intro) {
        g.perc('wb', 0, 0.075, -0.5, 0.7);
        g.perc('wb', 0.25, 0.065, -0.5, 0.8);
      }
      if (b === 2 && (g.bar === 0 || g.bar === 4)) {
        const w = stack(g.ch.pcs, 76, 3);
        g.whistle([w[0], w[1]], 0, 0.3, 0.035);
        g.whistle([w[0], w[1]], 0.75, 0.85, 0.045);
      }
      if (g.peak) {
        g.perc('kick', 0, 0.2);
        g.tone('xylo', c[(b + 2) % 4] + 12, 0.5, 0.035, 0.45);
      }
    },
  },

  clockwork: {
    scale: scaleOf(9, [0, 2, 3, 5, 7, 8, 11]),
    lead: 'musicbox',
    shine: 'celesta',
    leadGain: 0.93,
    mix: 1.12, // backing trim, set by loudness measurement
    chords: ['Am', 'Am', 'Dm', 'E7', 'Am', 'F', 'E7', 'Am'],
    tunes: [
      bars([
        'A5 . E5 . C6 . E5 .',
        'B5 . C6 . A5 . E5 .',
        'D6 . A5 . F5 . A5 .',
        'G#5 . B5 . E6 . D6 .',
        'C6 . E6 . A5 . C6 .',
        'A5 . C6 . F6 . E6 .',
        'D6 . B5 . G#5 . E5 .',
        'A5 . E5 . A4 . E5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      g.perc('tick', 0, b === 0 ? 0.13 : 0.09, -0.3);
      g.perc('tock', 0.5, 0.075, 0.3);
      if (g.busy) {
        g.perc('tick', 0.25, 0.03 + 0.03 * g.I, -0.1, 1.3, 1);
        g.perc('tick', 0.75, 0.03 + 0.03 * g.I, 0.1, 1.3, 1);
      }
      // plucked bass, very dry
      g.tone('bass', b % 2 ? fifth(g) : low(g), 0, b === 0 ? 0.32 : 0.2, 0, 0.22);
      const c = stack(g.ch.pcs, 64, 4);
      if (!g.rest && (!g.intro || g.bar > 0)) {
        g.tone('musicbox', c[b % 3], 0.5, 0.042, b % 2 ? 0.45 : -0.45);
        if (g.peak) g.tone('musicbox', c[(b + 2) % 4], 0.75, 0.03, b % 2 ? -0.45 : 0.45);
      }
      if (b === 0 && g.busy) g.pad([c[0] - 12, c[1] - 12, c[2] - 12], 0, 4, 0.016 + 0.014 * g.I);
      if (b === 0 && g.busy) g.perc('kick', 0, 0.2);
      if (b === 2 && g.busy) g.perc('kick', 0, 0.13);
      if (g.bar === 7 && b === 3) for (let i = 0; i < 7; i++) g.perc('click', i / 8, 0.05 + i * 0.009, -0.5 + i * 0.15, 0.8 + i * 0.09);
    },
  },

  bath: {
    scale: scaleOf(3),
    lead: 'water',
    shine: 'glock',
    leadGain: 1.0,
    mix: 0.9, // backing trim, set by loudness measurement
    chords: ['Ebmaj7', 'Cm7', 'Fm7', 'Bb7', 'Gm7', 'Cm7', 'Fm7|Bb7', 'Eb'],
    tunes: [
      bars([
        'G5 . Bb5 . D6 . Bb5 .',
        'Eb6 . C6 . G5 . Bb5 .',
        'Ab5 . C6 . Eb6 . C6 .',
        'D6 . Bb5 . F5 G5 Ab5 .',
        'Bb5 . D6 . F6 . D6 .',
        'Eb6 . G5 . C6 . Eb6 .',
        'C6 . Ab5 . D6 . Bb5 .',
        'Eb6 . Bb5 . G5 . Eb5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 58, 4);
      if (b === 0) g.tone('bass', low(g), 0, 0.33, 0, 1.2);
      if (b === 1) g.tone('bass', fifth(g), 0.5, 0.2, 0, 0.4);
      if (b === 2) g.tone('bass', fifth(g), 0, 0.24, 0, 0.9);
      if (b === 0) g.pad([c[0], c[1], c[3]], 0, 4, 0.018);
      if (b === 1) for (let i = 1; i < 4; i++) g.tone('water', c[i], 0, 0.05, -0.4 + i * 0.2);
      if (b === 2 && !g.rest) for (let i = 1; i < 4; i++) g.tone('water', c[i], 0.5, 0.038, 0.4 - i * 0.2);
      if (!g.rest) {
        g.perc('shaker', 0.5, 0.045 + 0.025 * g.I, -0.3, 0.8, b % 2);
        if (g.busy) g.perc('shaker', 0, 0.028, -0.3, 0.95, 1);
        if (g.busy && b % 2 === 1) g.perc('wb', 0, 0.05, 0.35, 0.75);
        if (g.peak && b % 2 === 0) g.perc('kick', 0, 0.18);
      }
      const n = g.peak ? 2 : 1;
      for (let i = 0; i < n; i++)
        if (g.r() < 0.55) g.perc('bubble', 0.15 + g.r() * 0.75, 0.03 + g.r() * 0.035, g.r() * 1.6 - 0.8, 0.8 + g.r() * 0.8, Math.floor(g.r() * 4));
    },
  },

  kites: {
    scale: scaleOf(9, [0, 2, 4, 6, 7, 9, 11]),
    lead: 'breeze',
    shine: 'glock',
    leadGain: 0.76,
    mix: 1.08, // backing trim, set by loudness measurement
    chords: ['A', 'B/A', 'A', 'E', 'F#m', 'D', 'E', 'A'],
    tunes: [
      bars([
        'E5 . A5 . C#6 . E6 .',
        'D#6 . B5 . F#5 . B5 .',
        'C#6 . A5 . E5 F#5 A5 .',
        'B5 . G#5 . E5 . B5 .',
        'A5 . C#6 . F#6 . C#6 .',
        'D6 . A5 . F#5 . A5 .',
        'B5 . E6 . G#6 . E6 .',
        'E6 . C#6 . A5 . E5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 57, 5);
      if (b === 0) {
        g.tone('bass', low(g), 0, 0.3, 0, 2.4);
        g.pad([c[0], c[2], c[3]], 0, 4, 0.024);
        g.wind(0, 4, 0.03 + 0.025 * g.I + (g.rest ? 0.015 : 0), g.bar % 2 ? 0.6 : -0.6);
      }
      if (b === 2 && !g.rest) g.tone('bass', fifth(g), 0.5, 0.17, 0, 0.8);
      // a rising harp-like figure that floats up across the bar
      g.tone('kalimba', c[b], 0.5, 0.06, -0.5 + b * 0.33);
      if (g.busy) g.tone('glock', c[(b + 2) % 5] + 24, 0, 0.022, 0.5 - b * 0.33);
      if (!g.rest) {
        g.perc('shaker', 0.5, 0.04 + 0.02 * g.I, 0.2, 1.2, b % 2);
        if (g.busy && (b === 1 || b === 3)) g.perc('brush', 0, 0.07, -0.2);
        if (g.peak && (b === 0 || b === 2)) g.perc('kick', 0, 0.18);
      }
    },
  },

  snow: {
    scale: scaleOf(4),
    lead: 'celesta',
    shine: 'glock',
    leadGain: 0.62,
    mix: 1.16, // backing trim, set by loudness measurement
    chords: ['E', 'C#m', 'A', 'B', 'G#m', 'A', 'F#m|B', 'E'],
    tunes: [
      bars([
        'B5 . G#5 . E5 . G#5 .',
        'C#6 . G#5 . E5 . G#5 .',
        'E6 . C#6 . A5 . C#6 .',
        'D#6 . B5 . F#5 G#5 B5 .',
        'G#5 . B5 . D#6 . B5 .',
        'A5 . C#6 . E6 . C#6 .',
        'C#6 . A5 . B5 . D#6 .',
        'E6 . B5 . G#5 . E5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 59, 4);
      g.perc('sleigh', 0, (b % 2 ? 0.042 : 0.062) * (g.rest ? 0.55 : 1), 0.35, 1, b % 2);
      if (g.busy) g.perc('sleigh', 0.5, 0.028 + 0.02 * g.I, -0.35, 1.08, 2);
      if (b === 0) {
        g.tone('bass', low(g), 0, 0.27, 0, 2.2);
        g.pad([c[0], c[1], c[2]], 0, 4, 0.024);
      }
      if (b === 2 && !g.rest) g.tone('bass', fifth(g), 0, 0.17, 0, 1.3);
      if (b === 1 || b === 3) g.tone('celesta', c[b === 1 ? 2 : 1], 0.5, 0.05, b === 1 ? -0.4 : -0.2);
      if (g.busy && (b === 1 || b === 3)) g.perc('brush', 0, 0.055, 0.1, 0.8);
      if (g.peak && (b === 0 || b === 2)) {
        g.perc('kick', 0, 0.16);
        g.tone('glock', c[b] + 24, 0.5, 0.025, 0.5);
      }
    },
  },

  castle: {
    scale: scaleOf(10),
    lead: 'toypiano',
    shine: 'glock',
    double: 'reed',
    leadGain: 0.91,
    mix: 1.03, // backing trim, set by loudness measurement
    chords: ['Bb', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'F', 'Bb'],
    tunes: [
      bars([
        'F5 . F5 F5 Bb5 . D6 .',
        'Eb6 . D6 . C6 . G5 .',
        'D6 . Bb5 . F5 . Bb5 .',
        'C6 . A5 . F5 G5 A5 .',
        'Bb5 . D6 . G6 . D6 .',
        'Eb6 . Bb5 . G5 . Bb5 .',
        'F5 . A5 . C6 . Eb6 .',
        'D6 . Bb5 . F5 . Bb5 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 58, 4);
      if (b === 0) {
        g.tone('bass', low(g), 0, 0.33, 0, 0.9);
        g.perc('tom', 0, 0.24, -0.15, 0.78);
      }
      if (b === 2) {
        g.tone('bass', fifth(g), 0, 0.27, 0, 0.9);
        g.perc('tom', 0, 0.17, 0.15, 1);
        if (g.busy) g.perc('tom', 0.5, 0.1, 0.2, 1.12);
      }
      if ((b === 1 || b === 3) && !g.rest) {
        g.perc('snare', 0, 0.085, 0.15);
        g.perc('snare', 0.75, 0.035, 0.15, 1.1);
        if (g.busy) g.perc('snare', 0.5, 0.028, 0.15, 1.15);
      }
      if (g.rest && (b === 1 || b === 3)) g.perc('wb', 0, 0.06, 0.3);
      if (g.bar % 4 === 3 && b === 3) for (let i = 0; i < 6; i++) g.perc('snare', i / 6, 0.025 + i * 0.015, 0.15, 1.1);
      // fanfare: ta, ta-ta, TAA
      if ((g.bar === 0 || g.bar === 4) && b < 2 && !g.rest) {
        const f = stack(g.ch.pcs, 65, 3);
        if (b === 0) {
          g.tone('reed', f[0], 0, 0.05, -0.35, 0.3);
          g.tone('reed', f[0], 0.5, 0.035, -0.35, 0.16);
          g.tone('reed', f[0], 0.75, 0.035, -0.35, 0.16);
        } else {
          g.tone('reed', f[1], 0, 0.045, -0.35, 0.7);
          g.tone('reed', f[2], 0, 0.035, 0.35, 0.7);
        }
      } else if ((b === 1 || b === 3) && g.busy) {
        g.tone('reed', c[1], 0.5, 0.025, -0.3, 0.14);
        g.tone('reed', c[2], 0.5, 0.025, 0.3, 0.14);
      }
      if (g.peak) g.tone('xylo', c[b % 3] + 12, 0.5, 0.035, 0.45);
    },
  },

  midnight: {
    scale: scaleOf(2, [0, 2, 3, 5, 7, 8, 9, 10, 11]),
    lead: 'musicbox',
    shine: 'celesta',
    double: 'water',
    leadGain: 0.93,
    mix: 1.02, // backing trim, set by loudness measurement
    chords: ['Dm', 'Bbmaj7', 'Gm', 'A7', 'Dm', 'Gm', 'Bbmaj7', 'A7'],
    tunes: [
      bars([
        'D5 . A5 . F5 . E5 .',
        'D5 . F5 . A5 . D6 .',
        'Bb5 . G5 . D5 . G5 .',
        'A5 . E5 . C#5 D5 E5 .',
        'F5 . A5 . D6 . C6 .',
        'Bb5 . D6 . Bb5 . G5 .',
        'A5 . F5 . D5 . F5 .',
        'E5 . G5 . C#5 . A4 .',
      ]),
    ],
    groove(g) {
      const b = g.b;
      const c = stack(g.ch.pcs, 52, 4);
      if (b === 0) {
        g.tone('bass', low(g), 0, 0.34, 0, 2.2);
        g.pad([c[0], c[1], c[2]], 0, 4, 0.032 + 0.012 * g.I);
      }
      if (b === 2) {
        g.tone('bass', low(g), 0.5, 0.18, 0, 0.4);
        if (!g.rest) g.perc('brush', 0, 0.075, -0.2, 0.75);
      }
      if ((b === 0 || b === 2) && !g.rest) g.perc('kick', 0, b === 0 ? 0.2 : 0.11);
      if (b % 2 === 1) g.tone('musicbox', c[b === 1 ? 2 : 3] + 12, 0.5, 0.036, b === 1 ? 0.5 : -0.5);
      if (g.busy) {
        g.perc('shaker', 0.5, 0.028 + 0.02 * g.I, 0.4, 0.75, b % 2);
        g.tone('kalimba', c[(b + 1) % 4] + 12, 0, 0.035, b % 2 ? 0.3 : -0.3);
      }
      if (g.peak) g.perc('tock', 0.75, 0.035, 0.5, 0.8);
      if (g.bar % 4 === 1 && b === 3) g.tone('celesta', above(g.ch.root, 86), 0, 0.035, 0.7);
      if (g.bar === 3 && b === 1) {
        g.hoot(0, 0.028, -0.7);
        g.hoot(0.9, 0.022, -0.7);
      }
    },
  },
};

export const PLACE_IDS = Object.keys(PLACES);
export { below };
