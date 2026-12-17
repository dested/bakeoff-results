#!/usr/bin/env node
/**
 * Roo Court — procedural sound design.
 *
 *   node scripts/gen-sfx.mjs            # render every sound
 *   node scripts/gen-sfx.mjs gavel boing  # render just these
 *
 * Writes assets/sfx/<name>.wav — mono, 16-bit PCM, 22050 Hz, peaks normalised to -1 dBFS.
 * Zero dependencies: everything below (oscillators, filters, reverb, instruments) is synthesised
 * from scratch. Rendering is deterministic (seeded RNG per sound), so re-running gives identical files.
 * SFX_DEBUG=1 warns about any layer that was cut off while still audible.
 *
 * Each sound is { dur, fadeOut?, squash?, loop?, make() }. Loops (tension_loop) are rendered into a
 * circular buffer and every effect runs in steady state, so the last sample flows into the first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SR = 22050;
const TAU = Math.PI * 2;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets', 'sfx');

/* ════════════════════════════════════════════════════════════════════════════
 * Basics
 * ════════════════════════════════════════════════════════════════════════════ */

let rngState = 1;
/** Seed the RNG (mulberry32). */
function seed(n) {
  rngState = Math.imul(n | 0, 2654435761) >>> 0 || 1;
}
function rnd() {
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const hashStr = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
};
const ns = (sec) => Math.max(1, Math.round(sec * SR));
const buf = (sec) => new Float64Array(ns(sec));
const cents = (c) => Math.pow(2, c / 1200);
const dB = (d) => Math.pow(10, d / 20);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'C#4' | 'Bb2' -> Hz */
function hz(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  const pc = NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return mtof(12 * (Number(m[3]) + 1) + pc);
}

let currentSound = '';
const DEBUG = !!process.env.SFX_DEBUG;
/**
 * Layers get a short raised-cosine fade at their end so a voice rendered a bit short can never click
 * (SFX_DEBUG=1 reports any layer that was still loud when its buffer ended).
 */
function tailGain(src, i) {
  const n = src.length, f = Math.min(Math.round(0.006 * SR), n >> 3);
  const k = n - 1 - i;
  return k >= f ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * k) / f);
}
function checkTail(src) {
  if (!DEBUG || src.length < SR * 0.02) return;
  const p = peakOf(src);
  let t = 0;
  for (let i = src.length - Math.round(0.005 * SR); i < src.length; i++) t = Math.max(t, Math.abs(src[i]));
  if (p > 0 && t / p > 0.01) console.warn(`  [${currentSound}] layer of ${(src.length / SR).toFixed(3)}s ends at ${(20 * Math.log10(t / p)).toFixed(1)} dB`);
}
/** Add src into dst at `at` seconds. */
function mix(dst, src, at = 0, g = 1) {
  checkTail(src);
  const o = Math.round(at * SR);
  const end = Math.min(src.length, dst.length - o);
  for (let i = Math.max(0, -o); i < end; i++) dst[o + i] += src[i] * g * tailGain(src, i);
  return dst;
}
/** Add src into a circular (loop) buffer: anything past the end wraps to the start. */
function mixWrap(dst, src, at = 0, g = 1) {
  checkTail(src);
  const n = dst.length;
  let o = Math.round(at * SR) % n;
  if (o < 0) o += n;
  for (let i = 0; i < src.length; i++) dst[(o + i) % n] += src[i] * g * tailGain(src, i);
  return dst;
}
function gain(b, g) {
  for (let i = 0; i < b.length; i++) b[i] *= g;
  return b;
}
/** Multiply by an envelope function of time (seconds). */
function amp(b, env) {
  for (let i = 0; i < b.length; i++) b[i] *= env(i / SR);
  return b;
}
/** tanh saturation, unity gain for full-scale input. */
function sat(b, drive = 1.5) {
  const k = Math.tanh(drive);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * drive) / k;
  return b;
}
function peakOf(b) {
  let p = 0;
  for (let i = 0; i < b.length; i++) p = Math.max(p, Math.abs(b[i]));
  return p;
}
function normalize(b, to = 1) {
  const p = peakOf(b);
  return p > 0 ? gain(b, to / p) : b;
}

/* ════════════════════════════════════════════════════════════════════════════
 * Envelopes
 * ════════════════════════════════════════════════════════════════════════════ */

/** Linear attack then exponential decay (time constant tau), optional hold. */
const perc = (a, tau, hold = 0) => (t) =>
  t < 0 ? 0 : t < a ? t / a : t < a + hold ? 1 : Math.exp(-(t - a - hold) / tau);

/** ADSR with a curved attack and exponential decay/release. `gate` = note length in seconds. */
function adsr(a, d, s, r, gate) {
  const pre = (t) =>
    t <= 0 ? 0 : t < a ? Math.sin((t / a) * Math.PI * 0.5) : s + (1 - s) * Math.exp((-(t - a) / Math.max(d, 1e-4)) * 3);
  const atGate = pre(gate);
  return (t) => (t <= gate ? pre(t) : atGate * Math.exp((-(t - gate) / Math.max(r, 1e-4)) * 4.6));
}

/** Breakpoint envelope [[t, v], ...]; 'exp' interpolates geometrically (good for frequencies). */
function bp(points, curve = 'lin') {
  return (t) => {
    if (t <= points[0][0]) return points[0][1];
    for (let k = 1; k < points.length; k++) {
      const [t1, v1] = points[k];
      if (t <= t1) {
        const [t0, v0] = points[k - 1];
        const u = (t - t0) / (t1 - t0);
        return curve === 'exp' ? v0 * Math.pow(v1 / v0, u) : v0 + (v1 - v0) * u;
      }
    }
    return points[points.length - 1][1];
  };
}

/** Smooth random function in [-1, 1] with `rate` new targets per second (for jitter / flutter). */
function wobble(dur, rate) {
  const m = Math.ceil(dur * rate) + 3;
  const pts = Array.from({ length: m }, () => rnd() * 2 - 1);
  return (t) => {
    const x = Math.max(0, t) * rate;
    const i = Math.min(Math.floor(x), m - 2);
    return lerp(pts[i], pts[i + 1], smooth(x - i));
  };
}

/* ════════════════════════════════════════════════════════════════════════════
 * Oscillators & noise
 * ════════════════════════════════════════════════════════════════════════════ */

/** PolyBLEP residual — removes most aliasing from saw/square discontinuities. */
function blep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

/**
 * Oscillator. type: sine | tri | saw | square (with pulse width). freq: Hz or (t) => Hz (pitch envelopes).
 */
function osc(type, dur, freq, { phase = 0, pw = 0.5 } = {}) {
  const n = ns(dur);
  const out = new Float64Array(n);
  const isFn = typeof freq === 'function';
  let fr = isFn ? 0 : freq;
  let ph = phase % 1;
  for (let i = 0; i < n; i++) {
    if (isFn) fr = freq(i / SR);
    const dt = Math.min(Math.abs(fr) / SR, 0.49);
    let v;
    if (type === 'sine') v = Math.sin(TAU * ph);
    else if (type === 'tri') v = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4;
    else if (type === 'saw') v = 2 * ph - 1 - blep(ph, dt);
    else if (type === 'square') {
      let t2 = ph - pw;
      if (t2 < 0) t2 += 1;
      v = (ph < pw ? 1 : -1) + blep(ph, dt) - blep(t2, dt);
    } else throw new Error(`bad osc ${type}`);
    out[i] = v;
    ph += dt;
    if (ph >= 1) ph -= 1;
  }
  return out;
}

/** white | pink (Paul Kellet) | brown noise */
function noise(dur, color = 'white') {
  const n = ns(dur);
  const out = new Float64Array(n);
  if (color === 'white') {
    for (let i = 0; i < n; i++) out[i] = rnd() * 2 - 1;
  } else if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.18;
      b6 = w * 0.115926;
    }
  } else {
    let y = 0;
    for (let i = 0; i < n; i++) {
      y = (y + 0.02 * (rnd() * 2 - 1)) / 1.02;
      out[i] = y * 3.5;
    }
  }
  return out;
}

/** Sum of exponentially decaying sines — modal synthesis for wood, bars, bells. modes: [[Hz, amp, decaySec], ...] */
function modal(dur, modes, { pitch = 1, attack = 0 } = {}) {
  const n = ns(dur);
  const out = new Float64Array(n);
  const an = Math.round(attack * SR);
  for (const [f0, a, d] of modes) {
    const f = f0 * pitch;
    if (f >= SR * 0.47 || a === 0) continue;
    const w = (TAU * f) / SR;
    const k = Math.exp(-1 / (d * SR));
    // recursive sine (cheap and exact): s[n] = 2cos(w) s[n-1] - s[n-2], starting at phase 0
    const c = 2 * Math.cos(w);
    let s1 = Math.sin(-w), s2 = Math.sin(-2 * w), e = a;
    for (let i = 0; i < n; i++) {
      const s = c * s1 - s2;
      s2 = s1;
      s1 = s;
      out[i] += s * e * (i < an ? i / an : 1);
      e *= k;
      if (e < 1e-6) break;
    }
  }
  return out;
}

