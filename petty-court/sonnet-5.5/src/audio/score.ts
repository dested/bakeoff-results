// Music for Pettifog: five short, seamlessly looping beds, composed and rendered entirely in code.
// Every track is a generator so slow devices can render it in slices (see engine drivers); renderMusic() drains it.
import {
  Biquad,
  TAU,
  clamp,
  hashStr,
  makeRng,
  modal,
  mtof,
  noiseHit,
  chorus,
  reverbSteps,
  smoothstep,
  thump,
  tone,
  upsample2,
  type Rng,
} from './dsp';

export type MusicTrack = 'lobby' | 'trial' | 'suspense' | 'victory' | 'defeat';
export const MUSIC_TRACKS: MusicTrack[] = ['lobby', 'trial', 'suspense', 'victory', 'defeat'];

type Q = 'maj' | 'min' | 'maj6' | 'maj7' | 'dom7' | 'min7' | 'min6' | 'minmaj7' | 'dim7' | 'm7b5';
const IV: Record<Q, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  maj6: [0, 4, 7, 9],
  maj7: [0, 4, 7, 11],
  dom7: [0, 4, 7, 10],
  min7: [0, 3, 7, 10],
  min6: [0, 3, 7, 9],
  minmaj7: [0, 3, 7, 11],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
};
// rootless upper-structure voicings (3rd, 5th, 7th/6th, 9th) used by the keys
const VOICE_IV: Record<Q, number[]> = {
  maj: [4, 7, 12, 16],
  min: [3, 7, 12, 15],
  maj6: [4, 7, 9, 14],
  maj7: [4, 7, 11, 14],
  dom7: [4, 7, 10, 14],
  min7: [3, 7, 10, 14],
  min6: [3, 7, 9, 14],
  minmaj7: [3, 7, 11, 14],
  dim7: [3, 6, 9, 12],
  m7b5: [3, 6, 10, 15],
};

interface Chord {
  root: number; // pitch class 0..11 (C = 0)
  q: Q;
  beats: number;
  bass?: number; // optional bass pitch class (slash chords)
}
const C = (root: number, q: Q, beats = 4, bass?: number): Chord => ({ root, q, beats, bass });
const PC = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };

