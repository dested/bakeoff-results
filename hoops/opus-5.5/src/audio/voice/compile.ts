// Rule-based phoneme -> Klatt parameter track compiler.
//
// Input notation (hand-written per line):
//   phonemes separated by spaces, ARPAbet, vowels carry stress 0/1/2,
//   '!' after a vowel = emphasis (stretched + big rise-fall pitch accent; '!!' = more),
//   '|' = word boundary, ',' = short pause.
//   e.g. "S P L AE1! SH"   "W EH1 L K AH0 M | T UW0 | R IH1 M SH EY1! K ER0 Z"
// Extra symbols: DX (flap), AX (schwa), AXR (unstressed r-coloured schwa).

import { PHONES, isSonorant, locusFor } from './phonemes';
import type { Cls, FricSpec, PhonDef, Place } from './phonemes';
import { FRAME, SR, makeTracks } from './klatt';
import type { Tracks } from './klatt';

export interface VoiceStyle {
  /** Duration multiplier (>1 slower). */
  tempo?: number;
  /** Reference pitch in Hz (phrase baseline sits a few semitones above). */
  pitch?: number;
  /** Size of the emphasis accent in semitones. */
  emphSt?: number;
  /** Size of an ordinary stressed-syllable accent in semitones. */
  accentSt?: number;
  /** Phrase-final contour. */
  final?: 'fall' | 'rise' | 'level';
  /** Extra stretch factor for emphasised vowels. */
  stretch?: number;
  /** Formant scale (vocal tract length), 1 = default. */
  formantScale?: number;
}

const DEFAULT_STYLE: Required<VoiceStyle> = {
  tempo: 1, pitch: 118, emphSt: 8, accentSt: 3, final: 'fall', stretch: 0.92, formantScale: 1,
};

interface Ph {
  p: string;
  d: PhonDef;
  cls: Cls | 'P';      // 'P' = pause
  stress: number;
  emph: number;
  word: number;
  syl: number;
  onset: boolean;
  dur: number;         // seconds; for stops = closure
  burst: number;       // seconds
  asp: number;         // seconds
  fric: number;        // affricate frication (s)
  devoice: number;     // fraction of glide/liquid that is devoiced
  flap: boolean;
  t0: number; t1: number; rel: number;
}

interface Syl { vowel: number; first: number; last: number; stress: number; emph: number }

export interface CompiledPhone { p: string; t0: number; t1: number; stress: number; emph: number }
export interface Compiled { tracks: Tracks; nFrames: number; duration: number; phones: CompiledPhone[] }

const LEGAL_ONSETS = new Set([
  'P L', 'P R', 'B L', 'B R', 'T R', 'D R', 'K L', 'K R', 'G L', 'G R', 'F L', 'F R', 'TH R', 'SH R',
  'S P', 'S T', 'S K', 'S M', 'S N', 'S L', 'S W', 'S P L', 'S P R', 'S T R', 'S K R', 'S K W',
  'K W', 'T W', 'D W', 'G W', 'P Y', 'B Y', 'K Y', 'F Y', 'M Y', 'HH Y', 'TH W',
]);

function legalOnset(c: string[]): boolean {
  if (c.length === 0) return true;
  if (c.length === 1) return c[0] !== 'NG';
  return LEGAL_ONSETS.has(c.join(' '));
}

const PAUSE: PhonDef = { cls: 'V', voiced: false, f: [500, 1500, 2500], dur: [100, 100] };

function parse(src: string): Ph[] {
  const out: Ph[] = [];
  let word = 0;
  for (const tokRaw of src.trim().split(/\s+/)) {
    if (tokRaw === '|') { word++; continue; }
    if (tokRaw === ',' || tokRaw === '_') {
      out.push(mk(',', PAUSE, 'P', 0, 0, word));
      word++;
      continue;
    }
    const m = /^([A-Z]+)([012])?(!*)$/.exec(tokRaw.toUpperCase());
    if (!m) throw new Error(`voice: bad token "${tokRaw}"`);
    let p = m[1];
    const stress = m[2] !== undefined ? +m[2] : 1;
    const emph = m[3].length;
    if (p === 'AH' && stress === 0) p = 'AX';
    if (p === 'ER' && stress === 0) p = 'AXR';
    if (p === 'DX') {
      const ph = mk('D', PHONES.D, 'S', 0, 0, word);
      ph.flap = true;
      out.push(ph);
      continue;
    }
    const d = PHONES[p];
    if (!d) throw new Error(`voice: unknown phoneme "${p}"`);
    out.push(mk(p, d, d.cls, d.cls === 'V' || d.cls === 'D' ? stress : 0, emph, word));
  }
  return out;
}

function mk(p: string, d: PhonDef, cls: Cls | 'P', stress: number, emph: number, word: number): Ph {
  return { p, d, cls, stress, emph, word, syl: -1, onset: false, dur: 0, burst: 0, asp: 0, fric: 0, devoice: 0, flap: false, t0: 0, t1: 0, rel: 0 };
}

