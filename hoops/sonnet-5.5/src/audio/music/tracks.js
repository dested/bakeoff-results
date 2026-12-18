// Procedural music tracks. Each track is data + a step() function called once per 16th note by the scheduler (index.js).
// All tracks are original: simple chord loops, drum-machine patterns, a bass line, chord stabs/pads, arps and a lead riff.
import { drums, synths } from './instruments.js';

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
/** 'F#4' -> MIDI note number. */
export const N = (s) => {
  if (typeof s === 'number') return s;
  const m = /^([A-G]#?)(-?\d)$/.exec(s);
  return SEMI[m[1]] + 12 * (+m[2] + 1);
};
/** Drum pattern string -> velocities (x normal, X accent, o ghost, . rest). */
const P = (str) => [...str.replace(/[\s|]/g, '')].map((c) => (c === 'X' ? 1.12 : c === 'x' ? 0.82 : c === 'O' ? 0.62 : c === 'o' ? 0.4 : 0));
/** [[step, note, lenSteps, vel]...] per bar -> per bar Map(step -> list of [midi, len, vel]). */
const seq = (bars) => bars.map((notes) => {
  const m = new Map();
  for (const [s, n, len, v] of notes) { if (!m.has(s)) m.set(s, []); m.get(s).push([N(n), len, v ?? 1]); }
  return m;
});
// chord-relative degrees for bass lines
const DEG = (root, q, d) => root + ({ 1: 0, 3: q === 'm' ? 3 : 4, 4: 5, 5: 7, 7: q === 'M' ? 11 : 10, o: 12, 9: 14 }[d] ?? 0);
const bassSeq = (pat) => pat.map(([s, d, len, v]) => [s, d, len, v ?? 1]);

// ======================================================================================================================
// GAME: funky hip-hop, 104 BPM. A 64-bar form (2.3 min) that returns with a different section order and rotated riffs each cycle (6 cycles = 14 min):
//   section 0  E minor   (riff 1 then riff 2)      section 1  G minor (+3)  (riff 3 then riff 1)
//   section 2  A minor   (+5; riff 2 then riff 3, 3-bar breakdown in the first pass)   section 3  E minor again, octave-doubled lead
// Each section is 2 x 8 bars over the same chord pattern (transposed), with its own bass line, kick/hat/stab grooves,
// a mini fill every 4 bars, a big fill every 8 bars and a crash + riser at section changes.
// Intensity adds stabs -> shakers/claps -> lead -> arps/crash and up to +7 % tempo.
// ======================================================================================================================
const GAME_BASE = [ // 8-bar progression in E minor: bass root, quality, stab voicing
  { r: 'E2', q: 'm', st: ['G3', 'B3', 'D4', 'E4'] }, { r: 'E2', q: 'm', st: ['G3', 'B3', 'D4', 'E4'] },
  { r: 'C2', q: 'M', st: ['G3', 'B3', 'C4', 'E4'] }, { r: 'D2', q: 'M', st: ['A3', 'B3', 'D4', 'F#4'] },
  { r: 'A2', q: 'm', st: ['A3', 'C4', 'E4', 'G4'] }, { r: 'A2', q: 'm', st: ['A3', 'C4', 'E4', 'G4'] },
  { r: 'C2', q: 'M', st: ['G3', 'B3', 'C4', 'E4'] }, { r: 'B1', q: 'd', st: ['B3', 'D#4', 'F#4', 'A4'] },
].map((c) => ({ r: N(c.r), q: c.q, st: c.st.map(N) }));
const foldBass = (r) => { while (r > 46) r -= 12; while (r < 35) r += 12; return r; };
/** The progression transposed by `t` semitones (key change). */
const transposeChords = (t) => GAME_BASE.map((c) => ({ r: foldBass(c.r + t), q: c.q, st: c.st.map((n) => n + t) }));
const GAME_BASS = {
  A: bassSeq([[0, 1, 2], [3, 1, 1, 0.7], [5, 'o', 1, 0.6], [6, 1, 1, 0.7], [8, 1, 2], [11, 3, 1, 0.7], [12, 5, 1, 0.8], [14, 4, 1, 0.7], [15, 3, 1, 0.5]]),
  B: bassSeq([[0, 1, 1], [1, 1, 1, 0.5], [3, 'o', 1, 0.8], [4, 7, 1, 0.7], [6, 5, 1, 0.8], [8, 1, 2], [11, 1, 1, 0.7], [12, 5, 2, 0.9], [14, 3, 1, 0.7]]),
  C: bassSeq([[0, 1, 1], [1, 1, 1, 0.5], [3, 1, 1, 0.8], [4, 5, 1, 0.7], [6, 1, 1, 0.8], [7, 'o', 1, 0.6], [8, 1, 1], [10, 1, 1, 0.7], [11, 3, 1, 0.7], [12, 5, 1, 0.8], [13, 5, 1, 0.5], [14, 4, 1, 0.7], [15, 3, 1, 0.6]]),
  D: bassSeq([[0, 1, 3], [4, 5, 1, 0.7], [6, 'o', 1, 0.7], [8, 7, 2, 0.9], [11, 5, 1, 0.7], [12, 4, 1, 0.8], [13, 3, 1, 0.7], [14, 1, 2, 0.9]]),
};
// three lead riffs written in E minor over the progression above (transposed per section)
const GAME_LEADS = [
  seq([
    [[0, 'E5', 3], [4, 'D5', 1], [6, 'B4', 2], [10, 'D5', 2], [14, 'E5', 2]],
    [[0, 'G5', 3], [4, 'E5', 2], [8, 'D5', 2], [12, 'B4', 4]],
    [[0, 'E5', 2], [3, 'G5', 1], [4, 'E5', 2], [8, 'D5', 1], [10, 'C5', 2], [14, 'B4', 2]],
    [[0, 'A4', 2], [3, 'B4', 1], [4, 'D5', 2], [8, 'E5', 4], [14, 'D5', 2]],
    [[0, 'A4', 3], [4, 'C5', 1], [6, 'E5', 2], [10, 'D5', 2], [14, 'C5', 2]],
    [[0, 'B4', 3], [4, 'D5', 2], [8, 'E5', 2], [12, 'D5', 2], [14, 'B4', 2]],
    [[0, 'E5', 2], [3, 'G5', 1], [4, 'E5', 2], [8, 'D5', 1], [10, 'C5', 2], [14, 'B4', 2]],
    [[0, 'F#5', 2], [3, 'D#5', 1], [4, 'B4', 2], [8, 'A4', 2], [10, 'F#4', 2], [14, 'B4', 2]],
  ]),
  seq([ // syncopated 16ths
    [[0, 'B4', 1], [1, 'D5', 1], [2, 'E5', 2], [6, 'G5', 2], [8, 'E5', 1], [9, 'D5', 1], [10, 'B4', 2], [14, 'A4', 2]],
    [[0, 'B4', 2], [3, 'E5', 1], [4, 'G5', 3], [8, 'A5', 2], [10, 'G5', 2], [12, 'E5', 4]],
    [[0, 'G5', 2], [2, 'E5', 2], [4, 'C5', 2], [6, 'D5', 1], [7, 'E5', 1], [8, 'G5', 4], [14, 'E5', 2]],
    [[0, 'F#5', 2], [2, 'A5', 2], [4, 'F#5', 2], [6, 'E5', 2], [8, 'D5', 4], [12, 'E5', 1], [13, 'F#5', 1], [14, 'A5', 2]],
    [[0, 'C5', 1], [1, 'E5', 1], [2, 'A5', 3], [6, 'G5', 2], [8, 'E5', 2], [10, 'C5', 2], [12, 'D5', 4]],
    [[0, 'E5', 2], [2, 'G5', 2], [4, 'A5', 4], [10, 'G5', 1], [11, 'E5', 1], [12, 'D5', 4]],
    [[0, 'E5', 1], [1, 'G5', 1], [2, 'B5', 2], [4, 'G5', 2], [6, 'E5', 2], [8, 'D5', 2], [10, 'C5', 2], [12, 'E5', 4]],
    [[0, 'F#5', 2], [2, 'D#5', 2], [4, 'F#5', 2], [6, 'A5', 2], [8, 'B5', 4], [12, 'A5', 2], [14, 'F#5', 2]],
  ]),
  seq([ // sparse, long notes with leaps
    [[0, 'E5', 6], [8, 'B4', 4], [12, 'D5', 4]],
    [[0, 'E5', 4], [4, 'G5', 4], [8, 'B5', 6]],
    [[0, 'G5', 4], [4, 'E5', 4], [8, 'C5', 8]],
    [[0, 'D5', 2], [2, 'F#5', 2], [4, 'A5', 8], [12, 'F#5', 4]],
    [[0, 'A4', 4], [4, 'C5', 4], [8, 'E5', 8]],
    [[0, 'D5', 4], [4, 'E5', 4], [8, 'G5', 4], [12, 'E5', 4]],
    [[0, 'G5', 4], [4, 'E5', 4], [8, 'D5', 4], [12, 'C5', 4]],
    [[0, 'D#5', 4], [4, 'F#5', 4], [8, 'A5', 4], [12, 'F#5', 4]],
  ]),
];
const GK = { A: P('X..x...x..x.....'), B: P('X..x...x..x..o.x'), C: P('X.....x.x..x....'), D: P('X..x..x...x...x.') };
const GS = { A: P('....X..o....X.o.'), B: P('....X..o....X..o'), C: P('....X.o.....X.oo') };
const GS_FILL = P('....X...o.o.XxXx'), GS_ROLL = P('....X...XxXxXXXX');
const GH = { A: P('XoxoXoxoXoxoXoxo'), B: P('XoxxXoxoXoxxXoxo'), C: P('XxxoXoxxXoxoXxxo') };  // 16th hats; odd steps are ghosts
const GSTAB = { A: [P('...x..x...x.....'), P('...x..x...x...x.')], B: [P('..x...x..x..x...'), P('..x..xx..x..x.x.')], C: [P('...x....x..x....'), P('...x..x.x..x..x.')] };
const ARP16 = [0, 1, 2, 3, 2, 1, 3, 2, 0, 1, 2, 3, 2, 1, 3, 2];
// per section: key shift, groove letters, which lead riff plays in pass 0 / pass 1, octave-doubled lead
const GAME_SECTIONS = [
  { t: 0, bass: 'A', kick: 'A', snare: 'A', hat: 'A', stab: 'A', lead: [0, 1], double: false, arp: false },
  { t: 3, bass: 'C', kick: 'D', snare: 'B', hat: 'B', stab: 'B', lead: [2, 0], double: false, arp: true },
  { t: 5, bass: 'D', kick: 'C', snare: 'C', hat: 'C', stab: 'C', lead: [1, 2], double: false, arp: false, breakdown: true },
  { t: 0, bass: 'A', kick: 'B', snare: 'A', hat: 'B', stab: 'A', lead: [0, 1], double: true, arp: true },
].map((sec) => ({ ...sec, chords: transposeChords(sec.t) }));

const game = {
  bpm: 104, swing: 0.13, bars: 64, tempoRange: 0.07, level: 0.14,
  step(S, i, t) {
    const { I, sd, m } = S;
    const gbarAll = i >> 4, gbar = gbarAll % 64, s = i & 15;
    // the 64-bar form repeats with a different section order and rotated lead riffs every cycle: it takes 6 cycles (about 14 min) to come back to the start
    const cycle = ((gbarAll / 64) | 0) % 6;
    const sec = GAME_SECTIONS[(cycle & 1 ? [2, 3, 0, 1] : [0, 1, 2, 3])[gbar >> 4]], pass = (gbar >> 3) & 1, bar = gbar & 7;
    const ch = sec.chords[bar];
    const miniFill = (bar & 3) === 3, bigFill = bar === 7;
    const breakdown = sec.breakdown && pass === 0 && bar >= 4 && bar <= 6 && I < 0.9;
    // ---- drums
    if (!breakdown) {
      const kv = (miniFill ? GK.B : GK[sec.kick])[s];
      if (kv) { drums.kick(m, t, kv * 0.95); S.pump(t, 0.35); }
      if (I > 0.55 && s === 14 && (bar & 1) === 1) { drums.kick(m, t, 0.7); S.pump(t, 0.25); }
      const sv = (bigFill ? (I > 0.5 ? GS_ROLL : GS_FILL) : miniFill && I > 0.35 ? GS_FILL : GS[sec.snare])[s];
      if (sv) { drums.snare(m, t, sv * 0.9 * (bigFill && s >= 8 ? 0.6 + 0.05 * (s - 8) : 1)); if (I > 0.5 && sv > 0.5 && !(bigFill && s >= 8)) drums.clap(m, t, sv * 0.55); }
      if (bigFill && s >= 12) drums.tom(m, t, [190, 160, 130, 100][s - 12], 0.55);
    } else if (s === 4 || s === 12) drums.rim(m, t, 0.7);
    const hv = GH[sec.hat][s];
    if (hv && (hv > 0.5 || I > 0.35)) drums.hat(m, t, hv * (breakdown ? 0.6 : 0.7 + 0.4 * I), s === 14 && (bar & 1) === 1);
    if (I > 0.45 && (s & 1) === 1) drums.shaker(m, t, 0.5 + 0.4 * I);
    if (I > 0.75 && (s === 6 || s === 14) && pass === 1) drums.cowbell(m, t, 0.5);
    // ---- bass (pattern B on the turnaround bars)
    for (const [bs, d, len, bv] of (bigFill || miniFill && sec.bass === 'A' ? GAME_BASS.B : GAME_BASS[sec.bass])) {
      if (bs === s) synths.bass(m, t, DEG(ch.r, ch.q, d), len * sd * 0.92, bv * (0.9 + 0.2 * I), 'funk');
    }
    // ---- stabs
    if (I > 0.22) {
      const p = GSTAB[sec.stab][I > 0.6 ? 1 : 0];
      if (p[s]) synths.stab(m, t, ch.st, s === 10 ? 0.22 : 0.13, 0.7 + 0.3 * I, 'funk');
    }
    // ---- lead (+ octave double in the last section) and arps
    if (I > 0.55) {
      const ev = GAME_LEADS[(sec.lead[pass] + cycle) % 3][bar].get(s);
      if (ev) {
        for (const [n, len, v] of ev) {
          let nn = n + sec.t;
          while (nn > 83) nn -= 12;                  // keep transposed riffs out of the shrill range
          synths.lead(m, t, nn, len * sd * 0.95, v * (0.6 + 0.4 * I), 0.3);
          if (sec.double && I > 0.7) synths.lead(m, t, nn - 12, len * sd * 0.9, v * 0.3, 0.3);
        }
      }
    }
    if (sec.arp && I > 0.8 && (s & 1) === 0) synths.pluck(m, t, ch.st[ARP16[s] & 3] + 12, sd * 1.6, 0.22, 'sq');
    // ---- sections
    if (s === 0 && bar === 0 && pass === 0 && I > 0.4) { drums.crash(m, t, 0.7); }
    if (s === 0 && bar === 0 && pass === 1 && I > 0.7) drums.crash(m, t, 0.5);
    if (s === 0 && bar === 7 && pass === 1 && I > 0.5) drums.riser(m, t, sd * 16, 0.6);
  },
};

// ======================================================================================================================
// FIRE: driving synthwave/EDM-ish C# minor, 112 BPM with side-chain pumping bass, 16th arps and a screaming lead.
// ======================================================================================================================
const FIRE_CH = [
  { r: N('C#2'), q: 'm', n: ['C#4', 'E4', 'G#4', 'B4'] }, { r: N('A1'), q: 'M', n: ['A3', 'C#4', 'E4', 'A4'] },
  { r: N('E2'), q: 'M', n: ['E4', 'G#4', 'B4', 'E5'] }, { r: N('B1'), q: 'd', n: ['B3', 'D#4', 'F#4', 'B4'] },
].map((c) => ({ ...c, n: c.n.map(N) }));
const FIRE_LEAD = seq([
  [[0, 'C#5', 2], [2, 'E5', 2], [4, 'G#5', 4], [10, 'F#5', 1], [11, 'E5', 1], [12, 'C#5', 4]],
  [[0, 'C#5', 2], [2, 'E5', 2], [4, 'A5', 4], [10, 'G#5', 1], [11, 'E5', 1], [12, 'C#5', 4]],
  [[0, 'B4', 2], [2, 'E5', 2], [4, 'G#5', 4], [10, 'B5', 2], [12, 'G#5', 4]],
  [[0, 'D#5', 2], [2, 'F#5', 2], [4, 'B5', 4], [10, 'A5', 1], [11, 'F#5', 1], [12, 'D#5', 4]],
]);
const ARP = [0, 1, 2, 3, 2, 1, 3, 2, 0, 1, 2, 3, 2, 1, 3, 2];
const FK = P('X...X...X...X...'), FK_FILL = P('X...X...X..xX.xx');
const FS = P('....X.......X...');
const FBASS = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];

