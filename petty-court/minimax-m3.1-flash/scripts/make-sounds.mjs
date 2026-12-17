#!/usr/bin/env node
/**
 * DOCKET — procedural sound effect generator.
 *
 * Synthesises every UI sound in the app from scratch with a tiny DSP toolkit
 * (oscillators, noise, filters, envelopes, reverb, bit-crush) and writes them
 * as 16-bit mono PCM WAV files at 22.05 kHz into assets/sounds/.
 *
 *   node scripts/make-sounds.mjs
 *
 * No third-party dependencies: only node:fs / node:path / node:url.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// constants
// ---------------------------------------------------------------------------

const SR = 22050; // sample rate (Hz)
const TAU = Math.PI * 2;
const PEAK = 0.85; // loudness normalisation target
const BITS = 16;

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(scriptDir, '..', 'assets', 'sounds');

// ---------------------------------------------------------------------------
// small utilities
// ---------------------------------------------------------------------------

/** Deterministic PRNG (mulberry32) so every run produces identical audio. */
function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = makeRng(0x5eed1a7e);
const randBetween = (a, b) => a + (b - a) * rand();
const pick = (list) => list[Math.floor(rand() * list.length)];

const makeBuf = (seconds) => new Float64Array(Math.max(0, Math.round(seconds * SR)));

// ---------------------------------------------------------------------------
// oscillators
// ---------------------------------------------------------------------------

function waveValue(type, phase, pulseWidth = 0.5) {
  const x = phase / TAU;
  switch (type) {
    case 'sine':
      return Math.sin(phase);
    case 'saw':
      return 2 * x - 1;
    case 'square':
      return x < pulseWidth ? 1 : -1;
    case 'triangle':
      return 4 * Math.abs(x - 0.5) - 1;
    default:
      throw new Error(`unknown oscillator type: ${type}`);
  }
}

/**
 * Oscillator. `freq` may be a number or a function of time (Hz), in which
 * case `endFreq` is ignored. `endFreq` linearly sweeps a constant frequency.
 */
function oscillator(type, freq, seconds, opts = {}) {
  const out = makeBuf(seconds);
  const pulseWidth = opts.pulseWidth ?? 0.5;
  const vibrato = opts.vibrato;
  let phase = opts.phase ?? 0;

  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let f;
    if (typeof freq === 'function') {
      f = freq(t);
    } else if (opts.endFreq !== undefined) {
      const k = out.length > 1 ? i / (out.length - 1) : 0;
      f = freq + (opts.endFreq - freq) * k;
    } else {
      f = freq;
    }
    if (vibrato) f *= 1 + vibrato.depth * Math.sin(TAU * vibrato.rate * t);

    phase += (TAU * f) / SR;
    phase -= TAU * Math.floor(phase / TAU);
    out[i] = waveValue(type, phase, pulseWidth);
  }
  return out;
}

// ---------------------------------------------------------------------------
// noise
// ---------------------------------------------------------------------------

function whiteNoise(seconds) {
  const out = makeBuf(seconds);
  for (let i = 0; i < out.length; i++) out[i] = rand() * 2 - 1;
  return out;
}

/** Paul Kellet's economical pink-noise filter (3 dB/oct, -3 dB at Nyquist). */
function pinkNoise(seconds) {
  const out = makeBuf(seconds);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < out.length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

// ---------------------------------------------------------------------------
// filters
// ---------------------------------------------------------------------------

/** One-pole low-pass. */
function onePoleLowpass(buf, cutoffHz) {
  const a = 1 - Math.exp((-TAU * cutoffHz) / SR);
  const out = new Float64Array(buf.length);
  let z = 0;
  for (let i = 0; i < buf.length; i++) {
    z += a * (buf[i] - z);
    out[i] = z;
  }
  return out;
}

/** One-pole high-pass (input minus its low-passed part). */
function onePoleHighpass(buf, cutoffHz) {
  const lp = onePoleLowpass(buf, cutoffHz);
  const out = new Float64Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] - lp[i];
  return out;
}

/**
 * Topology-preserving (zero-delay-feedback) state-variable filter.
 * Unconditionally stable, unlike the classic Chamberlin SVF which blows up
 * when the cutoff gets high relative to the damping.
 *
 * `cutoffHz` may be a number or a function of time (Hz).
 * mode: lowpass | highpass | bandpass | notch.
 */
