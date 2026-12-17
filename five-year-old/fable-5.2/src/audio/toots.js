// Who farts how. Turns (voice, size, food) into a score of blows for fart.js.
// Pure: every random choice comes from opts.rng.

import { clamp, dice, lerp, mtof, snapPenta } from './dsp.js';

export const VOICES = [
  'poppy', 'tuba', 'squeak', 'pickle', 'duchess', 'rocket',
  'sun', 'cloud', 'tree', 'snail', 'frog', 'flower', 'hill', 'castle', 'moon', 'duck', 'butterfly', 'button', 'sleepy',
];
export const FOODS = ['strawberry', 'chilli', 'lolly', 'lemon', 'cheese', 'cake', 'blueberry', 'mushroom', 'popcorn'];

// ------------------------------------------------------------------ the lips of each voice

const T = {
  poppy: { gate: 0.5, oq: 0.42, skew: 0.7, hard: 0.95, air: 0.22, jit: 0.016, walk: 0.008, shim: 0.12, sub: 0.14, rat: 0.12, ratio: 1.51, lp: 4300, drive: 1.7, plos: 0.6,
    form: [[330, 390, 3.5, 1], [820, 940, 4.5, 0.95], [1650, 1750, 5, 0.5]], flut: [26, 0.24] },
  tuba: { gate: 0.6, oq: 0.42, skew: 0.68, hard: 0.95, air: 0.25, jit: 0.018, walk: 0.008, shim: 0.14, sub: 0.2, rat: 0.28, ratio: 1.5, lp: 2700, drive: 1.55, plos: 0.45,
    form: [[160, 150, 2.5, 0.45], [340, 310, 3, 1.1], [660, 620, 4, 1], [1200, 1150, 5, 0.6]], vib: [4.6, 0.012] },
  squeak: { gate: 0.3, oq: 0.5, skew: 0.55, hard: 0.4, air: 0.2, jit: 0.012, walk: 0.012, shim: 0.14, sub: 0.3, lp: 3600, drive: 1.3, plos: 0.25,
    form: [[700, 900, 3, 0.8], [1350, 1700, 4, 0.8], [2500, 2700, 5, 0.35]], flut: [34, 0.45], vib: [8.5, 0.02] },
  pickle: { gate: 0.6, oq: 0.5, skew: 0.62, hard: 0.85, air: 0.5, jit: 0.055, walk: 0.02, shim: 0.4, sub: 0.35, rat: 0.35, ratio: 0.71, wet: 1, drop: 0.12, wob: [11, 0.26, 0.75], lp: 2700, drive: 1.7, plos: 0.8,
    form: [[260, 340, 3, 0.8], [590, 450, 4, 1.1], [1020, 1300, 5, 0.75]] },
  duchess: { oq: 0.3, skew: 0.6, hard: 0.75, air: 0.12, jit: 0.01, walk: 0.006, shim: 0.1, sub: 0.1, lp: 3300, drive: 1.3, plos: 0.4,
    form: [[480, 560, 4, 1], [1150, 1300, 6, 0.7], [2100, 2200, 6, 0.3]] },
  rocket: { gate: 0.55, oq: 0.42, skew: 0.7, hard: 0.95, air: 0.35, jit: 0.03, walk: 0.012, shim: 0.2, sub: 0.25, rat: 0.2, ratio: 1.33, lp: 3000, drive: 2, plos: 0.75,
    form: [[220, 250, 3, 0.7], [480, 570, 4, 1.2], [1100, 1200, 5, 0.8]] },
  sun: { gate: 0.35, oq: 0.46, skew: 0.72, hard: 0.9, air: 0.3, jit: 0.01, walk: 0.006, shim: 0.1, sub: 0.08, rat: 0.1, ratio: 1.5, lp: 4200, drive: 1.6, plos: 0.2,
    form: [[300, 420, 2.5, 1], [760, 1050, 3.5, 0.9], [1500, 2100, 4, 0.5]], vib: [5.2, 0.012] },
  cloud: { gate: 0.35, oq: 0.7, skew: 0.55, hard: 0.25, air: 1.5, leak: 0.1, jit: 0.07, walk: 0.02, shim: 0.4, sub: 0.2, wob: [6, 0.12, 0.6], lp: 1900, drive: 1.2, plos: 0.2,
    form: [[160, 140, 2, 0.3], [400, 320, 2, 1], [820, 640, 2, 1.4]], dry: 0.12 },
  tree: { oq: 0.14, skew: 0.5, hard: 0.95, air: 0.08, jit: 0.05, walk: 0.03, shim: 0.3, sub: 0.2, lp: 3200, drive: 1.4, plos: 0.15,
    form: [[310, 350, 9, 1], [760, 860, 11, 1], [1450, 1600, 12, 0.7], [2300, 2300, 10, 0.25]] },
  snail: { oq: 0.4, skew: 0.6, hard: 0.6, air: 0.1, jit: 0.008, walk: 0.004, shim: 0.1, lp: 3200, drive: 1.3, plos: 0.2,
    form: [[700, 800, 4, 1], [1500, 1700, 5, 0.6]] },
  frog: { oq: 0.3, skew: 0.6, hard: 0.95, air: 0.15, jit: 0.02, walk: 0.01, shim: 0.15, sub: 0.3, lp: 3000, drive: 1.8, plos: 0.5,
    form: [[330, 620, 5, 1], [820, 1300, 6, 0.95], [1900, 2200, 6, 0.35]], flut: [31, 0.75] },
  flower: { gate: 0.3, oq: 0.46, skew: 0.6, hard: 0.6, air: 0.14, jit: 0.006, walk: 0.003, shim: 0.1, sub: 0.18, lp: 3400, drive: 1.2, plos: 0.3,
    form: [[520, 600, 3, 1], [1150, 1250, 4, 0.7], [2100, 2100, 4, 0.25]], flut: [30, 0.22] },
  hill: { gate: 0.6, oq: 0.6, skew: 0.7, hard: 0.95, air: 0.9, leak: 0.03, jit: 0.07, walk: 0.02, shim: 0.35, sub: 0.3, rat: 0.5, ratio: 1.41, wob: [5, 0.1, 0.45], lp: 1700, drive: 2.1, plos: 0.6,
    form: [[120, 105, 2, 0.5], [260, 220, 2.5, 1], [500, 420, 3, 1.1], [950, 800, 4, 0.7]] },
  castle: { gate: 0.4, oq: 0.4, skew: 0.72, hard: 0.95, air: 0.12, jit: 0.009, walk: 0.005, shim: 0.1, sub: 0.1, rat: 0.06, ratio: 1.5, lp: 4400, drive: 1.6, plos: 0.5,
    form: [[420, 460, 3, 1], [980, 1050, 4, 0.9], [1900, 2000, 5, 0.45]], flut: [25, 0.12] },
  moon: { gate: 0.2, oq: 0.66, skew: 0.5, hard: 0.15, air: 0.45, leak: 0.02, jit: 0.014, walk: 0.008, shim: 0.12, sub: 0.18, lp: 1600, drive: 1.1, plos: 0.06, dry: 0.12,
    form: [[230, 250, 2, 0.5], [450, 500, 2.5, 1.2], [850, 900, 3, 1.1]], vib: [3.4, 0.016], flut: [19, 0.22] },
  duck: { gate: 0.35, oq: 0.2, skew: 0.5, hard: 0.95, air: 0.1, jit: 0.018, walk: 0.008, shim: 0.14, sub: 0.28, lp: 4200, drive: 1.9, plos: 0.35,
    form: [[620, 520, 5, 0.6], [1150, 900, 5, 1], [2300, 2000, 6, 0.5]], flut: [38, 0.2] },
  butterfly: { gate: 0.2, oq: 0.5, skew: 0.5, hard: 0.3, air: 0.12, jit: 0.008, walk: 0.004, shim: 0.08, sub: 0.15, lp: 4000, drive: 1.1, plos: 0.12,
    form: [[1100, 1300, 3, 1], [2200, 2400, 4, 0.4]] },
  button: { oq: 0.42, skew: 0.72, hard: 0.95, air: 0.2, jit: 0.012, walk: 0.006, shim: 0.12, sub: 0.16, rat: 0.1, ratio: 1.5, lp: 4000, drive: 1.8, plos: 0.7,
    form: [[310, 350, 3, 1], [760, 820, 4, 0.95], [1600, 1650, 5, 0.45]], flut: [24, 0.18] },
  sleepy: { gate: 0.3, oq: 0.62, skew: 0.58, hard: 0.5, air: 0.35, leak: 0.01, jit: 0.04, walk: 0.016, shim: 0.25, sub: 0.3, lp: 1250, dry: 0.12, drive: 1.3, plos: 0.12, wob: [5, 0.08, 0.35],
    form: [[240, 220, 2.5, 0.35], [460, 420, 3, 1.2], [800, 720, 3, 1.1]] },
};