const fire = {
  bpm: 112, swing: 0.0, bars: 8, tempoRange: 0.04, level: 0.052,
  step(S, i, t) {
    const { I, sd, m } = S;
    const bar = (i >> 4) % 8, s = i & 15, ch = FIRE_CH[bar & 3];
    const fill = bar === 3 || bar === 7;
    const kv = (fill ? FK_FILL : FK)[s];
    if (kv) { drums.kick(m, t, kv, '808'); S.pump(t, 0.55); }
    if (FS[s]) { drums.snare(m, t, 0.9, 'gated'); drums.clap(m, t, 0.7); }
    if (s % 2 === 0 && s % 4 !== 0) drums.hat(m, t, 0.75, true);   // open hats on the off-beats
    else drums.hat(m, t, s % 2 ? 0.35 : 0.6, false);
    if (fill && s >= 12) drums.tom(m, t, [200, 160, 130, 100][s - 12], 0.7);
    if (bar === 0 && s === 0 || bar === 4 && s === 0) drums.crash(m, t, 0.7);
    if ((bar === 3 || bar === 7) && s === 0) drums.riser(m, t, sd * 16, 0.8);
    // pumping 16th bass
    if (FBASS.includes(s)) synths.bass(m, t, ch.r + (s % 4 === 3 ? 12 : 0), sd * 0.8, 0.9, 'pump');
    // arp (more open filter + octave on the second half of the loop)
    synths.pluck(m, t, ch.n[ARP[s]] + (bar >= 4 ? 12 : 0), sd * 0.9, 0.35 + 0.35 * I, 'saw');
    // pad stab on the one
    if (s === 0 || s === 10) synths.stab(m, t, ch.n.map((n) => n - 12), s === 0 ? 0.5 : 0.18, 0.7, 'brass');
    // lead riff
    const ev = FIRE_LEAD[bar & 3].get(s);
    if (ev && bar >= 2) for (const [n, len, v] of ev) synths.lead(m, t, n + (bar >= 6 ? 12 : 0), len * sd * 0.95, v * 0.8, 0.35);
  },
};