function stateVariable(buf, cutoffHz, q, mode = 'bandpass') {
  const out = new Float64Array(buf.length);
  let ic1 = 0;
  let ic2 = 0;

  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    const fc = typeof cutoffHz === 'function' ? cutoffHz(t) : cutoffHz;
    const clamped = Math.min(Math.max(fc, 10), SR * 0.45);
    const g = Math.tan((Math.PI * clamped) / SR);
    const k = 1 / Math.max(0.25, q);
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;

    const v3 = buf[i] - ic2;
    const v1 = a1 * ic1 + a2 * v3;
    const v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;

    if (mode === 'lowpass') out[i] = v2;
    else if (mode === 'highpass') out[i] = buf[i] - k * v1 - v2;
    else if (mode === 'bandpass') out[i] = v1;
    else out[i] = buf[i] - k * v1; // notch
  }
  return out;
}

/** Math.pow that never returns NaN for slightly negative bases. */
function powSafe(base, exponent) {
  return Math.pow(base > 0 ? base : 0, exponent);
}

// ---------------------------------------------------------------------------
// envelopes
// ---------------------------------------------------------------------------

/** Classic ADSR across `seconds`; sustain is the plateau level. */
function adsr(seconds, { attack = 0.005, decay = 0.05, sustain = 0.6, release = 0.1 } = {}) {
  const out = makeBuf(seconds);
  const n = out.length;
  const aN = Math.round(attack * SR);
  const dN = Math.round(decay * SR);
  const rN = Math.round(release * SR);
  const sN = Math.max(0, n - aN - dN - rN);
  let i = 0;

  for (let j = 0; j < aN && i < n; j++, i++) out[i] = aN > 1 ? j / aN : 1;
  for (let j = 0; j < dN && i < n; j++, i++) out[i] = 1 + (sustain - 1) * (j / Math.max(1, dN));
  for (let j = 0; j < sN && i < n; j++, i++) out[i] = sustain;
  for (let j = 0; j < rN && i < n; j++, i++) out[i] = sustain * (1 - j / Math.max(1, rN));
  return out;
}

/** Exponential decay envelope, e^(-t/tau), optional fade-in. */
function expEnv(seconds, tau, attack = 0) {
  const out = makeBuf(seconds);
  const aN = Math.round(attack * SR);
  for (let i = 0; i < out.length; i++) {
    let a = Math.exp(-(i / SR) / tau);
    if (i < aN && aN > 1) a *= i / aN;
    out[i] = a;
  }
  return out;
}

/** Arbitrary envelope: fn(normalisedTime, seconds) -> amplitude. */
function shapeEnv(seconds, fn) {
  const out = makeBuf(seconds);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = fn(out.length > 1 ? i / (out.length - 1) : 0, t);
  }
  return out;
}

// ---------------------------------------------------------------------------
// effects
// ---------------------------------------------------------------------------

/** Smooth saturator: linear below the knee, exponential roll-off above it. */
function softClip(buf, knee = 0.55, ceiling = 1.0) {
  const range = ceiling - knee;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const a = Math.abs(x);
    if (a <= knee) continue;
    const over = a - knee;
    buf[i] = Math.sign(x) * (knee + range * (1 - Math.exp(-over / range)));
  }
  return buf;
}

/** Bit-crush (quantisation) for grit. */
function bitCrush(buf, bits = 6) {
  const levels = 2 ** (bits - 1);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.round(buf[i] * levels) / levels;
  return buf;
}

/**
 * Feedback-delay reverb: a small Schroeder bank (6 combs + 4 all-passes)
 * with a damped feedback path.
 */
function reverb(buf, { mix = 0.2, decay = 0.72, damp = 0.35 } = {}) {
  const scale = SR / 44100;
  const combDelays = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => Math.round(d * scale));
  const apDelays = [556, 441, 341, 225].map((d) => Math.round(d * scale));
  const wet = new Float64Array(buf.length);

  for (const d of combDelays) {
    const line = new Float64Array(d);
    let idx = 0;
    let stored = 0;
    for (let i = 0; i < buf.length; i++) {
      const out = line[idx];
      const filtered = out * (1 - damp) + stored * damp;
      stored = filtered;
      line[idx] = buf[i] + filtered * decay;
      idx = (idx + 1) % d;
      wet[i] += out;
    }
  }
  for (const d of apDelays) {
    const line = new Float64Array(d);
    let idx = 0;
    for (let i = 0; i < wet.length; i++) {
      const out = line[idx];
      const v = wet[i] + out * 0.5;
      line[idx] = v;
      wet[i] = out - 0.5 * v;
      idx = (idx + 1) % d;
    }
  }

  const out = new Float64Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] * (1 - mix) + wet[i] * mix;
  return out;
}

