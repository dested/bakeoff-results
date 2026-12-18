// "Gritty 1990s arcade PA announcer" post-processing of a rendered voice line (pure JS, offline):
// presence EQ -> soft-clip distortion -> sample-rate + bit-depth reduction -> horn bandpass -> slapback echo.
import { biquad, filterInPlace, normalise } from './dsp.js';

export const GRIT = {
  drive: 1.1, crushRate: 11025, bits: 8, hp: 170, lp: 5200, slap1: 0.085, slap1g: 0.25, slap2: 0.17, slap2g: 0.10,
  eq: 1,                  // presence EQ strength
  floor: 0.006,           // PA/mic noise floor (linear, 0.006 = about -44 dBFS), runs through the whole buffer incl. the echo tail
  light: 1,               // how much lighter the effects get on short lines (0 = same for all lines)
  lightDur: 1.0,          // lines shorter than this (seconds of speech) get lighter effects ...
  lightSpan: 0.55,        // ... fully light at lightDur - lightSpan
};

/** Generator (yields between stages). Returns a new, longer Float32Array (echo tail appended). */
export function* stylizeIter(x, sr, o = {}) {
  const g = { ...GRIT, ...o };
  // Short exclamations ("GO!", "TWO!") are lightly processed: the crush/distortion/echo that sounds great on a phrase would smear
  // a 0.3 s word. `light` (0..1) scales everything down smoothly with the line length.
  const dur = x.length / sr;
  const light = Math.min(1, Math.max(0, (g.lightDur - dur) / g.lightSpan)) * g.light;
  g.drive = g.drive * (1 - 0.45 * light);
  g.bits = g.bits + 2 * light;
  g.crushRate = g.crushRate + 4000 * light;
  g.slap1g *= 1 - 0.8 * light; g.slap2g *= 1 - 0.85 * light;
  g.eq *= 1 - 0.6 * light;
  const tail = Math.floor(sr * (g.slap2 + 0.25));
  const y = new Float32Array(x.length + tail);
  y.set(x);
  normalise(y, 0.8);
  // 1. EQ: cut rumble, add presence so consonants cut through
  filterInPlace(y, biquad('hp', g.hp, sr, 0.7));
  yield;
  filterInPlace(y, biquad('peak', 1400, sr, 0.8, 2.5 * g.eq));
  yield;
  filterInPlace(y, biquad('hshelf', 2800, sr, 0.7, 3.5 * g.eq));
  yield;
  yield;
  // 2. distortion (drive then renormalise)
  const k = g.drive, nrm = Math.tanh(k);
  for (let i = 0; i < y.length; i++) { y[i] = Math.tanh(k * y[i] * 1.2) / nrm; if ((i & 8191) === 8191) yield; }
  yield;
  // 3. sample-rate reduction (zero-order hold, no anti-alias filter on purpose: aliasing = grit) and bit crush
  const step = sr / g.crushRate;
  const lv = Math.pow(2, g.bits - 1);
  let acc = 0, held = 0;
  for (let i = 0; i < y.length; i++) {
    acc += 1;
    if (acc >= step) { acc -= step; held = Math.round(y[i] * lv) / lv; }
    y[i] = held;
    if ((i & 8191) === 8191) yield;
  }
  yield;
  // 4. horn / PA band-pass
  filterInPlace(y, biquad('hp', g.hp, sr, 0.7));
  yield;
  filterInPlace(y, biquad('lp', g.lp, sr, 0.8));
  yield;
  filterInPlace(y, biquad('lp', g.lp * 1.15, sr, 0.6));
  yield;
  normalise(y, 0.9);
  // PA/mic noise floor (after the crusher so it is not quantised away): hiss + a little mains hum, present before, during and after the line
  if (g.floor > 0) {
    let a = 0, rs = 0x1234abcd | 0;
    for (let i = 0; i < y.length; i++) {
      rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
      a += 0.55 * ((rs / 2147483648) - a);                 // gentle low-pass: warm hiss
      y[i] += g.floor * (a * 2.2 + 0.35 * Math.sin(i * 2 * Math.PI * 100 / sr));
      if ((i & 8191) === 8191) yield;
    }
  }
  yield;
  // 5. slapback echoes (arena PA), darker on each repeat
  const d1 = Math.floor(g.slap1 * sr), d2 = Math.floor(g.slap2 * sr);
  const dry = y.slice(0, x.length + Math.floor(sr * 0.05));
  const echo1 = new Float32Array(y.length), echo2 = new Float32Array(y.length);
  echo1.set(dry); echo2.set(dry);
  filterInPlace(echo1, biquad('lp', 3200, sr, 0.7));
  yield;
  filterInPlace(echo2, biquad('lp', 2200, sr, 0.7));
  yield;
  for (let i = 0; i < y.length; i++) {
    if (i >= d1) y[i] += echo1[i - d1] * g.slap1g;
    if (i >= d2) y[i] += echo2[i - d2] * g.slap2g;
    if ((i & 8191) === 8191) yield;
  }
  // fade the very end
  const f = Math.floor(sr * 0.04);
  for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f;
  normalise(y, 0.9);
  return y;
}

/** Synchronous wrapper. */
export function stylize(x, sr, o = {}) {
  const g = stylizeIter(x, sr, o);
  let r;
  do r = g.next(); while (!r.done);
  return r.value;
}