/* ════════════════════════════════════════════════════════════════════════════
 * Filters
 * ════════════════════════════════════════════════════════════════════════════ */

/**
 * Topology-preserving state-variable filter (Zavalishin). Stable under fast modulation,
 * so it's used for every sweep. mode: lp | bp (unity peak) | hp | notch. freq: Hz or (t) => Hz.
 */
function svf(x, mode, freq, q = 0.707) {
  const n = x.length;
  const out = new Float64Array(n);
  const isFn = typeof freq === 'function';
  const k = 1 / q;
  let a1 = 0, a2 = 0, a3 = 0;
  const coef = (f) => {
    const g = Math.tan((Math.PI * clamp(f, 10, SR * 0.46)) / SR);
    a1 = 1 / (1 + g * (g + k));
    a2 = g * a1;
    a3 = g * a2;
  };
  if (!isFn) coef(freq);
  let ic1 = 0, ic2 = 0;
  for (let i = 0; i < n; i++) {
    if (isFn) coef(freq(i / SR));
    const v0 = x[i];
    const v3 = v0 - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    out[i] = mode === 'lp' ? v2 : mode === 'bp' ? k * v1 : mode === 'hp' ? v0 - k * v1 - v2 : v0 - k * v1;
  }
  return out;
}

/** Static RBJ-cookbook biquad: lp | hp | bp | peak | lowshelf | highshelf. */
function biquad(x, type, f, q = 0.707, gainDb = 0) {
  const w = (TAU * clamp(f, 10, SR * 0.46)) / SR;
  const cw = Math.cos(w), sw = Math.sin(w), alpha = sw / (2 * q), A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
    case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
    case 'bp': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
    case 'peak': b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
    case 'lowshelf': {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 - (A - 1) * cw + s); b1 = 2 * A * (A - 1 - (A + 1) * cw); b2 = A * (A + 1 - (A - 1) * cw - s);
      a0 = A + 1 + (A - 1) * cw + s; a1 = -2 * (A - 1 + (A + 1) * cw); a2 = A + 1 + (A - 1) * cw - s;
      break;
    }
    case 'highshelf': {
      const s = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 + (A - 1) * cw + s); b1 = -2 * A * (A - 1 + (A + 1) * cw); b2 = A * (A + 1 + (A - 1) * cw - s);
      a0 = A + 1 - (A - 1) * cw + s; a1 = 2 * (A - 1 - (A + 1) * cw); a2 = A + 1 - (A - 1) * cw - s;
      break;
    }
    default: throw new Error(`bad biquad ${type}`);
  }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  const out = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    out[i] = y0;
  }
  return out;
}

/** One-pole lowpass / highpass. */
function onepole(x, fc, mode = 'lp') {
  const a = Math.exp((-TAU * fc) / SR);
  const out = new Float64Array(x.length);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y = (1 - a) * x[i] + a * y;
    out[i] = mode === 'lp' ? y : x[i] - y;
  }
  return out;
}

/** Broad tone shaping: low shelf @ lowHz and high shelf @ highHz (dB). Phones can't play sub-bass, so
 *  big sounds get their lows trimmed — that headroom goes to the mids that actually reach the ear. */
function tilt(x, lowDb = 0, highDb = 0, lowHz = 120, highHz = 3000) {
  let y = x;
  if (lowDb) y = biquad(y, 'lowshelf', lowHz, 0.707, lowDb);
  if (highDb) y = biquad(y, 'highshelf', highHz, 0.707, highDb);
  return y;
}

/* ════════════════════════════════════════════════════════════════════════════
 * Time-based effects
 * ════════════════════════════════════════════════════════════════════════════ */

/** Feedback delay with a lowpass in the loop (tape-ish echoes). */
function echo(x, { time = 0.12, fb = 0.35, wet = 0.3, lp = 4500, tail = 0 } = {}) {
  const n = x.length + ns(tail);
  const out = new Float64Array(n);
  const D = Math.max(1, Math.round(time * SR));
  const line = new Float64Array(D);
  const a = Math.exp((-TAU * lp) / SR);
  let idx = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const xi = i < x.length ? x[i] : 0;
    const d = line[idx];
    z = (1 - a) * d + a * z;
    line[idx] = xi + z * fb;
    if (++idx >= D) idx = 0;
    out[i] = xi + z * wet;
  }
  return out;
}

/**
 * Mono Schroeder/Freeverb reverb: early-reflection taps -> 8 damped combs (feedback derived from RT60,
 * input energy-normalised) -> 4 series allpasses. Wet path is band-limited so tails stay clean.
 */
function reverb(x, opts = {}) {
  const { rt60 = 1.2, damp = 0.3, wet = 0.3, dry = 1, pre = 0.012, size = 1, er = 0, tail = 0, lowcut = 150, hicut = 6500 } = opts;
  const n = x.length + ns(tail);
  let w = new Float64Array(n);
  w.set(x);
  if (lowcut) w = svf(w, 'hp', lowcut);
  if (hicut) w = svf(w, 'lp', hicut);
  const preN = Math.round(pre * SR);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => {
    const D = Math.max(16, Math.round(d * 0.5 * size));
    const g = Math.pow(10, (-3 * D) / (SR * rt60));
    return { b: new Float64Array(D), D, i: 0, s: 0, g, inG: Math.sqrt(1 - g * g) };
  });
  const aps = [556, 441, 341, 225].map((d) => ({ b: new Float64Array(Math.round(d * 0.5)), i: 0 }));
  const taps = er
    ? [[0.0043, 0.84], [0.0089, -0.7], [0.0131, 0.62], [0.0187, -0.5], [0.0239, 0.44], [0.0307, 0.36], [0.0391, -0.27], [0.0463, 0.2]].map(
        ([t, g]) => [Math.round(t * size * SR) + preN, g],
      )
    : [];
  const cn = 1 / Math.sqrt(combs.length);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const xi = i >= preN ? w[i - preN] : 0;
    let s = 0;
    for (let c = 0; c < combs.length; c++) {
      const C = combs[c];
      const y = C.b[C.i];
      C.s = y * (1 - damp) + C.s * damp;
      C.b[C.i] = xi * C.inG + C.s * C.g;
      if (++C.i >= C.D) C.i = 0;
      s += y;
    }
    s *= cn;
    for (let a = 0; a < aps.length; a++) {
      const A = aps[a];
      const bo = A.b[A.i];
      const y = bo - 0.5 * s; // true Schroeder allpass (unity energy)
      A.b[A.i] = s + 0.5 * y;
      s = y;
      if (++A.i >= A.b.length) A.i = 0;
    }
    let e = 0;
    for (let k = 0; k < taps.length; k++) {
      const j = i - taps[k][0];
      if (j >= 0) e += w[j] * taps[k][1];
    }
    out[i] = (i < x.length ? x[i] : 0) * dry + s * wet + e * er * 0.5;
  }
  return out;
}

/** Run a processor over a loop buffer in steady state (process 2 copies, keep the 2nd) so tails wrap seamlessly. */
function circular(b, proc) {
  const n = b.length;
  const two = new Float64Array(n * 2);
  two.set(b);
  two.set(b, n);
  return proc(two).slice(n, 2 * n);
}

/* ════════════════════════════════════════════════════════════════════════════
 * Instruments
 * ════════════════════════════════════════════════════════════════════════════ */

/** Short filtered noise impulse (contact click). */
function click(dur, { tau = 0.0008, f = 3000, q = 0.8, mode = 'bp' } = {}) {
  return svf(amp(noise(dur), (t) => Math.exp(-t / tau)), mode, f, q);
}

/** Sine with an exponential pitch drop: kicks, thuds, booms. */
function thump(dur, f0, f1, ptau, atau, attack = 0.0015) {
  return amp(osc('sine', dur, (t) => f1 + (f0 - f1) * Math.exp(-t / ptau)), perc(attack, atau));
}