// ---------------------------------------------------------------------------
// mixing helpers
// ---------------------------------------------------------------------------

function scale(buf, gain) {
  for (let i = 0; i < buf.length; i++) buf[i] *= gain;
  return buf;
}

function applyEnv(buf, env) {
  for (let i = 0; i < buf.length; i++) buf[i] *= env[i] ?? 1;
  return buf;
}

function mix(...bufs) {
  const len = Math.max(...bufs.map((b) => b.length));
  const out = new Float64Array(len);
  for (const b of bufs) for (let i = 0; i < b.length; i++) out[i] += b[i];
  return out;
}

/** Mix `src` into `target` at `startSec`. */
function place(target, src, startSec, gain = 1) {
  const start = Math.round(startSec * SR);
  if (start >= target.length) return target;
  const n = Math.min(src.length, target.length - start);
  for (let i = 0; i < n; i++) target[start + i] += src[i] * gain;
  return target;
}

function normalize(buf, peak = PEAK) {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > max) max = a;
  }
  if (max > 1e-9) scale(buf, peak / max);
  return buf;
}

function removeDC(buf) {
  let mean = 0;
  for (let i = 0; i < buf.length; i++) mean += buf[i];
  mean /= Math.max(1, buf.length);
  for (let i = 0; i < buf.length; i++) buf[i] -= mean;
  return buf;
}

/** Cut leading/trailing near-silence; keeps a short pre-roll for clean attacks. */
function trimSilence(buf, { leadThreshold = 0.002, tailThreshold = 0.002, lead = 0.001, tail = 0.04 } = {}) {
  let start = 0;
  while (start < buf.length && Math.abs(buf[start]) < leadThreshold) start++;
  if (start >= buf.length) return buf;
  start = Math.max(0, start - Math.round(lead * SR));

  let end = buf.length;
  while (end > start && Math.abs(buf[end - 1]) < tailThreshold) end--;
  end = Math.min(buf.length, end + Math.round(tail * SR));
  return buf.slice(start, end);
}
/** Tiny fade-out so the file never ends on a discontinuity. */
function fadeOut(buf, seconds = 0.005) {
  const n = Math.min(buf.length, Math.round(seconds * SR));
  if (n < 2) return buf;
  if (Math.abs(buf[buf.length - 1]) < 0.01) return buf;
  for (let i = 0; i < n; i++) {
    buf[buf.length - n + i] *= 1 - i / n;
  }
  return buf;
}

// ---------------------------------------------------------------------------
// WAV writer (canonical 44-byte RIFF header, 16-bit PCM mono)
// ---------------------------------------------------------------------------

function encodeWav(samples, sampleRate = SR) {
  const bytesPerSample = BITS / 8;
  const dataSize = samples.length * bytesPerSample;
  const out = Buffer.alloc(44 + dataSize);

  out.write('RIFF', 0, 'ascii');
  out.writeUInt32LE(36 + dataSize, 4);
  out.write('WAVE', 8, 'ascii');
  out.write('fmt ', 12, 'ascii');
  out.writeUInt32LE(16, 16); // PCM fmt chunk size
  out.writeUInt16LE(1, 20); // format = PCM
  out.writeUInt16LE(1, 22); // channels = mono
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * bytesPerSample, 28); // byte rate
  out.writeUInt16LE(bytesPerSample, 32); // block align
  out.writeUInt16LE(BITS, 34); // bits per sample
  out.write('data', 36, 'ascii');
  out.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    out.writeInt16LE(Math.round(v * 32767), 44 + i * bytesPerSample);
  }
  return out;
}

// ---------------------------------------------------------------------------
// shared voice helpers
// ---------------------------------------------------------------------------

/** Short filtered-noise burst (clicks, claps, rustles, transients). */
function noiseBurst(seconds, { center = 2000, q = 1.4, mode = 'bandpass', tau = 0.01, attack = 0.0008 } = {}) {
  const buf = stateVariable(whiteNoise(seconds), center, q, mode);
  applyEnv(buf, expEnv(seconds, tau, attack));
  return buf;
}

/** Percussive sine body with a downward pitch sweep. */
function bodyHit(seconds, { from = 200, to = 90, tau = 0.05, attack = 0.001, type = 'sine' } = {}) {
  const buf = oscillator(type, from, seconds, { endFreq: to });
  applyEnv(buf, expEnv(seconds, tau, attack));
  return buf;
}

