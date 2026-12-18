'use strict';

const path = require('path');
const fs = require('fs');
const {
  SR, dbToLin, linToDb, clamp, mulberry32,
  Biquad, bqApply, bqApplyStereo, convolveStereoIR,
  makeNoiseIR, makeGatedIR, pingPongDelay, chorus, limiter, integratedLoudness, writeWav16,
} = require('./dsp.js');
const {
  Bus, synthKick, synthSnare, synthClap, synthHat, synthTamb, synthToms, synthCrash,
  synthBass, synthPad, synthArp, synthLead, synthBell, synthFX,
} = require('./instruments.js');
const C = require('./compose.js');
const { T, BAR, BEAT, TOTAL_BARS } = C;

const DEBUG = !!process.env.SONG_DEBUG;
const STEMS = !!process.env.SONG_STEMS;
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a);

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------
const RING_OUT = 3.6;
const END_BAR_T = ((TOTAL_BARS) * 4) * BEAT; // start of bar 66 = end of bar 65
const END_TIME = END_BAR_T + RING_OUT;
const N = Math.round(END_TIME * SR);

const SECTION_TIMES = [
  ['Intro', T(1), T(9)],
  ['Verse1', T(9), T(17)],
  ['Verse2', T(17), T(25)],
  ['Pre', T(25), T(33)],
  ['Chorus1a', T(33), T(41)],
  ['Chorus1b', T(41), T(49)],
  ['Break', T(49), T(57)],
  ['Chorus2', T(57), T(65)],
  ['Finale', T(65), END_TIME],
];

function mulPts(base, pts) {
  return pts.map(([t, v]) => [t, v * base]);
}

// ---------------------------------------------------------------------------
// Mix settings
// ---------------------------------------------------------------------------
const MIX = {
  kick: 0.31,
  snare: 0.35,
  clap: 0.34,
  hatC: 0.54,
  hatO: 0.44,
  tamb: 0.44,
  toms: 0.34,
  crash: 0.40,
  bass: 0.24,
  pad: 2.1,
  arp: 1.0,
  lead: 1.0,
  bell: 0.78,
  fx: 0.95,
};

const SEND = {
  snareHall: 0.12,
  clapHall: 0.3,
  clapGate: 0.2,
  hatHall: 0.08,
  tambHall: 0.1,
  tomsHall: 0.3,
  tomsGate: 0.12,
  crashHall: 0.34,
  padHall: 0.48,
  padPlate: 0.14,
  padDelay: 0.05,
  arpHall: 0.2,
  arpPlate: 0.28,
  arpDelay: 0.34,
  leadHall: 0.16,
  leadPlate: 0.3,
  leadDelay: 0.34,
  bellHall: 0.4,
  bellPlate: 0.24,
  bellDelay: 0.42,
  fxHall: 0.3,
  fxPlate: 0.1,
  hallReturn: 1.0,
  plateReturn: 0.92,
  gateReturn: 1.0,
  delayReturn: 0.9,
};

// ---------------------------------------------------------------------------
// Buffers
// ---------------------------------------------------------------------------
const mixL = new Float64Array(N), mixR = new Float64Array(N);
const hallL = new Float32Array(N), hallR = new Float32Array(N);
const plateL = new Float32Array(N), plateR = new Float32Array(N);
const gateL = new Float32Array(N), gateR = new Float32Array(N);
const delayIn = new Float32Array(N);

// ---------------------------------------------------------------------------
// Automation helpers
// ---------------------------------------------------------------------------
function applyGainCurve(bus, points) {
  const L = bus.L, R = bus.R;
  if (points.length === 1) {
    const g = points[0][1];
    for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
    return;
  }
  for (let s = 0; s < points.length - 1; s++) {
    const [ta, va] = points[s], [tb, vb] = points[s + 1];
    const i0 = s === 0 ? 0 : Math.round(ta * SR);
    const i1 = s === points.length - 2 ? N : Math.round(tb * SR);
    const a = clamp(i0, 0, N), b = clamp(i1, 0, N);
    if (b <= a) continue;
    const inv = 1 / Math.max(1, (Math.round(tb * SR) - Math.round(ta * SR)));
    const base = Math.round(ta * SR);
    // value at i=a
    const vStart = va + (vb - va) * ((a - base) * inv);
    const step = (vb - va) * inv;
    for (let i = a; i < b; i++) {
      const g = vStart + step * (i - a);
      L[i] *= g; R[i] *= g;
    }
  }
}

