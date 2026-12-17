#!/usr/bin/env node
// Tiny Claims — every sound in the app is synthesised here. No samples, no dependencies.
//   node scripts/make-sounds.mjs            -> writes assets/sounds/*.wav (mono, 16-bit PCM)
//   node scripts/make-sounds.mjs gavel tap  -> only (re)render the named sounds
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');
const TAU = Math.PI * 2;
let SR = 32000; // current render rate; set per sound by def()

/* ------------------------------------------------------------------ toolkit */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let seedCounter = 1;
const newRng = (seed) => rng(seed ?? seedCounter++ * 7919 + 13);

const N = (sec) => Math.max(1, Math.round(sec * SR));
const buf = (sec) => new Float32Array(N(sec));
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const fn = (v) => (typeof v === 'function' ? v : () => v);

function mix(dst, src, at = 0, gain = 1) {
  const o = Math.round(at * SR);
  const n = Math.min(src.length, dst.length - o);
  for (let i = Math.max(0, -o); i < n; i++) dst[o + i] += src[i] * gain;
  return dst;
}
function gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
function env(x, f) { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; }
function peakOf(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
function norm(x, to = 1) { const p = peakOf(x) || 1; return gain(x, to / p); }

// envelopes (functions of time in seconds)
const adsr = (a, d, s, r, dur) => (t) => {
  let v = t < a ? t / a : t < a + d ? 1 - ((1 - s) * (t - a)) / d : s;
  if (t > dur - r) v *= Math.max(0, (dur - t) / r);
  return v;
};
const decay = (tau, att = 0.0004) => (t) => Math.min(1, t / att) * Math.exp(-t / tau);

// polyBLEP band-limiting residual
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
// oscillators: freq may be a number or f(t)
function osc(type, dur, freq, { phase = type === 'saw' ? 0.5 : 0, pw = 0.5 } = {}) {
  const n = N(dur), out = new Float32Array(n), f = fn(freq);
  let ph = phase % 1;
  for (let i = 0; i < n; i++) {
    const dt = f(i / SR) / SR;
    let v;
    if (type === 'sine') v = Math.sin(TAU * ph);
    else if (type === 'saw') v = 2 * ph - 1 - blep(ph, dt);
    else if (type === 'square') v = (ph < pw ? 1 : -1) + blep(ph, dt) - blep((ph + 1 - pw) % 1, dt);
    else v = 4 * Math.abs(((ph + 0.75) % 1) - 0.5) - 1; // triangle
    out[i] = v;
    ph += dt;
    if (ph >= 1) ph -= 1;
  }
  return out;
}
// 2-operator FM (sine carrier, sine modulator)
function fm(dur, fc, ratio, index) {
  const n = N(dur), out = new Float32Array(n), f = fn(fc), ix = fn(index);
  let pc = 0, pm = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, fr = f(t);
    out[i] = Math.sin(TAU * pc + ix(t) * Math.sin(TAU * pm));
    pc += fr / SR; pm += (fr * ratio) / SR;
  }
  return out;
}
function noise(dur, color = 'white', r = newRng()) {
  const n = N(dur), out = new Float32Array(n);
  if (color === 'white') { for (let i = 0; i < n; i++) out[i] = r() * 2 - 1; return out; }
  if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return out;
  }
  let y = 0; // brown
  for (let i = 0; i < n; i++) { y = (y + 0.02 * (r() * 2 - 1)) / 1.02; out[i] = y * 3.5; }
  return out;
}
// sum of exponentially decaying sine partials: modes = [[freq, amp, tau], ...]
function modal(dur, modes, { bend = 0, bendTau = 0.02 } = {}) {
  const n = N(dur), out = new Float32Array(n);
  for (const [f, a, tau] of modes) {
    if (f >= SR * 0.47) continue;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      out[i] += a * Math.sin(TAU * ph) * Math.exp(-t / tau);
      ph += (f * (1 + bend * Math.exp(-t / bendTau))) / SR;
    }
  }
  return out;
}
// state-variable filter (TPT), safe under modulation. fc / Q may be f(t).
function svf(x, type, fc, Q = 0.707) {
  const f = fn(fc), q = fn(Q), out = new Float32Array(x.length);
  let ic1 = 0, ic2 = 0, a1 = 0, a2 = 0, a3 = 0, k = 1;
  for (let i = 0; i < x.length; i++) {
    if ((i & 15) === 0) {
      const t = i / SR;
      const g = Math.tan((Math.PI * clamp(f(t), 12, SR * 0.45)) / SR);
      k = 1 / q(t);
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    out[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : type === 'hp' ? x[i] - k * v1 - v2 : x[i] - k * v1;
  }
  return out;
}
const lp = (x, fc, Q) => svf(x, 'lp', fc, Q);
const hp = (x, fc, Q) => svf(x, 'hp', fc, Q);
const bp = (x, fc, Q = 1) => svf(x, 'bp', fc, Q);
function lp1(x, fc) {
  const a = 1 - Math.exp((-TAU * fc) / SR), out = new Float32Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); out[i] = y; }
  return out;
}
function hp1(x, fc) { const l = lp1(x, fc); for (let i = 0; i < x.length; i++) l[i] = x[i] - l[i]; return l; }
// run a filter "around the loop" so its state is periodic (for seamless loops)
function circ(x, f) { const xx = new Float32Array(x.length * 2); xx.set(x); xx.set(x, x.length); return f(xx).slice(x.length); }
function drive(x, amt = 2) { const k = 1 / Math.tanh(amt); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amt) * k; return x; }
// Schroeder/Freeverb-style mono reverb; returns WET only, input length + tail
function reverb(x, { rt = 0.6, damp = 0.4, pre = 0, size = 1, tail = rt * 1.3 } = {}) {
  const preN = Math.round(pre * SR), n = x.length + N(tail) + preN, wet = new Float32Array(n);
  for (const d0 of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
    const d = Math.max(8, Math.round((d0 * size * SR) / 44100)), cb = new Float32Array(d);
    const g = 10 ** ((-3 * d) / SR / rt);
    let idx = 0, st = 0;
    for (let i = 0; i < n; i++) {
      const j = i - preN, inp = j >= 0 && j < x.length ? x[j] : 0, y = cb[idx];
      st = y * (1 - damp) + st * damp;
      cb[idx] = inp + st * g;
      if (++idx >= d) idx = 0;
      wet[i] += y;
    }
  }
  for (const d0 of [556, 441, 341, 225]) {
    const d = Math.max(4, Math.round((d0 * size * SR) / 44100)), ab = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const y = ab[idx], inp = wet[i];
      ab[idx] = inp + y * 0.5;
      if (++idx >= d) idx = 0;
      wet[i] = y - inp;
    }
  }
  return gain(wet, 0.11);
}
function room(x, amt, opts) {
  const wet = reverb(x, opts), out = new Float32Array(wet.length);
  out.set(x);
  for (let i = 0; i < wet.length; i++) out[i] += wet[i] * amt;
  return out;
}
// wrap everything past L seconds back onto the head (tails of a loop land on its start)
function fold(x, L) { const n = N(L), out = new Float32Array(n); for (let i = 0; i < x.length; i++) out[i % n] += x[i]; return out; }

