/** Sound effects: layered physical modelling, pre-rendered in several variants. Rewards are short phrases played in the key of the music. */
import { SR, TAU, buf, burst, drive, fade, filt, mix, modal, noise, peak, rng, scale, sweep, trim, type Mode, type Rng, type Sample } from './dsp';

/** A note of a reward phrase: the k-th chord tone at or above `base` (MIDI) */
export interface PhraseNote { i: string; k: number | number[]; base: number; t: number; d: number; v: number; pan?: number; drum?: boolean }
export interface SfxDef {
  render?: (r: Rng, v: number) => Float32Array;
  /** number of variants */
  n?: number;
  gain: number;
  /** minimal time between two starts, s */
  gap?: number;
  voices?: number;
  /** random pitch spread, +- fraction */
  pv?: number;
  phrase?: PhraseNote[];
  /** the render sounds at this MIDI pitch: transpose it to the nearest chord tone */
  tune?: number;
  /** dip the music: [gain, seconds] */
  duck?: [number, number];
  bus?: 'mech' | 'reward';
  /** priority when voices run out */
  prio?: number;
}

const rv = (r: Rng, x: number) => 1 + (r() * 2 - 1) * x;
const modes = (r: Rng, spread: number, list: [number, number, number][]): Mode[] => list.map(([f, a, t]) => ({ f: f * rv(r, spread), a: a * rv(r, 0.25), t: t * rv(r, 0.15) }));

/** A solenoid firing: plunger impact, wooden body thump, short cabinet resonance */
function solenoid(x: Float32Array, r: Rng, o: { at?: number; f: number; body: number; clack: number; snap?: number; len?: number }) {
  const at = o.at ?? 0, L = o.len ?? 1;
  modal(x, modes(r, 0.02, [[o.f, o.body, 0.15 * L], [o.f * 1.9, o.body * 0.55, 0.1 * L], [o.f * 3.3, o.body * 0.3, 0.07 * L], [o.f * 5.2, o.body * 0.16, 0.045 * L]]), at, t => 1 + 0.45 * Math.exp(-t / 0.011));
  burst(x, r, { at, len: 0.022, a: o.body * 0.8, type: 'lp', f: 700 });
  burst(x, r, { at, len: 0.007, a: o.clack * 0.9, type: 'bp', f: 1900, q: 0.6, lp: 6500 });
  modal(x, modes(r, 0.03, [[1120, o.clack * 0.3, 0.035], [1790, o.clack * 0.26, 0.028], [2680, o.clack * 0.16, 0.022], [3900, o.clack * 0.07, 0.016]]), at);
  if (o.snap) burst(x, r, { at: at + 0.011 * rv(r, 0.25), len: 0.009, a: o.snap, type: 'bp', f: 1350, q: 0.8, lp: 5000 });
}
const knock = (x: Float32Array, r: Rng, list: [number, number, number][], click: number, cf: number, at = 0) => { modal(x, modes(r, 0.025, list), at); burst(x, r, { at, len: 0.004, a: click, type: 'bp', f: cf, q: 0.7, lp: 8000 }); };
const hit = (len: number, f: (x: Float32Array, r: Rng, v: number) => void) => (r: Rng, v: number) => { const x = buf(len); f(x, r, v); return x; };

const WOOD: [number, number, number][] = [[168, 0.8, 0.09], [312, 0.6, 0.07], [545, 0.45, 0.05], [890, 0.3, 0.035], [1420, 0.14, 0.02]];
const STEEL: [number, number, number][] = [[1260, 0.22, 0.16], [2140, 0.3, 0.2], [3370, 0.22, 0.15], [4890, 0.12, 0.1], [6700, 0.05, 0.06]];
const up = (i: string, ks: number[], base: number, step: number, d: number, v: number, t0 = 0): PhraseNote[] => ks.map((k, j) => ({ i, k, base, t: t0 + j * step, d, v: v * (0.85 + (0.15 * j) / ks.length), pan: (j % 2 ? 1 : -1) * 0.18 }));

/** vocal tract: impulse-rich source through moving resonances */
function voice(src: Float32Array, F: [(t: number) => number, number, number][]) {
  const out = new Float32Array(src.length);
  for (const [f, q, g] of F) mix(out, sweep(Float32Array.from(src), f, q, 'bp'), g);
  return out;
}

