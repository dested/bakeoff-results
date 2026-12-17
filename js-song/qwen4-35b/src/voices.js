'use strict';

import {
  SR,
  TWO_PI,
  Biquad,
  Reverb,
  reverbCalib,
  wavetable,
  readTable,
  mtof,
  clamp,
  envPerc,
  envAdsr,
} from './dsp.js';

const MAIN_COMBS = [
  [1237, 0.91, 5000],
  [1379, 0.91, 5000],
  [1511, 0.91, 5000],
  [1657, 0.91, 5000],
  [1801, 0.91, 5000],
  [1949, 0.91, 5000],
];
const MAIN_APS = [
  [225, 0.65],
  [341, 0.65],
  [427, 0.65],
  [503, 0.65],
];
const MAIN_PRE = Math.round(0.025 * SR);
const MAIN_NORM = 1 / reverbCalib(MAIN_COMBS, MAIN_APS, MAIN_PRE, 1);

const GATE_COMBS = [
  [521, 0.75, 9000],
  [613, 0.75, 9000],
  [677, 0.75, 9000],
  [743, 0.75, 9000],
  [809, 0.75, 9000],
  [887, 0.75, 9000],
];
const GATE_APS = [
  [157, 0.7],
  [263, 0.7],
];
const GATE_PRE = Math.round(0.006 * SR);
const GATE_NORM = 1 / reverbCalib(GATE_COMBS, GATE_APS, GATE_PRE, 1);

export function makeMainReverb(channel) {
  return new Reverb(MAIN_COMBS, MAIN_APS, channel ? MAIN_PRE + 137 : MAIN_PRE, MAIN_NORM);
}

function gatedReverb(L, R, srLen, gateHold, gateRel, amount) {
  const n = Math.round(srLen * SR);
  const gL = new Float32Array(n);
  const gR = new Float32Array(n);
  const rvL = new Reverb(GATE_COMBS, GATE_APS, GATE_PRE, GATE_NORM);
  const rvR = new Reverb(GATE_COMBS, GATE_APS, GATE_PRE + 61, GATE_NORM);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const x = i < L.length ? L[i] : 0;
    const y = i < R.length ? R[i] : 0;
    let g = 1;
    if (tt > gateHold) {
      const u = (tt - gateHold) / gateRel;
      g = u >= 5 ? 0 : Math.exp(-4.5 * u);
    }
    gL[i] = rvL.run(x) * g * amount;
    gR[i] = rvR.run(y) * g * amount;
  }
  return [gL, gR];
}

export function makeCtx(len) {
  return {
    len,
    mixL: new Float32Array(len),
    mixR: new Float32Array(len),
    revL: new Float32Array(len),
    revR: new Float32Array(len),
    gateL: new Float32Array(len),
    gateR: new Float32Array(len),
    dlyL: new Float32Array(len),
    dlyR: new Float32Array(len),
    duck: new Float32Array(len).fill(1),
    noise: null,
    rng: null,
  };
}

const BUS = {
  mix: ['mixL', 'mixR'],
  rev: ['revL', 'revR'],
  gate: ['gateL', 'gateR'],
  dly: ['dlyL', 'dlyR'],
};

export function add(ctx, bus, startSec, L, R, gl, gr, duckDepth) {
  const pair = BUS[bus];
  const bl = ctx[pair[0]];
  const br = ctx[pair[1]];
  const n = L.length;
  let s = Math.round(startSec * SR);
  let skip = 0;
  if (s < 0) {
    skip = -s;
    s = 0;
  }
  const end = Math.min(s + n - skip, ctx.len);
  if (end <= s) return;
  const d = duckDepth || 0;
  for (let i = skip; i < n && s + i < ctx.len; i++) {
    const g = d > 0 ? 1 - d + d * ctx.duck[s + i] : 1;
    bl[s + i] += L[i] * gl * g;
    br[s + i] += R[i] * gr * g;
  }
}