/* -------------------------------------------------------------- instruments */

// brass section voice: detuned saws through a low-pass that opens with the attack ("blat")
function brass(freq, dur, { vel = 1, bright = 1, att = 0.03, rel = 0.07, voices = 3, det = 8, vib = 0.004, vibRate = 5.6, vibDelay = 0.22, cut = null, q = 1.15, seed } = {}) {
  const f = fn(freq), total = dur + rel, r = newRng(seed);
  let s = buf(total);
  for (let v = 0; v < voices; v++) {
    const k = 2 ** ((voices === 1 ? 0 : (v / (voices - 1) - 0.5) * 2 * det) / 1200), ph = r() * TAU;
    mix(s, osc('saw', total, (t) => f(t) * k * (1 + vib * smooth((t - vibDelay) / 0.2) * Math.sin(TAU * vibRate * t + ph)), { phase: r() }), 0, 1 / Math.sqrt(voices));
  }
  const f0 = f(0);
  const cutoff = cut ?? ((t) => {
    const a = smooth(t / att), blat = Math.exp(-Math.max(0, t - att) / 0.11);
    return 260 + f0 * 1.2 + bright * vel * (900 + f0 * 4) * a * (0.6 + 0.4 * blat);
  });
  s = svf(s, 'lp', cutoff, q);
  s = lp1(s, 6500);
  env(s, adsr(att, 0.09, 0.8, rel, total));
  // breathy "spit" on the attack
  mix(s, env(bp(noise(0.05, 'white', r), f0 * 3 + 600, 1.2), decay(0.012, 0.004)), 0, 0.12 * bright);
  return gain(drive(s, 1.4), vel);
}
function marimba(m, dur = 0.7, bright = 1) {
  const f = midi(m), tau = clamp(0.34 * (330 / f) ** 0.55, 0.07, 0.6);
  const o = modal(dur, [[f, 1, tau], [f * 3.98, 0.3 * bright, tau * 0.22], [f * 9.6, 0.09 * bright, tau * 0.07], [f * 0.5, 0.12, tau * 0.6]]);
  mix(o, env(lp(noise(0.012), 2800), decay(0.003)), 0, 0.35 * bright); // mallet
  return o;
}
// plucked string as additive partials (exact tuning, natural per-harmonic damping)
function pluck(f, dur, { tau = 0.35, pos = 0.23, damp = 0.5, maxF = 5000, inh = 0.0002 } = {}) {
  const modes = [];
  for (let k = 1; k * f < maxF; k++) modes.push([f * k * (1 + inh * k * k), Math.sin(Math.PI * k * pos) / k, tau / (1 + damp * (k - 1))]);
  return modal(dur, modes);
}
function bell(f, dur, { tau = 0.3, bright = 1, hum = 0 } = {}) {
  const o = modal(dur, [[f, 1, tau], [f * 2.76, 0.42 * bright, tau * 0.55], [f * 5.4, 0.16 * bright, tau * 0.28], [f * 8.93, 0.05 * bright, tau * 0.15], [f * 0.5, hum, tau * 1.2]]);
  mix(o, env(hp(noise(0.006), 3000), decay(0.0012)), 0, 0.12 * bright);
  return o;
}
function organ(m, dur) {
  const f = midi(m), total = dur + 0.05, o = buf(total);
  const vibf = (h) => (t) => f * h * (1 + 0.003 * Math.sin(TAU * 6.2 * t));
  for (const [h, a] of [[1, 1], [2, 0.6], [3, 0.32], [4, 0.2], [6, 0.08]]) mix(o, osc('sine', total, vibf(h)), 0, a);
  env(o, adsr(0.006, 0.04, 0.8, 0.045, total));
  mix(o, env(bp(noise(0.01), 2000, 1), decay(0.002)), 0, 0.25); // key click
  return o;
}
// one gavel strike on a sound block. strength 0..1.2, tune = pitch multiplier
function gavelHit(strength = 1, tune = 1, seed = 1) {
  const d = 0.5, o = buf(d), r = newRng(seed);
  // crack: the first 2-4 ms
  mix(o, env(bp(noise(0.04, 'white', r), 2900 * tune, 0.7), decay(0.004, 0.0002)), 0, 1.25 * strength);
  mix(o, env(hp(noise(0.012, 'white', r), 5200), decay(0.0011, 0.0001)), 0, 0.7 * strength);
  // woody body: inharmonic bar/block modes, higher ones die fastest
  const modes = [[186, 1.0, 0.085], [271, 0.85, 0.062], [398, 0.7, 0.046], [552, 0.5, 0.03], [823, 0.42, 0.021], [1210, 0.36, 0.013], [1740, 0.24, 0.008], [2650, 0.14, 0.0045]]
    .map(([f, a, t]) => [f * tune * (1 + (r() - 0.5) * 0.03), a * (0.85 + r() * 0.3), t * (0.75 + 0.35 * strength)]);
  mix(o, modal(d, modes, { bend: 0.1 * strength, bendTau: 0.01 }), 0, 0.62 * strength);
  // the desk underneath: a pitched-down thump
  mix(o, modal(d, [[88 * tune, 1, 0.07], [131 * tune, 0.5, 0.05]], { bend: 0.9, bendTau: 0.014 }), 0, 0.95 * strength);
  return o;
}
function snareHit(vel, seed, tone = 1) {
  const r = newRng(seed), d = 0.16, o = buf(d);
  mix(o, env(hp(bp(noise(d, 'white', r), 3600 * tone, 0.55), 900), decay(0.03 + 0.03 * vel, 0.0005)), 0, 1.0); // wires
  mix(o, modal(d, [[182 * tone, 1, 0.04], [331 * tone, 0.6, 0.028], [512 * tone, 0.25, 0.018]], { bend: 0.15, bendTau: 0.008 }), 0, 0.55); // head
  mix(o, env(hp(noise(0.004, 'white', r), 4000), decay(0.0008, 0.0001)), 0, 0.5); // stick
  return gain(o, vel);
}
function thump(f, tau, { bend = 1.2, bendTau = 0.02, dur = tau * 6 + 0.05, nz = 0.3, seed } = {}) {
  const o = modal(dur, [[f, 1, tau], [f * 2.02, 0.3, tau * 0.6]], { bend, bendTau });
  mix(o, env(lp(noise(dur, 'brown', newRng(seed)), f * 4, 0.8), decay(tau * 0.5, 0.002)), 0, nz);
  return o;
}
function paperSlap(seed, { dur = 0.22, body = 1 } = {}) {
  const r = newRng(seed), o = buf(dur);
  mix(o, env(bp(noise(dur, 'white', r), (t) => 3400 - 1500 * smooth(t / 0.06), 0.7), decay(0.022, 0.0006)), 0, 1);
  mix(o, env(hp(noise(dur, 'white', r), 5000), (t) => decay(0.05, 0.001)(t) * (0.5 + 0.5 * Math.sin(TAU * 43 * t) ** 2)), 0, 0.3); // flutter
  mix(o, thump(105, 0.035, { seed: seed + 1 }), 0, 0.8 * body);
  return o;
}
// "voice" = glottal-ish saw + breath through 3 formant band-passes
function voice(f0, dur, F1, F2, F3, r, breath = 0.2) {
  const src = lp1(osc('saw', dur, f0, { phase: r() }), 1100);
  mix(src, noise(dur, 'pink', r), 0, breath);
  const v = buf(dur);
  mix(v, bp(src, F1, 6), 0, 1);
  mix(v, bp(src, F2, 8), 0, 0.55);
  mix(v, bp(src, F3, 9), 0, 0.12);
  return v;
}