/** Bell-ish additive tone: a few inharmonic partials with independent decays. */
function bellTone(freq, seconds, amp = 1, partials = [
  { ratio: 1, gain: 1, tau: 1 },
  { ratio: 2, gain: 0.45, tau: 0.6 },
  { ratio: 3.01, gain: 0.22, tau: 0.42 },
  { ratio: 4.2, gain: 0.11, tau: 0.3 },
]) {
  const out = makeBuf(seconds);
  for (const p of partials) {
    const tone = oscillator('sine', freq * p.ratio, seconds);
    const env = expEnv(seconds, p.tau, 0.0015);
    for (let i = 0; i < out.length; i++) out[i] += tone[i] * env[i] * p.gain;
  }
  return scale(out, amp);
}

// ---------------------------------------------------------------------------
// the sounds
// ---------------------------------------------------------------------------

/** ~60 ms soft wooden tick for UI taps. */
function makeTap() {
  const dur = 0.06;
  const click = noiseBurst(dur, { center: 1500, q: 1.7, tau: 0.011 });
  const body = bodyHit(dur, { from: 780, to: 540, tau: 0.013, type: 'sine' });
  const out = mix(scale(click, 0.75), scale(body, 0.5));
  return { buf: out, gain: 0.55 };
}

/** ~110 ms chunky button press: low thunk plus click transient. */
function makePress() {
  const dur = 0.11;
  const thunk = onePoleLowpass(bodyHit(dur, { from: 210, to: 105, tau: 0.032, attack: 0.0012 }), 420);
  const body = bodyHit(dur, { from: 340, to: 190, tau: 0.02, type: 'triangle' });
  const click = noiseBurst(0.03, { center: 2700, q: 1.2, tau: 0.006 });
  const out = mix(scale(thunk, 1.0), scale(body, 0.35), scale(click, 0.8));
  return { buf: out, gain: 0.72 };
}

/** ~320 ms paper/air swish for transitions. */
function makeWhoosh() {
  const dur = 0.32;
  const center = (t) => 420 + 2600 * powSafe(Math.sin((Math.PI * t) / dur), 1.25);
  const main = stateVariable(whiteNoise(dur), center, 1.35, 'bandpass');
  applyEnv(main, shapeEnv(dur, (k) => powSafe(Math.sin(Math.PI * k), 1.5)));
  const air = onePoleHighpass(whiteNoise(dur), 3200);
  applyEnv(air, shapeEnv(dur, (k) => powSafe(Math.sin(Math.PI * k), 2.2)));
  const out = mix(scale(main, 0.9), scale(air, 0.25));
  return { buf: out, gain: 0.56 };
}

/** ~420 ms page turn / document rustle: crisp bursts with random gaps. */
function makePaper() {
  const dur = 0.42;
  const out = makeBuf(dur);

  const bed = stateVariable(pinkNoise(dur), 3200, 0.9, 'bandpass');
  applyEnv(bed, expEnv(dur, 0.09));
  place(out, bed, 0, 0.22);

  let t = 0.012;
  while (t < dur - 0.05) {
    const len = randBetween(0.02, 0.07);
    const center = randBetween(1700, 4600);
    const burst = noiseBurst(len, { center, q: randBetween(0.9, 1.6), tau: randBetween(0.008, 0.02) });
    place(out, burst, t, randBetween(0.45, 1.0));
    t += len * 0.55 + randBetween(0.012, 0.055);
  }

  // fine crackle: many tiny high grains
  for (let i = 0; i < 46; i++) {
    const len = randBetween(0.002, 0.006);
    const grain = noiseBurst(len, { center: randBetween(3200, 7000), q: 1.1, tau: 0.0022 });
    place(out, grain, randBetween(0, dur - len), randBetween(0.12, 0.4));
  }
  return { buf: out, gain: 0.52 };
}

/** ~260 ms heavy rubber-stamp SLAM: deep thud + mid click + paper tail. */
function makeStamp() {
  const dur = 0.26;

  // 1. hard impact transient
  const impact = stateVariable(whiteNoise(0.035), 2600, 0.8, 'lowpass');
  applyEnv(impact, expEnv(0.035, 0.005, 0.0004));

  // 2. deep body of the stamp
  const thud = bodyHit(dur, { from: 98, to: 46, tau: 0.075, attack: 0.0015 });
  const sub = bodyHit(dur, { from: 62, to: 38, tau: 0.09, attack: 0.002 });
  const resonance = bodyHit(0.16, { from: 175, to: 118, tau: 0.045 });

  // 3. rubber slap in the mid range
  const slap = stateVariable(whiteNoise(0.05), 420, 1.1, 'bandpass');
  applyEnv(slap, expEnv(0.05, 0.012, 0.0006));

  // 4. bright click of the die hitting paper
  const click = noiseBurst(0.035, { center: 1500, q: 2.1, tau: 0.009 });

  // 5. tiny paper tail
  const paper = stateVariable(whiteNoise(0.12), 2800, 0.8, 'bandpass');
  applyEnv(paper, expEnv(0.12, 0.018, 0.004));

  let out = mix(
    scale(impact, 1.6),
    scale(thud, 0.9),
    scale(sub, 0.5),
    scale(resonance, 0.35),
    scale(slap, 2.2),
    scale(click, 2.4),
  );
  place(out, paper, 0.055, 0.8);
  out = reverb(out, { mix: 0.1, decay: 0.6, damp: 0.45 });
  return { buf: out, gain: 0.95 };
}

