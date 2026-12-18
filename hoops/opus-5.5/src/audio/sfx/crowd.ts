// Crowd synthesis: voiced "crowd vowel" groups (many detuned glottal sources through shared
// formant filters), babble talkers, filtered-noise bands, whistles, claps, stomps.
// Everything returns stereo [L, R] Float32Arrays at the given sample rate.

import { Rng, Svf, OnePole, Biquad, mk, fsin, envAD, makeLfo, mixInto, scale, peakOf, loopify } from './dsp';
import { crackles, roar } from './oneshots';

type Stereo = [Float32Array, Float32Array];
type F3 = readonly [number, number, number];

/** vowel formants (F1, F2, F3), averaged adult crowd */
export const VOWEL: Record<string, F3> = {
  a: [760, 1220, 2600], e: [560, 1800, 2550], i: [320, 2250, 3000], o: [500, 900, 2500],
  u: [350, 820, 2300], ae: [680, 1650, 2500], aw: [620, 960, 2600], uh: [600, 1150, 2450], ih: [420, 1950, 2650],
};
const VKEYS = Object.keys(VOWEL);

const S = (sr: number, t: number) => Math.round(sr * t);
const lerp3 = (a: F3, b: F3, x: number): F3 => [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, a[2] + (b[2] - a[2]) * x];

export interface GroupOpts {
  dur: number;
  voices: number;
  f0: readonly [number, number];
  /** shared pitch multiplier contour */
  pitch?: (t: number) => number;
  /** per-voice amplitude: t is local time (already onset-shifted), k voice index, rnd per-voice random 0..1 */
  amp: (t: number, k: number, rnd: number) => number;
  onsetJitter?: number;
  /** per-voice independent slow wander of amplitude (0 = none, 1 = full on/off) */
  wander?: number;
  /** relative pitch jitter / drift amount */
  drift?: number;
  vibrato?: number;
  /** aspiration noise level relative to voiced source, and envelope for it */
  breath?: number;
  breathEnv?: (t: number) => number;
  formants: (t: number) => F3;
  formantScale?: number;
  /** formant bandwidth multiplier (crowds smear formants) */
  bw?: number;
}

/**
 * Many detuned voiced sources summed, then one shared formant filter (linear -> identical to filtering
 * each voice). Returns mono.
 */
export function voiceGroup(sr: number, r: Rng, o: GroupOpts): Float32Array {
  const n = S(sr, o.dur);
  const src = new Float32Array(n);
  const B = 32;
  for (let k = 0; k < o.voices; k++) {
    const rnd = r.next();
    const f0 = o.f0[0] * Math.pow(o.f0[1] / o.f0[0], r.next());
    const onset = (o.onsetJitter ?? 0) * Math.abs(r.gauss()) * 0.8;
    const gain = r.range(0.5, 1);
    const vibF = r.range(4.5, 6.5), vibP = r.next();
    const lfo = o.wander ? makeLfo(r, 0.15, 0.6) : null;
    const drift = o.drift ?? 0.02;
    let walk = 0;
    let ph = r.next();
    let dt = 0, a = 0, da = 0;
    const i0 = Math.min(n, Math.ceil(onset * sr / B) * B);
    for (let i = i0; i < n; i++) {
      if ((i & (B - 1)) === 0) {
        const t = i / sr, lt = t - onset;
        walk += (r.bi() - walk * 0.05) * 0.02;
        const pm = (o.pitch ? o.pitch(t) : 1) * (1 + walk * drift + (o.vibrato ?? 0.006) * fsin(vibF * t + vibP));
        dt = f0 * pm / sr;
        let w = 1;
        if (lfo) { const l = lfo(t); w = 1 - o.wander! + o.wander! * Math.max(0, Math.min(1, (l - 0.25) * 2)); }
        const na = o.amp(lt, k, rnd) * gain * w;
        da = (na - a) / B;
      }
      ph += dt; if (ph >= 1) ph -= 1;
      a += da;
      let v = 2 * ph - 1;
      if (ph < dt) { const x = ph / dt; v -= x + x - x * x - 1; }
      else if (ph > 1 - dt) { const x = (ph - 1) / dt; v -= x * x + x + x + 1; }
      src[i] += v * a;
    }
  }
  // glottal spectral tilt
  const tilt = new OnePole().set(sr, 1300);
  const brN = o.breath ?? 0.3;
  const voicedNorm = 1 / Math.sqrt(o.voices);
  let bre = 1;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0 && o.breathEnv) bre = o.breathEnv(i / sr);
    src[i] = tilt.tick(src[i] * voicedNorm) * 1.6 + r.bi() * brN * bre * 0.35;
  }
  // formant filter
  const out = new Float32Array(n);
  const f1 = new Svf(), f2 = new Svf(), f3 = new Svf(), f4 = new Svf();
  const fs = o.formantScale ?? 1, bw = o.bw ?? 1;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const F = o.formants(i / sr);
      f1.set(sr, F[0] * fs, 5 / bw); f2.set(sr, F[1] * fs, 9 / bw); f3.set(sr, F[2] * fs, 12 / bw); f4.set(sr, 3500 * fs, 10 / bw);
    }
    const x = src[i];
    out[i] = f1.tick(x) + f2.tick(x) * 0.75 + f3.tick(x) * 0.45 + f4.tick(x) * 0.25 + x * 0.12;
  }
  return out;
}