function noiseAt(ctx, offset, n) {
  const src = ctx.noise;
  const total = src.length;
  const out = new Float32Array(n);
  let o = offset % total;
  if (o < 0) o += total;
  for (let i = 0; i < n; i++) {
    out[i] = src[o];
    o++;
    if (o >= total) o = 0;
  }
  return out;
}

function alloc(n) {
  return [new Float32Array(n), new Float32Array(n)];
}

export function playKick(ctx, t, vel) {
  const dur = 0.6;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const clickHp = new Biquad();
  clickHp.hp(1400, 0.7);
  let phB = 0;
  let phC = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const fB = 50 + 62 * Math.exp(-tt / 0.032);
    phB += fB / SR;
    if (phB >= 1) phB -= 1;
    const body = Math.sin(TWO_PI * phB);
    const fC = 190 + 260 * Math.exp(-tt / 0.011);
    phC += fC / SR;
    if (phC >= 1) phC -= 1;
    const beater = 0.45 * Math.sin(TWO_PI * phC) * Math.exp(-tt / 0.018);
    const click = clickHp.run(nz[i] * Math.exp(-tt / 0.0022)) * 0.5;
    const env = Math.exp(-tt / 0.17) * (tt < 0.0015 ? tt / 0.0015 : 1);
    const v = Math.tanh((body + beater + click) * 1.25) * env * vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 1.08, 1.08, 0);
  add(ctx, 'rev', t, L, R, 0.035, 0.035, 0);
}

export function playSnare(ctx, t, vel, bright) {
  const dur = 0.8;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const bp = new Biquad();
  bp.bp(bright ? 2300 : 1750, 0.9);
  const hp = new Biquad();
  hp.hp(420, 0.7);
  let ph1 = 0;
  let ph2 = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const noisePart = hp.run(bp.run(nz[i])) * Math.exp(-tt / 0.085);
    ph1 += 187 / SR;
    if (ph1 >= 1) ph1 -= 1;
    ph2 += 318 / SR;
    if (ph2 >= 1) ph2 -= 1;
    const tonal =
      (0.62 * Math.sin(TWO_PI * ph1) + 0.38 * Math.sin(TWO_PI * ph2)) * Math.exp(-tt / 0.05);
    const atk = tt < 0.001 ? tt / 0.001 : 1;
    const v = Math.tanh((noisePart * 1.05 + tonal * 0.75) * 1.15) * atk * vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 0.5, 0.5, 0);
  const hold = bright ? 0.14 : 0.2;
  const [gL, gR] = gatedReverb(L, R, hold + 0.28, hold, 0.05, 0.28);
  add(ctx, 'mix', t, gL, gR, 1, 1, 0);
  add(ctx, 'rev', t, L, R, 0.1, 0.1, 0);
}

export function playClap(ctx, t, vel) {
  const dur = 0.5;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const bursts = [0, 0.008, 0.016, 0.026];
  const bp = new Biquad();
  bp.bp(1500, 1.1);
  const hp = new Biquad();
  hp.hp(700, 0.7);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    let v = 0;
    for (let b = 0; b < bursts.length; b++) {
      const dt = tt - bursts[b];
      if (dt >= 0 && dt < 0.006) {
        const k = ctx.noise[(Math.floor(tt * SR) + b * 7919) % ctx.noise.length];
        v += k * (1 - dt / 0.006) * 0.8;
      }
    }
    const tail = ctx.noise[(Math.floor(tt * SR) + 13) % ctx.noise.length];
    v += tail * Math.exp(-tt / 0.14) * 0.55;
    const f = hp.run(bp.run(v));
    const atk = tt < 0.0008 ? tt / 0.0008 : 1;
    const s = f * atk * vel;
    L[i] = s * 0.95;
    R[i] = s * 1.0;
  }
  add(ctx, 'mix', t, L, R, 2.44, 2.44, 0);
  add(ctx, 'rev', t, L, R, 0.14, 0.14, 0);
}