/** ~400 ms gavel crack: resonant wooden knock + body thud + room tail. */
function makeGavel() {
  const dur = 0.4;

  const knock = stateVariable(whiteNoise(0.09), 600, 11, 'bandpass');
  applyEnv(knock, expEnv(0.09, 0.019, 0.0006));

  const overtone = stateVariable(whiteNoise(0.06), 1180, 8, 'bandpass');
  applyEnv(overtone, expEnv(0.06, 0.014, 0.0006));

  const thud = bodyHit(dur, { from: 180, to: 92, tau: 0.05, attack: 0.001 });
  const wood = bodyHit(0.2, { from: 430, to: 260, tau: 0.028, type: 'triangle' });

  const tail = stateVariable(whiteNoise(dur), 900, 1.2, 'bandpass');
  applyEnv(tail, expEnv(dur, 0.085, 0.006));

  let out = mix(
    scale(knock, 1.0),
    scale(overtone, 0.42),
    scale(thud, 0.55),
    scale(wood, 0.22),
    scale(tail, 0.16),
  );
  out = reverb(out, { mix: 0.18, decay: 0.7, damp: 0.4 });
  return { buf: out, gain: 0.88 };
}

/** ~2.4 s escalating drum roll for verdict tension. */
function makeDrumroll() {
  const dur = 2.4;
  const out = makeBuf(dur);

  // repeating low thumps, denser and louder as they go
  let t = 0.02;
  while (t < dur - 0.35) {
    const progress = t / (dur - 0.35);
    const amp = 0.2 + 0.7 * progress;
    const thump = bodyHit(0.16, { from: 104, to: 58, tau: 0.028, attack: 0.0012 });
    const click = noiseBurst(0.03, { center: 1250, q: 1.3, tau: 0.005 });
    const hit = mix(scale(thump, 1), scale(click, 0.3 * amp));
    place(out, hit, t, amp);
    const gap = 0.235 - 0.185 * Math.pow(progress, 0.85);
    t += gap;
  }

  // low rumble bed that swells
  const bed = onePoleLowpass(pinkNoise(dur), 240);
  applyEnv(bed, shapeEnv(dur, (k) => 0.25 + 0.75 * Math.pow(k, 2)));
  place(out, bed, 0, 0.35);

  // rising shimmer over the last 0.6 s
  const shimLen = 0.62;
  const shimmer = stateVariable(
    whiteNoise(shimLen),
    (tt) => 1500 + 5600 * (tt / shimLen),
    1.6,
    'bandpass',
  );
  applyEnv(shimmer, shapeEnv(shimLen, (k) => Math.pow(k, 1.6)));
  place(out, shimmer, dur - shimLen, 0.5);

  const riser = oscillator('sine', (tt) => 220 + 1500 * (tt / shimLen), shimLen);
  applyEnv(riser, shapeEnv(shimLen, (k) => Math.pow(k, 2)));
  place(out, riser, dur - shimLen, 0.12);

  // final accent hit
  const accent = bodyHit(0.3, { from: 120, to: 52, tau: 0.06 });
  const crash = onePoleHighpass(whiteNoise(0.3), 2600);
  applyEnv(crash, expEnv(0.3, 0.06, 0.002));
  place(out, mix(scale(accent, 1), scale(crash, 0.22)), dur - 0.24, 0.95);

  return { buf: out, gain: 0.82 };
}

