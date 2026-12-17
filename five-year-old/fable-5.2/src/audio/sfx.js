// Every one-shot that is not a fart. Each entry renders one variation from a dice `R`.
// Buffers are cached by index.js; `pitch` is applied there as a playback rate.

import { addBlip, addNoise, addTone, dcBlock, lerp, level, mtof, pluck, TAU } from './dsp.js';
import { finish, sing } from './voice.js';

export const SFX_SR = 32000;
const semi = (n) => Math.pow(2, n / 12);
const C5 = mtof(72), C6 = mtof(84), C7 = mtof(96);

const BELL = [[1, 1, 1], [2.0, 0.28, 1.4], [3.01, 0.22, 2], [5.4, 0.1, 3.4]];
const GLOCK = [[1, 1, 1], [2.756, 0.32, 2.2], [5.404, 0.12, 4]];
const ICE = [[1, 1, 1], [2.41, 0.3, 1.7], [4.2, 0.12, 2.6]];
export { BELL, GLOCK };

const make = (sec) => new Float32Array(Math.ceil(sec * SFX_SR));
const sr = SFX_SR;

/** finish with loudness target (RMS) */
const fin = (b, target, ceil) => finish(b, sr, target, ceil);

function popBody(b, t, f, amp, R) {
  addBlip(b, sr, { t, f: f * 0.62, up: 2.15, len: 0.07, amp, dec: 3.2 });
  addBlip(b, sr, { t: t + 0.004, f: f * 1.5, up: 1.7, len: 0.035, amp: amp * 0.35, dec: 4 });
  addTone(b, sr, { t: t + 0.012, len: 0.16, f: f * 1.33, amp: amp * 0.16, dec: 30 });
  addNoise(b, sr, { t, len: 0.009, f: [[0, 3800]], q: 0.8, amp: amp * 0.22, env: [[0, 0], [0.15, 1], [1, 0]], seed: R.seed() });
}

const giggle = (n, hz, vow, gap, drop, size) => function* (R) {
  const b = make(n * (gap + 0.02) + 0.22);
  let t = 0.01;
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1), h = hz * (1 + 0.16 * Math.sin(u * 3.1)) * lerp(1, drop, u) * R.r(0.97, 1.03), l = gap * R.r(0.66, 0.78);
    sing(b, sr, { t, len: 0.035, f: [[0, h]], vow: [[0, vow]], voiced: 0, breath: 0.5, amp: 0.35, size, seed: R.seed(), env: [[0, 0], [0.5, 1], [1, 0.5]] });
    sing(b, sr, { t: t + 0.022, len: l, f: [[0, h * 0.86], [0.25, h * 1.1], [1, h * 0.8]], vow: [[0, vow]], amp: 0.5 * lerp(1, 0.7, u), size, breath: 0.16, seed: R.seed(), env: [[0, 0], [0.12, 1], [0.5, 0.8], [1, 0]] });
    t += gap * lerp(1, 1.12, u);
    yield;
  }
  return fin(b, 0.1);
};