/* ------------------------------------------------------------------- sounds */

const DEFS = [];
// opts: len (s), fadeIn, fadeOut, peak (dBFS), loop
const def = (name, sr, opts, render) => DEFS.push({ name, sr, opts, render });

def('tap', 32000, { len: 0.055, fadeIn: 0.0004, fadeOut: 0.012 }, () => {
  const o = buf(0.06);
  mix(o, modal(0.06, [[1160, 1, 0.0085], [1990, 0.55, 0.006], [3150, 0.3, 0.004], [690, 0.55, 0.011]]), 0, 0.75); // wooden tick
  mix(o, env(bp(noise(0.006, 'white', newRng(3)), 3800, 0.8), decay(0.0011, 0.0001)), 0, 0.7); // contact
  mix(o, modal(0.06, [[142, 1, 0.017], [228, 0.4, 0.012]], { bend: 0.7, bendTau: 0.007 }), 0, 0.95); // thunk under it
  return drive(o, 1.6);
});

const bubble = (f1, f2, seed) => () => {
  const d = 0.095, up = f2 > f1;
  const f = (t) => f1 * (f2 / f1) ** (up ? smooth(t / 0.07) ** 0.8 : smooth(t / 0.075));
  const o = buf(d);
  const body = fm(d, f, 2, (t) => 0.55 * Math.exp(-t / 0.02));
  mix(o, env(body, (t) => smooth(t / 0.004) * Math.exp(-t / 0.03)), 0, 1);
  mix(o, env(osc('sine', d, (t) => f(t) * 0.5), (t) => smooth(t / 0.005) * Math.exp(-t / 0.024)), 0, 0.5); // round belly
  mix(o, env(bp(noise(0.01, 'white', newRng(seed)), up ? 2600 : 1700, 1.5), decay(0.0018, 0.0002)), 0, 0.45); // lip smack
  mix(o, modal(d, [[up ? 150 : 120, 1, 0.014]], { bend: 0.5, bendTau: 0.006 }), 0, 0.45);
  return drive(o, 1.4);
};
def('pop', 32000, { len: 0.09, fadeIn: 0.0005, fadeOut: 0.015 }, bubble(430, 1280, 11));
def('unpop', 32000, { len: 0.09, fadeIn: 0.0005, fadeOut: 0.015 }, bubble(980, 340, 12));

def('whoosh', 32000, { len: 0.26, fadeIn: 0.01, fadeOut: 0.03 }, () => {
  const d = 0.26, r = newRng(21), o = buf(d);
  const shape = (t) => Math.sin(Math.PI * clamp(t / d, 0, 1) ** 0.75) ** 2;
  const sweep = (t) => 500 * 9 ** Math.sin(Math.PI * clamp(t / d, 0, 1) ** 0.8);
  mix(o, env(bp(noise(d, 'white', r), sweep, 1.6), shape), 0, 1); // air
  mix(o, env(bp(noise(d, 'pink', r), (t) => sweep(t) * 0.45, 0.9), shape), 0, 1.6); // body
  const grit = lp1(noise(d, 'white', r), 180); // papery flutter
  mix(o, env(hp(noise(d, 'white', r), 4200), (t) => shape(t) * (0.4 + 6 * Math.abs(grit[Math.min(grit.length - 1, Math.round(t * SR))]))), 0, 0.22);
  return o;
});

def('gavel', 32000, { len: 0.55, fadeIn: 0.0003, fadeOut: 0.06 }, () =>
  drive(room(drive(gavelHit(1, 1, 101), 2.2), 0.3, { rt: 0.38, damp: 0.5, pre: 0.009, size: 0.8 }), 1.2));

def('gavel3', 32000, { len: 1.02, fadeIn: 0.0003, fadeOut: 0.08 }, () => {
  const o = buf(0.95);
  mix(o, gavelHit(0.72, 1.03, 201), 0, 0.62);
  mix(o, gavelHit(0.8, 1.0, 202), 0.2, 0.74);
  mix(o, gavelHit(1.15, 0.96, 203), 0.46, 1.1);
  return drive(room(drive(o, 2.2), 0.3, { rt: 0.4, damp: 0.5, pre: 0.009, size: 0.8 }), 1.2);
});

def('stamp', 32000, { len: 0.32, fadeIn: 0.0005, fadeOut: 0.05 }, () => {
  const o = buf(0.32), r = newRng(31);
  mix(o, thump(74, 0.055, { bend: 1.6, bendTau: 0.016, seed: 32 }), 0, 1.1); // rubber thump
  mix(o, modal(0.2, [[168, 1, 0.03], [246, 0.5, 0.022]]), 0, 0.5); // desk
  mix(o, env(bp(noise(0.12, 'white', r), (t) => 2600 - 1200 * smooth(t / 0.04), 0.6), decay(0.016, 0.0005)), 0, 0.85); // papery slap
  mix(o, env(hp(noise(0.02, 'white', r), 5500), decay(0.0025, 0.0002)), 0, 0.35);
  mix(o, modal(0.05, [[930, 1, 0.006], [1480, 0.6, 0.004]]), 0.001, 0.22); // handle click
  return room(drive(o, 2.0), 0.12, { rt: 0.2, damp: 0.6, size: 0.6 });
});

def('slam', 32000, { len: 0.95, fadeIn: 0.0003, fadeOut: 0.12 }, () => {
  const d = 0.9, o = buf(d), r = newRng(77);
  // sub drop boom
  const boom = env(osc('sine', d, (t) => 41 + 150 * Math.exp(-t / 0.05)), (t) => Math.min(1, t / 0.0015) * Math.exp(-t / 0.26));
  mix(o, drive(boom, 3.5), 0, 1.0);
  // chest punch an octave+ up so it reads on phone speakers
  mix(o, env(osc('sine', 0.45, (t) => 92 + 260 * Math.exp(-t / 0.028)), decay(0.1, 0.001)), 0, 0.75);
  // crack
  mix(o, env(bp(noise(0.1, 'white', r), 2300, 0.6), decay(0.013, 0.0002)), 0, 1.0);
  mix(o, env(hp(noise(0.02, 'white', r), 6000), decay(0.0018, 0.0001)), 0, 0.7);
  // heavy desk / stamp-plate modes
  mix(o, modal(0.4, [[212, 1, 0.07], [318, 0.8, 0.055], [467, 0.6, 0.04], [742, 0.45, 0.026], [1130, 0.3, 0.015]], { bend: 0.08, bendTau: 0.012 }), 0, 0.5);
  // rumble
  mix(o, env(lp(noise(d, 'brown', r), 170, 0.8), (t) => Math.min(1, t / 0.008) * Math.exp(-t / 0.28)), 0, 0.9);
  const x = room(drive(o, 2.4), 0.34, { rt: 0.95, damp: 0.55, pre: 0.014 });
  return drive(x, 1.3);
});

