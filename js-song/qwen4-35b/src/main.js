'use strict';

import { writeFileSync } from 'node:fs';
import { SR, Biquad, PingPongDelay, rngFrom } from './dsp.js';
import {
  makeCtx,
  makeMainReverb,
  playKick,
  playSnare,
  playClap,
  playHat,
  playShaker,
  playTom,
  playCrash,
  playRiser,
  playImpact,
  playBass,
  playArp,
  playLead,
  playPadChord,
  playSubDrop,
} from './voices.js';
import { BPM, BEATS_PER_BAR, TAIL_SEC, SONG_SEC, buildEvents } from './song.js';
import { measureLUFS, measurePeak } from './meter.js';

const BEAT_SEC = 60 / BPM;
const TOTAL_LEN = Math.round((SONG_SEC + TAIL_SEC) * SR);
const TARGET_LUFS = -12.8;
const CEILING = 0.84;
const MASTER_OPTS = {
  hpHz: 30,
  thresh: 0.35,
  ratio: 2.5,
  atk: 0.02,
  rel: 0.3,
  ceiling: CEILING,
  look: 64,
  limRel: 0.2,
};

function buildDuck(kickTimes) {
  const duck = new Float32Array(TOTAL_LEN).fill(1);
  const floor = 0.42;
  const atkSamples = Math.round(0.004 * SR);
  const tau = 0.14;
  for (const kb of kickTimes) {
    const start = Math.round(kb * BEAT_SEC * SR);
    if (start < 0 || start >= TOTAL_LEN) continue;
    for (let i = start; i < TOTAL_LEN; i++) {
      const t = (i - start) / SR;
      let v;
      if (t < atkSamples / SR) v = 1 - (1 - floor) * (t / (atkSamples / SR));
      else v = floor + (1 - floor) * (1 - Math.exp(-(t - atkSamples / SR) / tau));
      if (v < duck[i]) duck[i] = v;
      if (t > 1.0 && v > 0.995) break;
    }
  }
  return duck;
}

function makeCompressor(threshLin, ratio, atkSec, relSec) {
  const atkC = Math.exp(-1 / (atkSec * SR));
  const relC = Math.exp(-1 / (relSec * SR));
  const smoothC = Math.exp(-1 / (0.02 * SR));
  let env = 0;
  let gr = 1;
  return function (x) {
    const a = Math.abs(x);
    const c = a > env ? atkC : relC;
    env = c * env + (1 - c) * a;
    const db = 20 * Math.log10(env / threshLin + 1e-12);
    let target = 1;
    if (db > 0) target = Math.pow(10, (-db * (1 - 1 / ratio)) / 20);
    gr = smoothC * gr + (1 - smoothC) * target;
    return x * gr;
  };
}

function makeLimiter(ceiling, look, releaseSec) {
  const size = look + 1;
  const ring = new Float32Array(size);
  let w = 0;
  let gr = 1;
  const relC = Math.exp(-1 / (releaseSec * SR));
  let totalGr = 0;
  let count = 0;
  const fn = function (x) {
    ring[w] = x;
    let mx = 0;
    for (let i = 0; i < size; i++) {
      const a = ring[i] < 0 ? -ring[i] : ring[i];
      if (a > mx) mx = a;
    }
    w = w + 1 === size ? 0 : w + 1;
    let target = mx > ceiling ? ceiling / mx : 1;
    if (target < gr) gr = target;
    else gr = relC * gr + (1 - relC) * target;
    totalGr += gr;
    count++;
    return ring[w] * gr;
  };
  fn.stats = function () {
    return count > 0 ? totalGr / count : 1;
  };
  return fn;
}

function softClip(x, knee) {
  const ax = Math.abs(x);
  if (ax <= knee) return x;
  const over = ax - knee;
  const comp = knee + (1 - knee) * Math.tanh(over / (1 - knee));
  return x < 0 ? -comp : comp;
}

export function masterize(mixL, mixR, gainLin, opts) {
  const o = opts || {};
  const n = mixL.length;
  const hpL = new Biquad();
  hpL.hp(o.hpHz || 30, 0.707);
  const shL = new Biquad();
  shL.highShelf(11500, 0.7, -2.6);
  const hpR = new Biquad();
  hpR.hp(o.hpHz || 30, 0.707);
  const shR = new Biquad();
  shR.highShelf(11500, 0.7, -2.6);
  const compL = makeCompressor(o.thresh, o.ratio, o.atk, o.rel);
  const compR = makeCompressor(o.thresh, o.ratio, o.atk, o.rel);
  const limL = makeLimiter(o.ceiling, o.look, o.limRel);
  const limR = makeLimiter(o.ceiling, o.look, o.limRel);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let l = shL.run(hpL.run(mixL[i]));
    let r = shR.run(hpR.run(mixR[i]));
    l = compL(l) * gainLin;
    r = compR(r) * gainLin;
    outL[i] = softClip(limL(l), 0.97);
    outR[i] = softClip(limR(r), 0.97);
  }
  return [outL, outR, limL.stats(), limR.stats()];
}

