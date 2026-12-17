// One-shot game effects. All of them live on the current run, so restart() silences them.
// `e` is the engine handle from audio.js: { v (voices), run, t (now), key, penta, chord }.

import { stack, above } from './theory.js';

export function launch(e, pan, dur) {
  const { v, run, t } = e;
  const len = dur * 2;
  // boing: a wobbling spring whose wobble dies as the pitch climbs
  const path = [];
  for (let i = 1; i <= 18; i++) {
    const x = i * 0.026;
    const f = 160 * (1 + 2.1 * x) * (1 + 0.42 * Math.exp(-x * 5) * (i % 2 ? 1 : -0.75));
    path.push([x, f, 'lin']);
  }
  v.osc(run, run.sfx, { t, type: 'sine', f: 150, path, gain: 0.2, attack: 0.006, hold: 0.2, rel: 0.09, pan });
  v.osc(run, run.sfx, { t, type: 'triangle', f: 302, path: path.map(([a, f, k]) => [a, f * 2.02, k]), gain: 0.045, attack: 0.004, hold: 0.1, rel: 0.07, pan });
  v.whoosh(run, run.sfx, { t: t + 0.05, len: len * 0.82, f0: 320, f1: 3400, q: 1.6, gain: 0.17, peak: 0.66, pan });
  const c = stack(e.chord.pcs, 79, 4);
  for (let i = 0; i < 4; i++) v.tone(run, 'glock', c[i], run.sfx, { t: t + len * (0.22 + i * 0.09), gain: 0.028 + i * 0.006, pan: pan + (i - 1.5) * 0.2 });
}

export function bead(e, streak, pan) {
  const { v, run, t } = e;
  const i = (Math.max(1, Math.floor(streak) || 1) - 1) % 11;
  const m = above(e.key, 81) + 12 * Math.floor(i / 5) + e.penta[i % 5];
  v.perc(run, 'tink', run.sfx, { t, gain: 0.094, pan, rate: 0.96 + i * 0.012 });
  v.tone(run, 'glock', m, run.sfx, { t: t + 0.008, gain: 0.188, pan });
  v.tone(run, 'glock', m + 7, run.sfx, { t: t + 0.062, gain: 0.075, pan });
}

export function nearMiss(e, pan) {
  const { v, run, t } = e;
  v.whoosh(run, run.sfx, { t, len: 0.26, f0: 500, f1: 3600, f2: 700, q: 2, gain: 0.295, pan, pan1: -pan * 0.6 });
  const c = stack(e.chord.pcs, 86, 3);
  c.forEach((m, i) => v.tone(run, 'celesta', m, run.sfx, { t: t + 0.09 + i * 0.045, gain: 0.078, pan: -pan * 0.5, len: 0.4 }));
}

export function hazard(e, kind, pan) {
  const { v, run, t } = e;
  const out = run.sfx;
  switch (kind) {
    case 'hammer': // heavy air and a creak of the pivot
      v.whoosh(run, out, { t, len: 0.42, f0: 130, f1: 620, f2: 150, q: 1.5, gain: 0.357, pan });
      v.osc(run, out, { t, type: 'triangle', f: 96, path: [[0.3, 134]], gain: 0.074, attack: 0.08, hold: 0.14, rel: 0.05, pan, vib: [31, 9] });
      break;
    case 'train':
      for (let i = 0; i < 4; i++) v.perc(run, 'chug', out, { t: t + i * 0.085, gain: 0.208 - i * 0.02, rate: 0.9, v: i % 2, pan });
      for (const m of [76, 81]) v.osc(run, out, { t: t + 0.05, type: 'triangle', f: 440 * 2 ** ((m - 69) / 12), gain: 0.035, attack: 0.03, hold: 0.16, rel: 0.04, pan });
      break;
    case 'roller': // wooden drum rumbling past
      v.whoosh(run, out, { t, len: 0.5, f0: 90, f1: 260, f2: 100, q: 1.1, gain: 0.44, pan });
      for (let i = 0; i < 7; i++) v.perc(run, 'tock', out, { t: t + i * 0.062, gain: 0.099, rate: 0.42 + (i % 3) * 0.05, pan });
      break;
    case 'gate':
      v.osc(run, out, { t, type: 'triangle', f: 320, path: [[0.2, 470]], gain: 0.037, attack: 0.05, hold: 0.1, rel: 0.03, pan, vib: [43, 40] });
      v.perc(run, 'wb', out, { t: t + 0.24, gain: 0.163, rate: 0.55, pan });
      v.perc(run, 'knock', out, { t: t + 0.245, gain: 0.1, rate: 1.3, pan });
      break;
    case 'pinwheel':
    default:
      v.whoosh(run, out, { t, len: 0.48, f0: 600, f1: 1700, f2: 800, q: 2.2, gain: 0.299, pan, flutter: 21 });
  }
}

const HITS = { hammer: 1, train: 1, roller: 1, gate: 1, pinwheel: 1 };

