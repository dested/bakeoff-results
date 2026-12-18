// Procedural music: drum-machine / slap-bass / stab / FM-piano samples (pre-rendered, pure DSP) and
// the note data of the four tracks. The real-time scheduler lives in ../audio.ts (MusicPlayer).
// All melodies and grooves here are original.

import { Rng, Svf, Biquad, OnePole, mk, karplus, thump, highpass, softClip, peakOf, scale, midiHz, fsin, blep, sweptNoise, envAD, mixInto } from './dsp';

export type LeadPreset = 'square' | 'brass' | 'whistle';
export type MusEv =
  | { k: 's'; id: string; v: number; len?: number; pan?: number }
  | { k: 'lead'; m: number; len: number; v: number; preset: LeadPreset };

export interface TrackDef {
  bpm: number;
  swing: number;   // 0..0.5, delay of odd 16ths as a fraction of a 16th
  steps: number;   // 16ths in the pattern
  loop: boolean;
  ev: MusEv[][];
  gain: number;
}

const S = (sr: number, t: number) => Math.round(sr * t);
const normTo = (b: Float32Array, p: number) => { const pk = peakOf(b); return pk > 0 ? scale(b, p / pk) : b; };

// ---------------------------------------------------------------- instrument samples

function kick(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.5);
  thump(out, sr, 0, 175, 47, 0.028, 0.2, 1, 0.0005);
  sweptNoise(out, sr, r, 0, S(sr, 0.01), () => 4000, 0.7, envAD(0.0002, 0.0025), 0.5, 'hp');
  softClip(normTo(out, 1), 1.8);
  return out;
}
function snare(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.4);
  thump(out, sr, 0, 240, 185, 0.01, 0.05, 0.7, 0.0005);
  thump(out, sr, 0, 350, 330, 0.01, 0.03, 0.3, 0.0005);
  sweptNoise(out, sr, r, 0, out.length, t => 5200 - 2500 * Math.min(1, t / 0.15), 0.6, envAD(0.0008, 0.09), 1.0);
  sweptNoise(out, sr, r, 0, S(sr, 0.03), () => 2000, 1, envAD(0.0003, 0.006), 0.8);
  softClip(normTo(out, 1), 1.5);
  return out;
}
function clap(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.35);
  for (const [t, a] of [[0, 0.8], [0.009, 0.9], [0.019, 1]] as const) {
    sweptNoise(out, sr, r, S(sr, t), S(sr, 0.03), () => 1300, 1.4, envAD(0.0004, 0.005), a);
  }
  sweptNoise(out, sr, r, S(sr, 0.02), S(sr, 0.3), () => 1200, 1.3, envAD(0.001, 0.07), 0.8);
  return normTo(out, 1);
}
/** 808-style metallic hat: six detuned squares through high band-pass */
function hat(sr: number, decay: number): Float32Array {
  const out = mk(sr, decay * 5 + 0.02);
  const fs = [205.3, 304.4, 369.6, 522.7, 540, 800].map(f => f * 1.65);
  const ph = new Float64Array(6);
  const bp = new Biquad().bp(sr, 10000, 1.2), hp = new Biquad().hp(sr, 7000, 0.7);
  for (let i = 0; i < out.length; i++) {
    let s = 0;
    for (let k = 0; k < 6; k++) { ph[k] += fs[k] / sr; if (ph[k] >= 1) ph[k] -= 1; s += ph[k] < 0.5 ? 1 : -1; }
    const t = i / sr;
    out[i] = hp.tick(bp.tick(s)) * Math.min(1, t / 0.0005) * Math.exp(-t / decay);
  }
  return normTo(out, 1);
}
function shaker(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.09);
  sweptNoise(out, sr, r, 0, out.length, () => 7000, 0.9, t => (t < 0.025 ? t / 0.025 : Math.exp(-(t - 0.025) / 0.015)), 1, 'hp');
  return normTo(out, 1);
}
function crash(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 2.0);
  const met = hat(sr, 0.5);
  mixInto(out, met, 0, 0.5);
  sweptNoise(out, sr, r, 0, out.length, t => 6000 + 2000 * Math.exp(-t / 0.3), 0.5, t => envAD(0.002, 0.55)(t), 1, 'hp');
  return normTo(highpass(out, sr, 300), 1);
}
function tom(sr: number, f: number): Float32Array {
  const out = mk(sr, 0.45);
  thump(out, sr, 0, f * 1.5, f, 0.03, 0.12, 1, 0.001);
  return normTo(out, 1);
}