/** One gavel strike: resonant bandpassed contact click + woody head modes + desk body thump. */
function gavelStrike(dur, { vel = 1, size = 1, detune = 1 } = {}) {
  const p = detune / size;
  const b = buf(dur);
  const exc = amp(noise(dur), (t) => Math.exp(-t / 0.0006));
  mix(b, svf(exc, 'bp', 3200 * p, 3), 0, 2.2);
  mix(b, svf(exc, 'bp', 1750 * p, 4), 0, 1.8);
  mix(b, svf(exc, 'hp', 2500, 0.7), 0, 0.35);
  mix(b, modal(dur, [[640, 1, 0.045], [985, 0.6, 0.032], [1460, 0.45, 0.022], [2110, 0.28, 0.014], [2980, 0.16, 0.009]], { pitch: p }), 0, 0.8);
  mix(b, thump(dur, 210 * p, 80 * p, 0.018, 0.06 * size), 0, 1.0);
  mix(b, modal(dur, [[124, 0.6, 0.11 * size], [248, 0.4, 0.055 * size], [372, 0.25, 0.03]], { pitch: p }), 0, 0.7);
  gain(b, vel);
  return sat(b, 1.3 + 0.5 * vel);
}

/** Courtroom: wood panelling, high ceiling, ~1 s. */
const courtroom = (b, o = {}) =>
  reverb(b, { rt60: 0.95, wet: 0.55, er: 0.8, pre: 0.014, size: 1.1, damp: 0.45, lowcut: 180, hicut: 5000, ...o });

/** Snare drum: shell tones + wires + stick click. vel 0..1 also brightens and lengthens the wires. */
function snare(dur, { vel = 1, tone = 190, wires = 0.12 } = {}) {
  const b = buf(dur);
  mix(b, amp(osc('sine', dur, (t) => tone * (1 + 0.25 * Math.exp(-t / 0.008))), perc(0.0008, 0.05)), 0, 0.55);
  mix(b, amp(osc('sine', dur, (t) => tone * 1.78 * (1 + 0.2 * Math.exp(-t / 0.006))), perc(0.0008, 0.03)), 0, 0.3);
  let w = noise(dur);
  w = svf(w, 'hp', 1400, 0.7);
  w = svf(w, 'lp', 4200 + 4500 * vel, 0.7);
  amp(w, perc(0.001, wires * (0.55 + 0.45 * vel)));
  mix(b, w, 0, 0.85);
  mix(b, click(0.012, { tau: 0.0012, f: 3600, q: 1.2 }), 0, 0.6 * vel);
  return b;
}

/** 808-style metallic hat: six detuned squares + noise, bandpassed high. */
function hat(dur, { tau = 0.02, vel = 1 } = {}) {
  const b = buf(dur);
  for (const f of [205.3, 304.4, 369.6, 522.7, 540, 800]) mix(b, osc('square', dur, f * 1.6, { phase: rnd() }), 0, 1 / 6);
  mix(b, noise(dur), 0, 0.6);
  let y = svf(b, 'bp', 7800, 1.1);
  y = svf(y, 'hp', 5500, 0.7);
  return gain(amp(y, perc(0.0006, tau)), vel);
}

function shaker(dur, vel = 1) {
  const y = svf(svf(noise(dur), 'bp', 6200, 1.2), 'hp', 3500);
  return gain(amp(y, (t) => (t < 0.006 ? t / 0.006 : Math.exp(-(t - 0.006) / 0.018))), vel);
}

function kick(dur, { f0 = 150, f1 = 46, vel = 1 } = {}) {
  const b = thump(dur, f0, f1, 0.03, 0.12);
  mix(b, click(dur, { tau: 0.0006, f: 1600, q: 0.7 }), 0, 0.25);
  return gain(sat(b, 1.4), vel);
}

function cymbal(dur, { tau = 0.7 } = {}) {
  const b = buf(dur);
  for (const f of [296, 413, 547, 689, 837, 1123, 1419]) mix(b, osc('square', dur, f * 2.3, { phase: rnd() }), 0, 0.12);
  mix(b, noise(dur), 0, 0.7);
  const y = svf(svf(b, 'hp', 3800, 0.6), 'lp', 9500, 0.7);
  return amp(y, perc(0.002, tau));
}

/** Timpani: near-harmonic membrane modes with a little pitch glide + felt mallet thud. */
function timpani(f, dur, { vel = 1 } = {}) {
  const b = buf(dur);
  const parts = [[1, 1, 0.55], [1.5, 0.45, 0.4], [1.99, 0.3, 0.3], [2.44, 0.18, 0.22], [2.9, 0.1, 0.15]];
  for (const [r, a, d] of parts) mix(b, amp(osc('sine', dur, (t) => f * r * (1 + 0.035 * Math.exp(-t / 0.06))), perc(0.002, d)), 0, a);
  mix(b, amp(svf(noise(dur), 'lp', 700, 0.7), perc(0.001, 0.02)), 0, 0.6);
  mix(b, amp(svf(noise(dur), 'bp', 2000, 0.8), perc(0.0005, 0.006)), 0, 0.25);
  return gain(b, vel);
}

/** Mallet percussion: marimba (1:3.93:9.2), xylophone (1:3:6) or glockenspiel (bar ratios). */
function mallet(f, { kind = 'marimba', vel = 1, dur = 0 } = {}) {
  let modes;
  if (kind === 'marimba') {
    const d = clamp(0.5 * Math.pow(330 / f, 0.6), 0.12, 0.9);
    modes = [[f, 1, d], [f * 3.93, 0.32 * vel, d * 0.18], [f * 9.2, 0.08 * vel, d * 0.06]];
  } else if (kind === 'xylo') {
    modes = [[f, 1, 0.16], [f * 3.0, 0.4 * vel, 0.05], [f * 6.1, 0.12 * vel, 0.02]];
  } else {
    modes = [[f, 1, 0.55], [f * 2.76, 0.22, 0.18], [f * 5.4, 0.1, 0.07], [f * 8.93, 0.05, 0.03]];
  }
  const b = modal(Math.max(dur, 5 * Math.max(...modes.map((m) => m[2]))), modes, { attack: kind === 'glock' ? 0.0008 : 0.0003 });
  const thock = svf(amp(noise(0.012), (t) => Math.exp(-t / 0.0012)), 'lp', 1500 + 3500 * vel, 0.7);
  return mix(b, thock, 0, kind === 'glock' ? 0.1 : 0.3 * vel);
}

/** Vibraphone-ish (1:4:10 bar) with motor tremolo. */
function vibes(f, dur) {
  const b = modal(dur, [[f, 1, 0.45], [f * 4, 0.2, 0.08], [f * 10, 0.05, 0.02], [f * 2, 0.1, 0.15]]);
  mix(b, svf(amp(noise(0.01), (t) => Math.exp(-t / 0.0008)), 'lp', 3000), 0, 0.15);
  return amp(b, (t) => 1 - 0.18 * (0.5 - 0.5 * Math.cos(TAU * 6 * t)));
}

/** Struck bell: inharmonic partials, each doubled with a slightly detuned twin for a shimmering beat. */
function bell(f, dur, { partials = [[1, 1, 1], [2.32, 0.45, 0.45], [4.25, 0.3, 0.22], [6.63, 0.15, 0.1]], decay = 0.5, beat = 3, strike = 0.3 } = {}) {
  const modes = [];
  for (const [r, a, k] of partials) {
    modes.push([f * r, a, decay * k]);
    modes.push([f * r + beat * r, a * 0.45, decay * k * 1.1]);
  }
  const b = modal(dur, modes, { attack: 0.0007 });
  return mix(b, click(dur, { tau: 0.0004, f: Math.min(9000, f * 3), q: 0.8 }), 0, strike);
}

/** Random high pings (glitter). density/level are functions of normalised time u in [0,1]. */
function sparkle(dur, { count = 20, start = 0, end = dur, notes = null, fmin = 3000, fmax = 8000, tau = 0.05, density = () => 1, level = (u) => 1 - 0.6 * u } = {}) {
  const b = buf(dur);
  for (let k = 0; k < count; k++) {
    let u;
    do u = rnd(); while (rnd() > density(u));
    const t0 = start + u * (end - start);
    const f = notes ? pick(notes) : fmin * Math.pow(fmax / fmin, rnd());
    const ping = modal(tau * 6, [[f, 1, tau], [f * 1.004, 0.4, tau * 1.2], [f * 2.76, 0.2, tau * 0.35]], { attack: 0.0015 });
    mix(b, ping, t0, level(u) * rr(0.45, 1));
  }
  return b;
}

/**
 * Synth brass: 2–3 detuned PolyBLEP saws, lip "scoop" into pitch, delayed vibrato, a lowpass that
 * tracks loudness with an attack "blat" overshoot, saturation and a puff of breath.
 */