/** Long ones are generators that yield between layers, so they can be rendered in idle slices. */
export const RENDER = {
  pop(R) { const b = make(0.2); popBody(b, 0, C5 * R.r(0.995, 1.005), 0.8, R); return fin(b, 0.12, 0.7); },
  *bigpop(R) {
    const b = make(0.5);
    popBody(b, 0, C5 * 0.5, 0.9, R);
    addBlip(b, sr, { t: 0, f: 120, up: 0.5, len: 0.16, amp: 0.7, dec: 3 }); yield;
    addNoise(b, sr, { t: 0, len: 0.12, f: [[0, 1800], [1, 500]], q: 0.7, amp: 0.4, env: [[0, 0], [0.03, 1], [0.3, 0.3], [1, 0]], seed: R.seed() }); yield;
    for (let i = 0; i < 4; i++) popBody(b, 0.07 + i * 0.045 + R.r(0, 0.02), C5 * semi(R.pick([0, 4, 7, 12])), 0.16, R);
    return fin(b, 0.17);
  },
  boing(R) {
    const b = make(0.75), f = mtof(R.pick([48, 50, 52, 55])), N = b.length;
    let ph = 0, ph2 = 0;
    for (let i = 0; i < N; i++) { // a ruler twanged on a table: pitch wobbles around a rising centre
      const t = i / sr, u = i / N, w = Math.sin(TAU * (9 + 7 * u) * t) * 0.16 * Math.exp(-t * 4.5);
      const hz = f * (1 + 0.35 * u) * (1 + w);
      ph += (TAU * hz) / sr; ph2 += (TAU * hz * 2.02) / sr;
      const e = Math.min(1, t / 0.004) * Math.exp(-t * 5.5);
      b[i] = (Math.sin(ph + 1.6 * Math.exp(-t * 6) * Math.sin(ph2)) + 0.25 * Math.sin(ph2)) * e;
    }
    return fin(b, 0.12);
  },
  thud(R) {
    const b = make(0.32);
    addBlip(b, sr, { t: 0, f: R.r(140, 165), up: 0.42, len: 0.2, amp: 0.9, dec: 4 });
    addNoise(b, sr, { t: 0, len: 0.16, f: [[0, 420], [1, 180]], q: 0.8, amp: 0.7, env: [[0, 0], [0.05, 1], [0.3, 0.4], [1, 0]], lp: 900, seed: R.seed() });
    addNoise(b, sr, { t: 0.01, len: 0.25, f: [[0, 1600], [1, 900]], q: 0.7, amp: 0.05, env: [[0, 0], [0.1, 1], [1, 0]], seed: R.seed() });
    return fin(b, 0.1, 0.7);
  },
  *squish(R) {
    const b = make(0.34);
    addNoise(b, sr, { t: 0, len: 0.24, f: [[0, 500], [0.35, 1500], [1, 420]], q: 3, amp: 0.7, env: [[0, 0], [0.15, 1], [0.5, 0.5], [0.7, 0.8], [1, 0]], flut: 0.5, flutR: R.r(38, 52), seed: R.seed() }); yield;
    for (let i = 0; i < 5; i++) addBlip(b, sr, { t: 0.02 + i * R.r(0.028, 0.04), f: R.r(260, 720), up: R.r(1.3, 2), len: R.r(0.03, 0.05), amp: R.r(0.15, 0.35), dec: 3 });
    return fin(b, 0.1);
  },
  *chomp(R) {
    const b = make(0.5);
    for (let i = 0; i < 2; i++) {
      const t = i * 0.17;
      addNoise(b, sr, { t, len: 0.075, f: [[0, 2300], [1, 900]], q: 0.9, amp: 0.8, env: [[0, 0], [0.05, 1], [0.35, 0.35], [0.5, 0.7], [1, 0]], flut: 0.6, flutR: 95, seed: R.seed() }); yield;
      addBlip(b, sr, { t, f: 260, up: 0.5, len: 0.06, amp: 0.7, dec: 3 });
      sing(b, sr, { t: t + 0.05, len: 0.1, f: [[0, 420], [1, 360]], vow: [[0, 'm'], [0.4, 'a'], [1, 'm']], amp: 0.16, seed: R.seed() }); yield;
    }
    return fin(b, 0.12);
  },
  gulp(R) {
    const b = make(0.34);
    addBlip(b, sr, { t: 0, f: R.r(330, 390), up: 0.45, len: 0.09, amp: 0.8, dec: 1.6 });
    addBlip(b, sr, { t: 0.1, f: R.r(150, 180), up: 2.6, len: 0.1, amp: 0.9, dec: 2 });
    addNoise(b, sr, { t: 0.09, len: 0.05, f: [[0, 900]], q: 2, amp: 0.15, seed: R.seed() });
    return fin(b, 0.12);
  },
  *rumble(R) { // a tummy with opinions
    const L = R.r(0.9, 1.3), b = make(L + 0.15);
    let t = 0.02;
    while (t < L) {
      const u = t / L, f = lerp(95, 210, 0.5 + 0.5 * Math.sin(u * 7 + R.r(0, 1))), l = R.r(0.05, 0.12);
      addBlip(b, sr, { t, f, up: R.r(0.7, 1.7), len: l, amp: R.r(0.35, 0.8) * Math.sin(Math.PI * Math.min(1, u + 0.12)), dec: 2 });
      addBlip(b, sr, { t: t + 0.01, f: f * 2.7, up: R.r(0.8, 1.6), len: l * 0.7, amp: 0.2, dec: 2 });
      t += R.r(0.035, 0.085);
    }
    addNoise(b, sr, { t: 0, len: L, f: [[0, 160], [0.5, 320], [1, 180]], q: 2.5, amp: 0.4, env: [[0, 0], [0.3, 1], [1, 0]], flut: 0.6, flutR: 13, lp: 700, seed: R.seed() }); yield;
    return fin(b, 0.09);
  },
  hic(R) {
    const b = make(0.26), h = R.r(560, 680);
    sing(b, sr, { t: 0.01, len: 0.13, f: [[0, h * 0.75], [0.6, h * 1.5], [1, h * 1.7]], vow: [[0, 'i']], amp: 0.6, env: [[0, 0], [0.08, 1], [0.75, 0.9], [0.82, 0], [1, 0]], seed: R.seed() });
    addBlip(b, sr, { t: 0.125, f: 300, up: 0.6, len: 0.03, amp: 0.3 });
    return fin(b, 0.1);
  },
  giggle1: giggle(4, 720, 'i', 0.105, 0.86, 1.55),
  giggle2: giggle(6, 830, 'e', 0.082, 0.72, 1.65),
  giggle3: giggle(3, 600, 'uh', 0.135, 1.22, 1.45),
  giggle4: giggle(7, 920, 'i', 0.074, 1.12, 1.75),
  gasp(R) {
    const b = make(0.5);
    sing(b, sr, { t: 0, len: 0.34, f: [[0, 520], [1, 940]], vow: [[0, 'u'], [0.5, 'a']], voiced: 0.22, breath: 0.75, amp: 0.6, env: [[0, 0], [0.55, 0.8], [0.85, 1], [1, 0]], seed: R.seed() });
    return fin(b, 0.075);
  },
  *ooh(R) {
    const b = make(0.85), h = R.r(430, 520);
    for (const d of [1, 1.012]) { sing(b, sr, { t: 0, len: 0.75, f: [[0, h * d * 0.9], [0.3, h * d * 1.35], [1, h * d * 0.92]], vow: [[0, 'u']], amp: 0.4, env: [[0, 0], [0.25, 1], [0.6, 0.8], [1, 0]], vib: [5.5, 0.012], seed: R.seed() }); yield; }
    return fin(b, 0.085);
  },
  *aww(R) {
    const b = make(1), h = R.r(480, 560);
    for (const d of [1, 1.26]) { sing(b, sr, { t: 0, len: 0.9, f: [[0, h * d], [0.2, h * d * 1.12], [1, h * d * 0.72]], vow: [[0, 'a'], [0.5, 'aw'], [1, 'o']], amp: 0.4, env: [[0, 0], [0.15, 1], [0.6, 0.75], [1, 0]], vib: [5, 0.01], seed: R.seed() }); yield; }
    return fin(b, 0.085);
  },
  *yawn(R) {
    const b = make(1.9), h = R.r(390, 460);
    sing(b, sr, { t: 0, len: 0.6, f: [[0, h * 0.8], [1, h * 1.3]], vow: [[0, 'uh'], [1, 'a']], voiced: 0.12, breath: 0.6, amp: 0.4, env: [[0, 0], [0.7, 1], [1, 0.3]], seed: R.seed() }); yield;
    sing(b, sr, { t: 0.55, len: 1.25, f: [[0, h * 1.25], [0.2, h * 1.5], [1, h * 0.62]], vow: [[0, 'a'], [0.45, 'aw'], [0.8, 'o'], [1, 'u']], breath: 0.3, amp: 0.55, env: [[0, 0.1], [0.12, 1], [0.6, 0.6], [1, 0]], vib: [4, 0.015], seed: R.seed() }); yield;
    return fin(b, 0.08);
  },
  *snore(R) { // kkkrrrr . . . mimimi
    const b = make(2.1), h = R.r(82, 98);
    sing(b, sr, { t: 0, len: 0.85, f: [[0, h * 0.9], [0.7, h * 1.15], [1, h * 1.25]], vow: [[0, 'o'], [1, 'uh']], size: 1.2, breath: 0.5, amp: 0.6, env: [[0, 0], [0.4, 0.7], [0.85, 1], [1, 0]], growl: [23, 0.85], seed: R.seed() }); yield;
    addTone(b, sr, { t: 1.08, len: 0.85, f: 1046, f1: 660, amp: 0.13, atk: 0.1, dec: 1.6, vib: 0.03, vibR: 6 }); yield;
    addNoise(b, sr, { t: 1.05, len: 0.9, f: [[0, 1100], [1, 700]], q: 3, amp: 0.1, env: [[0, 0], [0.2, 1], [1, 0]], seed: R.seed() }); yield;
    return fin(b, 0.07);
  },
  whinny(R) {
    const b = make(1.05), h = R.r(880, 980);
    sing(b, sr, { t: 0, len: 0.95, f: [[0, h * 0.75], [0.1, h * 1.12], [0.4, h * 0.95], [1, h * 0.5]], vow: [[0, 'i'], [0.3, 'e'], [1, 'ae']], amp: 0.6, size: 1.5, breath: 0.25, env: [[0, 0], [0.07, 1], [0.6, 0.8], [1, 0]], vib: [12, 0.085], growl: [12, 0.6], seed: R.seed() });
    addNoise(b, sr, { t: 0.82, len: 0.2, f: [[0, 900], [1, 500]], q: 1.2, amp: 0.16, env: [[0, 0], [0.2, 1], [1, 0]], flut: 0.9, flutR: 27, seed: R.seed() });
    return fin(b, 0.1);
  },
  kiss(R) {
    const b = make(0.26);
    addNoise(b, sr, { t: 0, len: 0.09, f: [[0, 1500], [1, 2900]], q: 4, amp: 0.3, env: [[0, 0], [0.7, 1], [1, 0.2]], seed: R.seed() });
    addBlip(b, sr, { t: 0.085, f: 620, up: 2.7, len: 0.055, amp: 0.9, dec: 2.5 });
    addTone(b, sr, { t: 0.1, len: 0.15, f: C6 * 1.5, amp: 0.08, dec: 24 });
    return fin(b, 0.09);
  },
  *sneeze(R) {
    const b = make(1.15), h = R.r(560, 660);
    sing(b, sr, { t: 0, len: 0.17, f: [[0, h * 0.8], [1, h]], vow: [[0, 'a']], breath: 0.4, amp: 0.3, seed: R.seed() }); yield;
    sing(b, sr, { t: 0.27, len: 0.2, f: [[0, h * 0.9], [1, h * 1.3]], vow: [[0, 'a']], breath: 0.4, amp: 0.4, seed: R.seed() }); yield;
    addNoise(b, sr, { t: 0.58, len: 0.22, f: [[0, 3800], [0.4, 2600], [1, 1300]], q: 0.9, amp: 0.6, env: [[0, 0], [0.04, 1], [0.4, 0.6], [1, 0]], lp: 6000, seed: R.seed() }); yield;
    sing(b, sr, { t: 0.63, len: 0.26, f: [[0, h * 1.7], [1, h * 0.8]], vow: [[0, 'u']], breath: 0.3, amp: 0.7, env: [[0, 0], [0.06, 1], [0.4, 0.6], [1, 0]], seed: R.seed() }); yield;
    return fin(b, 0.11);
  },
  *sparkle(R) {
    const b = make(0.9), sc = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    let k = R.i(0, 3);
    for (let i = 0; i < 6; i++) { addTone(b, sr, { t: i * R.r(0.035, 0.055), len: 0.5, f: C6 * semi(sc[k]), amp: R.r(0.12, 0.25), dec: 9, h: ICE }); k = Math.min(8, k + R.i(0, 2)); yield; }
    return fin(b, 0.06);
  },
  *chime() {
    const b = make(1.5);
    addTone(b, sr, { len: 1.5, f: C5, amp: 0.5, dec: 3.6, h: BELL }); yield;
    addTone(b, sr, { len: 1.4, f: C5 * 1.003, amp: 0.2, dec: 3.2 }); yield;
    return fin(b, 0.1, 0.7);
  },
  *twinkle(R) {
    const b = make(1.3);
    const n = R.pick([[12, 19, 16], [7, 12, 16], [16, 14, 19], [9, 16, 21]]);
    n.forEach((m, i) => addTone(b, sr, { t: i * 0.085, len: 0.9, f: C5 * semi(m), amp: 0.3 - i * 0.04, dec: 5.5, h: GLOCK }));
    return fin(b, 0.065);
  },
  whoosh(R) {
    const L = R.r(0.42, 0.55), b = make(L + 0.05);
    addNoise(b, sr, { len: L, f: [[0, 320], [0.45, R.r(1300, 1900)], [1, 380]], q: 1.3, amp: 0.6, env: [[0, 0], [0.4, 1], [1, 0]], lp: 4200, seed: R.seed() });
    return fin(b, 0.08);
  },
  whistleUp() { return slide(C5 * 0.9, C6 * 1.34, 0.5); },
  whistleDown() { return slide(C6 * 1.34, C5 * 0.8, 0.62); },
  *splash(R) {
    const b = make(0.75);
    addNoise(b, sr, { len: 0.5, f: [[0, 1300], [0.2, 2900], [1, 1200]], q: 0.7, amp: 0.6, env: [[0, 0], [0.05, 1], [0.3, 0.35], [1, 0]], lp: 5000, seed: R.seed() }); yield;
    addBlip(b, sr, { f: 180, up: 0.5, len: 0.1, amp: 0.5 }); yield;
    for (let i = 0; i < 9; i++) addBlip(b, sr, { t: 0.05 + R.r(0, 0.42), f: R.r(500, 1500), up: R.r(1.3, 2), len: R.r(0.025, 0.05), amp: R.r(0.12, 0.3), dec: 3 });
    return fin(b, 0.1);
  },
  drip(R) {
    const b = make(0.3), f = C6 * semi(R.pick([-5, 0, 2]));
    addBlip(b, sr, { f: f * 0.7, up: 2, len: 0.05, amp: 0.7, dec: 2.5 });
    addTone(b, sr, { t: 0.03, len: 0.2, f: f * 1.35, amp: 0.1, dec: 20 });
    return fin(b, 0.07);
  },
  *ribbit(R) {
    const b = make(0.45), h = R.r(170, 200);
    sing(b, sr, { t: 0, len: 0.14, f: [[0, h], [1, h * 0.95]], vow: [[0, 'uh'], [1, 'i']], size: 1.15, growl: [42, 0.8], amp: 0.6, seed: R.seed() }); yield;
    sing(b, sr, { t: 0.17, len: 0.16, f: [[0, h * 1.3], [1, h * 1.9]], vow: [[0, 'i'], [1, 'e']], size: 1.15, growl: [42, 0.6], amp: 0.7, env: [[0, 0], [0.1, 1], [0.8, 0.9], [1, 0]], seed: R.seed() }); yield;
    return fin(b, 0.1);
  },
  quack(R) {
    const b = make(0.3), h = R.r(260, 300);
    sing(b, sr, { len: 0.22, f: [[0, h * 0.9], [0.2, h * 1.12], [1, h * 0.75]], vow: [[0, 'ae'], [0.3, 'ae'], [1, 'aw']], size: 1.3, soft: 0, amp: 0.8, env: [[0, 0], [0.08, 1], [0.6, 0.7], [1, 0]], seed: R.seed() });
    return fin(b, 0.1);
  },
  tweet(R) {
    const b = make(0.5), f = C7 * semi(R.pick([0, 2, 4, -3])), n = R.i(2, 4);
    for (let i = 0; i < n; i++) addTone(b, sr, { t: i * 0.1, len: 0.075, f: f * R.r(0.9, 1.0), f1: f * (i === n - 1 ? 1.35 : 0.8), amp: 0.35, atk: 0.012, dec: 10, vib: 0.02, vibR: 34 });
    return fin(b, 0.045);
  },
  click(R) { return toggle(R, 1); },
  clack(R) { return toggle(R, 1.38); },
  *fanfare() {
    const b = make(1.6);
    const hits = [[0, 0.1, [60, 64, 67]], [0.13, 0.1, [60, 64, 67]], [0.26, 0.1, [60, 65, 69]], [0.39, 0.55, [60, 64, 67, 72]]];
    for (const [t, l, ch] of hits) {
      for (const m of ch) { brass(b, t, l, mtof(m), 0.2); yield; }
      ch.forEach((m) => addTone(b, sr, { t, len: 0.9, f: mtof(m + 12), amp: 0.06, dec: 6, h: GLOCK })); yield;
      addNoise(b, sr, { t, len: l > 0.2 ? 0.5 : 0.05, f: [[0, 5200]], q: 0.8, amp: 0.05, env: [[0, 0], [0.02, 1], [1, 0]], seed: 5 }); yield;
    }
    return fin(b, 0.13);
  },
  *arrive() { // harp-like run up into a glowing chord
    const b = make(3.2), run = [55, 60, 64, 67, 72, 76, 79, 84, 88];
    for (let i = 0; i < run.length; i++) { mix(b, pluck(sr, mtof(run[i]), { len: 1.4, bright: 0.45, damp: 1.4, seed: 11 + i, amp: 0.16 + i * 0.012 }), i * 0.075); addTone(b, sr, { t: i * 0.075, len: 0.8, f: mtof(run[i] + 12), amp: 0.04, dec: 6, h: GLOCK }); yield; }
    const t = 0.7;
    for (const m of [48, 60, 64, 67, 74]) { addTone(b, sr, { t, len: 2.4, f: mtof(m), amp: 0.11, atk: 0.14, dec: 1.4, vib: 0.004, vibR: 4.5, h: [[1, 1, 1], [2.004, 0.35, 1.2], [3, 0.12, 1.6]] }); yield; }
    [84, 88, 91, 96].forEach((m, i) => addTone(b, sr, { t: t + 0.06 * i, len: 1.6, f: mtof(m), amp: 0.09, dec: 3.2, h: BELL }));
    addNoise(b, sr, { t: 0, len: 1.5, f: [[0, 900], [0.5, 4200], [1, 2500]], q: 1.2, amp: 0.07, env: [[0, 0], [0.5, 1], [1, 0]], seed: 8 }); yield;
    return fin(b, 0.12);
  },
  *rainbowUp() { // a glissando with a shiny landing
    const b = make(2), sc = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
    sc.forEach((m, i) => addTone(b, sr, { t: i * 0.042, len: 0.6, f: mtof(m), amp: 0.14 + i * 0.008, dec: 6.5, h: GLOCK }));
    for (const m of [72, 76, 79, 84]) { addTone(b, sr, { t: 0.48, len: 1.4, f: mtof(m), amp: 0.13, dec: 3, h: BELL }); yield; }
    addNoise(b, sr, { t: 0, len: 0.8, f: [[0, 700], [0.6, 4600], [1, 3500]], q: 1.5, amp: 0.09, env: [[0, 0], [0.6, 1], [1, 0]], seed: 3 }); yield;
    return fin(b, 0.11);
  },
  *snow(R) {
    const b = make(1.1);
    for (let i = 0; i < 5; i++) { addTone(b, sr, { t: i * R.r(0.08, 0.14), len: 0.7, f: C7 * semi(R.pick([0, -3, 4, -5, 7])), amp: R.r(0.06, 0.14), dec: 8, h: ICE }); yield; }
    addNoise(b, sr, { len: 0.9, f: [[0, 3800], [1, 2400]], q: 0.8, amp: 0.06, env: [[0, 0], [0.3, 1], [1, 0]], seed: R.seed() }); yield;
    return fin(b, 0.04);
  },
  *firework(R) {
    const b = make(1.9);
    addTone(b, sr, { len: 0.42, f: 700, f1: 1750, amp: 0.12, dec: 0.5, atk: 0.05, vib: 0.02, vibR: 13 }); yield;
    addNoise(b, sr, { len: 0.44, f: [[0, 1300], [1, 3000]], q: 4, amp: 0.1, env: [[0, 0], [0.5, 1], [1, 0.4]], seed: R.seed() }); yield;
    addBlip(b, sr, { t: 0.46, f: 150, up: 0.4, len: 0.3, amp: 0.9, dec: 3 }); yield;
    addNoise(b, sr, { t: 0.46, len: 0.5, f: [[0, 900], [1, 260]], q: 0.7, amp: 0.7, env: [[0, 0], [0.015, 1], [0.2, 0.35], [1, 0]], lp: 2600, seed: R.seed() }); yield;
    for (let i = 0; i < 16; i++) {
      const t = 0.55 + R.next() * R.next() * 1;
      addNoise(b, sr, { t, len: 0.014, f: [[0, R.r(2200, 4200)]], q: 2, amp: 0.2 * (1.7 - t), env: [[0, 0], [0.1, 1], [1, 0]], seed: R.seed() }); yield;
      if (i & 1) addTone(b, sr, { t, len: 0.4, f: C7 * semi(R.pick([-12, -8, -5, 0, 4])), amp: 0.05, dec: 10 });
    }
    return fin(b, 0.12);
  },
  *faint() { // eeeeooow . . . plop
    const b = make(1.5);
    const w = slide(1500, 330, 0.85);
    mix(b, w, 0, 0.7); yield;
    addBlip(b, sr, { t: 0.95, f: 170, up: 0.45, len: 0.2, amp: 1, dec: 3.4 }); yield;
    addNoise(b, sr, { t: 0.95, len: 0.14, f: [[0, 500], [1, 200]], q: 0.8, amp: 0.6, env: [[0, 0], [0.04, 1], [1, 0]], lp: 1200, seed: 4 }); yield;
    addBlip(b, sr, { t: 1.13, f: 260, up: 1.9, len: 0.07, amp: 0.3 }); yield;
    return fin(b, 0.1);
  },
  *magic(R) {
    const b = make(1.6), root = R.pick([72, 74, 79]);
    for (let i = 0; i < 9; i++) { addTone(b, sr, { t: i * 0.055, len: 0.8, f: mtof(root + [0, 4, 7, 9, 12, 16, 19, 21, 24][i]), amp: 0.12, dec: 6, h: ICE, vib: 0.006, vibR: 7 }); yield; }
    addNoise(b, sr, { len: 0.9, f: [[0, 800], [1, 5000]], q: 2, amp: 0.09, env: [[0, 0], [0.7, 1], [1, 0]], seed: R.seed() }); yield;
    return fin(b, 0.07);
  },
  *drumroll(R) {
    const b = make(1.5);
    let t = 0.005, i = 0;
    while (t < 1.3) {
      const u = t / 1.3, a = lerp(0.25, 1, u * u);
      addBlip(b, sr, { t, f: 230, up: 0.7, len: 0.06, amp: 0.45 * a, dec: 4 });
      addNoise(b, sr, { t, len: 0.05, f: [[0, 2300]], q: 0.7, amp: 0.3 * a * (i & 1 ? 0.85 : 1), env: [[0, 0], [0.05, 1], [1, 0]], lp: 5000, seed: R.seed() }); yield;
      t += lerp(0.06, 0.042, u) * R.r(0.93, 1.07); i++;
    }
    addBlip(b, sr, { t: 1.33, f: 160, up: 0.5, len: 0.15, amp: 1 }); yield;
    return fin(b, 0.1);
  },
  *cheer(R) {
    const b = make(1.7);
    for (let i = 0; i < 9; i++) {
      const h = mtof(R.pick([67, 69, 72, 74, 76, 79])) * R.r(0.97, 1.03), t = R.r(0, 0.16), hey = R.chance(0.6);
      sing(b, sr, { t, len: R.r(0.8, 1.35), f: [[0, h * 0.75], [0.2, h * 1.15], [0.6, h * 1.05], [1, h * 0.8]], vow: hey ? [[0, 'i'], [0.15, 'e'], [1, 'e']] : [[0, 'u'], [0.2, 'i'], [1, 'i']], amp: 0.2, size: R.r(1.35, 1.75), breath: 0.2, vib: [R.r(5, 8), 0.02], env: [[0, 0], [0.12, 1], [0.6, 0.7], [1, 0]], seed: R.seed() }); yield;
    }
    for (let i = 0; i < 22; i++) addNoise(b, sr, { t: R.r(0.1, 1.4), len: 0.02, f: [[0, R.r(1000, 1800)]], q: 1.5, amp: 0.2, env: [[0, 0], [0.06, 1], [1, 0]], seed: R.seed() }); // tiny claps
    return fin(b, 0.11);
  },
  blanket(R) {
    const b = make(0.6);
    addNoise(b, sr, { len: 0.42, f: [[0, 260], [0.35, 620], [1, 240]], q: 0.8, amp: 0.8, env: [[0, 0], [0.3, 1], [1, 0]], lp: 1500, seed: R.seed() });
    addBlip(b, sr, { t: 0.16, f: 120, up: 0.6, len: 0.2, amp: 0.5 });
    return fin(b, 0.07);
  },
  cricket(R) {
    const b = make(0.7), f = R.r(3900, 4300);
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) addTone(b, sr, { t: k * 0.3 + i * 0.045, len: 0.034, f, amp: 0.2, atk: 0.008, dec: 30 });
    return fin(b, 0.016);
  },
  *owl(R) {
    const b = make(1.5), f = R.r(335, 360);
    for (const [t, l, m] of [[0, 0.22, 1], [0.36, 0.14, 1.02], [0.6, 0.6, 0.97]]) {
      addTone(b, sr, { t, len: l, f: f * m * 1.04, f1: f * m * 0.97, amp: 0.4, atk: 0.05, hold: l * 0.5, dec: 6, vib: 0.008, vibR: 6, h: [[1, 1, 1], [2, 0.12, 1]] });
      addNoise(b, sr, { t, len: l, f: [[0, f * 2]], q: 2, amp: 0.04, env: [[0, 0], [0.3, 1], [1, 0]], seed: R.seed() }); yield;
    }
    return fin(b, 0.055);
  },
  clipclop(R) {
    const b = make(0.1), f = R.pick([780, 900, 1040]);
    addTone(b, sr, { len: 0.08, f, amp: 0.4, atk: 0.001, dec: 70, h: [[1, 1, 1], [2.3, 0.3, 1.6]] });
    addNoise(b, sr, { len: 0.02, f: [[0, 1400]], q: 1, amp: 0.12, env: [[0, 0], [0.1, 1], [1, 0]], lp: 2600, seed: R.seed() });
    return fin(b, 0.02);
  },
  rustle(R) {
    const b = make(0.5);
    addNoise(b, sr, { len: 0.42, f: [[0, 3200], [0.5, 4200], [1, 2700]], q: 0.8, amp: 0.5, env: [[0, 0], [0.15, 1], [0.35, 0.3], [0.55, 0.8], [1, 0]], flut: 0.8, flutR: R.r(22, 34), lp: 6000, seed: R.seed() });
    return fin(b, 0.04);
  },
  touch(R) {
    const b = make(0.09);
    addBlip(b, sr, { f: C6 * R.r(0.96, 1.04), up: 1.25, len: 0.03, amp: 0.5, dec: 5 });
    return fin(b, 0.022);
  },
};