/** detuned saw stack rendered with a filter envelope (brass / synth stab / orchestra hit) */
function sawChord(sr: number, r: Rng, notes: number[], dur: number, o: { atk: number; dec: number; sus: number; f0: number; f1: number; f2: number; fDec: number; det: number; q?: number; drop?: number }): Float32Array {
  const out = mk(sr, dur);
  const n = out.length;
  const vs: number[] = [];
  for (const m of notes) for (const c of [-o.det, 0, o.det]) vs.push(midiHz(m) * Math.pow(2, c / 1200));
  const ph = vs.map(() => r.next());
  const f = new Svf();
  const g = 1 / Math.sqrt(vs.length);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 31) === 0) {
      const fc = t < o.atk ? o.f0 + (o.f1 - o.f0) * t / o.atk : o.f2 + (o.f1 - o.f2) * Math.exp(-(t - o.atk) / o.fDec);
      f.set(sr, fc, o.q ?? 0.9);
    }
    const pm = o.drop ? Math.pow(2, -o.drop * Math.min(1, t / dur) / 12) : 1;
    let s = 0;
    for (let k = 0; k < vs.length; k++) {
      const dt = vs[k] * pm / sr;
      let p = ph[k] + dt; if (p >= 1) p -= 1; ph[k] = p;
      s += 2 * p - 1 - blep(p, dt);
    }
    const env = t < o.atk ? t / o.atk : o.sus + (1 - o.sus) * Math.exp(-(t - o.atk) / o.dec);
    f.tick(s * g);
    out[i] = f.lp * env;
  }
  // release fade
  const rl = Math.min(n, S(sr, 0.05));
  for (let i = 0; i < rl; i++) out[n - rl + i] *= 1 - i / rl;
  return normTo(out, 1);
}

const stab = (sr: number, r: Rng, notes: number[]) => sawChord(sr, r, notes, 0.45, { atk: 0.004, dec: 0.12, sus: 0, f0: 800, f1: 5000, f2: 900, fDec: 0.08, det: 9 });
const brass = (sr: number, r: Rng, notes: number[]) => sawChord(sr, r, notes, 1.1, { atk: 0.025, dec: 0.35, sus: 0.35, f0: 600, f1: 4200, f2: 1600, fDec: 0.25, det: 7 });
function orch(sr: number, r: Rng, notes: number[]): Float32Array {
  const out = sawChord(sr, r, [...notes, notes[0] - 12, notes[0] + 12], 1.4, { atk: 0.003, dec: 0.25, sus: 0.0, f0: 3000, f1: 7000, f2: 700, fDec: 0.18, det: 14, drop: 0.6 });
  thump(out, sr, 0, 110, 45, 0.04, 0.35, 0.9, 0.002);
  sweptNoise(out, sr, r, 0, S(sr, 0.4), () => 3000, 0.5, envAD(0.001, 0.06), 0.6);
  return normTo(out, 1);
}

