/** Pitched instruments, rendered note by note. Plucked / struck ones are modal, sustained ones seamless wavetable loops. */
import { SR, TAU, buf, burst, drive, fade, filt, level, modal, mtof, noise, rng, scale, sweep, trim, type Mode, type Rng, type Sample } from './dsp';

export interface InstInfo {
  /** sustained (looped) or one-shot */
  hold: boolean;
  /** release time after the note ends, s */
  rel: number;
  octave: number;
  reverb: number;
  /** balance trim on top of the loudness levelling */
  gain: number;
  range: [number, number];
  spring?: number;
  tremolo?: number;
  /** seconds a glide ("~") takes */
  glide?: number;
  render: (f: number, r: Rng, midi: number) => Sample;
}

// ------------------------------------------------------------------ plucked and struck
interface Pluck { f: number; len: number; n: number; B?: number; pos: number; pick?: number; tilt: number; t1: number; damp: number; bright: number; pair?: number; bend?: number; vib?: number }
function pluck(p: Pluck, r: Rng) {
  const out = buf(p.len), modes: Mode[] = [];
  for (let n = 1; n <= p.n; n++) {
    const f = p.f * n * Math.sqrt(1 + (p.B ?? 0.00006) * n * n);
    if (f > 14000) break;
    const a = (Math.sin(n * Math.PI * p.pos) * (p.pick ? 1.6 * Math.sin(n * Math.PI * p.pick) : 1)) / Math.pow(n, p.tilt) / Math.sqrt(1 + Math.pow(f / p.bright, 4));
    const t = p.t1 / (1 + p.damp * Math.pow(f / 1000, 1.25)), d = (p.pair ?? 0.7) * (0.6 + r() * 0.8);
    modes.push({ f, a: a * 0.65, t }, { f: f * Math.pow(2, d / 1200), a: a * 0.35, t: t * 1.5 });
  }
  const bend = p.bend ?? 0;
  modal(out, modes, 0, bend ? t => 1 + bend * Math.exp(-t / 0.028) : undefined);
  return out;
}
const one = (x: Float32Array, f: number, target = 0.12, win = 0.35): Sample => level({ ch: [trim(x)], freq: f }, target, 0, win);
const struck = (f: number, len: number, m: [number, number, number][]) => { const o = buf(len); modal(o, m.map(([k, a, t]) => ({ f: f * k, a, t }))); return o; };