// register: middle midi note at a small size and at a colossal one
const REG = {
  poppy: [58, 45], tuba: [43, 32], squeak: [79, 70], pickle: [48, 38], duchess: [67, 45], rocket: [50, 41],
  sun: [52, 43], cloud: [43, 33], tree: [52, 43], snail: [81, 34], frog: [50, 43], flower: [74, 62], hill: [33, 26],
  castle: [60, 52], moon: [55, 46], duck: [62, 55], butterfly: [86, 81], button: [55, 48], sleepy: [50, 41],
};
// loudness, in dB relative to the house level
const LVL = {
  poppy: 0, tuba: 0.5, squeak: -2.5, pickle: 0, duchess: -1, rocket: 0.8, sun: 0.3, cloud: -0.5, tree: -1.5, snail: -2,
  frog: -1, flower: -4, hill: 1, castle: 0, moon: -5, duck: -2, butterfly: -9, button: 1, sleepy: -5,
};
const STRETCH = { tuba: 1.25, squeak: 0.75, pickle: 1.35, duck: 0.8, moon: 1.3, cloud: 1.2, hill: 1.25, flower: 0.5, sleepy: 1.15, frog: 0.85 };

const semi = (n) => Math.pow(2, n / 12);
const scale = (pts, hz) => pts.map(([u, m]) => [u, m * hz]);

// pitch shapes as multiples of the centre note
const SHAPES = {
  parp: () => [[0, 0.72], [0.1, 1.03], [0.2, 1], [0.75, 0.98], [1, 0.8]],
  fall: (R) => [[0, 0.9], [0.08, 1.12], [0.5, 0.95], [1, R.r(0.45, 0.62)]],
  rise: (R) => [[0, 0.85], [0.15, 0.96], [0.6, 1.04], [1, R.r(1.6, 2.3)]],
  ask: () => [[0, 1.04], [0.45, 0.88], [0.7, 0.95], [1, 1.5]],
  bow: () => [[0, 0.7], [0.25, 1.05], [0.5, 1.22], [0.8, 0.95], [1, 0.62]],
  dive: (R) => [[0, 1.5], [0.18, 1.2], [0.6, 0.94], [1, R.r(0.5, 0.7)]],
  yodel: (R) => { const a = R.r(0.28, 0.45), b = a + R.r(0.12, 0.25); return [[0, 0.9], [0.1, 1], [a, 1], [a + 0.015, 1.5], [b, 1.5], [b + 0.02, 1], [1, 0.8]]; },
  loopy: (R) => { const p = [[0, 0.9]]; const n = R.i(3, 6); for (let i = 1; i <= n; i++) p.push([i / (n + 1), i & 1 ? R.r(1.1, 1.45) : R.r(0.65, 0.92)]); p.push([1, 0.7]); return p; },
};

/** Collects parts and the animation bursts that go with them. */
class Score {
  constructor(R, base) { this.R = R; this.base = base; this.parts = []; this.bursts = []; this.t = 0; }
  /** add one blow at time t; quiet=true keeps it out of the animation bursts */
  blow(t, len, amp, f, over, quiet) {
    this.parts.push({ ...this.base, t, len, amp, f, seed: this.R.seed(), ...over });
    if (!quiet) this.bursts.push({ t, len, amp: Math.min(1, amp) });
    this.t = Math.max(this.t, t + len);
  }
  extra(k, o, counts) {
    const q = { k, seed: this.R.seed(), ...o };
    this.parts.push(q);
    if (counts) { this.bursts.push({ t: q.t, len: q.len, amp: counts }); this.t = Math.max(this.t, q.t + q.len); }
  }
  pip(t, hz, amp = 0.6, over) {
    const R = this.R, len = R.r(0.045, 0.08);
    this.blow(t, len, amp, [[0, hz * 0.9], [0.4, hz * 1.05], [1, hz * R.r(1.1, 1.5)]], { atk: 0.004, rel: 0.02, flut: null, wob: null, wet: 0, drop: 0, rat: 0, jit: 0.008, ...over });
  }
  /** p..p.p  — single tired flaps, further and further apart */
  flaps(t, hz, n, amp = 0.6, over) {
    const R = this.R;
    let gap = R.r(0.045, 0.07);
    for (let i = 0; i < n; i++) {
      const len = R.r(0.028, 0.05);
      this.blow(t, len, amp * (1 - (0.6 * i) / n), [[0, hz], [1, hz * 0.8]], { atk: 0.003, rel: 0.02, flut: null, wob: null, rat: 0, plos: 0.5, ...over });
      t += len + gap;
      gap *= R.r(1.2, 1.6);
    }
    return t;
  }
}

/**
 * A three second fart on one note is a drone, not a joke. Long ones get a plot: they hold,
 * surge, choke, flip, slide down the stairs... Returns {f, env} with f in multiples of the note.
 */
function drama(R, dur) {
  const f = [[0, 0.75], [0.04, 1.03]], env = [[0, 0.9], [0.04, 1]];
  const n = clamp(Math.round(dur / R.r(0.45, 0.7)), 2, 6), w = [];
  let sum = 0;
  for (let i = 0; i < n; i++) { w.push(R.r(0.6, 1.5)); sum += w[i]; }
  let u = 0.06, base = 1, prev = '';
  for (let i = 0; i < n; i++) {
    const len = (0.9 * w[i]) / sum, end = u + len, last = i === n - 1;
    let ev = R.pick(['hold', 'surge', 'choke', 'flip', 'stairs', 'sag', 'wobble']);
    if (ev === prev || (last && ev === 'choke')) ev = 'surge';
    prev = ev;
    const at = (k, m, a) => { f.push([u + len * k, base * m]); env.push([u + len * k, a]); };
    if (ev === 'hold') { at(0.1, 1, 0.9); at(0.9, 0.98, 0.8); }
    else if (ev === 'surge') { const top = R.r(1.35, 1.75); at(0.2, 0.9, 0.55); at(0.65, top, 1.1); at(0.95, 1.05, 0.95); }
    else if (ev === 'choke') { at(0.2, 0.9, 0.85); at(0.42, 0.3, 0.4); at(0.7, 0.22, 0.3); at(0.8, 1.15, 1.05); at(0.95, 1, 0.95); } // nearly out. no!
    else if (ev === 'flip') { const k = R.pick([1.5, 2, 1.782]); at(0.3, 1, 1); at(0.32, k, 0.65); at(0.58, k * 1.04, 0.7); at(0.6, 0.97, 1); at(0.95, 1, 0.9); }
    else if (ev === 'stairs') { const s = [1.335, 1.122, 1, 0.84]; s.forEach((m, j) => { at(j / 4 + 0.02, m, 1); at(j / 4 + 0.2, m, 0.85); at(j / 4 + 0.235, m * 0.9, 0.35); }); }
    else if (ev === 'sag') { at(0.1, 1, 1); at(0.9, 0.68, 0.5); base *= 0.84; }
    else for (let j = 1; j <= 6; j++) at(j / 7, j & 1 ? 1.25 : 0.8, j & 1 ? 1 : 0.5);
    u = end;
  }
  f.push([1, base * R.pick([0.55, 0.8, 1.4])]); env.push([1, 0.5]);
  return { f, env };
}