/** 2-op FM electric piano chord (tine + bark), 1.6 s */
function ep(sr: number, r: Rng, notes: number[]): Float32Array {
  const out = mk(sr, 1.6);
  for (const m of notes) {
    const f = midiHz(m);
    let pc = r.next(), pm = 0, pt = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr;
      pm += f / sr; pt += f * 14 / sr; pc += f / sr;
      const idx = 1.6 * Math.exp(-t / 0.25) + 0.25;
      const mod = fsin(pm) * idx / (Math.PI * 2);
      const tine = fsin(pt) * 0.12 * Math.exp(-t / 0.03);
      const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.9);
      out[i] += (fsin(pc + mod) + tine) * env;
    }
  }
  // gentle tremolo + drive
  for (let i = 0; i < out.length; i++) out[i] *= 1 + 0.15 * fsin(4.8 * i / sr);
  normTo(out, 1); softClip(out, 1.3);
  return new Biquad().lp(sr, 5000).run(out);
}

/** Karplus-Strong slap / finger bass + sine sub */
function bass(sr: number, r: Rng, m: number, pop: boolean): Float32Array {
  const out = mk(sr, 1.1);
  const f = midiHz(m);
  karplus(out, sr, r, 0, f, pop ? 0.7 : 1.0, pop ? 0.9 : 0.75, pop ? 0.95 : 0.55);
  thump(out, sr, 0, f, f, 1, 0.4, 0.45, 0.003);
  if (pop) sweptNoise(out, sr, r, 0, S(sr, 0.02), () => 2500, 1.5, envAD(0.0005, 0.004), 0.6);
  const lp = new OnePole().set(sr, pop ? 4000 : 2200);
  for (let i = 0; i < out.length; i++) out[i] = lp.tick(out[i]);
  normTo(out, 1); softClip(out, 1.6);
  return out;
}

/** vinyl scratch: a buzzy vowel read back and forth with a moving playhead */
function scratch(sr: number, r: Rng): Float32Array {
  const srcLen = S(sr, 0.4);
  const src = new Float32Array(srcLen);
  let ph = 0;
  const f1 = new Svf().set(sr, 700, 4), f2 = new Svf().set(sr, 1200, 6);
  for (let i = 0; i < srcLen; i++) {
    ph += 150 / sr; if (ph >= 1) ph -= 1;
    const x = 2 * ph - 1 + r.bi() * 0.3;
    src[i] = f1.tick(x) + f2.tick(x) * 0.7;
  }
  const out = mk(sr, 0.45);
  // playhead: forward-back-forward strokes
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const pos = (0.12 + 0.1 * Math.sin(Math.PI * 2 * t / 0.22) * Math.min(1, t / 0.05)) * sr;
    const p0 = Math.floor(pos), fr = pos - p0;
    const v = p0 >= 0 && p0 + 1 < srcLen ? src[p0] * (1 - fr) + src[p0 + 1] * fr : 0;
    const speed = Math.abs(Math.cos(Math.PI * 2 * t / 0.22));
    out[i] = v * Math.min(1, speed * 3) * Math.min(1, (0.45 - t) / 0.03);
  }
  return normTo(highpass(out, sr, 300), 1);
}

/** 8 s noise riser for the intro build */
function riser(sr: number, r: Rng): Float32Array {
  const d = 8;
  const out = mk(sr, d + 0.1);
  sweptNoise(out, sr, r, 0, out.length, t => 300 * Math.pow(30, Math.min(1, t / d)), 2.5, t => Math.pow(Math.min(1, t / d), 2.2), 1);
  return normTo(out, 1);
}

// ---------------------------------------------------------------- sample registry

type SampleGen = (sr: number, r: Rng) => Float32Array;
const BASE: Record<string, SampleGen> = {
  kick, snare, clap, shaker, scratch, riser, crash,
  hatC: sr => hat(sr, 0.035), hatO: sr => hat(sr, 0.22),
  tomL: sr => tom(sr, 95), tomM: sr => tom(sr, 130), tomH: sr => tom(sr, 175),
};