function brass(f, gate, { rel = 0.15, attack = 0.025, bright = 1, vib = 0, vibDelay = 0.25, scoop = -50, detune = 7, drive = 1.8, voices = 3, swell = 0 } = {}) {
  const dur = gate + rel + 0.03;
  const pitch = (t) =>
    f * cents(scoop * Math.exp(-t / 0.03) + vib * Math.sin(TAU * 5.6 * t) * clamp((t - vibDelay) / 0.3, 0, 1));
  let src = buf(dur);
  for (let v = 0; v < voices; v++) {
    const d = voices === 1 ? 0 : (v / (voices - 1) - 0.5) * 2 * detune;
    mix(src, osc('saw', dur, (t) => pitch(t) * cents(d), { phase: rnd() }), 0, 1 / voices);
  }
  const base = adsr(attack, 0.18, 0.8, rel, gate);
  // swell: a held note that keeps growing (louder AND brighter, like a real crescendo)
  const env = swell ? (t) => base(t) * (1 + swell * smooth((t - 0.15) / Math.max(0.1, gate - 0.15))) : base;
  const cut = (t) => f * (1.3 + bright * (2.6 + 5.5 * Math.exp(-Math.max(0, t - attack) / 0.07)) * env(t));
  src = svf(src, 'lp', cut, 0.9);
  amp(src, env);
  sat(src, drive);
  const breath = amp(svf(noise(dur), 'bp', Math.min(f * 3, 6000), 1.5), (t) => 0.1 * bright * Math.exp(-t / 0.035));
  return mix(src, breath);
}

/** String section stab/sustain: detuned saws with gentle vibrato; optional tremolo. */
function strings(f, gate, { rel = 0.3, attack = 0.05, voices = 3, spread = 14, cutoff = 4500, trem = 0, tremDepth = 0 } = {}) {
  const dur = gate + rel + 0.03;
  const b = buf(dur);
  for (let v = 0; v < voices; v++) {
    const det = cents((v / Math.max(1, voices - 1) - 0.5) * 2 * spread);
    const ph = rr(0, TAU);
    mix(b, osc('saw', dur, (t) => f * det * cents(7 * Math.sin(TAU * 5.3 * t + ph)), { phase: rnd() }), 0, 1 / voices);
  }
  let y = svf(b, 'lp', cutoff, 0.7);
  y = biquad(y, 'peak', 1100, 1, 3);
  amp(y, adsr(attack, 0.2, 0.85, rel, gate));
  if (trem) amp(y, (t) => 1 - tremDepth * (0.5 + 0.5 * Math.sin(TAU * trem * t)));
  return y;
}

/** Plucky synth bass: saw + square + sub sine through a resonant lowpass with a snappy envelope. */
function pluckBass(f, gate, { vel = 1, cutoff = 10, q = 1.6 } = {}) {
  const dur = gate + 0.09;
  const b = osc('saw', dur, f, { phase: 0.5 });
  mix(b, osc('square', dur, f * 1.003, { phase: 0.5 }), 0, 0.45);
  let y = svf(b, 'lp', (t) => f * (1.6 + cutoff * vel * Math.exp(-t / 0.06)), q);
  mix(y, osc('sine', dur, f), 0, 0.6);
  amp(y, adsr(0.003, 0.22, 0.45, 0.05, gate));
  return sat(y, 1.4);
}

/** Warm pad: several detuned saws per note, slow envelope, (optionally modulated) lowpass. */
function pad(freqs, dur, { attack = 0.4, release = 0.6, cutoff = 1200, voices = 4, spread = 14, q = 0.8 } = {}) {
  const total = dur + release + 0.05;
  const b = buf(total);
  for (const f of freqs) {
    for (let v = 0; v < voices; v++) {
      const det = cents((v / (voices - 1) - 0.5) * 2 * spread + rr(-2, 2));
      mix(b, osc('saw', total, f * det, { phase: rnd() }), 0, 1 / (voices * freqs.length));
    }
  }
  const y = svf(b, 'lp', cutoff, q);
  return amp(y, adsr(attack, 0.3, 1, release, dur));
}

/** Cartoon spring: pitch leaps up with a fast-decaying wobble; resonant twang filter rides the wobble. */
function boingVoice(f0, dur = 0.4) {
  const wob = (t) => Math.sin(TAU * (14 * t - 5 * t * t));
  const pitch = (t) => f0 * Math.pow(2, 1.05 * smooth(t / 0.15)) * (1 + 0.12 * Math.exp(-t / 0.22) * wob(t));
  let twang = osc('saw', dur, pitch);
  twang = svf(twang, 'lp', (t) => 450 + 2600 * Math.exp(-t / 0.16) * (0.55 + 0.45 * wob(t)), 5);
  const body = osc('tri', dur, pitch);
  const b = mix(gain(body, 0.75), twang, 0, 0.45);
  mix(b, osc('sine', dur, (t) => pitch(t) * 0.5), 0, 0.25);
  return amp(b, (t) => (t < 0.004 ? t / 0.004 : Math.exp(-(t - 0.004) / 0.13)));
}

/* ── Crowd: a choir of jittery glottal sources through morphing vowel formants ─────────────── */

const VOWELS = {
  oo: [[320, 1.0, 60], [780, 0.45, 80], [2300, 0.14, 120]],
  oh: [[480, 1.0, 70], [860, 0.6, 90], [2500, 0.16, 120]],
  ah: [[700, 1.0, 90], [1150, 0.65, 100], [2600, 0.2, 130]],
};

function formantBank(src, from, to, morph, scale) {
  const A = VOWELS[from], B = VOWELS[to];
  const out = new Float64Array(src.length);
  for (let k = 0; k < 3; k++) {
    const f = (t) => lerp(A[k][0], B[k][0], morph(t)) * scale;
    const y = svf(src, 'bp', f, (A[k][0] + B[k][0]) / (A[k][2] + B[k][2]));
    amp(y, (t) => lerp(A[k][1], B[k][1], morph(t)));
    mix(out, y);
  }
  return out;
}

/**
 * contour(t): pitch multiplier over a voice's life; loud(t): its loudness (t relative to voice onset).
 */
function crowd(dur, { voices = 28, spread = 0.2, contour, loud, from = 'oh', to = 'oo', morph = (t) => smooth((t - 0.1) / 0.6), breath = 0.35 } = {}) {
  const groups = [
    { scale: 1.0, src: buf(dur) },
    { scale: 1.17, src: buf(dur) },
  ];
  for (let v = 0; v < voices; v++) {
    const fem = rnd() < 0.45;
    const g = groups[fem ? 1 : 0];
    const base = fem ? rr(185, 285) : rr(95, 160);
    const t0 = spread * Math.pow(rnd(), 1.4);
    const vr = rr(4.2, 6.5), vd = rr(0.004, 0.014), vph = rr(0, TAU);
    const jit = wobble(dur, rr(5, 9)), aw = wobble(dur, rr(2, 4));
    const lvl = rr(0.5, 1);
    const late = rr(-0.06, 0.1);
    const stretch = rr(0.85, 1.15);
    const pf = (t) => base * contour((t - t0 - late) / stretch) * (1 + vd * Math.sin(TAU * vr * t + vph)) * (1 + 0.018 * jit(t));
    const s = osc('saw', dur, pf, { phase: rnd() });
    amp(s, (t) => loud((t - t0) / stretch) * lvl * (0.75 + 0.25 * aw(t)));
    mix(g.src, s);
  }
  const out = buf(dur);
  for (const g of groups) {
    let src = onepole(g.src, 1300); // glottal spectral tilt
    const br = amp(noise(dur, 'pink'), (t) => breath * loud(t - spread * 0.4));
    mix(src, br, 0, voices * 0.04);
    mix(out, formantBank(src, from, to, morph, g.scale));
  }
  // a little presence so the crowd reads on small speakers
  return biquad(biquad(svf(out, 'hp', 110, 0.7), 'peak', 2400, 0.9, 4), 'peak', 1000, 1, 2);
}

/* ════════════════════════════════════════════════════════════════════════════
 * Output
 * ════════════════════════════════════════════════════════════════════════════ */

function finish(b, { dur, fadeIn = 0.0015, fadeOut = 0.015, peak = -1, hp = 35, loop = false, squash = 0 } = {}) {
  let x;
  if (dur) {
    x = new Float64Array(ns(dur));
    x.set(b.subarray(0, Math.min(b.length, x.length)));
  } else x = Float64Array.from(b);
  if (hp) x = loop ? circular(x, (y) => svf(y, 'hp', hp, 0.6)) : svf(x, 'hp', hp, 0.6);
  if (!loop) {
    const n = x.length, fi = Math.min(ns(fadeIn), n), fo = Math.min(ns(fadeOut), n);
    for (let i = 0; i < fi; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fi);
    for (let i = 0; i < fo; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fo);
  }
  // optional soft-knee "squash": tame the very top of the transient so the body reads louder
  if (squash) sat(normalize(x, 1), squash);
  return normalize(x, dB(peak));
}

