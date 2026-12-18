// Candlewick SFX definitions.  Each is fn(V, t): builds nodes into the voice context V starting at time t.
// META: { var: random pitch variation (+-fraction), lvl: dB offset relative to the standard level, rev: reverb send multiplier }
import { tone, stack, noise, noiseAM, fm, bell, metal, sparkle, growl, whoosh, crackle, thump, subVoice, mtof as n, VOWELS, rr, pick } from './toolbox.js';

export const SFX = {};
export const META = {};
function S(name, fn, meta = {}) { SFX[name] = fn; META[name] = meta; }
const T = (V, x) => x * V.s;

// Frequencies
const A4 = 440;

// =====================================================================  UI / ECONOMY
S('ui_click', (V, t) => {
  tone(V, t, { type: 'triangle', f: 1500, f2: 900, glide: 0.035, a: 0.001, d: 0.05, g: 0.5 });
  tone(V, t, { f: 3000, a: 0.001, d: 0.022, g: 0.12 });
  noise(V, t, { filter: 'bandpass', f: 3800, q: 1.5, a: 0.001, d: 0.018, g: 0.3 });
}, { var: 0.02, lvl: -6 });

S('ui_hover', (V, t) => {
  tone(V, t, { f: 2100, f2: 2500, glide: 0.03, a: 0.003, d: 0.045, g: 0.3 });
  noise(V, t, { filter: 'highpass', f: 6000, a: 0.002, d: 0.02, g: 0.1 });
}, { var: 0.03, lvl: -12 });

S('ui_open', (V, t) => {
  whoosh(V, t, { f: 350, f2: 2200, a: 0.07, d: 0.22, g: 0.35 });
  bell(V, t + T(V, 0.03), { f: 880, d: 0.6, g: 0.4, wet: 0.35 });
  bell(V, t + T(V, 0.1), { f: 1318.5, d: 0.5, g: 0.3, wet: 0.35 });
}, { var: 0.01, lvl: -5 });

S('ui_close', (V, t) => {
  whoosh(V, t, { f: 2000, f2: 300, a: 0.05, d: 0.2, g: 0.3 });
  bell(V, t, { f: 659.3, d: 0.45, g: 0.35, wet: 0.3 });
  bell(V, t + T(V, 0.07), { f: 440, d: 0.5, g: 0.3, wet: 0.3 });
}, { var: 0.01, lvl: -5 });

S('ui_error', (V, t) => {
  for (let i = 0; i < 2; i++) {
    const tt = t + T(V, i * 0.12);
    stack(V, tt, { f: 160 - i * 25, osc: [{ type: 'square', g: 0.5 }, { type: 'sawtooth', det: 8, g: 0.4 }], lp: { f: 700, q: 1 }, a: 0.004, d: 0.14, g: 0.6 });
    thump(V, tt, { f: 140, f2: 70, d: 0.1, g: 0.5 });
  }
}, { var: 0.01, lvl: -4 });

S('coin', (V, t) => {
  metal(V, t, { f: 2350, d: 0.42, g: 0.6, ratios: [1, 1.51, 2.49, 3.6], wet: 0.25, tick: 0.5 });
  metal(V, t + T(V, 0.055), { f: 3150, d: 0.5, g: 0.55, ratios: [1, 1.51, 2.49, 3.6], wet: 0.3, tick: 0.3 });
}, { var: 0.04, lvl: -4 });

S('buy', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1800, q: 0.8, a: 0.02, d: 0.12, g: 0.25 });
  for (let i = 0; i < 3; i++) metal(V, t + T(V, 0.05 + i * 0.065), { f: 2200 + i * 520 + rr(V, -60, 60), d: 0.35, g: 0.45, ratios: [1, 1.51, 2.49, 3.6], wet: 0.25, tick: 0.3 });
  bell(V, t + T(V, 0.28), { f: 1568, d: 0.8, g: 0.25, wet: 0.4 });
}, { var: 0.03, lvl: -3 });

S('sell', (V, t) => {
  for (let i = 0; i < 2; i++) metal(V, t + T(V, i * 0.07), { f: 2600 + i * 700, d: 0.4, g: 0.55, ratios: [1, 1.51, 2.49, 3.6], wet: 0.25, tick: 0.4 });
  noise(V, t + T(V, 0.17), { color: 'pink', filter: 'bandpass', f: 2400, q: 0.8, a: 0.015, d: 0.1, g: 0.2 });
  bell(V, t + T(V, 0.2), { f: 2093, d: 0.9, g: 0.35, wet: 0.45 });
  bell(V, t + T(V, 0.27), { f: 2637, d: 1.0, g: 0.3, wet: 0.45 });
}, { var: 0.03, lvl: -3 });

S('equip', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1700, q: 0.9, a: 0.004, d: 0.12, g: 0.5 });
  metal(V, t + T(V, 0.03), { f: 1500, d: 0.28, g: 0.5, wet: 0.15 });
  thump(V, t, { f: 170, f2: 80, d: 0.09, g: 0.55 });
  noise(V, t + T(V, 0.07), { filter: 'highpass', f: 5000, a: 0.002, d: 0.04, g: 0.2 });
}, { var: 0.04, lvl: -3 });

S('unequip', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1000, q: 0.9, a: 0.004, d: 0.12, g: 0.5 });
  metal(V, t + T(V, 0.02), { f: 1050, d: 0.22, g: 0.4, wet: 0.15 });
  thump(V, t, { f: 130, f2: 65, d: 0.1, g: 0.5 });
}, { var: 0.04, lvl: -4 });

S('potion', (V, t) => {
  thump(V, t, { f: 800, f2: 220, glide: 0.03, d: 0.05, g: 0.5 });
  noise(V, t, { filter: 'bandpass', f: 1600, q: 1.5, a: 0.001, d: 0.03, g: 0.4 });
  const gulps = [0.1, 0.2, 0.33];
  gulps.forEach((o, i) => {
    const f = rr(V, 240, 340) * (1 + i * 0.08);
    tone(V, t + T(V, o), { f, f2: f * 1.9, glide: 0.06, a: 0.006, d: 0.09, g: 0.6, wet: 0.2 });
  });
  sparkle(V, t + T(V, 0.45), { n: 4, f0: 1800, f1: 4200, span: 0.25, d: 0.3, g: 0.22, wet: 0.5, rise: true });
  bell(V, t + T(V, 0.5), { f: 1175, d: 0.7, g: 0.25, wet: 0.45 });
}, { var: 0.04, lvl: -3 });

S('levelup', (V, t) => {
  thump(V, t, { f: 110, f2: 48, d: 0.5, g: 0.8, wet: 0.2 });
  const notes = [74, 78, 81, 86, 90];
  notes.forEach((m, i) => {
    const last = i === notes.length - 1;
    bell(V, t + T(V, 0.04 + i * 0.095), { f: n(m), d: last ? 2.4 : 0.9, g: last ? 0.6 : 0.5, wet: 0.5, hum: last, tick: 0.5 });
  });
  // pad swell
  [50, 57, 62, 66].forEach((m, i) => {
    stack(V, t, { f: n(m), osc: [{ type: 'sawtooth', det: -7 }, { type: 'sawtooth', det: 7 }, { type: 'triangle', m: 2, g: 0.5 }], lp: { f: 300, f2: 2600, t: 0.7 }, a: 0.4, dur: 0.5, rel: 1.4, aexp: true, g: 0.18, wet: 0.5 });
  });
  growl(V, t, { f0: n(62), dur: 0.7, a: 0.35, r: 1.0, v1: VOWELS.a, v2: VOWELS.o, vib: { r: 5.2, d: 14, delay: 0.2 }, g: 0.35, boost: 3, wet: 0.5 });
  sparkle(V, t + T(V, 0.3), { n: 12, f0: 2500, f1: 8000, span: 1.1, d: 0.4, g: 0.22, wet: 0.6 });
  whoosh(V, t, { f: 600, f2: 7000, a: 0.45, d: 0.5, g: 0.18, wet: 0.3 });
}, { var: 0.0, lvl: 1 });

S('chat', (V, t) => {
  tone(V, t, { f: 620, f2: 1050, glide: 0.05, a: 0.003, d: 0.09, g: 0.5 });
  tone(V, t + T(V, 0.07), { f: 1500, a: 0.002, d: 0.06, g: 0.2, wet: 0.2 });
}, { var: 0.03, lvl: -7 });

S('party_invite', (V, t) => {
  bell(V, t, { f: 880, d: 0.7, g: 0.5, wet: 0.45 });
  bell(V, t + T(V, 0.14), { f: 1174.7, d: 0.8, g: 0.5, wet: 0.45 });
  bell(V, t + T(V, 0.28), { f: 1480, d: 1.1, g: 0.45, wet: 0.5 });
}, { var: 0.01, lvl: -3 });

S('trade_open', (V, t) => {
  metal(V, t, { f: 2000, d: 0.35, g: 0.45, ratios: [1, 1.51, 2.49, 3.6], wet: 0.25 });
  bell(V, t + T(V, 0.07), { f: 1046.5, d: 0.6, g: 0.4, wet: 0.4 });
  bell(V, t + T(V, 0.14), { f: 1568, d: 0.7, g: 0.4, wet: 0.4 });
}, { var: 0.02, lvl: -4 });

S('trade_done', (V, t) => {
  [1046.5, 1318.5, 1568].forEach((f, i) => bell(V, t + T(V, i * 0.05), { f, d: 1.1, g: 0.42, wet: 0.45 }));
  metal(V, t + T(V, 0.25), { f: 2800, d: 0.4, g: 0.45, ratios: [1, 1.51, 2.49, 3.6], wet: 0.3 });
  metal(V, t + T(V, 0.31), { f: 3500, d: 0.5, g: 0.4, ratios: [1, 1.51, 2.49, 3.6], wet: 0.3 });
  tone(V, t + T(V, 0.4), { type: 'triangle', f: 400, f2: 300, glide: 0.04, a: 0.002, d: 0.05, g: 0.3 });
}, { var: 0.02, lvl: -3 });

S('waypoint', (V, t) => {
  [62, 69, 74, 81].forEach((m, i) => {
    stack(V, t, { f: n(m), osc: [{ type: 'sine' }, { type: 'triangle', det: 6, g: 0.5 }], a: 0.35, dur: 0.5, rel: 1.0, aexp: true, g: 0.22, wet: 0.6 });
  });
  [86, 90, 93, 98].forEach((m, i) => bell(V, t + T(V, 0.12 + i * 0.12), { f: n(m), d: i === 3 ? 2.2 : 1.1, g: 0.4, wet: 0.65, idx: 3 }));
  whoosh(V, t, { f: 400, f2: 5000, a: 0.5, d: 0.4, q: 3, g: 0.2, wet: 0.5 });
  thump(V, t + T(V, 0.35), { f: 90, f2: 50, d: 0.4, g: 0.5, wet: 0.2 });
}, { lvl: 0 });