def('drumroll', 32000, { len: 3.6, fadeIn: 0.002, fadeOut: 0.006 }, () => {
  const T = 3.6, o = buf(T), r = newRng(55);
  let t = 0, i = 0;
  while (t < T - 0.004) {
    const p = t / T;
    const level = 0.1 + 0.9 * p ** 1.7;
    const hand = i % 2;
    const vel = level * (0.86 + r() * 0.22) * (hand ? 0.93 : 1);
    mix(o, snareHit(vel, 500 + i, hand ? 0.97 : 1.03), t, 1);
    // buzz-roll bounces between strokes
    const gap = 1 / lerp(13, 31, p ** 1.3);
    if (p < 0.92) mix(o, snareHit(vel * 0.45, 900 + i, 1.05), t + gap * 0.5 + (r() - 0.5) * 0.004, 1);
    t += gap * (1 + (r() - 0.5) * 0.06);
    i++;
  }
  // snare-wire sizzle + shell hum swelling underneath
  mix(o, env(hp(bp(noise(T, 'white', r), 4200, 0.5), 1500), (tt) => 0.02 + 0.3 * (tt / T) ** 2.2), 0, 1);
  mix(o, env(bp(noise(T, 'pink', r), 190, 3), (tt) => (tt / T) ** 2), 0, 1.2);
  const x = room(o, 0.18, { rt: 0.45, damp: 0.45, tail: 0.01 });
  return drive(x, 1.7);
});

def('tick', 32000, { len: 0.06, fadeIn: 0.0003, fadeOut: 0.012 }, () => {
  const o = modal(0.06, [[1085, 1, 0.011], [2590, 0.55, 0.0065], [3920, 0.22, 0.004], [545, 0.3, 0.009]]);
  mix(o, env(bp(noise(0.004, 'white', newRng(41)), 4200, 0.9), decay(0.0008, 0.0001)), 0, 0.6);
  return drive(o, 1.5);
});

def('voteGuilty', 32000, { len: 0.28, fadeIn: 0.0005, fadeOut: 0.05 }, () => {
  const d = 0.28, f = midi(41), o = buf(d); // F2
  mix(o, modal(d, [[f, 1, 0.16], [f * 1.5, 0.75, 0.12], [f * 1.99, 0.6, 0.1], [f * 2.44, 0.4, 0.07], [f * 2.9, 0.3, 0.05], [f * 3.5, 0.16, 0.035]], { bend: 0.06, bendTau: 0.03 }), 0, 0.8); // timpani head
  mix(o, env(lp(noise(0.06, 'white', newRng(43)), 700, 0.7), decay(0.008, 0.0005)), 0, 0.9); // felt mallet
  mix(o, brass(f * 2, 0.16, { bright: 0.45, att: 0.012, rel: 0.09, vel: 1, seed: 44 }), 0, 0.33); // low horn "dun"
  return room(drive(o, 1.8), 0.16, { rt: 0.3, damp: 0.6, tail: 0.01 });
});

def('voteNot', 32000, { len: 0.28, fadeIn: 0.0005, fadeOut: 0.06 }, () => {
  const d = 0.28, f = midi(84), o = buf(d); // C6
  mix(o, bell(f, d, { tau: 0.085, bright: 0.9, hum: 0.25 }), 0, 1);
  mix(o, bell(f * 1.4983, d, { tau: 0.06, bright: 0.5 }), 0.004, 0.3); // a soft fifth for friendliness
  return room(o, 0.2, { rt: 0.3, damp: 0.3, tail: 0.01 });
});

def('guilty', 32000, { len: 1.95, fadeIn: 0.001, fadeOut: 0.25 }, () => {
  const d = 1.9, o = buf(d + 0.3), r = newRng(61);
  // C minor: DUN (G) DUN (G) DUNNN (Eb, with the whole low chord)
  const stab = (t0, notes, len, vel, bright) => { for (const [m, g] of notes) mix(o, brass(midi(m), len, { vel, bright, att: 0.022, seed: 600 + m + Math.round(t0 * 100) }), t0, g); };
  stab(0.0, [[36, 0.9], [48, 0.8], [51, 0.5], [55, 0.9], [60, 0.4]], 0.2, 0.9, 1.0);
  stab(0.3, [[36, 0.9], [48, 0.8], [51, 0.5], [55, 0.9], [60, 0.4]], 0.2, 0.95, 1.05);
  stab(0.6, [[24, 0.9], [36, 1.0], [43, 0.6], [48, 0.8], [51, 1.0], [55, 0.6], [60, 0.5]], 1.2, 1.0, 1.25);
  // timpani on each hit
  const timp = (f, tau) => { const x = modal(tau * 5, [[f, 1, tau], [f * 1.5, 0.7, tau * 0.8], [f * 1.99, 0.5, tau * 0.6], [f * 2.44, 0.3, tau * 0.4]], { bend: 0.05, bendTau: 0.03 }); mix(x, env(lp(noise(0.05, 'white', r), 600), decay(0.008)), 0, 0.8); return x; };
  mix(o, timp(midi(36), 0.12), 0.0, 0.9);
  mix(o, timp(midi(36), 0.12), 0.3, 0.95);
  mix(o, timp(midi(36), 0.4), 0.6, 1.2);
  // rumble under the last note: timpani roll + low noise
  for (let t = 0.68, i = 0; t < 1.6; t += 0.052, i++) mix(o, timp(midi(36) * (1 + (r() - 0.5) * 0.01), 0.1), t, 0.3 * (1 - (t - 0.6) / 1.4) * (0.8 + r() * 0.4));
  mix(o, env(lp(noise(1.4, 'brown', r), 140, 0.9), (t) => smooth(t / 0.05) * Math.exp(-t / 0.55)), 0.6, 1.3);
  // dark tam-tam wash on the final hit
  mix(o, env(bp(noise(1.3, 'pink', r), (t) => 900 + 1500 * Math.exp(-t / 0.2), 0.5), (t) => smooth(t / 0.01) * Math.exp(-t / 0.3)), 0.6, 0.8);
  env(o, (t) => (t < 1.25 ? 1 : Math.exp(-(t - 1.25) / 0.28)));
  return drive(room(drive(o, 1.6), 0.3, { rt: 1.1, damp: 0.5, pre: 0.015 }), 1.2);
});