/** A long blow plus a comic ending. Shared by the fleshier voices. */
function parp(S, t, dur, hz, size, { shapes, ends, amp = 1, over = {}, pipHz = 420 }) {
  const R = S.R, end = dur < 0.28 ? 'plain' : R.pick(ends), plot = dur > 1.05 ? drama(R, dur) : null;
  const f = scale(plot ? plot.f : SHAPES[R.pick(shapes)](R), hz);
  const env = plot ? plot.env : [[0, 0.85], [0.12, 1], [0.5, R.r(0.65, 0.95)], [0.8, R.r(0.75, 1)], [1, 0.6]];
  const body = (u) => env.map(([a, v]) => [a * u, v]);
  const last = f[f.length - 1][1];
  if (end === 'plain') S.blow(t, dur, amp, f, { env, rel: Math.min(0.06, dur * 0.4), ...over });
  else if (end === 'tail') {
    // the lips tire: pitch sinks until you hear single flaps
    const g = f.slice(0, -1).map(([u, v]) => [u * 0.82, v]);
    g.push([0.84, last], [1, 24]);
    S.blow(t, dur, amp, g, { env: [...body(0.8), [0.86, 0.6], [1, 0.4]], rel: 0.05, ...over });
    S.flaps(t + dur + 0.05, Math.max(70, last * 0.7), R.i(1, 2 + Math.round(size * 2)), 0.5, over);
  } else if (end === 'squeal') {
    const k = R.r(2, 3.1), g = f.slice(0, -1).map(([u, v]) => [u * 0.78, v]);
    g.push([0.8, last], [0.93, last * k * 0.8], [1, last * k]);
    S.blow(t, dur, amp, g, { env: [...body(0.76), [0.85, 0.55], [1, 0.28]], rel: 0.04, ...over });
  } else if (end === 'pip') {
    S.blow(t, dur, amp, f, { env, rel: 0.022, ...over });
    S.pip(t + dur + R.r(0.2, 0.3 + size * 0.25), pipHz * R.r(0.85, 1.25), 0.5);
  } else if (end === 'hiss') {
    S.blow(t, dur * 0.82, amp, f, { env, rel: 0.1, ...over });
    S.extra('puff', { t: t + dur * 0.7, len: dur * 0.3 + 0.16, f: [[0, 900], [1, 1900]], q: 1.2, amp: 0.17, env: [[0, 0], [0.25, 1], [1, 0]], lp: 4500 });
    S.t = Math.max(S.t, t + dur);
  } else if (end === 'blub') {
    S.blow(t, dur, amp, f, { env, rel: 0.05, ...over });
    let q = t + dur + 0.04;
    for (let i = R.i(2, 3); i > 0; i--) {
      const b = R.r(170, 420);
      S.extra('blip', { t: q, f: b, up: R.r(1.5, 2.4), len: R.r(0.05, 0.09), amp: R.r(0.28, 0.45), dec: 3 }, 0.4);
      q += R.r(0.07, 0.16);
    }
  } else if (end === 'again') {
    // thinks it is finished. it is not.
    const a = dur * 0.62;
    S.blow(t, a, amp, f, { env, rel: 0.025, ...over });
    const g = R.r(0.1, 0.2);
    S.blow(t + a + g, Math.max(0.12, dur * 0.38 - g * 0.5), amp * 0.85, scale(SHAPES.parp(R), hz * semi(R.pick([-5, -3, 4, 7]))), { rel: 0.05, ...over });
  }
}

// -------------------------------------------------------------------------- the characters