/** finger / two-tone whistles from the stands */
function whistle(out: Float32Array, sr: number, r: Rng, at: number) {
  const d = r.range(0.35, 1.1);
  const kind = r.int(3);
  const fA = r.range(1900, 2600), fB = fA * r.range(1.15, 1.45);
  const n = S(sr, d);
  const amp = r.range(0.04, 0.1);
  let ph = 0;
  const vib = r.range(5, 9);
  for (let i = 0; i < n && at + i < out.length; i++) {
    const t = i / sr, x = t / d;
    let f: number;
    if (kind === 0) f = fA + (fB - fA) * Math.sin(Math.PI * x);           // rise-fall
    else if (kind === 1) f = x < 0.4 ? fA : fB;                            // two-tone "wolf" whistle-ish
    else f = fA + (fB - fA) * Math.min(1, x * 3);                          // rising then steady
    f *= 1 + 0.012 * fsin(vib * t);
    ph += f / sr;
    const env = Math.min(1, t / 0.03) * Math.min(1, (d - t) / 0.06);
    out[at + i] += (fsin(ph) + r.bi() * 0.05) * env * amp;
  }
}

/** a small set of clap grains (noise through a random hand resonance), reused */
function clapGrains(sr: number, r: Rng, count: number): Float32Array[] {
  const g: Float32Array[] = [];
  for (let k = 0; k < count; k++) {
    const b = mk(sr, 0.04);
    const f = new Biquad().bp(sr, r.range(900, 2300), r.range(1.2, 2.5));
    const f2 = new Biquad().bp(sr, r.range(2500, 4500), 1.5);
    const tau = r.range(0.006, 0.012);
    for (let i = 0; i < b.length; i++) {
      const t = i / sr;
      const e = (t < 0.0008 ? t / 0.0008 : Math.exp(-(t - 0.0008) / tau));
      const x = r.bi() * e;
      b[i] = f.tick(x) * 1.6 + f2.tick(x) * 0.5;
    }
    g.push(b);
  }
  return g;
}

function applause(L: Float32Array, R: Float32Array, sr: number, r: Rng, grains: Float32Array[], at: number, len: number, rate: (t: number) => number, amp: number) {
  let t = 0;
  const dur = len / sr;
  while (true) {
    t += -Math.log(1 - r.next() * 0.999) / Math.max(1, rate(t));
    if (t >= dur) break;
    const g = r.pick(grains), p = r.next(), a = amp * r.range(0.3, 1);
    const i = at + S(sr, t);
    mixInto(L, g, i, a * (1 - p * 0.7));
    mixInto(R, g, i, a * (0.3 + p * 0.7));
  }
}

/** n noise bands with slow independent amplitude wander ("many detuned filtered-noise voices") */
function noiseBands(out: Float32Array, sr: number, r: Rng, bands: number, lo: number, hi: number, env: (t: number) => number, amp: number, wander = 0.6) {
  const n = out.length;
  for (let b = 0; b < bands; b++) {
    const svf = new Svf().set(sr, lo * Math.pow(hi / lo, r.next()), r.range(1.5, 4));
    const lfo = makeLfo(r, 0.1, 0.7);
    let e = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 63) === 0) { const t = i / sr; e = env(t) * (1 - wander + wander * lfo(t)); }
      out[i] += svf.tick(r.bi()) * e * amp;
    }
  }
}

function stereoize(a: Float32Array, b: Float32Array, cross = 0.35): Stereo {
  const L = new Float32Array(a.length), R = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) { L[i] = a[i] + b[i] * cross; R[i] = b[i] + a[i] * cross; }
  return [L, R];
}