// ======================================================================================================================
// MENU: heroic synthwave in A minor, 108 BPM (pads, 3-3-2 arp, gated snare, lead hook).
// ======================================================================================================================
const MENU_CH = [
  { r: N('A2'), n: ['A3', 'C4', 'E4', 'A4'] }, { r: N('F2'), n: ['F3', 'A3', 'C4', 'F4'] }, { r: N('C3'), n: ['E3', 'G3', 'C4', 'E4'] }, { r: N('G2'), n: ['G3', 'B3', 'D4', 'G4'] },
  { r: N('A2'), n: ['A3', 'C4', 'E4', 'A4'] }, { r: N('F2'), n: ['F3', 'A3', 'C4', 'F4'] }, { r: N('G2'), n: ['G3', 'B3', 'D4', 'G4'] }, { r: N('E2'), n: ['E3', 'G#3', 'B3', 'E4'] },
].map((c) => ({ ...c, n: c.n.map(N) }));
const MENU_LEAD = seq([
  [[0, 'A4', 2], [2, 'C5', 2], [4, 'E5', 6], [10, 'D5', 2], [12, 'C5', 4]],
  [[0, 'A4', 2], [2, 'C5', 2], [4, 'F5', 6], [10, 'E5', 2], [12, 'C5', 4]],
  [[0, 'G4', 2], [2, 'C5', 2], [4, 'E5', 6], [10, 'D5', 2], [12, 'E5', 4]],
  [[0, 'D5', 4], [6, 'B4', 2], [8, 'D5', 8]],
  [[0, 'A4', 2], [2, 'C5', 2], [4, 'E5', 6], [10, 'G5', 2], [12, 'E5', 4]],
  [[0, 'C5', 2], [2, 'F5', 2], [4, 'A5', 6], [10, 'G5', 2], [12, 'F5', 4]],
  [[0, 'B4', 2], [2, 'D5', 2], [4, 'G5', 6], [10, 'F5', 2], [12, 'D5', 4]],
  [[0, 'B4', 2], [2, 'G#4', 2], [4, 'E5', 12]],
]);
const MK = P('X.......X.......'), MS = P('....X.......X...'), MH = P('x.x.x.x.x.x.x.x.');
const ARP332 = new Map([[0, 0], [3, 1], [6, 2], [8, 3], [11, 2], [14, 1]]);