function writeWav(file, x) {
  const n = x.length;
  const out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0, 'ascii');
  out.writeUInt32LE(36 + n * 2, 4);
  out.write('WAVE', 8, 'ascii');
  out.write('fmt ', 12, 'ascii');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); // PCM
  out.writeUInt16LE(1, 22); // mono
  out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36, 'ascii');
  out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) out.writeInt16LE(clamp(Math.round(x[i] * 32767), -32768, 32767), 44 + i * 2);
  fs.writeFileSync(file, out);
  return out.length;
}

/* ════════════════════════════════════════════════════════════════════════════
 * The sounds
 * ════════════════════════════════════════════════════════════════════════════ */

const S = {};

/* ── UI ───────────────────────────────────────────────────────────────────── */

S.tap = {
  dur: 0.04, fadeOut: 0.01,
  make() {
    const d = 0.05;
    const b = modal(d, [[1180, 0.8, 0.011], [2420, 0.3, 0.0055], [3850, 0.09, 0.003], [560, 0.38, 0.008]]);
    mix(b, click(d, { tau: 0.0005, f: 2600, q: 0.8 }), 0, 0.5);
    return svf(b, 'lp', 6000, 0.7);
  },
};

S.tap2 = {
  dur: 0.06, fadeOut: 0.012,
  make() {
    const d = 0.07;
    const f = (t) => 900 + 650 * (1 - Math.exp(-t / 0.01));
    const b = amp(osc('sine', d, f), perc(0.0015, 0.017));
    mix(b, amp(osc('sine', d, (t) => 2 * f(t)), perc(0.001, 0.008)), 0, 0.15);
    mix(b, modal(d, [[1650, 0.3, 0.006], [3300, 0.08, 0.003]]));
    mix(b, click(d, { tau: 0.0004, f: 3000, q: 0.7 }), 0, 0.2);
    return b;
  },
};

S.pop = {
  dur: 0.08, fadeOut: 0.015,
  make() {
    const d = 0.09, b = buf(d);
    const f1 = (t) => 380 * Math.pow(3.4, smooth(t / 0.05));
    mix(b, amp(osc('sine', d, f1), (t) => (t < 0.003 ? t / 0.003 : Math.exp(-(t - 0.003) / 0.022))));
    const f2 = (t) => 760 * Math.pow(2.6, smooth(t / 0.035));
    mix(b, amp(osc('sine', d, f2), (t) => (t < 0.002 ? t / 0.002 : Math.exp(-(t - 0.002) / 0.012))), 0.016, 0.38);
    mix(b, svf(amp(noise(d), (t) => Math.exp(-t / 0.0008)), 'lp', 1800, 0.7), 0, 0.5);
    return b;
  },
};

S.type = {
  dur: 0.025, fadeOut: 0.008,
  make() {
    const d = 0.03;
    const b = modal(d, [[1850, 0.45, 0.0035], [3050, 0.2, 0.002], [820, 0.35, 0.0045]]);
    mix(b, click(d, { tau: 0.0004, f: 2400, q: 0.9 }), 0, 0.35);
    return svf(b, 'lp', 5500, 0.7);
  },
};

S.whoosh = {
  dur: 0.25, fadeOut: 0.03,
  make() {
    const d = 0.26;
    const fc = bp([[0, 380], [0.1, 2600], [0.26, 700]], 'exp');
    const env = (t) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / d, 0, 1), 0.75)), 2);
    const flut = wobble(d, 60);
    const a = amp(svf(noise(d, 'pink'), 'bp', fc, 1.4), (t) => env(t) * (0.8 + 0.2 * flut(t)));
    const air = amp(svf(noise(d), 'hp', (t) => fc(t) * 1.8, 0.7), (t) => env(t) * 0.06);
    const whistle = amp(svf(noise(d), 'bp', (t) => fc(t) * 1.5, 5), (t) => env(t) * 0.12);
    return mix(mix(a, air), whistle);
  },
};

S.paper = {
  dur: 0.3, fadeOut: 0.04,
  make() {
    const d = 0.32, b = buf(d);
    const gest = (t) => Math.exp(-((t - 0.06) ** 2) / (2 * 0.03 ** 2)) + 0.8 * Math.exp(-((t - 0.18) ** 2) / (2 * 0.045 ** 2));
    const flut = wobble(d, 90);
    const bed = amp(svf(svf(noise(d), 'hp', 1500, 0.7), 'lp', 7500, 0.7), (t) => gest(t) * (0.3 + 0.7 * Math.abs(flut(t))));
    mix(b, bed, 0, 0.35);
    for (let k = 0; k < 70; k++) {
      let t0;
      do t0 = rnd() * 0.28; while (rnd() > gest(t0));
      const tau = rr(0.0006, 0.0025);
      const g = svf(amp(noise(0.015), (t) => Math.exp(-t / tau)), 'bp', rr(1500, 7000), rr(1.2, 3.5));
      mix(b, g, t0, rr(0.3, 1));
    }
    mix(b, amp(svf(noise(d, 'pink'), 'bp', 700, 1.2), (t) => 0.4 * gest(t)), 0, 0.3);
    return b;
  },
};

S.stamp = {
  dur: 0.35, fadeOut: 0.06, squash: 2.0,
  make() {
    const d = 0.4, b = buf(d);
    // the thud: rubber + desk. Pitch-dropping thump for weight, a modal "thock" so it reads on phone speakers
    mix(b, thump(d, 230, 82, 0.012, 0.055), 0, 0.75);
    mix(b, modal(d, [[182, 0.5, 0.05], [305, 0.6, 0.035], [515, 0.5, 0.022], [870, 0.3, 0.012], [1290, 0.15, 0.008]]), 0, 1.3);
    // the papery slap: bright noise burst, then the sheet flapping under the stamp
    const slap = svf(svf(amp(noise(d), perc(0.0003, 0.008)), 'hp', 500), 'bp', 2000, 0.5);
    mix(b, slap, 0, 3.2);
    mix(b, svf(amp(noise(d, 'pink'), perc(0.001, 0.03)), 'bp', 1200, 1.1), 0.003, 2.4);
    sat(b, 2.2);
    return reverb(tilt(b, -4), { rt60: 0.4, wet: 0.45, er: 0.7, pre: 0.006, size: 0.6, damp: 0.5 });
  },
};

S.tick = {
  dur: 0.06, fadeOut: 0.015,
  make() {
    const d = 0.07;
    const b = modal(d, [[2480, 0.6, 0.008], [3720, 0.4, 0.005], [5300, 0.18, 0.003], [1320, 0.45, 0.011], [640, 0.3, 0.012]]);
    mix(b, click(d, { tau: 0.0004, f: 4000, q: 0.8 }), 0, 0.6);
    return reverb(b, { rt60: 0.12, wet: 0.35, size: 0.3, pre: 0.002, lowcut: 300 });
  },
};

S.wheel_tick = {
  dur: 0.03, fadeOut: 0.008,
  make() {
    const d = 0.035;
    const b = modal(d, [[1900, 0.55, 0.0045], [3350, 0.5, 0.003], [4900, 0.3, 0.002], [950, 0.3, 0.004]]);
    return mix(b, click(d, { tau: 0.0003, f: 3500, q: 0.7 }), 0, 0.7);
  },
};

S.notify = {
  dur: 0.5, fadeOut: 0.12,
  make() {
    const D = 0.55, b = buf(D);
    mix(b, vibes(hz('G5'), D), 0, 0.85);
    mix(b, vibes(hz('D6'), D - 0.13), 0.13, 1.0);
    return reverb(b, { rt60: 0.6, wet: 0.35, size: 0.8 });
  },
};

S.error = {
  dur: 0.3, fadeOut: 0.04,
  make() {
    const D = 0.32, b = buf(D);
    const blip = (f0, f1, gate) => {
      const d = gate + 0.06;
      const pf = (t) => f0 * Math.pow(f1 / f0, smooth(t / gate));
      let s = osc('tri', d, pf);
      mix(s, osc('square', d, pf), 0, 0.4);
      s = svf(s, 'lp', 1800, 0.8);
      const v = mix(svf(s, 'bp', 640, 3), svf(s, 'bp', 1150, 4), 0, 0.7); // "uh" formants
      mix(v, s, 0, 0.45);
      return amp(v, adsr(0.008, 0.05, 0.8, 0.035, gate));
    };
    mix(b, blip(330, 312, 0.09), 0, 1);
    mix(b, blip(247, 218, 0.11), 0.14, 1);
    return b;
  },
};