def('notguilty', 32000, { len: 1.95, fadeIn: 0.001, fadeOut: 0.25 }, () => {
  const d = 1.9, o = buf(d + 0.3), r = newRng(71);
  const br = (t0, m, len, vel, g, bright = 1.1) => mix(o, brass(midi(m), len, { vel, bright, att: 0.02, seed: 700 + m + Math.round(t0 * 100) }), t0, g);
  // ta-ta-ta TAAAA: G C E -> held C major with G on top
  for (const [t0, m] of [[0, 67], [0.13, 72], [0.26, 76]]) { br(t0, m, 0.085, 0.9, 1.0); br(t0, m - 12, 0.085, 0.9, 0.7); mix(o, marimba(m + 12, 0.3, 1.2), t0, 0.35); }
  const t1 = 0.4;
  for (const [m, g] of [[36, 0.7], [48, 0.9], [55, 0.7], [60, 0.8], [64, 0.8], [67, 0.8], [72, 0.9], [79, 1.0]]) br(t1, m, 1.15, 1.0, g * 0.72, 1.25);
  // bells sprinkled up the chord
  for (const [dt, m] of [[0, 84], [0.07, 88], [0.14, 91], [0.21, 96], [0.3, 100], [0.42, 103]]) mix(o, bell(midi(m), 1.2, { tau: 0.45, bright: 0.8 }), t1 + dt, 0.4);
  mix(o, bell(midi(72), 1.4, { tau: 0.6, bright: 0.6, hum: 0.3 }), t1, 0.5);
  // timpani + soft crash on the arrival
  mix(o, modal(1.2, [[midi(36), 1, 0.3], [midi(36) * 1.5, 0.7, 0.24], [midi(36) * 1.99, 0.5, 0.18]], { bend: 0.05, bendTau: 0.03 }), t1, 1.1);
  mix(o, env(hp(bp(noise(1.5, 'white', r), 6500, 0.4), 3000), (t) => smooth(t / 0.004) * Math.exp(-t / 0.33)), t1, 0.5);
  mix(o, env(hp(noise(0.4, 'white', r), 5000), (t) => (t / 0.4) ** 3), 0, 0.2); // tiny lift into the chord
  env(o, (t) => (t < 1.3 ? 1 + 0.12 * smooth((t - t1) / 0.5) : 1.12 * Math.exp(-(t - 1.3) / 0.3)));
  return drive(room(drive(o, 1.5), 0.28, { rt: 1.0, damp: 0.35, pre: 0.012 }), 1.2);
});

def('gasp', 32000, { len: 1.12, fadeIn: 0.015, fadeOut: 0.15 }, () => {
  const d = 1.1, o = buf(d + 0.3), r = newRng(4242);
  for (const f0 of [98, 110, 123, 139, 156, 175, 196, 220, 247, 277, 311, 349]) {
    const start = r() * 0.08, len = d - start - r() * 0.12;
    const up = 1.22 + r() * 0.3, glideT = 0.3 + r() * 0.2, det = 1 + (r() - 0.5) * 0.035;
    const vr = 4.8 + r() * 1.6, vd = 0.01 + r() * 0.014, ph = r() * TAU;
    const f = (t) => f0 * det * (1 + (up - 1) * smooth(t / glideT)) * (1 - 0.1 * smooth((t - 0.55) / 0.5)) * (1 + vd * Math.min(1, t / 0.3) * Math.sin(TAU * vr * t + ph));
    const fem = f0 > 190 ? 1.16 : 1;
    // vowel drifts from an open "oh" to a rounder "oo"
    const v = voice(f, len, (t) => fem * lerp(560, 390, smooth(t / 0.55)), (t) => fem * lerp(980, 800, smooth(t / 0.55)), 2550 * fem, r, 0.3);
    env(v, adsr(0.07 + r() * 0.07, 0.2, 0.78, 0.38 + r() * 0.1, len));
    mix(o, v, start, 0.5 + r() * 0.5);
  }
  mix(o, env(bp(noise(0.3, 'pink', r), 1400, 0.8), (t) => smooth(t / 0.03) * Math.exp(-t / 0.07)), 0, 1.2); // the sharp intake of breath
  return room(o, 0.4, { rt: 0.7, damp: 0.5, pre: 0.01 });
});

def('murmur', 22050, { len: 4, loop: true, peak: -6 }, () => {
  const L = 4, r = newRng(99), o = buf(L + 1.5);
  const bed = env(circ(noise(L, 'pink', r), (x) => lp(bp(x, 430, 0.6), 1000, 0.7)), (t) => 0.7 + 0.18 * Math.sin((TAU * t) / L + 1) + 0.12 * Math.sin((TAU * 3 * t) / L + 2.2));
  mix(o, bed, 0, 2.2);
  for (let i = 0; i < 56; i++) { // voice-ish syllable blobs
    const t0 = r() * L, len = 0.11 + r() * 0.24, f0 = 92 + r() * 150, fall = 0.82 + r() * 0.32, ph = r() * TAU;
    const v = voice((t) => f0 * lerp(1, fall, t / len) * (1 + 0.02 * Math.sin(TAU * 5 * t + ph)), len, 300 + r() * 420, 850 + r() * 800, 2300, r, 0.15);
    env(v, (t) => Math.sin(Math.PI * clamp(t / len, 0, 1)) ** 1.5);
    mix(o, v, t0, 0.3 + r() * 0.6);
  }
  const x = fold(o, L);
  mix(x, fold(reverb(x, { rt: 0.8, damp: 0.6 }), L), 0, 0.5);
  return circ(x, (y) => lp(y, 1500, 0.7));
});

def('heartbeat', 22050, { len: 2.4, loop: true, peak: -1.5 }, () => {
  const L = 2.4, o = buf(L + 0.6);
  for (let b = 0; b < 4; b++) {
    const t0 = b * 0.6 + 0.03; // loop point sits in the quiet just before the lub
    mix(o, drive(thump(54, 0.085, { bend: 1.5, bendTau: 0.02, seed: 81, nz: 0.5 }), 2.5), t0, 1.0); // lub
    mix(o, drive(thump(68, 0.06, { bend: 1.2, bendTau: 0.015, seed: 82, nz: 0.4 }), 2.2), t0 + 0.19, 0.7); // dub
    mix(o, modal(0.04, [[2900, 1, 0.004], [4300, 0.5, 0.003]]), t0 + 0.3, 0.05); // tick
    mix(o, modal(0.04, [[2300, 1, 0.005], [3500, 0.5, 0.003]]), t0, 0.04); // tock
  }
  return fold(o, L);
});

def('ding', 32000, { len: 0.6, fadeIn: 0.0005, fadeOut: 0.12 }, () => {
  const d = 0.6, f = midi(91), o = buf(d); // G6
  mix(o, modal(d, [[f, 1, 0.19], [f * 2.76, 0.4, 0.09]]), 0, 1);
  mix(o, modal(d, [[f * 0.5, 0.18, 0.2]]), 0, 1); // warmth under the two partials
  mix(o, env(hp(noise(0.005, 'white', newRng(91)), 3500), decay(0.001)), 0, 0.12);
  return room(o, 0.22, { rt: 0.5, damp: 0.25, tail: 0.02 });
});