const menu = {
  bpm: 108, swing: 0, bars: 8, tempoRange: 0, level: 0.068,
  step(S, i, t) {
    const { sd, m } = S;
    const bar = (i >> 4) % 8, s = i & 15, ch = MENU_CH[bar];
    if (MK[s]) { drums.kick(m, t, 0.9); S.pump(t, 0.3); }
    if (MS[s]) drums.snare(m, t, 0.85, 'gated');
    if (MH[s]) drums.hat(m, t, s % 4 === 2 ? 0.7 : 0.45, s === 14);
    if (bar % 4 === 3 && s >= 12) drums.tom(m, t, [220, 170, 140, 110][s - 12], 0.5);
    if (s % 2 === 0) synths.bass(m, t, ch.r + (s % 8 === 6 ? 12 : 0), sd * 1.7, 0.8, 'sub');
    if (s === 0) synths.pad(m, t, ch.n, sd * 16, 0.9);
    if (ARP332.has(s)) synths.pluck(m, t, ch.n[ARP332.get(s) % ch.n.length] + 12, sd * 1.8, 0.55, 'sq');
    const ev = MENU_LEAD[bar].get(s);
    if (ev && bar >= 0) for (const [n, len, v] of ev) synths.lead(m, t, n, len * sd * 0.95, v * 0.8, 0.4);
    if (bar === 0 && s === 0) drums.crash(m, t, 0.4);
  },
};

