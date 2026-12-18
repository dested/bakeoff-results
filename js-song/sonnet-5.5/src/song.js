// The composition: "Second Wind", nu-disco in F minor / A-flat major, 118 BPM,
// lifting a whole step for the last chorus. This file only decides what is
// played, when and how hard; instruments.js decides what it sounds like.
'use strict';

const { rng, clamp } = require('./dsp');

const BPM = 118;
const SWING = 0.545; // position of the off-beat 16th inside its 8th (0.5 = straight)
const LAST_BAR = 64; // zero-based: the final held chord

// ───────────────────────────── harmony ─────────────────────────────
// bass: root; ep: electric piano voicing; gtr: guitar triad; str: string pad;
// third/sev: intervals above the root that the bass line is allowed to walk on.
const C = (bass, third, sev, ep, gtr, str) => ({ bass, third, sev, ep, gtr, str });
const CH = {
  Dbmaj9: C(37, 4, 11, [53, 56, 60, 63], [68, 72, 75], [65, 72, 75, 80]),
  Eb13: C(39, 4, 10, [55, 60, 61, 65], [67, 73, 77], [67, 73, 77, 79]),
  Cm7: C(36, 3, 10, [55, 58, 60, 63], [67, 70, 75], [67, 70, 75, 79]),
  Fm9: C(41, 3, 10, [56, 60, 63, 67], [68, 72, 75], [72, 75, 79, 84]),
  Ab69: C(32, 4, 9, [53, 58, 60, 63], [65, 70, 72], [65, 72, 75, 82]),
  C7: C(36, 4, 10, [52, 58, 60, 67], [64, 70, 72], [64, 70, 72, 79]),
  Bb13: C(34, 4, 10, [56, 60, 62, 67], [68, 72, 74], [72, 74, 79, 84]),
  Bbm9: C(34, 3, 10, [56, 60, 61, 65], [65, 68, 73], [65, 68, 72, 77]),
  Eb9sus: C(39, 5, 10, [56, 58, 61, 65], [68, 70, 73], [68, 70, 73, 77]),
  // final chorus and ending, up a whole step
  Ebmaj9: C(39, 4, 11, [55, 58, 62, 65], [70, 74, 77], [67, 74, 77, 82]),
  F13: C(41, 4, 10, [57, 62, 63, 67], [69, 75, 79], [69, 75, 79, 81]),
  Dm7: C(38, 3, 10, [57, 60, 62, 65], [69, 72, 77], [69, 72, 77, 81]),
  Gm9: C(31, 3, 10, [58, 62, 65, 69], [70, 74, 77], [74, 77, 81, 86]),
  Bb69: C(34, 4, 9, [55, 60, 62, 65], [67, 72, 74], [65, 72, 74, 79]),
  D7: C(38, 4, 10, [54, 60, 62, 69], [66, 72, 74], [66, 72, 74, 81]),
  Cm9: C(36, 3, 10, [51, 55, 58, 62], [67, 70, 74], [67, 70, 74, 79]),
  F9sus: C(41, 5, 10, [51, 55, 58, 62], [70, 75, 79], [70, 75, 79, 82]),
};

// Chord tones the second voice may sing (pitch classes, C = 0).
const TONES = {
  Dbmaj9: [1, 5, 8, 0], Eb13: [3, 7, 10, 1], Cm7: [0, 3, 7, 10], Fm9: [5, 8, 0, 3], Ab69: [8, 0, 3, 5],
  C7: [0, 4, 7, 10], Bb13: [10, 2, 5, 8], Ebmaj9: [3, 7, 10, 2], F13: [5, 9, 0, 3], Dm7: [2, 5, 9, 0],
  Gm9: [7, 10, 2, 5], Bb69: [10, 2, 5, 7], D7: [2, 6, 9, 0],
};

const bars = (s) => s.split(' ');
const VERSE = bars('Fm9 Bb13 Fm9 Bb13 Dbmaj9 Cm7 Bbm9 Eb9sus');
const CHORUS = bars('Dbmaj9 Eb13 Cm7 Fm9 Dbmaj9 Eb13 Ab69 C7');
const CHART = [
  ...bars('Dbmaj9 Eb13 Cm7 Fm9 Dbmaj9 Eb13 Cm7 Fm9'), // 0  intro
  ...VERSE, //                                              8  verse 1
  ...bars('Bbm9 Cm7 Dbmaj9 Eb9sus'), //                    16  pre-chorus
  ...CHORUS, //                                            20  chorus 1
  ...VERSE, //                                             28  verse 2
  ...bars('Dbmaj9 Cm7 Bbm9 Ab69 Dbmaj9 Cm7 Bbm9 Eb9sus'), // 36 breakdown
  ...bars('Dbmaj9 Eb13 Cm7 Fm9 Dbmaj9 Eb13 Ab69 Bb13'), //    44 chorus 2
  ...bars('Ebmaj9 F13 Dm7 Gm9 Ebmaj9 F13 Bb69 D7'), //      52 chorus 3
  ...bars('Ebmaj9 F13 Ebmaj9 Cm9 Bb69'), //                   60 ending
];

const SECTIONS = [
  ['Intro (filter opens)', 0],
  ['Verse 1', 8],
  ['Pre-chorus / build', 16],
  ['Chorus 1 (hook)', 20],
  ['Verse 2 (new tune, call and response)', 28],
  ['Breakdown and build', 36],
  ['Chorus 2', 44],
  ['Chorus 3 (up a whole step)', 52],
  ['Ending (stop-time hits, held chord)', 60],
];

