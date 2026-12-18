// RIM RIOT audio — pre-rendered crowd textures (plain DSP, built once per sample rate, all seamless loops):
//   babble   : dozens of "talkers" stringing vowel syllables together -> the murmur of a waiting arena
//   roar     : a hundred overlapping shouted "aaah / yeah / whoo" voices -> the vocal body of a cheer
//   ooh      : sagging "ooooh" voices -> groans
//   applause : hundreds of individual hand claps per second
// Voices are impulse-train glottal sources through three parallel formant resonators.
import { mulberry } from './core.js';

const cache = new Map();
const VSR = 16000;
const VOW = {
  a: [[760, 90, 1], [1220, 110, 0.55], [2600, 170, 0.14]],
  ae: [[680, 90, 1], [1700, 120, 0.5], [2500, 170, 0.14]],
  e: [[520, 80, 1], [1850, 120, 0.45], [2550, 170, 0.12]],
  i: [[320, 70, 1], [2200, 130, 0.35], [2950, 180, 0.1]],
  o: [[540, 80, 1], [900, 100, 0.55], [2450, 170, 0.06]],
  u: [[350, 70, 1], [850, 100, 0.4], [2300, 170, 0.04]],
  uh: [[600, 90, 1], [1250, 110, 0.45], [2450, 170, 0.1]],
};

// one voiced grain, added into `out` with wrap-around. f = [start, mid, end] pitch in Hz (mid reached at 30 %)
function grain(out, sr, start, len, f, vowel, amp, rand, att, rel) {
  const L = out.length, N = Math.floor(len * sr), s0 = Math.floor(start * sr);
  const R = [];
  for (const [fr, bw, g] of vowel) {
    const c = -Math.exp((-2 * Math.PI * bw) / sr), b = 2 * Math.exp((-Math.PI * bw) / sr) * Math.cos((2 * Math.PI * fr * (0.94 + rand() * 0.12)) / sr);
    R.push({ a: (1 - b - c) * g, b, c, y1: 0, y2: 0 });
  }
  let ph = rand(), vph = rand() * 6.28;
  const vr = (2 * Math.PI * (4.5 + rand() * 2.5)) / sr, vd = 0.008 + rand() * 0.02, nA = Math.max(1, att * sr), nR = Math.max(1, rel * sr);
  for (let n = 0; n < N; n++) {
    const u = n / N;
    const f0 = (u < 0.3 ? f[0] + (f[1] - f[0]) * (u / 0.3) : f[1] + (f[2] - f[1]) * ((u - 0.3) / 0.7)) * (1 + vd * Math.sin(vph));
    vph += vr;
    ph += f0 / sr;
    let x = 0;
    if (ph >= 1) { ph -= 1; x = 1; }
    let y = 0;
    for (let i = 0; i < 3; i++) { const r = R[i]; const o = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = o; y += o; }
    let e = Math.min(1, n / nA, (N - n) / nR);
    e = e * e * (3 - 2 * e);
    out[(s0 + n) % L] += y * e * amp;
  }
}

function noiseGrain(out, sr, start, len, amp, rand, bright) {
  const L = out.length, N = Math.floor(len * sr), s0 = Math.floor(start * sr);
  let lp = 0;
  for (let n = 0; n < N; n++) {
    const x = rand() * 2 - 1;
    lp += bright * (x - lp);
    const e = Math.sin((Math.PI * n) / N);
    out[(s0 + n) % L] += (x - lp) * e * amp;
  }
}

function finish(data, sr, rms) {
  // remove rumble, normalise
  let lp = 0, sum = 0;
  const c = 1 - Math.exp((-2 * Math.PI * 140) / sr);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < data.length; i++) { lp += c * (data[i] - lp); if (pass) data[i] -= lp; } // first pass primes the filter state (loop continuity)
  for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
  const g = rms / Math.sqrt(sum / data.length + 1e-12);
  for (let i = 0; i < data.length; i++) { const v = data[i] * g; data[i] = v > 0.98 ? 0.98 : v < -0.98 ? -0.98 : v; }
}

function mk(data, sr) {
  const b = new AudioBuffer({ numberOfChannels: 1, length: data.length, sampleRate: sr });
  b.getChannelData(0).set(data);
  return b;
}