export const SFX: Record<string, SfxDef> = {
  // ---- mechanics
  flipperUp: { n: 5, gain: 0.72, gap: 0.012, voices: 4, pv: 0.025, prio: 3, render: hit(0.3, (x, r) => { solenoid(x, r, { f: 104, body: 0.95, clack: 0.5, snap: 0.42 }); modal(x, modes(r, 0.02, [[2310, 0.05, 0.12]])); }) },
  flipperDown: { n: 4, gain: 0.3, gap: 0.012, voices: 4, pv: 0.03, prio: 2, render: hit(0.2, (x, r) => { knock(x, r, [[142, 0.6, 0.08], [265, 0.5, 0.06], [610, 0.35, 0.04], [1240, 0.16, 0.025]], 0.5, 1500); burst(x, r, { at: 0.022 * rv(r, 0.3), len: 0.012, a: 0.22, type: 'bp', f: 800 }); }) },
  bumper: { n: 5, gain: 0.82, gap: 0.02, voices: 4, pv: 0.03, prio: 3, render: hit(0.4, (x, r) => {
    solenoid(x, r, { f: 88, body: 1.15, clack: 0.55, snap: 0.5, len: 1.25 });
    modal(x, modes(r, 0.03, [[690, 0.2, 0.11], [1530, 0.13, 0.15], [2470, 0.1, 0.17], [3560, 0.05, 0.12]]), 0.004);
    burst(x, r, { at: 0.03, len: 0.05, a: 0.14, type: 'bp', f: 2100, q: 0.9 });
  }) },
  sling: { n: 5, gain: 0.66, gap: 0.02, voices: 3, pv: 0.03, prio: 3, render: hit(0.3, (x, r) => { solenoid(x, r, { f: 128, body: 0.85, clack: 0.75, snap: 0.35 }); modal(x, modes(r, 0.04, [[236, 0.32, 0.13], [402, 0.14, 0.09]]), 0.003, t => 1 + 0.12 * Math.exp(-t / 0.03)); }) },
  rubber: { n: 4, gain: 0.34, gap: 0.03, voices: 3, pv: 0.08, render: hit(0.22, (x, r) => { modal(x, modes(r, 0.06, [[152, 0.9, 0.11], [246, 0.5, 0.1], [391, 0.2, 0.06]]), 0, t => 1 + 0.18 * Math.exp(-t / 0.02)); burst(x, r, { len: 0.016, a: 0.5, type: 'lp', f: 1100 }); fade(x, 0.0015, 0); }) },
  metal: { n: 5, gain: 0.34, gap: 0.03, voices: 4, pv: 0.07, render: hit(0.35, (x, r) => { knock(x, r, STEEL, 0.5, 2600); knock(x, r, WOOD, 0, 500); scale(x, 0.9); }) },
  wood: { n: 4, gain: 0.36, gap: 0.03, voices: 3, pv: 0.07, render: hit(0.18, (x, r) => knock(x, r, WOOD, 0.45, 1300)) },
  plastic: { n: 4, gain: 0.4, gap: 0.03, voices: 3, pv: 0.08, render: hit(0.14, (x, r) => knock(x, r, [[430, 0.4, 0.05], [870, 0.5, 0.045], [1480, 0.4, 0.035], [2560, 0.2, 0.022]], 0.45, 2200)) },
  target: { n: 4, gain: 0.6, gap: 0.03, voices: 3, pv: 0.04, prio: 2, render: hit(0.3, (x, r) => { knock(x, r, [[205, 0.6, 0.08], [640, 0.45, 0.08], [1190, 0.4, 0.07], [1960, 0.28, 0.06], [3120, 0.12, 0.05]], 0.6, 1900); modal(x, modes(r, 0.04, [[318, 0.22, 0.16]]), 0.004); burst(x, r, { at: 0.019, len: 0.006, a: 0.2, type: 'bp', f: 2400 }); }) },
  drop: { n: 4, gain: 0.52, gap: 0.03, voices: 3, pv: 0.04, prio: 2, render: hit(0.36, (x, r) => { knock(x, r, [[385, 0.5, 0.05], [905, 0.5, 0.045], [1620, 0.3, 0.035]], 0.6, 2000); knock(x, r, [[118, 0.9, 0.11], [228, 0.6, 0.08], [505, 0.3, 0.05]], 0.5, 1000, 0.046); knock(x, r, [[720, 0.16, 0.04], [1340, 0.1, 0.03]], 0.14, 1800, 0.092); }) },
  dropReset: { n: 2, gain: 0.7, gap: 0.08, voices: 2, pv: 0.03, prio: 2, render: hit(0.45, (x, r) => { solenoid(x, r, { f: 82, body: 1.1, clack: 0.5, len: 1.3 }); for (let i = 0; i < 4; i++) knock(x, r, [[430, 0.3, 0.05], [980, 0.3, 0.04], [1710, 0.18, 0.03]], 0.35, 2000, 0.018 + i * 0.013 * rv(r, 0.4)); }) },
  spinner: { n: 6, gain: 0.26, gap: 0.016, voices: 4, pv: 0.05, render: hit(0.12, (x, r, v) => { knock(x, r, [[980, 0.22, 0.04], [1870, 0.3, 0.05], [2950, 0.2, 0.045], [4300, 0.08, 0.03]], 0.5, v % 2 ? 2400 : 1900); modal(x, modes(r, 0.03, [[410, 0.2, 0.03]])); }) },
  rollover: { n: 4, gain: 0.26, gap: 0.03, voices: 3, pv: 0.05, render: hit(0.14, (x, r) => { knock(x, r, [[620, 0.3, 0.03], [1430, 0.35, 0.03], [2480, 0.2, 0.03]], 0.5, 2100); knock(x, r, [[540, 0.2, 0.025], [1250, 0.2, 0.025]], 0.25, 1700, 0.034 * rv(r, 0.2)); }) },
  gate: { n: 4, gain: 0.24, gap: 0.04, voices: 2, pv: 0.06, render: hit(0.5, (x, r) => { let t = 0, a = 1; for (let i = 0; i < 4; i++) { knock(x, r, [[1320, 0.3 * a, 0.1], [2260, 0.3 * a, 0.13], [3540, 0.15 * a, 0.09]], 0.3 * a, 2200, t); t += (0.085 - i * 0.016) * rv(r, 0.15); a *= 0.45; } }) },
  plungerPull: { n: 2, gain: 0.26, gap: 0.2, voices: 1, pv: 0.04, render: hit(0.55, (x, r) => {
    for (let i = 0, t = 0.005; t < 0.4; i++) { knock(x, r, [[350 + i * 9, 0.14, 0.05], [1180 + i * 22, 0.1, 0.04], [2050 + i * 30, 0.05, 0.035]], 0.1, 1800, t); t += (0.02 + 0.0007 * i) * rv(r, 0.25); }
    const n = noise(x.length, r); sweep(n, t => 500 + 1100 * t, 1.6, 'bp'); for (let i = 0; i < n.length; i++) x[i] += n[i] * 0.16 * Math.sin(Math.PI * Math.min(1, i / SR / 0.45)); fade(x, 0.01, 0.12);
  }) },
  plungerRelease: { n: 3, gain: 0.72, gap: 0.1, voices: 1, pv: 0.03, prio: 3, render: hit(0.75, (x, r) => {
    knock(x, r, [[124, 0.9, 0.13], [263, 0.7, 0.1], [587, 0.4, 0.07], [1340, 0.35, 0.09], [2470, 0.22, 0.12]], 0.8, 1800, 0.012);
    modal(x, modes(r, 0.02, [[196, 0.2, 0.5], [391, 0.12, 0.45], [655, 0.07, 0.35], [988, 0.05, 0.3]]), 0.018, t => 1 + 0.05 * Math.sin(TAU * 23 * t) * Math.exp(-t / 0.12));
    const n = noise(x.length, r); sweep(n, t => 500 + 1500 * Math.min(1, t / 0.3), 1.2, 'bp'); for (let i = 0; i < n.length; i++) { const t = i / SR; x[i] += n[i] * 0.13 * Math.min(1, t / 0.05) * Math.exp(-t / 0.16); }
  }) },
  autoLaunch: { n: 2, gain: 0.72, gap: 0.1, voices: 2, pv: 0.03, prio: 3, render: hit(0.65, (x, r) => {
    solenoid(x, r, { f: 76, body: 1.2, clack: 0.8, snap: 0.6, len: 1.5 }); modal(x, modes(r, 0.02, [[1410, 0.12, 0.2], [2290, 0.1, 0.22]]), 0.008);
    const n = noise(x.length, r); sweep(n, t => 450 + 1800 * Math.min(1, t / 0.28), 1.1, 'bp'); for (let i = 0; i < n.length; i++) { const t = i / SR; x[i] += n[i] * 0.18 * Math.min(1, t / 0.05) * Math.exp(-t / 0.14); }
  }) },
  holeIn: { n: 3, gain: 0.55, gap: 0.05, voices: 2, pv: 0.04, prio: 2, render: hit(0.6, (x, r) => { let t = 0, a = 1; for (let i = 0; i < 5; i++) { knock(x, r, [[112, 0.8 * a, 0.12], [214, 0.55 * a, 0.09], [467, 0.35 * a, 0.06], [1060, 0.2 * a, 0.05], [2130, 0.1 * a, 0.06]], 0.4 * a, 1200, t); t += 0.1 * Math.pow(0.68, i) * rv(r, 0.12); a *= 0.5; } }) },
  holeOut: { n: 3, gain: 0.6, gap: 0.05, voices: 2, pv: 0.03, prio: 2, render: hit(0.4, (x, r) => { solenoid(x, r, { f: 92, body: 1.1, clack: 0.6, snap: 0.5, len: 1.2 }); modal(x, modes(r, 0.03, [[331, 0.28, 0.1]]), 0.006, t => 1 + 0.5 * Math.min(1, t / 0.08)); }) },
  rampEnter: { n: 3, gain: 0.4, gap: 0.08, voices: 2, pv: 0.05, render: hit(0.5, (x, r) => {
    knock(x, r, [[480, 0.4, 0.07], [1090, 0.4, 0.09], [1890, 0.25, 0.1], [2880, 0.12, 0.08]], 0.5, 2000); knock(x, r, [[260, 0.5, 0.1], [390, 0.35, 0.08]], 0, 800, 0.012);
    const n = noise(x.length, r); sweep(n, t => 380 + 1300 * Math.min(1, t / 0.3), 1.6, 'bp'); for (let i = 0; i < n.length; i++) { const t = i / SR; x[i] += n[i] * 0.26 * Math.min(1, t / 0.06) * Math.exp(-t / 0.13); }
  }) },
  ballBall: { n: 4, gain: 0.4, gap: 0.03, voices: 3, pv: 0.05, render: hit(0.1, (x, r) => { knock(x, r, [[2180, 0.25, 0.018], [3640, 0.4, 0.022], [5270, 0.3, 0.018], [7400, 0.12, 0.012]], 0.5, 3200); modal(x, modes(r, 0.05, [[240, 0.3, 0.04], [560, 0.2, 0.03]])); }) },
  glass: { n: 3, gain: 0.5, gap: 0.06, voices: 2, pv: 0.04, render: hit(0.4, (x, r) => { knock(x, r, [[196, 0.7, 0.13], [431, 0.45, 0.12], [1170, 0.3, 0.14], [2240, 0.22, 0.13], [3610, 0.1, 0.09]], 0.4, 2300); }) },
  land: { n: 4, gain: 0.5, gap: 0.04, voices: 3, pv: 0.06, render: hit(0.4, (x, r) => { knock(x, r, WOOD, 0.4, 900); knock(x, r, [[98, 0.7, 0.13]], 0, 500); knock(x, r, WOOD.map(([f, a, t]) => [f * 1.04, a * 0.35, t]), 0.12, 900, 0.088 * rv(r, 0.15)); knock(x, r, WOOD.map(([f, a, t]) => [f * 1.06, a * 0.15, t]), 0.05, 900, 0.14 * rv(r, 0.1)); }) },
  drain: { n: 2, gain: 0.46, gap: 0.2, voices: 2, pv: 0.03, prio: 2, render: hit(1.1, (x, r) => {
    knock(x, r, [[94, 1, 0.2], [171, 0.6, 0.14], [402, 0.3, 0.09], [930, 0.14, 0.1]], 0.3, 800);
    const n = noise(x.length, r); sweep(n, t => 420 - 220 * t, 1.2, 'bp'); for (let i = 0; i < n.length; i++) { const t = i / SR; x[i] += n[i] * (0.28 + 0.16 * Math.sin(TAU * 17 * t * (1 - 0.2 * t))) * Math.min(1, t / 0.08) * Math.exp(-t / 0.3); }
    knock(x, r, [[131, 0.6, 0.12], [284, 0.4, 0.09], [1210, 0.12, 0.08]], 0.2, 1300, 0.62);
  }) },
  trough: { n: 3, gain: 0.36, gap: 0.1, voices: 2, pv: 0.04, render: hit(0.6, (x, r) => { let t = 0; for (let i = 0; i < 3; i++) { knock(x, r, [[148, 0.5, 0.09], [342, 0.35, 0.07], [2420, 0.14, 0.02], [3890, 0.12, 0.018]], 0.25, 2300, t); t += 0.11 * rv(r, 0.2); } solenoid(x, r, { at: 0.36, f: 100, body: 0.6, clack: 0.3 }); }) },
  kickback: { n: 2, gain: 0.75, gap: 0.1, voices: 1, pv: 0.03, prio: 3, duck: [0.75, 0.3], render: hit(0.6, (x, r) => { solenoid(x, r, { f: 78, body: 1.25, clack: 0.95, snap: 0.7, len: 1.5 }); modal(x, modes(r, 0.03, STEEL.map(([f, a, t]) => [f * 0.8, a * 0.7, t * 1.6])), 0.005); }) },
  magnet: { n: 1, gain: 0.1, gap: 0.2, voices: 1, pv: 0.02, render: hit(0.85, (x, r) => { for (const [k, a] of [[1, 0.6], [2, 0.5], [3, 0.22], [4, 0.14], [6, 0.06]]) for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += a * Math.sin(TAU * 60 * k * t + k) * Math.min(1, t / 0.03) * (t < 0.6 ? 1 : Math.exp(-(t - 0.6) / 0.04)); } drive(x, 1.3); solenoid(x, r, { f: 110, body: 0.7, clack: 0.3 }); fade(x, 0, 0.05); }) },
  tilt: { n: 1, gain: 0.26, gap: 0.5, voices: 1, prio: 4, duck: [0.3, 1.4], render: hit(1.5, (x, r) => {
    let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (t < 0.55 ? 98 : 98 * Math.exp(-(t - 0.55) * 2.6)) / SR; const p = ph % 1; x[i] = (p < 0.5 ? 1 : -1) * 0.5 * Math.min(1, t / 0.006) * (t < 0.55 ? 1 : Math.exp(-(t - 0.55) / 0.28)); }
    filt(x, 'lp', 950, 0.9); filt(x, 'peak', 300, 1, 4); for (let i = 0; i < 5; i++) solenoid(x, r, { at: 0.55 + i * 0.045 * rv(r, 0.5), f: 120 + i * 9, body: 0.4, clack: 0.28 });
  }) },
  knocker: { n: 2, gain: 0.8, gap: 0.1, voices: 2, pv: 0.015, prio: 5, duck: [0.6, 0.5], render: hit(0.6, (x, r) => { burst(x, r, { len: 0.005, a: 1.6, type: 'bp', f: 2100, q: 0.45, lp: 8000 }); burst(x, r, { len: 0.03, a: 1.1, type: 'lp', f: 900 }); modal(x, modes(r, 0.01, [[121, 1, 0.19], [187, 0.9, 0.16], [318, 0.75, 0.13], [541, 0.55, 0.1], [905, 0.4, 0.07], [1460, 0.28, 0.05], [2350, 0.16, 0.03]])); drive(x, 1.1); }) },
  nudge: { n: 3, gain: 0.5, gap: 0.08, voices: 2, pv: 0.05, render: hit(0.45, (x, r) => { modal(x, modes(r, 0.04, [[58, 1, 0.22], [103, 0.6, 0.15], [176, 0.3, 0.1]])); burst(x, r, { len: 0.05, a: 0.4, type: 'lp', f: 300 }); for (let i = 0; i < 4; i++) knock(x, r, [[1480, 0.04, 0.05], [2710, 0.03, 0.05]], 0.03, 2400, 0.03 + r() * 0.12); }) },

  // ---- rewards (in key)
  start: { gain: 0.85, bus: 'reward', duck: [0.6, 1.2], phrase: [...up('trumpet', [0, 1, 2], 65, 0.12, 0.1, 0.8), { i: 'brass', k: [0, 1, 2, 3], base: 62, t: 0.38, d: 0.7, v: 0.75 }, { i: 'timpani', k: 0, base: 38, t: 0, d: 0.5, v: 0.7 }, { i: 'timpani', k: 0, base: 38, t: 0.38, d: 1, v: 1 }, { i: 'crash', k: 0, base: 0, t: 0.38, d: 1, v: 0.6, drum: true }, ...up('chime', [3, 4, 5], 65, 0.09, 0.8, 0.5, 0.5)] },
  chimeLow: { gain: 1.5, gap: 0.03, voices: 3, bus: 'reward', phrase: [{ i: 'chime', k: 0, base: 67, t: 0, d: 1.2, v: 0.9 }] },
  chimeMid: { gain: 1.45, gap: 0.03, voices: 3, bus: 'reward', phrase: [{ i: 'chime', k: 1, base: 71, t: 0, d: 1.2, v: 0.85 }] },
  chimeHigh: { gain: 1.4, gap: 0.03, voices: 3, bus: 'reward', phrase: [{ i: 'chime', k: 2, base: 74, t: 0, d: 1.2, v: 0.8 }] },
  lit: { gain: 1.1, gap: 0.06, voices: 2, bus: 'reward', phrase: [{ i: 'celesta', k: 0, base: 79, t: 0, d: 0.5, v: 0.7, pan: -0.2 }, { i: 'celesta', k: 1, base: 79, t: 0.075, d: 1, v: 0.9, pan: 0.2 }] },
  complete: { gain: 0.95, gap: 0.2, voices: 2, bus: 'reward', duck: [0.75, 0.7], phrase: [...up('chime', [0, 1, 2, 3, 4], 69, 0.07, 1, 0.75), { i: 'brass', k: [0, 1, 2], base: 60, t: 0.28, d: 0.35, v: 0.5 }, { i: 'triangle', k: 0, base: 0, t: 0.28, d: 1, v: 0.5, drum: true }] },
  modeStart: { gain: 0.8, gap: 0.3, voices: 1, bus: 'reward', duck: [0.5, 1.3], phrase: [{ i: 'brass', k: [0, 1, 2], base: 58, t: 0, d: 0.12, v: 0.8 }, { i: 'brass', k: [0, 1, 2], base: 58, t: 0.17, d: 0.1, v: 0.7 }, { i: 'brass', k: [1, 2, 3, 4], base: 60, t: 0.34, d: 0.9, v: 0.95 }, { i: 'lowBrass', k: 0, base: 38, t: 0.34, d: 0.9, v: 0.9 }, { i: 'taiko', k: 0, base: 0, t: 0, d: 1, v: 0.8, drum: true }, { i: 'taiko', k: 0, base: 0, t: 0.34, d: 1, v: 1, drum: true }, { i: 'crash', k: 0, base: 0, t: 0.34, d: 1, v: 0.6, drum: true }] },
  lock: { n: 1, gain: 0.85, gap: 0.2, voices: 1, bus: 'reward', duck: [0.5, 1.2], render: hit(0.9, (x, r) => { solenoid(x, r, { f: 84, body: 1, clack: 0.5, len: 1.4 }); knock(x, r, [[311, 0.3, 0.3], [733, 0.3, 0.34], [1216, 0.22, 0.28], [1905, 0.12, 0.2]], 0.3, 1500, 0.07); solenoid(x, r, { at: 0.16, f: 70, body: 0.8, clack: 0.5, len: 1.6 }); }), phrase: [{ i: 'tubularBells', k: 0, base: 60, t: 0.16, d: 2, v: 0.9 }, { i: 'lowBrass', k: [0, 2], base: 38, t: 0.16, d: 1.1, v: 0.75 }] },
  multiball: { gain: 0.9, gap: 1, voices: 1, prio: 5, bus: 'reward', duck: [0.45, 1.6], phrase: [...[0, 0.11, 0.22, 0.32, 0.41, 0.49, 0.56, 0.62, 0.68, 0.74].map((t, j) => ({ i: 'taiko', k: 0, base: 0, t, d: 1, v: 0.4 + j * 0.06, drum: true, pan: j % 2 ? 0.3 : -0.3 })), { i: 'thunder', k: 0, base: 0, t: 0, d: 4, v: 0.8, drum: true }, ...up('brass', [0, 1, 2, 3], 55, 0.185, 0.17, 0.75), { i: 'brass', k: [1, 2, 3, 4], base: 62, t: 0.78, d: 1.1, v: 1 }, { i: 'lowBrass', k: [0, 2], base: 38, t: 0.78, d: 1.2, v: 1 }, { i: 'choir', k: [0, 1, 2], base: 65, t: 0.7, d: 1.4, v: 0.8 }, { i: 'crash', k: 0, base: 0, t: 0.78, d: 1, v: 1, drum: true }] },
  jackpot: { gain: 1, gap: 0.25, voices: 2, prio: 5, bus: 'reward', duck: [0.5, 1.3], phrase: [{ i: 'brass', k: [0, 1, 2], base: 62, t: 0, d: 0.1, v: 0.9 }, { i: 'brass', k: [1, 2, 3], base: 62, t: 0.13, d: 0.1, v: 0.9 }, { i: 'brass', k: [2, 3, 4], base: 62, t: 0.26, d: 0.75, v: 1 }, { i: 'lowBrass', k: 0, base: 38, t: 0.26, d: 0.7, v: 0.9 }, { i: 'tomLow', k: 0, base: 0, t: 0, d: 1, v: 0.9, drum: true }, { i: 'crash', k: 0, base: 0, t: 0.26, d: 1, v: 0.75, drum: true }, ...up('chime', [6, 5, 4, 3, 5, 6, 7], 67, 0.075, 0.9, 0.6, 0.34)] },
  superJackpot: { gain: 0.95, gap: 0.5, voices: 1, prio: 6, bus: 'reward', duck: [0.35, 2.4], phrase: [...up('brass', [0, 1, 2, 3], 60, 0.11, 0.1, 0.85), { i: 'brass', k: [2, 3, 4], base: 60, t: 0.46, d: 0.14, v: 0.9 }, { i: 'brass', k: [3, 4, 5], base: 60, t: 0.68, d: 1.3, v: 1 }, { i: 'trumpet', k: 6, base: 60, t: 0.68, d: 1.3, v: 0.8 }, { i: 'lowBrass', k: [0, 2], base: 38, t: 0.68, d: 1.3, v: 1 }, { i: 'choir', k: [0, 1, 2, 3], base: 62, t: 0.6, d: 1.6, v: 0.9 }, { i: 'taiko', k: 0, base: 0, t: 0, d: 1, v: 1, drum: true }, { i: 'taiko', k: 0, base: 0, t: 0.46, d: 1, v: 1, drum: true }, { i: 'crash', k: 0, base: 0, t: 0.68, d: 1, v: 1, drum: true }, { i: 'tubularBells', k: 3, base: 60, t: 0.68, d: 2, v: 0.8 }, ...up('chime', [8, 7, 6, 5, 4, 3, 4, 5, 6, 7, 8, 9], 64, 0.08, 1, 0.6, 0.8)] },
  ballSave: { gain: 0.85, gap: 0.3, voices: 1, bus: 'reward', duck: [0.7, 0.7], phrase: [...up('vibraphone', [0, 2, 1, 3], 67, 0.09, 0.9, 0.9), { i: 'vibraphone', k: 4, base: 67, t: 0.36, d: 1.4, v: 1 }] },
  bonusTick: { gain: 1.0, gap: 0.025, voices: 4, bus: 'reward', phrase: [{ i: 'chime', k: 1, base: 76, t: 0, d: 0.16, v: 0.75 }] },
  extraBall: { gain: 0.95, gap: 0.5, voices: 1, prio: 5, bus: 'reward', duck: [0.5, 1.4], phrase: [...up('trumpet', [0, 1, 2, 1, 2], 69, 0.11, 0.1, 0.8), { i: 'trumpet', k: 3, base: 69, t: 0.55, d: 0.8, v: 0.95 }, { i: 'brass', k: [0, 1, 2], base: 60, t: 0.55, d: 0.8, v: 0.8 }, ...up('celesta', [3, 4, 5, 6], 72, 0.08, 0.8, 0.8, 0.6)] },
  gameOver: { gain: 0.8, gap: 1, voices: 1, bus: 'reward', duck: [0.6, 1.5], phrase: [{ i: 'lowBrass', k: 3, base: 43, t: 0, d: 0.3, v: 0.7 }, { i: 'lowBrass', k: 2, base: 43, t: 0.36, d: 0.3, v: 0.65 }, { i: 'lowBrass', k: 1, base: 43, t: 0.72, d: 0.3, v: 0.6 }, { i: 'lowBrass', k: 0, base: 43, t: 1.08, d: 1.4, v: 0.7 }, { i: 'timpani', k: 0, base: 36, t: 1.08, d: 1.5, v: 0.8 }] },
  rampDone: { n: 3, gain: 0.42, gap: 0.1, voices: 2, pv: 0.04, bus: 'reward', render: hit(0.35, (x, r) => { for (let i = 0; i < 4; i++) knock(x, r, [[1240, 0.16, 0.06], [2080, 0.14, 0.07], [3270, 0.06, 0.05]], 0.12, 1900, i * 0.032 * rv(r, 0.3)); }), phrase: [{ i: 'chime', k: 2, base: 70, t: 0.02, d: 0.8, v: 0.65 }, { i: 'chime', k: 4, base: 70, t: 0.11, d: 1.1, v: 0.75 }] },

  // ---- colour
  roar: { n: 2, gain: 0.62, gap: 0.6, voices: 1, pv: 0.05, prio: 4, duck: [0.5, 1.6], bus: 'reward', render: (r) => {
    const n = Math.round(2.2 * SR), s = new Float32Array(n); let p1 = 0, p2 = 0, j = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, u = t / 2.1; if (i % 96 === 0) j = j * 0.92 + (r() - 0.5) * 0.12;
      const f = (48 + 46 * Math.sin(Math.PI * Math.pow(Math.min(1, u), 0.6))) * (1 + j);
      p1 = (p1 + f / SR) % 1; p2 = (p2 + (f * 0.503) / SR) % 1;
      const g = Math.pow(1 - p1, 3) * 2 - 0.5 + (Math.pow(1 - p2, 2) - 0.33) * 1.1;
      s[i] = (g + (r() * 2 - 1) * (0.35 + 0.9 * Math.pow(1 - p1, 4))) * Math.min(1, t / 0.14) * Math.min(1, Math.max(0, (2.1 - t) / 0.75));
    }
    const o = (t: number) => Math.sin(Math.PI * Math.min(1, t / 2.1));
    const x = voice(s, [[t => 190 + 330 * o(t), 2.6, 1.5], [t => 560 + 620 * o(t), 3, 1.0], [t => 1500 + 900 * o(t), 3.2, 0.4], [() => 95, 1.2, 1.2]]);
    return drive(scale(x, 1.9 / peak(x)), 1.1);
  } },
  splash: { n: 2, gain: 0.55, gap: 0.1, voices: 2, pv: 0.07, bus: 'reward', render: (r) => {
    const x = buf(1.3), n = noise(x.length, r); sweep(n, t => 700 + 3200 * Math.min(1, t / 0.07) * Math.exp(-t / 0.28), 0.7, 'bp');
    for (let i = 0; i < n.length; i++) { const t = i / SR; x[i] = n[i] * Math.min(1, t / 0.012) * Math.exp(-t / 0.2); } burst(x, r, { len: 0.12, a: 0.9, type: 'lp', f: 320 });
    for (let k = 0; k < 16; k++) { const at = 0.1 + Math.pow(r(), 1.4) * 0.85, f = 420 + r() * 1100, d = 0.03 + r() * 0.05; modal(x, [{ f, a: 0.22 * (1.2 - at), t: d * 2 }], at, t => 1 + (t / d) * 0.5); }
    return x;
  } },
  zap: { n: 2, gain: 0.62, gap: 0.08, voices: 2, pv: 0.05, bus: 'reward', render: (r) => {
    const x = buf(1.2); let g = 0, ph = 0;
    for (let i = 0; i < x.length; i++) { const t = i / SR; if (r() < 0.004 * Math.exp(-t * 2.5)) g = 0.4 + r(); g *= 0.9965; ph += (70 + 1500 * Math.exp(-t / 0.07)) / SR; x[i] = ((r() * 2 - 1) * g + ((ph % 1) - 0.5) * 0.6 * Math.exp(-t / 0.12)) * Math.exp(-t / 0.28); }
    filt(x, 'hp', 160); filt(x, 'lp', 5200, 0.6); const th = noise(x.length, r); sweep(th, t => 120 + 900 * Math.exp(-t / 0.1), 0.7); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += th[i] * 0.9 * Math.min(1, t / 0.02) * Math.exp(-t / 0.3); }
    return x;
  } },
  bell: { n: 1, gain: 0.5, gap: 0.08, voices: 3, tune: 74, bus: 'reward', render: (r) => { const x = buf(3.4), f = 587.33; modal(x, [[0.5, 0.35, 3.6], [1, 0.8, 3], [1.004, 0.3, 2.6], [1.19, 0.28, 2], [1.5, 0.2, 1.6], [2, 0.5, 1.8], [2.52, 0.18, 1], [3.01, 0.22, 0.9], [4.1, 0.12, 0.6], [5.4, 0.06, 0.35]].map(([k, a, t]) => ({ f: f * k, a, t }))); burst(x, r, { len: 0.008, a: 0.5, type: 'bp', f: 2000, q: 0.7 }); return x; } },
  laugh: { n: 2, gain: 0.5, gap: 0.8, voices: 1, pv: 0.04, prio: 3, bus: 'reward', duck: [0.6, 1.4], render: (r, v) => {
    const N = 6, n = Math.round(1.75 * SR), s = new Float32Array(n), h = new Float32Array(n); let t0 = 0.02;
    for (let k = 0; k < N; k++) {
      const d = (k === 0 ? 0.24 : 0.15) * rv(r, 0.08), f0 = (128 - k * 6 + (k === 1 ? 22 : 0)) * (v ? 0.92 : 1), a = 1 - k * 0.1; let ph = 0;
      for (let i = 0, i0 = Math.round(t0 * SR), m = Math.round((d + 0.07) * SR); i < m && i0 + i < n; i++) {
        const t = i / SR, e = t < 0.045 ? 0 : Math.min(1, (t - 0.045) / 0.02) * Math.min(1, Math.max(0, (d + 0.06 - t) / 0.07));
        ph = (ph + (f0 * (1 + 0.16 * Math.exp(-Math.pow((t - 0.08) / 0.05, 2)) + (r() - 0.5) * 0.03)) / SR) % 1;
        s[i0 + i] += (Math.pow(1 - ph, 2.2) * 1.6 - 0.5) * e * a; h[i0 + i] += (r() * 2 - 1) * a * (t < 0.06 ? Math.min(1, t / 0.02) * 0.4 : 0.12 * e);
      }
      t0 += d + 0.085 * rv(r, 0.15);
    }
    for (let i = 0; i < n; i++) s[i] += h[i] * 0.5;
    const F = v ? 0.93 : 1;
    const x = voice(s, [[() => 640 * F, 5, 1], [() => 1060 * F, 7, 0.7], [() => 2350, 8, 0.28], [() => 3100, 8, 0.12], [() => 170, 1.5, 0.4]]);
    return drive(scale(x, 1.4 / peak(x)), 0.9);
  } },
  whoosh: { n: 3, gain: 0.42, gap: 0.08, voices: 2, pv: 0.1, bus: 'reward', render: (r) => { const x = noise(Math.round(0.75 * SR), r), g = (t: number) => Math.exp(-Math.pow((t - 0.3) / 0.16, 2)); sweep(x, t => 260 + 1700 * g(t), 1.5, 'bp'); for (let i = 0; i < x.length; i++) x[i] *= g(i / SR); return fade(x, 0.03, 0.1); } },
};