// ───────────────────────────── time ─────────────────────────────
const barBpm = (b) => (b === 62 ? 116 : b === 63 ? 110 : b >= 64 ? 100 : BPM);
const barStart = [0.08];
for (let b = 0; b < 68; b++) barStart.push(barStart[b] + 240 / barBpm(b));
const stepLen = (b) => 15 / barBpm(b);

function timeAt(bar, step) {
  while (step >= 16) { step -= 16; bar++; }
  while (step < 0) { step += 16; bar--; }
  const sl = stepLen(bar);
  const odd = Math.abs((step % 2) - 1) < 1e-9;
  return barStart[bar] + step * sl + (odd ? (SWING - 0.5) * 2 * sl : 0);
}

// ─────────────────────────── performance ───────────────────────────
// Each player leans a little ahead of or behind the beat, and wobbles.
const FEEL = {
  kick: [0, 0.0012, 0.03], clap: [0.007, 0.0022, 0.06], snare: [0.002, 0.003, 0.07],
  hat: [-0.001, 0.0038, 0.1], shaker: [0.001, 0.0045, 0.11], tamb: [0.003, 0.004, 0.1],
  conga: [0.004, 0.0055, 0.11], tom: [0, 0.004, 0.06], cymbal: [0, 0.002, 0.04],
  bass: [0.004, 0.0032, 0.06], rhodes: [0.009, 0.0055, 0.07], guitar: [-0.003, 0.0038, 0.09],
  strings: [-0.012, 0.008, 0.05], brass: [0.002, 0.004, 0.05], bell: [0.005, 0.0055, 0.08],
  lead: [0.006, 0.0065, 0.05], riser: [0, 0, 0], choir: [-0.006, 0.01, 0.05], harm: [0.009, 0.007, 0.05],
};