/* ── Court ────────────────────────────────────────────────────────────────── */

S.gavel = {
  dur: 0.7, fadeOut: 0.2, squash: 1.6,
  make() {
    return courtroom(tilt(gavelStrike(0.7), -3));
  },
};

S.gavel3 = {
  dur: 1.5, fadeOut: 0.25, squash: 1.6,
  make() {
    const b = buf(1.5);
    const hits = [[0, 0.68, 1, 1.02], [0.36, 0.8, 1, 0.98], [0.76, 1.08, 1.15, 0.95]];
    for (const [t, vel, size, detune] of hits) mix(b, gavelStrike(0.7, { vel, size, detune }), t, vel);
    return courtroom(tilt(b, -3), { rt60: 1.05 });
  },
};

S.objection = {
  dur: 0.5, fadeOut: 0.15, squash: 1.5,
  make() {
    const D = 0.6, b = buf(D);
    const chord = ['E2', 'B2', 'E3', 'G3', 'B3', 'E4', 'G4', 'B4'].map(hz);
    for (const f of chord) mix(b, brass(f, 0.09, { rel: 0.22, attack: 0.004, bright: 1.6, detune: 12, drive: 2.6, scoop: -15, voices: 2 }), 0, 0.3);
    for (const f of chord.slice(3)) mix(b, strings(f * 2, 0.08, { rel: 0.2, attack: 0.003, cutoff: 6000 }), 0, 0.12);
    mix(b, timpani(hz('E2'), D), 0, 0.5);
    mix(b, thump(D, 180, 60, 0.025, 0.07), 0, 0.4);
    mix(b, amp(svf(noise(D), 'hp', 2500), perc(0.0005, 0.03)), 0, 0.3);
    sat(b, 1.6);
    return reverb(tilt(b, -6, 2), { rt60: 0.9, wet: 0.4, er: 0.5, pre: 0.01 });
  },
};

S.appeal = {
  dur: 1.6, fadeOut: 0.3,
  make() {
    const D = 1.6, b = buf(D + 0.4);
    const stab = (t, notes, gate, rel, vel) => {
      for (const n of notes) mix(b, brass(hz(n), gate, { rel, attack: 0.012, bright: 0.9 + 0.3 * vel, detune: 10, drive: 2.5, scoop: -20 }), t, 0.42 * vel);
      for (const n of notes) mix(b, strings(hz(n) * 2, gate, { rel, attack: 0.01 }), t, 0.12 * vel);
    };
    stab(0.0, ['D2', 'A2', 'D3'], 0.17, 0.12, 0.7);
    mix(b, timpani(hz('D2'), 1.2), 0, 0.55);
    stab(0.3, ['F2', 'C3', 'F3'], 0.17, 0.12, 0.75);
    mix(b, timpani(hz('F2'), 1.2), 0.3, 0.55);
    // DUNNN — C# diminished seventh: the silent-movie villain chord
    const T = 0.62;
    for (const n of ['C#2', 'C#3', 'E3', 'G3', 'A#3']) mix(b, brass(hz(n), 0.6, { rel: 0.45, attack: 0.015, bright: 1.4, vib: 8, vibDelay: 0.25, drive: 2.6, detune: 10, swell: 0.25 }), T, 0.5);
    mix(b, cymbal(1.0, { tau: 0.45 }), T, 0.12);
    for (const n of ['C#4', 'E4', 'G4', 'A#4']) mix(b, strings(hz(n), 0.7, { rel: 0.4, attack: 0.02, trem: 13, tremDepth: 0.6 }), T, 0.15);
    mix(b, timpani(hz('C#2'), 1.6), T, 1.0);
    mix(b, thump(1.4, 110, 38, 0.05, 0.25), T, 0.7);
    sat(b, 1.3);
    return reverb(biquad(tilt(b, -8), 'peak', 1500, 0.8, 4), { rt60: 1.5, wet: 0.45, er: 0.4, pre: 0.02, size: 1.2 });
  },
};

/* ── Verdict show ─────────────────────────────────────────────────────────── */

S.drumroll = {
  dur: 3.0, fadeOut: 0.008,
  make() {
    const D = 3.0, b = buf(D + 0.3);
    let t = 0.005, hand = 0;
    while (t < D - 0.02) {
      const u = t / D;
      const vel = (0.18 + 0.82 * Math.pow(u, 1.9)) * (hand ? 0.86 : 1) * rr(0.85, 1.08);
      const rate = 11 + 17 * Math.pow(u, 1.1); // strokes per second: open roll -> tight buzz
      mix(b, snare(0.6, { vel, tone: 192 + rr(-4, 4), wires: 0.09 + 0.08 * u }), t + rr(-0.003, 0.003), vel);
      t += 1 / rate;
      hand ^= 1;
    }
    const bed = amp(svf(svf(noise(D), 'hp', 2500, 0.7), 'lp', 8000, 0.7), (tt) => 0.04 + 0.22 * Math.pow(tt / D, 2));
    mix(b, bed, 0, 0.35);
    return reverb(b, { rt60: 0.5, wet: 0.25, er: 0.4, size: 0.7, lowcut: 250 });
  },
};

S.vote_guilty = {
  dur: 0.25, fadeOut: 0.04,
  make() {
    const d = 0.26;
    const pf = (t) => 118 * Math.pow(0.7, smooth(t / 0.22));
    let s = osc('saw', d, pf, { phase: 0.1 });
    mix(s, osc('saw', d, (t) => pf(t) * 1.012, { phase: 0.6 }), 0, 0.8);
    mix(s, osc('square', d, (t) => pf(t) * 0.5, { phase: 0.3 }), 0, 0.5);
    s = svf(s, 'lp', bp([[0, 200], [0.04, 1700], [0.12, 900], [0.24, 260]], 'exp'), 3.2);
    amp(s, adsr(0.006, 0.08, 0.8, 0.035, 0.2));
    sat(s, 2.2);
    return mix(s, svf(s, 'bp', 520, 3), 0, 0.6);
  },
};

S.vote_ng = {
  dur: 0.3, fadeOut: 0.06,
  make() {
    const d = 0.32, f = hz('E6');
    const b = modal(d, [[f, 1, 0.24], [f * 1.003, 0.35, 0.28], [f * 2, 0.28, 0.1], [f * 2.76, 0.1, 0.05], [f * 4.07, 0.05, 0.025], [f / 2, 0.12, 0.12]]);
    mix(b, click(d, { tau: 0.0005, f: 5000, q: 0.7 }), 0, 0.25);
    return reverb(b, { rt60: 0.5, wet: 0.3, size: 0.7, pre: 0.008 });
  },
};

const oohContour = (t) => (t < 0 ? 0.92 : 0.92 * Math.pow(2, (4 * smooth(t / 0.4) - 6 * smooth((t - 0.75) / 0.6)) / 12));
const oohLoud = (t) => (t < 0 ? 0 : smooth(t / 0.28) * (1 - smooth((t - 0.65) / 0.7)));
const riseContour = (t) => (t < 0 ? 0.9 : 0.9 * Math.pow(2, (5 * smooth(t / 1.0) - 3 * smooth((t - 1.4) / 0.5)) / 12));
const riseLoud = (t) => (t < 0 ? 0 : Math.pow(smooth(t / 0.9), 1.5) * (1 - smooth((t - 1.35) / 0.6)));

S.crowd_ooh = {
  dur: 1.5, fadeOut: 0.15,
  make() {
    const c = crowd(1.5, { voices: 30, spread: 0.18, contour: oohContour, loud: oohLoud });
    return reverb(c, { rt60: 0.9, wet: 0.45, er: 0.5, lowcut: 200 });
  },
};

S.reveal_guilty = {
  dur: 2.2, fadeOut: 0.35, squash: 1.4,
  make() {
    const D = 2.2, b = buf(D);
    mix(b, gavelStrike(0.8, { vel: 1.25, size: 1.3 }), 0, 1.0);
    mix(b, thump(1.5, 120, 40, 0.05, 0.22), 0, 0.7);
    const chord = ['C2', 'G2', 'C3', 'Eb3', 'G3', 'C4'].map(hz);
    const stab = buf(D);
    for (const f of chord) mix(stab, brass(f, 0.32, { rel: 0.55, attack: 0.012, bright: 1.1, detune: 9, drive: 2.4, scoop: -30 }), 0, 0.45);
    for (const f of chord.slice(2)) mix(stab, strings(f, 0.3, { rel: 0.5, attack: 0.008 }), 0, 0.2);
    mix(stab, timpani(hz('C2'), 2.2), 0, 0.8);
    mix(b, stab, 0.005, 0.7);
    const cr = crowd(D - 0.15, { voices: 30, spread: 0.25, contour: riseContour, loud: riseLoud });
    mix(b, normalize(cr, 1), 0.15, 0.9);
    return reverb(tilt(b, -6, 1), { rt60: 1.6, wet: 0.45, er: 0.5, pre: 0.02, size: 1.2, damp: 0.4 });
  },
};