function mix(b, p, t, g = 1) { const n = Math.round(t * sr); for (let i = 0; i < p.length && n + i < b.length; i++) b[n + i] += p[i] * g; }

/** swanee whistle */
function slide(f0, f1, L) {
  const b = make(L + 0.12);
  addTone(b, sr, { len: L, f: f0, f1, glide: f1 > f0 ? 1.25 : 0.85, amp: 0.5, atk: 0.035, dec: 0.5, vib: 0.022, vibR: 7.5, h: [[1, 1, 1], [2, 0.1, 1], [3, 0.05, 1]] });
  addNoise(b, sr, { len: L, f: [[0, f0], [1, f1]], q: 5, amp: 0.06, env: [[0, 0], [0.1, 1], [0.9, 1], [1, 0]], seed: 12 });
  return fin(b, 0.075);
}

/** chunky wooden toy switch */
function toggle(R, k) {
  const b = make(0.16);
  addBlip(b, sr, { f: 300 * k, up: 0.55, len: 0.05, amp: 0.9, dec: 4 });
  addTone(b, sr, { len: 0.12, f: 620 * k, amp: 0.35, atk: 0.001, dec: 48, h: [[1, 1, 1], [2.6, 0.4, 1.5]] });
  addNoise(b, sr, { len: 0.012, f: [[0, 2600 * k]], q: 0.8, amp: 0.35, env: [[0, 0], [0.1, 1], [1, 0]], seed: R.seed() });
  return fin(b, 0.1, 0.7);
}