/** ~1.6 s crowd cheer: swelling noise, random claps, upward "whoo" formant. */
function makeCrowd() {
  const dur = 1.6;
  const out = makeBuf(dur);

  // crowd bed
  const bed = stateVariable(whiteNoise(dur), 1150, 0.7, 'bandpass');
  applyEnv(bed, shapeEnv(dur, (k) => powSafe(Math.sin((Math.PI * k) * 0.92), 1.1)));
  place(out, bed, 0, 0.75);

  // vocal "whoo" cluster: detuned saws through a rising formant
  for (let v = 0; v < 6; v++) {
    const detune = randBetween(-26, 26);
    const voice = oscillator('saw', (t) => 235 + 190 * (t / dur) + detune, dur, {
      vibrato: { rate: randBetween(4.5, 7.5), depth: 0.012 },
    });
    const f1 = stateVariable(voice, (t) => 620 + 900 * (t / dur), 2.6, 'bandpass');
    const f2 = stateVariable(voice, 2100, 3.2, 'bandpass');
    const whoo = mix(scale(f1, 1), scale(f2, 0.3));
    // a little quantisation grit so the voices sit behind the crowd bed
    bitCrush(whoo, 9);
    applyEnv(whoo, adsr(dur, { attack: 0.22, decay: 0.25, sustain: 0.55, release: 0.45 }));
    place(out, whoo, 0, randBetween(0.1, 0.2));
  }

  // random claps, denser towards the end
  for (let i = 0; i < 26; i++) {
    const k = Math.pow(rand(), 0.6);
    const when = 0.12 + k * (dur - 0.35);
    const len = randBetween(0.012, 0.035);
    const clap = noiseBurst(len, {
      center: randBetween(1400, 3600),
      q: randBetween(0.8, 1.8),
      tau: randBetween(0.005, 0.014),
    });
    place(out, clap, when, randBetween(0.2, 0.75) * (0.4 + 0.6 * k));
  }

  return { buf: out, gain: 0.75 };
}

/** ~1.3 s disapproving "boo": descending low-mid tone cluster plus noise. */
function makeBoo() {
  const dur = 1.3;
  const out = makeBuf(dur);

  const voices = [188, 197, 206, 214];
  for (const f of voices) {
    const tone = oscillator('saw', (t) => f - 85 * Math.pow(t / dur, 0.85), dur);
    const filtered = onePoleLowpass(tone, 1100);
    const env = shapeEnv(dur, (k) => (k < 0.18 ? k / 0.18 : powSafe(1 - (k - 0.18) / 0.82, 1.1)));
    applyEnv(filtered, env);
    place(out, filtered, 0, 0.24);
  }

  // breathy noise under the voices
  const noise = onePoleLowpass(pinkNoise(dur), 800);
  applyEnv(noise, shapeEnv(dur, (k) => (k < 0.2 ? k / 0.2 : powSafe(1 - (k - 0.2) / 0.8, 1.2))));
  place(out, noise, 0, 0.3);

  return { buf: out, gain: 0.72 };
}

/** ~1.2 s bright triumph chime: four bell notes arpeggiated. */
function makeCheer() {
  const dur = 1.2;
  const out = makeBuf(dur);
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const onsets = [0, 0.115, 0.23, 0.345];

  notes.forEach((freq, i) => {
    const tone = bellTone(freq, dur - onsets[i], 0.55 - i * 0.06);
    place(out, tone, onsets[i]);
  });

  // shimmer sparkle on top
  const spark = stateVariable(whiteNoise(0.4), 5200, 1.1, 'bandpass');
  applyEnv(spark, expEnv(0.4, 0.07, 0.003));
  place(out, spark, 0.3, 0.12);

  return { buf: out, gain: 0.8 };
}

/** ~45 ms tiny, very quiet keyboard tick. */
function makeType() {
  const dur = 0.045;
  const tick = noiseBurst(dur, { center: 2800, q: 1.5, tau: 0.0055 });
  const high = noiseBurst(0.02, { center: 5200, q: 1.1, tau: 0.003 });
  const body = bodyHit(0.03, { from: 1500, to: 900, tau: 0.004 });
  const out = mix(scale(tick, 0.8), scale(high, 0.35), scale(body, 0.15));
  return { buf: out, gain: 0.25 };
}

/** ~70 ms crisp UI blip (jury vote flip). */
function makeBlip() {
  const dur = 0.07;
  const tone = oscillator('square', 880, dur, { endFreq: 915 });
  const soft = onePoleLowpass(tone, 4200);
  applyEnv(soft, expEnv(dur, 0.013, 0.0009));
  const click = noiseBurst(0.012, { center: 3000, q: 1.2, tau: 0.003 });
  const out = mix(scale(soft, 0.85), scale(click, 0.18));
  return { buf: out, gain: 0.56 };
}