export function playHat(ctx, t, vel, open) {
  const dur = open ? 0.42 : 0.09;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const h1 = new Biquad();
  h1.hp(6800, 0.7);
  const h2 = new Biquad();
  h2.hp(6800, 0.7);
  const pk = new Biquad();
  pk.peak(11000, 1.4, 3);
  const dec = open ? 0.16 : 0.028;
  const spread = 0.05 + 0.05 * ctx.rng();
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const atk = tt < 0.0006 ? tt / 0.0006 : 1;
    const v = h2.run(h1.run(nz[i])) * Math.exp(-tt / dec) * atk * vel;
    const f = pk.run(v);
    L[i] = f * (1 - spread);
    R[i] = f * (1 + spread);
  }
  add(ctx, 'mix', t, L, R, 0.685, 0.685, 0);
  add(ctx, 'rev', t, L, R, 0.05, 0.05, 0);
}

export function playShaker(ctx, t, vel) {
  const dur = 0.12;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const bp = new Biquad();
  bp.bp(8200, 1.6);
  const hp = new Biquad();
  hp.hp(5200, 0.7);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const env = Math.exp(-tt / 0.022) * (tt < 0.004 ? tt / 0.004 : 1);
    const v = hp.run(bp.run(nz[i])) * env * vel;
    L[i] = v * 0.9;
    R[i] = v * 1.1;
  }
  add(ctx, 'mix', t, L, R, 2.39, 2.39, 0);
}

export function playTom(ctx, t, vel, hz) {
  const dur = 0.45;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  let ph = 0;
  const lp = new Biquad();
  lp.lp(900, 0.8);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = hz * (1 + 0.7 * Math.exp(-tt / 0.05));
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    const body = Math.sin(TWO_PI * ph);
    const atk = tt < 0.002 ? tt / 0.002 : 1;
    const v = (body * 0.9 + lp.run(nz[i]) * 0.25) * Math.exp(-tt / 0.13) * atk * vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 1.04, 1.04, 0);
  add(ctx, 'rev', t, L, R, 0.18, 0.18, 0);
}

export function playCrash(ctx, t, vel) {
  const dur = 2.6;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nzA = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const nzB = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const h1 = new Biquad();
  h1.hp(3800, 0.7);
  const h2 = new Biquad();
  h2.hp(3800, 0.7);
  const pk = new Biquad();
  pk.peak(9000, 1.2, 2.5);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const atk = tt < 0.004 ? tt / 0.004 : 1;
    const env = Math.exp(-tt / 0.85) * atk;
    const shim = 1 + 0.22 * Math.sin(TWO_PI * 6.3 * tt) + 0.12 * Math.sin(TWO_PI * 11.7 * tt);
    const a = h2.run(h1.run(nzA[i])) * env * shim * vel;
    const b = h2.run(h1.run(nzB[i])) * env * shim * vel;
    L[i] = pk.run(a) * 0.9;
    R[i] = pk.run(b) * 0.9;
  }
  add(ctx, 'mix', t, L, R, 0.47, 0.47, 0);
  add(ctx, 'rev', t, L, R, 0.3, 0.3, 0);
}

export function playRiser(ctx, t, dur, vel) {
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  const bp = new Biquad();
  const lp = new Biquad();
  lp.lp(12000, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const fc = 320 * Math.pow(26, u * u);
    bp.bp(clamp(fc, 40, SR * 0.45), 1.6);
    const f = 160 * Math.pow(7, u);
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    const amp = Math.pow(u, 2.1) * vel;
    const v = bp.run(nz[i]) * amp * 0.85 + Math.sin(TWO_PI * ph) * amp * 0.18;
    const cut = i > n - Math.round(0.012 * SR) ? 0 : 1;
    L[i] = lp.run(v) * cut;
    R[i] = lp.run(v) * cut;
  }
  add(ctx, 'mix', t, L, R, 1.45, 1.45, 0);
  add(ctx, 'rev', t, L, R, 0.2, 0.2, 0);
}