def('summons', 32000, { len: 0.82, fadeIn: 0.001, fadeOut: 0.08 }, () => {
  const o = buf(0.85);
  for (const [t0, m, len] of [[0, 67, 0.1], [0.15, 72, 0.26]]) {
    mix(o, brass(midi(m), len, { bright: 1.25, att: 0.016, seed: 800 + m }), t0, 0.9);
    mix(o, brass(midi(m - 12), len, { bright: 1.0, att: 0.016, seed: 820 + m }), t0, 0.6);
    mix(o, brass(midi(m + 7), len, { bright: 0.9, att: 0.016, seed: 840 + m }), t0, 0.35);
  }
  mix(o, paperSlap(85), 0.56, 1.5);
  return drive(room(drive(o, 1.5), 0.2, { rt: 0.4, damp: 0.5, tail: 0.02 }), 1.2);
});

def('scribble', 32000, { len: 0.3, fadeIn: 0.004, fadeOut: 0.02 }, () => {
  const d = 0.3, r = newRng(111), o = buf(d);
  const strokes = [[0.0, 0.055, 0.8], [0.062, 0.04, 0.6], [0.108, 0.07, 1.0], [0.186, 0.035, 0.65], [0.226, 0.068, 0.9]];
  const grain = lp1(noise(d, 'white', r), 260); // stick-slip of graphite on tooth
  const a = new Float32Array(N(d));
  for (const [t0, len, g] of strokes) for (let i = N(t0); i < N(t0 + len) && i < a.length; i++) { const p = (i / SR - t0) / len; a[i] = g * Math.sin(Math.PI * p ** 0.6) ** 0.8; }
  const scr = bp(noise(d, 'white', r), (t) => 3300 + 900 * Math.sin(TAU * 9 * t), 0.9);
  for (let i = 0; i < o.length; i++) o[i] = scr[i] * a[i] * (0.35 + 9 * Math.abs(grain[i]));
  const paper = bp(noise(d, 'pink', r), 520, 1.2);
  for (let i = 0; i < o.length; i++) o[i] += paper[i] * a[i] * 1.6;
  return o;
});

def('type', 32000, { len: 0.058, fadeIn: 0.0003, fadeOut: 0.012 }, () => {
  const o = buf(0.06), r = newRng(121);
  mix(o, modal(0.05, [[2240, 1, 0.005], [3480, 0.7, 0.004], [5150, 0.4, 0.003], [1320, 0.5, 0.006]]), 0, 0.6); // type-bar
  mix(o, env(hp(noise(0.006, 'white', r), 3000), decay(0.001, 0.0001)), 0, 0.8);
  // platen hit a few ms later
  mix(o, modal(0.05, [[640, 1, 0.008], [980, 0.6, 0.006], [1650, 0.4, 0.004]]), 0.007, 0.8);
  mix(o, env(bp(noise(0.02, 'white', r), 2200, 0.7), decay(0.004, 0.0002)), 0.007, 0.9);
  mix(o, modal(0.05, [[196, 1, 0.012]], { bend: 0.5, bendTau: 0.006 }), 0.007, 0.7);
  return drive(o, 1.8);
});

def('swell', 32000, { len: 1.2, fadeIn: 0.02, fadeOut: 0.03 }, () => {
  const d = 1.2, r = newRng(131), o = buf(d);
  const p = (t) => clamp(t / d, 0, 1);
  mix(o, env(bp(noise(d, 'white', r), (t) => 280 * 24 ** (p(t) ** 1.4), 2.2), (t) => p(t) ** 2.2), 0, 1.0);
  mix(o, env(hp(noise(d, 'white', r), 5000), (t) => p(t) ** 4), 0, 0.25);
  const f = (t) => 98 * 2 ** (3 * p(t) ** 1.6);
  const tone = buf(d);
  mix(tone, osc('saw', d, f), 0, 0.5); mix(tone, osc('saw', d, (t) => f(t) * 1.008), 0, 0.5); mix(tone, osc('sine', d, (t) => f(t) * 2), 0, 0.4);
  const trem = (t) => 0.7 + 0.3 * Math.sin(TAU * (4 * t + 9 * t * t)); // accelerating flutter
  mix(o, env(lp(tone, (t) => 300 + 5000 * p(t) ** 2, 1.5), (t) => p(t) ** 1.8 * trem(t)), 0, 0.7);
  return drive(o, 1.4);
});

def('sparkle', 32000, { len: 1.12, fadeIn: 0.002, fadeOut: 0.2 }, () => {
  const d = 1.1, r = newRng(141), o = buf(d + 0.2);
  const scale = [84, 86, 88, 91, 93, 96, 98, 100, 103, 105, 108, 110, 112];
  let t = 0;
  for (let i = 0; i < 17; i++) {
    const m = scale[Math.min(scale.length - 1, Math.round(i * 0.75 + (r() - 0.5) * 1.5))] + (r() < 0.2 ? 12 : 0);
    mix(o, bell(midi(Math.min(m, 115)), 0.5, { tau: 0.1 + r() * 0.1, bright: 0.6 }), t, 0.5 + r() * 0.5);
    t += 0.03 + r() * 0.035;
  }
  mix(o, env(hp(noise(d, 'white', r), 7000), (tt) => 0.5 * Math.sin(Math.PI * clamp(tt / 0.9, 0, 1)) ** 2 * (0.5 + 0.5 * Math.sin(TAU * 19 * tt))), 0, 0.12);
  return room(o, 0.3, { rt: 0.8, damp: 0.15 });
});

def('served', 32000, { len: 1.0, fadeIn: 0.0005, fadeOut: 0.18 }, () => {
  const o = buf(1.1), r = newRng(151);
  // "cha": ratchet + drawer
  for (const [t0, g] of [[0, 0.7], [0.032, 0.8], [0.064, 1.0]]) {
    mix(o, modal(0.04, [[1850, 1, 0.005], [2940, 0.7, 0.004], [4400, 0.4, 0.003]]), t0, 0.4 * g);
    mix(o, env(bp(noise(0.015, 'white', r), 3000, 0.8), decay(0.002, 0.0001)), t0, 0.5 * g);
  }
  mix(o, thump(120, 0.03, { seed: 152 }), 0.064, 0.6);
  // "ching": till bell + coins
  mix(o, modal(0.9, [[2217, 1, 0.3], [2217 * 2.01, 0.5, 0.2], [2217 * 2.76, 0.45, 0.14], [5870, 0.3, 0.08], [1108, 0.2, 0.3]]), 0.12, 0.8);
  mix(o, env(hp(noise(0.05, 'white', r), 6000), decay(0.008, 0.0003)), 0.12, 0.3);
  for (let i = 0; i < 5; i++) mix(o, modal(0.1, [[4200 + r() * 2600, 1, 0.012 + r() * 0.012]]), 0.15 + r() * 0.14, 0.12);
  // rising major arpeggio
  [72, 76, 79, 84].forEach((m, i) => {
    const t0 = 0.3 + i * 0.075, last = i === 3;
    mix(o, marimba(m, 0.6, 1.2), t0, 0.7);
    mix(o, bell(midi(m + 12), 0.7, { tau: last ? 0.3 : 0.12, bright: 0.6 }), t0, last ? 0.55 : 0.35);
    mix(o, pluck(midi(m - 12), 0.4, { tau: 0.2 }), t0, 0.4);
  });
  return drive(room(o, 0.22, { rt: 0.6, damp: 0.25 }), 1.2);
});

