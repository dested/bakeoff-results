// The score: keys, chord progressions, melodic hooks and drum patterns for each theme.

export type ThemeName = 'abyss' | 'neon';

/** [16th step within the bar, midi note, length in 16ths] */
export type Note = [number, number, number];

export interface Chord {
  name: string;
  bass: number; // midi, bass register
  pad: number[]; // pad voicing
  tones: number[]; // ascending chord tones around octave 4, for arps and chimes
  late?: { pad: number[]; tones: number[] }; // second half of the bar (suspension resolving)
}

export interface Section {
  chords: Chord[]; // 8 bars
  hook: Note[][]; // 8 bars
}

export interface Score {
  bpm: number;
  main: Section;
  urgent: Section;
  scale: number[]; // midi notes of one octave of the key, starting on the tonic
}

const c = (name: string, bass: number, pad: number[], tones: number[], late?: Chord['late']): Chord => ({
  name,
  bass,
  pad,
  tones,
  late,
});

// ---- abyss: D minor, 112 bpm ----

const Dm9 = c('Dm9', 38, [57, 60, 64, 65], [62, 65, 69, 72, 76]);
const Bbmaj7 = c('Bbmaj7', 34, [58, 62, 65, 69], [62, 65, 69, 70, 74]);
const FoverA = c('Fmaj9/A', 33, [57, 60, 65, 67], [60, 65, 67, 69, 72]);
const Cadd9 = c('Cadd9', 36, [55, 60, 62, 64], [60, 62, 64, 67, 72]);
const Bbs11 = c('Bbmaj7#11', 34, [58, 62, 64, 69], [62, 64, 65, 69, 70]);
const Gm9 = c('Gm9', 31, [58, 62, 65, 69], [62, 65, 67, 69, 70]);
const A7s = c('A7sus4', 33, [57, 62, 64, 67], [62, 64, 67, 69, 74], {
  pad: [57, 61, 64, 67],
  tones: [61, 64, 67, 69, 73],
});

const Dm = c('Dm', 38, [57, 62, 65, 69], [62, 65, 69, 74, 77]);
const DmC = c('Dm/C', 36, [57, 62, 65, 69], [62, 65, 69, 72, 74]);
const Bb = c('Bbmaj7', 34, [58, 62, 65, 69], [62, 65, 70, 74, 77]);
const C = c('C', 36, [60, 64, 67, 72], [64, 67, 72, 74, 76]);
const Gm = c('Gm', 31, [58, 62, 67, 70], [62, 67, 70, 74, 79]);
const A = c('A', 33, [57, 61, 64, 69], [61, 64, 69, 73, 76], undefined);

const abyssHook: Note[][] = [
  [[0, 69, 3], [3, 74, 3], [6, 77, 4], [10, 76, 2], [12, 74, 4]],
  [[0, 77, 6], [6, 74, 2], [8, 69, 7]],
  [[0, 69, 3], [3, 72, 3], [6, 77, 4], [10, 76, 2], [12, 72, 4]],
  [[0, 79, 6], [6, 76, 2], [8, 72, 8]],
  [[0, 74, 3], [3, 77, 3], [6, 81, 6], [12, 79, 4]],
  [[0, 77, 4], [4, 76, 2], [6, 77, 2], [8, 74, 8]],
  [[0, 70, 3], [3, 74, 3], [6, 79, 4], [10, 77, 2], [12, 74, 4]],
  [[0, 76, 6], [6, 74, 2], [8, 73, 8]],
];

const abyssDrive: Note[][] = [
  [[0, 74, 2], [3, 74, 2], [6, 81, 2], [8, 79, 2], [11, 77, 2], [14, 76, 2]],
  [[0, 77, 3], [3, 76, 3], [6, 74, 6]],
  [[0, 74, 2], [3, 74, 2], [6, 82, 2], [8, 81, 2], [11, 77, 2], [14, 74, 2]],
  [[0, 79, 3], [3, 77, 3], [6, 76, 4], [12, 79, 4]],
  [[0, 74, 2], [3, 74, 2], [6, 81, 2], [8, 79, 2], [11, 77, 2], [14, 76, 2]],
  [[0, 77, 3], [3, 79, 3], [6, 81, 6]],
  [[0, 79, 2], [3, 79, 2], [6, 86, 2], [8, 82, 2], [11, 81, 2], [14, 79, 2]],
  [[0, 81, 6], [8, 85, 7]],
];

// ---- neon: A minor, 106 bpm ----

const Am = c('Am', 33, [57, 60, 64, 69], [60, 64, 69, 72, 76]);
const F = c('F', 41, [57, 60, 65, 69], [60, 65, 69, 72, 77]);
const Cn = c('C', 36, [55, 60, 64, 67], [60, 64, 67, 72, 76]);
const G = c('G', 31, [55, 59, 62, 67], [59, 62, 67, 71, 74]);
const Dn = c('Dm', 38, [57, 62, 65, 69], [62, 65, 69, 74, 77]);
const E = c('E', 40, [56, 59, 64, 68], [59, 64, 68, 71, 76]);
const AmG = c('Am/G', 31, [57, 60, 64, 69], [60, 64, 69, 72, 76]);

