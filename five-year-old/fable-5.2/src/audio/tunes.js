// The two melodies, as [midi, beats], and the chord that belongs under every note.

const P1 = [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1]];
const twA = [[72, 1], [72, 1], [79, 1], [79, 1], [81, 1], [81, 1], [79, 2], [77, 1], [77, 1], [76, 1], [76, 1], [74, 1], [74, 1], [72, 2]];
const twB = [[79, 1], [79, 1], [77, 1], [77, 1], [76, 1], [76, 1], [74, 2]];

export const TUNES = {
  ode: [
    ...P1, [64, 1.5], [62, 0.5], [62, 2],
    ...P1, [62, 1.5], [60, 0.5], [60, 2],
    [62, 1], [62, 1], [64, 1], [60, 1], [62, 1], [64, 0.5], [65, 0.5], [64, 1], [60, 1],
    [62, 1], [64, 0.5], [65, 0.5], [64, 1], [62, 1], [60, 1], [62, 1], [55, 2],
    ...P1, [62, 1.5], [60, 0.5], [60, 2],
  ],
  twinkle: [...twA, ...twB, ...twB, ...twA],
};

export const BEAT = { ode: 0.4, twinkle: 0.62 };

// chords per beat
const o1 = 'C C C C G G C G C C G C C C G G', o2 = 'C C C C G G C G C C G C G G C C';
const o3 = 'G G C C G C C C G C C G A D G G';
const t1 = 'C C C C F F C C F F C C G G C C', t2 = 'C C F F C C G G';
const PER_BEAT = {
  ode: [o1, o2, o3, o2].join(' ').split(' '),
  twinkle: [t1, t2, t2, t1].join(' ').split(' '),
};

export const CHORDS = {
  C: { bass: 48, notes: [60, 64, 67] },
  F: { bass: 41, notes: [60, 65, 69] },
  G: { bass: 43, notes: [59, 62, 67] },
  A: { bass: 45, notes: [60, 64, 69] },
  D: { bass: 50, notes: [57, 62, 65] },
  E: { bass: 40, notes: [59, 64, 67] },
};

/** index -> {midi, beats, beat (position in bar), chord} */
export const SCORE = {};
for (const name in TUNES) {
  let b = 0;
  SCORE[name] = TUNES[name].map(([midi, beats]) => {
    const n = { midi, beats, beat: b % 4, chord: CHORDS[PER_BEAT[name][Math.floor(b)]] };
    b += beats;
    return n;
  });
}