/** small round toy brass */
function brass(b, t, l, hz, amp) {
  const n0 = Math.round(t * sr), N = Math.floor((l + 0.06) * sr);
  let ph = 0, y = 0;
  for (let i = 0; i < N && n0 + i < b.length; i++) {
    const ti = i / sr, e = Math.min(1, ti / 0.018) * (ti > l ? Math.max(0, 1 - (ti - l) / 0.06) : 1) * (0.75 + 0.25 * Math.exp(-ti * 8));
    ph += (hz * (ti < 0.03 ? 0.97 + ti : 1) * (1 + 0.006 * Math.sin(TAU * 5.5 * ti))) / sr;
    ph -= Math.floor(ph);
    let s = 0;
    for (let h = 1; h <= 7 && hz * h < 9000; h++) s += Math.sin(TAU * ph * h) / h;
    y += (0.12 + 0.3 * e) * (s - y);
    b[n0 + i] += y * e * amp;
  }
}

export const SOUNDS = Object.keys(RENDER);

/** How many different takes to keep of each sound. */
export const TAKES = { pop: 3, giggle1: 3, giggle2: 3, giggle3: 3, giggle4: 3, clipclop: 6, touch: 3, thud: 3, squish: 4, rustle: 3, boing: 4, drip: 3, tweet: 4, sparkle: 4, twinkle: 4, chomp: 2, rumble: 3, chime: 1, fanfare: 1, arrive: 1, rainbowUp: 1, faint: 1, whistleUp: 1, whistleDown: 1 };