const isV = (c: Cls | 'P') => c === 'V' || c === 'D';
const isObs = (c: Cls | 'P') => c === 'S' || c === 'F' || c === 'A';

function syllabify(ph: Ph[]): Syl[] {
  const syls: Syl[] = [];
  // group by word
  let i = 0;
  while (i < ph.length) {
    if (ph[i].cls === 'P') { i++; continue; }
    const w = ph[i].word;
    let j = i;
    while (j < ph.length && ph[j].word === w && ph[j].cls !== 'P') j++;
    const vIdx: number[] = [];
    for (let k = i; k < j; k++) if (isV(ph[k].cls)) vIdx.push(k);
    if (vIdx.length === 0) { // syllabic consonant word (rare) - attach to a dummy syllable
      for (let k = i; k < j; k++) ph[k].syl = -1;
      i = j; continue;
    }
    const base = syls.length;
    for (let s = 0; s < vIdx.length; s++) {
      syls.push({ vowel: vIdx[s], first: vIdx[s], last: vIdx[s], stress: ph[vIdx[s]].stress, emph: ph[vIdx[s]].emph });
    }
    // word-initial consonants -> first syllable onset
    for (let k = i; k < vIdx[0]; k++) { ph[k].syl = base; ph[k].onset = true; syls[base].first = i; }
    for (let s = 0; s < vIdx.length; s++) {
      ph[vIdx[s]].syl = base + s;
      const cStart = vIdx[s] + 1;
      const cEnd = s + 1 < vIdx.length ? vIdx[s + 1] : j;
      if (s + 1 >= vIdx.length) {
        for (let k = cStart; k < cEnd; k++) ph[k].syl = base + s;
        syls[base + s].last = j - 1;
        break;
      }
      const cl = ph.slice(cStart, cEnd).map(x => x.p);
      let split = cl.length; // index where onset of next syllable starts
      for (let k = 0; k <= cl.length; k++) {
        if (legalOnset(cl.slice(k))) { split = k; break; }
      }
      // a single intervocalic consonant always goes to the onset
      for (let k = 0; k < cl.length; k++) {
        const idx = cStart + k;
        if (k < split) { ph[idx].syl = base + s; }
        else { ph[idx].syl = base + s + 1; ph[idx].onset = true; }
      }
      syls[base + s].last = cStart + split - 1;
      syls[base + s + 1].first = cStart + split;
    }
    i = j;
  }
  return syls;
}

const BURST_MS: Record<string, number> = { P: 8, B: 8, T: 10, D: 8, K: 20, G: 15, CH: 8, JH: 8 };
const ASP_MS: Record<string, number> = { P: 50, T: 42, K: 55 };