def('trombone', 32000, { len: 2.2, fadeIn: 0.004, fadeOut: 0.12 }, () => {
  const o = buf(2.4);
  const notes = [[0, 58, 0.34], [0.42, 57, 0.34], [0.84, 56, 0.34], [1.26, 55, 0.86]];
  notes.forEach(([t0, m, len], i) => {
    const last = i === 3, f0 = midi(m);
    const f = last
      ? (t) => f0 * 2 ** ((-45 * smooth(t / 0.06) * 0 - 90 * smooth((t - 0.25) / 0.6) + 22 * smooth((t - 0.15) / 0.3) * Math.sin(TAU * 5.4 * t)) / 1200) * (1 - 0.03 * (1 - smooth(t / 0.07)))
      : (t) => f0 * (1 - 0.035 * (1 - smooth(t / 0.07))) * 2 ** ((-25 * smooth((t - 0.2) / 0.15)) / 1200);
    // "wah": mouth opens then closes; the last one wobbles like a plunger mute
    const cut = last
      ? (t) => 380 + 1500 * Math.sin(Math.PI * clamp(t / 0.5, 0, 1)) ** 0.8 * (1 - 0.5 * smooth((t - 0.3) / 0.5)) + 520 * smooth((t - 0.2) / 0.25) * (0.5 + 0.5 * Math.sin(TAU * 5.4 * t)) * (1 - 0.6 * smooth((t - 0.55) / 0.35))
      : (t) => 360 + 1700 * Math.sin(Math.PI * clamp(t / (len + 0.04), 0, 1)) ** 0.7;
    mix(o, brass(f, len, { cut, q: 2.2, voices: 2, det: 4, att: 0.035, rel: last ? 0.16 : 0.06, vib: 0, seed: 900 + i }), t0, last ? 1 : 0.92);
  });
  return drive(room(o, 0.16, { rt: 0.45, damp: 0.5 }), 1.3);
});

def('nope', 32000, { len: 0.3, fadeIn: 0.004, fadeOut: 0.03 }, () => {
  const o = buf(0.3);
  for (const [t0, f, g] of [[0, 164.8, 1], [0.155, 138.6, 0.95]]) {
    const len = 0.115, x = buf(len);
    mix(x, osc('tri', len, f), 0, 0.9);
    mix(x, osc('square', len, f, { pw: 0.42 }), 0, 0.35);
    mix(x, osc('sine', len, f * 2.0), 0, 0.3);
    mix(o, env(lp(x, 820, 0.9), adsr(0.012, 0.03, 0.85, 0.035, len)), t0, g);
  }
  return drive(o, 1.3);
});

def('snail', 32000, { len: 0.92, fadeIn: 0.004, fadeOut: 0.06 }, () => {
  const o = buf(0.95), r = newRng(161);
  // slow comic slide whistle
  const d = 0.5, f = (t) => 470 * 3.1 ** smooth(t / 0.46) ** 1.15 * (1 + 0.012 * Math.sin(TAU * 6.5 * t) * smooth(t / 0.2));
  const w = buf(d);
  mix(w, osc('sine', d, f), 0, 1); mix(w, osc('sine', d, (t) => f(t) * 2), 0, 0.14); mix(w, osc('sine', d, (t) => f(t) * 3), 0, 0.05);
  mix(w, bp(noise(d, 'white', r), f, 6), 0, 0.5); // breath riding the pitch
  mix(o, env(w, adsr(0.035, 0.05, 0.85, 0.05, d)), 0, 0.75);
  // boop boop
  for (const [t0, m] of [[0.55, 46], [0.73, 41]]) {
    mix(o, brass(midi(m), 0.085, { bright: 0.55, att: 0.014, rel: 0.06, voices: 2, det: 3, seed: 950 + m }), t0, 1.0);
    mix(o, env(osc('sine', 0.16, midi(m)), adsr(0.01, 0.03, 0.7, 0.07, 0.16)), t0, 0.6);
    mix(o, env(osc('tri', 0.16, midi(m) * 2), adsr(0.01, 0.03, 0.6, 0.07, 0.16)), t0, 0.3);
  }
  return drive(room(o, 0.12, { rt: 0.35, damp: 0.5, tail: 0.02 }), 1.3);
});

