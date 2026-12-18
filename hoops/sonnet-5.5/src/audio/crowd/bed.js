// Crowd ambience, synthesised offline in plain JS (no samples): a "murmur" loop of many overlapping noisy syllables
// and a "roar" loop (denser, brighter, open vowels), plus an applause buffer. Loops are crossfaded to be seamless.
import { rng } from '../core/util.js';

// RBJ band-pass biquad coefficients (constant 0 dB peak gain)
function bp(f, q, sr, out) {
  const w = (2 * Math.PI * f) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  out[0] = al / a0; out[1] = 0; out[2] = -al / a0; out[3] = (-2 * Math.cos(w)) / a0; out[4] = (1 - al) / a0;
}

/**
 * One channel of babble. Each "talker" is noise (+ a little buzz) shaped by two sliding formant band-passes, gated by
 * random syllable envelopes.
 */
function* babble(sr, secs, seed, talkers, o) {
  const r = rng(seed);
  const n = Math.floor(sr * secs);
  const out = new Float32Array(n);
  const c1 = new Float64Array(5), c2 = new Float64Array(5);
  for (let k = 0; k < talkers; k++) {
    let x1a = 0, x2a = 0, y1a = 0, y2a = 0, x1b = 0, x2b = 0, y1b = 0, y2b = 0;
    const f0 = 85 + r() * 170;
    let ph = r();
    let t = -r() * 0.3; // syllable clock (s)
    let dur = 0.2, amp = 0, gap = 0, F1a = 500, F2a = 1400, F1b = 500, F2b = 1400, start = 0;
    let nextSyl = 0;
    for (let i = 0; i < n; i++) {
      if (i >= nextSyl) {
        start = i;
        dur = (o.sylMin + r() * (o.sylMax - o.sylMin)) * sr;
        gap = r() < o.gapProb ? r() * o.gapMax * sr : 0;
        amp = 0.35 + r() * 0.65;
        F1a = F1b; F2a = F2b;
        F1b = o.f1[0] + r() * (o.f1[1] - o.f1[0]);
        F2b = o.f2[0] + r() * (o.f2[1] - o.f2[0]);
        nextSyl = i + dur + gap;
      }
      const u = (i - start) / dur;
      let env = 0;
      if (u < 1) env = Math.sin(Math.PI * u); // half-sine syllable
      env = env * env * amp;
      if ((i & 31) === 0) {
        const s = Math.min(1, Math.max(0, u));
        bp(F1a + (F1b - F1a) * s, o.q, sr, c1);
        bp(F2a + (F2b - F2a) * s, o.q * 1.3, sr, c2);
      }
      ph += f0 / sr; if (ph >= 1) ph -= 1;
      const buzz = (ph < 0.1 ? 1 : 0) - 0.1;
      const x = (r() * 2 - 1) * (1 - o.buzz) + buzz * o.buzz * 2.2;
      const ya = c1[0] * x + c1[1] * x1a + c1[2] * x2a - c1[3] * y1a - c1[4] * y2a; x2a = x1a; x1a = x; y2a = y1a; y1a = ya;
      const yb = c2[0] * x + c2[1] * x1b + c2[2] * x2b - c2[3] * y1b - c2[4] * y2b; x2b = x1b; x1b = x; y2b = y1b; y1b = yb;
      out[i] += (ya * 1.0 + yb * 0.7) * env;
      if ((i & 4095) === 0) yield;      // time-sliced (see core/idle.js)
    }
  }
  return out;
}

function crossfadeLoop(d, sr, secs = 0.4) {
  const f = Math.floor(sr * secs), n = d.length - f;
  const res = new Float32Array(n);
  res.set(d.subarray(0, n));
  for (let i = 0; i < f; i++) { const k = i / f; res[i] = res[i] * k + d[n + i] * (1 - k); }
  return res;
}

function normalise(arrs, peak) {
  let m = 0;
  for (const a of arrs) for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
  const k = peak / (m || 1);
  for (const a of arrs) for (let i = 0; i < a.length; i++) a[i] *= k;
}