export function crowdBuffers(sr) {
  let cb = cache.get(sr);
  if (cb) return cb;
  const r = mulberry(0xc0ffee);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const skew = () => 0.12 + 0.88 * Math.pow(r(), 2.2); // most voices are far away

  // --- babble: talkers speaking strings of syllables ---
  const bab = new Float32Array(VSR * 7);
  for (let tk = 0; tk < 78; tk++) {
    const female = r() < 0.45, base = female ? 175 + r() * 80 : 95 + r() * 55, amp = skew();
    let t = r() * 7;
    const syl = 4 + Math.floor(r() * 6);
    for (let i = 0; i < syl; i++) {
      const len = 0.08 + r() * 0.17, f = base * (0.88 + r() * 0.3) * (1 - 0.04 * i);
      grain(bab, VSR, t, len, [f, f * (0.96 + r() * 0.12), f * (0.86 + r() * 0.2)], VOW[pick(['a', 'ae', 'e', 'i', 'o', 'u', 'uh', 'uh', 'e'])], amp, r, 0.02, 0.04);
      if (r() < 0.4) noiseGrain(bab, VSR, t + len, 0.03 + r() * 0.05, amp * 0.05, r, r() < 0.5 ? 0.3 : 0.7);
      t += len + 0.02 + r() * 0.07;
    }
  }
  finish(bab, VSR, 0.1);

  // --- roar: shouted sustained vowels ---
  const roar = new Float32Array(VSR * 6);
  for (let v = 0; v < 120; v++) {
    const kind = r();
    const whoo = kind > 0.86;
    const base = whoo ? 480 + r() * 330 : r() < 0.4 ? 300 + r() * 170 : 175 + r() * 120;
    const len = 0.5 + r() * 1.4;
    const vw = whoo ? VOW[pick(['u', 'o'])] : VOW[pick(['a', 'a', 'ae', 'ae', 'e', 'uh'])];
    grain(roar, VSR, r() * 6, len, [base * 0.84, base * (1.05 + r() * 0.12), base * (0.82 + r() * 0.14)], vw, skew() * (whoo ? 0.5 : 1), r, 0.06 + r() * 0.1, 0.25 + r() * 0.3);
  }
  finish(roar, VSR, 0.11);

  // --- ooh: disappointed, falling ---
  const ooh = new Float32Array(VSR * 5);
  for (let v = 0; v < 84; v++) {
    const base = r() < 0.4 ? 250 + r() * 110 : 135 + r() * 90, len = 0.7 + r() * 1.0;
    grain(ooh, VSR, r() * 5, len, [base, base * 1.05, base * (0.72 + r() * 0.1)], VOW[pick(['o', 'o', 'u', 'uh'])], skew(), r, 0.1 + r() * 0.1, 0.35 + r() * 0.25);
  }
  finish(ooh, VSR, 0.11);

  // --- applause: individual claps, each a tiny decaying noise burst through one resonance ---
  const nA = Math.floor(sr * 4);
  const app = new Float32Array(nA);
  for (let c = 0; c < 1500; c++) {
    const s0 = Math.floor(r() * nA), fr = 900 + r() * 1900, bw = 500 + r() * 900, amp = skew();
    const cc = -Math.exp((-2 * Math.PI * bw) / sr), b = 2 * Math.exp((-Math.PI * bw) / sr) * Math.cos((2 * Math.PI * fr) / sr), a = 1 - b - cc;
    const dec = Math.exp(-1 / (sr * (0.0015 + r() * 0.003))), N = Math.floor(sr * 0.022);
    let e = 1, y1 = 0, y2 = 0, px = 0;
    for (let n = 0; n < N; n++) {
      const x = (r() * 2 - 1) * e; e *= dec;
      const y = a * (x - px) + b * y1 + cc * y2; px = x; y2 = y1; y1 = y;
      app[(s0 + n) % nA] += y * amp;
    }
  }
  finish(app, sr, 0.1);

  cb = { babble: mk(bab, VSR), roar: mk(roar, VSR), ooh: mk(ooh, VSR), applause: mk(app, sr) };
  cache.set(sr, cb);
  return cb;
}