export function playImpact(ctx, t, vel) {
  const dur = 0.9;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  const nz = noiseAt(ctx, Math.floor(ctx.rng() * 1e9), n);
  let ph = 0;
  const lp = new Biquad();
  lp.lp(600, 0.9);
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 42 + 210 * Math.exp(-tt / 0.16);
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    const atk = tt < 0.003 ? tt / 0.003 : 1;
    const v =
      (Math.sin(TWO_PI * ph) * 0.9 + lp.run(nz[i]) * Math.exp(-tt / 0.09) * 0.5) *
      Math.exp(-tt / 0.3) *
      atk *
      vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 1.09, 1.09, 0);
  add(ctx, 'rev', t, L, R, 0.25, 0.25, 0);
}

export function playBass(ctx, t, dur, midi, vel) {
  const rel = 0.07;
  const n = Math.round((dur + rel) * SR);
  const [L, R] = alloc(n);
  const f = mtof(midi);
  const tSaw = wavetable('saw', f);
  const tSub = wavetable('tri', f);
  const tOct = wavetable('saw', f * 2);
  const lp = new Biquad();
  let phA = ctx.rng();
  let phB = ctx.rng();
  let phC = ctx.rng();
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const cut = 170 + 950 * Math.exp(-tt / 0.13);
    lp.lp(clamp(cut, 30, SR * 0.45), 1.6);
    phA += f / SR;
    if (phA >= 1) phA -= 1;
    phB += f / SR;
    if (phB >= 1) phB -= Math.floor(phB);
    phC += (f * 2) / SR;
    if (phC >= 1) phC -= 1;
    const saw = readTable(tSaw, phA);
    const sub = readTable(tSub, phB);
    const oct = readTable(tOct, phC);
    const raw = saw * 0.62 + sub * 0.72 + oct * 0.2;
    const filtered = lp.run(raw);
    const env = envAdsr(tt, 0.006, 0.09, 0.82, rel, dur);
    const v = Math.tanh(filtered * 1.35) * env * vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 1.26, 1.26, 0.35);
}

export function playArp(ctx, t, dur, midi, vel) {
  const rel = 0.05;
  const n = Math.round((dur + rel) * SR);
  const [L, R] = alloc(n);
  const f = mtof(midi);
  const tA = wavetable('saw', f);
  const tB = wavetable('pulse', f, 0.32);
  const lp = new Biquad();
  let phA = ctx.rng();
  let phB = ctx.rng();
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const cut = 620 + 5200 * Math.exp(-tt / 0.11);
    lp.lp(clamp(cut, 60, SR * 0.45), 2.2);
    phA += f / SR;
    if (phA >= 1) phA -= 1;
    phB += (f * 1.003) / SR;
    if (phB >= 1) phB -= 1;
    const raw = readTable(tA, phA) * 0.7 + readTable(tB, phB) * 0.45;
    const filtered = lp.run(raw);
    const env = envPerc(tt, 0.004, 0.16);
    const v = Math.tanh(filtered * 1.1) * env * vel;
    const pan = 0.5 + 0.16 * Math.sin(TWO_PI * 0.13 * tt + phA * 6);
    L[i] = v * (1.25 - pan);
    R[i] = v * (0.75 + pan);
  }
  add(ctx, 'mix', t, L, R, 1.7, 1.7, 0.5);
  add(ctx, 'dly', t, L, R, 0.3, 0.3, 0);
  add(ctx, 'rev', t, L, R, 0.08, 0.08, 0);
}