function normStereo(s: Stereo, p: number): Stereo {
  const pk = Math.max(peakOf(s[0]), peakOf(s[1]));
  if (pk > 0) { scale(s[0], p / pk); scale(s[1], p / pk); }
  return s;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- continuous beds

/** Quiet arena chatter: individual babbling talkers (syllables with moving vowels). Loopable. */
export function babbleLoop(sr: number, r: Rng, loopSec = 6): Stereo {
  const xf = 0.8, n = S(sr, loopSec + xf);
  const chans: Float32Array[] = [new Float32Array(n), new Float32Array(n)];
  const talkers = 14;
  for (let k = 0; k < talkers; k++) {
    const out = chans[k & 1];
    const female = r.chance(0.4);
    const f0b = female ? r.range(175, 240) : r.range(95, 140);
    const fsc = female ? 1.13 : 1;
    const amp = r.range(0.4, 1) * (k < 4 ? 1 : 0.6); // a few nearby talkers are clearer
    // syllable plan
    type Syl = { t0: number; d: number; v: F3; p: number };
    const syl: Syl[] = [];
    let t = r.range(0, 0.8);
    while (t < loopSec + xf) {
      const words = 3 + r.int(8);
      let decl = 1.08;
      for (let w = 0; w < words && t < loopSec + xf; w++) {
        const d = r.range(0.1, 0.26);
        syl.push({ t0: t, d, v: VOWEL[r.pick(VKEYS)], p: decl * r.range(0.93, 1.08) });
        decl *= 0.985;
        t += d + (r.chance(0.2) ? r.range(0.05, 0.15) : 0.01);
      }
      t += r.range(0.25, 1.1); // breath between phrases
    }
    const f1 = new Svf(), f2 = new Svf();
    const tilt = new OnePole().set(sr, 600);
    let ph = r.next(), si = 0;
    let cF1 = 500, cF2 = 1500, a = 0, dt = f0b / sr, ta = 0, noiseA = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) {
        const tt = i / sr;
        while (si < syl.length - 1 && syl[si].t0 + syl[si].d < tt) si++;
        const s = syl[si];
        let tgtA = 0, tF1 = cF1, tF2 = cF2, p = 1, nA = 0;
        if (s && tt >= s.t0 && tt < s.t0 + s.d) {
          const x = (tt - s.t0) / s.d;
          tgtA = Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 0.7;
          tF1 = s.v[0] * fsc; tF2 = s.v[1] * fsc; p = s.p * (1 + 0.04 * (0.5 - x));
          nA = x < 0.15 ? (1 - x / 0.15) : 0; // consonant onset noise
        }
        ta = tgtA;
        cF1 += (tF1 - cF1) * 0.25; cF2 += (tF2 - cF2) * 0.25;
        f1.set(sr, cF1, 6); f2.set(sr, cF2, 10);
        dt = f0b * p / sr;
        noiseA = nA;
      }
      a += (ta - a) * 0.01;
      ph += dt; if (ph >= 1) ph -= 1;
      let v = 2 * ph - 1;
      if (ph < dt) { const q = ph / dt; v -= q + q - q * q - 1; }
      const x = tilt.tick(v) * a * 2 + r.bi() * (0.05 * a + noiseA * 0.15);
      out[i] += (f1.tick(x) + f2.tick(x) * 0.5) * amp;
    }
  }
  // distant room murmur (unintelligible) band
  noiseBands(chans[0], sr, r, 3, 250, 1600, () => 1, 0.05, 0.7);
  noiseBands(chans[1], sr, r, 3, 250, 1600, () => 1, 0.05, 0.7);
  const st = stereoize(chans[0], chans[1], 0.45);
  for (const c of st) new Biquad().hp(sr, 120, 0.7).run(c);
  return normStereo([loopify(st[0], sr, xf), loopify(st[1], sr, xf)], 0.5);
}