function nearestPc(pc: number, prev: number, lo: number, hi: number): number {
  let best = lo;
  let bd = 1e9;
  for (let m = lo; m <= hi; m++) {
    if (((m % 12) + 12) % 12 !== pc) continue;
    const d = Math.abs(m - prev);
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

function voicing(c: Chord, prev: number[] | null): number[] {
  const pcs = VOICE_IV[c.q].map((x) => (c.root + x) % 12);
  let best: number[] = [];
  let bestScore = Infinity;
  for (let k = 0; k < pcs.length; k++) {
    for (const shift of [0, -12]) {
      const stack: number[] = [];
      let p = 55;
      while (p % 12 !== pcs[k]) p++;
      stack.push(p);
      for (let j = 1; j < pcs.length; j++) {
        const pc = pcs[(k + j) % pcs.length];
        let q = stack[stack.length - 1] + 1;
        while (q % 12 !== pc) q++;
        stack.push(q);
      }
      const v = stack.map((n) => n + shift);
      if (v[0] < 52 || v[v.length - 1] > 77) continue;
      const mean = v.reduce((a, b) => a + b, 0) / v.length;
      const score = prev ? v.reduce((a, n, i) => a + Math.abs(n - (prev[i] ?? prev[prev.length - 1])), 0) : Math.abs(mean - 64);
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
  }
  return best.length ? best : [60, 64, 67];
}

// ---------------------------------------------------------------------------------------------------------------------
// Instruments (all add into a bus buffer)
// ---------------------------------------------------------------------------------------------------------------------

interface Ctx {
  sr: number;
  rnd: Rng;
  spb: number; // seconds per beat
  swing: number; // 0..1
}
const sec = (c: Ctx, beat: number) => {
  const f = beat - Math.floor(beat);
  const b = Math.abs(f - 0.5) < 1e-6 ? beat + c.swing / 6 : beat;
  return b * c.spb;
};

function pluckBass(c: Ctx, bus: Float32Array, t: number, midi: number, durSec: number, vel: number) {
  const f = mtof(midi);
  const tau = clamp(durSec * 0.85, 0.12, 0.34);
  modal(bus, c.sr, t, [[f, 1, tau], [f * 2, 0.8, tau * 0.6], [f * 3, 0.45, tau * 0.42], [f * 4, 0.2, tau * 0.3]], vel * 0.8);
  noiseHit(bus, c.sr, t, c.rnd, { type: 'lp', f0: 1000, q: 0.7, tau: 0.006, amp: 0.3 * vel });
}

function pizz(c: Ctx, bus: Float32Array, t: number, midi: number, vel: number, bright = 1) {
  const f = mtof(midi);
  modal(bus, c.sr, t, [[f, 1, 0.1], [f * 2, 0.5 * bright, 0.06], [f * 3, 0.22 * bright, 0.035], [f * 4.02, 0.08 * bright, 0.02]], vel * 0.7);
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: 2400, q: 1, tau: 0.004, amp: 0.2 * vel });
}

/** FM electric piano with a tine "bark" (wurlitzer-ish). */
function wurli(c: Ctx, bus: Float32Array, t: number, midi: number, durSec: number, vel: number) {
  const sr = c.sr;
  const f = mtof(midi);
  const s0 = Math.floor(t * sr);
  const rel = 0.14;
  const n = Math.min(Math.floor((durSec + rel + 0.1) * sr), bus.length - s0);
  if (n <= 0) return;
  const tau = clamp(1.05 - 0.011 * (midi - 48), 0.35, 1.0);
  let pc = 0;
  let pm = 0;
  let pt = 0;
  const idx0 = 0.5 + 0.9 * vel;
  const m1 = Math.exp(-1 / (0.3 * sr));
  const m2 = Math.exp(-1 / (0.035 * sr));
  const ma = Math.exp(-1 / (tau * sr));
  let idxE = 1;
  let tineE = 1;
  let ampE = 1;
  const lp = new Biquad('lp', sr, 3600, 0.7071);
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    pc += f / sr;
    pm += f / sr;
    pt += (f * 7) / sr;
    if (pc >= 1) pc -= 1;
    if (pm >= 1) pm -= 1;
    if (pt >= 1) pt -= 1;
    const mod = Math.sin(TAU * pm);
    let y = Math.sin(TAU * pc + (idx0 * idxE + 0.12) * mod) + 0.3 * vel * tineE * Math.sin(TAU * pt);
    let g = ampE;
    if (i < 48) g *= i / 48;
    if (tt > durSec) g *= Math.max(0, 1 - (tt - durSec) / rel);
    y = lp.process(y);
    bus[s0 + i] += y * g * 0.5 * (0.45 + 0.55 * vel) * (1 - 0.06 * (1 - Math.cos(TAU * 5.1 * tt)));
    idxE *= m1;
    tineE *= m2;
    ampE *= ma;
  }
}