function applySidechain(bus, duck, points) {
  const L = bus.L, R = bus.R;
  for (let s = 0; s < points.length - 1; s++) {
    const [ta, va] = points[s], [tb, vb] = points[s + 1];
    const base = Math.round(ta * SR), baseB = Math.round(tb * SR);
    const i0 = s === 0 ? 0 : base;
    const i1 = s === points.length - 2 ? N : baseB;
    const a = clamp(i0, 0, N), b = clamp(i1, 0, N);
    if (b <= a) continue;
    const inv = 1 / Math.max(1, baseB - base);
    const vStart = va + (vb - va) * ((a - base) * inv);
    const step = (vb - va) * inv;
    for (let i = a; i < b; i++) {
      const d = vStart + step * (i - a);
      const g = 1 - duck[i] * d;
      L[i] *= g; R[i] *= g;
    }
  }
}

function addScaled(dL, dR, sL, sR, gain = 1) {
  if (gain === 1) {
    for (let i = 0; i < N; i++) { dL[i] += sL[i]; dR[i] += sR[i]; }
  } else {
    for (let i = 0; i < N; i++) { dL[i] += sL[i] * gain; dR[i] += sR[i] * gain; }
  }
}

function addSendCurve(sL, sR, srcL, srcR, points) {
  if (points.length === 1) {
    const g = points[0][1];
    for (let i = 0; i < N; i++) { sL[i] += srcL[i] * g; sR[i] += srcR[i] * g; }
    return;
  }
  for (let s = 0; s < points.length - 1; s++) {
    const [ta, va] = points[s], [tb, vb] = points[s + 1];
    const base = Math.round(ta * SR), baseB = Math.round(tb * SR);
    const i0 = s === 0 ? 0 : base;
    const i1 = s === points.length - 2 ? N : baseB;
    const a = clamp(i0, 0, N), b = clamp(i1, 0, N);
    if (b <= a) continue;
    const inv = 1 / Math.max(1, baseB - base);
    const vStart = va + (vb - va) * ((a - base) * inv);
    const step = (vb - va) * inv;
    for (let i = a; i < b; i++) {
      const g = vStart + step * (i - a);
      sL[i] += srcL[i] * g; sR[i] += srcR[i] * g;
    }
  }
}

function addDelayCurve(srcL, srcR, points) {
  if (points.length === 1) {
    const g = 0.5 * points[0][1];
    for (let i = 0; i < N; i++) delayIn[i] += (srcL[i] + srcR[i]) * g;
    return;
  }
  for (let s = 0; s < points.length - 1; s++) {
    const [ta, va] = points[s], [tb, vb] = points[s + 1];
    const base = Math.round(ta * SR), baseB = Math.round(tb * SR);
    const i0 = s === 0 ? 0 : base;
    const i1 = s === points.length - 2 ? N : baseB;
    const a = clamp(i0, 0, N), b = clamp(i1, 0, N);
    if (b <= a) continue;
    const inv = 1 / Math.max(1, baseB - base);
    const vStart = va + (vb - va) * ((a - base) * inv);
    const step = (vb - va) * inv;
    for (let i = a; i < b; i++) {
      const g = 0.5 * (vStart + step * (i - a));
      delayIn[i] += (srcL[i] + srcR[i]) * g;
    }
  }
}