S('portal_open', (V, t) => {
  noise(V, t, { filter: 'bandpass', f: 200, f2: 3500, q: 6, ft: 1.3, a: 0.5, hold: 0.2, d: 0.6, g: 0.5, wet: 0.5 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1500, f2: 300, q: 2, ft: 1.4, a: 0.3, hold: 0.5, d: 0.6, g: 0.35, wet: 0.4 });
  tone(V, t, { f: 80, f2: 320, glide: 1.3, a: 0.5, hold: 0.3, d: 0.7, g: 0.5, type: 'triangle', vib: { r: 7, d: 25 } });
  thump(V, t, { f: 100, f2: 40, d: 0.7, g: 0.8, wet: 0.4 });
  [60, 67, 72, 79, 84].forEach((m, i) => bell(V, t + T(V, 0.2 + i * 0.2), { f: n(m + 12), d: 1.3, g: 0.35, wet: 0.7, idx: 3.5 }));
  sparkle(V, t + T(V, 0.4), { n: 10, f0: 2000, f1: 7000, span: 1.1, g: 0.2, rise: true, wet: 0.6 });
}, { lvl: 1 });

S('portal_use', (V, t) => {
  noise(V, t, { filter: 'bandpass', f: 3500, f2: 150, q: 4, ft: 0.55, a: 0.04, hold: 0.1, d: 0.5, g: 0.6, wet: 0.45 });
  tone(V, t, { f: 600, f2: 50, glide: 0.5, a: 0.01, d: 0.6, g: 0.55, type: 'triangle' });
  thump(V, t + T(V, 0.2), { f: 80, f2: 30, d: 0.8, g: 1.0, wet: 0.4 });
  bell(V, t + T(V, 0.28), { f: n(96), d: 1.2, g: 0.3, wet: 0.7 });
  sparkle(V, t + T(V, 0.22), { n: 7, f0: 3000, f1: 9000, span: 0.4, g: 0.2, wet: 0.5 });
}, { lvl: 1 });

S('revive', (V, t) => {
  [50, 57, 62, 66, 69].forEach((m) => {
    stack(V, t, { f: n(m), osc: [{ type: 'sine' }, { type: 'triangle', det: 5, g: 0.4 }], a: 0.5, dur: 0.45, rel: 1.2, aexp: true, g: 0.2, wet: 0.5 });
  });
  growl(V, t, { f0: n(55), dur: 0.7, a: 0.45, r: 1.0, v1: VOWELS.o, v2: VOWELS.a, vib: { r: 5, d: 12 }, g: 0.4, boost: 3, wet: 0.5 });
  thump(V, t + T(V, 0.12), { f: 70, f2: 40, d: 0.3, g: 0.9 });
  thump(V, t + T(V, 0.4), { f: 75, f2: 42, d: 0.3, g: 0.75 });
  bell(V, t + T(V, 0.6), { f: 880, d: 2.0, g: 0.5, wet: 0.6, hum: true });
  bell(V, t + T(V, 0.75), { f: 1318.5, d: 1.8, g: 0.4, wet: 0.6 });
  sparkle(V, t + T(V, 0.6), { n: 9, f0: 2200, f1: 7000, span: 0.9, g: 0.2, wet: 0.6 });
}, { lvl: 1 });

S('skill_learn', (V, t) => {
  [76, 80, 83, 88].forEach((m, i) => bell(V, t + T(V, i * 0.065), { f: n(m), d: i === 3 ? 1.6 : 0.8, g: 0.5, wet: 0.55, idx: 3 }));
  bell(V, t, { f: n(52), d: 1.4, g: 0.5, wet: 0.5, hum: true });
  whoosh(V, t, { f: 800, f2: 6000, a: 0.25, d: 0.35, q: 2.5, g: 0.2, wet: 0.4 });
  sparkle(V, t + T(V, 0.15), { n: 8, f0: 3000, f1: 8000, span: 0.6, g: 0.2, rise: true, wet: 0.5 });
}, { lvl: -1 });

// =====================================================================  LOOT
function dropThud(V, t, o = {}) {
  thump(V, t, { f: o.f ?? 190, f2: 70, d: o.d ?? 0.14, g: o.g ?? 0.8 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: o.nf ?? 800, q: 0.9, a: 0.001, d: 0.07, g: 0.6 });
}
S('drop_common', (V, t) => {
  dropThud(V, t);
  if (V.rng() < 0.6) metal(V, t + T(V, 0.02), { f: rr(V, 1500, 2100), d: 0.2, g: 0.3, wet: 0.2 });
  else noise(V, t + T(V, 0.03), { color: 'pink', filter: 'highpass', f: 3000, a: 0.005, d: 0.08, g: 0.2 });
}, { var: 0.06, lvl: -4 });

S('drop_magic', (V, t) => {
  dropThud(V, t, { g: 0.8 });
  bell(V, t + T(V, 0.04), { f: 880 * rr(V, 0.98, 1.02), d: 1.3, g: 0.45, wet: 0.55, idx: 3 });
  bell(V, t + T(V, 0.11), { f: 1320, d: 1.0, g: 0.3, wet: 0.55 });
  sparkle(V, t + T(V, 0.08), { n: 4, f0: 3000, f1: 6500, span: 0.3, g: 0.15, wet: 0.5 });
}, { var: 0.03, lvl: -2 });

S('drop_rare', (V, t) => {
  thump(V, t, { f: 150, f2: 48, d: 0.45, g: 1.0, wet: 0.2 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 1500, f2: 250, a: 0.002, d: 0.2, g: 0.7 });
  [76, 79, 83, 88].forEach((m, i) => bell(V, t + T(V, 0.07 + i * 0.075), { f: n(m), d: i === 3 ? 2.2 : 0.9, g: 0.5, wet: 0.6, idx: 3.2, hum: i === 3 }));
  whoosh(V, t + T(V, 0.05), { f: 1200, f2: 8000, a: 0.45, d: 0.35, q: 3, g: 0.18, wet: 0.5 });
  sparkle(V, t + T(V, 0.1), { n: 12, f0: 2500, f1: 8000, span: 1.0, g: 0.22, rise: true, wet: 0.6 });
}, { var: 0.02, lvl: 1 });

S('drop_relic', (V, t) => {
  thump(V, t, { f: 110, f2: 28, d: 1.1, g: 1.1, wet: 0.3 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 2000, f2: 150, a: 0.002, d: 0.5, g: 0.7, wet: 0.3 });
  metal(V, t, { f: 98, d: 3.0, g: 0.5, ratios: [1, 2.0, 2.76, 4.07, 5.4], wet: 0.5, tick: 0 });
  growl(V, t + T(V, 0.1), { f0: n(50), dur: 1.4, a: 0.7, r: 1.2, v1: VOWELS.o, v2: VOWELS.a, vib: { r: 5, d: 14, delay: 0.3 }, g: 0.45, boost: 3, wet: 0.6 });
  [74, 78, 81, 86, 90, 93].forEach((m, i) => bell(V, t + T(V, 0.12 + i * 0.09), { f: n(m), d: i === 5 ? 3.2 : 1.3, g: i === 5 ? 0.55 : 0.45, wet: 0.7, idx: 3.4, hum: i === 5 }));
  noise(V, t + T(V, 0.05), { filter: 'bandpass', f: 600, f2: 9000, q: 2.5, ft: 1.2, a: 0.7, d: 0.6, g: 0.22, wet: 0.5 });
  sparkle(V, t + T(V, 0.15), { n: 22, f0: 2500, f1: 9000, span: 1.7, d: 0.5, g: 0.22, rise: true, wet: 0.7 });
}, { var: 0.0, lvl: 3 });

function pickBase(V, t, f) {
  tone(V, t, { f: 520 * f, f2: 900 * f, glide: 0.05, a: 0.003, d: 0.09, g: 0.5 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 2200, q: 0.9, a: 0.008, d: 0.06, g: 0.25 });
}
S('pickup_common', (V, t) => {
  pickBase(V, t, 1);
  tone(V, t + T(V, 0.04), { f: 1760, a: 0.002, d: 0.14, g: 0.3, wet: 0.2 });
}, { var: 0.05, lvl: -4 });
S('pickup_magic', (V, t) => {
  pickBase(V, t, 1.1);
  bell(V, t + T(V, 0.04), { f: 1174.7, d: 0.7, g: 0.45, wet: 0.5 });
  bell(V, t + T(V, 0.1), { f: 1568, d: 0.8, g: 0.4, wet: 0.5 });
}, { var: 0.03, lvl: -3 });
S('pickup_rare', (V, t) => {
  pickBase(V, t, 1.2);
  [79, 83, 88].forEach((m, i) => bell(V, t + T(V, 0.03 + i * 0.07), { f: n(m), d: i === 2 ? 1.5 : 0.7, g: 0.5, wet: 0.6, idx: 3 }));
  sparkle(V, t + T(V, 0.1), { n: 6, f0: 3000, f1: 8000, span: 0.4, g: 0.2, rise: true, wet: 0.5 });
}, { var: 0.02, lvl: -1 });
S('pickup_relic', (V, t) => {
  pickBase(V, t, 1.3);
  thump(V, t, { f: 90, f2: 45, d: 0.5, g: 0.6, wet: 0.3 });
  [74, 78, 81, 86].forEach((m, i) => bell(V, t + T(V, 0.03 + i * 0.075), { f: n(m), d: i === 3 ? 2.6 : 1.0, g: 0.5, wet: 0.7, idx: 3.3, hum: i === 3 }));
  growl(V, t, { f0: n(62), dur: 0.5, a: 0.3, r: 0.9, v1: VOWELS.a, v2: VOWELS.o, vib: { r: 5, d: 12 }, g: 0.3, boost: 3, wet: 0.6 });
  sparkle(V, t + T(V, 0.1), { n: 14, f0: 2500, f1: 9000, span: 1.0, g: 0.2, rise: true, wet: 0.7 });
}, { var: 0.0, lvl: 1 });

// =====================================================================  PLAYER COMBAT
S('swing_light', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 700, f2: 3000, q: 1.5, ft: 0.1, a: 0.025, d: 0.09, g: 0.7 });
  noise(V, t + T(V, 0.03), { filter: 'highpass', f: 5000, a: 0.02, d: 0.06, g: 0.15 });
}, { var: 0.06, lvl: -2 });

S('swing_heavy', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 300, f2: 1800, q: 1.3, ft: 0.2, a: 0.07, d: 0.18, g: 0.9 });
  tone(V, t, { f: 120, f2: 55, glide: 0.25, a: 0.06, d: 0.2, g: 0.45, type: 'triangle' });
  noise(V, t + T(V, 0.08), { filter: 'highpass', f: 3500, a: 0.05, d: 0.1, g: 0.15 });
}, { var: 0.05, lvl: -1 });