// ------------------------------------------------------------------ sustained
interface SVoice { c: number; g: number; pan?: number; vib?: number; rate?: number }
interface Sus {
  f: number; A: number; L: number; voices: SVoice[];
  /** amplitude of harmonic n at frequency f */
  harm: (n: number, f: number) => number;
  attack: number;
  vibIn?: number;
  scoop?: number;
  cut?: (t: number) => number; q?: number;
  breath?: { a: number; f: number; q: number; chiff?: number }[];
  am?: { rate: number; depth: number }[];
  stereo?: boolean;
  post?: (x: Float32Array) => void;
  target?: number;
}
function wave(f: number, harm: Sus['harm'], r: Rng) {
  const N = 2048, t = new Float32Array(N + 1), top = Math.min(900, Math.floor(13000 / f));
  for (let n = 1; n <= top; n++) {
    const a = harm(n, f * n);
    if (Math.abs(a) < 1e-4) continue;
    const ph = n < 2 ? 0 : r() * TAU, w = (TAU * n) / N, c = Math.cos(w), s = Math.sin(w);
    let re = Math.cos(ph) * a, im = Math.sin(ph) * a;
    for (let i = 0; i < N; i++) { t[i] += im; const u = re * c - im * s; im = re * s + im * c; re = u; }
  }
  t[N] = t[0];
  return t;
}
/** Everything periodic is snapped to whole cycles of the loop length, so the loop has no seam at all. */
function sustain(p: Sus, r: Rng): Sample {
  const snap = (hz: number) => Math.max(1, Math.round(hz * p.L)) / p.L;
  const a = Math.round(p.A * SR), l = Math.round(p.L * SR), n = a + l + 64;
  const chs = p.stereo ? [new Float32Array(n), new Float32Array(n)] : [new Float32Array(n)];
  const tbls = new Map<number, Float32Array>();
  for (const v of p.voices) {
    const oct = Math.round(v.c / 1200), fv = snap(p.f * Math.pow(2, v.c / 1200));
    if (!tbls.has(oct)) tbls.set(oct, wave(p.f * Math.pow(2, oct), p.harm, r));
    const tab = tbls.get(oct)!, rate = snap(v.rate ?? 5.3), vp = r() * TAU, dep = ((v.vib ?? 0) * Math.LN2) / 1200, gl = v.g * Math.cos(((v.pan ?? 0) + 1) * Math.PI / 4), gr = v.g * Math.sin(((v.pan ?? 0) + 1) * Math.PI / 4);
    let ph = r();
    const base = fv / SR, vin = Math.min(p.vibIn ?? 0.15, p.A / 1.5), [L, R] = chs;
    for (let i = 0; i < n; i += 16) {
      const t = i / SR, on = Math.min(1, Math.max(0, (t - vin * 0.4) / vin)), sc = p.scoop ? p.scoop * Math.exp(-t / 0.035) : 0;
      const inc = base * (1 + dep * on * Math.sin(TAU * rate * t + vp) + sc), e = Math.min(n, i + 16);
      for (let j = i; j < e; j++) {
        const x = ph * 2048, k = x | 0, s = tab[k] + (tab[k + 1] - tab[k]) * (x - k);
        if (R) { L[j] += s * gl; R[j] += s * gr; } else L[j] += s * v.g;
        ph += inc; if (ph >= 1) ph -= 1;
      }
    }
  }
  for (const x of chs) {
    if (p.cut) sweep(x, p.cut, p.q ?? 0.7);
    for (const b of p.breath ?? []) {
      const per = noise(l, r), y = new Float32Array(n);
      for (let i = 0; i < n; i++) y[i] = per[(i + l - (a % l)) % l];
      filt(y, 'bp', b.f, b.q);
      for (let i = 0; i < n; i++) x[i] += y[i] * b.a * (1 + (b.chiff ?? 0) * Math.exp(-i / (0.03 * SR)));
    }
    for (const m of p.am ?? []) { const w = (TAU * snap(m.rate)) / SR; for (let i = 0; i < n; i++) x[i] *= 1 - m.depth * 0.5 * (1 - Math.cos(w * i)); }
    p.post?.(x);
    const at = p.attack * SR;
    for (let i = 0; i < at && i < n; i++) { const u = i / at; x[i] *= u * u * (3 - 2 * u); }
  }
  const s: Sample = { ch: chs, loop: [a, a + l], freq: snap(p.f) };
  return level(s, p.target ?? 0.1, p.A * 0.5, p.A + p.L, 0.9);
}
const formant = (f: number, F: [number, number, number][]) => { let a = 0; for (const [c, w, g] of F) a += g / (1 + Math.pow((f - c) / w, 2)); return a; };
const rolloff = (f: number, c: number, k = 4) => 1 / Math.sqrt(1 + Math.pow(f / c, k));
const ensemble = (n: number, cents: number, vib: number, r: Rng, width = 0.8): SVoice[] =>
  Array.from({ length: n }, (_, i) => ({ c: (i / (n - 1) - 0.5) * 2 * cents + (r() - 0.5) * 3, g: 1 / Math.sqrt(n), pan: (((i * 3) % n) / (n - 1) - 0.5) * 2 * width, vib: vib * (0.7 + r() * 0.6), rate: 4.6 + r() * 1.7 }));