const neonHook: Note[][] = [
  [[0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 74, 4]],
  [[0, 72, 6], [6, 69, 10]],
  [[0, 67, 2], [2, 72, 2], [4, 76, 4], [8, 79, 6], [14, 77, 2]],
  [[0, 76, 4], [4, 74, 12]],
  [[0, 76, 6], [6, 74, 2], [8, 72, 4], [12, 76, 4]],
  [[0, 81, 6], [6, 79, 2], [8, 77, 8]],
  [[0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 77, 4]],
  [[0, 76, 8], [8, 80, 8]],
];

const neonDrive: Note[][] = [
  [[0, 81, 3], [3, 79, 3], [6, 76, 2], [8, 81, 3], [11, 84, 5]],
  [[0, 83, 3], [3, 81, 3], [6, 79, 2], [8, 76, 8]],
  [[0, 77, 3], [3, 81, 3], [6, 84, 2], [8, 81, 3], [11, 77, 5]],
  [[0, 79, 3], [3, 83, 3], [6, 86, 6]],
  [[0, 81, 3], [3, 79, 3], [6, 76, 2], [8, 81, 3], [11, 84, 5]],
  [[0, 84, 3], [3, 83, 3], [6, 79, 6]],
  [[0, 81, 3], [3, 77, 3], [6, 81, 2], [8, 84, 8]],
  [[0, 83, 6], [8, 80, 8]],
];

export const SCORES: Record<ThemeName, Score> = {
  abyss: {
    bpm: 112,
    main: { chords: [Dm9, Bbmaj7, FoverA, Cadd9, Dm9, Bbs11, Gm9, A7s], hook: abyssHook },
    urgent: { chords: [Dm, DmC, Bb, C, Dm, DmC, Gm, A], hook: abyssDrive },
    scale: [62, 64, 65, 67, 69, 70, 72],
  },
  neon: {
    bpm: 106,
    main: { chords: [Am, F, Cn, G, Am, F, Dn, E], hook: neonHook },
    urgent: { chords: [Am, AmG, F, G, Am, Cn, F, E], hook: neonDrive },
    scale: [69, 71, 72, 74, 76, 77, 79],
  },
};

/** n-th degree of the key; 0 is the tonic around octave 4, 7 the octave above */
export function degree(score: Score, n: number): number {
  const len = score.scale.length;
  return score.scale[((n % len) + len) % len] + 12 * Math.floor(n / len);
}

/** n-th chord tone, continuing upward through the octaves */
export function chordTone(tones: number[], n: number): number {
  const len = tones.length;
  return tones[((n % len) + len) % len] + 12 * Math.floor(n / len);
}

export const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

// ---- drum patterns: X accent, x hit, o ghost ----

export interface Groove {
  kick: string;
  snare?: string;
  clap?: string;
  hat?: string;
  open?: string;
  shaker?: string;
  rim?: string;
}

export const GROOVES: Record<ThemeName, Groove[]> = {
  abyss: [
    // 0: heartbeat
    { kick: 'X..o............', shaker: '..o...o...o...o.' },
    // 1: the pulse
    { kick: 'X.......x.......', hat: '..x...x...x...x.', shaker: 'o...o...o...o...', rim: '............x...' },
    // 2: full groove
    { kick: 'X...x...x...x...', clap: '....X.......X...', hat: 'o.x.o.x.o.x.o.xo', shaker: '.o.o.o.o.o.o.o.o', rim: '.......o.o......' },
    // 3: peak
    {
      kick: 'X...x...x...x..o',
      clap: '....X.......X...',
      snare: '.......o.......o',
      hat: 'xo.oxo.oxo.oxo.o',
      open: '..x...x...x...x.',
      shaker: 'oooooooooooooooo',
      rim: '...x......x.....',
    },
    // 4: urgent
    {
      kick: 'X...X...X..oX...',
      clap: '....X.......X...',
      snare: '....x..o.o..x.o.',
      hat: 'Xoxo.oxoXoxo.oxo',
      open: '..x...x...x...x.',
      shaker: 'oxoxoxoxoxoxoxox',
    },
  ],
  neon: [
    { kick: 'X...............', hat: '..o...o...o...o.' },
    { kick: 'X.......X.......', hat: 'x.x.x.x.x.x.x.x.', snare: '............x...' },
    { kick: 'X...x...x...x...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
    { kick: 'X...x...x...x...', snare: '....X.......X...', hat: 'xoxoxoxoxoxoxoxo', open: '..x...x...x...x.' },
    {
      kick: 'X...X..oX...X.o.',
      snare: '....X.......X...',
      clap: '....x.......x..o',
      hat: 'XoxoXoxoXoxoXoxo',
      open: '..x...x...x...x.',
    },
  ],
};

export const velocity = (pattern: string | undefined, step: number): number => {
  const ch = pattern?.[step];
  return ch === 'X' ? 1 : ch === 'x' ? 0.72 : ch === 'o' ? 0.34 : 0;
};