S('hit_flesh', (V, t) => {
  thump(V, t, { f: 180, f2: 55, d: 0.17, g: 1.0 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 1600, f2: 250, q: 0.7, a: 0.001, d: 0.11, g: 0.9 });
  noise(V, t, { filter: 'bandpass', f: 2400, q: 0.9, a: 0.0006, d: 0.04, g: 0.9 });
  noise(V, t, { filter: 'highpass', f: 5500, a: 0.0005, d: 0.012, g: 0.4 });
}, { var: 0.08, lvl: 0 });

S('hit_metal', (V, t) => {
  const f = rr(V, 700, 1000);
  metal(V, t, { f, d: 0.5, g: 0.9, wet: 0.25 });
  thump(V, t, { f: 200, f2: 80, d: 0.08, g: 0.6 });
  noise(V, t, { filter: 'highpass', f: 3000, a: 0.0005, d: 0.03, g: 0.6 });
}, { var: 0.07, lvl: 0 });

S('hit_crit', (V, t) => {
  thump(V, t, { f: 150, f2: 40, d: 0.4, g: 1.1, wet: 0.15 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 2200, f2: 200, a: 0.001, d: 0.2, g: 0.9 });
  noise(V, t, { filter: 'highpass', f: 4500, a: 0.0005, d: 0.05, g: 0.8 });
  metal(V, t, { f: 1100, d: 0.6, g: 0.7, wet: 0.3 });
  bell(V, t + T(V, 0.01), { f: 1760, d: 0.9, g: 0.4, wet: 0.45, idx: 3.5 });
  sparkle(V, t + T(V, 0.02), { n: 5, f0: 3500, f1: 8500, span: 0.2, g: 0.15, wet: 0.4 });
}, { var: 0.05, lvl: 2 });

S('block', (V, t) => {
  metal(V, t, { f: rr(V, 480, 620), d: 0.4, g: 0.8, wet: 0.2, ratios: [1, 1.5, 2.1, 2.9, 4.1] });
  thump(V, t, { f: 220, f2: 90, d: 0.1, g: 0.8 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1200, q: 1, a: 0.0006, d: 0.05, g: 0.6 });
}, { var: 0.06, lvl: 0 });

S('arrow_release', (V, t) => {
  tone(V, t, { type: 'triangle', f: 330, f2: 190, glide: 0.1, a: 0.001, d: 0.2, g: 0.6, lp: { f: 2200, q: 2 } });
  noise(V, t, { color: 'white', filter: 'bandpass', f: 4500, f2: 1800, q: 1.2, ft: 0.12, a: 0.004, d: 0.14, g: 0.6 });
  noise(V, t, { filter: 'bandpass', f: 1600, q: 2, a: 0.0006, d: 0.02, g: 0.5 });
}, { var: 0.06, lvl: -2 });

S('arrow_hit', (V, t) => {
  noise(V, t, { filter: 'bandpass', f: 1000, q: 1.2, a: 0.0006, d: 0.04, g: 0.9 });
  thump(V, t, { f: 330, f2: 120, d: 0.09, g: 0.8 });
  tone(V, t + T(V, 0.005), { f: 1300, a: 0.001, d: 0.09, g: 0.15, type: 'triangle', vib: { r: 40, d: 60, delay: 0, ramp: 0.01 } });
}, { var: 0.08, lvl: -1 });

S('trap_set', (V, t) => {
  metal(V, t, { f: 2000, d: 0.12, g: 0.5, ratios: [1, 1.7, 2.9, 4.3], wet: 0.1 });
  metal(V, t + T(V, 0.09), { f: 1650, d: 0.12, g: 0.5, ratios: [1, 1.7, 2.9, 4.3], wet: 0.1 });
  tone(V, t + T(V, 0.15), { type: 'triangle', f: 280, f2: 520, glide: 0.08, a: 0.002, d: 0.12, g: 0.25 });
  thump(V, t + T(V, 0.18), { f: 150, f2: 80, d: 0.08, g: 0.4 });
}, { var: 0.05, lvl: -3 });

S('trap_trigger', (V, t) => {
  noise(V, t, { filter: 'highpass', f: 2500, a: 0.0005, d: 0.06, g: 0.9 });
  metal(V, t, { f: 1300, d: 0.5, g: 0.8, wet: 0.2 });
  thump(V, t, { f: 160, f2: 60, d: 0.15, g: 0.8 });
  whoosh(V, t, { f: 800, f2: 4000, a: 0.01, d: 0.12, g: 0.5 });
}, { var: 0.05, lvl: 0 });

S('dash', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 400, f2: 3200, q: 1.1, ft: 0.15, a: 0.05, d: 0.22, g: 0.9 });
  noise(V, t + T(V, 0.03), { filter: 'highpass', f: 4500, f2: 2500, a: 0.05, d: 0.15, g: 0.18 });
  tone(V, t, { f: 90, f2: 60, a: 0.04, d: 0.18, g: 0.25 });
}, { var: 0.05, lvl: -2 });

S('leap_land', (V, t) => {
  thump(V, t, { f: 120, f2: 40, d: 0.3, g: 1.0 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 1400, f2: 200, a: 0.001, d: 0.25, g: 0.8 });
  noise(V, t + T(V, 0.02), { filter: 'highpass', f: 3500, a: 0.01, d: 0.1, g: 0.2 });
}, { var: 0.06, lvl: 0 });

S('slam', (V, t) => {
  thump(V, t, { f: 85, f2: 28, d: 1.0, g: 1.2, wet: 0.25 });
  thump(V, t, { f: 170, f2: 50, d: 0.3, g: 0.8 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 1800, f2: 120, ft: 0.6, a: 0.001, d: 0.7, g: 1.0, wet: 0.2 });
  noise(V, t, { filter: 'highpass', f: 3500, a: 0.0005, d: 0.06, g: 0.7 });
  noise(V, t + T(V, 0.05), { color: 'brown', filter: 'lowpass', f: 160, a: 0.05, d: 0.9, g: 1.0 });
  for (let i = 0; i < 6; i++) tone(V, t + T(V, 0.1 + V.rng() * 0.4), { f: rr(V, 400, 1500), f2: rr(V, 150, 400), a: 0.001, d: 0.04, g: 0.1, type: 'square' });
}, { var: 0.05, lvl: 2 });

S('whirlwind', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 500, q: 1.6, a: 0.12, hold: 0.45, d: 0.35, g: 0.9, flfo: { r: 5.5, d: 380 } });
  noise(V, t, { filter: 'bandpass', f: 2500, q: 1.2, a: 0.15, hold: 0.4, d: 0.35, g: 0.3, flfo: { r: 5.5, d: 900 } });
  tone(V, t, { f: 110, f2: 160, glide: 0.5, a: 0.15, hold: 0.4, d: 0.3, g: 0.3, type: 'triangle', vib: { r: 5.5, d: 120, delay: 0 } });
}, { var: 0.05, lvl: -1 });

S('warcry', (V, t) => {
  const f = rr(V, 135, 150);
  growl(V, t, { f0: f, dur: 0.6, a: 0.04, r: 0.3, contour: [[0.15, 1.25], [0.6, 1.15], [1, 0.9]], v1: VOWELS.a, v2: VOWELS.o, rasp: 0.35, raspf: 1500, dist: 3, jit: 15, am: { r: 70, d: 0.25 }, wet: 0.35, g: 1.0, boost: 4 });
  growl(V, t, { f0: f * 0.5, dur: 0.6, a: 0.05, r: 0.3, v1: VOWELS.o, g: 0.6, wet: 0.3, boost: 3 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1500, q: 0.7, a: 0.03, d: 0.5, g: 0.25, wet: 0.3 });
}, { var: 0.04, lvl: 0 });

S('shield_bash', (V, t) => {
  thump(V, t, { f: 140, f2: 45, d: 0.3, g: 1.0 });
  metal(V, t, { f: rr(V, 420, 520), d: 0.45, g: 0.8, wet: 0.2, ratios: [1, 1.5, 2.1, 2.9, 4.1] });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 2000, f2: 300, a: 0.001, d: 0.14, g: 0.8 });
  noise(V, t, { filter: 'highpass', f: 4000, a: 0.0005, d: 0.03, g: 0.5 });
}, { var: 0.05, lvl: 1 });

// ----- magic
S('fire_cast', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 400, f2: 2800, q: 1.0, ft: 0.35, a: 0.12, d: 0.3, g: 0.8, wet: 0.2 });
  noiseAM(V, t, { color: 'white', filter: 'highpass', f: 3000, am: { r: 28, d: 0.9, type: 'sawtooth' }, a: 0.1, d: 0.3, g: 0.25 });
  tone(V, t, { f: 90, f2: 150, glide: 0.35, a: 0.1, d: 0.25, g: 0.5, type: 'triangle' });
  crackle(V, t + T(V, 0.1), { dur: 0.35, rate: 60, g: 0.5, f: 3500, decay: 1 });
  bell(V, t + T(V, 0.28), { f: 660, d: 0.5, g: 0.2, wet: 0.4, idx: 4 });
}, { var: 0.05, lvl: 0 });

S('fire_hit', (V, t) => {
  thump(V, t, { f: 140, f2: 50, d: 0.18, g: 0.8 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 800, f2: 3500, q: 0.9, ft: 0.1, a: 0.002, d: 0.22, g: 0.9, wet: 0.2 });
  crackle(V, t + T(V, 0.03), { dur: 0.3, rate: 70, g: 0.6, decay: 1.2 });
}, { var: 0.06, lvl: 0 });

S('fire_explode', (V, t) => {
  thump(V, t, { f: 100, f2: 32, d: 0.7, g: 1.1, wet: 0.2 });
  noise(V, t, { color: 'white', filter: 'lowpass', f: 6000, f2: 250, ft: 0.5, a: 0.001, d: 0.7, g: 0.9, wet: 0.3 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 600, f2: 2400, q: 0.8, a: 0.03, d: 0.5, g: 0.5 });
  crackle(V, t + T(V, 0.1), { dur: 0.9, rate: 70, g: 0.5, decay: 1.3 });
}, { var: 0.05, lvl: 2 });

S('frost_cast', (V, t) => {
  [88, 91, 95, 100].forEach((m, i) => bell(V, t + T(V, i * 0.055), { f: n(m), d: 0.7, g: 0.4, wet: 0.55, ratio: 2.76, idx: 2.5 }));
  noise(V, t, { filter: 'highpass', f: 4000, f2: 9000, ft: 0.3, a: 0.1, d: 0.3, g: 0.2, wet: 0.4 });
  tone(V, t, { f: 300, f2: 700, glide: 0.3, a: 0.1, d: 0.2, g: 0.2, type: 'triangle', wet: 0.3 });
}, { var: 0.04, lvl: 0 });