// --------------------------------------------------------------- loops for "holding it in"

/** Crossfade the end into the start so a buffer loops without a seam. */
export function seamless(b, fadeSec, rate = sr) {
  const F = Math.floor(fadeSec * rate), N = b.length - F, out = b.slice(0, N);
  for (let i = 0; i < F; i++) { const u = i / F; out[i] = b[i] * Math.sqrt(u) + b[N + i] * Math.sqrt(1 - u); }
  return out;
}

/** rubber being stretched: stick-slip squeaks of all sizes */
export function* stretchLoop(R) {
  const b = make(3.15);
  let t = 0.02;
  while (t < 3) {
    const l = R.r(0.05, 0.16), f = R.r(420, 900), up = R.r(1.1, 1.5);
    addTone(b, sr, { t, len: l, f, f1: f * up, amp: R.r(0.2, 0.5), atk: l * 0.3, dec: 7, vib: 0.05, vibR: R.r(45, 80), h: [[1, 1, 1], [2, 0.5, 1], [3, 0.3, 1.2], [4, 0.12, 1.4]] });
    addNoise(b, sr, { t, len: l, f: [[0, f * 2], [1, f * 2 * up]], q: 4, amp: 0.1, seed: R.seed() });
    t += l * R.r(0.75, 1.3);
    yield;
  }
  dcBlock(b, sr, 120);
  return level(seamless(b, 0.15), sr, 0.12, 0.8);
}