function shaker(c: Ctx, bus: Float32Array, t: number, v: number) {
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: 6500, q: 0.8, tau: 0.032, amp: v, atk: 0.006, dur: 0.14 });
}
function swish(c: Ctx, bus: Float32Array, t: number, v: number) {
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: 4300, q: 0.5, tau: 0.1, amp: v, atk: 0.035, dur: 0.34 });
}
function rim(c: Ctx, bus: Float32Array, t: number, v: number) {
  modal(bus, c.sr, t, [[1750, 1, 0.011], [2600, 0.5, 0.007], [900, 0.35, 0.014]], v * 0.8);
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: 3300, q: 1, tau: 0.004, amp: 0.5 * v });
}
function kick(c: Ctx, bus: Float32Array, t: number, v: number) {
  thump(bus, c.sr, t, { f0: 130, f1: 52, pTau: 0.028, tau: 0.11, amp: v, dur: 0.4 });
  noiseHit(bus, c.sr, t, c.rnd, { type: 'lp', f0: 700, q: 0.7, tau: 0.01, amp: 0.25 * v });
}
function snare(c: Ctx, bus: Float32Array, t: number, v: number) {
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: 3000, q: 0.6, tau: 0.06, amp: v * 0.9, atk: 0.0006 });
  thump(bus, c.sr, t, { f0: 240, f1: 175, pTau: 0.01, tau: 0.035, amp: 0.35 * v, dur: 0.15 });
}
function hat(c: Ctx, bus: Float32Array, t: number, v: number) {
  noiseHit(bus, c.sr, t, c.rnd, { type: 'hp', f0: 7000, q: 0.7, tau: 0.018, amp: v, dur: 0.1 });
}
function tick(c: Ctx, bus: Float32Array, t: number, hi: boolean, v: number) {
  const f = hi ? 2300 : 1650;
  modal(bus, c.sr, t, [[f, 1, 0.006], [f * 1.55, 0.4, 0.004], [hi ? 900 : 700, 0.4, 0.01]], v * 0.8);
  noiseHit(bus, c.sr, t, c.rnd, { type: 'bp', f0: f * 1.6, q: 2, tau: 0.003, amp: 0.6 * v });
}
function brassNote(c: Ctx, bus: Float32Array, t: number, durSec: number, midi: number, amp: number, open = 3300, r = 0.06, voices = 2) {
  const f = mtof(midi);
  tone(bus, c.sr, {
    t,
    dur: durSec,
    f,
    wave: 'sawtooth',
    uni: voices > 1 ? [-6, 6] : [0],
    amp,
    a: 0.015,
    d: 0.07,
    s: 0.8,
    r,
    lp: (x) => 500 + (open - 500) * smoothstep(x / 0.06),
    lpQ: 0.9,
    vib: [5.5, 6, 0.2],
  });
}
function tuba(c: Ctx, bus: Float32Array, t: number, durSec: number, midi: number, amp: number) {
  const f = mtof(midi);
  tone(bus, c.sr, { t, dur: durSec, f, wave: 'sawtooth', amp, a: 0.012, d: 0.05, s: 0.75, r: 0.05, lp: (x) => 380 + 520 * smoothstep(x / 0.05), lpQ: 0.9 });
  tone(bus, c.sr, { t, dur: durSec, f, wave: 'sine', amp: amp * 0.8, a: 0.012, d: 0.05, s: 0.8, r: 0.05 });
}
function bell(c: Ctx, bus: Float32Array, t: number, midi: number, v: number) {
  const f = mtof(midi);
  modal(bus, c.sr, t, [[f, 1, 0.5], [f * 2.76, 0.3, 0.25], [f * 5.4, 0.12, 0.1]], v * 0.5);
}

// ---------------------------------------------------------------------------------------------------------------------
// Mixing & looping
// ---------------------------------------------------------------------------------------------------------------------

interface Layer {
  buf: Float32Array;
  gain: number;
  verb?: { rt60?: number; mix?: number; damp?: number; size?: number };
}

function* mixdown(layers: Layer[], N: number, len: number, sr: number, peak: number): Generator<void, Float32Array, void> {
  const mix = new Float32Array(len);
  for (const L of layers) {
    yield;
    let b = L.buf;
    if (L.verb) b = yield* reverbSteps(b, sr, L.verb);
    for (let i = 0; i < len; i++) mix[i] += b[i] * L.gain;
  }
  yield;
  // fold the tail back onto the start: the loop is perfectly periodic
  const out = new Float32Array(N);
  for (let i = 0; i < len; i++) out[i % N] += mix[i];
  let mean = 0;
  for (let i = 0; i < N; i++) mean += out[i];
  mean /= N;
  let p = 0;
  for (let i = 0; i < N; i++) {
    out[i] -= mean;
    const a = Math.abs(out[i]);
    if (a > p) p = a;
  }
  const g = p > 1e-9 ? peak / p : 1;
  for (let i = 0; i < N; i++) out[i] *= g;
  return out;
}

const loopFreq = (f: number, T: number) => Math.max(1, Math.round(f * T)) / T; // integer cycles per loop => seamless drones

interface Setup {
  c: Ctx;
  N: number;
  len: number;
  T: number;
  bars: number;
  bufs: (n: number) => Float32Array[];
}
function setup(sr: number, bpm: number, bars: number, swing: number, seed: string): Setup {
  const spb = 60 / bpm;
  const N = Math.round(bars * 4 * spb * sr);
  const len = N + Math.floor(sr * 2.2);
  return {
    c: { sr, rnd: makeRng(hashStr(seed)), spb, swing },
    N,
    len,
    T: N / sr,
    bars,
    bufs: (n: number) => Array.from({ length: n }, () => new Float32Array(len)),
  };
}