S('frost_nova', (V, t) => {
  thump(V, t, { f: 90, f2: 45, d: 0.5, g: 0.9, wet: 0.3 });
  noise(V, t, { filter: 'bandpass', f: 1500, f2: 9000, q: 1.5, ft: 0.35, a: 0.02, d: 0.55, g: 0.8, wet: 0.4 });
  [84, 88, 91, 96, 100].forEach((m, i) => bell(V, t + T(V, 0.03 + i * 0.045), { f: n(m), d: 1.0, g: 0.4, wet: 0.65, ratio: 2.76, idx: 3 }));
  sparkle(V, t + T(V, 0.05), { n: 12, f0: 4000, f1: 10000, span: 0.5, g: 0.2, wet: 0.5 });
}, { var: 0.03, lvl: 1 });

S('ice_shatter', (V, t) => {
  noise(V, t, { filter: 'highpass', f: 3500, a: 0.0006, d: 0.1, g: 0.8, wet: 0.2 });
  thump(V, t, { f: 200, f2: 70, d: 0.14, g: 0.6 });
  for (let i = 0; i < 14; i++) {
    const tt = t + T(V, V.rng() * 0.22), f = rr(V, 2500, 9000);
    tone(V, tt, { f, a: 0.0008, d: rr(V, 0.05, 0.2), g: rr(V, 0.15, 0.4), wet: 0.4 });
    if (i % 2 === 0) tone(V, tt, { f: f * 1.5, a: 0.0008, d: 0.06, g: 0.15, wet: 0.3 });
  }
  noise(V, t + T(V, 0.03), { color: 'white', filter: 'bandpass', f: 7000, q: 1.2, a: 0.002, d: 0.2, g: 0.25, wet: 0.3 });
}, { var: 0.05, lvl: 0 });

S('lightning_zap', (V, t) => {
  tone(V, t, { type: 'sawtooth', f: 1800, f2: 90, glide: 0.1, a: 0.001, d: 0.14, g: 0.5, dist: 6 });
  tone(V, t, { type: 'square', f: 500, f2: 140, glide: 0.2, a: 0.001, d: 0.2, g: 0.2, dist: 4 });
  noise(V, t, { filter: 'highpass', f: 3500, a: 0.0006, d: 0.12, g: 0.9, wet: 0.2 });
  noiseAM(V, t + T(V, 0.01), { filter: 'bandpass', f: 2200, q: 1.5, am: { r: 95, d: 1, type: 'square' }, a: 0.003, d: 0.2, g: 0.7 });
  crackle(V, t, { dur: 0.3, rate: 120, g: 0.7, decay: 1 });
  thump(V, t, { f: 120, f2: 50, d: 0.12, g: 0.4 });
}, { var: 0.06, lvl: 0 });

S('chain_lightning', (V, t) => {
  for (let i = 0; i < 4; i++) {
    const tt = t + T(V, i * 0.085);
    const sv = subVoice(V, { pan: (i % 2 ? 1 : -1) * 0.5 * (1 - i * 0.15), gain: 1 - i * 0.12 });
    tone(sv, tt, { type: 'sawtooth', f: 1500 - i * 150, f2: 100, glide: 0.1, a: 0.001, d: 0.13, g: 0.45, dist: 6 });
    noise(sv, tt, { filter: 'highpass', f: 3500, a: 0.0006, d: 0.1, g: 0.8 });
    noiseAM(sv, tt, { filter: 'bandpass', f: 2000, q: 1.5, am: { r: 90, d: 1, type: 'square' }, a: 0.003, d: 0.16, g: 0.5 });
  }
  crackle(V, t, { dur: 0.6, rate: 130, g: 0.6, decay: 1 });
  thump(V, t, { f: 100, f2: 40, d: 0.5, g: 0.5, wet: 0.3 });
  noise(V, t + T(V, 0.1), { color: 'brown', filter: 'lowpass', f: 300, a: 0.05, d: 0.5, g: 0.5, wet: 0.4 });
}, { var: 0.05, lvl: 1 });

S('meteor_fall', (V, t) => {
  tone(V, t, { type: 'sawtooth', f: 2400, f2: 260, glide: 1.1, a: 0.1, d: 1.2, g: 0.18, lp: { f: 3000, f2: 600, t: 1.2 } });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 600, f2: 3000, q: 0.7, ft: 1.2, a: 1.0, d: 0.3, g: 0.8, wet: 0.2 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 140, a: 1.1, d: 0.3, g: 0.8 });
  tone(V, t, { f: 50, f2: 90, glide: 1.2, a: 1.0, d: 0.3, g: 0.4 });
}, { var: 0.03, lvl: 0 });

S('meteor_impact', (V, t) => {
  thump(V, t, { f: 80, f2: 24, d: 1.5, g: 1.3, wet: 0.3 });
  thump(V, t, { f: 180, f2: 45, d: 0.4, g: 0.9 });
  noise(V, t, { color: 'white', filter: 'lowpass', f: 5000, f2: 130, ft: 0.9, a: 0.001, d: 1.3, g: 1.0, wet: 0.35 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 200, a: 0.02, d: 1.6, g: 1.0, wet: 0.2 });
  crackle(V, t + T(V, 0.15), { dur: 1.2, rate: 70, g: 0.5, decay: 1.3 });
  for (let i = 0; i < 10; i++) tone(V, t + T(V, 0.1 + V.rng() * 0.8), { f: rr(V, 300, 1800), f2: rr(V, 80, 300), a: 0.001, d: 0.06, g: 0.12, type: 'square' });
}, { var: 0.04, lvl: 3 });

S('blink', (V, t) => {
  tone(V, t, { f: 250, f2: 2600, glide: 0.1, a: 0.002, d: 0.12, g: 0.3, type: 'triangle', wet: 0.3 });
  noise(V, t, { filter: 'bandpass', f: 1000, f2: 7000, q: 1.5, ft: 0.1, a: 0.01, d: 0.1, g: 0.5 });
  bell(V, t + T(V, 0.06), { f: 1760, d: 0.5, g: 0.3, wet: 0.5, ratio: 2.76 });
  thump(V, t + T(V, 0.11), { f: 260, f2: 90, d: 0.08, g: 0.5 });
  noise(V, t + T(V, 0.11), { color: 'pink', filter: 'bandpass', f: 3000, f2: 800, q: 1, a: 0.002, d: 0.14, g: 0.4 });
}, { var: 0.05, lvl: -1 });

S('barrier_up', (V, t) => {
  [62, 69, 74].forEach((m) => stack(V, t, { f: n(m), osc: [{ type: 'sine' }, { type: 'triangle', det: 6, g: 0.5 }], a: 0.3, dur: 0.3, rel: 0.6, aexp: true, g: 0.3, wet: 0.5 }));
  [81, 86, 90].forEach((m, i) => bell(V, t + T(V, 0.05 + i * 0.1), { f: n(m), d: 1.2, g: 0.4, wet: 0.6, ratio: 2.76 }));
  whoosh(V, t, { f: 500, f2: 4500, a: 0.4, d: 0.3, q: 3, g: 0.3, wet: 0.4 });
  noise(V, t + T(V, 0.35), { filter: 'bandpass', f: 4500, q: 4, a: 0.01, d: 0.4, g: 0.15, wet: 0.5 });
  thump(V, t + T(V, 0.35), { f: 100, f2: 60, d: 0.3, g: 0.5 });
}, { var: 0.03, lvl: 0 });

S('heal', (V, t) => {
  [79, 83, 86, 91].forEach((m, i) => bell(V, t + T(V, i * 0.085), { f: n(m), d: i === 3 ? 1.4 : 0.8, g: 0.5, wet: 0.55, ratio: 2.0, idx: 1.8, hum: i === 3 }));
  [67, 74, 79].forEach((m) => stack(V, t, { f: n(m), osc: [{ type: 'sine' }], a: 0.25, dur: 0.35, rel: 0.6, aexp: true, g: 0.22, wet: 0.5 }));
  sparkle(V, t + T(V, 0.1), { n: 8, f0: 3500, f1: 8500, span: 0.6, g: 0.16, rise: true, wet: 0.5 });
}, { var: 0.03, lvl: -1 });

S('buff', (V, t) => {
  [69, 76].forEach((m, i) => bell(V, t + T(V, i * 0.1), { f: n(m + 12), d: i ? 1.2 : 0.7, g: 0.5, wet: 0.5, idx: 2.5 }));
  whoosh(V, t, { f: 400, f2: 3500, a: 0.2, d: 0.3, g: 0.35, q: 2, wet: 0.3 });
  tone(V, t, { f: 150, f2: 300, glide: 0.25, a: 0.05, d: 0.3, g: 0.3, type: 'triangle' });
  sparkle(V, t + T(V, 0.15), { n: 5, f0: 3000, f1: 8000, span: 0.3, g: 0.14, rise: true, wet: 0.5 });
}, { var: 0.03, lvl: -1 });

S('debuff', (V, t) => {
  stack(V, t, { f: 180, f2: 90, glide: 0.4, osc: [{ type: 'sawtooth' }, { type: 'sawtooth', det: 40 }], lp: { f: 1200, f2: 200, t: 0.4 }, a: 0.01, d: 0.45, g: 0.5, dist: 3, wet: 0.2 });
  bell(V, t, { f: 311, d: 0.7, g: 0.3, wet: 0.45, ratio: 1.41, idx: 3 });
  bell(V, t + T(V, 0.03), { f: 329.6, d: 0.7, g: 0.25, wet: 0.45, ratio: 1.41 });
  noise(V, t, { filter: 'bandpass', f: 1500, f2: 250, q: 3, a: 0.01, d: 0.4, g: 0.35 });
}, { var: 0.04, lvl: -1 });

S('poison_hit', (V, t) => {
  thump(V, t, { f: 160, f2: 60, d: 0.1, g: 0.6 });
  noise(V, t, { filter: 'bandpass', f: 4500, f2: 2500, q: 2, a: 0.02, d: 0.35, g: 0.5 });
  for (let i = 0; i < 5; i++) { const f = rr(V, 250, 500); tone(V, t + T(V, 0.03 + i * rr(V, 0.04, 0.07)), { f, f2: f * 2, glide: 0.05, a: 0.003, d: 0.07, g: 0.35, wet: 0.2 }); }
  noiseAM(V, t, { filter: 'bandpass', f: 600, f2: 1200, q: 5, am: { r: 15, d: 0.8 }, a: 0.01, d: 0.3, g: 0.4 });
}, { var: 0.05, lvl: -1 });

// ----- player voice
S('player_hurt', (V, t) => {
  const v = Math.floor(V.rng() * 3);
  const base = [150, 175, 130][v] * rr(V, 0.97, 1.03);
  const vow = [[VOWELS.e, VOWELS.a], [VOWELS.a, VOWELS.ae], [VOWELS.uh, VOWELS.o]][v];
  growl(V, t, { f0: base, dur: 0.17 + v * 0.03, a: 0.012, r: 0.12, contour: [[0.25, 1.22], [1, 0.8]], v1: vow[0], v2: vow[1], rasp: 0.35, raspf: 1200, jit: 12, boost: 4, g: 1, wet: 0.12, dist: 2 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 1300, q: 0.9, a: 0.004, d: 0.1, g: 0.35 });
  thump(V, t, { f: 130, f2: 60, d: 0.08, g: 0.35 });
}, { var: 0.0, lvl: 0 });