S.reveal_ng = {
  dur: 2.2, fadeOut: 0.4,
  make() {
    const D = 2.2, b = buf(D);
    const chord = ['C3', 'G3', 'C4', 'E4', 'G4', 'C5', 'E5'].map(hz);
    for (const f of chord) mix(b, brass(f, 1.3, { rel: 0.55, attack: 0.03, bright: 1.35, detune: 8, drive: 1.8, scoop: -40, vib: 10, vibDelay: 0.35, swell: 0.4 }), 0, 0.3);
    for (const f of ['G5', 'C6'].map(hz)) mix(b, strings(f, 1.1, { rel: 0.6, attack: 0.06, cutoff: 6000 }), 0, 0.1);
    mix(b, timpani(hz('C3'), 2.2), 0, 0.5);
    mix(b, cymbal(D, { tau: 0.7 }), 0, 0.2);
    ['C6', 'E6', 'G6', 'C7', 'E7', 'G7', 'C8'].forEach((n, k) => mix(b, mallet(hz(n), { kind: 'glock' }), 0.1 + k * 0.05, 0.26 * (1 - k * 0.05)));
    const sp = sparkle(D, { count: 26, start: 0.35, end: 1.8, notes: ['C7', 'D7', 'E7', 'G7', 'A7'].map(hz), tau: 0.08, density: (u) => 1 - 0.6 * u, level: (u) => 1 - 0.7 * u });
    mix(b, echo(sp, { time: 0.11, fb: 0.35, wet: 0.5 }), 0, 0.14);
    return reverb(b, { rt60: 1.7, wet: 0.45, er: 0.3, pre: 0.02, size: 1.2 });
  },
};

S.sad_trombone = {
  dur: 2.4, fadeOut: 0.2,
  make() {
    const D = 2.4, b = buf(D + 0.3);
    const voice = (f, gate, last) => {
      const rel = last ? 0.25 : 0.06;
      const d = gate + rel + 0.02;
      const vibAmt = (t) => (last ? smooth((t - 0.22) / 0.35) : 0);
      const pf = (t) =>
        f * cents(-80 * Math.exp(-t / 0.04) + 38 * vibAmt(t) * Math.sin(TAU * 5.2 * t) - (last ? 110 * smooth((t - gate + 0.35) / 0.45) : 0));
      let s = osc('saw', d, pf);
      mix(s, osc('square', d, pf, { pw: 0.42 }), 0, 0.35);
      // plunger "wah": closed -> open (-> closed); on the long note it wobbles with the vibrato
      const wah = last
        ? (t) => (420 + 1300 * smooth(t / 0.14) * (0.62 + 0.38 * vibAmt(t) * Math.sin(TAU * 5.2 * t - 1.2))) * (1 - 0.45 * smooth((t - gate + 0.3) / 0.5))
        : (t) => 380 + 1350 * Math.pow(Math.sin(Math.PI * clamp(t / (gate + 0.02), 0, 1)), 0.8);
      s = svf(s, 'lp', wah, 3.2);
      amp(s, adsr(0.035, 0.1, 0.9, rel, gate));
      sat(s, 1.6);
      return mix(s, amp(svf(noise(d, 'pink'), 'bp', 1100, 1.2), (t) => 0.25 * Math.exp(-t / 0.06)));
    };
    const notes = [['Bb3', 0.0, 0.34], ['A3', 0.42, 0.34], ['Ab3', 0.84, 0.34], ['G3', 1.26, 0.95]];
    notes.forEach(([n, t, g], i) => mix(b, voice(hz(n), g, i === 3), t, i === 3 ? 1 : 0.9));
    return reverb(b, { rt60: 0.8, wet: 0.3, er: 0.3, size: 0.9 });
  },
};

S.fanfare = {
  dur: 1.4, fadeOut: 0.3,
  make() {
    const D = 1.6, b = buf(D);
    const notes = [[0.0, 'G4', 0.09], [0.12, 'C5', 0.09], [0.24, 'E5', 0.09], [0.38, 'G5', 0.62]];
    for (const [t, n, g] of notes) {
      const f = hz(n), long = g > 0.3;
      const o = { rel: long ? 0.35 : 0.07, attack: 0.012, bright: 1.4, drive: 1.9, vib: long ? 14 : 0, vibDelay: 0.2, scoop: -35, swell: long ? 0.3 : 0 };
      mix(b, brass(f, g, o), t, 0.55);
      mix(b, brass(f / 2, g, o), t, 0.35);
      mix(b, snare(0.25, { vel: long ? 1 : 0.6 }), t, long ? 0.35 : 0.22);
    }
    for (const n of ['C4', 'E4', 'C5', 'E5']) mix(b, brass(hz(n), 0.62, { rel: 0.35, attack: 0.02, bright: 1.2, drive: 1.8, vib: 10, vibDelay: 0.25, swell: 0.3 }), 0.38, 0.3);
    mix(b, timpani(hz('C3'), 1.2), 0.38, 0.6);
    mix(b, cymbal(1.2, { tau: 0.5 }), 0.38, 0.15);
    return reverb(b, { rt60: 1.2, wet: 0.4, er: 0.4 });
  },
};

S.confetti = {
  dur: 0.9, fadeOut: 0.15,
  make() {
    const D = 0.9, b = buf(D);
    const crack = buf(0.1);
    const exc = amp(noise(0.1), perc(0.0002, 0.0035));
    mix(crack, svf(exc, 'hp', 900), 0, 1.0);
    mix(crack, svf(exc, 'bp', 1800, 1.2), 0, 0.8);
    mix(crack, thump(0.1, 260, 110, 0.008, 0.02), 0, 0.5);
    mix(b, sat(crack, 2.5));
    mix(b, sparkle(D, { count: 38, start: 0.03, end: 0.8, fmin: 2800, fmax: 8500, tau: 0.045, density: (u) => Math.exp(-u * 2.2), level: (u) => 1 - 0.75 * u }), 0, 0.35);
    const flut = wobble(D, 120);
    const crinkle = amp(svf(noise(D), 'hp', 4500), (t) => 0.12 * Math.exp(-t / 0.3) * Math.max(0, flut(t)) * smooth(t / 0.03));
    mix(b, crinkle, 0.02);
    return reverb(b, { rt60: 0.7, wet: 0.35, size: 0.8, lowcut: 400 });
  },
};

S.wheel_land = {
  dur: 0.7, fadeOut: 0.15,
  make() {
    const D = 0.75, b = buf(D), f = hz('E6');
    mix(b, bell(f, D, { decay: 0.45, beat: 4 }), 0, 0.8);
    mix(b, bell(f, D - 0.13, { decay: 0.5, beat: 4 }), 0.13, 1.0);
    return reverb(b, { rt60: 0.6, wet: 0.3, size: 0.8 });
  },
};

S.boing = {
  dur: 0.4, fadeOut: 0.06,
  make() {
    return boingVoice(hz('G3'), 0.42);
  },
};

S.served = {
  dur: 0.9, fadeOut: 0.2,
  make() {
    const D = 0.95, b = buf(D);
    mix(b, click(0.03, { tau: 0.0015, f: 4200, q: 1.5 }), 0, 0.4); // register "ch-"
    mix(b, click(0.03, { tau: 0.0012, f: 2600, q: 2 }), 0.024, 0.35);
    const bellTone = bell(hz('A6'), D, { partials: [[1, 1, 1], [2.41, 0.4, 0.4], [3.95, 0.22, 0.18], [5.4, 0.1, 0.09]], decay: 0.75, beat: 2.5, strike: 0.4 });
    mix(b, bellTone, 0.045);
    mix(b, sparkle(D, { count: 9, start: 0.12, end: 0.5, notes: ['E7', 'F#7', 'A7', 'B7', 'C#8'].map(hz), tau: 0.06 }), 0, 0.18);
    return reverb(echo(b, { time: 0.09, fb: 0.25, wet: 0.15 }), { rt60: 0.8, wet: 0.3 });
  },
};