// section loudness stats (debug)
const stemStats = [];
function recordStem(name, L, R) {
  if (STEMS) {
    fs.mkdirSync('/tmp/stems', { recursive: true });
    writeWav16('/tmp/stems/' + name + '.wav', L, R, 777);
  }
  if (!DEBUG) return;
  const row = { name };
  for (const [sn, t0, t1] of SECTION_TIMES) {
    const a = Math.round(t0 * SR), b = Math.min(N, Math.round(t1 * SR));
    let s = 0, pk = 0;
    for (let i = a; i < b; i++) {
      const l = L[i], r = R[i];
      s += l * l + r * r;
      const al = Math.abs(l), ar = Math.abs(r);
      if (al > pk) pk = al; if (ar > pk) pk = ar;
    }
    const rms = Math.sqrt(s / Math.max(1, 2 * (b - a)));
    row[sn] = linToDb(rms);
    row[sn + '_pk'] = linToDb(pk);
  }
  stemStats.push(row);
}

function printStemTable() {
  if (!DEBUG) return;
  const names = SECTION_TIMES.map(s => s[0]);
  console.log('\n--- Stem RMS (dBFS) by section (pre-master, post-gain/FX) ---');
  console.log(['stem'.padEnd(10), ...names.map(n => n.padStart(9))].join(' '));
  for (const row of stemStats) {
    console.log([row.name.padEnd(10), ...names.map(n => row[n].toFixed(1).padStart(9))].join(' '));
  }
  console.log('\n--- Stem peaks (dBFS) in Verse1 / Chorus1a / Chorus2 / Finale ---');
  const pkCols = ['Verse1', 'Chorus1a', 'Chorus2', 'Finale'];
  console.log(['stem'.padEnd(10), ...pkCols.map(n => (n + ' pk').padStart(13))].join(' '));
  for (const row of stemStats) {
    console.log([row.name.padEnd(10), ...pkCols.map(n => row[n + '_pk'].toFixed(1).padStart(13))].join(' '));
  }
  console.log('');
}

// ---------------------------------------------------------------------------
// Score & sidechain
// ---------------------------------------------------------------------------
log('building score');
const score = C.buildScore();
log(`events: kick ${score.kicks.length}, snare ${score.snares.length}, clap ${score.claps.length}, hats ${score.hatsC.length}+${score.hatsO.length}, tamb ${score.tamb.length}, toms ${score.toms.length}, crash ${score.crashes.length}, bass ${score.bass.length}, pad ${score.pad.length}, arp ${score.arp.length}, lead ${score.lead.length}, bell ${score.bell.length}, fx ${score.fx.length}`);

// Sidechain envelope from kick events
const duck = new Float32Array(N);
{
  const att = Math.round(0.004 * SR), hold = Math.round(0.018 * SR);
  const tau = 0.115 * SR;
  const len = Math.round(0.62 * SR);
  for (const ev of score.kicks) {
    const s0 = Math.round(ev.t * SR);
    const strength = clamp(ev.vel / 0.9, 0.35, 1.0);
    for (let i = 0; i < len; i++) {
      const idx = s0 + i;
      if (idx >= N) break;
      if (idx < 0) continue;
      let v;
      if (i < att) v = 0.5 - 0.5 * Math.cos(Math.PI * i / att);
      else if (i < att + hold) v = 1;
      else v = Math.exp(-(i - att - hold) / tau);
      v *= strength;
      if (v > duck[idx]) duck[idx] = v;
    }
  }
}

// ---------------------------------------------------------------------------
// Render & mix instruments one at a time
// ---------------------------------------------------------------------------
function renderBus(name, fn) {
  const t = Date.now();
  const bus = fn();
  if (DEBUG) log(`rendered ${name} in ${((Date.now() - t) / 1000).toFixed(1)}s`);
  return bus;
}