/** ~900 ms sentencing thud: deep 80 Hz drop plus a metallic clang at 1/3. */
function makeSent() {
  const dur = 0.9;
  const out = makeBuf(dur);

  const drop = oscillator('sine', 132, dur, { endFreq: 62 });
  applyEnv(drop, expEnv(dur, 0.26, 0.002));
  const sub = oscillator('sine', 82, dur, { endFreq: 52 });
  applyEnv(sub, expEnv(dur, 0.3, 0.004));
  const weight = onePoleLowpass(whiteNoise(0.09), 320);
  applyEnv(weight, expEnv(0.09, 0.02, 0.001));

  let body = mix(scale(drop, 1), scale(sub, 0.6), scale(weight, 0.45));

  // metallic clang one third of the way in
  const clangAt = dur / 3;
  const partials = [
    { f: 784, g: 0.26, tau: 0.16 },
    { f: 1237, g: 0.17, tau: 0.12 },
    { f: 1985, g: 0.1, tau: 0.09 },
    { f: 2640, g: 0.06, tau: 0.06 },
  ];
  for (const p of partials) {
    const tone = oscillator('sine', p.f, 0.55);
    applyEnv(tone, expEnv(0.55, p.tau, 0.0008));
    place(body, scale(tone, p.g), clangAt);
  }
  const clangHit = noiseBurst(0.03, { center: 3200, q: 1.1, tau: 0.006 });
  place(body, clangHit, clangAt, 0.2);

  body = softClip(body, 0.6, 1.0);
  body = reverb(body, { mix: 0.22, decay: 0.72, damp: 0.35 });
  return { buf: body, gain: 0.8 };
}

/** ~1.0 s courtroom bell: detuned 660/990 Hz sines, fast attack, long decay. */
function makeBell() {
  const dur = 1.0;
  const out = makeBuf(dur);

  const a = oscillator('sine', 660, dur);
  applyEnv(a, expEnv(dur, 0.3, 0.0018));
  const b = oscillator('sine', 992, dur);
  applyEnv(b, expEnv(dur, 0.26, 0.002));
  const c = oscillator('sine', 1321, dur);
  applyEnv(c, expEnv(dur, 0.15, 0.003));

  const strike = noiseBurst(0.03, { center: 4200, q: 1.0, tau: 0.004 });

  let out2 = mix(scale(a, 0.9), scale(b, 0.55), scale(c, 0.2), scale(strike, 0.16));
  out2 = reverb(out2, { mix: 0.2, decay: 0.7, damp: 0.3 });
  return { buf: out2, gain: 0.75 };
}

/** ~350 ms small bright "cha-ching": two short high sines. */
function makeCoin() {
  const dur = 0.35;
  const out = makeBuf(dur);

  const ping1 = bellTone(2093, 0.24, 0.7, [
    { ratio: 1, gain: 1, tau: 1 },
    { ratio: 2.76, gain: 0.22, tau: 0.5 },
    { ratio: 5.4, gain: 0.08, tau: 0.3 },
  ]);
  place(out, ping1, 0);

  const ping2 = bellTone(2637, 0.3, 0.85, [
    { ratio: 1, gain: 1, tau: 1 },
    { ratio: 2.41, gain: 0.18, tau: 0.5 },
    { ratio: 4.7, gain: 0.07, tau: 0.28 },
  ]);
  place(out, ping2, 0.055);

  place(out, noiseBurst(0.015, { center: 5200, q: 1.1, tau: 0.003 }), 0, 0.12);
  place(out, noiseBurst(0.015, { center: 5600, q: 1.1, tau: 0.003 }), 0.055, 0.1);

  return { buf: out, gain: 0.55 };
}

/** ~700 ms suspenseful riser that lands on a low tom hit. */
function makeReveal() {
  const dur = 0.7;
  const out = makeBuf(dur);
  const landAt = 0.5;

  const sweep = stateVariable(
    whiteNoise(landAt),
    (t) => 380 + 4600 * Math.pow(t / landAt, 1.6),
    1.5,
    'bandpass',
  );
  applyEnv(sweep, shapeEnv(landAt, (k) => Math.pow(k, 1.5)));
  place(out, sweep, 0, 0.85);

  const riser = oscillator('sine', (t) => 190 + 760 * Math.pow(t / landAt, 1.3), landAt);
  applyEnv(riser, shapeEnv(landAt, (k) => Math.pow(k, 2.2)));
  place(out, riser, 0, 0.16);

  const shimmer = onePoleHighpass(whiteNoise(landAt), 5000);
  applyEnv(shimmer, shapeEnv(landAt, (k) => Math.pow(k, 2.5)));
  place(out, shimmer, 0, 0.12);

  // the landing tom
  const tom = bodyHit(dur - landAt, { from: 155, to: 58, tau: 0.1, attack: 0.001 });
  const tomBody = bodyHit(dur - landAt, { from: 260, to: 120, tau: 0.05, type: 'triangle' });
  const thud = stateVariable(whiteNoise(0.1), 420, 1.1, 'bandpass');
  applyEnv(thud, expEnv(0.1, 0.028, 0.001));
  const hit = mix(scale(tom, 1), scale(tomBody, 0.32), scale(thud, 0.45));
  place(out, hit, landAt, 1.0);

  const tail = stateVariable(whiteNoise(dur - landAt), 1400, 1.0, 'bandpass');
  applyEnv(tail, expEnv(dur - landAt, 0.05, 0.002));
  place(out, tail, landAt, 0.14);

  return { buf: out, gain: 0.85 };
}

