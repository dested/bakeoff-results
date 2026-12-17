/**
 * The written music. D minor, 6/8, slinky. Durations are in eighth notes; every bar adds up to 6.
 * Motif (bar 1-2 of A): A - G# A - D | F . . E - C#  : a chromatic lean, a leap, and a slide down to the leading tone,
 * over a bass that creeps down by semitones. Everything else is derived from it.
 */
export interface Chord { name: string; bass: number; pcs: number[]; v: number[] }
export interface Note { p: number; d: number; m: number }
export interface Section { name: string; chords: Chord[][]; mel: Note[][]; counter: Note[][]; lead: 'kal' | 'reed'; alt?: Note[][] }

const PC: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
export function midi(n: string): number { const m = /^([A-G][#b]?)(-?\d)$/.exec(n); if (!m) throw new Error('bad note ' + n); return PC[m[1]] + 12 * (+m[2] + 1); }

/** "A4:2 -:1 D5:.5" → notes with positions */
function bar(s: string): Note[] {
  const out: Note[] = []; let p = 0;
  for (const tok of s.trim().split(/\s+/)) { if (!tok) continue; const [n, d] = tok.split(':'); if (n !== '-') out.push({ p, d: +d, m: midi(n) }); p += +d; }
  if (Math.abs(p - 6) > 1e-6) throw new Error(`bar "${s}" has ${p} eighths`);
  return out;
}
const bars = (s: string) => s.split('|').map(bar);
/** name@bass:voicing */
const ch = (name: string, bass: string, pcs: string, v: string): Chord => ({ name, bass: midi(bass), pcs: pcs.split(' ').map(p => PC[p]), v: v.split(' ').map(midi) });

const C = {
  Dm: ch('Dm', 'D2', 'D F A E', 'A3 D4 F4'),
  DmM7: ch('DmM7/C#', 'C#2', 'C# D F A E', 'A3 C#4 F4'),
  Dm7: ch('Dm7/C', 'C2', 'C D F A', 'A3 C4 F4'),
  Bo: ch('Bm7b5', 'B1', 'B D F A', 'A3 B3 F4'),
  Bb: ch('Bbmaj7', 'Bb1', 'Bb D F A', 'Bb3 D4 F4'),
  Bbv: ch('Bbmaj7', 'Bb1', 'Bb D F A', 'A3 D4 F4'),
  Gm6: ch('Gm6', 'G2', 'G Bb D E', 'Bb3 D4 E4'),
  A7s: ch('A7', 'A1', 'A C# E G Bb', 'G3 C#4 E4'),
  A7: ch('A7b9', 'A1', 'A C# E G Bb', 'G3 Bb3 C#4 E4'),
  Eo: ch('Em7b5', 'E2', 'E G Bb D', 'G3 Bb3 D4'),
  Dm6: ch('Dm6', 'D2', 'D F A B E', 'F3 A3 D4'),
  Gm9: ch('Gm7', 'G2', 'G Bb D F A', 'Bb3 D4 F4'),
  C9: ch('C9', 'C2', 'C E G Bb D', 'Bb3 D4 E4 G4'),
  F: ch('Fmaj7', 'F2', 'F A C E G', 'A3 C4 E4 G4'),
  Dm9: ch('Dm9/F', 'F2', 'D F A E', 'F3 A3 D4'),
  E7: ch('E7b9', 'E2', 'E G# B D F', 'F3 G#3 B3 D4'),
  AbM: ch('Abmaj7#11', 'Ab1', 'Ab C Eb G D', 'G3 C4 Eb4'),
  Gmv: ch('Gm7', 'G1', 'G Bb D F A', 'F3 Bb3 D4'),
  Fso: ch('F#dim7', 'F#1', 'F# A C Eb', 'A3 C4 Eb4'),
  F69: ch('F6/9', 'F1', 'F A C D G', 'A3 C4 D4 G4'),
  Eov: ch('Em7b5', 'E1', 'E G Bb D', 'G3 Bb3 D4'),
  EbD: ch('Eb/D', 'D2', 'Eb G Bb D', 'G3 Bb3 Eb4'),
  GmD: ch('Gm/D', 'D2', 'G Bb D F A', 'G3 Bb3 D4'),
  Bb7: ch('Bb7', 'Bb1', 'Bb D F Ab', 'Ab3 D4 F4'),
  Cso: ch('C#dim7', 'C#2', 'C# E G Bb', 'G3 C#4 E4'),
  Cm6: ch('Cm6', 'C2', 'C Eb G A', 'G3 C4 Eb4'),
  Bdo: ch('Bdim7', 'B1', 'B D F Ab', 'Ab3 B3 D4'),
  Ebm: ch('Ebmaj7', 'Eb2', 'Eb G Bb D', 'G3 Bb3 D4'),
  // major, for the won cadence
  D69: ch('D6/9', 'D2', 'D F# A B E', 'F#3 A3 B3 E4'),
  DM: ch('Dadd9', 'D2', 'D F# A E B', 'F#3 A3 D4 E4'),
  Gmaj: ch('Gmaj7/D', 'D2', 'G B D F# A', 'G3 B3 D4 F#4'),
  Gm6D: ch('Gm6/D', 'D2', 'G Bb D E A', 'G3 Bb3 D4 E4'),
  A13: ch('A9sus', 'A1', 'A D E G B C#', 'G3 B3 D4 E4'),
};
const prog = (...x: (Chord | Chord[])[]): Chord[][] => x.map(c => (Array.isArray(c) ? c : [c]));

const progA = prog(C.Dm, C.DmM7, C.Dm7, C.Bo, C.Bb, C.Gm6, C.A7s, C.A7);
const ctrA = bars('D4:6 | C#4:6 | C4:6 | B3:6 | Bb3:6 | Bb3:3 D4:3 | C#4:6 | E4:3 C#4:3');

export const SECTIONS = {
  A: {
    name: 'A', lead: 'kal', chords: progA, counter: ctrA,
    mel: bars(`A4:2 G#4:1 A4:2 D5:1 | F5:3 E5:2 C#5:1 | D5:2 C5:1 A4:2 F4:1 | B4:3 A4:3 |
               A4:2 G#4:1 A4:2 D5:1 | E5:3 D5:2 Bb4:1 | A4:2 Bb4:1 C#5:2 E5:1 | G5:2 F5:1 E5:3`),
    // how the tune thins out when the cellar is quiet
    alt: bars(`A4:2 G#4:1 A4:3 | F5:3 -:3 | D5:2 C5:1 A4:3 | -:6 | A4:2 G#4:1 A4:2 D5:1 | E5:6 | -:3 C#5:3 | -:6`),
  },
  A2: {
    name: 'A2', lead: 'kal', chords: prog(C.Dm, C.DmM7, C.Dm7, C.Bo, C.Bb, C.Gm6, [C.Eo, C.A7], C.Dm6), counter: bars('F4:6 | C#4:6 | C4:6 | D4:6 | D4:6 | E4:6 | D4:3 C#4:3 | D4:6'),
    mel: bars(`A4:1 A4:1 G#4:1 A4:2 D5:1 | F5:2 G5:1 E5:2 C#5:1 | D5:1 C5:1 A4:1 C5:1 A4:1 F4:1 | B4:2 A4:1 D5:2 F5:1 |
               A5:3 F5:2 D5:1 | G5:2 E5:1 D5:2 Bb4:1 | Bb4:2 G4:1 A4:2 C#5:1 | D5:3 -:1 A4:.5 G#4:.5 A4:1`),
    alt: bars(`-:3 A4:2 D5:1 | F5:6 | -:3 A4:2 F4:1 | B4:6 | A5:3 F5:2 D5:1 | G5:6 | Bb4:2 G4:1 C#5:3 | D5:6`),
  },
  B: {
    name: 'B', lead: 'reed', chords: prog(C.Gm9, C.C9, C.F, C.Bbv, C.Eo, C.A7, C.Dm9, [C.E7, C.A7]), counter: bars('D4:6 | E4:6 | E4:6 | D4:6 | D4:6 | C#4:6 | D4:6 | D4:3 C#4:3'),
    mel: bars(`Bb4:3 D5:2 F5:1 | E5:5 D5:1 | C5:3 A4:2 C5:1 | D5:5 Bb4:1 | G4:3 Bb4:2 D5:1 | C#5:5 E5:1 | F5:2 E5:1 D5:2 A4:1 | G#4:3 A4:3`),
    alt: bars(`Bb4:3 D5:3 | E5:6 | C5:3 A4:3 | D5:6 | G4:3 Bb4:3 | C#5:6 | F5:3 D5:3 | G#4:3 A4:3`),
  },
  C: {
    name: 'C', lead: 'kal', chords: prog(C.Bbv, C.A7, C.AbM, C.Gmv, C.Fso, C.F69, C.Eov, C.A7), counter: bars('F4:6 | E4:6 | Eb4:6 | D4:6 | Eb4:6 | D4:6 | D4:6 | C#4:6'),
    // hemiola: three in the time of two
    mel: bars(`D5:2 F5:2 A5:2 | G5:4 E5:2 | C5:2 Eb5:2 G5:2 | F5:4 D5:2 | A4:2 C5:2 Eb5:2 | D5:4 C5:2 | Bb4:2 D5:2 E5:2 | C#5:3 -:1 Bb4:1 G4:1`),
  },
  BA: {
    name: 'BA', lead: 'reed', chords: prog(C.Dm, C.Dm, C.EbD, C.Dm, C.GmD, C.Bb7, C.A7s, C.A7), counter: bars('D4:6 | F4:6 | Eb4:6 | D4:6 | D4:6 | D4:6 | C#4:6 | E4:3 C#4:3'),
    mel: bars(`A3:2 G#3:1 A3:2 D4:1 | F4:3 E4:2 C#4:1 | Eb4:2 D4:1 Eb4:2 G4:1 | A4:3 F4:2 D4:1 | G4:2 F#4:1 G4:2 Bb4:1 | Ab4:3 F4:2 D4:1 | C#4:2 E4:1 G4:2 Bb4:1 | A4:2 G4:1 E4:2 C#4:1`),
  },
  BB: {
    name: 'BB', lead: 'reed', chords: prog(C.Dm, C.Cso, C.Cm6, C.Bdo, C.Bb7, C.Ebm, C.E7, C.A7), counter: bars('D4:6 | E4:6 | Eb4:6 | D4:6 | D4:6 | Eb4:3 D4:3 | D4:6 | C#4:6'),
    mel: bars(`D5:5 A4:1 | G4:3 Bb4:3 | A4:3 G4:2 Eb4:1 | F4:3 Ab4:3 | Ab4:5 F4:1 | G4:2 F4:1 Eb4:2 D4:1 | D4:3 G#4:3 | A4:2 Bb4:1 C#5:2 E5:1`),
  },
  // resolved: the motif lands on F sharp
  W: {
    name: 'W', lead: 'kal', chords: prog(C.Gm6D, C.A13, C.DM, C.D69), counter: bars('D4:6 | D4:3 C#4:3 | D4:6 | F#4:6'),
    mel: bars('Bb4:2 A4:1 Bb4:2 D5:1 | E5:3 D5:2 C#5:1 | D5:2 C#5:1 D5:2 E5:1 | F#5:6'),
  },
  W2: {
    name: 'W2', lead: 'kal', chords: prog(C.DM, C.Gmaj, C.DM, C.Gm6D, C.DM, C.Gmaj, C.A13, C.D69), counter: bars('D4:6 | D4:6 | F#4:6 | E4:6 | D4:6 | D4:6 | D4:3 C#4:3 | D4:6'),
    mel: bars('A4:2 G#4:1 A4:2 D5:1 | F#5:3 D5:3 | A4:3 F#4:3 | Bb4:3 G4:3 | A4:2 G#4:1 A4:2 D5:1 | B5:3 A5:2 F#5:1 | E5:3 D5:2 C#5:1 | D5:6'),
  },
  // the motif collapsing; the scheduler also bends and slows it
  L: {
    name: 'L', lead: 'kal', chords: prog(C.Dm, C.DmM7, C.Dm7, C.Bo, C.Bb, C.A7, C.Dm, C.Dm), counter: bars('D4:6 | C#4:6 | C4:6 | B3:6 | Bb3:6 | A3:6 | -:6 | -:6'),
    mel: bars('A4:2 G#4:1 A4:2 D5:1 | F5:3 E5:2 C#5:1 | A4:2 G#4:1 A4:3 | F4:3 -:3 | D4:3 -:3 | -:3 C#4:3 | D4:6 | -:6'),
  },
} satisfies Record<string, Section>;
export type SectionName = keyof typeof SECTIONS;
export const sec = (n: SectionName): Section => SECTIONS[n];