// ---- KICK ----
{
  const bus = renderBus('kick', () => synthKick(score.kicks, N));
  bqApply(bus.L, 'hp', 26, 0.7); bqApply(bus.R, 'hp', 26, 0.7);
  applyGainCurve(bus, mulPts(MIX.kick, [[0, 0.95], [T(33), 1.0], [T(57), 1.03], [END_TIME, 1.03]]));
  recordStem('kick', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
}

// ---- SNARE ----
{
  const bus = renderBus('snare', () => synthSnare(score.snares, N));
  const gcurve = [[0, 1.0], [T(9), 1.0], [T(25), 1.02], [T(33), 1.0], [T(57), 1.04], [END_TIME, 1.04]];
  applyGainCurve(bus, mulPts(MIX.snare, gcurve));
  recordStem('snare', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.snareHall], [END_TIME, SEND.snareHall]]);
  const gateCurve = [
    [0, 0.0],
    [T(9) - 0.02, 0.0], [T(9), 0.4],
    [T(25) - 0.02, 0.4], [T(25), 0.44],
    [T(31) - 0.04, 0.44], [T(31), 0.19],
    [T(33) - 0.02, 0.19], [T(33), 0.72],
    [T(49) - 0.03, 0.72], [T(49), 0.0],
    [T(53) - 0.02, 0.0], [T(53), 0.34],
    [T(55) - 0.03, 0.34], [T(55), 0.2],
    [T(57) - 0.02, 0.2], [T(57), 0.78],
    [T(65) - 0.02, 0.78], [T(65), 0.7],
    [END_TIME, 0.7],
  ];
  addSendCurve(gateL, gateR, bus.L, bus.R, gateCurve);
}

// ---- CLAP ----
{
  const bus = renderBus('clap', () => synthClap(score.claps, N));
  bqApply(bus.L, 'hp', 250, 0.7); bqApply(bus.R, 'hp', 250, 0.7);
  applyGainCurve(bus, mulPts(MIX.clap, [[0, 1.0], [T(33), 1.0], [T(57), 1.06], [END_TIME, 1.06]]));
  recordStem('clap', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.clapHall], [END_TIME, SEND.clapHall]]);
  addSendCurve(gateL, gateR, bus.L, bus.R, [[0, SEND.clapGate], [END_TIME, SEND.clapGate]]);
}

// ---- HATS closed ----
{
  const bus = renderBus('hatsC', () => synthHat(score.hatsC, N, { open: false, seed: 4411 }));
  bqApply(bus.L, 'hp', 500, 0.7); bqApply(bus.R, 'hp', 500, 0.7);
  applyGainCurve(bus, mulPts(MIX.hatC, [[0, 1.0], [T(33), 1.04], [T(57), 1.08], [END_TIME, 1.08]]));
  recordStem('hatsC', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.hatHall], [END_TIME, SEND.hatHall]]);
}

// ---- HATS open ----
{
  const bus = renderBus('hatsO', () => synthHat(score.hatsO, N, { open: true, seed: 4412 }));
  bqApply(bus.L, 'hp', 450, 0.7); bqApply(bus.R, 'hp', 450, 0.7);
  applyGainCurve(bus, mulPts(MIX.hatO, [[0, 1.0], [T(33), 1.03], [T(57), 1.08], [END_TIME, 1.08]]));
  recordStem('hatsO', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.hatHall], [END_TIME, SEND.hatHall]]);
}

// ---- TAMBOURINE ----
{
  const bus = renderBus('tamb', () => synthTamb(score.tamb, N));
  bqApply(bus.L, 'hp', 600, 0.7); bqApply(bus.R, 'hp', 600, 0.7);
  applyGainCurve(bus, mulPts(MIX.tamb, [[0, 1.0], [T(57), 1.05], [END_TIME, 1.05]]));
  recordStem('tamb', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.tambHall], [END_TIME, SEND.tambHall]]);
}

// ---- TOMS ----
{
  const bus = renderBus('toms', () => synthToms(score.toms, N));
  bqApply(bus.L, 'hp', 50, 0.7); bqApply(bus.R, 'hp', 50, 0.7);
  applyGainCurve(bus, mulPts(MIX.toms, [[0, 1.0], [T(57), 1.05], [END_TIME, 1.05]]));
  recordStem('toms', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.tomsHall], [END_TIME, SEND.tomsHall]]);
  addSendCurve(gateL, gateR, bus.L, bus.R, [[0, SEND.tomsGate], [END_TIME, SEND.tomsGate]]);
}