/** Resolve the generator for a sample id ("kick", "bass:40", "pop:52", "stab:52,55,59", ...). */
export function sampleGen(id: string): SampleGen | null {
  if (BASE[id]) return BASE[id];
  const [kind, arg] = id.split(':');
  if (!arg) return null;
  const notes = arg.split(',').map(Number);
  switch (kind) {
    case 'bass': return (sr, r) => bass(sr, r, notes[0], false);
    case 'pop': return (sr, r) => bass(sr, r, notes[0], true);
    case 'stab': return (sr, r) => stab(sr, r, notes);
    case 'brass': return (sr, r) => brass(sr, r, notes);
    case 'orch': return (sr, r) => orch(sr, r, notes);
    case 'ep': return (sr, r) => ep(sr, r, notes);
  }
  return null;
}

// ---------------------------------------------------------------- track builder

const NOTE: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** "E2" -> midi */
export function nm(s: string): number {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  return NOTE[m[1]] + (parseInt(m[2], 10) + 1) * 12;
}
const chordId = (kind: string, notes: string[]) => kind + ':' + notes.map(nm).join(',');

class TB {
  ev: MusEv[][];
  steps: number;
  constructor(steps: number) { this.steps = steps; this.ev = Array.from({ length: steps }, () => []); }
  s(step: number, id: string, v = 1, len?: number, pan?: number) { if (step >= 0 && step < this.steps) this.ev[step].push({ k: 's', id, v, len, pan }); }
  /** drum line: chars x=1 X=accent o=0.7 g=ghost(0.35) .=rest; one char per 16th */
  line(bar: number, id: string, pat: string, v = 1, pan?: number) {
    const base = bar * 16;
    for (let i = 0; i < pat.length; i++) {
      const c = pat[i];
      const vel = c === 'X' ? 1.2 : c === 'x' ? 1 : c === 'o' ? 0.7 : c === 'g' ? 0.35 : 0;
      if (vel) this.s(base + i, id, vel * v, undefined, pan);
    }
  }
  /** [step, note, lenSteps] list relative to bar start; note "E2" or "E2!" (pop) */
  bass(bar: number, notes: Array<[number, string, number]>, v = 1) {
    for (const [st, n, len] of notes) {
      const pop = n.endsWith('!');
      const m = nm(pop ? n.slice(0, -1) : n);
      this.s(bar * 16 + st, (pop ? 'pop:' : 'bass:') + m, v * (pop ? 0.9 : 1), len);
    }
  }
  lead(bar: number, notes: Array<[number, string, number]>, preset: LeadPreset, v = 1) {
    for (const [st, n, len] of notes) { const s = bar * 16 + st; if (s < this.steps) this.ev[s].push({ k: 'lead', m: nm(n), len, v, preset }); }
  }
  chord(bar: number, kind: string, notes: string[], steps: number[], v = 1, len?: number) {
    const id = chordId(kind, notes);
    for (const st of steps) this.s(bar * 16 + st, id, v, len);
  }
}

// ---------------------------------------------------------------- tracks