/** the strained "eeee" of somebody trying very hard */
export function* strainLoop(R) {
  const L = 2.2, b = make(L), h = 220;
  sing(b, sr, { len: L, f: [[0, h]], vow: [[0, 'i']], size: 1.15, env: [[0, 1], [1, 1]], amp: 0.5, breath: 0.22, soft: 0.2, vib: [6.36, 0.012], seed: R.seed() });
  yield;
  sing(b, sr, { len: L, f: [[0, h * 1.007]], vow: [[0, 'e']], size: 1.1, env: [[0, 1], [1, 1]], amp: 0.25, breath: 0.1, soft: 0.3, seed: R.seed() });
  yield;
  return level(seamless(b, 0.2), sr, 0.12, 0.8);
}

/** belly gurgle */
export function* gurgleLoop(R) {
  const b = make(3.2);
  let t = 0;
  while (t < 3.1) {
    const f = R.r(110, 300), l = R.r(0.05, 0.13);
    addBlip(b, sr, { t, f, up: R.r(0.7, 1.9), len: l, amp: R.r(0.3, 0.8), dec: 2 });
    addBlip(b, sr, { t: t + 0.01, f: f * 2.4, up: R.r(0.8, 1.7), len: l * 0.6, amp: 0.2, dec: 2 });
    t += R.r(0.04, 0.14);
    yield;
  }
  return level(seamless(b, 0.12), sr, 0.1, 0.8);
}