// ---- CRASH ----
{
  const bus = renderBus('crash', () => synthCrash(score.crashes, N));
  bqApply(bus.L, 'hp', 300, 0.7); bqApply(bus.R, 'hp', 300, 0.7);
  applyGainCurve(bus, mulPts(MIX.crash, [[0, 1.0], [T(57), 1.05], [END_TIME, 1.05]]));
  recordStem('crash', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.crashHall], [END_TIME, SEND.crashHall]]);
}

// ---- FX ----
{
  const bus = renderBus('fx', () => synthFX(score.fx, N));
  bqApply(bus.L, 'hp', 90, 0.7); bqApply(bus.R, 'hp', 90, 0.7);
  applyGainCurve(bus, mulPts(MIX.fx, [[0, 1.0], [T(49) - 0.03, 1.0], [T(49), 0.92], [T(55), 0.86], [T(56.97), 0.88], [T(57), 1.05], [T(65) - 0.03, 1.05], [T(65), 1.0], [END_TIME, 1.0]]));
  recordStem('fx', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.fxHall], [END_TIME, SEND.fxHall]]);
  addSendCurve(plateL, plateR, bus.L, bus.R, [[0, SEND.fxPlate], [END_TIME, SEND.fxPlate]]);
}

// ---- BASS ----
{
  const bus = renderBus('bass', () => synthBass(score.bass, N));
  bqApply(bus.L, 'hp', 30, 0.7); bqApply(bus.R, 'hp', 30, 0.7);
  bqApply(bus.L, 'lp', 3400, 0.7); bqApply(bus.R, 'lp', 3400, 0.7);
  bqApply(bus.L, 'peak', 95, 1.0, 1.5); bqApply(bus.R, 'peak', 95, 1.0, 1.5);
  applyGainCurve(bus, mulPts(MIX.bass, [[0, 0.92], [T(9), 0.96], [T(25), 1.0], [T(49) - 0.03, 1.0], [T(49), 0.72], [T(53), 0.8], [T(55), 0.82], [T(56.97), 0.86], [T(57), 1.05], [END_TIME, 1.05]]));
  applySidechain(bus, duck, [
    [0, 0.28], [T(5), 0.42], [T(9), 0.46], [T(25), 0.5], [T(33), 0.55],
    [T(49), 0.35], [T(53), 0.44], [T(57), 0.58], [T(65), 0.42], [T(65) + 2.2, 0.0], [END_TIME, 0.0],
  ]);
  recordStem('bass', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
}

// ---- PAD ----
{
  const bus = renderBus('pad', () => synthPad(score.pad, N));
  // chorus for movement
  const ch = chorus(bus.L, bus.R, { baseMs: 15, depthMs: 3.2, rate1: 0.29, rate2: 0.21, mix: 0.55 });
  bus.L = ch.L; bus.R = ch.R;
  bqApply(bus.L, 'hp', 150, 0.7); bqApply(bus.R, 'hp', 150, 0.7);
  bqApply(bus.L, 'highshelf', 3200, 0.7, 1.5); bqApply(bus.R, 'highshelf', 3200, 0.7, 1.5);
  applyGainCurve(bus, mulPts(MIX.pad, [
    [0, 1.0], [T(5), 1.0], [T(9), 1.0], [T(25), 1.02], [T(33), 1.05],
    [T(49) - 0.03, 1.05], [T(49), 0.78], [T(53), 0.8], [T(55), 0.82], [T(56.97), 0.85], [T(57), 1.08], [T(65), 1.06], [END_TIME, 1.0],
  ]));
  applySidechain(bus, duck, [
    [0, 0.12], [T(5), 0.2], [T(9), 0.22], [T(25), 0.3], [T(33), 0.42], [T(41), 0.45],
    [T(49), 0.14], [T(53), 0.2], [T(55), 0.3], [T(57), 0.47], [T(65), 0.36],
    [T(65) + 2.2, 0.0], [END_TIME, 0.0],
  ]);
  recordStem('pad', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [
    [0, 0.46], [T(9), 0.4], [T(33), 0.36], [T(49), 0.54], [T(53), 0.44], [T(57), 0.38], [T(65), 0.5], [END_TIME, 0.52],
  ]);
  addSendCurve(plateL, plateR, bus.L, bus.R, [[0, SEND.padPlate], [END_TIME, SEND.padPlate]]);
  addDelayCurve(bus.L, bus.R, [[0, 0.05], [T(49), 0.08], [T(57), 0.03], [END_TIME, 0.05]]);
}

// ---- ARP ----
{
  const bus = renderBus('arp', () => synthArp(score.arp, N));
  const ach = chorus(bus.L, bus.R, { baseMs: 11, depthMs: 2.2, rate1: 0.41, rate2: 0.29, mix: 0.28 });
  bus.L = ach.L; bus.R = ach.R;
  bqApply(bus.L, 'hp', 260, 0.7); bqApply(bus.R, 'hp', 260, 0.7);
  applyGainCurve(bus, mulPts(MIX.arp, [
    [0, 0.9], [T(5), 0.95], [T(9), 0.98], [T(25), 1.0], [T(33), 1.04],
    [T(49) - 0.03, 1.04], [T(49), 0.86], [T(53), 0.88], [T(55), 0.9], [T(56.97), 0.94], [T(57), 1.08], [T(65), 1.02], [END_TIME, 1.02],
  ]));
  applySidechain(bus, duck, [
    [0, 0.04], [T(9), 0.1], [T(25), 0.18], [T(33), 0.26], [T(41), 0.3],
    [T(49), 0.06], [T(57), 0.32], [T(65), 0.0], [END_TIME, 0.0],
  ]);
  recordStem('arp', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.arpHall], [END_TIME, SEND.arpHall]]);
  addSendCurve(plateL, plateR, bus.L, bus.R, [[0, SEND.arpPlate], [END_TIME, SEND.arpPlate]]);
  addDelayCurve(bus.L, bus.R, [
    [0, 0.38], [T(9), 0.3], [T(33), 0.28], [T(49), 0.4], [T(57), 0.27], [T(65), 0.36], [END_TIME, 0.36],
  ]);
}