function writeWav(path, L, R, sr) {
  const n = L.length;
  const dataSize = n * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  let o = 44;
  const dither = rngFrom(0xa11ce);
  for (let i = 0; i < n; i++) {
    let l = L[i] * 32768 + (dither() + dither() - 1);
    let r = R[i] * 32768 + (dither() + dither() - 1);
    l = l < -32768 ? -32768 : l > 32767 ? 32767 : Math.round(l);
    r = r < -32768 ? -32768 : r > 32767 ? 32767 : Math.round(r);
    buf.writeInt16LE(l, o);
    buf.writeInt16LE(r, o + 2);
    o += 4;
  }
  writeFileSync(path, buf);
}

export function renderAll() {
  const rng = rngFrom(0xc0ffee);
  const { events, kickTimes } = buildEvents(rng);
  const ctx = makeCtx(TOTAL_LEN);
  ctx.rng = rngFrom(0x51de);
  const noise = new Float32Array(TOTAL_LEN + SR);
  const nr = rngFrom(0xb33f);
  for (let i = 0; i < noise.length; i++) noise[i] = nr() * 2 - 1;
  ctx.noise = noise;
  ctx.duck = buildDuck(kickTimes);

  for (const e of events) {
    const t = e.t * BEAT_SEC;
    switch (e.inst) {
      case 'kick': playKick(ctx, t, e.vel); break;
      case 'snare': playSnare(ctx, t, e.vel, e.bright); break;
      case 'clap': playClap(ctx, t, e.vel); break;
      case 'hat': playHat(ctx, t, e.vel, e.open); break;
      case 'shaker': playShaker(ctx, t, e.vel); break;
      case 'tom': playTom(ctx, t, e.vel, e.hz); break;
      case 'crash': playCrash(ctx, t, e.vel); break;
      case 'riser': playRiser(ctx, t, e.durBeats * BEAT_SEC, e.vel); break;
      case 'impact': playImpact(ctx, t, e.vel); break;
      case 'subdrop': playSubDrop(ctx, t, e.vel); break;
      case 'bass': playBass(ctx, t, e.dur * BEAT_SEC, e.midi, e.vel); break;
      case 'arp': playArp(ctx, t, e.dur * BEAT_SEC, e.midi, e.vel); break;
      case 'lead': playLead(ctx, t, e.dur * BEAT_SEC, e.midi, e.vel); break;
      case 'leadHi': playLead(ctx, t, e.dur * BEAT_SEC, e.midi, e.vel); break;
      case 'pad': playPadChord(ctx, t, e.dur * BEAT_SEC, e.notes, e.vel); break;
      default: throw new Error('unknown inst ' + e.inst);
    }
  }

  const rvA = makeMainReverb(0);
  const rvB = makeMainReverb(1);
  for (let i = 0; i < TOTAL_LEN; i++) {
    ctx.mixL[i] += rvA.run(ctx.revL[i]) * 0.5;
    ctx.mixR[i] += rvB.run(ctx.revR[i]) * 0.5;
  }

  const ping = new PingPongDelay(0.75 * BEAT_SEC, 0.4, 4200, 1);
  for (let i = 0; i < TOTAL_LEN; i++) {
    const r = ping.run(ctx.dlyL[i]);
    ctx.mixL[i] += r[0] * 0.42;
    ctx.mixR[i] += r[1] * 0.42;
  }

  return { ctx, events };
}

function main() {
  const t0 = Date.now();
  const { ctx } = renderAll();
  let lo = -30;
  let hi = 45;
  let best = null;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    const res = masterize(ctx.mixL, ctx.mixR, Math.pow(10, mid / 20), MASTER_OPTS);
    const lufs = measureLUFS(res[0], res[1], SR);
    if (!best || Math.abs(lufs - TARGET_LUFS) < Math.abs(best.lufs - TARGET_LUFS)) {
      best = { gain: mid, lufs, l: res[0], r: res[1] };
    }
    if (lufs < TARGET_LUFS) lo = mid;
    else hi = mid;
  }
  const peak = measurePeak(best.l, best.r);
  writeWav('song.wav', best.l, best.r, SR);
  const peakDb = 20 * Math.log10(peak);
  const dur = TOTAL_LEN / SR;
  const mm = Math.floor(dur / 60);
  const ss = (dur - mm * 60).toFixed(2).padStart(5, '0');
  console.log('song.wav');
  console.log('  duration    ' + mm + ':' + ss + '  (' + TOTAL_LEN + ' samples)');
  console.log('  format      44100 Hz, stereo, 16-bit PCM');
  console.log('  peak        ' + peakDb.toFixed(2) + ' dBFS');
  console.log('  loudness    ' + best.lufs.toFixed(2) + ' LUFS integrated');
  console.log('  master gain ' + best.gain.toFixed(2) + ' dB');
  console.log('  build time  ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}

const isMain = process.argv[1] && /main\.js$/.test(process.argv[1]);
if (isMain) main();