/** 'menu': bouncy E-dorian funk loop, 100 BPM, 16 bars (8 groove + 8 with the lead hook) */
function menuTrack(): TrackDef {
  const t = new TB(16 * 16);
  const CH: Array<[string[], Array<[number, string, number]>]> = [
    [['E3', 'G3', 'B3', 'D4', 'F#4'], [[0, 'E1', 2], [3, 'E2!', 1], [6, 'E1', 1], [7, 'G1', 1], [10, 'A1', 2], [12, 'B1', 1], [14, 'D2', 1], [15, 'E2!', 1]]],
    [['E3', 'G3', 'B3', 'D4', 'F#4'], [[0, 'E1', 2], [3, 'E2!', 1], [6, 'E1', 1], [8, 'B1', 1], [10, 'D2', 1], [11, 'E2!', 1], [13, 'D2', 1], [14, 'B1', 2]]],
    [['A2', 'C#3', 'G3', 'B3', 'F#4'], [[0, 'A1', 2], [3, 'A2!', 1], [6, 'A1', 1], [8, 'G1', 1], [10, 'A1', 1], [11, 'B1', 1], [12, 'C#2', 2], [14, 'E2!', 1]]],
    [['A2', 'C#3', 'G3', 'B3', 'F#4'], [[0, 'A1', 2], [3, 'A2!', 1], [6, 'A1', 1], [7, 'C#2', 1], [10, 'E2', 1], [12, 'G2!', 1], [14, 'F#2', 1], [15, 'E2', 1]]],
    [['C3', 'E3', 'G3', 'B3', 'D4'], [[0, 'C2', 2], [3, 'C3!', 1], [6, 'C2', 1], [8, 'G1', 1], [10, 'C2', 2], [12, 'D2', 1], [14, 'E2!', 1]]],
    [['C3', 'E3', 'G3', 'B3', 'D4'], [[0, 'C2', 2], [3, 'C3!', 1], [6, 'C2', 1], [7, 'E2', 1], [10, 'G2!', 1], [12, 'E2', 1], [14, 'D2', 2]]],
    [['B2', 'D#3', 'A3', 'D4'], [[0, 'B1', 2], [3, 'B2!', 1], [6, 'B1', 1], [8, 'A1', 1], [10, 'F#1', 2], [12, 'A1', 1], [14, 'B1', 1], [15, 'D#2', 1]]],
    [['B2', 'D#3', 'A3', 'D4'], [[0, 'B1', 2], [3, 'B2!', 1], [6, 'B1', 1], [7, 'D#2', 1], [10, 'F#2!', 1], [12, 'A2', 1], [13, 'F#2', 1], [14, 'D#2', 1], [15, 'B1', 1]]],
  ];
  const LEAD: Array<Array<[number, string, number]>> = [
    [[0, 'B4', 2], [3, 'D5', 1], [4, 'E5', 3], [8, 'G5', 2], [10, 'E5', 2], [12, 'D5', 1], [13, 'E5', 3]],
    [[2, 'B4', 2], [4, 'A4', 2], [6, 'B4', 1], [7, 'D5', 3], [12, 'B4', 4]],
    [[0, 'C#5', 2], [3, 'E5', 1], [4, 'F#5', 3], [8, 'A5', 2], [10, 'F#5', 2], [12, 'E5', 1], [13, 'F#5', 3]],
    [[2, 'E5', 2], [4, 'C#5', 2], [6, 'B4', 1], [7, 'A4', 5], [14, 'B4', 2]],
    [[0, 'E5', 3], [3, 'G5', 1], [4, 'B5', 4], [10, 'A5', 2], [12, 'G5', 2], [14, 'E5', 2]],
    [[0, 'D5', 2], [2, 'E5', 2], [4, 'G5', 6], [12, 'E5', 2], [14, 'D5', 2]],
    [[0, 'D#5', 2], [2, 'F#5', 2], [4, 'A5', 3], [7, 'B5', 5], [12, 'A5', 2], [14, 'F#5', 2]],
    [[0, 'D#5', 3], [3, 'E5', 1], [4, 'F#5', 2], [6, 'D#5', 2], [8, 'B4', 6]],
  ];
  for (let bar = 0; bar < 16; bar++) {
    const b8 = bar % 8, second = bar >= 8;
    const [chord, bl] = CH[b8];
    t.line(bar, 'kick', b8 % 2 === 0 ? 'X......x..x.....' : 'X......x..x..x..');
    t.line(bar, 'snare', b8 === 7 ? '....X.......X.gg' : '....X.......X..g', 0.9);
    if (second || b8 >= 4) t.line(bar, 'clap', '....x.......x...', 0.5);
    t.line(bar, 'hatC', b8 % 4 === 3 ? 'x.xgx.xgx.xgx.o.' : 'x.xgx.xgx.xgx.xg', 0.55);
    if (b8 % 4 === 3) t.line(bar, 'hatO', '..............x.', 0.45);
    t.line(bar, 'shaker', 'gxgxgxgxgxgxgxgx', 0.25);
    t.bass(bar, bl, 0.9);
    t.chord(bar, 'stab', chord, b8 % 2 === 0 ? [3, 10] : [3, 10, 14], 0.5);
    if (second) t.lead(bar, LEAD[b8], 'square', 0.8);
    if (bar === 15) t.s(bar * 16 + 12, 'scratch', 0.5);
  }
  t.s(0, 'crash', 0.6);
  t.s(8 * 16, 'crash', 0.5);
  return { bpm: 100, swing: 0.14, steps: t.steps, loop: true, ev: t.ev, gain: 1 };
}