const V = {
  // cheerful brassy trumpet
  poppy(S, d, hz, z) {
    const R = S.R, o = { shapes: ['parp', 'bow', 'ask', 'yodel', 'parp', 'loopy'], ends: ['plain', 'tail', 'squeal', 'pip', 'again', 'hiss'] };
    const kind = z < 0.15 ? 'one' : R.pick(['one', 'pick', 'tata', 'one']);
    if (kind === 'one') parp(S, 0, d, hz, z, o);
    else if (kind === 'pick') { // pa-PAAARP
      const a = R.r(0.07, 0.11);
      S.blow(0, a, 0.75, [[0, hz * 0.7], [1, hz * 0.76]], { rel: 0.02 });
      parp(S, a + R.r(0.035, 0.06), d, hz, z, o);
    } else { // ta-ta-taaa, a little call
      const a = R.r(0.075, 0.1), m = R.pick([[0, 4], [0, 0], [-5, 0], [7, 4]]);
      S.blow(0, a, 0.8, [[0, hz * 0.93 * semi(m[0])], [0.4, hz * semi(m[0])], [1, hz * semi(m[0])]], { rel: 0.02 });
      S.blow(a + 0.035, a, 0.85, [[0, hz * 0.93 * semi(m[1])], [0.4, hz * semi(m[1])], [1, hz * semi(m[1])]], { rel: 0.02 });
      parp(S, 2 * a + 0.075, Math.max(0.16, d - 2 * a), hz, z, o);
    }
  },
  // huge, slow, dignified
  tuba(S, d, hz, z) {
    const R = S.R;
    if (z > 0.25 && R.chance(0.35)) { // oom . . PAAAH
      const a = d * R.r(0.24, 0.32);
      S.blow(0, a, 0.85, scale([[0, 0.85], [0.2, 1], [1, 0.96]], hz * 1.335), { atk: 0.02, rel: 0.05 });
      parp(S, a + 0.07, d * 0.75, hz, z, { shapes: ['parp', 'fall'], ends: ['tail', 'plain', 'pip'], over: { atk: 0.025 } });
    } else parp(S, 0, d, hz, z, { shapes: ['parp', 'parp', 'fall', 'bow'], ends: ['tail', 'tail', 'plain', 'pip', 'again'], over: { atk: 0.03, rel: 0.07 }, pipHz: 260 });
  },
  // baby: eeep?
  squeak(S, d, hz, z) {
    const R = S.R, n = z < 0.2 ? 1 : R.pick([1, 1, 2, 3]);
    let t = 0;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, len = last ? d * (n > 1 ? 0.7 : 1) : R.r(0.07, 0.13), h = hz * (last ? 1 : semi(R.pick([-4, -2, -5])));
      const f = last && len > 1 ? scale(drama(R, len).f.map(([u, v]) => [u, 1 + (v - 1) * 0.6]), h) : last && len > 0.2 ? scale(SHAPES[R.pick(['rise', 'ask', 'yodel', 'bow', 'loopy'])](R).map(([u, v]) => [u, 1 + (v - 1) * 0.55]), h) : scale([[0, 0.8], [0.5, 1.05], [1, 1.25]], h);
      S.blow(t, len, last ? 1 : 0.75, f, { atk: 0.012, rel: Math.min(0.05, len * 0.4), flut: [R.r(26, 44), last ? 0.5 : 0.3] });
      if (len > 0.25) S.blow(t, len, 0.3, f.map(([u, v]) => [u, v / 2]), { atk: 0.02, flut: [R.r(26, 40), 0.4] }, true); // the fart inside the squeak
      t += len + R.r(0.05, 0.1);
    }
    if (z > 0.3 && R.chance(0.5)) S.pip(t + R.r(0.08, 0.25), hz * semi(R.pick([5, 7, 12])), 0.5);
  },
  // long, wet, disgraceful
  pickle(S, d, hz, z) {
    const R = S.R;
    if (z < 0.2) { S.blow(0, d, 1, scale(SHAPES.loopy(R), hz)); S.extra('blip', { t: d + 0.02, f: R.r(200, 380), up: 2, len: 0.07, amp: 0.4, dec: 3 }, 0.4); return; }
    parp(S, 0, d, hz, z, { shapes: ['loopy', 'loopy', 'fall', 'dive', 'bow'], ends: ['blub', 'blub', 'tail', 'again', 'squeal', 'hiss'] });
    let t = R.r(0.05, 0.15);
    while (t < d) { S.extra('blip', { t, f: R.r(160, 520), up: R.r(1.4, 2.3), len: R.r(0.04, 0.09), amp: R.r(0.1, 0.28), dec: 3 }); t += R.r(0.07, 0.3); }
  },
  // holds it in. fails.
  duchess(S, d, hz, z) {
    const R = S.R, p = 523 * semi(R.pick([0, 2, -3, -5]));
    S.pip(0, p, 0.7);
    if (z < 0.3) { if (z > 0.15) S.pip(R.r(0.2, 0.3), p * semi(R.pick([2, 4])), 0.55); return; }
    let t = R.r(0.22, 0.34);
    S.pip(t, p * 1.12, 0.6);
    t += R.r(0.1, 0.14);
    S.pip(t, p * 1.19, 0.7);
    t += R.r(0.2, 0.3);
    if (z > 0.5) { // the strain
      const l = R.r(0.22, 0.4);
      S.blow(t, l, 0.42, [[0, p * 0.8], [0.6, p * 1.2], [1, p * 1.6]], { atk: 0.08, rel: 0.02, oq: 0.2, vib: [13, 0.05], flut: [30, 0.5] });
      t += l + R.r(0.09, 0.2);
    }
    const blast = Math.max(0.4, d * 0.72);
    S.base = { ...T.poppy, drive: 2.2, rat: 0.3, sub: 0.28, air: 0.4, jit: 0.028, plos: 1 };
    const h = lerp(150, 92, z);
    const plot = drama(R, blast);
    S.blow(t, blast, 1, scale(blast > 1.05 ? [[0, 1.5], ...plot.f.slice(1)] : [[0, 1.5], [0.06, 1.08], [0.4, 1], [0.6, 0.86], [0.75, 1.02], [1, 0.55]], h), { env: blast > 1.05 ? plot.env : [[0, 1], [0.1, 1], [0.6, 0.8], [1, 0.5]], rel: 0.09 });
    S.flaps(t + blast + 0.04, 95, R.i(1, 3), 0.45);
    S.base = T.duchess;
    S.pip(S.t + R.r(0.3, 0.42), p, 0.5); // pardon
  },
  // putt putt putt
  rocket(S, d, hz, z) {
    const R = S.R, mode = R.pick(['rev', 'rev', 'ride', 'stall']);
    let t = 0, i = 0;
    const r0 = R.r(7, 9), r1 = R.r(14, 19);
    while (t < d || i < 2) {
      const u = Math.min(1, t / d);
      const spd = mode === 'rev' ? lerp(r0, r1, Math.sin(Math.PI * Math.min(1, u * 1.15) * 0.6)) : mode === 'ride' ? lerp(11, 13, Math.sin(u * 9)) : lerp(r1, r0 * 0.7, u * u);
      const gap = 1 / spd, len = gap * R.r(0.55, 0.68);
      const h = hz * lerp(0.82, mode === 'stall' ? 0.7 : 1.4, u) * R.r(0.96, 1.04);
      S.blow(t, len, (i % 2 ? 0.82 : 1) * R.r(0.88, 1), [[0, h * 1.12], [0.3, h], [1, h * 0.7]], { atk: 0.004, rel: len * 0.5 });
      t += gap * (mode === 'stall' && u > 0.7 ? R.r(1, 1.7) : R.r(0.96, 1.04));
      i++;
    }
    if (z > 0.25 && R.chance(0.6)) { // backfire
      const b = R.r(0.1, 0.16);
      S.blow(t + R.r(0.1, 0.22), b, 1, [[0, hz * 1.7], [1, hz * 0.6]], { plos: 1.4, air: 0.7, rel: b * 0.7 });
    }
  },
  // hot golden brass whoosh
  sun(S, d, hz, z) {
    const R = S.R, L = d + 0.12, env = [[0, 0.3], [0.45, 1], [0.7, 0.9], [1, 0.4]];
    const f = [[0, 0.7], [0.3, 0.98], [0.55, 1], [0.85, 1], [1, 0.82]];
    S.blow(0, L, 1, scale(f, hz), { atk: L * 0.18, rel: L * 0.22, env });
    S.blow(0.02, L, 0.5, scale(f, hz * 1.4983), { atk: L * 0.25, rel: L * 0.25, env }, true);
    if (z > 0.2) S.blow(0.04, L * 0.96, 0.36, scale(f, hz * 2.52), { atk: L * 0.3, rel: L * 0.25, env, sub: 0 }, true);
    S.extra('puff', { t: 0, len: L + 0.25, f: [[0, 350], [0.45, 2100], [1, 500]], q: 1.1, amp: 0.22, env: [[0, 0], [0.4, 1], [0.6, 0.7], [1, 0]], lp: 5000 });
    const n = 2 + Math.round(z * 5);
    for (let i = 0; i < n; i++) S.extra('tone', { t: L * R.r(0.35, 0.95), len: 0.7, f: 1046.5 * semi(R.pick([0, 4, 7, 12, 14])), amp: 0.035, dec: 6, h: [[1, 1, 1], [2.76, 0.3, 2]] });
  },
  // soft thunder, mostly air
  cloud(S, d, hz, z) {
    const R = S.R;
    let t = 0;
    const n = z < 0.2 ? 1 : R.i(2, 3);
    for (let i = 0; i < n; i++) { // rolling
      const l = (d / n) * R.r(1.05, 1.5);
      S.blow(t, l, [1, 0.75, 0.55][i], scale([[0, 1.25], [0.2, 1], [1, 0.7]], hz * R.r(0.9, 1.12)), { atk: i ? l * 0.2 : 0.015, rel: l * 0.5 });
      t += (d / n) * R.r(0.8, 1);
    }
    S.extra('puff', { t: 0, len: d + 0.35, f: [[0, 760], [0.3, 460], [1, 260]], q: 0.8, amp: 0.5, env: [[0, 0], [0.06, 1], [0.5, 0.55], [1, 0]], flut: 0.35, flutR: 11, lp: 1400 });
    S.extra('puff', { t: d * 0.2, len: d * 0.9 + 0.3, f: [[0, 900], [1, 2100]], q: 0.9, amp: 0.07, env: [[0, 0], [0.5, 1], [1, 0]], lp: 3600 });
  },
  // creeeak — toot
  tree(S, d, hz, z) {
    const R = S.R, c = Math.max(0.14, d * R.r(0.45, 0.6)), up = R.chance(0.6);
    const k = up ? [[0, 22], [0.4, 38], [0.8, 74], [1, 118]] : [[0, 105], [0.5, 52], [1, 24]];
    S.blow(0, c, 0.8, k, { atk: 0.02, rel: 0.03, vib: [R.r(3, 6), 0.12] });
    const t = c + R.r(0.03, 0.1);
    S.base = { ...T.tree, oq: 0.36, air: 0.25, jit: 0.022, sub: 0.2, drive: 1.7, form: [[330, 360, 5, 1], [780, 820, 8, 1], [1500, 1550, 9, 0.5]] };
    parp(S, t, Math.max(0.12, d - c), hz, z, { shapes: ['parp', 'ask', 'fall'], ends: ['plain', 'tail', 'pip'] });
    if (z > 0.4) S.extra('puff', { t: t + 0.05, len: 0.6, f: [[0, 3000], [1, 2200]], q: 0.8, amp: 0.06, env: [[0, 0], [0.2, 1], [1, 0]], flut: 0.8, flutR: 17, lp: 5000 }); // leaves
  },
  // either nothing at all or a lighthouse
  snail(S, d, hz, z) {
    const R = S.R;
    if (z <= 0.8) {
      S.pip(0, hz * R.r(0.95, 1.1), 0.8);
      if (R.chance(0.25)) S.pip(R.r(0.3, 0.5), hz * 1.33, 0.4);
      return;
    }
    S.pip(0, 880, 0.35);
    S.base = { ...T.tuba, jit: 0.008, sub: 0.12, rat: 0.4, ratio: 1.006, lp: 2300, drive: 2.2, flut: null, vib: null, air: 0.15 };
    const t = R.r(0.4, 0.5), L = R.r(2, 2.5), h = 65.4;
    const f = [[0, 0.86], [0.05, 1], [0.94, 1], [1, 0.84]];
    S.blow(t, L, 1, scale(f, h), { atk: 0.06, rel: 0.1 });
    S.blow(t, L, 0.5, scale(f, h * 1.498), { atk: 0.09, rel: 0.1 }, true);
    S.blow(t + L + 0.1, 0.34, 0.85, scale([[0, 0.95], [1, 0.8]], h * 0.75), { atk: 0.02, rel: 0.12 });
    S.base = T.snail;
    S.pip(S.t + 0.35, 1046, 0.35);
  },
  // rib-BIT
  frog(S, d, hz, z) {
    const R = S.R, n = z < 0.2 ? 1 : z < 0.6 ? R.i(1, 2) : R.i(2, 4);
    let t = 0;
    for (let i = 0; i < n; i++) {
      const h = hz * (i & 1 ? 1.12 : 1) * R.r(0.97, 1.03), a = R.r(0.09, 0.13), b = R.r(0.1, 0.17);
      S.blow(t, a, 0.75, [[0, h], [1, h * 0.92]], { rel: 0.03, form: [[300, 380, 5, 1], [700, 800, 6, 0.9], [1800, 1900, 6, 0.3]] });
      S.blow(t + a + 0.035, b, 1, [[0, h * 1.25], [0.6, h * 1.65], [1, h * 1.9]], { rel: 0.03 });
      t += a + b + R.r(0.1, 0.17);
    }
    if (z > 0.3) parp(S, t - 0.02, Math.max(0.2, d - t * 0.5), hz * 0.8, z, { shapes: ['loopy', 'fall', 'bow'], ends: ['plain', 'tail', 'blub', 'pip'], over: { flut: [R.r(19, 26), 0.6], form: T.frog.form.map(([a, b, q, g]) => [b, a, q, g]) } });
  },
  // a tiny note
  flower(S, d, hz, z) {
    const R = S.R;
    S.blow(0, clamp(d, 0.13, 0.5), 1, scale([[0, 0.92], [0.15, 1.005], [0.7, 1], [1, 1.03]], hz), { atk: 0.006, rel: 0.05 });
    S.extra('tone', { t: 0.005, len: 0.8, f: hz * 2, amp: 0.09, dec: 7, h: [[1, 1, 1], [3.01, 0.25, 2.2]] });
    if (z > 0.6) S.pip(0.5, hz * 1.5, 0.4);
  },
  // the ground itself
  hill(S, d, hz, z) {
    const R = S.R;
    S.extra('puff', { t: 0, len: d + 0.5, f: [[0, 90], [0.3, 170], [1, 80]], q: 0.8, amp: 0.9, env: [[0, 0], [0.12, 1], [0.6, 0.7], [1, 0]], flut: 0.4, flutR: 8, lp: 600 });
    parp(S, 0.04, d, hz * 1.3, z, { shapes: ['bow', 'fall', 'loopy'], ends: ['tail'], over: { atk: 0.05 } });
    S.blow(0.07, d * 0.9, 0.5, scale(SHAPES.loopy(R), hz * 2.6), { atk: 0.1, rel: 0.2, wet: 0.2 }, true);
    for (let i = Math.round(2 + z * 7), t = d * 0.7; i > 0; i--) { t += R.r(0.03, 0.14); S.extra('blip', { t, f: R.r(500, 1500), up: 0.7, len: 0.03, amp: R.r(0.03, 0.1), dec: 5 }); } // pebbles
  },
  // ta-ta-TAAAA
  castle(S, d, hz, z) {
    const R = S.R, root = 130.8, beat = lerp(0.1, 0.15, z);
    const tri = [0, 7, 12, 16];
    const chord = (t, l, amp, ms, o) => ms.forEach((m, i) => S.blow(t + i * 0.004, l, amp * [1, 0.7, 0.75, 0.6][i], scale([[0, 0.94], [0.12, 1.004], [0.85, 1], [1, 0.95]], root * semi(m) * (1 + (R.next() - 0.5) * 0.012)), { rel: 0.04, ...o }, i > 0));
    if (z < 0.15) { chord(0, 0.13, 1, [0, 7, 16]); return; }
    let t = 0;
    const lead = z > 0.6 ? [[0, 7, 12], [0, 7, 12], [0, 7, 12], [5, 9, 12], [7, 11, 14]] : [[0, 7, 12], [0, 7, 12]];
    lead.forEach((c, i) => { const l = i > 2 ? beat * 1.7 : beat * 0.8; chord(t, l, 0.8, c); t += i > 2 ? beat * 2 : beat * (i === 2 ? 1.25 : 1); });
    const L = Math.max(0.3, d - t * 0.5);
    if (L > 1) { // the herald shows off on top
      const line = R.pick([[19, 16, 19, 24], [16, 19, 24, 28], [24, 19, 24, 28], [19, 21, 23, 24]]);
      line.forEach((m, i) => S.blow(t + L * (0.22 + i * 0.13), i === 3 ? L * 0.36 : L * 0.1, 0.75, scale([[0, 0.93], [0.15, 1.004], [1, 0.99]], root * semi(m)), { rel: 0.04, vib: [6, 0.015] }, true));
    }
    chord(t, L, 1, tri, { vib: [5.5, 0.012], env: [[0, 1], [0.15, 0.75], [0.8, 1], [1, 0.7]], rel: 0.08 });
    if (R.chance(0.6)) S.pip(t + L + R.r(0.25, 0.4), 392, 0.45);
  },
  // sleepy glow
  moon(S, d, hz, z) {
    const R = S.R, L = d + 0.2;
    S.blow(0, L, 1, scale([[0, 0.92], [0.3, 1], [0.7, 0.99], [1, 0.8]], hz), { atk: Math.min(0.2, L * 0.25), rel: L * 0.45 });
    for (const [m, a] of [[12, 0.09], [19, 0.05], [24, 0.045]]) S.extra('tone', { t: 0.03, len: L + 0.6, f: hz * semi(m), amp: a, atk: 0.16, dec: 1.6 / L });
    if (z > 0.35) S.extra('puff', { t: L * 0.55, len: L * 0.6 + 0.3, f: [[0, 700], [1, 380]], q: 1, amp: 0.1, env: [[0, 0], [0.35, 1], [1, 0]], lp: 1600 });
  },
  // quaaack
  duck(S, d, hz, z) {
    const R = S.R, n = Math.max(1, Math.round(d / 0.2 * R.r(0.6, 0.9)));
    let t = 0;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1 && n > 1, l = last ? R.r(0.22, 0.34) : R.r(0.1, 0.16), h = hz * R.r(0.95, 1.06) * (last ? 0.9 : 1 + 0.06 * (i & 1) + (0.4 * i) / Math.max(3, n));
      S.blow(t, l, last || n === 1 ? 1 : 0.85, [[0, h * 0.86], [0.18, h * 1.1], [1, h * (last ? 0.66 : 0.82)]], { atk: 0.008, rel: l * 0.4, env: [[0, 0.7], [0.2, 1], [1, 0.6]] });
      t += l + R.r(0.04, 0.09);
    }
    if (z > 0.45 && R.chance(0.6)) parp(S, t + 0.05, d * 0.4, hz * 0.62, z, { shapes: ['fall', 'loopy'], ends: ['plain', 'blub', 'squeal'], over: { sub: 0.35, form: T.poppy.form } });
  },
  butterfly(S, d, hz, z) {
    S.pip(0, hz, 1, { rel: 0.025 });
    if (z > 0.5) S.pip(0.14, hz * 1.12, 0.6);
  },
  // everybody at once
  button(S, d, hz, z) {
    const R = S.R, C = z > 0.5 ? [36, 43, 48, 52, 55] : [48, 52, 55, 60], FF = [41, 45, 48, 53, 57], GG = [43, 47, 50, 55, 59];
    const hit = (set, t, l, amp, last) => set.forEach((m, i) => {
      const h = mtof(m) * (1 + (R.next() - 0.5) * 0.014), long = last && l > 1;
      const f = long ? [[0, 0.8], [0.04, 1.01], [0.7, 1], [0.8, 1.03], [1, 0.5 - 0.03 * i]] : [[0, 0.8], [0.08, 1.01], [0.8, 1], [1, 0.78]]; // the big one collapses in a heap
      S.blow(t + i * 0.005, l * (1 - i * 0.02), amp * (i ? 0.6 : 1), scale(f, h), { env: long ? [[0, 1], [0.1, 0.6], [0.7, 1.05], [0.85, 0.9], [1, 0.4]] : [[0, 1], [0.15, 0.8], [0.75, 0.95], [1, 0.6]], rel: Math.min(0.08, l * 0.3), flut: [R.r(20, 28), long ? 0.3 : 0.16] }, i > 0);
    });
    const L = Math.max(0.18, d * 0.9);
    if (z > 0.65) { // brap! brap! BRAAAAAP
      hit(FF, 0, 0.17, 0.85); hit(GG, 0.27, 0.17, 0.9); hit(C, 0.56, L - 0.3, 1, true);
      S.flaps(S.t + 0.06, 80, R.i(2, 4), 0.5);
      if (R.chance(0.5)) S.pip(S.t + 0.35, 523, 0.45);
    } else if (z > 0.3 && R.chance(0.5)) { hit(C, 0, 0.09, 0.8); hit(C, 0.14, L, 1); } else hit(C, 0, L, 1);
  },
  // under the blanket
  sleepy(S, d, hz, z) {
    const R = S.R;
    parp(S, 0, d, hz, z, { shapes: ['fall', 'parp', 'bow'], ends: ['tail', 'plain', 'hiss'], over: { atk: Math.min(0.08, d * 0.25), rel: d * 0.25 } });
    if (z > 0.3) S.extra('puff', { t: S.t - 0.05, len: 0.55, f: [[0, 420], [1, 260]], q: 1, amp: 0.1, env: [[0, 0], [0.3, 1], [1, 0]], lp: 900 });
  },
};