const strings = (f: number, r: Rng, o: Partial<Sus> = {}) => sustain({
  f, A: 0.5, L: 3, voices: ensemble(7, 13, 11, r), stereo: true, attack: 0.16, vibIn: 0.3,
  harm: (n, h) => (1 / n) * (0.55 + formant(h, [[480, 260, 0.6], [1150, 420, 0.5], [2500, 800, 0.35]])) * rolloff(h, 3600),
  cut: t => 900 + 4200 * (1 - Math.exp(-t / 0.12)), ...o,
}, r);
const choir = (f: number, r: Rng, F: [number, number, number][], dark: number) => sustain({
  f, A: 0.55, L: 3, voices: ensemble(7, 15, 17, r, 0.9), stereo: true, attack: 0.14, vibIn: 0.35, scoop: -0.012,
  harm: (n, h) => (1 / Math.pow(n, 0.75)) * (0.06 + formant(h, F)) * rolloff(h, dark),
  breath: [{ a: 0.05, f: 1800, q: 0.8, chiff: 1.5 }],
}, r);
const brass = (f: number, r: Rng, o: { n?: number; top: number; settle: number; low?: number; det?: number; vib?: number }) => sustain({
  f, A: 0.6, L: 2, stereo: (o.n ?? 3) > 1, attack: 0.026, vibIn: 0.5, scoop: -0.022,
  voices: (o.n ?? 3) > 1 ? ensemble(o.n ?? 3, o.det ?? 6, o.vib ?? 5, r, 0.45) : [{ c: 0, g: 1, vib: o.vib ?? 9, rate: 5.4 }],
  harm: (n, h) => (1 / Math.pow(n, 0.55)) * (0.5 + formant(h, [[o.low ?? 620, 420, 0.9], [1350, 500, 0.45]])) * rolloff(h, 3400, 5),
  cut: t => o.settle + f * 1.2 + (o.top - o.settle) * Math.exp(-Math.pow((t - 0.055) / 0.1, 2)) - (t < 0.03 ? (0.03 - t) * 30000 : 0), q: 0.75,
  breath: [{ a: 0.012, f: 1500, q: 0.7, chiff: 5 }], post: x => { drive(x, 0.5); },
}, r);

const D = (x: Partial<InstInfo> & Pick<InstInfo, 'render'>): InstInfo => ({ hold: false, rel: 0.12, octave: 4, reverb: 0.2, gain: 1, range: [36, 96], ...x });