export function playLead(ctx, t, dur, midi, vel) {
  const rel = 0.16;
  const n = Math.round((dur + rel) * SR);
  const [L, R] = alloc(n);
  const f = mtof(midi);
  const tS = wavetable('saw', f);
  const tP = wavetable('pulse', f * 2, 0.4);
  const lp = new Biquad();
  let phA = ctx.rng();
  let phB = ctx.rng();
  let phC = ctx.rng();
  let phD = ctx.rng();
  const detA = Math.pow(2, -0.005);
  const detC = Math.pow(2, 0.005);
  const ln2 = Math.LN2;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const vibOn = clamp((tt - 0.18) / 0.25, 0, 1);
    const vibMul = Math.exp(vibOn * 0.007 * Math.sin(TWO_PI * 5.4 * tt) * ln2);
    const cut = 5200 - 1500 * clamp(tt / Math.max(dur, 0.2), 0, 1);
    lp.lp(clamp(cut, 200, SR * 0.45), 0.9);
    phA += (f * detA * vibMul) / SR;
    if (phA >= 1) phA -= 1;
    phB += f / SR;
    if (phB >= 1) phB -= 1;
    phC += (f * detC * vibMul) / SR;
    if (phC >= 1) phC -= 1;
    phD += (f * 2) / SR;
    if (phD >= 1) phD -= 1;
    const raw =
      readTable(tS, phA) * 0.34 +
      readTable(tS, phB) * 0.34 +
      readTable(tS, phC) * 0.34 +
      readTable(tP, phD) * 0.14;
    const filtered = lp.run(raw);
    const env = envAdsr(tt, 0.014, 0.1, 0.78, rel, dur);
    const v = filtered * env * vel;
    const spread = 0.18;
    L[i] = v * (1 - spread * 0.5) + v * spread * 0.35;
    R[i] = v * (1 + spread * 0.5) - v * spread * 0.35;
  }
  add(ctx, 'mix', t, L, R, 1.45, 1.45, 0);
  add(ctx, 'dly', t, L, R, 0.26, 0.26, 0);
  add(ctx, 'rev', t, L, R, 0.2, 0.2, 0);
}

export function playPadNote(ctx, t, dur, midi, vel, index) {
  const rel = 0.9;
  const n = Math.round((dur + rel) * SR);
  const [L, R] = alloc(n);
  const f = mtof(midi);
  const tS = wavetable('saw', f);
  const lp = new Biquad();
  const phA = ctx.rng();
  const phB = ctx.rng();
  const lfoPh = ctx.rng();
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const lfo = Math.sin(TWO_PI * (0.09 * tt + lfoPh));
    const cut = 1500 + 700 * lfo;
    lp.lp(clamp(cut, 120, SR * 0.45), 0.8);
    let pa = phA + (f * 0.998) * (i / SR);
    let pb = phB + (f * 1.002) * (i / SR);
    pa -= Math.floor(pa);
    pb -= Math.floor(pb);
    const a = readTable(tS, pa);
    const b = readTable(tS, pb);
    const raw = a * 0.5 + b * 0.5;
    const filtered = lp.run(raw);
    const env = envAdsr(tt, 0.4, 0.5, 0.85, rel, dur);
    const v = filtered * env * vel;
    const side = index % 2 === 0 ? -1 : 1;
    L[i] = v * (side < 0 ? 1.0 : 0.42);
    R[i] = v * (side < 0 ? 0.42 : 1.0);
  }
  add(ctx, 'mix', t, L, R, 0.55, 0.55, 0.62);
  add(ctx, 'rev', t, L, R, 0.16, 0.16, 0);
}

export function playPadChord(ctx, t, dur, notes, vel) {
  for (let i = 0; i < notes.length; i++) {
    playPadNote(ctx, t, dur, notes[i], vel, i);
  }
}

export function playSubDrop(ctx, t, vel) {
  const dur = 1.4;
  const n = Math.round(dur * SR);
  const [L, R] = alloc(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const tt = i / SR;
    const f = 90 * Math.exp(-tt / 0.5) + 28;
    ph += f / SR;
    if (ph >= 1) ph -= 1;
    const env = Math.exp(-tt / 0.7) * (tt < 0.02 ? tt / 0.02 : 1);
    const v = Math.sin(TWO_PI * ph) * env * vel;
    L[i] = v;
    R[i] = v;
  }
  add(ctx, 'mix', t, L, R, 1.03, 1.03, 0);
}