// ------------------------------------------------------------------------------- the food

const F = {
  // a kiss, then a sweet whistling slide
  strawberry(S, d, hz, z) {
    const R = S.R, h = clamp(hz * 1.5, 150, 520), L = Math.max(0.16, d * 0.85);
    S.extra('blip', { t: 0, f: 700, up: 2.6, len: 0.05, amp: 0.5, dec: 3 }, 0.4);
    S.extra('puff', { t: 0.012, len: 0.05, f: [[0, 1800], [1, 3000]], q: 2, amp: 0.25 });
    const f = [[0, 0.85], [0.2, 1], [0.55, 1.05], [0.85, 1.75], [1, 2]];
    S.blow(0.085, L, 1, scale(f, h), { ...T.flower, oq: 0.45, hard: 0.5, sub: 0.28, flut: [R.r(27, 36), 0.4], atk: 0.015, rel: 0.06, env: [[0, 0.8], [0.2, 1], [0.7, 0.8], [1, 0.5]] });
    S.extra('tone', { t: 0.09, len: L, f: h * 3.4, f1: h * 8, glide: 1.8, amp: 0.085, dec: 0.4, atk: 0.04, vib: 0.018, vibR: 7 }); // whistle
    S.extra('puff', { t: 0.09, len: L, f: [[0, h * 3.4], [1, h * 8]], q: 6, amp: 0.05, env: [[0, 0], [0.2, 1], [0.8, 1], [1, 0]] });
    S.extra('tone', { t: 0.09 + L, len: 0.5, f: snapHz(h * 8), amp: 0.07, dec: 9 });
  },
  // tk . tk . FWOOOOAAAAR
  chilli(S, d, hz, z) {
    const R = S.R, L = Math.max(0.35, d);
    let t = 0;
    for (let i = z < 0.2 ? 1 : R.i(2, 3); i > 0; i--) {
      S.extra('puff', { t, len: 0.035, f: [[0, 2600], [1, 1400]], q: 1.4, amp: 0.4, env: [[0, 0], [0.05, 1], [1, 0]] }, 0.3);
      S.blow(t, 0.04, 0.4, [[0, hz * 1.2], [1, hz * 0.8]], { flut: null, wob: null, atk: 0.003, rel: 0.02 }, true);
      t += R.r(0.09, 0.15);
    }
    const env = [[0, 0.35], [0.12, 0.6], [0.65, 1], [0.85, 1], [1, 0.4]], f = [[0, 0.6], [0.15, 0.85], [0.6, 1.7], [0.85, 2.2], [1, 1.2]];
    const rough = { hard: 1, air: 0.9, rat: 0.5, ratio: 1.37, drive: 2.6, jit: 0.035, sub: 0.2, lp: 3600, wob: [17, 0.05, 0.25], flut: null, plos: 1, form: [[220, 480, 2.5, 1], [600, 1200, 3, 1], [1300, 2300, 4, 0.5]] };
    S.blow(t, L, 1, scale(f, hz), { ...rough, env, atk: 0.02, rel: L * 0.15 });
    S.blow(t + 0.02, L, 0.5, scale(f, hz * 1.02), { ...rough, env, atk: 0.1, rel: L * 0.2 }, true);
    S.extra('puff', { t, len: L + 0.3, f: [[0, 250], [0.1, 700], [0.7, 2100], [1, 400]], q: 0.8, amp: 0.4, env: [[0, 0], [0.04, 0.7], [0.2, 0.5], [0.7, 1], [1, 0]], lp: 4200, flut: 0.2, flutR: 23 });
    S.t = t + L;
    if (z > 0.2) S.flaps(t + L + 0.07, hz * 0.8, R.i(2, 4), 0.5, { drive: 2, air: 0.6 });
  },
  // b-b-b-brrrr, and ice
  lolly(S, d, hz, z) {
    const R = S.R, h = clamp(hz * 1.25, 80, 600);
    let t = 0, i = 0;
    const n = Math.max(3, Math.round(d * R.r(11, 14)));
    for (; i < n; i++) {
      const u = i / n, len = R.r(0.034, 0.048), g = h * (1 + 0.14 * Math.sin(u * 9) + 0.06 * (i & 1));
      S.blow(t, len, 0.75 + 0.25 * Math.sin(Math.PI * u), [[0, g * 1.05], [1, g * 0.92]], { flut: null, wob: null, wet: 0, atk: 0.004, rel: 0.016, oq: 0.36 });
      t += len + R.r(0.022, 0.034);
    }
    const ice = Math.max(3, Math.round(3 + d * 5));
    for (let k = 0; k < ice; k++) S.extra('tone', { t: (t * k) / ice + R.r(0, 0.05), len: 0.55, f: 2093 * semi(R.pick([-12, -8, -5, 0, 2, 4, 7, 12])), amp: R.r(0.05, 0.11), dec: 11, h: [[1, 1, 1], [2.41, 0.35, 1.8], [3.9, 0.15, 2.5]] });
    if (z > 0.3) S.blow(t + 0.06, 0.2, 0.7, [[0, h * 0.9], [1, h * 1.5]], { flut: [24, 0.8], rel: 0.06 });
  },
  // eeeeEEEK! quack quack quack
  lemon(S, d, hz, z) {
    const R = S.R, h = clamp(hz * 2, 230, 620), L = Math.max(0.14, d * 0.55);
    S.blow(0, L, 0.8, [[0, h * 0.8], [0.3, h * 0.95], [0.8, h * 1.5], [1, h * 1.9]], { ...T.squeak, oq: 0.22, hard: 0.6, air: 0.1, sub: 0.2, vib: [11, 0.03], flut: [41, 0.3], atk: 0.03, rel: 0.02, env: [[0, 0.5], [0.8, 1], [1, 0.8]] });
    const n = z < 0.15 ? 1 : R.i(3, 4 + Math.round(z * 3));
    let t = L + R.r(0.06, 0.12);
    const step = R.pick([[0, 0, 0, 0, 0, 0, 0], [12, 9, 7, 4, 2, 0, -3], [0, 4, 0, 4, 0, 4, 0]]);
    for (let i = 0; i < n; i++) {
      const q = clamp(hz * 1.4, 170, 420) * semi(step[i]), l = R.r(0.055, 0.085);
      S.blow(t, l, 0.9 - i * 0.06, [[0, q * 0.88], [0.25, q * 1.08], [1, q * 0.85]], { ...T.duck, rel: 0.03 });
      t += l + lerp(0.045, 0.09, i / n);
    }
  },
  // it has been waiting in the fridge for this
  cheese(S, d, hz, z) {
    const R = S.R, L = Math.min(2.75, Math.max(0.4, d * 1.35)), h = clamp(hz * 0.62, 38, 130);
    S.blow(0, L, 1, scale([[0, 1.12], [0.2, 1.06], [0.35, 0.94], [0.55, 1], [0.75, 0.84], [1, 0.7]], h), { gate: 0.6, hard: 0.8, oq: 0.55, air: 0.45, jit: 0.04, sub: 0.35, rat: 0.45, ratio: 1.43, wet: 0.75, wob: [R.r(5, 8), 0.1, 0.55], flut: null, lp: 1900, drive: 1.9, atk: 0.1, rel: 0.15, form: [[200, 160, 3, 0.6], [440, 330, 3.5, 1.1], [860, 680, 4, 0.9]] });
    let t = 0.1;
    while (t < L) { S.extra('blip', { t, f: R.r(120, 330), up: R.r(1.4, 2), len: R.r(0.06, 0.12), amp: R.r(0.15, 0.35), dec: 2.5 }); t += R.r(0.12, 0.4); }
    S.pip(L + lerp(0.2, 0.45, z), 784, 0.5, T.squeak); // who, me?
  },
  // party blower unrolls, pop!
  cake(S, d, hz, z) {
    const R = S.R, h = clamp(hz * 1.9, 180, 560), L = Math.max(0.2, d * 0.9);
    const kaz = { oq: 0.28, skew: 0.5, hard: 1, air: 0.18, jit: 0.007, walk: 0.004, sub: 0.12, rat: 0, wet: 0, wob: null, drop: 0, lp: 4200, drive: 1.8, plos: 0.15, flut: [R.r(44, 56), 0.5], form: [[520, 900, 3, 1], [1300, 1900, 4, 1], [2600, 2800, 5, 0.35]] };
    const toot = (t, l, k) => S.blow(t, l, 1, scale(l > 0.6 ? [[0, 0.55], [0.12, 0.97], [0.3, 1], [0.45, 1.06], [0.6, 0.98], [0.75, 1.08], [0.9, 1], [1, 0.45]] : [[0, 0.55], [0.22, 0.97], [0.35, 1], [0.8, 1.01], [0.9, 0.95], [1, 0.5]], h * k), { ...kaz, atk: 0.02, rel: 0.05, env: [[0, 0.7], [0.3, 1], [1, 0.7]] });
    if (L > 0.9) { toot(0, L * 0.2, 1); toot(L * 0.2 + 0.09, L * 0.2, 1.1225); toot(L * 0.4 + 0.18, L * 0.55, 1.26); } else toot(0, L, 1);
    if (z > 0.25) S.blow(S.t + 0.07, 0.16, 0.8, scale([[0, 0.7], [0.5, 1.12], [1, 1.12]], h), { ...kaz, rel: 0.03 });
    const t = S.t + 0.05;
    S.extra('blip', { t, f: 420, up: 2.2, len: 0.09, amp: 0.85, dec: 4 }, 0.8);
    S.extra('puff', { t, len: 0.12, f: [[0, 1500], [1, 900]], q: 0.8, amp: 0.45, env: [[0, 0], [0.04, 1], [1, 0]], lp: 5000 });
    for (let i = 0; i < 9; i++) S.extra('tone', { t: t + 0.05 + i * R.r(0.03, 0.06), len: 0.4, f: 1568 * semi(R.pick([0, 5, 9, 12, 17])), amp: 0.045, dec: 12 });
    S.extra('puff', { t: t + 0.05, len: 0.6, f: [[0, 5200], [1, 3800]], q: 1, amp: 0.05, env: [[0, 0], [0.1, 1], [1, 0]], flut: 0.8, flutR: 33 });
  },
  // let go of a balloon
  blueberry(S, d, hz, z) {
    const R = S.R, L = Math.max(0.4, d * 1.1), h = clamp(hz * 1.9, 130, 420), f = [[0, h * 1.3]];
    let u = 0, up = true;
    while (u < 0.82) { // loops get quicker and wilder
      u += lerp(0.17, 0.045, u) * R.r(0.8, 1.2) * Math.min(1.6, Math.max(0.7, 1.4 / L));
      f.push([Math.min(u, 0.84), h * (up ? R.r(1.35, 2.1) : R.r(0.55, 0.85))]);
      up = !up;
    }
    f.push([0.9, h * 0.6], [1, 40]);
    const fl = R.r(24, 31);
    S.blow(0, L, 1, f, { oq: 0.46, skew: 0.6, hard: 0.85, air: 0.75, leak: 0.05, jit: 0.035, walk: 0.02, shim: 0.3, sub: 0.35, rat: 0.3, ratio: 0.52, wet: 0, wob: [14, 0.06, 0.4], flut: [fl, 0.65], lp: 3700, drive: 1.6, plos: 0.8, form: [[380, 420, 2.5, 1], [900, 1000, 3, 0.9], [1900, 1700, 4, 0.45]], env: [[0, 1], [0.6, 0.95], [0.85, 0.7], [1, 0.35]], rel: 0.06 });
    S.extra('puff', { t: 0, len: L, f: f.map(([a, b]) => [a, clamp(b * 5, 500, 2600)]), q: 1.6, amp: 0.16, env: [[0, 0.6], [0.6, 1], [1, 0]], flut: 0.6, flutR: fl });
    S.flaps(L + 0.03, 110, R.i(2, 4), 0.5, { air: 0.9, sub: 0 });
  },
  // a giant, in slow motion
  mushroom(S, d, hz, z) {
    const R = S.R, L = Math.max(0.5, d * 1.15), h = clamp(hz * 0.3, 15, 30);
    S.blow(0, L, 1, scale([[0, 0.8], [0.15, 1.15], [0.6, 1], [1, 0.5]], h), { gate: 0.6, oq: 0.9, skew: 0.72, hard: 1, air: 1, jit: 0.03, shim: 0.2, sub: 0, rat: 0.25, ratio: 2.3, wet: 0.3, wob: null, flut: null, drop: 0, lp: 1900, drive: 2.4, plos: 1, atk: 0.01, rel: 0.1, form: [[110, 95, 2.5, 0.3], [250, 210, 3, 0.9], [490, 410, 3, 1.4], [950, 800, 4, 1.2]] });
    S.extra('tone', { t: 0, len: L * 0.9, f: h * 3, f1: h * 1.8, amp: 0.25, dec: 1.2, atk: 0.03 });
    S.extra('blip', { t: L + 0.14, f: 130, up: 2.4, len: 0.14, amp: 0.6, dec: 3 }, 0.5);
  },
  // pop . . pop . pop pop poppoppopPRRRRT
  popcorn(S, d, hz, z) {
    const R = S.R;
    let t = 0, gap = lerp(0.1, 0.2, z), i = 0;
    const end = Math.max(0.3, d);
    while (t < end) {
      const h = clamp(hz, 70, 420) * semi(R.pick([0, 3, 5, 7, 10, 12])), l = Math.min(R.r(0.03, 0.05), gap * 0.8);
      if (R.chance(0.45)) {
        S.extra('blip', { t, f: h * R.r(2, 3), up: R.r(1.6, 2.4), len: 0.045, amp: 0.75, dec: 4 }, 0.7);
        S.extra('puff', { t, len: 0.02, f: [[0, 2500], [1, 1500]], q: 1, amp: 0.25, env: [[0, 0], [0.1, 1], [1, 0]] });
      } else S.blow(t, l, R.r(0.75, 1), [[0, h * 1.2], [1, h * 0.8]], { atk: 0.003, rel: 0.015, flut: null, wob: null, plos: 1 });
      t += gap * R.r(0.8, 1.15);
      gap = Math.max(0.034, gap * (z > 0.5 ? 0.9 : 0.84));
      i++;
    }
    if (z > 0.2) {
      S.blow(t + 0.02, 0.1 + 0.25 * z, 1, [[0, hz * 1.5], [1, hz * 0.8]], { plos: 1 });
      S.extra('blip', { t: S.t + R.r(0.35, 0.5), f: 520, up: 2.2, len: 0.05, amp: 0.6, dec: 4 }, 0.5); // the last kernel
    }
  },
};
const snapHz = (hz) => mtof(snapPenta(69 + 12 * Math.log2(hz / 440)));