// ---- LEAD ----
{
  const bus = renderBus('lead', () => synthLead(score.lead, N));
  bqApply(bus.L, 'hp', 220, 0.7); bqApply(bus.R, 'hp', 220, 0.7);
  applyGainCurve(bus, mulPts(MIX.lead, [
    [0, 1.0], [T(25), 0.9], [T(29), 0.95], [T(33), 1.0], [T(41), 1.04], [T(57), 1.07], [T(65), 1.0], [END_TIME, 1.0],
  ]));
  recordStem('lead', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.leadHall], [END_TIME, SEND.leadHall]]);
  addSendCurve(plateL, plateR, bus.L, bus.R, [[0, SEND.leadPlate], [END_TIME, SEND.leadPlate]]);
  addDelayCurve(bus.L, bus.R, [[0, SEND.leadDelay], [END_TIME, SEND.leadDelay]]);
}

// ---- BELL ----
{
  const bus = renderBus('bell', () => synthBell(score.bell, N));
  bqApply(bus.L, 'hp', 320, 0.7); bqApply(bus.R, 'hp', 320, 0.7);
  bqApply(bus.L, 'lp', 7200, 0.7); bqApply(bus.R, 'lp', 7200, 0.7);
  applyGainCurve(bus, mulPts(MIX.bell, [
    [0, 0.88], [T(9), 0.95], [T(17), 1.0], [T(25), 1.0], [T(49) - 0.03, 1.0], [T(49), 0.86], [T(53), 0.9], [T(55), 0.92], [T(56.97), 0.95], [T(57), 1.0], [T(65), 0.98], [END_TIME, 0.98],
  ]));
  recordStem('bell', bus.L, bus.R);
  addScaled(mixL, mixR, bus.L, bus.R, 1);
  addSendCurve(hallL, hallR, bus.L, bus.R, [[0, SEND.bellHall], [END_TIME, SEND.bellHall]]);
  addSendCurve(plateL, plateR, bus.L, bus.R, [[0, SEND.bellPlate], [END_TIME, SEND.bellPlate]]);
  addDelayCurve(bus.L, bus.R, [[0, SEND.bellDelay], [END_TIME, SEND.bellDelay]]);
}