// ---------------------------------------------------------------------------
// render + write
// ---------------------------------------------------------------------------

const SOUNDS = [
  { name: 'tap', build: makeTap },
  { name: 'press', build: makePress },
  { name: 'whoosh', build: makeWhoosh },
  { name: 'paper', build: makePaper },
  { name: 'stamp', build: makeStamp },
  { name: 'gavel', build: makeGavel },
  { name: 'drumroll', build: makeDrumroll },
  { name: 'crowd', build: makeCrowd },
  { name: 'boo', build: makeBoo },
  { name: 'cheer', build: makeCheer },
  { name: 'type', build: makeType },
  { name: 'blip', build: makeBlip },
  { name: 'sent', build: makeSent },
  { name: 'bell', build: makeBell },
  { name: 'coin', build: makeCoin },
  { name: 'reveal', build: makeReveal },
];

/** Peak-normalise, soften, and trim. Returns the finished buffer. */
function finalise(raw, gain) {
  for (let i = 0; i < raw.length; i++) {
    if (!Number.isFinite(raw[i])) throw new Error(`non-finite sample at index ${i}`);
  }
  let buf = removeDC(raw);
  // relative threshold so slow fades (crowd, reveal, whoosh) do not start with
  // a long stretch of near-silence; the tail is trimmed more gently so reverb
  // tails survive
  const peak = peakOf(buf);
  buf = trimSilence(buf, {
    leadThreshold: Math.max(0.002, peak * 0.015),
    tailThreshold: Math.max(0.0004, peak * 0.002),
  });
  buf = normalize(buf, PEAK);
  buf = softClip(buf, 0.55, 1.0);
  buf = normalize(buf, PEAK); // restore level after the soft clip, shape kept
  buf = scale(buf, gain);
  buf = fadeOut(buf, 0.005);
  return buf;
}

function rmsOf(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / Math.max(1, buf.length));
}

function peakOf(buf) {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > max) max = a;
  }
  return max;
}

function main() {
  fs.mkdirSync(outDir, { recursive: true });

  const rows = [];
  for (const sound of SOUNDS) {
    const { buf: raw, gain } = sound.build();
    const buf = finalise(raw, gain);
    const wav = encodeWav(buf);
    const file = path.join(outDir, `${sound.name}.wav`);
    fs.writeFileSync(file, wav);

    rows.push({
      name: `${sound.name}.wav`,
      duration: buf.length / SR,
      bytes: wav.length,
      peak: peakOf(buf),
      rms: rmsOf(buf),
    });
  }

  const pad = (s, n) => String(s).padEnd(n);
  const rpad = (s, n) => String(s).padStart(n);
  console.log(`\nDOCKET sound pack — ${SR} Hz, ${BITS}-bit mono PCM\n`);
  console.log(`${pad('file', 14)}${rpad('duration', 10)}${rpad('size', 10)}${rpad('peak', 9)}${rpad('rms', 9)}`);
  console.log('-'.repeat(52));
  for (const r of rows) {
    console.log(
      `${pad(r.name, 14)}${rpad(r.duration.toFixed(3) + 's', 10)}${rpad(r.bytes + ' B', 10)}` +
        `${rpad(r.peak.toFixed(3), 9)}${rpad(r.rms.toFixed(4), 9)}`,
    );
  }
  const totalBytes = rows.reduce((a, r) => a + r.bytes, 0);
  const totalDur = rows.reduce((a, r) => a + r.duration, 0);
  console.log('-'.repeat(52));
  console.log(
    `${pad('TOTAL', 14)}${rpad(totalDur.toFixed(3) + 's', 10)}${rpad((totalBytes / 1024).toFixed(1) + ' KB', 10)}\n`,
  );
}

main();