export function fall(e, reason) {
  const { v, run, t } = e;
  const out = run.sfx;
  // the music sinks away behind a closing low-pass
  const f = run.muffle.frequency, g = run.muffleGain.gain;
  f.cancelScheduledValues(t);
  f.setValueAtTime(16000, t);
  f.exponentialRampToValueAtTime(900, t + 0.18);
  f.exponentialRampToValueAtTime(230, t + 0.9);
  g.cancelScheduledValues(t);
  g.setValueAtTime(1, t);
  g.linearRampToValueAtTime(0.55, t + 0.35);
  g.linearRampToValueAtTime(0.16, t + 1.5);

  let delay = 0.02;
  if (HITS[reason]) {
    // heavy wooden clonk
    v.perc(run, 'knock', out, { t, gain: 0.72, rate: 0.52, prio: 2 });
    v.perc(run, 'knock', out, { t: t + 0.012, gain: 0.3, rate: 1.25, v: 1, prio: 2 });
    v.perc(run, 'tom', out, { t, gain: 0.42, rate: 0.66, prio: 2 });
    v.perc(run, 'wb', out, { t: t + 0.075, gain: 0.16, rate: 0.62 });
    if (reason === 'train') for (const hz of [660, 880]) v.osc(run, out, { t: t + 0.03, type: 'triangle', f: hz, path: [[0.45, hz * 0.84]], gain: 0.04, attack: 0.02, hold: 0.28, rel: 0.07 });
    if (reason === 'pinwheel') v.whoosh(run, out, { t, len: 0.5, f0: 1500, f1: 500, q: 2, gain: 0.14, flutter: 26 });
    delay = 0.13;
  } else if (reason === 'cracked') {
    v.perc(run, 'crack', out, { t, gain: 0.55, prio: 2 });
    v.perc(run, 'knock', out, { t, gain: 0.35, rate: 0.7, prio: 2 });
    delay = 0.14;
  } else if (reason === 'trap') {
    v.perc(run, 'wb', out, { t, gain: 0.34, rate: 0.5 });
    v.perc(run, 'knock', out, { t: t + 0.05, gain: 0.3, rate: 0.62, prio: 2 });
    delay = 0.09;
  }
  // falling: a slide whistle with the marble's air rushing past
  v.osc(run, out, { t: t + delay, type: 'sine', f: 1420, path: [[0.22, 1180], [0.95, 270]], gain: 0.138, attack: 0.04, hold: 0.6, rel: 0.12, vib: [10.5, 17] });
  v.osc(run, out, { t: t + delay, type: 'triangle', f: 2845, path: [[0.22, 2365], [0.95, 545]], gain: 0.017, attack: 0.05, hold: 0.45, rel: 0.1 });
  v.whoosh(run, out, { t: t + delay, len: 0.85, f0: 2600, f1: 380, q: 1.4, gain: 0.102, peak: 0.35 });
}

export function thud(e) {
  const { v, run, t } = e;
  const out = run.far;
  v.perc(run, 'kick', out, { t, gain: 0.341, rate: 0.85, prio: 2 });
  v.perc(run, 'knock', out, { t, gain: 0.275, rate: 0.6, prio: 2 });
  const clatter = [[0.07, 0.95, 0.17, -0.5], [0.13, 1.35, 0.11, 0.4], [0.21, 0.8, 0.12, 0.15], [0.3, 1.6, 0.07, -0.3], [0.41, 1.15, 0.055, 0.55], [0.55, 1.45, 0.03, -0.15]];
  clatter.forEach(([dt, rate, gain, pan], i) => v.perc(run, i % 2 ? 'wb' : 'knock', out, { t: t + dt, gain, rate, pan, v: i % 3 }));
}

export function restart(e) {
  const { v, run, t } = e;
  const out = run.sfx;
  // wooden blocks clacking into place, rising
  const times = [0, 0.042, 0.082, 0.12, 0.165, 0.225, 0.3];
  times.forEach((dt, i) =>
    v.perc(run, i % 2 ? 'wb' : 'knock', out, { t: t + dt, gain: i === 6 ? 0.3 : 0.14 + i * 0.012, rate: i === 6 ? 1 : 0.85 + i * 0.13, pan: i === 6 ? 0 : i % 2 ? 0.35 : -0.35, v: i % 4 }));
  [72, 76, 79, 84].forEach((m, i) => v.tone(run, 'marimba', m, out, { t: t + 0.04 + i * 0.062, gain: 0.1 + i * 0.012, pan: -0.3 + i * 0.2, len: 0.35 }));
}

export function newPlace(e, when) {
  const { v, run, spec } = e;
  const t = Math.max(when, e.t);
  const c = stack(e.chord.pcs, 67, 5);
  c.forEach((m, i) => v.tone(run, spec.lead, m, run.sfx, { t: t + i * 0.052, gain: 0.05 + i * 0.008, pan: -0.6 + i * 0.3, len: 0.5 }));
  v.tone(run, spec.shine, c[2] + 12, run.sfx, { t: t + 0.27, gain: 0.05, pan: 0.3 });
  v.whoosh(run, run.sfx, { t, len: 0.5, f0: 900, f1: 5200, f2: 2000, q: 1.2, gain: 0.04, pan: -0.5, pan1: 0.5 });
}

export function newBest(e) {
  const { v, run, t } = e;
  const c = stack(e.chord.pcs, 72, 6);
  c.forEach((m, i) => v.tone(run, 'glock', m + 12, run.sfx, { t: t + i * 0.075, gain: 0.12, pan: -0.5 + i * 0.2 }));
  for (const [dt, len] of [[0, 0.12], [0.15, 0.12], [0.3, 0.55]])
    for (let i = 0; i < 3; i++) v.tone(run, 'reed', c[i], run.sfx, { t: t + dt, gain: 0.056, len, pan: -0.25 + i * 0.25 });
  for (let i = 0; i < 8; i++) v.perc(run, 'sleigh', run.sfx, { t: t + 0.3 + i * 0.07, gain: 0.05 * (1 - i / 10), v: i % 3, pan: i % 2 ? 0.4 : -0.4 });
}