// ======================================================================================================================
// BREAK: relaxed boom-bap in D dorian, 100 BPM (electric piano comping, walking bass, brushed hats).
// ======================================================================================================================
const BREAK_CH = [
  { r: N('D2'), q: 'm', n: ['F3', 'A3', 'C4', 'E4'] }, { r: N('G2'), q: 'd', n: ['F3', 'B3', 'D4', 'G4'] },
  { r: N('C2'), q: 'M', n: ['E3', 'G3', 'B3', 'D4'] }, { r: N('A2'), q: 'm', n: ['E3', 'G3', 'C4', 'E4'] },
].map((c) => ({ ...c, n: c.n.map(N) }));
const BREAK_BASS = bassSeq([[0, 1, 3], [4, 3, 3, 0.7], [8, 5, 3, 0.8], [12, 'o', 2, 0.7], [14, 5, 1, 0.6]]);
const BREAK_LEAD = seq([
  [[2, 'A4', 3], [8, 'C5', 2]], [[0, 'B4', 3], [10, 'D5', 4]], [[2, 'G4', 3], [8, 'B4', 6]], [[0, 'A4', 4], [8, 'E5', 6]],
]);
const BK = P('X.....x...x.....'), BS = P('....x..o....X..o'), BH = P('x.o.x.o.x.o.x.oo');
const break_ = {
  bpm: 100, swing: 0.2, bars: 4, tempoRange: 0, level: 0.12,
  step(S, i, t) {
    const { sd, m } = S;
    const bar = (i >> 4) % 4, s = i & 15, ch = BREAK_CH[bar];
    if (BK[s]) { drums.kick(m, t, BK[s] * 0.9, '808'); S.pump(t, 0.2); }
    if (BS[s]) drums.snare(m, t, BS[s] * 0.8);
    if (BH[s]) drums.hat(m, t, BH[s] * 0.6, false);
    for (const [bs, d, len, bv] of BREAK_BASS) if (bs === s) synths.bass(m, t, DEG(ch.r, ch.q, d), len * sd * 0.9, bv, 'funk');
    if (s === 0) synths.epiano(m, t, ch.n, sd * 5, 0.9);
    if (s === 6 || s === 10) synths.epiano(m, t, ch.n.slice(1), sd * 1.5, 0.7);
    if (s === 14 && bar % 2 === 1) drums.rim(m, t, 0.6);
    const ev = BREAK_LEAD[bar].get(s);
    if (ev) for (const [n, len, v] of ev) synths.blip(m, t, n, len * sd * 0.9, v * 0.8);
  },
};