const HOUSE = 0.15; // loudness (see dsp.loudness) of a normal tap

/**
 * Compose a fart. Pure; deterministic given opts.rng.
 * size 0 = pip, ~0.35 = a tap, 1 = colossal.
 * Returns { voice, food, size, dur, bursts:[{t,len,amp}], parts, level, pitch }.
 */
export function planToot(voice, size, opts = {}) {
  const R = dice(opts.rng || Math.random);
  const v = T[voice] ? voice : 'poppy', food = F[opts.food] ? opts.food : null;
  const z = clamp(Number.isFinite(size) ? size : 0.35, 0, 1);
  const tap = z <= 0.35 ? lerp(0.12, 0.48, z / 0.35) : lerp(0.48, 2.75, Math.pow((z - 0.35) / 0.65, 1.35));
  let d = tap * (food ? 1 : STRETCH[v] || 1) * R.r(0.88, 1.15);
  d = Math.min(d, 3.1);
  const [hi, lo] = REG[v];
  // centre note: bigger is lower, always on the pentatonic so it sits in the music
  let m = snapPenta(lerp(hi, lo, Math.pow(z, 0.7)) + R.r(-3.5, 3.5));
  if (Number.isFinite(opts.midi)) m = opts.midi;
  const S = new Score(R, T[v]);
  (food ? F[food] : V[v])(S, d, mtof(m), z);

  const bursts = S.bursts.sort((a, b) => a.t - b.t).map((b) => ({ t: +b.t.toFixed(4), len: +b.len.toFixed(4), amp: +clamp(b.amp, 0.15, 1).toFixed(3) }));
  let dur = 0;
  for (const b of bursts) dur = Math.max(dur, b.t + b.len);
  const tiny = (v === 'snail' && z <= 0.8) ? -4 : 0;
  const db = (food ? LVL[v] * 0.4 : LVL[v] + tiny) + lerp(-4.5, 3.5, Math.pow(z, 0.6));
  return { voice: v, food, size: z, dur, bursts, parts: S.parts, level: HOUSE * Math.pow(10, db / 20), midi: m };
}