export function renderSfx(name: string, v: number): Sample {
  const d = SFX[name], x = d?.render ? d.render(rng(v * 71 + name.length * 131 + name.charCodeAt(0) * 7 + name.charCodeAt(2)), v) : buf(0.01);
  const p = peak(x);
  if (p > 0) scale(x, 0.95 / p);
  filt(x, 'hp', 28);
  return { ch: [fade(trim(x), 0.0002, 0)] };
}

/** Seamless beds for the rolling balls and the disc motor */
export function renderLoop(kind: string): Sample {
  const r = rng(kind.length * 7 + 3), L = (kind === 'motor' ? 2 : 4) * SR, pre = SR >> 1, per = noise(L, r), x = new Float32Array(L + pre);
  for (let i = 0; i < x.length; i++) x[i] = per[(i + L - pre) % L];
  if (kind === 'wood') {
    // rumble with the slightly lumpy texture of a steel ball on lacquered plywood
    let b = 0; for (let i = 0; i < x.length; i++) { b = b * 0.992 + x[i] * 0.09; x[i] = b + x[i] * 0.05; }
    filt(x, 'hp', 45); filt(x, 'peak', 165, 1.3, 6); filt(x, 'peak', 410, 1.6, 5); filt(x, 'peak', 980, 1.4, 4);
    for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] *= 1 + 0.22 * Math.sin(TAU * 11 * t) * Math.sin(TAU * 1.25 * t) + 0.13 * Math.sin(TAU * 27 * t); }
  } else if (kind === 'wire') {
    // two steel rails singing: narrow resonances over a hiss
    const y = new Float32Array(x.length);
    for (const [f, q, g] of [[330, 3, 0.8], [760, 5, 0.9], [1370, 7, 0.8], [2160, 8, 0.6], [3240, 9, 0.35], [4700, 9, 0.16]]) mix(y, filt(Float32Array.from(x), 'bp', f, q), g * Math.sqrt(q) * 0.4);
    mix(y, filt(Float32Array.from(x), 'bp', 1200, 0.4), 0.3);
    for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = y[i] * (1 + 0.3 * Math.sin(TAU * 18.5 * t) * Math.sin(TAU * 0.75 * t)); }
  } else {
    for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = x[i] * 0.05; for (const [k, a] of [[1, 0.5], [2, 0.8], [3, 0.2], [4, 0.3], [6, 0.12], [8, 0.07]]) x[i] += a * 0.25 * Math.sin(TAU * 50 * k * t + k * k) * (1 + 0.15 * Math.sin(TAU * 3 * t)); }
    filt(x, 'lp', 700);
  }
  const y = x.slice(pre); let e = 0; for (const v of y) e += v * v;
  return { ch: [scale(y, 0.16 / Math.sqrt(e / y.length))], loop: [0, L] };
}