function compose() {
  const parts = {};
  const R = {};
  Object.keys(FEEL).forEach((k, i) => { parts[k] = []; R[k] = rng(9001 + i * 131); });

  function play(part, bar, step, o = {}) {
    const [lean, jit, vj] = FEEL[part];
    const r = R[part];
    const t = Math.max(0, timeAt(bar, step) + lean + r.gauss() * jit);
    const vel = clamp((o.vel ?? 0.8) * (1 + r.gauss() * vj * 0.7), 0.04, 1);
    const ev = { ...o, t, vel, bar, step };
    if (o.len !== undefined) ev.dur = Math.max(0.03, timeAt(bar, step + o.len) - timeAt(bar, step) - 0.008);
    parts[part].push(ev);
    return ev;
  }

  const chordAt = (b) => CH[CHART[Math.min(b, CHART.length - 1)]];

  /** Second talk-box voice: the nearest chord tone a third or more under the tune. */
  const harmony = (b, notes, { v = 0.7, up = 0 } = {}) => {
    const tones = TONES[CHART[b]];
    for (const [s, midi, len, syl, a] of notes) {
      let d = 3;
      while (d < 8 && !tones.includes((midi + up - d) % 12)) d++;
      play('harm', b, s, { midi: midi + up - d, len, syl, vel: (a ?? 1) * v });
    }
  };

  // ── drum vocabulary ──
  const fourFloor = (b, v = 0.95, upTo = 16) => {
    for (let s = 0; s < upTo; s += 4) play('kick', b, s, { vel: v * (s === 0 ? 1.04 : 0.97) });
  };
  const backbeat = (b, v = 0.8, upTo = 16) => {
    for (const s of [4, 12]) if (s < upTo) play('clap', b, s, { vel: v });
  };
  const HAT_ACC = [0.56, 0.3, 0.74, 0.38];
  const hats16 = (b, v = 1, { open = false, upTo = 16 } = {}) => {
    for (let s = 0; s < upTo; s++) {
      if (open && s % 4 === 2) play('hat', b, s, { vel: 0.66 * v, open: true });
      else play('hat', b, s, { vel: HAT_ACC[s % 4] * v * (b % 2 && s > 11 ? 1.12 : 1) });
    }
    if (b % 4 === 3 && upTo > 15) for (const s of [13.5, 14.5, 15.5]) play('hat', b, s, { vel: (0.24 + (s - 13.5) * 0.1) * v });
  };
  const shake = (b, v = 0.8, upTo = 16) => {
    for (let s = 0; s < upTo; s++) play('shaker', b, s, { vel: [0.55, 0.34, 0.85, 0.42][s % 4] * v });
  };
  const tamb = (b, v = 0.7) => {
    for (const [s, a] of [[2, 0.45], [4, 0.9], [7, 0.35], [10, 0.5], [12, 1], [14, 0.4], [15, 0.55]]) play('tamb', b, s, { vel: a * v });
  };
  const congas = (b, v = 0.75) => {
    const pat = b % 2
      ? [[2, 196, 0.5], [3, 294, 0.7, 1], [6, 294, 0.55], [10, 196, 0.8], [11, 196, 0.45], [14, 294, 0.75]]
      : [[3, 196, 0.7], [6, 294, 0.8, 1], [7, 294, 0.45], [11, 196, 0.65], [14, 294, 0.6], [15, 294, 0.7]];
    for (const [s, f, a, slap] of pat) play('conga', b, s, { vel: a * v, f, pan: f > 250 ? 0.52 : 0.34, slap: !!slap });
  };
  const tomFill = (b, from = 12, v = 0.75) => {
    const seq = [[220, -0.5], [220, -0.4], [165, -0.1], [165, 0.1], [123, 0.35], [98, 0.5]];
    const n = 16 - from;
    for (let i = 0; i < n; i++) {
      const [f, pan] = seq[Math.floor((i / n) * seq.length)];
      play('tom', b, from + i, { vel: v * (0.65 + (0.35 * i) / n), f, pan });
    }
  };
  const snareRoll = (b, from, to, every, v0, v1) => {
    for (let s = from; s < to - 1e-9; s += every) {
      const u = (s - from) / (to - from);
      play('snare', b, s, { vel: v0 + (v1 - v0) * u });
    }
  };
  const crash = (b, v = 0.75, s = 0) => play('cymbal', b, s, { vel: v });

  // ── bass lines: [step, interval, length, velocity, flags] ──
  function bassBar(b, style, v = 1) {
    const ch = chordAt(b);
    const nx = chordAt(b + 1);
    const T = ch.third;
    const S = ch.sev;
    // approach the next root by a half step, staying in the bass register
    const lead = nx.bass - ch.bass + (nx.bass > ch.bass ? -1 : 1);
    const P = {
      verseA: [[0, 0, 2, 1], [3, 0, 1, 0.66], [6, 12, 1, 0.82, 'pop'], [7, S, 1, 0.66], [10, 0, 1, 0.88], [11, T, 1, 0.7], [12, 5, 1, 0.76], [13, 6, 1, 0.6], [14, 7, 2, 0.86]],
      verseB: [[0, 0, 2, 1], [2, 12, 1, 0.78, 'pop'], [3, 0, 1, 0.45, 'ghost'], [6, 7, 1, 0.74], [7, S, 1, 0.8], [8, 12, 2, 0.88, 'pop'], [11, S, 1, 0.68], [12, 7, 1, 0.74], [13, 0, 1, 0.4, 'ghost'], [14, lead, 2, 0.8, 'slide']],
      chorusA: [[0, 0, 2, 1], [2, 12, 1.5, 0.84, 'pop'], [3.99, 0, 1.6, 0.86], [6, 12, 1.5, 0.9, 'pop'], [8, 0, 2, 0.94], [10, 12, 1, 0.84, 'pop'], [11, 12, 1, 0.5, 'ghost'], [12, 7, 2, 0.82], [14, S, 1, 0.76], [15, lead, 1, 0.7]],
      chorusB: [[0, 0, 2, 1], [2, 12, 1, 0.82, 'pop'], [3, 0, 1, 0.55], [4, 0, 1, 0.8], [6, 12, 2, 0.9, 'pop'], [8, 0, 1.5, 0.92], [10, 7, 1, 0.72], [11, S, 1, 0.66], [12, 12, 2, 0.86, 'pop'], [14, 7, 1, 0.72], [15, T, 1, 0.65]],
      busy: [[0, 0, 1.5, 1], [2, 12, 1, 0.78, 'pop'], [3, S, 1, 0.66], [4, 12, 1, 0.5, 'ghost'], [5, 7, 1, 0.7], [6, T + 12, 1, 0.82, 'pop'], [7, 12, 1, 0.64], [9, 0, 1, 0.8], [10, T, 1, 0.68], [11, 5, 1, 0.72], [12, 7, 1.5, 0.86], [14, 12, 1, 0.82, 'pop'], [15, lead, 1, 0.66]],
      pulse: [[0, 0, 3, 0.9], [3, 0, 1, 0.55], [6, 0, 2, 0.75], [8, 0, 3, 0.85], [11, 7, 1, 0.6], [14, 12, 2, 0.75, 'pop']],
      long: [[0, 0, 12, 0.72]],
      // the run that says "something new is coming"
      fill: [[0, 0, 2, 1], [3, 12, 1, 0.8, 'pop'], [6, S, 1, 0.7], [8, 12, 1, 0.86, 'pop'], [9, S, 1, 0.64], [10, 7, 1, 0.72], [11, 5, 1, 0.68], [12, T, 1, 0.74], [13, 5, 1, 0.7], [14, 7, 1, 0.8], [15, lead, 1, 0.78, 'slide']],
    }[style];
    for (const [s, iv, len, vel, flag] of P) {
      let midi = ch.bass + iv;
      while (midi > 55) midi -= 12;
      play('bass', b, s, {
        midi, len: len * 0.93, vel: vel * v * 0.92,
        pop: flag === 'pop', ghost: flag === 'ghost', slide: flag === 'slide' ? midi - 2 : 0,
      });
    }
  }

  // ── electric piano: rolled chords on a rhythm ──
  function epBar(b, pat, v = 1) {
    const ch = chordAt(b);
    for (const [s, len, vel] of pat) {
      const roll = 0.004 + 0.008 * R.rhodes();
      ch.ep.forEach((midi, i) => {
        const e = play('rhodes', b, s, { midi, len, vel: vel * v * (i === ch.ep.length - 1 ? 1.08 : 0.92) });
        e.t += i * roll;
      });
    }
  }
  const EP_VERSE_A = [[0, 3, 0.74], [6, 2, 0.58], [11, 4, 0.64]];
  const EP_VERSE_B = [[3, 2, 0.62], [6, 5, 0.72], [14, 2, 0.52]];
  const EP_CHORUS = [[0, 5.5, 0.8], [6, 3.5, 0.6], [10, 5.5, 0.68]];
  const EP_HOLD = [[0, 15.5, 0.62]];

  /** A quick right-hand flourish up the chord, the kind a keyboard player throws in. */
  function lick(b, from) {
    const ep = chordAt(b).ep;
    [ep[0] + 12, ep[1] + 12, ep[2] + 12, ep[3] + 12, ep[1] + 24].forEach((midi, i) => {
      if (from + i * 0.75 < 16) play('rhodes', b, from + i * 0.75, { midi, len: 1.2, vel: 0.42 + i * 0.07 });
    });
  }

  // ── guitar: one stroke per 16th. Capitals ring, small letters are muted scratches ──
  function gtrBar(b, pat, v = 1) {
    const ch = chordAt(b);
    for (let s = 0; s < 16; s++) {
      const c = pat[s];
      if (c === '.') continue;
      const down = c.toLowerCase() === 'd';
      const open = c !== c.toLowerCase();
      const notes = down ? ch.gtr : [...ch.gtr].reverse();
      const spread = 0.0045 + 0.004 * R.guitar();
      const vel = (open ? 0.82 : 0.44) * v * (s % 4 === 2 ? 1.1 : 0.95);
      const e = play('guitar', b, s, { vel, muted: !open, len: open ? 0.85 : 0.5, midi: 0 });
      parts.guitar.pop();
      notes.forEach((midi, i) => parts.guitar.push({ ...e, midi, t: e.t + i * spread, vel: e.vel * (down ? 1 - i * 0.06 : 0.9 - i * 0.04) }));
    }
  }
  const G1 = 'd.DudUd.d.DudUdu';
  const G2 = 'dud.dUDud.dUd.Du';
  const G3 = 'D.dudUduD.duDUdu';
  const G_SPARSE = '..D....U..d.dU..';

  // ── strings, brass ──
  function pad(b, v = 0.7, o = {}) {
    for (const midi of chordAt(b).str) play('strings', b, o.step || 0, { midi, len: o.len || 15.6, vel: v, attack: o.attack, swell: o.swell, release: o.release });
  }
  const line = (b, notes, v = 0.7, o = {}) => {
    for (const [s, midi, len] of notes) play('strings', b, s, { midi, len, vel: v, attack: o.attack ?? 0.08, release: o.release });
  };
  /** A fast scale run up into the next section: the disco "zip". */
  function stringRun(b, from, scale, v = 0.6) {
    const n = scale.length;
    const each = (16 - from) / n;
    scale.forEach((midi, i) => play('strings', b, from + i * each, { midi, len: each * 1.3, vel: v * (0.6 + (0.4 * i) / n), attack: 0.012, release: 0.07 }));
  }
  const RUN_Ab = [63, 65, 67, 68, 70, 72, 73, 75, 77, 79, 80, 82];
  const RUN_Bb = [65, 67, 69, 70, 72, 74, 75, 77, 79, 81, 82, 84];
  function aah(b, v = 0.7, o = {}) {
    for (const midi of chordAt(b).gtr) play('choir', b, o.step || 0, { midi, len: o.len || 15.7, vel: v, release: o.release });
  }
  function stab(b, s, len = 1, v = 0.8) {
    for (const midi of chordAt(b).gtr) play('brass', b, s, { midi: midi - 12, len, vel: v });
  }

  // ── melodies: [step, midi, length, syllable, velocity] ──
  const sing = (b, notes, { v = 0.85, up = 0 } = {}) => {
    for (const [s, midi, len, syl, a] of notes) play('lead', b, s, { midi: midi + up, len, syl, vel: (a ?? 1) * v });
  };
  const ring = (b, notes, { v = 0.6, up = 0, pan, warm } = {}) => {
    notes.forEach(([s, midi, len], i) => play('bell', b, s, { midi: midi + up, len, vel: v * (i % 2 ? 0.92 : 1), pan: pan ?? (i % 3 - 1) * 0.35, warm }));
  };

  // THE HOOK: eight bars built on a 3+3+4 "tresillo" push.
  const HOOK = [
    [[0, 75, 2.4, 'wa'], [3, 75, 2.4, 'wa'], [6, 77, 3.8, 'yeah'], [10, 75, 2, 'da'], [12, 72, 3, 'oh', 0.92]],
    [[0, 73, 1.9, 'da'], [2, 72, 1.9, 'da', 0.85], [4, 70, 7, 'ow'], [14, 72, 1.8, 'ba', 0.8]],
    [[0, 75, 2.4, 'wa'], [3, 75, 2.4, 'wa'], [6, 79, 3.8, 'yeah'], [10, 77, 2, 'da'], [12, 75, 3, 'oh', 0.92]],
    [[0, 72, 8.5, 'love'], [10, 68, 2, 'da', 0.75], [12, 70, 2, 'da', 0.82], [14, 72, 2, 'da', 0.9]],
    [[0, 75, 2.4, 'wa'], [3, 75, 2.4, 'wa'], [6, 77, 3.8, 'yeah'], [10, 75, 2, 'da'], [12, 72, 3, 'oh', 0.92]],
    [[0, 73, 1.9, 'da'], [2, 75, 1.9, 'da'], [4, 77, 3.8, 'yeah'], [8, 79, 4, 'wo'], [12, 77, 2, 'da'], [14, 75, 1.8, 'da']],
    [[0, 72, 5.6, 'oh'], [6, 70, 2, 'da', 0.85], [8, 68, 6.5, 'love']],
    [[4, 76, 1.9, 'da'], [6, 79, 1.9, 'da'], [8, 75, 1.9, 'wee'], [10, 76, 4.5, 'ow']],
  ];
  const BRASS_ANSWER = { 1: [[11, 1, 0.75], [13, 2.4, 0.85]], 3: [[3, 1, 0.6], [6, 2, 0.75]], 5: [[11, 1, 0.55]], 7: [[0, 1.4, 0.85], [3, 1.4, 0.8], [14, 1.5, 0.7]] };

  function chorus(start, { n, up = 0 }) {
    const big = n > 1;
    for (let i = 0; i < 8; i++) {
      const b = start + i;
      const last = i === 7;
      fourFloor(b, 0.98, last ? 12 : 16);
      backbeat(b, 0.86);
      for (const s of [4, 12]) if (!last || s < 12) play('snare', b, s, { vel: 0.3 + 0.06 * n });
      if (n > 2) aah(b, 0.72);
      hats16(b, 0.95, { open: true, upTo: last ? 12 : 16 });
      tamb(b, big ? 0.8 : 0.62);
      if (big) congas(b, n > 2 ? 0.7 : 0.55);
      bassBar(b, last ? 'fill' : i % 2 ? 'chorusB' : 'chorusA');
      epBar(b, EP_CHORUS, 0.9);
      if (i === 3) lick(b, 12);
      gtrBar(b, i % 4 === 3 ? G2 : G3, 0.9);
      pad(b, big ? 0.66 : 0.56, { attack: 0.1 });
      for (const [s, len, v] of BRASS_ANSWER[i] || []) stab(b, s, len, v * (big ? 1 : 0.9));
      if (n > 2) for (const s of [2, 6, 10, 14]) play('cymbal', b, s, { vel: 0.34 + (s === 6 ? 0.08 : 0), ride: true });
      // bar 8 of chorus 2 pivots to the new key, so it gets its own notes
      const tune = n === 2 && last ? [[4, 74, 1.9, 'da'], [6, 77, 1.9, 'da'], [8, 80, 1.9, 'wee'], [10, 79, 5.5, 'yeah']] : HOOK[i];
      sing(b, tune, { v: big ? 0.92 : 0.88, up });
      if (n > 2 || (n === 2 && i >= 4)) harmony(b, tune, { v: n > 2 ? 0.82 : 0.72, up });
    }
    crash(start, 0.82);
    crash(start + 4, 0.55);
    for (const s of [14, 15]) play('kick', start + 3, s, { vel: s === 15 ? 0.5 : 0.001 });
  }

  // ═════════════ Intro: everything heard through an opening filter ═════════════
  for (let i = 0; i < 8; i++) {
    const b = i;
    epBar(b, i < 4 ? [[0, 9, 0.72], [10, 5.5, 0.55]] : EP_CHORUS, 0.95);
    shake(b, i < 2 ? 0.55 : 0.8);
    if (i >= 2) gtrBar(b, i < 4 ? G_SPARSE : G1, 0.75);
    if (i < 4) pad(b, 0.34 + 0.03 * i, { attack: 0.5 });
    if (i >= 4) {
      fourFloor(b, 0.86, i === 7 ? 12 : 16);
      backbeat(b, 0.66, i === 7 ? 8 : 16);
      bassBar(b, i === 7 ? 'pulse' : i % 2 ? 'chorusB' : 'chorusA', 0.9);
      if (i >= 6) { pad(b, 0.5 + 0.08 * (i - 6), { swell: true }); hats16(b, 0.6, { upTo: i === 7 ? 12 : 16 }); }
    }
  }
  // the hook, introduced quietly on the glass pluck before the voice ever sings it
  for (const [b, h] of [[0, 0], [1, 1], [2, 2], [3, 3], [4, 0], [5, 1]]) {
    ring(b, HOOK[h].map(([s, m, len]) => [s, m, len]), { v: 0.7 });
  }
  sing(1, [[12, 72, 1.6, 'da', 0.7], [14, 75, 3.5, 'yeah', 0.8]], { v: 0.62 });
  sing(3, [[10, 68, 1.9, 'da', 0.6], [12, 70, 1.9, 'da', 0.7], [14, 72, 4.5, 'oh', 0.8]], { v: 0.62 });
  snareRoll(7, 8, 12, 1, 0.25, 0.6);
  tomFill(7, 12, 0.72);
  play('riser', 6, 0, { len: 32, vel: 0.33 });
  sing(7, [[13, 70, 1, 'da', 0.7], [14, 72, 2, 'yeah', 0.9]]);
  stringRun(7, 12, RUN_Ab, 0.55);

  // ═════════════ Verse 1 ═════════════
  crash(8, 0.7);
  const VERSE1 = [
    [[2, 60, 1, 'da', 0.8], [3, 63, 1, 'da', 0.85], [4, 65, 5, 'wa']],
    [[6, 65, 1, 'da', 0.75], [7, 67, 1, 'da', 0.8], [8, 65, 2, 'ba'], [10, 62, 4.5, 'oh', 0.85]],
    [[2, 60, 1, 'da', 0.8], [3, 63, 1, 'da', 0.85], [4, 65, 3, 'wa'], [7, 68, 3, 'yeah'], [10, 67, 2, 'da', 0.85], [12, 65, 3, 'ba', 0.85]],
    [[0, 67, 6.5, 'oh']],
    [[2, 68, 1, 'da', 0.8], [3, 68, 1, 'da', 0.85], [4, 72, 4, 'wa'], [8, 70, 2, 'da'], [10, 68, 4.5, 'oh', 0.9]],
    [[2, 67, 1, 'da', 0.8], [3, 67, 1, 'da', 0.85], [4, 70, 4, 'wa'], [8, 67, 6, 'ay', 0.9]],
    [[2, 65, 2, 'ba'], [4, 68, 2, 'ba'], [6, 72, 4, 'yeah'], [10, 73, 4.5, 'oh']],
    [[0, 70, 7, 'love', 0.95]],
  ];
  for (let i = 0; i < 8; i++) {
    const b = 8 + i;
    fourFloor(b, 0.94);
    backbeat(b, 0.76);
    hats16(b, i < 4 ? 0.68 : 0.8);
    if (i % 2) play('hat', b, 14, { vel: 0.6, open: true });
    shake(b, 0.5);
    bassBar(b, i === 7 ? 'fill' : i % 2 ? 'verseB' : 'verseA');
    epBar(b, i % 2 ? EP_VERSE_B : EP_VERSE_A, 0.9);
    if (i === 3) lick(b, 12);
    gtrBar(b, i % 4 === 3 ? G2 : G1, 0.82);
    if (i >= 4) pad(b, 0.3 + 0.04 * (i - 4), { attack: 0.4 });
    if (i === 3) { play('snare', b, 14, { vel: 0.3 }); play('snare', b, 15, { vel: 0.46 }); }
    if (i === 5 || i === 1) play('kick', b, 15, { vel: 0.5 });
    sing(b, VERSE1[i], { v: 0.76 });
  }
  ring(9, [[0, 77, 1], [1, 80, 1], [2, 84, 2]], { v: 0.4 });
  ring(11, [[10, 84, 1], [11, 80, 1], [12, 77, 1], [13, 74, 3]], { v: 0.42 });
  tomFill(15, 13, 0.6);

  // ═════════════ Pre-chorus ═════════════
  const PRE = [
    [[0, 65, 2, 'da'], [3, 65, 2, 'da'], [6, 68, 1.9, 'wa'], [8, 65, 4, 'oh']],
    [[0, 67, 2, 'da'], [3, 67, 2, 'da'], [6, 70, 1.9, 'wa'], [8, 67, 4, 'oh']],
    [[0, 68, 2, 'da'], [3, 68, 2, 'da'], [6, 72, 2, 'wa'], [8, 68, 2, 'da'], [11, 72, 2, 'da'], [14, 73, 1.9, 'da']],
    [[0, 75, 10.5, 'yeah'], [14, 72, 1.6, 'ba', 0.8]],
  ];
  for (let i = 0; i < 4; i++) {
    const b = 16 + i;
    const stop = i === 3;
    fourFloor(b, 0.95, stop ? 12 : 16);
    if (i < 2) backbeat(b, 0.8);
    hats16(b, 0.7 + i * 0.08, { upTo: stop ? 8 : 16 });
    shake(b, 0.6, stop ? 12 : 16);
    bassBar(b, stop ? 'long' : 'pulse', 0.95);
    epBar(b, stop ? [[0, 10, 0.75]] : EP_HOLD, 0.95);
    if (!stop) gtrBar(b, G1, 0.7 + i * 0.08);
    pad(b, 0.46 + i * 0.09, { swell: true, len: stop ? 11.5 : 15.6, attack: 0.2 });
    line(b, [[0, [77, 79, 80, 82][i], stop ? 11 : 15.5]], 0.5 + i * 0.07, { attack: 0.3 });
    sing(b, PRE[i], { v: 0.8 + i * 0.03 });
  }
  snareRoll(18, 8, 16, 2, 0.22, 0.45);
  for (const s of [4, 12]) play('clap', 18, s, { vel: 0.6 });
  snareRoll(19, 0, 8, 1, 0.34, 0.62);
  snareRoll(19, 8, 12, 0.5, 0.45, 0.8);
  tomFill(19, 13, 0.82);
  play('riser', 18, 0, { len: 30, vel: 0.46 });
  stringRun(19, 12, RUN_Ab, 0.66);

  // ═════════════ Chorus 1 ═════════════
  chorus(20, { n: 1 });
  play('riser', 20, 0, { len: 14, vel: 0.2, down: true });
  tomFill(27, 12, 0.74);

  // ═════════════ Verse 2: the pluck takes a new tune, the voice answers ═════════════
  crash(28, 0.6);
  const TUNE2 = [
    [[2, 72, 1], [3, 75, 1], [4, 77, 2], [7, 75, 1], [8, 72, 2], [11, 68, 1], [12, 70, 2]],
    [[2, 74, 1], [3, 77, 1], [4, 79, 2], [7, 77, 1], [8, 74, 3]],
    [[2, 72, 1], [3, 75, 1], [4, 77, 2], [7, 79, 1], [8, 80, 3], [12, 79, 2], [14, 77, 2]],
    [[0, 79, 2], [3, 77, 2], [6, 74, 4]],
    [[0, 77, 3], [3, 75, 3], [6, 72, 5]],
    [[0, 75, 3], [3, 72, 3], [6, 70, 5]],
    [[0, 73, 3], [3, 72, 3], [6, 68, 4], [12, 70, 2], [14, 72, 2]],
    [[0, 73, 4], [4, 75, 4], [8, 77, 4], [12, 79, 4]],
  ];
  const ANSWER = { 1: [[12, 70, 3.5, 'yeah']], 3: [[11, 74, 4, 'ow']], 4: [[12, 68, 1.5, 'da', 0.8], [14, 72, 2, 'wa']], 5: [[12, 70, 3.5, 'oh']] };
  for (let i = 0; i < 8; i++) {
    const b = 28 + i;
    fourFloor(b, 0.95, i === 7 ? 12 : 16);
    backbeat(b, 0.82);
    hats16(b, 0.78, { upTo: i === 7 ? 12 : 16 });
    for (const s of i % 2 ? [6, 14] : [14]) play('hat', b, s, { vel: 0.55, open: true });
    congas(b, 0.8);
    bassBar(b, i === 7 ? 'fill' : i % 4 === 3 ? 'verseB' : i % 2 ? 'busy' : 'verseA');
    if (i === 3) lick(b, 13);
    epBar(b, i % 2 ? EP_VERSE_A : EP_VERSE_B, 0.88);
    gtrBar(b, i % 2 ? G2 : G3, 0.78);
    if (i >= 4) pad(b, 0.4, { attack: 0.3 });
    else for (const s of [4, 12]) if (i % 2) stab(b, s + 2, 0.9, 0.45);
    ring(b, TUNE2[i], { v: 0.92, warm: true, pan: 0.12 });
    ring(b, TUNE2[i], { v: 0.38, up: -12, pan: -0.3, warm: true });
    sing(b, ANSWER[i] || [], { v: 0.8 });
  }
  tomFill(35, 10, 0.72);

  // ═════════════ Breakdown, then the long build ═════════════
  crash(36, 0.6);
  const SLOW = [
    [[0, 77, 7.6, 'oh'], [8, 75, 7.6, 'wa']],
    [[0, 75, 5.8, 'oh'], [6, 72, 1.9, 'da'], [8, 70, 7, 'love']],
    [[0, 72, 7.6, 'wo'], [8, 73, 3.8, 'da'], [12, 72, 3.8, 'ya']],
    [[0, 72, 12, 'love']],
    [[0, 77, 6, 'yeah'], [8, 75, 6, 'oh']],
    [[0, 79, 6, 'wo'], [8, 75, 6, 'ay']],
    [[0, 73, 3.8, 'da'], [4, 75, 3.8, 'da'], [8, 77, 7.5, 'oh']],
    [[0, 79, 6.5, 'yeah'], [8, 68, 0.9, 'ba', 0.6], [9, 70, 0.9, 'ba', 0.66], [10, 72, 0.9, 'ba', 0.72], [11, 73, 0.9, 'ba', 0.78], [12, 75, 0.9, 'ba', 0.84], [13, 77, 0.9, 'ba', 0.9], [14, 79, 1.7, 'wee', 0.95]],
  ];
  for (let i = 0; i < 8; i++) {
    const b = 36 + i;
    const ch = chordAt(b);
    pad(b, i < 4 ? 0.52 : 0.52 + 0.05 * (i - 3), { attack: i === 0 ? 0.5 : 0.25, swell: i >= 4 });
    epBar(b, i < 6 ? [[0, 13, 0.66], [13.99, 2, 0.4]] : [[0, 3, 0.7], [3, 3, 0.66], [6, 4, 0.7], [10, 3, 0.66], [13, 3, 0.7]], 0.95);
    // rising and falling arpeggio
    const a = [...ch.ep.map((m) => m + 12), ch.str[3]];
    const order = [0, 1, 2, 3, 4, 3, 2, 1];
    if (i < 6) ring(b, order.map((k, j) => [j * 2, a[k], 2]), { v: i < 4 ? 0.42 : 0.5 });
    else ring(b, Array.from({ length: 16 }, (_, j) => [j, a[order[j % 8]] + (j >= 8 ? 12 : 0), 1]), { v: 0.4 + 0.04 * (i - 6) });
    if (i < 4) {
      bassBar(b, 'long', 0.75);
      for (const s of [4, 12]) if (i >= 2) play('clap', b, s, { vel: 0.34 });
      shake(b, 0.3 + 0.08 * i);
    } else {
      bassBar(b, 'pulse', 0.6 + 0.08 * (i - 4));
      fourFloor(b, 0.6 + 0.09 * (i - 4), i === 7 ? 12 : 16);
      shake(b, 0.7);
      if (i >= 6) gtrBar(b, G1, 0.7);
      if (i < 6) backbeat(b, 0.55);
    }
    if (i >= 4) aah(b, 0.4 + 0.1 * (i - 4));
    sing(b, SLOW[i], { v: 0.84 });
  }
  snareRoll(41, 0, 16, 4, 0.3, 0.4);
  snareRoll(42, 0, 16, 2, 0.32, 0.55);
  snareRoll(43, 0, 8, 1, 0.42, 0.66);
  snareRoll(43, 8, 12, 0.5, 0.5, 0.85);
  tomFill(43, 12, 0.85);
  play('riser', 40, 0, { len: 62, vel: 0.44 });
  stringRun(43, 10, [60, 61, ...RUN_Ab], 0.7);

  // ═════════════ Chorus 2 and 3 ═════════════
  chorus(44, { n: 2 });
  play('riser', 44, 0, { len: 14, vel: 0.2, down: true });
  play('riser', 36, 0, { len: 16, vel: 0.22, down: true });
  const COUNTER = [[80, 77], [79, 77], [79, 82], [79, 75], [80, 77], [79, 82], [84, 82], [77, 82]];
  COUNTER.forEach(([a, c], i) => line(44 + i, [[0, a, 7.8], [8, c, 7.8]], 0.56));
  for (let i = 0; i < 8; i++) if (i % 2 === 0) ring(44 + i, HOOK[i].map(([s, m, len]) => [s, m, len]), { v: 0.36, up: 12 });
  snareRoll(51, 8, 16, 1, 0.3, 0.8);
  tomFill(51, 12, 0.8);
  play('riser', 50, 0, { len: 32, vel: 0.36 });
  stringRun(51, 8, [58, 60, 62, 63, 65, 67, 68, 70, 72, 74, 75, 77, 79, 80, 82, 84], 0.66);

  chorus(52, { n: 3, up: 2 });
  // answering counter-line, a string part above, and the hook doubled on glass
  COUNTER.forEach(([a, c], i) => line(52 + i, [[0, i === 7 ? 81 : a + 2, 7.8], [8, i === 7 ? 84 : c + 2, 7.8]], 0.62));
  for (let i = 0; i < 8; i++) ring(52 + i, HOOK[i].map(([s, m, len]) => [s, m, len]), { v: 0.34, up: 14 });
  sing(53, [[11.3, 77, 2.3, 'ow', 0.7]], { v: 0.75 });
  tomFill(55, 14, 0.6);
  tomFill(59, 11, 0.85);

  // ═════════════ Ending: the hook once more, then the band hits it together ═════════════
  for (let i = 0; i < 2; i++) {
    const b = 60 + i;
    fourFloor(b, 0.98);
    backbeat(b, 0.86);
    hats16(b, 0.95, { open: true });
    tamb(b, 0.75);
    congas(b, 0.65);
    bassBar(b, i ? 'chorusB' : 'chorusA');
    epBar(b, EP_CHORUS, 0.95);
    gtrBar(b, G3, 0.9);
    pad(b, 0.68);
    sing(b, HOOK[i], { v: 0.94, up: 2 });
    harmony(b, HOOK[i], { v: 0.82, up: 2 });
    ring(b, HOOK[i].map(([s, m, len]) => [s, m, len]), { v: 0.34, up: 14 });
  }
  crash(60, 0.75);

  /** Everybody plays one accent together. */
  function hit(b, s, len, v = 1) {
    const ch = chordAt(b);
    play('kick', b, s, { vel: 0.96 * v });
    play('clap', b, s, { vel: 0.66 * v });
    play('bass', b, s, { midi: ch.bass + (ch.bass < 36 ? 12 : 0), len: len * 0.8, vel: 0.95 * v });
    for (const midi of ch.ep) play('rhodes', b, s, { midi, len, vel: 0.82 * v });
    ch.gtr.forEach((midi, i) => { const e = play('guitar', b, s, { midi, len: len * 0.8, vel: 0.85 * v }); e.t += i * 0.007; });
    for (const midi of ch.str) play('strings', b, s, { midi, len: len * 0.85, vel: 0.7 * v, attack: 0.02, release: 0.1 });
    stab(b, s, len * 0.75, 0.85 * v);
  }
  // bar 62: the tresillo from the hook, in unison
  hit(62, 0, 2.4);
  hit(62, 3, 2.4);
  hit(62, 6, 3.6);
  crash(62, 0.5, 6);
  snareRoll(62, 10, 16, 1, 0.48, 0.8);
  sing(62, [[0, 79, 2.3, 'wa'], [3, 79, 2.3, 'wa'], [6, 81, 4, 'yeah']], { v: 0.94 });
  harmony(62, [[0, 79, 2.3, 'wa'], [3, 79, 2.3, 'wa'], [6, 81, 4, 'yeah']], { v: 0.82 });
  // bar 63: again, then the drummer takes us home
  hit(63, 0, 2.4);
  hit(63, 3, 2.4);
  hit(63, 6, 2);
  snareRoll(63, 8, 11, 1, 0.45, 0.6);
  tomFill(63, 11, 0.9);
  play('kick', 63, 8, { vel: 0.8 });
  play('kick', 63, 12, { vel: 0.85 });
  sing(63, [[0, 74, 2.3, 'da'], [3, 75, 2.3, 'da'], [6, 77, 2, 'da'], [8, 79, 2, 'ba'], [10, 81, 2, 'ba'], [12, 82, 3.8, 'wee', 0.85]], { v: 0.9 });
  for (const midi of CH.F9sus.str) play('strings', 63, 8, { midi, len: 7.8, vel: 0.62, swell: true, attack: 0.3 });
  play('bass', 63, 8, { midi: 41, len: 7.6, vel: 0.85 });

  // bar 64: home
  const F = CH.Bb69;
  play('kick', 64, 0, { vel: 1 });
  play('clap', 64, 0, { vel: 0.7 });
  crash(64, 0.9);
  play('bass', 64, 0, { midi: 34, len: 18, vel: 1, release: 0.55 });
  F.ep.forEach((midi, i) => { const e = play('rhodes', 64, 0, { midi, len: 24, vel: 0.84, release: 0.7 }); e.t += i * 0.022; });
  [58, ...F.gtr].forEach((midi, i) => { const e = play('guitar', 64, 0, { midi, len: 14, vel: 0.8 }); e.t += i * 0.016; });
  for (const midi of [58, ...F.str]) play('strings', 64, 0, { midi, len: 17, vel: 0.7, attack: 0.05, release: 0.85 });
  stab(64, 0, 5, 0.8);
  aah(64, 0.85, { len: 16, release: 0.8 });
  sing(64, [[0, 82, 3, 'yeah'], [3, 79, 2.6, 'wa', 0.9], [6, 74, 15, 'love', 0.88]], { v: 0.9 });
  harmony(64, [[0, 82, 3, 'yeah'], [3, 79, 2.6, 'wa', 0.9], [6, 74, 15, 'love', 0.88]], { v: 0.78 });
  ring(64, [[8, 70, 2], [10, 74, 2], [12, 77, 2], [14, 79, 2], [16, 84, 2], [18, 86, 8]], { v: 0.5 });
  play('cymbal', 64, 0, { vel: 0.3, ride: true });

  for (const k of Object.keys(parts)) parts[k].sort((a, b) => a.t - b.t);
  // One voice for the bass: each note is damped when the next one is fretted.
  for (let i = 0; i + 1 < parts.bass.length; i++) {
    const a = parts.bass[i];
    a.dur = Math.max(0.03, Math.min(a.dur, parts.bass[i + 1].t - a.t - 0.012));
  }
  parts.kick = parts.kick.filter((e) => e.vel > 0.1);

  const duration = barStart[LAST_BAR] + (240 / barBpm(LAST_BAR)) * 1.55 + 2.7;
  // words that get thrown into the echo: [bar, from step, to step]
  const throws = [[1, 13.5, 18], [3, 13.5, 19], [15, 0, 8], [19, 0, 11], [27, 9.5, 15], [31, 10.5, 15], [39, 0, 12], [43, 0, 9], [59, 9.5, 15]];

  return { parts, duration, barStart, timeAt, throws, sections: SECTIONS, chart: CHART, lastBar: LAST_BAR };
}

module.exports = { compose, BPM, CH, CHART, SECTIONS };