/** 'intro': 8 two-beat bars at 120 BPM building to a big hit exactly at 8.0 s, then rings out. */
export const INTRO_HIT_TIME = 8.0;
function introTrack(): TrackDef {
  const t = new TB(64 + 16); // 64 steps of build + hit + ring-out room
  t.s(0, 'riser', 0.45);
  const E = ['E3', 'G3', 'B3', 'E4'];
  for (let st = 0; st < 64; st += 4) t.s(st, 'kick', st < 16 ? 0.8 : 1);
  for (let st = 0; st < 32; st += 2) t.s(st, 'bass:' + nm('E1'), 0.55 + st / 80, 2);
  for (let st = 16; st < 48; st += 8) t.s(st + 4, 'clap', 0.7);
  for (let st = 16; st < 32; st += 2) t.s(st, 'hatC', st % 4 ? 0.35 : 0.5);
  for (let st = 32; st < 56; st++) t.s(st, 'hatC', st % 4 === 0 ? 0.55 : st % 2 ? 0.25 : 0.4);
  t.chord(1, 'stab', E, [0, 8], 0.6);           // steps 16, 24
  t.chord(2, 'stab', ['C3', 'E3', 'G3', 'C4'], [0], 0.65); // 32
  t.chord(2, 'stab', ['D3', 'F#3', 'A3', 'D4'], [8], 0.7); // 40
  t.s(36, 'snare', 0.8); t.s(44, 'snare', 0.85);
  for (let st = 32; st < 48; st += 2) t.s(st, (st % 4 ? 'pop:' : 'bass:') + nm(st % 4 ? 'E2' : 'E1'), 0.8, 2);
  t.s(46, 'scratch', 0.45);
  t.chord(3, 'stab', ['E3', 'G3', 'B3', 'E4'], [0], 0.75); // 48
  for (let st = 48; st < 56; st += 2) t.s(st, 'snare', 0.45 + (st - 48) * 0.04);
  for (let st = 56; st < 64; st++) t.s(st, 'snare', 0.4 + (st - 56) * 0.07);
  t.s(56, 'tomL', 0.6); t.s(58, 'tomM', 0.65); t.s(60, 'tomH', 0.7); t.s(62, 'tomH', 0.75);
  const rise = ['E4', 'G4', 'B4', 'E5', 'G5', 'B5', 'D6', 'E6'];
  rise.forEach((n, i) => t.ev[56 + i].push({ k: 'lead', m: nm(n), len: 1, v: 0.5 + i * 0.05, preset: 'square' }));
  // THE HIT
  t.s(64, 'orch:' + ['E3', 'B3', 'E4', 'G4', 'B4'].map(nm).join(','), 2.0);
  t.s(64, 'crash', 1.4); t.s(64, 'kick', 1.6); t.s(64, 'bass:' + nm('E1'), 1.3, 12);
  return { bpm: 120, swing: 0, steps: t.steps, loop: false, ev: t.ev, gain: 1 };
}