// ------------------------------------------------------------------- farts that sing a tune

const NOTE_OCT = { tuba: 43, pickle: 48, rocket: 48, hill: 36, cloud: 43, mushroom: 36, sleepy: 46, poppy: 50, duchess: 55, sun: 50, tree: 50, frog: 50, castle: 55, button: 50, moon: 50, duck: 58, snail: 67, squeak: 67, flower: 64, butterfly: 72 };

/**
 * One clearly pitched fart. The note is moved by whole octaves into the voice's own
 * register (so the pitch class is always exact and tuba stays a tuba).
 */
export function planNote(voice, midi, { dur = 0.4, rng } = {}) {
  const v = T[voice] ? voice : 'poppy', R = dice(rng || Math.random);
  let m = midi;
  const lo = NOTE_OCT[v];
  while (m < lo) m += 12;
  while (m >= lo + 12) m -= 12;
  const hz = mtof(m), base = T[v], S = new Score(R, base);
  const cap = (k, most) => Math.min(base[k] || 0, most);
  const tune = { jit: cap('jit', 0.011), walk: 0.0025, shim: cap('shim', 0.18), sub: cap('sub', 0.2), rat: cap('rat', 0.14), wet: cap('wet', 0.5), drop: 0, vib: null, wob: base.wet ? [9, 0.004, 0.3] : null };
  const scoop = R.r(0.86, 0.93);
  const sc = Math.min(0.2, 0.035 / dur);
  const f = scale([[0, scoop], [sc, 1], [0.9, 1], [1, 0.97]], hz);
  const env = [[0, 1], [0.15, 0.9], [0.6, 0.8], [1, 0.55]];
  if (v === 'rocket') {
    const n = Math.max(2, Math.round(dur * 13)), g = dur / n;
    for (let i = 0; i < n; i++) S.blow(i * g, g * 0.74, i % 2 ? 0.8 : 1, scale(i ? [[0, 1.01], [0.2, 1], [1, 1]] : [[0, scoop], [0.3, 1], [1, 1]], hz), { ...tune, atk: 0.004, rel: g * 0.3, plos: 0.5 });
  } else {
    S.blow(0, dur, 1, f, { ...tune, env, atk: Math.min(0.02, base.atk || 0.008), rel: Math.min(0.09, dur * 0.35), plos: Math.max(0.35, base.plos), flut: base.flut ? [base.flut[0], Math.min(0.35, base.flut[1])] : [26, 0.18] });
    if (v === 'pickle') S.extra('blip', { t: dur + 0.01, f: R.r(220, 380), up: 2, len: 0.06, amp: 0.3, dec: 3 });
    if (v === 'tuba') S.blow(0.01, dur * 0.95, 0.4, f.map(([u, x]) => [u, x / 2]), { ...tune, env, rel: 0.08 }, true);
  }
  return { voice: v, food: null, size: 0.35, dur, bursts: S.bursts, parts: S.parts, level: HOUSE * Math.pow(10, (LVL[v] * 0.5) / 20), midi: m };
}