S.backfire = {
  dur: 1.2, fadeOut: 0.2,
  make() {
    const D = 1.2, b = buf(D);
    // slide whistle down: "peeeew"
    const T = 0.6;
    const pf = (t) => 1900 * Math.pow(260 / 1900, Math.pow(clamp(t / T, 0, 1), 1.3)) * (1 + 0.012 * Math.sin(TAU * 6.5 * t));
    const w = osc('sine', T + 0.05, pf);
    mix(w, osc('sine', T + 0.05, (t) => 2 * pf(t)), 0, 0.08);
    mix(w, svf(noise(T + 0.05), 'bp', pf, 8), 0, 0.6);
    amp(w, (t) => smooth(t / 0.03) * (1 - (0.35 * t) / T) * (t > T ? Math.max(0, 1 - (t - T) / 0.04) : 1));
    mix(b, w, 0, 0.55);
    // muffled boom
    const B = 0.64, bd = D - B, boom = buf(bd);
    mix(boom, thump(bd, 150, 38, 0.05, 0.22), 0, 1.0);
    mix(boom, amp(svf(noise(bd, 'brown'), 'lp', 500, 0.8), perc(0.002, 0.18)), 0, 1.2);
    mix(boom, amp(svf(noise(bd), 'bp', 900, 0.7), perc(0.001, 0.03)), 0, 0.6);
    for (let k = 0; k < 22; k++) mix(boom, svf(amp(noise(0.01), (t) => Math.exp(-t / 0.0007)), 'lp', 2200), Math.pow(rnd(), 1.8) * 0.3, rr(0.2, 0.7) * 0.6);
    sat(boom, 3);
    mix(b, svf(boom, 'lp', 900, 0.7), B, 1.0);
    mix(b, amp(svf(noise(0.5, 'pink'), 'bp', 1800, 0.6), perc(0.05, 0.15)), B + 0.05, 0.12); // puff of smoke
    return reverb(b, { rt60: 0.6, wet: 0.3, size: 0.8 });
  },
};

/* ── Music ────────────────────────────────────────────────────────────────── */

S.jingle = {
  dur: 3.0, fadeOut: 0.3,
  make() {
    const D = 3.2, b = buf(D);
    const E = 0.24; // eighth note @ 125 bpm
    // melody: C E G (G#) A — boing! — C' A G E D | C (gavel)
    const mel = [[0, 'C5', 0.95], [1, 'E5', 0.8], [2, 'G5', 0.9], [2.75, 'G#5', 0.5], [3, 'A5', 1.0], [6, 'C6', 1.0], [7, 'A5', 0.8], [8, 'G5', 0.9], [9, 'E5', 0.8], [9.5, 'D5', 0.75]];
    for (const [k, n, v] of mel) {
      const f = hz(n);
      mix(b, mallet(f, { kind: 'marimba', vel: v }), k * E, 0.55 * v);
      mix(b, mallet(f * 2, { kind: 'xylo', vel: v }), k * E, 0.12 * v);
    }
    const T = 10 * E;
    ['C4', 'G4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => mix(b, mallet(hz(n), { kind: 'marimba', vel: 1 }), T + i * 0.012, 0.4));
    for (const [k, n] of [[0, 'C3'], [2, 'G2'], [6, 'F2'], [8, 'G2'], [10, 'C2'], [10, 'C3']]) {
      mix(b, pluckBass(hz(n), k === 10 ? 0.4 : 0.14, { cutoff: 9, q: 1.4 }), k * E, 0.5);
    }
    for (const [k, chord] of [[1, ['E4', 'G4']], [3, ['E4', 'A4']], [7, ['F4', 'A4']], [9, ['F4', 'B4']]]) {
      for (const n of chord) mix(b, mallet(hz(n), { kind: 'marimba', vel: 0.6 }), k * E, 0.18);
    }
    for (let k = 0; k < 10; k++) mix(b, shaker(0.08, k % 2 ? 0.5 : 0.9), k * E, 0.12);
    mix(b, boingVoice(hz('C4'), 0.45), 4 * E, 0.9);
    mix(b, gavelStrike(0.6, { vel: 1.1, size: 1.05 }), T, 0.75);
    return reverb(b, { rt60: 0.9, wet: 0.35, er: 0.3, size: 0.9 });
  },
};

S.tension_loop = {
  dur: 8.0, loop: true,
  make() {
    // 120 bpm, 4 bars of 4/4 = exactly 8.000 s = 176400 samples. Everything is written circularly.
    const L = 8.0, n = ns(L);
    const bass = new Float64Array(n), drums = new Float64Array(n), padBus = new Float64Array(n);
    const roots = ['D2', 'D2', 'Bb1', 'A1'].map(hz);
    for (let bar = 0; bar < 4; bar++) {
      for (let e = 0; e < 8; e++) {
        const r = roots[bar];
        const vel = e % 2 === 0 ? 1 : 0.7;
        mixWrap(bass, pluckBass(e === 3 || e === 6 ? r * 2 : r, 0.17, { vel, cutoff: 8, q: 2.4 }), bar * 2 + e * 0.25, vel);
      }
    }
    for (let k = 0; k < 16; k++) mixWrap(drums, kick(0.6), k * 0.5, k % 4 === 0 ? 1 : 0.8);
    for (let k = 0; k < 64; k++) {
      const v = [0.4, 0.2, 0.9, 0.22][k % 4];
      mixWrap(drums, hat(k % 4 === 2 ? 0.3 : 0.12, { tau: k % 4 === 2 ? 0.045 : 0.016, vel: v }), k * 0.125, 0.3);
    }
    const chords = [['D3', 'A3', 'E4'], ['D3', 'A3', 'E4', 'A4'], ['Bb2', 'F3', 'C4', 'F4'], ['A2', 'E3', 'D4', 'E4']];
    chords.forEach((c, bar) => {
      const t0 = bar * 2;
      const cut = (t) => 900 + 500 * Math.sin((TAU * (t0 + t)) / L - 1.0);
      mixWrap(padBus, pad(c.map(hz), 2.0, { attack: 0.3, release: 0.45, cutoff: cut, voices: 4, spread: 12 }), t0, 1);
    });
    // high "violin harmonic" — integer cycles in 8 s (880 Hz, 5 Hz vibrato) so its phase meets itself at the seam
    const hi = osc('tri', L, (t) => 880 * (1 + 0.004 * Math.sin(TAU * 5 * t)));
    amp(hi, (t) => 0.5 - 0.5 * Math.cos((TAU * 2 * t) / L));
    mix(padBus, circular(hi, (x) => svf(x, 'lp', 2000)), 0, 0.06);
    const padWet = circular(padBus, (x) => reverb(x, { rt60: 1.4, wet: 0.5 }));
    const drumWet = circular(drums, (x) => reverb(x, { rt60: 0.6, wet: 0.2, lowcut: 400 }));
    const out = new Float64Array(n);
    mix(out, bass, 0, 0.8);
    mix(out, drumWet, 0, 0.6);
    mix(out, padWet, 0, 0.55);
    return circular(out, (x) => tilt(x, -4));
  },
};

/* ════════════════════════════════════════════════════════════════════════════
 * Main
 * ════════════════════════════════════════════════════════════════════════════ */

function main() {
  const only = process.argv.slice(2);
  const unknown = only.filter((n) => !S[n]);
  if (unknown.length) {
    console.error(`unknown sound(s): ${unknown.join(', ')}\navailable: ${Object.keys(S).join(', ')}`);
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let total = 0;
  const t0 = Date.now();
  for (const [name, def] of Object.entries(S)) {
    if (only.length && !only.includes(name)) continue;
    seed(hashStr(name));
    currentSound = name;
    const x = finish(def.make(), { dur: def.dur, fadeOut: def.fadeOut, loop: def.loop, squash: def.squash });
    const bytes = writeWav(path.join(OUT_DIR, `${name}.wav`), x);
    total += bytes;
    let e = 0;
    for (let i = 0; i < x.length; i++) e += x[i] * x[i];
    const rms = 20 * Math.log10(Math.sqrt(e / x.length) + 1e-12);
    const seam = def.loop ? `  seam |Δ|=${Math.abs(x[x.length - 1] - x[0]).toFixed(4)}` : '';
    console.log(`${name.padEnd(14)} ${(x.length / SR).toFixed(3)}s  ${(bytes / 1024).toFixed(1).padStart(6)} KB  rms ${rms.toFixed(1)} dBFS${seam}`);
  }
  console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${path.relative(ROOT, OUT_DIR)}/`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

// exported for tinkering / tests (node -e "import('./scripts/gen-sfx.mjs').then(m => ...)")
export { S as SOUNDS, finish, writeWav, reverb, gavelStrike, crowd, brass, SR };