function assignDurations(ph: Ph[], syls: Syl[], st: Required<VoiceStyle>): void {
  const lastSyl = syls.length - 1;
  const n = ph.length;
  for (let i = 0; i < n; i++) {
    const x = ph[i];
    if (x.cls === 'P') { x.dur = 0.09 * st.tempo; continue; }
    const [inh, min] = x.d.dur;
    const sy = x.syl >= 0 ? syls[x.syl] : undefined;
    const sylStress = sy ? sy.stress : 0;
    const finalSyl = x.syl === lastSyl;
    const prev = ph[i - 1], next = ph[i + 1];
    const sameWordNext = next && next.word === x.word && next.cls !== 'P';
    const sameWordPrev = prev && prev.word === x.word && prev.cls !== 'P';
    let ms: number;
    if (isV(x.cls)) {
      const pct = x.stress === 1 ? 1 : x.stress === 2 ? 0.8 : 0.5;
      ms = min + (inh - min) * pct;
      if (finalSyl) ms *= 1.2;
      let fortis = false;
      if (sameWordNext && sy && next.syl === x.syl) {
        if (isObs(next.cls) && !next.d.voiced) { ms *= 0.75; fortis = true; }
        else if (next.d.voiced) ms *= 1.1;
      }
      if (x.emph > 0) ms *= (1 + (fortis ? 0.35 : 0.5) * x.emph) * st.stretch;
    } else {
      const pct = sylStress >= 1 ? 1 : 0.65;
      ms = min + (inh - min) * pct;
      const cluster = (sameWordNext && !isV(next.cls)) || (sameWordPrev && !isV(prev.cls));
      if (cluster) ms *= 0.8;
      if (finalSyl && !x.onset) ms *= 1.25;
      if ((x.cls === 'L') && !x.onset && sy) ms *= 1.3;
      if (x.cls === 'H' && sylStress >= 1) ms *= 1.2;
      if (x.cls === 'S' && (i === 0 || prev?.cls === 'P')) ms = 35; // phrase-initial closure
      if (x.cls === 'A') ms *= 0.7;
      if (sy && sy.emph > 0 && x.onset) ms *= 1.1;
    }
    x.dur = ms / 1000 * st.tempo;

    // stop release / aspiration
    if (x.cls === 'S' || x.cls === 'A') {
      if (x.flap) {
        x.dur = 0.024 * st.tempo; x.burst = 0.004; x.asp = 0; continue;
      }
      const nextIsPause = !next || next.cls === 'P';
      // unreleased before a homorganic stop/nasal or before HH (glottalised); other
      // stop+stop sequences get a short release (clear announcer articulation)
      const nextStop = !!next && (next.cls === 'S' || next.cls === 'A');
      const samePlace = !!next && next.d.place === x.d.place;
      const nextObsOrNasal = !!next && ((nextStop && samePlace) || (next.cls === 'N' && samePlace) || next.cls === 'H');
      const weakRelease = !!next && !nextObsOrNasal && (nextStop || next.cls === 'N');
      let burst = (BURST_MS[x.p] ?? 6) / 1000;
      let asp = 0;
      const afterS = prev && prev.p === 'S' && sameWordPrev;
      if (x.cls === 'A') {
        x.fric = (x.p === 'CH' ? 0.075 : 0.055) * (nextIsPause ? 1.4 : 1) * st.tempo;
      } else if (!x.d.voiced) {
        if (x.onset) {
          if (afterS) asp = 0.008;
          else if (next && (next.cls === 'L' || next.cls === 'G') && next.onset) { asp = 0.02; next.devoice = 0.6; }
          else asp = (sylStress >= 1 ? ASP_MS[x.p] : 30) / 1000;
        } else if (nextIsPause) asp = 0.026;
        else if (nextObsOrNasal) { burst = 0; asp = 0; if (nextStop) x.dur *= 0.55; }
        else if (weakRelease) { asp = 0.012; }
        else asp = 0.02;
      } else {
        if (x.onset) asp = 0.006;
        else if (nextIsPause) asp = 0.02;
        else if (nextObsOrNasal) { burst = 0; asp = 0; if (nextStop) x.dur *= 0.55; }
        else if (weakRelease) { burst *= 0.7; asp = 0; }
        else asp = 0.006;
      }
      x.burst = burst;
      x.asp = asp * (x.onset ? st.tempo : 1);
    }
  }
}

// ---------------------------------------------------------------------------
// keyframe tracks

type KF = Array<[number, number]>;
const FORMANT_KEYS = ['f1', 'f2', 'f3', 'f4', 'b1', 'b2', 'b3'] as const;
type FKey = typeof FORMANT_KEYS[number];
type FVec = [number, number, number, number, number, number, number];

const AMP_KEYS = ['av', 'ah', 'af', 'a2', 'a3', 'a4', 'a5', 'a6', 'ab', 'f6', 'bp6', 'tlx', 'oqx', 'b1x', 'b2x', 'b3x', 'fnz'] as const;
type AKey = typeof AMP_KEYS[number];
type ASpec = Partial<Record<AKey, number>>;
const AMP_DEFAULT: Record<AKey, number> = {
  av: 0, ah: 0, af: 0, a2: 0, a3: 0, a4: 0, a5: 0, a6: 0, ab: 0, f6: 5500, bp6: 1500,
  tlx: 0, oqx: 0, b1x: 0, b2x: 0, b3x: 0, fnz: 270,
};
const DB_KEYS = new Set<AKey>(['av', 'ah', 'af', 'a2', 'a3', 'a4', 'a5', 'a6', 'ab']);

interface ASeg { t0: number; t1: number; spec: ASpec; ramp: number /* ramp at start boundary (s) */ }

function dbToLin(db: number): number { return db <= 0 ? 0 : Math.pow(10, (db - 60) / 20); }

function fricSpec(f: FricSpec | undefined, scaleDb = 0): ASpec {
  if (!f) return {};
  const s: ASpec = { af: f.af + scaleDb };
  if (f.a2) s.a2 = f.a2; if (f.a3) s.a3 = f.a3; if (f.a4) s.a4 = f.a4;
  if (f.a5) s.a5 = f.a5; if (f.a6) s.a6 = f.a6; if (f.ab) s.ab = f.ab;
  if (f.f6) s.f6 = f.f6; if (f.bp6) s.bp6 = f.bp6;
  return s;
}

function sampleKF(kf: KF, times: Float64Array, out: Float32Array, dflt: number): void {
  kf.sort((a, b) => a[0] - b[0]);
  if (kf.length === 0) { out.fill(dflt); return; }
  let j = 0;
  for (let k = 0; k < times.length; k++) {
    const t = times[k];
    while (j < kf.length - 1 && kf[j + 1][0] <= t) j++;
    if (t <= kf[0][0]) { out[k] = kf[0][1]; continue; }
    if (j >= kf.length - 1) { out[k] = kf[kf.length - 1][1]; continue; }
    const [ta, va] = kf[j], [tb, vb] = kf[j + 1];
    out[k] = tb > ta ? va + (vb - va) * (t - ta) / (tb - ta) : vb;
  }
}