function guitar(f: number, r: Rng, muted: boolean) {
  const hi = Math.pow(220 / f, 0.35);
  const x = pluck({ f, len: muted ? 0.6 : 3.4, n: 40, B: 0.00005, pos: 0.14, pick: 0.11, tilt: muted ? 0.75 : 0.62, t1: muted ? 0.3 : 4.2 * hi, damp: muted ? 2.5 : 1.1, bright: muted ? 1500 : 3000, pair: 0.9, bend: muted ? 0.004 : 0.0065 }, r);
  burst(x, r, { len: 0.012, a: muted ? 0.16 : 0.1, type: 'bp', f: 1900, q: 0.7 });
  if (muted) burst(x, r, { len: 0.04, a: 0.12, type: 'lp', f: 260 });
  scale(x, 0.9 / Math.max(1e-6, x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  drive(x, 1.15, 0.06);
  filt(x, 'hp', 85); filt(x, 'peak', 190, 0.9, 2.5); filt(x, 'peak', 1700, 0.8, 4); filt(x, 'lp', 4600, 0.8); filt(x, 'lp', 6500, 0.6);
  return one(x, f, 0.12, muted ? 0.16 : 0.4);
}

export const INSTRUMENTS: Record<string, InstInfo> = {
  uprightBass: D({
    octave: 2, rel: 0.09, reverb: 0.06, range: [26, 60], render: (f, r) => {
      const x = pluck({ f, len: 1.9, n: 26, B: 0.00012, pos: 0.22, tilt: 0.85, t1: 2.0, damp: 2.6, bright: 1100, pair: 1.2, bend: 0.012 }, r);
      burst(x, r, { len: 0.05, a: 0.5, type: 'lp', f: 240 }); burst(x, r, { len: 0.014, a: 0.12, type: 'bp', f: 1300, q: 0.8 });
      filt(x, 'peak', 98, 1.2, 3); filt(x, 'peak', 720, 0.9, 4.5); filt(x, 'hp', 32);
      scale(x, 0.5); drive(x, 1.3, 0.08); filt(x, 'lp', 3200);
      return one(x, f, 0.13, 0.4);
    },
  }),
  electricBass: D({
    octave: 2, rel: 0.08, reverb: 0.04, range: [26, 60], render: (f, r) => {
      const x = pluck({ f, len: 2.6, n: 34, pos: 0.12, pick: 0.21, tilt: 0.75, t1: 3.2, damp: 1.6, bright: 1700, bend: 0.005 }, r);
      burst(x, r, { len: 0.012, a: 0.12, type: 'bp', f: 1500, q: 0.8 });
      scale(x, 0.6); drive(x, 1.4, 0.05); filt(x, 'peak', 800, 1, 3); filt(x, 'lp', 3000); filt(x, 'hp', 30);
      return one(x, f, 0.13, 0.4);
    },
  }),
  synthBass: D({
    octave: 2, rel: 0.06, reverb: 0.03, hold: true, range: [24, 60], render: (f, r) => sustain({
      f, A: 0.7, L: 2, voices: [{ c: -4, g: 0.6 }, { c: 4, g: 0.6 }], attack: 0.004, harm: (n, h) => (n === 1 ? 1.5 : 1 / n) * rolloff(h, 5000),
      cut: t => 320 + f * 2 + 1500 * Math.exp(-t / 0.11), q: 1.3, post: x => { drive(x, 0.9); },
    }, r),
  }),
  surfGuitar: D({ rel: 0.14, reverb: 0.1, spring: 0.42, tremolo: 0.3, range: [38, 88], glide: 0.07, render: (f, r) => guitar(f, r, false) }),
  mutedGuitar: D({ octave: 3, rel: 0.05, reverb: 0.05, spring: 0.18, range: [38, 80], render: (f, r) => guitar(f, r, true) }),
  nylonGuitar: D({
    rel: 0.2, range: [38, 86], render: (f, r) => {
      const x = pluck({ f, len: 2.4, n: 28, pos: 0.28, tilt: 1.15, t1: 2.6, damp: 1.8, bright: 2400 }, r);
      burst(x, r, { len: 0.02, a: 0.14, type: 'lp', f: 900 });
      filt(x, 'peak', 115, 2, 4); filt(x, 'peak', 225, 2, 3); filt(x, 'peak', 420, 1.5, 2);
      return one(x, f);
    },
  }),
  steelGuitar: D({
    rel: 0.2, range: [38, 88], render: (f, r) => {
      const x = pluck({ f, len: 3, n: 40, B: 0.00008, pos: 0.17, tilt: 0.95, t1: 3.6, damp: 0.9, bright: 5000, pair: 1 }, r);
      burst(x, r, { len: 0.012, a: 0.12, type: 'bp', f: 3000, q: 0.7 });
      filt(x, 'peak', 110, 2, 3); filt(x, 'peak', 210, 2, 3); filt(x, 'lp', 8000);
      return one(x, f);
    },
  }),
  banjo: D({
    rel: 0.08, reverb: 0.12, range: [48, 91], render: (f, r) => {
      const x = pluck({ f, len: 1.2, n: 32, B: 0.00008, pos: 0.1, tilt: 0.6, t1: 1.1, damp: 1.1, bright: 4200, pair: 1.5 }, r);
      burst(x, r, { len: 0.018, a: 0.25, type: 'bp', f: 700, q: 1.2 });
      filt(x, 'hp', 190); filt(x, 'peak', 620, 1.2, 5); filt(x, 'peak', 1500, 1, 3); filt(x, 'lp', 6500);
      return one(x, f, 0.12, 0.2);
    },
  }),
  harp: D({
    rel: 0.7, reverb: 0.35, range: [36, 96], render: (f, r) => {
      const x = pluck({ f, len: 3, n: 22, pos: 0.42, tilt: 1.4, t1: 3.4, damp: 1.1, bright: 3200, pair: 0.5 }, r);
      burst(x, r, { len: 0.01, a: 0.06, type: 'bp', f: 1200 });
      return one(x, f);
    },
  }),
  pizzicato: D({
    rel: 0.25, reverb: 0.3, range: [36, 88], render: (f, r) => {
      const x = pluck({ f, len: 0.9, n: 22, pos: 0.2, tilt: 1.0, t1: 0.62, damp: 1.6, bright: 2200, pair: 4, bend: 0.006 }, r);
      burst(x, r, { len: 0.03, a: 0.2, type: 'bp', f: 420, q: 1 });
      filt(x, 'peak', 290, 1.5, 4); filt(x, 'peak', 560, 1.5, 3);
      return one(x, f, 0.12, 0.2);
    },
  }),
  piano: D({
    rel: 0.16, range: [28, 100], render: (f, r) => {
      const x = pluck({ f, len: 3, n: 34, B: 0.0003 * Math.pow(f / 261, 0.8), pos: 0.12, tilt: 1.0, t1: 4 * Math.pow(261 / f, 0.5), damp: 1.0, bright: 3300, pair: 2.2 }, r);
      burst(x, r, { len: 0.03, a: 0.12, type: 'bp', f: 340, q: 0.8 }); filt(x, 'lp', 7000);
      return one(x, f);
    },
  }),
  epiano: D({
    rel: 0.15, range: [33, 96], render: (f, r) => {
      const x = struck(f, 3, [[1, 1, 4], [2, 0.12, 2.4], [3, 0.05, 1.5], [7.1, 0.1, 0.35], [13.2, 0.03, 0.12]]);
      burst(x, r, { len: 0.012, a: 0.08, type: 'lp', f: 900 });
      scale(x, 0.7); drive(x, 1.25, 0.35); filt(x, 'hp', 40); filt(x, 'lp', 6000);
      return one(x, f);
    },
  }),
  vibraphone: D({
    octave: 5, rel: 0.6, reverb: 0.35, range: [48, 96], render: (f, r) => {
      const x = struck(f, 3.6, [[1, 1, 5], [3.984, 0.17, 1.3], [10.1, 0.04, 0.35]]);
      burst(x, r, { len: 0.016, a: 0.1, type: 'lp', f: 700 });
      for (let i = 0; i < x.length; i++) x[i] *= 1 - 0.2 * (0.5 - 0.5 * Math.cos((TAU * 5.2 * i) / SR));
      return one(x, f, 0.11);
    },
  }),
  marimba: D({
    rel: 0.3, range: [40, 96], render: (f, r) => {
      const x = struck(f, 1.3, [[1, 1, 1.5 * Math.pow(262 / f, 0.5)], [3.93, 0.28, 0.25], [9.3, 0.08, 0.08]]);
      burst(x, r, { len: 0.02, a: 0.16, type: 'bp', f: 520, q: 0.8 });
      return one(x, f, 0.11, 0.2);
    },
  }),
  xylophone: D({
    octave: 5, rel: 0.2, range: [55, 103], render: (f, r) => {
      const x = struck(f, 0.8, [[1, 1, 0.55], [3.0, 0.4, 0.22], [6.1, 0.14, 0.09], [9.9, 0.05, 0.05]]);
      burst(x, r, { len: 0.008, a: 0.16, type: 'bp', f: 2200, q: 0.8 });
      return one(x, f, 0.1, 0.15);
    },
  }),
  celesta: D({
    octave: 5, rel: 0.5, reverb: 0.35, range: [55, 103], render: (f, r) => {
      const x = struck(f, 2.4, [[1, 1, 2.6], [2.01, 0.1, 1.2], [4.1, 0.16, 0.6], [8.6, 0.03, 0.15]]);
      burst(x, r, { len: 0.012, a: 0.07, type: 'lp', f: 1500 });
      return one(x, f, 0.1);
    },
  }),
  musicBox: D({
    octave: 5, rel: 0.8, reverb: 0.4, range: [60, 103], render: (f, r) => {
      const x = struck(f, 2.6, [[1, 1, 2.8], [1.003, 0.25, 2.2], [2.0, 0.1, 1.2], [6.27, 0.09, 0.4], [3.02, 0.05, 0.8]]);
      burst(x, r, { len: 0.006, a: 0.12, type: 'bp', f: 3000, q: 1 });
      return one(x, f, 0.1);
    },
  }),
  tubularBells: D({
    rel: 1.2, reverb: 0.4, range: [48, 86], render: (f, r) => {
      const x = struck(f, 4, [[0.5, 0.12, 3.5], [1, 0.55, 4.5], [1.004, 0.2, 4], [2, 0.6, 3.6], [2.99, 0.4, 2.4], [4.17, 0.25, 1.5], [5.43, 0.12, 0.9], [6.8, 0.06, 0.5]]);
      burst(x, r, { len: 0.012, a: 0.2, type: 'bp', f: 1800, q: 0.8 });
      return one(x, f, 0.1);
    },
  }),
  /** solenoid-struck chime bars of an electro-mechanical machine */
  chime: D({
    octave: 5, rel: 1.2, reverb: 0.22, range: [60, 100], render: (f, r) => {
      const x = struck(f, 2.6, [[1, 1, 2.3], [1.0025, 0.3, 1.8], [2.756, 0.34, 0.95], [5.404, 0.13, 0.4], [8.93, 0.03, 0.12]]);
      burst(x, r, { len: 0.007, a: 0.2, type: 'bp', f: 1700, q: 0.8 }); burst(x, r, { len: 0.04, a: 0.1, type: 'lp', f: 300 });
      fade(x, 0.0012, 0);
      return one(x, f, 0.1);
    },
  }),
  timpani: D({
    octave: 2, rel: 0.5, reverb: 0.3, range: [33, 60], render: (f, r) => {
      const x = struck(f, 2.2, [[1, 1, 2], [1.5, 0.6, 1.5], [1.99, 0.35, 1.1], [2.44, 0.2, 0.8], [2.89, 0.1, 0.6]]);
      burst(x, r, { len: 0.06, a: 0.5, type: 'lp', f: 420 });
      return one(x, f, 0.13);
    },
  }),
  accordion: D({
    hold: true, rel: 0.07, reverb: 0.16, range: [41, 93], render: (f, r) => sustain({
      f, A: 0.25, L: 2, attack: 0.038, voices: [{ c: -8, g: 0.5 }, { c: 1, g: 0.45 }, { c: 9, g: 0.5 }, { c: 1200, g: 0.16 }],
      harm: (n, h) => (1 / Math.pow(n, 0.7)) * (0.35 + formant(h, [[560, 380, 0.7], [1450, 480, 0.5], [2700, 500, 0.16]])) * rolloff(h, 3600) * (n % 2 ? 1 : 0.8),
      cut: t => 1600 + 3600 * (1 - Math.exp(-t / 0.05)), breath: [{ a: 0.02, f: 1800, q: 0.7, chiff: 3 }],
    }, r),
  }),
  reedOrgan: D({
    hold: true, rel: 0.14, range: [36, 93], render: (f, r) => sustain({
      f, A: 0.3, L: 2.5, attack: 0.085, voices: [{ c: -3, g: 0.6 }, { c: 4, g: 0.5 }, { c: -1200, g: 0.3 }], harm: (n, h) => (1 / n) * (0.5 + formant(h, [[420, 300, 0.7], [1100, 400, 0.3]])) * rolloff(h, 2600),
      breath: [{ a: 0.03, f: 900, q: 0.6 }],
    }, r),
  }),
  organ: D({
    hold: true, rel: 0.05, range: [36, 96], render: (f, r) => {
      const bars: Record<number, number> = { 1: 0.75, 2: 1, 3: 0.6, 4: 0.55, 6: 0.22, 8: 0.26, 12: 0.06, 16: 0.08 };
      return sustain({
        f: f / 2, A: 0.2, L: 3, attack: 0.005, voices: [{ c: 0, g: 0.6, vib: 8, rate: 6.67, pan: -0.5 }, { c: 2, g: 0.5, vib: 9, rate: 6.67, pan: 0.5 }], vibIn: 0.1, stereo: true,
        harm: n => bars[n] ?? 0, am: [{ rate: 6.667, depth: 0.16 }], breath: [{ a: 0.0, f: 2500, q: 0.8 }], post: x => { burst(x, r, { len: 0.008, a: 0.15, type: 'bp', f: 2400, q: 0.8 }); drive(x, 0.6); filt(x, 'lp', 5000); },
      }, r);
    },
  }),
  strings: D({ hold: true, rel: 0.35, reverb: 0.35, range: [36, 96], render: (f, r) => strings(f, r) }),
  tremoloStrings: D({ hold: true, rel: 0.25, reverb: 0.35, range: [36, 96], render: (f, r) => strings(f, r, { attack: 0.06, am: [{ rate: 12.67, depth: 0.62 }, { rate: 5.33, depth: 0.2 }] }) }),
  choir: D({ hold: true, rel: 0.4, reverb: 0.45, range: [40, 88], render: (f, r) => choir(f, r, [[680, 120, 1], [1120, 130, 0.6], [2650, 220, 0.14], [3300, 250, 0.06]], 3800) }),
  choirOoh: D({ hold: true, rel: 0.5, reverb: 0.5, range: [40, 88], render: (f, r) => choir(f, r, [[340, 110, 1], [760, 130, 0.35], [2400, 250, 0.04]], 2400) }),
  brass: D({ hold: true, rel: 0.1, reverb: 0.22, range: [40, 88], render: (f, r) => brass(f, r, { n: 4, top: 4400, settle: 1500 }) }),
  lowBrass: D({ hold: true, octave: 3, rel: 0.12, reverb: 0.22, range: [28, 67], render: (f, r) => brass(f, r, { n: 3, top: 2600, settle: 800, low: 380 }) }),
  trumpet: D({ hold: true, octave: 5, rel: 0.08, reverb: 0.25, glide: 0.05, range: [52, 91], render: (f, r) => brass(f, r, { n: 1, top: 5200, settle: 2100, low: 1100 }) }),
  flute: D({
    hold: true, octave: 5, rel: 0.1, reverb: 0.35, glide: 0.06, range: [55, 103], render: (f, r) => sustain({
      f, A: 0.6, L: 2, attack: 0.05, voices: [{ c: 0, g: 1, vib: 9, rate: 5 }], vibIn: 0.5, harm: n => [0, 1, 0.42, 0.16, 0.05, 0.025][n] ?? 0,
      am: [{ rate: 5, depth: 0.16 }], breath: [{ a: 0.16, f: f * 1.01, q: 3, chiff: 2 }, { a: 0.07, f: f * 2.4, q: 1.2, chiff: 5 }],
    }, r),
  }),
  whistle: D({
    hold: true, octave: 5, rel: 0.08, reverb: 0.4, glide: 0.07, range: [60, 103], render: (f, r) => sustain({
      f, A: 0.6, L: 2, attack: 0.045, voices: [{ c: 0, g: 1, vib: 17, rate: 5.5 }], vibIn: 0.35, harm: n => [0, 1, 0.05, 0.015][n] ?? 0, breath: [{ a: 0.3, f, q: 9, chiff: 1.5 }, { a: 0.03, f: f * 2, q: 1 }],
    }, r),
  }),
  clarinet: D({
    hold: true, rel: 0.07, reverb: 0.25, range: [48, 91], render: (f, r) => sustain({
      f, A: 0.5, L: 2, attack: 0.04, voices: [{ c: 0, g: 1, vib: 4, rate: 5 }], vibIn: 0.5, harm: (n, h) => (n % 2 ? 1 / n : 0.12 / n) * (0.6 + formant(h, [[1500, 500, 0.6]])) * rolloff(h, 3200), breath: [{ a: 0.03, f: 1500, q: 0.8, chiff: 2 }],
    }, r),
  }),
  theremin: D({
    hold: true, octave: 5, rel: 0.2, reverb: 0.45, glide: 0.16, gain: 0.9, range: [48, 96], render: (f, r) => sustain({
      f, A: 0.6, L: 2, attack: 0.11, voices: [{ c: 0, g: 1, vib: 32, rate: 6 }], vibIn: 0.3, harm: n => [0, 1, 0.3, 0.11, 0.05, 0.02][n] ?? 0, am: [{ rate: 6, depth: 0.12 }],
    }, r),
  }),
  lead: D({
    hold: true, rel: 0.09, reverb: 0.2, glide: 0.06, range: [40, 96], render: (f, r) => sustain({
      f, A: 1.0, L: 2, attack: 0.008, voices: [{ c: -5, g: 0.6, vib: 8, rate: 5.5 }, { c: 5, g: 0.6, vib: 8, rate: 5.5 }], vibIn: 0.45, harm: (n, h) => (1 / n) * rolloff(h, 4200), cut: t => 1100 + f * 1.5 + 2200 * Math.exp(-t / 0.15), q: 1.2,
    }, r),
  }),
  squareLead: D({
    hold: true, rel: 0.05, reverb: 0.15, glide: 0.04, range: [40, 100], render: (f, r) => sustain({
      f, A: 0.5, L: 2, attack: 0.004, voices: [{ c: 0, g: 1, vib: 9, rate: 5.5 }], vibIn: 0.4, harm: (n, h) => (Math.sin(n * Math.PI * 0.36) / n) * rolloff(h, 4200),
    }, r),
  }),
  pad: D({
    hold: true, rel: 0.6, reverb: 0.4, range: [36, 88], render: (f, r) => sustain({
      f, A: 1.1, L: 3, attack: 0.4, voices: ensemble(6, 11, 4, r, 0.9), stereo: true, harm: (n, h) => (1 / n) * rolloff(h, 3000), cut: t => 500 + f * 1.6 + 700 * (1 - Math.exp(-t / 0.2)), q: 0.8,
    }, r),
  }),
  arp: D({
    octave: 4, rel: 0.12, reverb: 0.22, range: [36, 100], render: (f, r) => {
      const s = sustain({ f, A: 0.1, L: 1, attack: 0.003, voices: [{ c: -6, g: 0.6 }, { c: 6, g: 0.6 }], harm: (n, h) => (n % 2 ? 1 : 0.45) / n * rolloff(h, 6000) }, r), x = s.ch[0];
      sweep(x, t => 350 + f + 3600 * Math.exp(-t / 0.09), 1.1);
      for (let i = 0; i < x.length; i++) x[i] *= Math.exp((-5.5 * i) / SR);
      return one(fade(x, 0, 0.02), s.freq!, 0.11, 0.2);
    },
  }),
};

export function renderNote(inst: string, midi: number): Sample {
  const info = INSTRUMENTS[inst] ?? INSTRUMENTS.piano, r = rng(midi * 31 + inst.length * 977 + inst.charCodeAt(1));
  const s = info.render(mtof(midi), r, midi);
  if (info.gain !== 1) for (const c of s.ch) scale(c, info.gain);
  return s;
}