/** soft breeze */
export function windLoop(R) {
  const b = make(6.5);
  addNoise(b, sr, { len: 6.5, f: [[0, 420], [0.2, 620], [0.45, 360], [0.7, 700], [1, 420]], q: 1.1, amp: 0.5, env: [[0, 0.7], [0.2, 1], [0.45, 0.5], [0.7, 1], [1, 0.7]], lp: 1500, seed: R.seed() });
  return level(seamless(b, 0.9), sr, 0.08, 0.7);
}

/** Short warm room, one channel (c = 0 left, 1 right). */
export function impulse(rate, c, sec = 1.25) {
  const N = Math.floor(sec * rate), b = new Float32Array(N);
  let s = 1234 + c * 777, l = 0, k = 0, a = 0;
  for (let i = 0; i < N; i++) {
    if ((i & 63) === 0) {
      const t = i / rate;
      k = 0.5 * Math.exp(-t * 3.2) + 0.06; // darker as it dies away
      a = Math.exp(-t * 5.2) * Math.min(1, (t + 0.0007) / 0.012) * (1 - i / N) * (1 + k);
    }
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    l += k * (s * 4.656612873e-10 - l);
    b[i] = l * a;
  }
  for (const [ms, g] of c ? [[17, 0.5], [31, -0.32], [47, 0.22]] : [[13, 0.5], [27, 0.36], [53, -0.2]]) { // early reflections
    const n = Math.floor((ms / 1000) * rate);
    for (let i = 0; i < 30; i++) b[n + i] += g * 0.35 * Math.sin((Math.PI * i) / 30) ** 2;
  }
  dcBlock(b, rate, 160);
  let e = 0;
  for (let i = 0; i < N; i++) e += b[i] * b[i];
  e = 1 / Math.sqrt(e);
  for (let i = 0; i < N; i++) b[i] *= e;
  return b;
}