function smooth(a: Float32Array, half: number): void {
  if (half <= 0) return;
  const src = Float32Array.from(a);
  const n = a.length;
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let k = -half; k <= half; k++) {
      const j = i + k;
      if (j < 0 || j >= n) continue;
      const w = half + 1 - Math.abs(k);
      s += src[j] * w; c += w;
    }
    a[i] = s / c;
  }
}

/** Compile in one go. */
export function compile(src: string, styleIn: VoiceStyle = {}): Compiled {
  const g = compileSteps(src, styleIn);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

/**
 * Resumable compile: a generator that yields between phases so callers can
 * time-slice (each phase is well under a millisecond for typical lines).
 */
export function* compileSteps(src: string, styleIn: VoiceStyle = {}): Generator<void, Compiled, void> {
  const st: Required<VoiceStyle> = { ...DEFAULT_STYLE, ...styleIn };
  const ph = parse(src);
  const syls = syllabify(ph);
  assignDurations(ph, syls, st);

  // ---- timeline ----
  const LEAD = 0.03, TAIL = 0.16;
  let t = LEAD;
  for (const x of ph) {
    x.t0 = t;
    let d = x.dur;
    if (x.cls === 'S' || x.cls === 'A') { x.rel = t + x.dur; d += x.burst + x.asp + x.fric; }
    t += d;
    x.t1 = t;
  }
  const speechEnd = t;
  const total = speechEnd + TAIL;
  const nFrames = Math.ceil(total * SR / FRAME) + 2;
  const times = new Float64Array(nFrames);
  for (let k = 0; k < nFrames; k++) times[k] = k * FRAME / SR;

  const fs = st.formantScale;
  yield;
  // ---- formant targets ----
  const n = ph.length;
  const TS: (FVec | null)[] = new Array(n).fill(null);
  const TE: (FVec | null)[] = new Array(n).fill(null);
  const vec = (f: [number, number, number], b: [number, number, number] | undefined, f4?: number): FVec =>
    [f[0] * fs, f[1] * fs, f[2] * fs, (f4 ?? 3300) * fs, (b ?? [80, 100, 150])[0], (b ?? [80, 100, 150])[1], (b ?? [80, 100, 150])[2]];
  for (let i = 0; i < n; i++) {
    const x = ph[i];
    if (x.cls === 'V' || x.cls === 'G' || x.cls === 'L') { TS[i] = TE[i] = vec(x.d.f, x.d.b, x.d.f4); }
    else if (x.cls === 'D') { TS[i] = vec(x.d.f, x.d.b, x.d.f4); TE[i] = vec(x.d.f2!, x.d.b, x.d.f4); }
  }
  // HH takes next sonorant's target; nasals computed from loci
  const nearestSon = (i: number, dir: -1 | 1): FVec | null => {
    for (let k = i + dir; k >= 0 && k < n; k += dir) {
      if (ph[k].cls === 'P') return null;
      const v = dir > 0 ? TS[k] : TE[k];
      if (v && ph[k].cls !== 'N') return v;
    }
    return null;
  };
  const locusVec = (place: Place, v: FVec, nasal: boolean): FVec => {
    const L = locusFor(place, v[1]);
    if (place === 'glot') return [...v] as FVec;
    const f1 = nasal ? 300 : L.l1 + (v[0] - L.l1) * L.k1;
    const f2 = L.l2 * fs + (v[1] - L.l2 * fs) * L.k2;
    let f3 = L.l3 * fs + (v[2] - L.l3 * fs) * L.k3;
    if (place === 'vel' && v[1] > 1550) f3 = Math.max(f3, f2 + 350);
    if (f3 < f2 + 250) f3 = f2 + 250;
    return [f1, f2, f3, v[3], nasal ? 110 : v[4], nasal ? 300 : v[5], nasal ? 400 : v[6]];
  };
  for (let i = 0; i < n; i++) {
    const x = ph[i];
    if (x.cls === 'N') {
      const l = nearestSon(i, -1), r = nearestSon(i, 1);
      const lv = l ?? r ?? vec(PHONES.AX.f, undefined), rv = r ?? l ?? lv;
      TS[i] = locusVec(x.d.place!, lv, true);
      TE[i] = locusVec(x.d.place!, rv, true);
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    if (ph[i].cls === 'H') {
      const r = nearestSon(i, 1) ?? nearestSon(i, -1) ?? vec(PHONES.AX.f, undefined);
      TS[i] = TE[i] = [...r] as FVec;
    }
  }

  const fkf: Record<FKey, KF> = { f1: [], f2: [], f3: [], f4: [], b1: [], b2: [], b3: [] };
  const push = (time: number, v: FVec, fastOnly = false, slowOnly = false) => {
    for (let k = 0; k < 7; k++) {
      const fast = k === 0 || k >= 4;
      if (fastOnly && !fast) continue;
      if (slowOnly && fast) continue;
      fkf[FORMANT_KEYS[k]].push([time, v[k]]);
    }
  };

  // transition time inside sonorant i on side `dir` (-1 left, +1 right): [slow, fast]
  const transIn = (i: number, dir: -1 | 1): [number, number] => {
    const x = ph[i];
    const o = ph[i + dir];
    if (!o || o.cls === 'P') return [0, 0];
    if (x.cls === 'G' || x.cls === 'L') return [0.35 * x.dur, 0.3 * x.dur];
    if (x.cls === 'H') return [0, 0];
    // vowels / diphthongs
    if (isObs(o.cls)) {
      const L = locusFor(o.d.place!, (TS[i] ?? [0, 1500])[1]);
      let tr = L.tr / 1000;
      if (o.flap) tr *= 0.6;
      let fast = tr * 0.55;
      if (dir < 0 && (o.cls === 'S')) { tr = Math.max(0.012, tr - o.asp * 0.8); fast = Math.max(0.008, fast - o.asp); }
      return [tr, fast];
    }
    if (o.cls === 'N') { const L = locusFor(o.d.place!, (TS[i] ?? [0, 1500])[1]); return [L.tr * 0.8 / 1000, 0.018]; }
    if (o.cls === 'G' || o.cls === 'L') return [0.05, 0.04];
    if (o.cls === 'H') return [0.01, 0.01];
    return [0.4 * x.dur, 0.3 * x.dur];
  };

  for (let i = 0; i < n; i++) {
    const x = ph[i];
    if (x.cls === 'P') continue;
    if (x.cls === 'N') {
      // locus values at the edges (seen by the neighbouring vowels), murmur inside
      const mmF = x.d.mm ?? [280, 1300, 2400];
      const mm: FVec = [mmF[0], mmF[1] * fs, mmF[2] * fs, 3300 * fs, 80, 250, 250];
      const e = Math.min(0.014, 0.3 * (x.t1 - x.t0));
      push(x.t0, TS[i]!); push(x.t0 + e, mm); push(x.t1 - e, mm); push(x.t1, TE[i]!);
      continue;
    }
    if (TS[i]) {
      let [sIn, fIn] = transIn(i, -1);
      let [sOut, fOut] = transIn(i, 1);
      const lim = 0.85 * (x.t1 - x.t0);
      if (sIn + sOut > lim) { const k = lim / (sIn + sOut); sIn *= k; sOut *= k; }
      if (fIn + fOut > lim) { const k = lim / (fIn + fOut); fIn *= k; fOut *= k; }
      const ts = TS[i]!, te = TE[i]!;
      if (x.cls === 'D') {
        const d = x.t1 - x.t0;
        const a = x.t0 + Math.max(sIn, 0.3 * d), b = x.t0 + Math.max(a - x.t0 + 0.01, Math.min(0.85 * d, d - sOut));
        push(x.t0 + sIn, ts, false, true); push(a, ts, false, true);
        push(b, te, false, true); push(x.t1 - sOut, te, false, true);
        push(x.t0 + fIn, ts, true); push(a, ts, true); push(b, te, true); push(x.t1 - fOut, te, true);
      } else {
        push(x.t0 + sIn, ts, false, true); push(x.t1 - sOut, te, false, true);
        push(x.t0 + fIn, ts, true); push(x.t1 - fOut, te, true);
      }
      // sonorant-sonorant boundary keyframe
      const o = ph[i + 1];
      if (o && TS[i + 1] && o.cls !== 'P') {
        let w = 0.5;
        if (o.cls === 'N') w = 1;
        else if (o.cls === 'H') w = 0.3; else if (x.cls === 'H') w = 1;
        else if ((o.cls === 'G' || o.cls === 'L') && isV(x.cls)) w = 0.7;
        else if ((x.cls === 'G' || x.cls === 'L') && isV(o.cls)) w = 0.3;
        const a = TE[i]!, b = TS[i + 1]!;
        const v = a.map((av, k) => av + (b[k] - av) * w) as FVec;
        push(x.t1, v);
      }
    } else if (isObs(x.cls)) {
      const l = nearestSon(i, -1);
      let r = nearestSon(i, 1);
      const place = x.d.place!;
      // velar closure fronting is set by the vowel even across a liquid (/kl/, /gl/, /kr/)
      if (place === 'vel' && ph[i + 1] && (ph[i + 1].cls === 'L' || ph[i + 1].cls === 'G')) {
        for (let k = i + 2; k < n && ph[k].cls !== 'P'; k++) if (isV(ph[k].cls)) { r = TS[k]; break; }
      }
      const lv = l ?? r ?? vec(PHONES.AX.f, undefined), rv = r ?? l ?? lv;
      const left = locusVec(place, lv, false), right = locusVec(place, rv, false);
      const relT = x.cls === 'F' ? x.t1 : x.rel;
      push(x.t0, left);
      push(Math.max(x.t0 + 0.001, relT), right);
      if (x.cls === 'A') push(x.t1, right);
    }
  }

  yield;
  // ---- amplitude / source segments ----
  const segs: ASeg[] = [];
  const add = (t0: number, t1: number, spec: ASpec, ramp: number) => { if (t1 > t0 + 1e-6) segs.push({ t0, t1, spec, ramp }); };
  for (let i = 0; i < n; i++) {
    const x = ph[i];
    const prev = ph[i - 1];
    const prevVoiced = prev && prev.cls !== 'P' && prev.d.voiced && !(prev.cls === 'S' && !prev.flap);
    const nextVoiced = ph[i + 1] && ph[i + 1].cls !== 'P' && ph[i + 1].d.voiced;
    const sy = x.syl >= 0 ? syls[x.syl] : undefined;
    switch (x.cls) {
      case 'P': add(x.t0, x.t1, {}, 0.02); break;
      case 'V': case 'D': {
        let av = x.d.av ?? 60;
        if (x.stress === 0) av -= 3;
        if (x.emph) av += 2;
        const ramp = !prev || prev.cls === 'P' ? 0.008 : prev.cls === 'S' ? 0.006 : prev.cls === 'H' ? 0.02 : 0.012;
        add(x.t0, x.t1, { av, oqx: x.emph ? -0.06 : 0, tlx: x.emph ? -2 : x.stress === 0 ? 2 : 0 }, ramp);
        break;
      }
      case 'G': case 'L': {
        const av = (x.d.av ?? 57) - (sy && sy.stress === 0 ? 2 : 0) - (x.p === 'L' && !x.onset ? 3 : 0);
        if (x.devoice > 0) {
          const tm = x.t0 + (x.t1 - x.t0) * x.devoice;
          add(x.t0, tm, { ah: 50, b1x: 150 }, 0.004);
          add(tm, x.t1, { av }, 0.012);
        } else add(x.t0, x.t1, { av }, isV(prev?.cls ?? 'P') ? 0.025 : 0.012);
        break;
      }
      case 'N':
        add(x.t0, x.t1, { av: x.d.av ?? 56, fnz: x.d.nz ?? 1000 }, 0.01);
        break;
      case 'H':
        if (prev && isV(prev.cls) && prev.word === x.word && ph[i + 1] && isV(ph[i + 1].cls)) {
          // word-internal intervocalic /h/ is breathy-voiced
          add(x.t0, x.t1, { av: 50, ah: 48, oqx: 0.2, tlx: 6, b1x: 150, b2x: 40, b3x: 60 }, 0.02);
        } else add(x.t0, x.t1, { ah: 46, b1x: 220, b2x: 60, b3x: 80 }, 0.015);
        break;
      case 'F': {
        const fr = fricSpec(x.d.fr);
        const finalObs = !ph[i + 1] || ph[i + 1].cls === 'P';
        if (x.d.voiced) {
          if (finalObs) {
            // phrase-final voiced fricative: voicing dies away during the frication
            const tm = x.t0 + 0.45 * (x.t1 - x.t0);
            add(x.t0, tm, { ...fr, av: (x.d.av ?? 48) - 4, tlx: 8 }, 0.012);
            add(tm, x.t1, { ...fr, af: (fr.af ?? 0) - 2 }, 0.03);
            break;
          }
          fr.av = (x.d.av ?? 48) - (prevVoiced ? 0 : 6); fr.tlx = 8;
        }
        add(x.t0, x.t1, fr, x.p === 'S' || x.p === 'SH' ? 0.018 : 0.012);
        break;
      }
      case 'S': case 'A': {
        // closure
        const clos: ASpec = {};
        if (x.flap) { clos.av = 46; clos.tlx = 10; }
        else if (x.d.voiced && prevVoiced) { clos.av = 42; clos.tlx = 18; }
        add(x.t0, x.rel, clos, x.flap ? 0.006 : 0.01);
        if (x.d.voiced && !prevVoiced && prev && prev.cls !== 'P' && !x.flap && x.rel - x.t0 > 0.03) {
          // short pre-voicing at the end of the closure
          segs[segs.length - 1].t1 = x.rel - 0.02;
          add(x.rel - 0.02, x.rel, { av: 38, tlx: 18 }, 0.008);
        }
        if (x.burst > 0) {
          // transient: full level for the first ~40%, then decaying into aspiration
          const b = fricSpec(x.d.bu);
          if (x.d.voiced) { b.av = 44; b.tlx = 10; }
          const tm = x.rel + Math.max(0.003, x.burst * 0.4);
          add(x.rel, tm, b, 0.001);
          if (x.rel + x.burst > tm + 0.001) add(tm, x.rel + x.burst, { ...b, af: (b.af ?? 0) - 9 }, 0.003);
        }
        if (x.cls === 'A') {
          const f = fricSpec(x.d.fr);
          const finalObs = !ph[i + 1] || ph[i + 1].cls === 'P';
          if (x.d.voiced && !finalObs && prevVoiced) { f.av = 46; f.tlx = 8; }
          add(x.rel + x.burst, x.t1, f, 0.004);
        } else if (x.asp > 0.007) {
          const final = !x.onset && (!ph[i + 1] || ph[i + 1].cls === 'P');
          add(x.rel + x.burst, x.t1, { ah: final ? 46 : 50, b1x: 250, b2x: 40, b3x: 60 }, 0.003);
        } else if (x.asp > 0) {
          add(x.rel + x.burst, x.t1, { ah: 50, av: x.d.voiced ? 50 : 0 }, 0.003);
        }
        break;
      }
    }
  }
  add(speechEnd, total, {}, 0.03);
  segs.sort((a, b) => a.t0 - b.t0);

  const akf: Record<AKey, KF> = {} as Record<AKey, KF>;
  for (const k of AMP_KEYS) akf[k] = [];
  for (let s = 0; s < segs.length; s++) {
    const g = segs[s];
    const rIn = g.ramp;
    const rOut = s + 1 < segs.length ? segs[s + 1].ramp : 0.02;
    const d = g.t1 - g.t0;
    const a = g.t0 + Math.min(rIn / 2, d / 2), b = g.t1 - Math.min(rOut / 2, d / 2);
    for (const k of AMP_KEYS) {
      let v = g.spec[k] ?? AMP_DEFAULT[k];
      if (DB_KEYS.has(k)) v = dbToLin(v);
      akf[k].push([a, v], [Math.max(a, b), v]);
    }
  }

  yield;
  // ---- render tracks ----
  const tr = makeTracks(nFrames);
  for (const k of FORMANT_KEYS) sampleKF(fkf[k], times, tr[k], k === 'f4' ? 3300 : 500);
  for (const k of ['f1', 'f2', 'f3', 'f4'] as const) smooth(tr[k], 4);
  for (const k of ['b1', 'b2', 'b3'] as const) smooth(tr[k], 2);
  yield;
  const tmp = new Float32Array(nFrames);
  const ampTo = (k: AKey, dst: Float32Array) => sampleKF(akf[k], times, dst, AMP_DEFAULT[k]);
  ampTo('av', tr.av); ampTo('ah', tr.ah); ampTo('af', tr.af);
  ampTo('a2', tr.a2); ampTo('a3', tr.a3); ampTo('a4', tr.a4); ampTo('a5', tr.a5); ampTo('a6', tr.a6); ampTo('ab', tr.ab);
  ampTo('f6', tr.f6); ampTo('bp6', tr.bp6); ampTo('fnz', tr.fnz);
  // nasalise the vowel portions next to nasals (zero moves above the nasal pole)
  for (let i = 0; i < n; i++) {
    if (ph[i].cls !== 'N') continue;
    const sides: Array<[number, number]> = [];
    if (ph[i - 1] && isV(ph[i - 1].cls)) sides.push([ph[i].t0 - 0.07, ph[i].t0]);
    if (ph[i + 1] && isV(ph[i + 1].cls)) sides.push([ph[i].t1, ph[i].t1 + 0.05]);
    for (const [a, b] of sides) {
      for (let k = Math.max(0, Math.floor(a * SR / FRAME)); k < nFrames && times[k] <= b; k++) {
        const u = times[k] < ph[i].t0 ? (times[k] - a) / (b - a) : 1 - (times[k] - a) / (b - a);
        if (tr.fnz[k] < 300) tr.fnz[k] = 270 + 170 * Math.max(0, Math.min(1, u));
      }
    }
  }
  ampTo('b1x', tmp); for (let k = 0; k < nFrames; k++) tr.b1[k] += tmp[k];
  ampTo('b2x', tmp); for (let k = 0; k < nFrames; k++) tr.b2[k] += tmp[k];
  ampTo('b3x', tmp); for (let k = 0; k < nFrames; k++) tr.b3[k] += tmp[k];
  const oqx = new Float32Array(nFrames), tlx = new Float32Array(nFrames);
  ampTo('oqx', oqx); ampTo('tlx', tlx);
  smooth(oqx, 6); smooth(tlx, 6);

  yield;
  // phrase-final voicing decay (breathy release)
  let lastV = -1;
  for (let k = nFrames - 1; k >= 0; k--) if (tr.av[k] > 0.05) { lastV = k; break; }
  let lastVowel = -1;
  for (let i = n - 1; i >= 0; i--) if (isV(ph[i].cls)) { lastVowel = i; break; }
  if (lastV > 0 && lastVowel >= 0) {
    const vEnd = lastV * FRAME / SR;
    const fadeLen = Math.min(0.12, 0.35 * (ph[lastVowel].t1 - ph[lastVowel].t0) + 0.04);
    for (let k = 0; k <= lastV; k++) {
      const tt = times[k];
      if (tt > vEnd - fadeLen) {
        const g = Math.max(0, (vEnd - tt) / fadeLen);
        tr.av[k] *= 0.25 + 0.75 * g;
        oqx[k] += 0.15 * (1 - g);
        tlx[k] += 6 * (1 - g);
      }
    }
  }

  for (let k = 0; k < nFrames; k++) {
    tr.oq[k] = 0.5 + oqx[k];
    tr.tl[k] = 3 + tlx[k];
    tr.fl[k] = 1.2;
    tr.f5[k] = 3850 * fs;
    tr.b4[k] = 250; tr.b5[k] = 300;
    tr.fnp[k] = 270; tr.bnp[k] = 100; tr.bnz[k] = 110;
  }

  yield;
  // ---- intonation ----
  buildPitch(ph, syls, st, times, tr.f0, speechEnd);

  return {
    tracks: tr, nFrames, duration: total,
    phones: ph.map(x => ({ p: x.p, t0: x.t0, t1: x.t1, stress: x.stress, emph: x.emph })),
  };
}

function cosRamp(x: number): number { return x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x); }

function buildPitch(ph: Ph[], syls: Syl[], st: Required<VoiceStyle>, times: Float64Array, f0: Float32Array, speechEnd: number): void {
  const T0 = ph.length ? ph[0].t0 : 0;
  const span = Math.max(0.2, speechEnd - T0);
  const hasEmph = syls.some(s => s.emph > 0);
  interface Acc { a: number; tr0: number; tp: number; th: number; te: number; vib: boolean; final: boolean }
  const accs: Acc[] = [];
  let lastAccIdx = -1;
  for (let s = 0; s < syls.length; s++) {
    const sy = syls[s];
    const v = ph[sy.vowel];
    let a = 0;
    if (sy.emph > 0) a = st.emphSt * (1 + 0.15 * (sy.emph - 1));
    else if (sy.stress === 1) a = hasEmph ? st.accentSt * 0.8 : st.accentSt;
    else if (sy.stress === 2) a = 1.2;
    if (a <= 0) continue;
    const vd = v.t1 - v.t0;
    const on = ph[sy.first].t0;
    const emph = sy.emph > 0;
    accs.push({
      a,
      tr0: Math.min(on, v.t0) - 0.03,
      tp: v.t0 + (emph ? 0.32 : 0.45) * vd,
      th: v.t0 + (emph ? 0.6 : 0.6) * vd,
      te: v.t1 + 0.07,
      vib: emph && vd > 0.2,
      final: false,
    });
    lastAccIdx = accs.length - 1;
  }
  if (lastAccIdx >= 0 && st.final === 'fall') accs[lastAccIdx].final = true;
  const base0 = 4, base1 = st.final === 'rise' ? 3 : 1;
  const finalLow = -3.5;
  const ref = st.pitch;
  for (let k = 0; k < times.length; k++) {
    const t = times[k];
    const u = Math.min(1, Math.max(0, (t - T0) / span));
    let s = base0 + (base1 - base0) * u;
    let acc = 0;
    let override: number | null = null;
    for (const A of accs) {
      let v = 0;
      if (t <= A.tr0) v = 0;
      else if (t < A.tp) v = A.a * cosRamp((t - A.tr0) / (A.tp - A.tr0));
      else if (t < A.th) v = A.a;
      else if (A.final) {
        override = A.a + (finalLow - A.a) * cosRamp((t - A.th) / Math.max(0.03, speechEnd - A.th));
        continue;
      } else v = A.a * (1 - cosRamp((t - A.th) / Math.max(0.03, A.te - A.th)));
      if (A.vib && t > A.tp && t < A.th) v += 0.35 * Math.sin(2 * Math.PI * 5.5 * (t - A.tp));
      acc = Math.max(acc, v);
    }
    if (override !== null) acc = override;
    if (st.final === 'rise' && t > speechEnd - 0.25) acc += 3 * cosRamp((t - (speechEnd - 0.25)) / 0.25);
    s += acc;
    f0[k] = ref * Math.pow(2, s / 12);
  }
  // micro-prosody: raised onset after voiceless obstruents
  for (let i = 1; i < ph.length; i++) {
    const x = ph[i], p = ph[i - 1];
    if (!isV(x.cls) || !isObs(p.cls) || p.d.voiced) continue;
    for (let k = 0; k < times.length; k++) {
      const dt = times[k] - x.t0;
      if (dt >= 0 && dt < 0.06) f0[k] *= Math.pow(2, (1.0 * (1 - dt / 0.06)) / 12);
    }
  }
  smooth(f0, 5);
}