/** 'break': laid-back G-minor groove with FM piano, 92 BPM, 8 bars */
function breakTrack(): TrackDef {
  const t = new TB(8 * 16);
  const CH: Array<[string[], Array<[number, string, number]>]> = [
    [['C3', 'Eb3', 'G3', 'Bb3', 'D4'], [[0, 'C2', 3], [6, 'G1', 1], [7, 'C2', 2], [10, 'Eb2', 2], [14, 'D2', 1], [15, 'C2', 1]]],
    [['F2', 'Eb3', 'A3', 'D4'], [[0, 'F1', 3], [6, 'C2', 1], [7, 'F2!', 1], [10, 'Eb2', 2], [12, 'C2', 2], [14, 'A1', 2]]],
    [['Bb2', 'D3', 'F3', 'A3', 'C4'], [[0, 'Bb1', 3], [6, 'F1', 1], [7, 'Bb1', 2], [10, 'D2', 2], [14, 'F2!', 1], [15, 'D2', 1]]],
    [['G2', 'Bb2', 'D3', 'F3', 'A3'], [[0, 'G1', 3], [6, 'D2', 1], [7, 'G2!', 1], [10, 'F2', 2], [12, 'D2', 2], [14, 'Bb1', 2]]],
    [['Eb3', 'G3', 'Bb3', 'D4', 'F4'], [[0, 'Eb2', 3], [6, 'Bb1', 1], [7, 'Eb2', 2], [10, 'G2!', 1], [12, 'F2', 2], [14, 'D2', 2]]],
    [['D3', 'F#3', 'C4', 'F4'], [[0, 'D2', 3], [6, 'A1', 1], [7, 'D2!', 1], [10, 'C2', 2], [12, 'A1', 2], [14, 'F#1', 2]]],
    [['G2', 'Bb2', 'D3', 'F3', 'A3'], [[0, 'G1', 3], [6, 'D2', 1], [7, 'G1', 2], [10, 'Bb1', 2], [12, 'C2', 1], [13, 'D2', 3]]],
    [['G2', 'Bb2', 'D3', 'F3', 'A3'], [[0, 'G1', 3], [4, 'G2!', 1], [6, 'F2', 1], [8, 'D2', 2], [11, 'C2', 1], [12, 'Bb1', 2], [14, 'A1', 2]]],
  ];
  const LEAD: Array<Array<[number, string, number]>> = [
    [], [], [], [],
    [[2, 'G5', 2], [4, 'Bb5', 3], [8, 'A5', 2], [10, 'G5', 2], [12, 'F5', 4]],
    [[0, 'F#5', 6], [8, 'A5', 2], [10, 'C6', 2], [12, 'A5', 4]],
    [[2, 'Bb5', 2], [4, 'A5', 2], [6, 'G5', 2], [8, 'F5', 2], [10, 'D5', 6]],
    [[4, 'G5', 8]],
  ];
  for (let bar = 0; bar < 8; bar++) {
    const [chord, bl] = CH[bar];
    t.line(bar, 'kick', bar % 2 === 0 ? 'X.....x...x.....' : 'X..x..x...x.....');
    t.line(bar, 'snare', bar === 7 ? '....X.......X.g.' : '....X.......X...', 0.85);
    t.line(bar, 'hatC', 'x.xgx.x.x.xgx.x.', 0.45);
    t.line(bar, 'shaker', 'gogogogogogogogo', 0.22);
    if (bar % 4 === 3) t.line(bar, 'hatO', '..............o.', 0.35);
    t.bass(bar, bl, 0.9);
    t.chord(bar, 'ep', chord, [0], 0.55, 6);
    t.chord(bar, 'ep', chord, [7, 10], 0.38, 2);
    t.lead(bar, LEAD[bar], 'whistle', 0.55);
  }
  return { bpm: 92, swing: 0.18, steps: t.steps, loop: true, ev: t.ev, gain: 1 };
}