function walkBass(chords: Chord[], rnd: Rng, style: 'walk' | 'two', lo = 38, hi = 55): Array<{ b: number; m: number; d: number; v: number }> {
  const out: Array<{ b: number; m: number; d: number; v: number }> = [];
  let beat = 0;
  let prev = 45;
  chords.forEach((c, i) => {
    const nx = chords[(i + 1) % chords.length];
    const pcs = IV[c.q].map((x) => (c.root + x) % 12);
    const place = (pc: number) => (prev = nearestPc(pc, prev, lo, hi));
    const rootPc = c.bass ?? c.root;
    const nextRoot = nx.bass ?? nx.root;
    const approach = () => {
      const target = nearestPc(nextRoot, prev, lo, hi);
      const m = target + (rnd() < 0.5 ? 1 : -1);
      prev = m;
      return m;
    };
    if (style === 'walk') {
      if (c.beats >= 4) {
        out.push({ b: beat, m: place(rootPc), d: 0.9, v: 1 });
        const mids = [pcs[2], pcs[1], pcs[pcs.length - 1]].filter((x) => x !== rootPc);
        const a = mids[(rnd() * mids.length) | 0];
        out.push({ b: beat + 1, m: place(a), d: 0.9, v: 0.78 });
        const rest = mids.filter((x) => x !== a);
        out.push({ b: beat + 2, m: place(rest.length ? rest[(rnd() * rest.length) | 0] : pcs[2]), d: 0.9, v: 0.9 });
        out.push({ b: beat + 3, m: approach(), d: 0.85, v: 0.8 });
      } else {
        out.push({ b: beat, m: place(rootPc), d: 0.9, v: 1 });
        out.push({ b: beat + 1, m: approach(), d: 0.85, v: 0.8 });
      }
    } else {
      if (c.beats >= 4) {
        out.push({ b: beat, m: place(rootPc), d: 1.4, v: 1 });
        out.push({ b: beat + 2, m: place(pcs[2]), d: 1.2, v: 0.8 });
        out.push({ b: beat + 3.5, m: approach(), d: 0.4, v: 0.55 });
      } else {
        out.push({ b: beat, m: place(rootPc), d: 1.2, v: 1 });
        out.push({ b: beat + 1.5, m: approach(), d: 0.4, v: 0.55 });
      }
    }
    beat += c.beats;
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// The tracks
// ---------------------------------------------------------------------------------------------------------------------

function* lobby(sr: number): Generator<void, Float32Array, void> {
  const S = setup(sr, 110, 8, 0.62, 'music:lobby');
  const { c, N, len } = S;
  const [bass, keys, perc, hook] = S.bufs(4);
  const { C: pC, A, D, G, E } = PC;
  const chords = [C(pC, 'maj6'), C(A, 'dom7'), C(D, 'min7'), C(G, 'dom7'), C(pC, 'maj6'), C(E, 'dom7'), C(A, 'min7', 2), C(D, 'dom7', 2), C(D, 'min7', 2), C(G, 'dom7', 2)];
  // walking bass
  for (const n of walkBass(chords, c.rnd, 'walk')) {
    pluckBass(c, bass, sec(c, n.b), n.m, n.d * c.spb, n.v);
    yield;
  }
  // charleston comping on the wurlitzer
  let beat = 0;
  let prev: number[] | null = null;
  for (const ch of chords) {
    const v = voicing(ch, prev);
    prev = v;
    const hits: Array<[number, number, number]> = ch.beats >= 4 ? [[0, 0.9, 0.85], [1.5, 0.45, 0.7]] : [[0, 0.8, 0.8], [1.5, 0.4, 0.62]];
    for (const [off, d, vel] of hits) {
      for (const [i, m] of v.entries()) wurli(c, keys, sec(c, beat + off) + i * 0.006, m, d * c.spb, vel * (i === 0 ? 0.9 : 1));
      yield;
    }
    beat += ch.beats;
  }
  // brushes
  for (let b = 0; b < S.bars * 4; b++) {
    shaker(c, perc, sec(c, b), 0.3);
    shaker(c, perc, sec(c, b + 0.5), 0.55 + 0.1 * c.rnd());
    if (b % 2 === 1) swish(c, perc, sec(c, b), 0.5);
    if (b % 4 === 3) shaker(c, perc, sec(c, b + 0.75), 0.25);
    if (b % 8 === 7) swish(c, perc, sec(c, b + 0.5), 0.35);
  }
  yield;
  // cheeky pizzicato hooks: [bar, beat-in-bar, midi]
  const hooks: Array<[number, number, number]> = [
    [0, 2.5, 76], [0, 3, 74], [0, 3.5, 72],
    [2, 1.5, 77], [2, 2, 74], [2, 2.5, 72], [2, 3.5, 69],
    [3, 1.5, 71], [3, 2, 74], [3, 2.5, 77], [3, 3.5, 76],
    [5, 0.5, 68], [5, 1, 71], [5, 1.5, 74], [5, 2, 72],
    [7, 0, 74], [7, 1, 71], [7, 2, 67], [7, 2.5, 71], [7, 3, 74],
  ];
  for (const [bar, b, m] of hooks) pizz(c, hook, sec(c, bar * 4 + b), m, 0.8);
  return yield* mixdown(
    [
      { buf: bass, gain: 0.95 },
      { buf: keys, gain: 0.5, verb: { rt60: 0.9, mix: 0.2, damp: 0.4 } },
      { buf: perc, gain: 0.42 },
      { buf: hook, gain: 0.5, verb: { rt60: 0.6, mix: 0.12 } },
    ],
    N, len, sr, 0.8,
  );
}

function* trial(sr: number): Generator<void, Float32Array, void> {
  const S = setup(sr, 118, 8, 0.12, 'music:trial');
  const { c, N, len } = S;
  const [bass, keys, perc, hook] = S.bufs(4);
  const { D, Bb, A, E, G } = PC;
  const chords = [C(D, 'min7'), C(D, 'minmaj7'), C(Bb, 'maj7'), C(A, 'dom7'), C(D, 'min7'), C(G, 'min7'), C(Bb, 'maj7', 2), C(A, 'dom7', 2), C(E, 'm7b5', 2), C(A, 'dom7', 2)];
  for (const n of walkBass(chords, c.rnd, 'two', 38, 52)) {
    pluckBass(c, bass, sec(c, n.b), n.m, n.d * c.spb, n.v);
    yield;
  }
  let beat = 0;
  let prev: number[] | null = null;
  for (const ch of chords) {
    const v = voicing(ch, prev);
    prev = v;
    const hits: Array<[number, number, number]> = ch.beats >= 4 ? [[0, 0.3, 0.8], [1.5, 0.28, 0.65], [3, 0.3, 0.7]] : [[0, 0.3, 0.75], [1.5, 0.25, 0.6]];
    for (const [off, d, vel] of hits) {
      for (const [i, m] of v.entries()) wurli(c, keys, sec(c, beat + off) + i * 0.004, m, d * c.spb, vel);
      yield;
    }
    beat += ch.beats;
  }
  for (let b = 0; b < S.bars * 4; b++) {
    if (b % 2 === 1) rim(c, perc, sec(c, b), 0.75);
    if (b % 4 === 2) rim(c, perc, sec(c, b + 0.5), 0.3);
    shaker(c, perc, sec(c, b + 0.5), 0.2);
    if (b % 8 === 0) kick(c, perc, sec(c, b), 0.55);
    if (b % 8 === 4) kick(c, perc, sec(c, b), 0.4);
  }
  yield;
  // stalking motif: chromatic creep, then a long note
  const hooks: Array<[number, number, number, number]> = [
    [1, 2.0, 74, 0.6], [1, 2.5, 75, 0.6], [1, 3.0, 76, 0.8],
    [3, 2.0, 81, 0.6], [3, 2.5, 80, 0.6], [3, 3.0, 79, 0.6], [3, 3.5, 77, 0.8],
    [5, 1.0, 70, 0.6], [5, 1.5, 71, 0.6], [5, 2.0, 72, 0.7],
    [7, 0.0, 74, 0.7], [7, 1.5, 73, 0.6], [7, 2.0, 74, 0.8], [7, 3.0, 69, 0.9],
  ];
  for (const [bar, b, m, v] of hooks) pizz(c, hook, sec(c, bar * 4 + b), m, v, 0.8);
  return yield* mixdown(
    [
      { buf: bass, gain: 0.95 },
      { buf: keys, gain: 0.45, verb: { rt60: 0.8, mix: 0.18, damp: 0.5 } },
      { buf: perc, gain: 0.5 },
      { buf: hook, gain: 0.5, verb: { rt60: 0.6, mix: 0.12 } },
    ],
    N, len, sr, 0.8,
  );
}

function* suspense(sr: number): Generator<void, Float32Array, void> {
  const S = setup(sr, 100, 8, 0, 'music:suspense');
  const { c, N, len, T } = S;
  const [drone, pad, ticks, rise] = S.bufs(4);
  // drone: integer cycles per loop so it joins itself without a click
  const droneNotes = [37, 44, 49].map((m) => loopFreq(mtof(m), T));
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    const lfo = 0.75 + 0.25 * Math.sin((TAU * 2 * t) / T);
    let x = 0;
    for (const [k, f] of droneNotes.entries()) x += Math.sin(TAU * f * t) * (k === 0 ? 1 : 0.6) + 0.25 * Math.sin(TAU * f * 2 * t) + 0.12 * Math.sin(TAU * f * 3 * t);
    drone[i] = x * lfo * 0.35;
    if ((i & 16383) === 0) yield;
  }
  // tremolo strings: two bars per chord
  const padChords: Array<{ ms: number[] }> = [
    { ms: [50, 53, 57, 62] }, // Dm
    { ms: [46, 50, 53, 57] }, // Bbmaj7
    { ms: [43, 50, 55, 58] }, // Gm
    { ms: [45, 49, 52, 55] }, // A7
  ];
  const half = Math.floor(sr / 2);
  const padHalf = new Float32Array(Math.ceil(len / 2) + 2);
  for (const [k, pc] of padChords.entries()) {
    const t0 = k * 2 * 4 * c.spb;
    for (const m of pc.ms.slice(0, 3)) {
      tone(padHalf, half, {
        t: t0,
        dur: 8 * c.spb,
        f: mtof(m),
        wave: 'sawtooth',
        amp: 0.3,
        a: 1.4,
        d: 0.5,
        s: 0.9,
        r: 1.2,
        lp: (x) => 800 + 600 * smoothstep(x / 5),
        lpQ: 0.8,
        trem: [7.2, 0.25 + 0.1 * k],
      });
      yield;
    }
  }
  const up = upsample2(padHalf, sr);
  pad.set(up.subarray(0, len));
  const padCh = chorus(pad, sr, { mix: 0.7 });
  pad.set(padCh);
  yield;
  // the clock
  for (let b = 0; b < S.bars * 4; b++) tick(c, ticks, b * c.spb + 0.004, b % 2 === 0, b % 4 === 0 ? 0.9 : 0.65);
  // risers into bar 5 and bar 1: filtered noise that grows then cuts
  const riser = (b0: number, beats: number) => {
    const s0 = Math.floor(b0 * c.spb * sr);
    const n = Math.floor(beats * c.spb * sr);
    const bp = new Biquad('bp', sr, 700, 1.4);
    for (let i = 0; i < n && s0 + i < len; i++) {
      const u = i / n;
      if ((i & 7) === 0) bp.set(700 * Math.pow(5, u), 1.4);
      const edge = Math.min(1, (n - i) / (0.03 * sr));
      rise[s0 + i] += bp.process(c.rnd() * 2 - 1) * Math.pow(u, 2.2) * 0.5 * edge * edge;
    }
  };
  riser(12, 4);
  riser(28, 4);
  // a low heartbeat every two bars
  for (let k = 0; k < 8; k++) {
    const t = k * 4 * c.spb + 3 * c.spb;
    thump(drone, sr, t, { f0: 90, f1: 50, pTau: 0.02, tau: 0.07, amp: 0.45, dur: 0.3 });
    thump(drone, sr, t + 0.2, { f0: 80, f1: 48, pTau: 0.02, tau: 0.06, amp: 0.3, dur: 0.3 });
  }
  yield;
  return yield* mixdown(
    [
      { buf: drone, gain: 0.8 },
      { buf: pad, gain: 0.5, verb: { rt60: 1.4, mix: 0.25, damp: 0.5, size: 1.4 } },
      { buf: ticks, gain: 0.55 },
      { buf: rise, gain: 0.35 },
    ],
    N, len, sr, 0.8,
  );
}

function* victory(sr: number): Generator<void, Float32Array, void> {
  const S = setup(sr, 126, 8, 0.05, 'music:victory');
  const { c, N, len } = S;
  const [low, stabs, drums, lead] = S.bufs(4);
  const { C: pC, F, G, A } = PC;
  const chords = [C(pC, 'maj'), C(pC, 'maj'), C(F, 'maj'), C(pC, 'maj', 2), C(G, 'dom7', 2), C(pC, 'maj'), C(A, 'min'), C(F, 'maj'), C(G, 'dom7')];
  // oom-pah
  let beat = 0;
  for (const ch of chords) {
    const root = nearestPc(ch.root, 40, 36, 48);
    const fifth = nearestPc((ch.root + 7) % 12, root, 36, 50);
    const third = ch.q === 'min' ? 3 : 4;
    const tri = [0, third, 7].map((iv) => nearestPc((ch.root + iv) % 12, 67, 58, 76));
    for (let b = 0; b < ch.beats; b++) {
      const t = sec(c, beat + b);
      if (b % 2 === 0) {
        tuba(c, low, t, 0.36 * c.spb * 1.2, b % 4 === 0 ? root : fifth, 0.55);
        kick(c, drums, t, 0.7);
      } else {
        for (const m of tri) brassNote(c, stabs, t, 0.3 * c.spb, m, 0.17, 2600, 0.05);
        snare(c, drums, t, 0.6);
      }
      hat(c, drums, sec(c, beat + b + 0.5), 0.3);
    }
    yield;
    beat += ch.beats;
  }
  // end-of-phrase snare ruff
  for (const bar of [3, 7]) for (const k of [3, 3.25, 3.5, 3.75]) snare(c, drums, sec(c, bar * 4 + k), 0.4 + 0.15 * (k - 3));
  // the tune: [bar, beat, midi, beats]
  const tune: Array<[number, number, number, number]> = [
    [0, 0, 67, 0.5], [0, 0.5, 72, 0.5], [0, 1, 76, 1], [0, 2, 79, 1], [0, 3, 76, 1],
    [1, 0, 74, 0.5], [1, 0.5, 72, 0.5], [1, 1, 76, 2],
    [2, 0, 69, 0.5], [2, 0.5, 72, 0.5], [2, 1, 77, 1], [2, 2, 81, 1], [2, 3, 77, 1],
    [3, 0, 76, 0.5], [3, 0.5, 74, 0.5], [3, 1, 72, 1], [3, 2, 74, 1], [3, 3, 71, 1],
    [4, 0, 67, 0.5], [4, 0.5, 72, 0.5], [4, 1, 76, 1], [4, 2, 79, 1], [4, 3, 84, 1],
    [5, 0, 81, 0.5], [5, 0.5, 79, 0.5], [5, 1, 76, 1], [5, 2, 72, 1], [5, 3, 69, 1],
    [6, 0, 77, 1], [6, 1, 81, 1], [6, 2, 79, 0.5], [6, 2.5, 77, 0.5], [6, 3, 76, 1],
    [7, 0, 74, 1], [7, 1, 79, 1], [7, 2, 77, 1], [7, 3, 74, 1],
  ];
  for (const [bar, b, m, d] of tune) {
    const t = sec(c, bar * 4 + b);
    brassNote(c, lead, t, d * c.spb * 0.9, m, 0.34, 3600);
    brassNote(c, lead, t, d * c.spb * 0.9, m - 12, 0.16, 2200, 0.06, 1);
    if (bar % 2 === 1 && b === 1) bell(c, lead, t, m + 12, 0.5);
    yield;
  }
  return yield* mixdown(
    [
      { buf: low, gain: 0.8 },
      { buf: stabs, gain: 0.7, verb: { rt60: 0.5, mix: 0.1 } },
      { buf: drums, gain: 0.5 },
      { buf: lead, gain: 0.75, verb: { rt60: 0.7, mix: 0.14 } },
    ],
    N, len, sr, 0.8,
  );
}

function* defeat(sr: number): Generator<void, Float32Array, void> {
  const S = setup(sr, 76, 6, 0.1, 'music:defeat');
  const { c, N, len } = S;
  const [bass, comp, lead] = S.bufs(3);
  const { A, E, D } = PC;
  const chords = [C(A, 'min'), C(E, 'dom7', 4, 8), C(D, 'min', 4, 5), C(E, 'dom7'), C(A, 'min'), C(E, 'dom7')];
  // droopy descending bass: A G# F E A E
  const bassLine = [45, 44, 41, 40, 45, 40];
  bassLine.forEach((m, bar) => {
    tuba(c, bass, sec(c, bar * 4), 1.5 * c.spb, m, 0.6);
    tuba(c, bass, sec(c, bar * 4 + 2), 1.2 * c.spb, m + 7, 0.4);
  });
  yield;
  let beat = 0;
  let prev: number[] | null = null;
  for (const ch of chords) {
    const v = voicing(ch, prev);
    prev = v;
    for (const off of [1, 3]) for (const [i, m] of v.entries()) pizz(c, comp, sec(c, beat + off) + i * 0.012, m, 0.55, 0.7);
    beat += ch.beats;
    yield;
  }
  // muted-trombone "wah" melody; the last note sags
  const tune: Array<[number, number, number, number, boolean]> = [
    [0, 0, 69, 1.5, false], [0, 1.5, 68, 0.5, false], [0, 2, 67, 1, false], [0, 3, 66, 1, false],
    [1, 0, 65, 1.5, false], [1, 1.5, 64, 0.5, false], [1, 2, 63, 2, true],
    [2, 0, 65, 1, false], [2, 1, 69, 1, false], [2, 2, 67, 1, false], [2, 3, 65, 1, false],
    [3, 0, 64, 2, false], [3, 2, 63, 1, false],
    [4, 0, 72, 1, false], [4, 1, 71, 1, false], [4, 2, 69, 1, false], [4, 3, 68, 1, false],
    [5, 0, 67, 1.5, false], [5, 1.5, 66, 0.5, false], [5, 2, 64, 2, true],
  ];
  for (const [bar, b, m, d, sag] of tune) {
    const dur = d * c.spb * 0.92;
    const f0 = mtof(m);
    tone(lead, sr, {
      t: sec(c, bar * 4 + b),
      dur,
      f: (x) => f0 * (1 - (sag ? 0.2 : 0.025) * smoothstep((x - dur * 0.55) / (dur * 0.45))),
      wave: 'sawtooth',
      uni: [-6, 5],
      amp: 0.5,
      a: 0.04,
      d: 0.08,
      s: 0.85,
      r: 0.12,
      lp: (x) => 300 + 1500 * Math.pow(Math.sin(Math.PI * clamp(x / (dur + 0.06), 0, 1)), 2),
      lpQ: 2.2,
      vib: [5, d > 1.4 ? 28 : 12, 0.18],
    });
    yield;
  }
  return yield* mixdown(
    [
      { buf: bass, gain: 0.85 },
      { buf: comp, gain: 0.5, verb: { rt60: 0.7, mix: 0.12 } },
      { buf: lead, gain: 0.75, verb: { rt60: 0.9, mix: 0.16, damp: 0.5 } },
    ],
    N, len, sr, 0.8,
  );
}

// ---------------------------------------------------------------------------------------------------------------------

/** Stepper: call .next() repeatedly (yielding the thread in between); the final return value is the looping buffer. */
export function renderMusicSteps(track: MusicTrack, sampleRate: number): Generator<void, Float32Array, void> {
  switch (track) {
    case 'lobby':
      return lobby(sampleRate);
    case 'trial':
      return trial(sampleRate);
    case 'suspense':
      return suspense(sampleRate);
    case 'victory':
      return victory(sampleRate);
    case 'defeat':
      return defeat(sampleRate);
  }
}

/** Render a whole loop at once (deterministic, mono, peak 0.8, joins itself seamlessly). */
export function renderMusic(track: MusicTrack, sampleRate: number): Float32Array {
  const g = renderMusicSteps(track, sampleRate);
  let s = g.next();
  while (!s.done) s = g.next();
  return s.value;
}