printStemTable();

// ---------------------------------------------------------------------------
// Reverb & delay returns
// ---------------------------------------------------------------------------
log('convolving reverbs');
const hallIR = makeNoiseIR({
  seed: 424242, seconds: 3.4, predelay: 0.028, tauLow: 0.66, tauMid: 0.44, tauHigh: 0.17,
  hp: 150, lp: 8200, lowFrac: 0.34, midFrac: 0.5, highFrac: 0.16, attack: 0.014, earlyLevel: 0.32, decayShape: 1.08,
});
const plateIR = makeNoiseIR({
  seed: 515151, seconds: 2.3, predelay: 0.032, tauLow: 0.42, tauMid: 0.30, tauHigh: 0.16,
  hp: 260, lp: 9000, lowFrac: 0.22, midFrac: 0.58, highFrac: 0.20, attack: 0.007, earlyLevel: 0.22,
});
const gateIR = makeGatedIR(616161);

const hall = convolveStereoIR(hallL, hallR, hallIR.L, hallIR.R);
const plate = convolveStereoIR(plateL, plateR, plateIR.L, plateIR.R);
const gate = convolveStereoIR(gateL, gateR, gateIR.L, gateIR.R);
log('convolution done');
// free send buffers no longer needed
hallL.fill(0); hallR.fill(0); plateL.fill(0); plateR.fill(0); gateL.fill(0); gateR.fill(0);

const delaySamples = Math.round(0.75 * BEAT * SR);
const del = pingPongDelay(delayIn, delaySamples, 0.42, 3600, 220);

if (DEBUG) {
  // wet/dry energy check
  const rms = (L, R) => {
    let s = 0; for (let i = 0; i < N; i++) s += L[i] * L[i] + R[i] * R[i];
    return linToDb(Math.sqrt(s / (2 * N)));
  };
  log('wet RMS dBFS: hall', rms(hall.L, hall.R).toFixed(1), 'plate', rms(plate.L, plate.R).toFixed(1), 'gate', rms(gate.L, gate.R).toFixed(1), 'delay', rms(del.L, del.R).toFixed(1));
  log('dry mix RMS dBFS:', rms(mixL, mixR).toFixed(1));
}

addScaled(mixL, mixR, hall.L, hall.R, SEND.hallReturn);
addScaled(mixL, mixR, plate.L, plate.R, SEND.plateReturn);
addScaled(mixL, mixR, gate.L, gate.R, SEND.gateReturn);
addScaled(mixL, mixR, del.L, del.R, SEND.delayReturn);

// ---------------------------------------------------------------------------
// Master bus processing
// ---------------------------------------------------------------------------
log('mastering');
// side signal: high-pass the stereo side below ~120 Hz to keep the low end mono and tight
{
  let s1 = 0, s2 = 0;
  // one-pole? use biquad HP on side
  const hp = new Biquad('hp', 120, 0.7);
  for (let i = 0; i < N; i++) {
    const m = (mixL[i] + mixR[i]) * 0.5;
    let s = (mixL[i] - mixR[i]) * 0.5;
    s = hp.process(s);
    mixL[i] = m + s;
    mixR[i] = m - s;
  }
}
// master tone: DC/sub HP, gentle low-mid cleanup, touch of air
bqApply(mixL, 'hp', 26, 0.7); bqApply(mixR, 'hp', 26, 0.7);
bqApply(mixL, 'peak', 280, 0.9, -1.2); bqApply(mixR, 'peak', 280, 0.9, -1.2);
bqApply(mixL, 'peak', 3200, 0.8, 0.8); bqApply(mixR, 'peak', 3200, 0.8, 0.8);
bqApply(mixL, 'peak', 5200, 0.7, 0.8); bqApply(mixR, 'peak', 5200, 0.7, 0.8);
bqApply(mixL, 'highshelf', 9000, 0.7, 1.8); bqApply(mixR, 'highshelf', 9000, 0.7, 1.8);