S('player_death', (V, t) => {
  growl(V, t, { f0: 150, f0b: 65, dur: 0.9, a: 0.03, r: 0.5, v1: VOWELS.a, v2: VOWELS.u, rasp: 0.25, raspf: 900, jit: 18, vib: { r: 5, d: 25, delay: 0.3 }, boost: 4, g: 1, wet: 0.4, dist: 1.5 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 900, f2: 300, q: 0.8, a: 0.02, d: 0.9, g: 0.2, wet: 0.3 });
  thump(V, t + T(V, 0.75), { f: 90, f2: 35, d: 0.5, g: 0.9, wet: 0.3 });
  noise(V, t + T(V, 0.75), { color: 'pink', filter: 'lowpass', f: 900, f2: 150, a: 0.005, d: 0.3, g: 0.5 });
}, { var: 0.03, lvl: 1 });

S('footstep_stone', (V, t) => {
  noise(V, t, { filter: 'bandpass', f: 1700, q: 1.2, a: 0.001, d: 0.045, g: 0.7 });
  thump(V, t, { f: 150, f2: 70, d: 0.07, g: 0.7 });
  noise(V, t + T(V, 0.004), { filter: 'highpass', f: 6000, a: 0.001, d: 0.025, g: 0.2 });
}, { var: 0.12, lvl: -10 });

S('footstep_grass', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 3200, q: 0.5, a: 0.012, d: 0.11, g: 0.7 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 800, q: 0.8, a: 0.004, d: 0.08, g: 0.5 });
  thump(V, t, { f: 110, f2: 60, d: 0.06, g: 0.4 });
}, { var: 0.12, lvl: -10 });

S('footstep_water', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 900, f2: 3000, q: 1.2, ft: 0.1, a: 0.004, d: 0.16, g: 0.7, wet: 0.15 });
  thump(V, t, { f: 130, f2: 70, d: 0.07, g: 0.45 });
  const f = rr(V, 350, 700);
  tone(V, t + T(V, 0.05), { f, f2: f * 2.2, glide: 0.05, a: 0.004, d: 0.08, g: 0.3, wet: 0.2 });
}, { var: 0.1, lvl: -8 });

// =====================================================================  MONSTERS
const FAMILY = {};
function fam(name, g, h, d, meta = {}) {
  S('growl_' + name, g, { var: 0.08, lvl: -1, ...meta });
  S('hurt_' + name, h, { var: 0.08, lvl: -1, ...meta });
  S('death_' + name, d, { var: 0.06, lvl: 0, ...meta });
}

fam('beast',
  (V, t) => {
    growl(V, t, { f0: rr(V, 78, 95), f0b: 55, dur: 0.75, a: 0.09, r: 0.3, v1: [650, 1000, 2400], v2: VOWELS.o, am: { r: 34, d: 0.75 }, rasp: 0.55, raspf: 1100, dist: 5, sub: 0.5, jit: 20, wet: 0.2, g: 1, boost: 4 });
    noise(V, t, { color: 'pink', filter: 'lowpass', f: 500, a: 0.15, d: 0.65, g: 0.35 });
  },
  (V, t) => {
    growl(V, t, { f0: 250, contour: [[0.2, 1.3], [1, 0.7]], dur: 0.22, a: 0.008, r: 0.1, v1: VOWELS.a, v2: VOWELS.e, am: { r: 55, d: 0.4 }, rasp: 0.35, dist: 3, wet: 0.12, g: 1, boost: 4 });
    noise(V, t, { filter: 'bandpass', f: 1800, q: 0.9, a: 0.003, d: 0.1, g: 0.35 });
  },
  (V, t) => {
    growl(V, t, { f0: 150, f0b: 42, dur: 1.0, a: 0.03, r: 0.5, v1: VOWELS.a, v2: VOWELS.u, am: { r: 30, r2: 8, d: 0.7 }, rasp: 0.4, raspf: 900, dist: 4, sub: 0.4, jit: 18, wet: 0.3, g: 1, boost: 4 });
    noise(V, t + T(V, 0.4), { color: 'pink', filter: 'bandpass', f: 700, f2: 300, q: 1.2, a: 0.05, d: 0.8, g: 0.2 });
    thump(V, t + T(V, 0.85), { f: 80, f2: 35, d: 0.3, g: 0.5 });
  });

fam('undead',
  (V, t) => {
    growl(V, t, { f0: rr(V, 100, 112), f0b: 84, dur: 1.0, a: 0.25, r: 0.4, v1: VOWELS.o, v2: VOWELS.u, vib: { r: 4.3, d: 35, delay: 0.15 }, rasp: 0.2, raspf: 900, am: { r: 5, d: 0.35 }, wet: 0.5, g: 1, boost: 4 });
    noise(V, t, { filter: 'bandpass', f: 600, q: 5, a: 0.25, d: 0.8, g: 0.2, wet: 0.5 });
  },
  (V, t) => {
    growl(V, t, { f0: 175, f0b: 115, dur: 0.28, a: 0.02, r: 0.18, v1: VOWELS.o, v2: VOWELS.ae, rasp: 0.45, raspf: 1000, vib: { r: 6, d: 30, delay: 0 }, wet: 0.45, g: 1, boost: 4 });
    noise(V, t, { filter: 'bandpass', f: 2200, q: 2, a: 0.004, d: 0.1, g: 0.25, wet: 0.2 });
  },
  (V, t) => {
    growl(V, t, { f0: 130, f0b: 55, dur: 1.4, a: 0.12, r: 0.6, v1: VOWELS.a, v2: VOWELS.u, vib: { r: 4.5, d: 50, delay: 0.1, ramp: 0.8 }, rasp: 0.3, raspf: 800, am: { r: 6, d: 0.5 }, wet: 0.55, g: 1, boost: 4 });
    for (let i = 0; i < 6; i++) noise(V, t + T(V, 0.3 + V.rng() * 0.9), { filter: 'bandpass', f: rr(V, 1500, 3500), q: 3, a: 0.001, d: 0.03, g: 0.35, wet: 0.3 });
    thump(V, t + T(V, 1.05), { f: 70, f2: 35, d: 0.3, g: 0.35 });
  });

fam('construct',
  (V, t) => {
    stack(V, t, { f: 55, f2: 78, glide: 0.8, osc: [{ type: 'sawtooth' }, { type: 'square', det: 12, g: 0.6 }], lp: { f: 500, f2: 900, t: 0.8, q: 2 }, a: 0.08, dur: 0.6, rel: 0.25, g: 0.7, dist: 4, wet: 0.15 });
    noiseAM(V, t, { filter: 'bandpass', f: 500, f2: 1000, q: 4, am: { r: 22, d: 0.9, type: 'square' }, a: 0.1, d: 0.8, g: 0.5 });
    metal(V, t + T(V, 0.05), { f: 140, d: 0.4, g: 0.5, wet: 0.2 });
    metal(V, t + T(V, 0.5), { f: 160, d: 0.3, g: 0.3, wet: 0.2 });
  },
  (V, t) => {
    metal(V, t, { f: rr(V, 280, 360), d: 0.45, g: 0.9, wet: 0.2 });
    noiseAM(V, t, { filter: 'bandpass', f: 1300, q: 3, am: { r: 45, d: 1, type: 'square' }, a: 0.003, d: 0.18, g: 0.5 });
    thump(V, t, { f: 120, f2: 60, d: 0.1, g: 0.5 });
  },
  (V, t) => {
    [260, 200, 150, 110].forEach((f, i) => metal(V, t + T(V, i * 0.13 + V.rng() * 0.03), { f: f * rr(V, 0.95, 1.05), d: 0.5, g: 0.7 - i * 0.1, wet: 0.3 }));
    stack(V, t, { f: 90, f2: 28, glide: 0.9, osc: [{ type: 'sawtooth' }, { type: 'square', det: 10, g: 0.6 }], lp: { f: 700, f2: 120, t: 0.9 }, a: 0.01, d: 1.0, g: 0.5, dist: 3 });
    noise(V, t + T(V, 0.1), { color: 'brown', filter: 'lowpass', f: 700, f2: 150, a: 0.01, d: 0.8, g: 0.9, wet: 0.2 });
    for (let i = 0; i < 8; i++) noise(V, t + T(V, 0.2 + V.rng() * 0.7), { filter: 'bandpass', f: rr(V, 1000, 3000), q: 2, a: 0.001, d: 0.04, g: 0.3 });
    thump(V, t + T(V, 0.35), { f: 90, f2: 30, d: 0.5, g: 0.8 });
  });

fam('spirit',
  (V, t) => {
    const f = rr(V, 440, 520);
    stack(V, t, { f, f2: f * 1.6, glide: 0.5, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.12 }, { type: 'triangle', det: 10, g: 0.25 }], vib: { r: 5.5, d: 45, delay: 0.05 }, a: 0.2, dur: 0.5, rel: 0.4, aexp: true, g: 0.7, wet: 0.65, echo: 0.2 });
    stack(V, t + T(V, 0.5), { f: f * 1.6, f2: f * 0.8, glide: 0.5, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.1 }], vib: { r: 5.5, d: 55, delay: 0 }, a: 0.05, dur: 0.3, rel: 0.5, aexp: true, g: 0.6, wet: 0.65 });
    noise(V, t, { filter: 'bandpass', f: 1800, f2: 1200, q: 5, a: 0.3, hold: 0.3, d: 0.5, g: 0.4, wet: 0.6 });
  },
  (V, t) => {
    const f = rr(V, 700, 820);
    stack(V, t, { f, f2: f * 0.65, glide: 0.25, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.15 }], vib: { r: 7, d: 60, delay: 0 }, a: 0.01, dur: 0.12, rel: 0.2, g: 0.7, wet: 0.65 });
    noise(V, t, { filter: 'bandpass', f: 2800, q: 4, a: 0.005, d: 0.2, g: 0.3, wet: 0.5 });
  },
  (V, t) => {
    const f = rr(V, 650, 750);
    stack(V, t, { f, f2: f * 0.28, glide: 1.4, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.12 }, { type: 'triangle', det: 12, g: 0.25 }], vib: { r: 5, d: 70, delay: 0.1, ramp: 1 }, a: 0.05, dur: 1.2, rel: 0.5, aexp: true, g: 0.7, wet: 0.7, echo: 0.2 });
    noise(V, t, { filter: 'bandpass', f: 2200, f2: 500, q: 4, a: 0.1, hold: 0.4, d: 1.0, g: 0.35, wet: 0.6 });
    sparkle(V, t + T(V, 0.3), { n: 8, f0: 2500, f1: 7000, span: 1.2, g: 0.12, d: 0.5, wet: 0.7 });
  }, { rev: 1 });