// ======================================================================================================================
// FINAL: triumphant fanfare in G major, 108 BPM (brass stabs, octave bass, snare fills, anthem lead).
// ======================================================================================================================
const FINAL_CH = [
  { r: N('G2'), n: ['G3', 'B3', 'D4', 'G4'] }, { r: N('D2'), n: ['F#3', 'A3', 'D4', 'F#4'] }, { r: N('E2'), n: ['G3', 'B3', 'E4', 'G4'] }, { r: N('C2'), n: ['G3', 'C4', 'E4', 'G4'] },
  { r: N('G2'), n: ['G3', 'B3', 'D4', 'G4'] }, { r: N('D2'), n: ['F#3', 'A3', 'D4', 'F#4'] }, { r: N('C2'), n: ['G3', 'C4', 'E4', 'G4'] }, { r: N('D2'), n: ['F#3', 'A3', 'D4', 'A4'] },
].map((c) => ({ ...c, n: c.n.map(N) }));
const FINAL_LEAD = seq([
  [[0, 'G4', 1], [1, 'B4', 1], [2, 'D5', 1], [3, 'G5', 5], [8, 'F#5', 2], [10, 'G5', 2], [12, 'A5', 4]],
  [[0, 'F#5', 4], [4, 'E5', 2], [6, 'D5', 2], [8, 'A4', 4], [12, 'D5', 4]],
  [[0, 'E5', 3], [3, 'D5', 1], [4, 'B4', 2], [6, 'G4', 2], [8, 'B4', 4], [12, 'E5', 4]],
  [[0, 'C5', 2], [2, 'E5', 2], [4, 'G5', 6], [10, 'E5', 2], [12, 'D5', 4]],
  [[0, 'D5', 2], [2, 'G5', 2], [4, 'B5', 6], [10, 'A5', 2], [12, 'G5', 4]],
  [[0, 'A5', 4], [4, 'F#5', 2], [6, 'A5', 2], [8, 'A5', 8]],
  [[0, 'G5', 3], [3, 'E5', 1], [4, 'C5', 4], [8, 'E5', 2], [10, 'G5', 2], [12, 'E5', 4]],
  [[0, 'F#5', 2], [2, 'A5', 2], [4, 'D5', 4], [8, 'F#5', 2], [10, 'A5', 2], [12, 'A5', 4]],
]);
const FNK = P('X...X...X...X...'), FNS = P('....X.......X...');
const STAB_FAN = new Set([0, 6, 8, 10]);
const final = {
  bpm: 108, swing: 0, bars: 8, tempoRange: 0, level: 0.103,
  step(S, i, t) {
    const { sd, m } = S;
    const bar = (i >> 4) % 8, s = i & 15, ch = FINAL_CH[bar];
    if (FNK[s]) { drums.kick(m, t, FNK[s] * 0.85); S.pump(t, 0.25); }
    if (FNS[s]) { drums.snare(m, t, 0.9); drums.clap(m, t, 0.6); }
    if (bar === 3 || bar === 7) { if (s >= 8) drums.snare(m, t, 0.3 + (s - 8) * 0.09); }   // build-up roll
    else if (s % 2 === 0) drums.hat(m, t, s % 4 === 2 ? 0.65 : 0.4, s === 14);
    if ((bar === 0 || bar === 4) && s === 0) drums.crash(m, t, 0.8);
    if (s % 2 === 0) synths.bass(m, t, ch.r + (s % 4 === 2 ? 12 : 0), sd * 1.6, 0.8, 'funk');
    if (STAB_FAN.has(s)) synths.stab(m, t, ch.n, s === 0 ? sd * 6 : sd * 1.4, s === 0 ? 1 : 0.8, 'brass');
    if (s === 0) synths.pad(m, t, ch.n, sd * 16, 0.7);
    const ev = FINAL_LEAD[bar].get(s);
    if (ev) for (const [n, len, v] of ev) synths.lead(m, t, n, len * sd * 0.95, v * 0.9, 0.3);
  },
};

export const TRACKS = { game, fire, menu, break: break_, final };
export const TRACK_NAMES = ['menu', 'game', 'break', 'fire', 'final'];