/** Excited crowd roar bed (sustained "aaah/yeah" + noise bands), loopable. */
export function roarLoop(sr: number, r: Rng, loopSec = 8): Stereo {
  const xf = 1, dur = loopSec + xf;
  const vtrack = (seed: number) => {
    const rr = new Rng(seed);
    const pts: F3[] = [];
    for (let i = 0; i < 12; i++) pts.push(VOWEL[rr.pick(['a', 'e', 'ae', 'o', 'a', 'uh'])]);
    return (t: number) => { const x = t / dur * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return lerp3(pts[i], pts[i + 1], smooth(x - i)); };
  };
  const g = (seed: number, fs: number) => voiceGroup(sr, r, {
    dur, voices: 18, f0: [170, 420], amp: () => 1, wander: 0.85, drift: 0.05, vibrato: 0.012,
    breath: 1.1, formants: vtrack(seed), formantScale: fs, bw: 1.8,
  });
  const a = g(r.int(1e9), 1), b = g(r.int(1e9), 1.08);
  noiseBands(a, sr, r, 6, 300, 4000, () => 1, 0.18, 0.7);
  noiseBands(b, sr, r, 6, 300, 4000, () => 1, 0.18, 0.7);
  const st = stereoize(a, b, 0.4);
  for (const c of st) new Biquad().hp(sr, 140, 0.7).run(c);
  return normStereo([loopify(st[0], sr, xf), loopify(st[1], sr, xf)], 0.5);
}

/** Crackling fire bed, loopable. */
export function fireLoop(sr: number, r: Rng, loopSec = 5): Stereo {
  const xf = 0.6, n = S(sr, loopSec + xf);
  const L = new Float32Array(n), R = new Float32Array(n);
  roar(L, sr, r, 0, n, () => 0.6, 0.5, 600);
  roar(R, sr, r, 0, n, () => 0.6, 0.5, 600);
  crackles(L, sr, r, 0, n, () => 22, 0.25);
  crackles(R, sr, r, 0, n, () => 22, 0.25);
  return normStereo([loopify(L, sr, xf), loopify(R, sr, xf)], 0.6);
}

// ---------------------------------------------------------------- bursts

export type BurstKind = 'cheer' | 'roar' | 'ooh' | 'aww' | 'gasp' | 'boo' | 'clap' | 'chant';