// gentle glue saturation (soft, symmetric)
{
  const drive = 1.0;
  const norm = Math.tanh(drive);
  for (let i = 0; i < N; i++) {
    mixL[i] = Math.tanh(mixL[i] * drive) / norm;
    mixR[i] = Math.tanh(mixR[i] * drive) / norm;
  }
}

// safety edge fades: tiny fade-in (2 ms) and a final silence fade over the last 0.35 s
{
  const fi = Math.round(0.002 * SR);
  for (let i = 0; i < fi; i++) { const g = i / fi; mixL[i] *= g; mixR[i] *= g; }
  const fo = Math.round(0.35 * SR);
  for (let i = 0; i < fo; i++) {
    const g = 0.5 - 0.5 * Math.cos(Math.PI * i / fo);
    mixL[N - 1 - i] *= g; mixR[N - 1 - i] *= g;
  }
}

const TARGET_LUFS = -12.5;
const CEILING_DB = -2.0;
const CEIL = dbToLin(CEILING_DB);

// estimate initial gain
const preLufs = integratedLoudness(mixL, mixR);
log('pre-master integrated loudness (gain 1):', preLufs.toFixed(2), 'LUFS');
let gain = Math.pow(10, (TARGET_LUFS - preLufs) / 20);
let finalL = null, finalR = null, finalLoud = 0, maxGR = 0;
for (let iter = 0; iter < 6; iter++) {
  const wl = new Float64Array(N), wr = new Float64Array(N);
  for (let i = 0; i < N; i++) { wl[i] = mixL[i] * gain; wr[i] = mixR[i] * gain; }
  const info = limiter(wl, wr, CEIL, 5, 140);
  const loud = integratedLoudness(wl, wr);
  finalL = wl; finalR = wr; finalLoud = loud; maxGR = info.maxGR;
  const diff = TARGET_LUFS - loud;
  if (DEBUG) log(`master iter ${iter}: gain ${(20 * Math.log10(gain)).toFixed(2)} dB, loudness ${loud.toFixed(2)} LUFS, maxGR ${linToDb(1 - info.maxGR).toFixed(2)} dB`);
  if (Math.abs(diff) < 0.02) break;
  gain *= Math.pow(10, diff / 20);
}

// Master section stats
{
  let pk = 0, sAll = 0;
  for (let i = 0; i < N; i++) {
    pk = Math.max(pk, Math.abs(finalL[i]), Math.abs(finalR[i]));
    sAll += finalL[i] * finalL[i] + finalR[i] * finalR[i];
  }
  log(`master: integrated ${finalLoud.toFixed(2)} LUFS, sample peak ${linToDb(pk).toFixed(2)} dBFS, total RMS ${linToDb(Math.sqrt(sAll / (2 * N))).toFixed(2)} dBFS, max limiter GR ${linToDb(1 - maxGR).toFixed(2)} dB`);
  for (const [sn, t0, t1] of SECTION_TIMES) {
    const a = Math.round(t0 * SR), b = Math.min(N, Math.round(t1 * SR));
    let s = 0, p = 0;
    for (let i = a; i < b; i++) {
      s += finalL[i] * finalL[i] + finalR[i] * finalR[i];
      p = Math.max(p, Math.abs(finalL[i]), Math.abs(finalR[i]));
    }
    log(`  ${sn.padEnd(10)} RMS ${linToDb(Math.sqrt(s / (2 * (b - a)))).toFixed(1)} dBFS  peak ${linToDb(p).toFixed(1)} dBFS`);
  }
}

const outPath = path.join(__dirname, '..', 'song.wav');
const wav = writeWav16(outPath, finalL, finalR, 20261218);
log(`wrote ${outPath}: ${(fs.statSync(outPath).size / 1e6).toFixed(1)} MB, ${(N / SR).toFixed(2)} s, int16 peak ${wav.peakDb.toFixed(2)} dBFS`);