/** Impulse responses: 'hall' for music, 'spring' for surf guitar, 'cab' for the wooden cabinet and the room around it */
export function renderIr(kind: string): Sample {
  const ch: Float32Array[] = [];
  for (let c = 0; c < 2; c++) {
    const r = rng(kind.length * 17 + c * 5 + 1);
    if (kind === 'hall') {
      const n = Math.round(2.1 * SR), x = noise(n, r); sweep(x, t => 800 + 6200 * Math.exp(-t / 0.45), 0.6);
      for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= Math.exp(-t * 3.3) * Math.min(1, Math.max(0, (t - 0.012) / 0.03)); }
      for (let k = 0; k < 9; k++) x[Math.round((0.011 + r() * 0.06) * SR)] += (r() > 0.5 ? 1 : -1) * 0.8 * (1 - k * 0.07);
      ch.push(fade(filt(x, 'hp', 170), 0, 0.2));
    } else if (kind === 'spring') {
      // dispersive echoes: every trip through the spring smears into a downward chirp
      const n = Math.round(1.9 * SR), x = new Float32Array(n);
      for (const [T, g0] of [[0.033 + c * 0.0011, 1], [0.041 - c * 0.0013, 0.8]]) for (let k = 1; k < 30; k++) {
        const t0 = T * k, g = g0 * Math.exp(-t0 * 3.6) * (k % 2 ? 1 : -1), d = 0.006 + 0.0042 * k, m = Math.round(d * SR); let ph = 0;
        for (let i = 0, s = Math.round(t0 * SR); i < m && s + i < n; i++) { const u = i / m, f = 190 + 3300 * Math.pow(1 - u, 2.2); ph += f / SR; x[s + i] += (g * Math.sin(TAU * ph) * Math.sin(Math.PI * u)) / Math.sqrt(1 + k * 0.7); }
      }
      const z = noise(n, r); filt(z, 'bp', 1300, 0.6); for (let i = 0; i < n; i++) { const t = i / SR; x[i] += z[i] * 0.16 * Math.exp(-t * 3.8) * Math.min(1, t / 0.05); }
      ch.push(fade(filt(filt(x, 'hp', 220), 'lp', 3600), 0, 0.2));
    } else {
      const n = Math.round(0.62 * SR), x = noise(n, r); sweep(x, t => 700 + 4200 * Math.exp(-t / 0.05), 0.6);
      for (let i = 0; i < n; i++) { const t = i / SR; x[i] *= (0.9 * Math.exp(-t / 0.028) + 0.16 * Math.exp(-t / 0.11)) * Math.min(1, t / 0.002); }
      modal(x, [112, 178, 263, 391, 520].map((f, i) => ({ f: f * (1 + c * 0.03), a: 0.13 / (1 + i * 0.4), t: 0.2 - i * 0.02 })));
      ch.push(fade(filt(x, 'hp', 60), 0, 0.1));
    }
  }
  let e = 0; for (const x of ch) for (const v of x) e += v * v;
  const g = 1 / Math.sqrt(e / 2); for (const x of ch) scale(x, g);
  return { ch };
}