def('theme', 32000, { len: 9.6, loop: true, peak: -3 }, () => {
  // 8 bars of cut time, half-note = 100 bpm -> quarter = 0.3 s, bar = 1.2 s, loop = 9.6 s exactly
  const Q = 0.3, E = Q / 2, BAR = 4 * Q, L = 8 * BAR, o = buf(L + 2), r = newRng(171);
  const at = (bar, q) => bar * BAR + q * Q;
  // melody (marimba + pizzicato an octave down): [midi, length in eighths], null = rest
  const tune = [
    /* A */ [[67, 1.5], [67, 0.5], [72, 2], [76, 1], [74, 1], [72, 2]],
    [[76, 1.5], [74, 0.5], [76, 2], [79, 2], [null, 2]],
    [[81, 1.5], [81, 0.5], [81, 1], [79, 1], [77, 1], [76, 1], [77, 2]],
    [[74, 1.5], [76, 0.5], [74, 1], [71, 1], [67, 2], [67, 1], [71, 1]],
    /* B */ [[72, 1], [76, 1], [81, 2], [79, 1], [76, 1], [72, 2]],
    [[69, 1], [72, 1], [77, 2], [76, 1], [72, 1], [69, 2]],
    [[74, 1], [78, 1], [81, 1], [84, 1], [83, 1], [81, 1], [79, 1], [77, 1]],
    [[76, 1.5], [74, 0.5], [72, 2], [null, 4]],
  ];
  const mel = buf(L + 2);
  tune.forEach((bar, b) => {
    let e = 0;
    for (const [m, len] of bar) {
      if (m != null) {
        const t0 = b * BAR + e * E + (r() - 0.5) * 0.004;
        const onBeat = e % 4 === 0, vel = (len < 1 ? 0.6 : onBeat ? 1 : 0.82) * (0.94 + r() * 0.12);
        mix(mel, marimba(m, 0.7, 0.9), t0, vel);
        mix(mel, pluck(midi(m - 12), 0.45, { tau: 0.16, damp: 0.7, maxF: 4000 }), t0, vel * 0.55);
        if (b >= 4) mix(mel, bell(midi(m + 12), 0.4, { tau: 0.09, bright: 0.3 }), t0, vel * 0.1); // B phrase gets a glint of glockenspiel
      }
      e += len;
    }
  });
  mix(o, mel, 0, 1.0);
  // plucky bass, two-feel with walk-ups: [midi, quarter position, length in quarters]
  const bassLine = [
    [[36, 0, 2], [43, 2, 2]],
    [[48, 0, 2], [43, 2, 1], [40, 3, 1]],
    [[41, 0, 2], [48, 2, 1], [45, 3, 1]],
    [[43, 0, 2], [50, 2, 1], [47, 3, 1]],
    [[45, 0, 2], [40, 2, 1], [43, 3, 1]],
    [[41, 0, 2], [48, 2, 1], [45, 3, 1]],
    [[50, 0, 1], [42, 1, 1], [43, 2, 1], [47, 3, 1]],
    [[48, 0, 1], [43, 1, 1], [36, 2, 1]],
  ];
  const bass = buf(L + 2);
  bassLine.forEach((bar, b) => {
    for (const [m, q, len] of bar) {
      const f = midi(m), d = len * Q + 0.12;
      const x = pluck(f, d, { tau: 0.3 + len * 0.1, pos: 0.18, damp: 0.35, maxF: 1800 });
      mix(x, env(osc('sine', d, f), (t) => smooth(t / 0.006) * Math.exp(-t / 0.3)), 0, 0.6); // round fundamental
      mix(x, env(osc('tri', d, f * 2), (t) => smooth(t / 0.004) * Math.exp(-t / 0.12)), 0, 0.25);
      env(x, (t) => 1 - smooth((t - len * Q + 0.02) / 0.1)); // damp at note end
      mix(bass, x, at(b, q), q === 0 ? 1 : 0.85);
    }
  });
  mix(o, bass, 0, 0.95);
  // organ stabs on the off-beats
  const C = [60, 64, 67], F = [60, 65, 69], G = [59, 62, 67], Am = [60, 64, 69], D7 = [60, 62, 66], G7 = [59, 62, 65];
  const chords = [[C, C], [C, C], [F, F], [G, G], [Am, Am], [F, F], [D7, G7], [C, null]];
  const org = buf(L + 2);
  chords.forEach(([c1, c2], b) => {
    if (c1) for (const m of c1) mix(org, organ(m, 0.1), at(b, 1), 0.33);
    if (c2) for (const m of c2) mix(org, organ(m, 0.1), at(b, 3), 0.36);
  });
  for (const m of [48, 55, 60, 64, 67, 72]) mix(org, organ(m, 0.2), at(7, 2), 0.3); // the pompous final chord
  mix(o, lp(org, 3200, 0.7), 0, 0.42);
  // brushes + hat + soft kick
  const drums = buf(L + 2);
  const hat = (g, seed) => env(lp(hp(noise(0.06, 'white', newRng(seed)), 5200, 0.9), 9000), decay(0.014 + g * 0.012, 0.0005));
  const brush = (seed) => { const x = env(bp(noise(0.2, 'white', newRng(seed)), 1900, 0.5), (t) => smooth(t / 0.007) * Math.exp(-t / 0.055)); mix(x, modal(0.1, [[196, 1, 0.03], [318, 0.5, 0.02]]), 0, 0.25); return x; };
  const kick = () => { const x = modal(0.25, [[52, 1, 0.07]], { bend: 1.3, bendTau: 0.018 }); mix(x, env(lp(noise(0.01), 1500), decay(0.002)), 0, 0.3); return x; };
  for (let b = 0; b < 8; b++) {
    for (let e = 0; e < 8; e++) {
      const t0 = b * BAR + e * E + (e % 2 ? 0.012 : 0); // a whisker of swing on the hat
      if (b === 7 && e >= 5) continue; // leave air around the gavel
      const g = e % 4 === 2 ? 0.8 : e % 2 ? 0.3 : 0.5;
      mix(drums, hat(g, 300 + b * 8 + e), t0, 0.16 * g);
    }
    for (const q of [1, 3]) if (!(b === 7 && q === 3)) mix(drums, brush(400 + b * 4 + q), at(b, q), 0.34);
    for (const q of [0, 2]) mix(drums, kick(), at(b, q), q === 0 ? 0.6 : 0.45);
  }
  // brush swirl: breathing noise, one swish per half-bar (exactly periodic)
  mix(drums, env(circ(noise(L, 'pink', r), (x) => bp(x, 2600, 0.7)), (t) => 0.5 - 0.5 * Math.cos((TAU * t) / (2 * Q))), 0, 0.22);
  // snare pick-up into the repeat: two soft ghost notes
  mix(drums, brush(499), at(7, 3) + E + 0.075, 0.12);
  mix(o, drums, 0, 1.0);
  // gavel "tok" on beat 4 of the last bar
  mix(o, gavelHit(0.8, 1.35, 301), at(7, 3), 0.75);
  let x = fold(o, L);
  mix(x, fold(reverb(x, { rt: 0.55, damp: 0.45, pre: 0.01 }), L), 0, 0.16);
  x = circ(x, (y) => lp(y, 8500, 0.6)); // it lives under the app: no harsh highs
  return drive(gain(x, 1 / peakOf(x)), 1.25);
});

/* ---------------------------------------------------------------- finishing */

function finish(raw, { len, fadeIn = 0.005, fadeOut = 0.01, peak = -1.5, loop = false }) {
  const n = len ? N(len) : raw.length;
  let x = new Float32Array(n);
  x.set(raw.subarray(0, Math.min(n, raw.length)));
  if (loop) {
    let m = 0; for (let i = 0; i < n; i++) m += x[i];
    m /= n; for (let i = 0; i < n; i++) x[i] -= m;
  } else {
    x = hp1(x, 18); // DC blocker
    const a = Math.max(1, N(fadeIn)), b = Math.max(1, N(fadeOut));
    for (let i = 0; i < a && i < n; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
    for (let i = 0; i < b && i < n; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  }
  return norm(x, 10 ** (peak / 20));
}
function wav(x, sr) {
  const out = Buffer.alloc(44 + x.length * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + x.length * 2, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(sr, 24); out.writeUInt32LE(sr * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) out.writeInt16LE(Math.round(clamp(x[i], -1, 1) * 32767), 44 + i * 2);
  return out;
}

const only = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
let total = 0;
for (const { name, sr, opts, render } of DEFS) {
  if (only.length && !only.includes(name)) continue;
  SR = sr;
  seedCounter = 1;
  const x = finish(render(), opts);
  const bytes = wav(x, sr);
  fs.writeFileSync(path.join(OUT, `${name}.wav`), bytes);
  total += bytes.length;
  let rms = 0, dc = 0;
  for (let i = 0; i < x.length; i++) { rms += x[i] * x[i]; dc += x[i]; }
  rms = Math.sqrt(rms / x.length); dc /= x.length;
  let extra = '';
  if (opts.loop) { // seam: wrap-around step vs. the largest ordinary step
    let mx = 0; for (let i = 1; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i] - x[i - 1]));
    extra = `  loop seam ${Math.abs(x[0] - x[x.length - 1]).toFixed(4)} (max step ${mx.toFixed(4)})`;
  }
  console.log(`${name.padEnd(11)} ${(x.length / sr).toFixed(3).padStart(6)} s  ${String(sr).padStart(5)} Hz  peak ${(20 * Math.log10(peakOf(x))).toFixed(1)} dBFS  rms ${(20 * Math.log10(rms)).toFixed(1)} dB  dc ${dc.toFixed(5)}  ${(bytes.length / 1024).toFixed(0).padStart(4)} kB${extra}`);
}
console.log(`${only.length ? 'rendered' : 'total'}: ${(total / 1024 / 1024).toFixed(2)} MB in ${OUT}`);