/** 'final': D-major victory fanfare loop with brass, 120 BPM, 8 bars */
function finalTrack(): TrackDef {
  const t = new TB(8 * 16);
  const CHORDS: string[][] = [
    ['D4', 'F#4', 'A4', 'D5'], ['D4', 'G4', 'B4', 'D5'], ['D4', 'F#4', 'B4', 'D5'], ['C#4', 'E4', 'A4', 'C#5'],
    ['D4', 'G4', 'B4', 'D5'], ['C#4', 'E4', 'A4', 'C#5'], ['D4', 'F#4', 'A4', 'D5'], ['D4', 'F#4', 'A4', 'D5'],
  ];
  const ROOT = ['D2', 'D2', 'B1', 'A1', 'G1', 'A1', 'D2', 'D2'];
  const LEAD: Array<Array<[number, string, number]>> = [
    [[0, 'A4', 3], [3, 'D5', 1], [4, 'F#5', 4], [8, 'A5', 6], [14, 'F#5', 2]],
    [[0, 'G5', 3], [3, 'F#5', 1], [4, 'E5', 2], [6, 'D5', 2], [8, 'B4', 4], [12, 'D5', 4]],
    [[0, 'F#5', 3], [3, 'E5', 1], [4, 'D5', 2], [6, 'F#5', 2], [8, 'B5', 6], [14, 'A5', 2]],
    [[0, 'A5', 6], [6, 'G5', 2], [8, 'E5', 4], [12, 'C#5', 4]],
    [[0, 'B4', 2], [2, 'D5', 2], [4, 'G5', 4], [8, 'B5', 3], [11, 'A5', 1], [12, 'G5', 4]],
    [[0, 'A5', 2], [2, 'G5', 2], [4, 'F#5', 2], [6, 'E5', 2], [8, 'C#5', 4], [12, 'E5', 4]],
    [[0, 'D5', 3], [3, 'F#5', 1], [4, 'A5', 4], [8, 'D6', 8]],
    [[8, 'A5', 2], [10, 'B5', 2], [12, 'C#6', 2], [14, 'D6', 2]],
  ];
  for (let bar = 0; bar < 8; bar++) {
    t.line(bar, 'kick', 'X...x...x...x.x.');
    t.line(bar, 'snare', bar === 7 ? '....X.......XgXX' : '....X.......X...', 0.85);
    t.line(bar, 'clap', '....x.......x...', 0.45);
    t.line(bar, 'hatC', 'xgogxgogxgogxgog', 0.5);
    const r = ROOT[bar];
    const r2 = r.replace(/\d/, d => String(+d + 1));
    t.bass(bar, [[0, r, 2], [2, r2 + '!', 1], [4, r, 2], [6, r2 + '!', 1], [8, r, 2], [10, r2 + '!', 1], [12, r, 2], [14, r2 + '!', 1]], 0.85);
    t.chord(bar, 'brass', CHORDS[bar], [0], 0.55, 6);
    t.chord(bar, 'stab', CHORDS[bar], [6, 10], 0.45);
    t.lead(bar, LEAD[bar], 'brass', 0.75);
  }
  t.s(0, 'orch:' + ['D3', 'A3', 'D4', 'F#4', 'A4'].map(nm).join(','), 0.9);
  t.s(0, 'crash', 0.7); t.s(64, 'crash', 0.5);
  return { bpm: 120, swing: 0.05, steps: t.steps, loop: true, ev: t.ev, gain: 0.82 };
}

export type TrackName = 'menu' | 'intro' | 'break' | 'final';
let tracksCache: Record<TrackName, TrackDef> | null = null;
export function tracks(): Record<TrackName, TrackDef> {
  return tracksCache ??= { menu: menuTrack(), intro: introTrack(), break: breakTrack(), final: finalTrack() };
}

/** every sample id used by a track */
export function trackSampleIds(name: TrackName): string[] {
  const ids = new Set<string>();
  for (const st of tracks()[name].ev) for (const e of st) if (e.k === 's') ids.add(e.id);
  return [...ids];
}

/** pure-DSP render of one sample id */
export function renderSample(id: string, sr: number, seed: number): Float32Array {
  const g = sampleGen(id);
  if (!g) throw new Error('unknown music sample ' + id);
  return g(sr, new Rng(seed));
}