fam('insect',
  (V, t) => {
    growl(V, t, { f0: rr(V, 190, 230), dur: 0.6, a: 0.04, r: 0.15, types: ['sawtooth', 'square'], v1: [900, 1800, 3200], am: { r: 58, d: 0.9 }, rasp: 0.25, raspf: 3000, boost: 4, wet: 0.1, g: 0.9, jit: 40 });
    for (let i = 0; i < 9; i++) tone(V, t + T(V, 0.03 + i * rr(V, 0.045, 0.075)), { f: rr(V, 2200, 3200), f2: 1500, glide: 0.01, a: 0.001, d: 0.012, g: 0.3, type: 'square', lp: { f: 5000 } });
  },
  (V, t) => {
    for (let i = 0; i < 6; i++) tone(V, t + T(V, i * 0.028), { f: rr(V, 2400, 3600) + i * 150, f2: 1800, glide: 0.012, a: 0.001, d: 0.016, g: 0.4, type: 'square', lp: { f: 6000 } });
    stack(V, t + T(V, 0.05), { f: 2300, f2: 3200, glide: 0.12, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.2 }], vib: { r: 40, d: 100, delay: 0 }, a: 0.005, dur: 0.1, rel: 0.1, g: 0.4 });
    noise(V, t, { filter: 'bandpass', f: 4000, q: 1.5, a: 0.002, d: 0.08, g: 0.3 });
  },
  (V, t) => {
    noise(V, t, { color: 'pink', filter: 'bandpass', f: 1400, f2: 500, q: 1, a: 0.002, d: 0.15, g: 0.6 });
    growl(V, t, { f0: 250, f0b: 70, dur: 0.8, a: 0.01, r: 0.25, types: ['sawtooth', 'square'], v1: [900, 1800, 3200], am: { r: 60, r2: 10, d: 0.9 }, rasp: 0.2, raspf: 3000, boost: 4, wet: 0.1, g: 0.9, jit: 40 });
    for (let i = 0; i < 10; i++) tone(V, t + T(V, 0.1 + i * rr(V, 0.05, 0.09)), { f: rr(V, 1800, 3000) * (1 - i * 0.04), a: 0.001, d: 0.012, g: 0.25, type: 'square', lp: { f: 5000 } });
  });

fam('demon',
  (V, t) => {
    growl(V, t, { f0: rr(V, 58, 68), f0b: 46, dur: 0.95, a: 0.12, r: 0.35, types: ['sawtooth', 'square'], v1: VOWELS.a, v2: VOWELS.o, am: { r: 22, d: 0.8 }, rasp: 0.85, raspf: 700, dist: 25, sub: 0.6, jit: 25, wet: 0.35, g: 0.9, boost: 3.5, q: [4, 5, 6], lp: 3000 });
    noise(V, t, { color: 'pink', filter: 'lowpass', f: 400, a: 0.2, d: 0.8, g: 0.4, wet: 0.2 });
  },
  (V, t) => {
    growl(V, t, { f0: 150, f0b: 100, dur: 0.3, a: 0.01, r: 0.12, types: ['sawtooth', 'square'], v1: VOWELS.ae, v2: VOWELS.o, am: { r: 40, d: 0.6 }, rasp: 0.7, raspf: 900, dist: 20, wet: 0.2, g: 0.9, boost: 3.5 });
  },
  (V, t) => {
    growl(V, t, { f0: 85, f0b: 32, dur: 1.5, a: 0.04, r: 0.6, types: ['sawtooth', 'square'], v1: VOWELS.a, v2: VOWELS.u, am: { r: 28, r2: 6, d: 0.85 }, rasp: 0.7, raspf: 700, dist: 22, sub: 0.6, jit: 25, wet: 0.4, g: 0.9, boost: 3.5 });
    crackle(V, t + T(V, 0.4), { dur: 1.0, rate: 50, g: 0.4, decay: 1 });
    thump(V, t + T(V, 1.25), { f: 70, f2: 28, d: 0.5, g: 0.8, wet: 0.3 });
  });

fam('slime',
  (V, t) => {
    noiseAM(V, t, { filter: 'bandpass', f: 500, f2: 900, q: 6, am: { r: 14, d: 0.8 }, a: 0.08, d: 0.6, g: 0.5, wet: 0.15 });
    let tt = t;
    for (let i = 0; i < 7; i++) {
      const f = rr(V, 170, 380);
      tone(V, tt, { f, f2: f * rr(V, 1.8, 2.6), glide: 0.07, a: 0.004, d: rr(V, 0.06, 0.12), g: rr(V, 0.35, 0.6), wet: 0.2 });
      tt += T(V, 0.04 + V.rng() * 0.09);
    }
  },
  (V, t) => {
    noise(V, t, { filter: 'bandpass', f: 400, f2: 1800, q: 5, ft: 0.1, a: 0.003, d: 0.14, g: 0.9 });
    tone(V, t, { f: 240, f2: 760, glide: 0.08, a: 0.003, d: 0.14, g: 0.55, wet: 0.15 });
    noise(V, t + T(V, 0.05), { color: 'pink', filter: 'bandpass', f: 1200, q: 1, a: 0.002, d: 0.1, g: 0.3 });
    for (let i = 0; i < 3; i++) { const f = rr(V, 300, 600); tone(V, t + T(V, 0.1 + i * 0.05), { f, f2: f * 1.8, glide: 0.04, a: 0.003, d: 0.06, g: 0.3 }); }
  },
  (V, t) => {
    tone(V, t, { f: 520, f2: 100, glide: 0.9, a: 0.02, d: 1.0, g: 0.6, vib: { r: 12, d: 250, delay: 0, ramp: 0.2 }, wet: 0.2 });
    noiseAM(V, t, { color: 'pink', filter: 'bandpass', f: 1200, f2: 250, q: 3, am: { r: 12, d: 0.9 }, a: 0.02, d: 1.0, g: 0.7, wet: 0.15 });
    for (let i = 0; i < 9; i++) { const f = rr(V, 200, 520) * (1 - i * 0.05); tone(V, t + T(V, 0.1 + i * 0.1 + V.rng() * 0.04), { f, f2: f * 2, glide: 0.06, a: 0.004, d: 0.09, g: 0.35, wet: 0.2 }); }
    noise(V, t + T(V, 0.85), { color: 'pink', filter: 'lowpass', f: 900, f2: 200, a: 0.005, d: 0.25, g: 0.6 });
  });

fam('plant',
  (V, t) => {
    growl(V, t, { f0: rr(V, 115, 135), f0b: 190, dur: 0.7, a: 0.1, r: 0.2, v1: [500, 900, 1500], v2: [700, 1250, 1900], q: [14, 16, 18], am: { r: 15, d: 0.9, type: 'sawtooth' }, rasp: 0.2, jit: 40, boost: 6, wet: 0.2, g: 0.9 });
    noiseAM(V, t, { filter: 'highpass', f: 3000, am: { r: 9, d: 0.8 }, a: 0.1, d: 0.6, g: 0.3 });
    growl(V, t, { f0: 80, f0b: 70, dur: 0.7, a: 0.2, r: 0.3, v1: VOWELS.o, g: 0.4, wet: 0.2, boost: 4 });
  },
  (V, t) => {
    noise(V, t, { filter: 'bandpass', f: 3000, q: 2, a: 0.0006, d: 0.025, g: 0.9 });
    tone(V, t, { f: 900, f2: 280, glide: 0.04, a: 0.001, d: 0.06, g: 0.3, type: 'triangle' });
    noiseAM(V, t + T(V, 0.02), { filter: 'highpass', f: 3500, am: { r: 18, d: 0.9 }, a: 0.01, d: 0.18, g: 0.35 });
    growl(V, t + T(V, 0.03), { f0: 190, f0b: 140, dur: 0.18, a: 0.02, r: 0.1, v1: [500, 900, 1500], q: [14, 16, 18], am: { r: 25, d: 0.8, type: 'sawtooth' }, boost: 6, g: 0.5 });
  },
  (V, t) => {
    growl(V, t, { f0: 160, f0b: 70, dur: 1.2, a: 0.08, r: 0.4, v1: [500, 900, 1500], v2: [350, 600, 1300], q: [14, 16, 18], am: { r: 16, r2: 6, d: 0.9, type: 'sawtooth' }, rasp: 0.2, jit: 40, boost: 6, wet: 0.25, g: 0.9 });
    noiseAM(V, t, { filter: 'highpass', f: 2500, f2: 5000, am: { r: 10, d: 0.9 }, a: 0.2, hold: 0.4, d: 0.8, g: 0.35 });
    noise(V, t + T(V, 0.9), { color: 'pink', filter: 'lowpass', f: 600, f2: 150, a: 0.01, d: 0.3, g: 0.5 });
    thump(V, t + T(V, 1.0), { f: 90, f2: 45, d: 0.2, g: 0.4 });
  });

// ----- misc monster actions
S('howl', (V, t) => {
  const f = rr(V, 290, 330);
  stack(V, t, { f, f2: f * 1.8, glide: 0.8, osc: [{ type: 'sine' }, { type: 'triangle', m: 2, g: 0.2 }, { type: 'sine', m: 3, g: 0.08 }], vib: { r: 5.2, d: 30, delay: 0.5 }, lp: { f: 2000, q: 1 }, a: 0.3, dur: 1.2, rel: 0.7, aexp: true, g: 0.7, wet: 0.5, echo: 0.2 });
  stack(V, t + T(V, 1.4), { f: f * 1.8, f2: f * 0.9, glide: 0.8, osc: [{ type: 'sine' }, { type: 'triangle', m: 2, g: 0.2 }], vib: { r: 5.2, d: 40, delay: 0 }, a: 0.05, dur: 0.4, rel: 0.7, aexp: true, g: 0.6, wet: 0.5 });
  noise(V, t, { filter: 'bandpass', f: 1200, q: 3, a: 0.3, hold: 1.2, d: 0.8, g: 0.2, wet: 0.4 });
  growl(V, t, { f0: f * 0.5, f0b: f * 0.9, dur: 1.8, a: 0.4, r: 0.6, v1: VOWELS.o, g: 0.25, boost: 3, wet: 0.4 });
}, { var: 0.05, lvl: 0 });

S('screech', (V, t) => {
  fm(V, t, { f: 1400, f2: 2500, glide: 0.35, ratio: 1.5, idx: 1.5, idx2: 1.0, idxT: 0.5, type: 'sawtooth', a: 0.01, d: 0.55, g: 0.45, dist: 4, bp: { f: 2600, q: 0.8 }, wet: 0.2 });
  noise(V, t, { filter: 'bandpass', f: 3500, q: 1.5, a: 0.01, d: 0.5, g: 0.5 });
  stack(V, t, { f: 1900, f2: 3000, glide: 0.4, osc: [{ type: 'square' }], vib: { r: 55, d: 120, delay: 0 }, lp: { f: 5000 }, a: 0.01, d: 0.5, g: 0.2 });
}, { var: 0.06, lvl: 0 });