const vowelPath = (pts: ReadonlyArray<readonly [number, string]>) => (t: number): F3 => {
  if (t <= pts[0][0]) return VOWEL[pts[0][1]];
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i][0]) return lerp3(VOWEL[pts[i - 1][1]], VOWEL[pts[i][1]], smooth((t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
  }
  return VOWEL[pts[pts.length - 1][1]];
};

function pair(sr: number, r: Rng, o: GroupOpts): Stereo {
  const a = voiceGroup(sr, r, o);
  const b = voiceGroup(sr, r, { ...o, formantScale: (o.formantScale ?? 1) * 1.08, f0: [o.f0[0] * 1.15, o.f0[1] * 1.15] });
  return stereoize(a, b, 0.4);
}

function cheer(sr: number, r: Rng, big: boolean): Stereo {
  const dur = big ? 5.2 : 4.0;
  const atk = big ? 0.1 : 0.28, sus = big ? 1.8 : 1.0, rel = big ? 1.3 : 1.0;
  const env = (t: number) => (t < atk ? smooth(t / atk) : t < atk + sus ? 1 - 0.15 * (t - atk) / sus : 0.85 * Math.exp(-(t - atk - sus) / rel));
  const st = pair(sr, r, {
    dur, voices: big ? 22 : 16, f0: [190, 460], onsetJitter: big ? 0.08 : 0.2, wander: 0.5, drift: 0.06, vibrato: 0.015,
    pitch: t => 1 + 0.12 * Math.min(1, t / 0.4) - 0.1 * Math.max(0, t - 1.5) / dur,
    amp: t => env(t), breath: 1.2, breathEnv: env,
    formants: vowelPath(big ? [[0, 'a'], [1.5, 'a'], [3, 'o']] : [[0, 'e'], [0.3, 'a'], [2.2, 'a'], [3.2, 'o']]), bw: 1.7,
  });
  const [L, R] = st;
  noiseBands(L, sr, r, 5, 400, 4500, env, big ? 0.22 : 0.15);
  noiseBands(R, sr, r, 5, 400, 4500, env, big ? 0.22 : 0.15);
  // individual "woo"s
  for (let k = 0; k < (big ? 4 : 2); k++) {
    const t0 = r.range(0.15, 1.2);
    const w = voiceGroup(sr, r, {
      dur: dur, voices: 1, f0: [320, 480], onsetJitter: 0, drift: 0.01, vibrato: 0.02,
      pitch: t => (t < t0 ? 1 : 1 + 0.5 * Math.min(1, (t - t0) / 0.35)),
      amp: t => (t < t0 ? 0 : envAD(0.05, 0.45)(t - t0) * (t - t0 < 0.9 ? 1 : 0.4)),
      breath: 0.4, formants: vowelPath([[0, 'u'], [t0 + 0.5, 'u'], [t0 + 0.9, 'o']]),
    });
    const p = r.next();
    mixInto(L, w, 0, 0.35 * (1 - p * 0.6)); mixInto(R, w, 0, 0.35 * (0.4 + p * 0.6));
  }
  // whistles
  const wh = big ? 6 : 3;
  for (let k = 0; k < wh; k++) whistle(r.chance(0.5) ? L : R, sr, r, S(sr, r.range(0.1, big ? 2.5 : 1.6)));
  // applause
  const grains = clapGrains(sr, r, 10);
  applause(L, R, sr, r, grains, 0, L.length, t => (big ? 220 : 120) * env(t), 0.12);
  if (big) {
    // stomping rumble
    for (const c of [L, R]) {
      const lp = new Svf().set(sr, 90, 0.8);
      for (let i = 0; i < c.length; i++) { lp.tick(r.bi()); c[i] += lp.lp * 1.2 * env(i / sr); }
    }
  }
  for (const c of st) new Biquad().hp(sr, 90, 0.7).run(c);
  return normStereo(st, 0.9);
}

function ooh(sr: number, r: Rng): Stereo {
  const dur = 2.4;
  const env = (t: number) => smooth(Math.min(1, t / 1.1)) * (t < 1.6 ? 1 : Math.exp(-(t - 1.6) / 0.3));
  const st = pair(sr, r, {
    dur, voices: 18, f0: [140, 300], onsetJitter: 0.12, drift: 0.025, vibrato: 0.01,
    pitch: t => 1 + 0.45 * smooth(Math.min(1, t / 1.4)) - 0.1 * Math.max(0, t - 1.5),
    amp: env, breath: 0.5, breathEnv: env,
    formants: vowelPath([[0, 'u'], [0.9, 'u'], [1.6, 'o']]), bw: 1.4,
  });
  for (const c of st) new Biquad().hp(sr, 90, 0.7).run(c);
  return normStereo(st, 0.9);
}

function aww(sr: number, r: Rng): Stereo {
  const dur = 2.2;
  const env = (t: number) => Math.min(1, t / 0.12) * (t < 0.5 ? 1 : Math.exp(-(t - 0.5) / 0.6));
  const st = pair(sr, r, {
    dur, voices: 18, f0: [140, 300], onsetJitter: 0.06, drift: 0.025, vibrato: 0.01,
    pitch: t => 1.22 - 0.45 * smooth(Math.min(1, t / 1.5)),
    amp: env, breath: 0.6, breathEnv: env,
    formants: vowelPath([[0, 'a'], [0.4, 'aw'], [1.2, 'u']]), bw: 1.4,
  });
  for (const c of st) new Biquad().hp(sr, 90, 0.7).run(c);
  return normStereo(st, 0.9);
}

function gasp(sr: number, r: Rng): Stereo {
  const dur = 1.0;
  const env = (t: number) => (t < 0.04 ? t / 0.04 : Math.exp(-(t - 0.04) / 0.22));
  const st = pair(sr, r, {
    dur, voices: 16, f0: [180, 380], onsetJitter: 0.05, drift: 0.03,
    pitch: t => 1.1 - 0.1 * t,
    amp: t => env(t) * 0.35, breath: 3.5, breathEnv: env,
    formants: vowelPath([[0, 'ae'], [0.2, 'a'], [0.5, 'o']]), bw: 2,
  });
  for (const c of st) new Biquad().hp(sr, 150, 0.7).run(c);
  return normStereo(st, 0.9);
}

function boo(sr: number, r: Rng): Stereo {
  const dur = 2.8;
  const env = (t: number) => smooth(Math.min(1, t / 0.35)) * (t < 2.0 ? 1 : Math.exp(-(t - 2.0) / 0.3));
  const st = pair(sr, r, {
    dur, voices: 20, f0: [85, 165], onsetJitter: 0.18, drift: 0.04, vibrato: 0.03, wander: 0.3,
    pitch: t => 1 - 0.06 * t / dur,
    amp: env, breath: 0.4, breathEnv: env,
    formants: vowelPath([[0, 'o'], [0.25, 'u']]), formantScale: 0.95, bw: 1.3,
  });
  for (const c of st) new Biquad().hp(sr, 70, 0.7).run(c);
  return normStereo(st, 0.9);
}

function clap(sr: number, r: Rng): Stereo {
  const beat = 0.5, beats = 8, dur = beats * beat + 0.4;
  const n = S(sr, dur);
  const L = new Float32Array(n), R = new Float32Array(n);
  const grains = clapGrains(sr, r, 12);
  for (let b = 0; b < beats; b++) {
    const accent = b % 2 === 0 ? 1 : 0.85;
    for (let c = 0; c < 45; c++) {
      const t = b * beat + r.gauss() * 0.013 + 0.02;
      const g = r.pick(grains), p = r.next(), a = r.range(0.3, 1) * accent * 0.18;
      const i = Math.max(0, S(sr, t));
      mixInto(L, g, i, a * (1 - p * 0.7)); mixInto(R, g, i, a * (0.3 + p * 0.7));
    }
  }
  applause(L, R, sr, r, grains, 0, n, () => 25, 0.08);
  return normStereo([L, R], 0.9);
}

/** two-syllable "DEE-FENSE"-style chant (vowel formants, no real words), 3 cycles + claps */
function chant(sr: number, r: Rng): Stereo {
  const beat = 0.36, cyc = beat * 4, cycles = 3, dur = cyc * cycles + 0.6;
  // syllable 1 "dee" (beat 0, short), syllable 2 "fense" (beat 1, longer, nasal + s ending)
  const syl = (t: number): number => {
    const c = t % cyc;
    if (t > cyc * cycles) return 0;
    if (c < beat * 0.75) return smooth(Math.min(1, c / 0.03)) * Math.min(1, (beat * 0.75 - c) / 0.05);
    if (c > beat && c < beat * 2.3) { const x = c - beat; return smooth(Math.min(1, (x - 0.06) / 0.04)) * Math.min(1, (beat * 1.3 - x) / 0.08); }
    return 0;
  };
  const amp = (t: number) => Math.max(0, syl(t));
  const pitch = (t: number) => ((t % cyc) < beat ? 1 : 0.84);
  const form = (t: number): F3 => {
    const c = t % cyc;
    if (c < beat) return VOWEL.i;
    const x = c - beat;
    if (x < 0.3) return lerp3(VOWEL.e, VOWEL.e, 0);
    return lerp3(VOWEL.e, [260, 1500, 2400] as F3, Math.min(1, (x - 0.3) / 0.08)); // nasal "n"
  };
  const st = pair(sr, r, {
    dur, voices: 20, f0: [130, 260], onsetJitter: 0.02, drift: 0.02, vibrato: 0.008,
    pitch, amp, breath: 0.5, formants: form, bw: 1.5,
  });
  const [L, R] = st;
  // consonants: "d" burst, "f" and "s" fricatives
  for (let c = 0; c < cycles; c++) {
    const t0 = c * cyc;
    const fric = (at: number, d: number, f: number, a: number) => {
      const hp = new Svf().set(sr, f, 0.9);
      const i0 = S(sr, at), len = S(sr, d);
      for (let i = 0; i < len && i0 + i < L.length; i++) {
        const t = i / sr, e = Math.min(1, t / 0.015) * Math.min(1, (d - t) / 0.02);
        hp.tick(r.bi());
        const v = hp.hp * e * a;
        L[i0 + i] += v; R[i0 + i] += v * 0.9;
      }
    };
    fric(t0, 0.02, 600, 0.15);                // d
    fric(t0 + beat - 0.01, 0.08, 1800, 0.18);  // f
    fric(t0 + beat * 2.25, 0.1, 4500, 0.2);    // s
  }
  // claps on beats 3 and 4
  const grains = clapGrains(sr, r, 10);
  for (let c = 0; c < cycles; c++) for (const bb of [2.6, 3.3]) {
    for (let k = 0; k < 35; k++) {
      const t = c * cyc + bb * beat + r.gauss() * 0.014;
      const g = r.pick(grains), p = r.next(), a = r.range(0.3, 1) * 0.1;
      const i = Math.max(0, S(sr, t));
      mixInto(L, g, i, a * (1 - p * 0.7)); mixInto(R, g, i, a * (0.3 + p * 0.7));
    }
  }
  for (const c of st) new Biquad().hp(sr, 90, 0.7).run(c);
  return normStereo(st, 0.9);
}

export const BURSTS: Record<BurstKind, (sr: number, r: Rng) => Stereo> = {
  cheer: (sr, r) => cheer(sr, r, false),
  roar: (sr, r) => cheer(sr, r, true),
  ooh, aww, gasp, boo, clap, chant,
};