/** Generator: stereo babble AudioBuffer (returned when done). kind: 'murmur' | 'roar' */
export function* makeBedBuffer(ctx, kind) {
  const sr = 16000;
  const o = kind === 'murmur'
    ? { sylMin: 0.09, sylMax: 0.26, gapProb: 0.55, gapMax: 0.35, f1: [320, 780], f2: [950, 2300], q: 3.2, buzz: 0.35 }
    : { sylMin: 0.22, sylMax: 0.6, gapProb: 0.12, gapMax: 0.12, f1: [560, 900], f2: [1000, 1700], q: 2.2, buzz: 0.45 };
  const talkers = kind === 'murmur' ? 11 : 13;
  const secs = (kind === 'murmur' ? 5 : 4) + 0.4;
  const L = yield* babble(sr, secs, kind === 'murmur' ? 11 : 21, talkers, o);
  const R = yield* babble(sr, secs, kind === 'murmur' ? 12 : 22, talkers, o);
  yield;
  const l = crossfadeLoop(L, sr), rr = crossfadeLoop(R, sr);
  yield;
  // low-frequency room tone/rumble to fill the bottom
  const rand = rng(77);
  let b1 = 0, b2 = 0;
  for (let i = 0; i < l.length; i++) {
    b1 += 0.012 * ((rand() * 2 - 1) - b1); b2 += 0.012 * ((rand() * 2 - 1) - b2);
    l[i] += b1 * (kind === 'roar' ? 3 : 2); rr[i] += b2 * (kind === 'roar' ? 3 : 2);
    if ((i & 16383) === 0) yield;
  }
  yield;
  normalise([l, rr], 0.9);
  const buf = ctx.createBuffer(2, l.length, sr);
  buf.copyToChannel(l, 0); buf.copyToChannel(rr, 1);
  return buf;
}

/** Generator: applause buffer (random claps with a swelling/fading density, 3 s, stereo). */
export function* makeApplauseBuffer(ctx) {
  const sr = 22050, secs = 3.2, n = Math.floor(sr * secs);
  const chans = [new Float32Array(n), new Float32Array(n)];
  const r = rng(404);
  const claps = 150;
  for (let k = 0; k < claps; k++) {
    if ((k & 15) === 0) yield;
    // density envelope: sin^1.5 arch
    let at;
    for (;;) { const x = r(); const d = Math.pow(Math.sin(Math.PI * x), 1.3); if (r() < d) { at = Math.floor(x * (n - sr * 0.1)); break; } }
    const amp = 0.3 + r() * 0.7, ch = r() < 0.5 ? 0 : 1, other = 1 - ch, pan = 0.35 + r() * 0.3;
    const f1 = 900 + r() * 1400, f2 = 2200 + r() * 1800, dec = 90 + r() * 120;
    const len = Math.floor(sr * 0.045);
    let y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    const c1 = new Float64Array(5), c2 = new Float64Array(5);
    bp(f1, 2.2, sr, c1); bp(f2, 3, sr, c2);
    let x1 = 0, x2 = 0, u1 = 0, u2 = 0;
    for (let i = 0; i < len; i++) {
      const x = (r() * 2 - 1) * Math.exp((-dec * i) / sr);
      const ya = c1[0] * x + c1[1] * x1 + c1[2] * x2 - c1[3] * y1 - c1[4] * y2; x2 = x1; x1 = x; y2 = y1; y1 = ya;
      const yb = c2[0] * x + c2[1] * u1 + c2[2] * u2 - c2[3] * z1 - c2[4] * z2; u2 = u1; u1 = x; z2 = z1; z1 = yb;
      const s = (ya + yb * 0.8) * amp;
      chans[ch][at + i] += s * (1 - pan * 0.5); chans[other][at + i] += s * pan * 0.5;
    }
  }
  // a little diffuse tail (hall)
  let b = 0;
  for (let i = 0; i < n; i++) {
    b += 0.2 * ((r() * 2 - 1) - b);
    const e = Math.pow(Math.sin(Math.PI * i / n), 1.3);
    chans[0][i] += b * 0.04 * e; chans[1][i] += b * 0.04 * e;
    if ((i & 8191) === 0) yield;
  }
  yield;
  normalise(chans, 0.9);
  const buf = ctx.createBuffer(2, n, sr);
  buf.copyToChannel(chans[0], 0); buf.copyToChannel(chans[1], 1);
  return buf;
}