S('spit', (V, t) => {
  noise(V, t, { filter: 'bandpass', f: 3500, f2: 800, q: 2, ft: 0.1, a: 0.002, d: 0.14, g: 0.9 });
  tone(V, t + T(V, 0.02), { f: 300, f2: 800, glide: 0.06, a: 0.003, d: 0.1, g: 0.4, wet: 0.15 });
  noiseAM(V, t + T(V, 0.05), { filter: 'bandpass', f: 600, q: 5, am: { r: 18, d: 0.8 }, a: 0.003, d: 0.1, g: 0.3 });
}, { var: 0.07, lvl: -2 });

S('summon', (V, t) => {
  stack(V, t, { f: 55, f2: 110, glide: 1.2, osc: [{ type: 'sawtooth' }, { type: 'sawtooth', det: 14 }], lp: { f: 150, f2: 1400, t: 1.2, q: 3 }, a: 0.7, dur: 0.5, rel: 0.5, aexp: true, g: 0.55, wet: 0.4 });
  [50, 57, 62].forEach((m, i) => growl(V, t + T(V, 0.1 * i), { f0: n(m + 12), dur: 0.9, a: 0.5, r: 0.6, v1: VOWELS.o, v2: VOWELS.a, vib: { r: 5.5, d: 20 }, g: 0.4, boost: 3.5, wet: 0.6 }));
  noise(V, t, { filter: 'bandpass', f: 300, f2: 3000, q: 4, ft: 1.2, a: 0.7, d: 0.5, g: 0.4, wet: 0.5 });
  thump(V, t + T(V, 1.15), { f: 90, f2: 30, d: 0.7, g: 1.0, wet: 0.3 });
  sparkle(V, t + T(V, 0.8), { n: 8, f0: 800, f1: 3000, span: 0.5, g: 0.15, wet: 0.6 });
}, { var: 0.03, lvl: 1 });

S('shield_up', (V, t) => {
  [72, 79, 84, 88].forEach((m, i) => bell(V, t + T(V, i * 0.05), { f: n(m), d: 1.0, g: 0.4, wet: 0.5, ratio: 2.76, idx: 2.5 }));
  whoosh(V, t, { f: 600, f2: 4000, a: 0.18, d: 0.25, q: 3, g: 0.35, wet: 0.4 });
  stack(V, t, { f: 140, f2: 200, glide: 0.3, osc: [{ type: 'sawtooth' }, { type: 'square', det: 7, g: 0.5 }], lp: { f: 400, f2: 1600, t: 0.3 }, a: 0.05, d: 0.5, g: 0.3, wet: 0.3 });
  metal(V, t + T(V, 0.15), { f: 600, d: 0.5, g: 0.35, wet: 0.4 });
}, { var: 0.04, lvl: 0 });

S('tidal_burst', (V, t) => {
  thump(V, t + T(V, 0.2), { f: 80, f2: 35, d: 0.7, g: 1.0, wet: 0.3 });
  noise(V, t, { color: 'white', filter: 'bandpass', f: 300, f2: 2800, q: 0.8, ft: 0.6, a: 0.55, hold: 0.1, d: 0.7, g: 0.9, wet: 0.35 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 700, f2: 250, ft: 1.2, a: 0.3, hold: 0.2, d: 0.9, g: 0.8, wet: 0.2 });
  for (let i = 0; i < 8; i++) { const f = rr(V, 300, 900); tone(V, t + T(V, 0.3 + V.rng() * 0.8), { f, f2: f * 2, glide: 0.05, a: 0.004, d: 0.08, g: 0.2, wet: 0.4 }); }
}, { var: 0.04, lvl: 1 });

S('slam_ring', (V, t) => {
  thump(V, t, { f: 90, f2: 30, d: 0.9, g: 1.1, wet: 0.3 });
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 1500, f2: 150, a: 0.001, d: 0.45, g: 0.8 });
  noise(V, t, { filter: 'bandpass', f: 3000, f2: 600, q: 1.2, ft: 0.5, a: 0.01, d: 0.6, g: 0.4, wet: 0.3 });
  metal(V, t + T(V, 0.03), { f: 220, d: 1.4, g: 0.45, wet: 0.5, ratios: [1, 1.5, 2.0, 2.76, 4.07], tick: 0 });
  [0.24, 0.42].forEach((o, i) => thump(V, t + T(V, o), { f: 70, f2: 30, d: 0.4, g: 0.45 - i * 0.15, wet: 0.3 }));
}, { var: 0.04, lvl: 2 });

S('charge_rumble', (V, t) => {
  noiseAM(V, t, { color: 'brown', filter: 'lowpass', f: 140, f2: 300, ft: 0.9, am: { r: 8, d: 0.8 }, a: 0.2, hold: 0.5, d: 0.3, g: 1.0 });
  tone(V, t, { f: 45, f2: 70, glide: 0.9, a: 0.2, hold: 0.5, d: 0.3, g: 0.55, type: 'triangle' });
  noiseAM(V, t, { color: 'pink', filter: 'bandpass', f: 500, f2: 1000, q: 0.9, am: { r: 8, d: 0.9 }, a: 0.25, hold: 0.45, d: 0.3, g: 0.3 });
}, { var: 0.04, lvl: 0 });

S('fire_patch', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 300, f2: 1800, q: 0.9, ft: 0.25, a: 0.05, d: 0.5, g: 0.8, wet: 0.2 });
  crackle(V, t, { dur: 1.0, rate: 55, g: 0.55, decay: 0.8 });
  tone(V, t, { f: 80, f2: 55, a: 0.04, d: 0.5, g: 0.4 });
  noiseAM(V, t + T(V, 0.1), { color: 'pink', filter: 'bandpass', f: 600, q: 0.8, am: { r: 9, d: 0.7 }, a: 0.1, hold: 0.3, d: 0.5, g: 0.25 });
}, { var: 0.05, lvl: 0 });

S('explosion_small', (V, t) => {
  thump(V, t, { f: 120, f2: 38, d: 0.45, g: 1.0, wet: 0.2 });
  noise(V, t, { color: 'white', filter: 'lowpass', f: 5500, f2: 250, ft: 0.35, a: 0.001, d: 0.45, g: 0.9, wet: 0.25 });
  noise(V, t, { filter: 'highpass', f: 4500, a: 0.0005, d: 0.04, g: 0.5 });
  crackle(V, t + T(V, 0.1), { dur: 0.4, rate: 60, g: 0.4, decay: 1 });
}, { var: 0.06, lvl: 1 });

S('explosion_big', (V, t) => {
  thump(V, t, { f: 90, f2: 25, d: 1.3, g: 1.3, wet: 0.3 });
  thump(V, t, { f: 180, f2: 50, d: 0.35, g: 0.8 });
  noise(V, t, { color: 'white', filter: 'lowpass', f: 6500, f2: 160, ft: 0.9, a: 0.001, d: 1.3, g: 1.0, wet: 0.4 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 220, a: 0.02, d: 1.5, g: 1.0, wet: 0.2 });
  noise(V, t, { filter: 'highpass', f: 4000, a: 0.0005, d: 0.08, g: 0.6 });
  crackle(V, t + T(V, 0.2), { dur: 1.2, rate: 60, g: 0.45, decay: 1.2 });
}, { var: 0.04, lvl: 3 });

S('telegraph_warn', (V, t) => {
  for (let i = 0; i < 2; i++) {
    const tt = t + T(V, i * 0.17);
    tone(V, tt, { type: 'triangle', f: 660, f2: 880, glide: 0.04, a: 0.004, d: 0.2, g: 0.45, wet: 0.2 });
    fm(V, tt, { f: 1320, ratio: 1.5, idx: 1.2, idx2: 0.1, idxT: 0.1, a: 0.002, d: 0.15, g: 0.25 });
  }
  thump(V, t, { f: 90, f2: 60, d: 0.35, g: 0.55 });
}, { var: 0.02, lvl: -2 });

S('monster_swing', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 250, f2: 1100, q: 1.2, ft: 0.15, a: 0.06, d: 0.18, g: 0.9 });
  tone(V, t, { f: 90, f2: 50, glide: 0.2, a: 0.05, d: 0.18, g: 0.4, type: 'triangle' });
}, { var: 0.07, lvl: -2 });

S('monster_arrow', (V, t) => {
  tone(V, t, { type: 'triangle', f: 230, f2: 140, glide: 0.1, a: 0.001, d: 0.18, g: 0.55, lp: { f: 1800, q: 2 } });
  noise(V, t, { color: 'white', filter: 'bandpass', f: 3000, f2: 1200, q: 1.2, ft: 0.12, a: 0.004, d: 0.12, g: 0.5 });
}, { var: 0.07, lvl: -3 });

S('monster_fireball', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 350, f2: 1800, q: 0.9, ft: 0.3, a: 0.1, d: 0.35, g: 0.8, wet: 0.2 });
  crackle(V, t + T(V, 0.05), { dur: 0.4, rate: 60, g: 0.45, decay: 1 });
  tone(V, t, { f: 70, f2: 130, glide: 0.35, a: 0.08, d: 0.3, g: 0.5, type: 'triangle' });
}, { var: 0.05, lvl: -1 });

// =====================================================================  BOSS
S('boss_roar', (V, t) => {
  const f = rr(V, 50, 56);
  growl(V, t, { f0: f, f0b: f * 0.7, contour: [[0.25, 1.35], [0.7, 1.1], [1, 0.7]], dur: 2.3, a: 0.25, r: 0.9, types: ['sawtooth', 'square'], v1: VOWELS.o, v2: VOWELS.a, am: { r: 26, r2: 12, d: 0.8 }, rasp: 0.8, raspf: 600, dist: 18, sub: 0.7, jit: 30, wet: 0.5, g: 1, boost: 4, lp: 3200 });
  growl(V, t + T(V, 0.05), { f0: f * 1.48, f0b: f * 0.9, dur: 2.2, a: 0.3, r: 0.9, types: ['sawtooth'], v1: VOWELS.a, v2: VOWELS.u, am: { r: 31, d: 0.7 }, rasp: 0.5, dist: 12, jit: 25, wet: 0.5, g: 0.7, boost: 4 });
  growl(V, t + T(V, 0.1), { f0: f * 2.1, f0b: f * 1.4, dur: 2.0, a: 0.35, r: 0.9, types: ['sawtooth'], v1: VOWELS.e, v2: VOWELS.o, am: { r: 38, d: 0.7 }, rasp: 0.4, dist: 10, wet: 0.5, g: 0.5, boost: 4 });
  tone(V, t, { f: 34, f2: 26, glide: 2.2, a: 0.3, hold: 1.2, d: 1.2, g: 0.7, wet: 0.2 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 250, a: 0.2, hold: 1.2, d: 1.4, g: 0.8, wet: 0.3 });
  noise(V, t + T(V, 0.1), { color: 'pink', filter: 'bandpass', f: 800, f2: 400, q: 0.6, a: 0.3, hold: 1.2, d: 1.1, g: 0.35, wet: 0.5 });
}, { var: 0.03, lvl: 3, rev: 1.2 });

S('boss_phase', (V, t) => {
  stack(V, t, { f: 55, osc: [{ type: 'sawtooth' }, { type: 'sawtooth', det: 15 }, { type: 'square', m: 0.5, g: 0.5 }], lp: { f: 150, f2: 2000, t: 1.3, q: 2 }, a: 1.0, dur: 0.6, rel: 0.9, aexp: true, g: 0.6, wet: 0.4 });
  noise(V, t, { filter: 'bandpass', f: 200, f2: 6000, q: 4, ft: 1.4, a: 1.2, hold: 0.1, d: 0.5, g: 0.5, wet: 0.5 });
  [50, 53, 57].forEach((m) => stack(V, t + T(V, 1.2), { f: n(m), osc: [{ type: 'sawtooth', det: -9 }, { type: 'sawtooth', det: 9 }], lp: { f: 3000, f2: 500, t: 1.0 }, a: 0.02, d: 1.3, g: 0.35, wet: 0.5 }));
  thump(V, t + T(V, 1.2), { f: 80, f2: 26, d: 1.2, g: 1.2, wet: 0.35 });
  noise(V, t + T(V, 1.2), { color: 'white', filter: 'lowpass', f: 4000, f2: 200, a: 0.001, d: 0.9, g: 0.7, wet: 0.4 });
  metal(V, t + T(V, 1.2), { f: 130, d: 2.0, g: 0.5, wet: 0.5, ratios: [1, 2.0, 2.76, 4.07], tick: 0 });
}, { var: 0.02, lvl: 3, rev: 1.2 });

S('boss_slam', (V, t) => {
  thump(V, t, { f: 70, f2: 20, d: 1.8, g: 1.4, wet: 0.35 });
  thump(V, t, { f: 150, f2: 40, d: 0.5, g: 1.0 });
  noise(V, t, { color: 'white', filter: 'lowpass', f: 4000, f2: 100, ft: 0.9, a: 0.001, d: 1.5, g: 1.0, wet: 0.4 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 180, a: 0.02, d: 2.0, g: 1.1, wet: 0.2 });
  noise(V, t, { filter: 'highpass', f: 3500, a: 0.0005, d: 0.07, g: 0.7 });
  metal(V, t + T(V, 0.02), { f: 90, d: 2.5, g: 0.5, wet: 0.5, ratios: [1, 1.5, 2.0, 2.76, 4.07], tick: 0 });
  for (let i = 0; i < 14; i++) tone(V, t + T(V, 0.1 + V.rng() * 1.1), { f: rr(V, 300, 2000), f2: rr(V, 80, 300), a: 0.001, d: 0.07, g: 0.1, type: 'square', wet: 0.3 });
}, { var: 0.03, lvl: 4, rev: 1.2 });

S('boss_death', (V, t) => {
  growl(V, t, { f0: 70, f0b: 22, dur: 2.4, a: 0.1, r: 0.8, types: ['sawtooth', 'square'], v1: VOWELS.a, v2: VOWELS.u, am: { r: 28, r2: 5, d: 0.85 }, rasp: 0.7, raspf: 600, dist: 16, sub: 0.7, jit: 30, wet: 0.5, g: 1, boost: 4 });
  noise(V, t, { color: 'brown', filter: 'lowpass', f: 250, f2: 80, a: 0.1, hold: 1.5, d: 1.5, g: 0.9, wet: 0.3 });
  [0.6, 1.2, 1.9].forEach((o, i) => { thump(V, t + T(V, o), { f: 80 - i * 10, f2: 24, d: 0.9, g: 1.0 - i * 0.15, wet: 0.3 }); noise(V, t + T(V, o), { color: 'pink', filter: 'lowpass', f: 1500, f2: 150, a: 0.001, d: 0.5, g: 0.6, wet: 0.3 }); });
  [50, 57, 62].forEach((m, i) => growl(V, t + T(V, 1.4), { f0: n(m + i * 0), dur: 1.2, a: 0.6, r: 1.2, v1: VOWELS.o, v2: VOWELS.a, vib: { r: 5, d: 15 }, g: 0.35, boost: 3.5, wet: 0.7 }));
  sparkle(V, t + T(V, 2.2), { n: 20, f0: 1500, f1: 8000, span: 1.4, d: 0.8, g: 0.18, wet: 0.7 });
  bell(V, t + T(V, 2.5), { f: 293.7, d: 3.0, g: 0.4, wet: 0.7, hum: true });
}, { var: 0.02, lvl: 3, rev: 1.3 });

S('boss_cast', (V, t) => {
  bell(V, t, { f: 233, d: 1.8, g: 0.5, wet: 0.7, ratio: 1.41, idx: 3.5, hum: true });
  bell(V, t + T(V, 0.04), { f: 247, d: 1.8, g: 0.4, wet: 0.7, ratio: 1.41, idx: 3 });
  stack(V, t, { f: 46, f2: 92, glide: 1.1, osc: [{ type: 'sawtooth' }, { type: 'sawtooth', det: 18 }], lp: { f: 150, f2: 1500, t: 1.1, q: 3 }, a: 0.5, dur: 0.6, rel: 0.5, aexp: true, g: 0.55, wet: 0.4 });
  noise(V, t, { filter: 'bandpass', f: 300, f2: 4000, q: 4, ft: 1.2, a: 0.8, d: 0.6, g: 0.4, wet: 0.5 });
  growl(V, t + T(V, 0.2), { f0: 110, dur: 1.0, a: 0.4, r: 0.6, v1: VOWELS.o, v2: VOWELS.u, vib: { r: 5, d: 25 }, g: 0.45, boost: 3, wet: 0.6 });
  thump(V, t + T(V, 1.15), { f: 90, f2: 32, d: 0.6, g: 0.9, wet: 0.3 });
}, { var: 0.03, lvl: 2, rev: 1.2 });

S('boss_enrage', (V, t) => {
  growl(V, t, { f0: 60, f0b: 90, contour: [[0.4, 1.4], [1, 1.8]], dur: 1.3, a: 0.06, r: 0.4, types: ['sawtooth', 'square'], v1: VOWELS.a, v2: VOWELS.ae, am: { r: 24, r2: 40, d: 0.8 }, rasp: 0.9, raspf: 800, dist: 28, sub: 0.6, jit: 40, wet: 0.45, g: 1, boost: 4 });
  noise(V, t, { filter: 'bandpass', f: 300, f2: 5000, q: 3, ft: 1.2, a: 0.9, d: 0.3, g: 0.45, wet: 0.4 });
  [0, 0.28, 0.56, 0.84, 1.1].forEach((o, i) => thump(V, t + T(V, o), { f: 100, f2: 38, d: 0.35, g: 0.7 + i * 0.1, wet: 0.2 }));
  tone(V, t, { f: 40, f2: 70, glide: 1.3, a: 0.5, hold: 0.5, d: 0.5, g: 0.5, type: 'triangle' });
  crackle(V, t + T(V, 0.3), { dur: 1.0, rate: 70, g: 0.35 });
}, { var: 0.03, lvl: 3, rev: 1.1 });

S('brazier_light', (V, t) => {
  noise(V, t, { color: 'pink', filter: 'lowpass', f: 400, f2: 2500, ft: 0.18, a: 0.04, d: 0.45, g: 0.9, wet: 0.2 });
  thump(V, t + T(V, 0.02), { f: 110, f2: 55, d: 0.35, g: 0.8 });
  crackle(V, t + T(V, 0.05), { dur: 0.6, rate: 60, g: 0.5, decay: 1 });
  noise(V, t + T(V, 0.05), { color: 'pink', filter: 'bandpass', f: 700, f2: 1500, q: 0.8, a: 0.1, d: 0.6, g: 0.3 });
  bell(V, t + T(V, 0.1), { f: 440, d: 1.2, g: 0.25, wet: 0.5, ratio: 2, idx: 1.5 });
}, { var: 0.04, lvl: 0 });

S('brazier_snuff', (V, t) => {
  noise(V, t, { filter: 'highpass', f: 3000, f2: 1500, a: 0.004, d: 0.5, g: 0.6, wet: 0.15 });
  noise(V, t, { color: 'pink', filter: 'bandpass', f: 2000, f2: 600, q: 0.8, a: 0.01, d: 0.4, g: 0.5 });
  thump(V, t, { f: 90, f2: 50, d: 0.25, g: 0.5 });
}, { var: 0.05, lvl: -1 });

S('victory', (V, t) => {
  // brass-ish fanfare on D major
  const brass = (tt, m, dur, g = 0.4) => stack(V, tt, { f: n(m), osc: [{ type: 'sawtooth', det: -7 }, { type: 'sawtooth', det: 7 }, { type: 'square', g: 0.3 }], lp: { f: n(m) * 2, f2: n(m) * 7, t: 0.12 }, vib: { r: 5.5, d: 8, delay: 0.25 }, a: 0.03, dur, rel: 0.35, g, wet: 0.5 });
  const seq = [[0, 62, 0.22], [0.25, 69, 0.22], [0.5, 74, 0.35], [0.9, 78, 0.22], [1.15, 81, 0.5]];
  seq.forEach(([o, m, d]) => { brass(t + T(V, o), m, d, 0.4); brass(t + T(V, o), m - 12, d, 0.2); });
  // final chord
  [62, 69, 74, 78, 81].forEach((m) => brass(t + T(V, 1.75), m, 1.0, 0.3));
  [50, 57, 62].forEach((m) => growl(V, t + T(V, 1.7), { f0: n(m), dur: 1.4, a: 0.3, r: 1.2, v1: VOWELS.a, v2: VOWELS.o, vib: { r: 5, d: 12 }, g: 0.4, boost: 3.5, wet: 0.6 }));
  [86, 90, 93, 98].forEach((m, i) => bell(V, t + T(V, 1.75 + i * 0.07), { f: n(m), d: 2.4, g: 0.4, wet: 0.7 }));
  [0, 0.25, 0.5, 0.9, 1.15].forEach((o) => thump(V, t + T(V, o), { f: 90, f2: 40, d: 0.3, g: 0.5, wet: 0.2 }));
  thump(V, t + T(V, 1.75), { f: 70, f2: 28, d: 1.2, g: 1.0, wet: 0.3 });
  noise(V, t + T(V, 1.75), { color: 'white', filter: 'bandpass', f: 4000, q: 0.5, a: 0.01, d: 1.6, g: 0.12, wet: 0.5 });
  sparkle(V, t + T(V, 1.8), { n: 24, f0: 2500, f1: 9000, span: 1.8, d: 0.5, g: 0.2, wet: 0.7 });
}, { var: 0.0, lvl: 2, rev: 1.1 });

export const NAMES = Object.keys(SFX);
