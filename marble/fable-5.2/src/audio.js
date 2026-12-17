// China Shop: the whole sound, made in code.
//
// Every timbre is a small modal recipe rendered once per note into an AudioBuffer (typed-array synthesis, a
// few ms each, pre-warmed in idle slices), so that playing costs a buffer source and a gain. The landings are the
// melody: a hand-written stock of motifs per place, chosen by seed, set against an eight-bar progression.

const MAX_VOICES = 32;
const CACHE_BYTES = 40e6;
const LATENCY = 0.012; // two DynamicsCompressorNodes look ahead 6 ms each; we start that much earlier

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const num = (x, d) => (Number.isFinite(x) ? x : d);
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

function hash(...parts) {
  let h = 2166136261;
  for (const c of parts.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------------------------------------ timbres

// p: partials [ratio, amplitude, seconds to -60 dB at 440 Hz]; atk: attack seconds; nz: contact noise [amp, Hz, ms];
// sr: sample rate as a fraction of the context's; len: longest buffer in seconds; k: how decay shortens with pitch
const INST = {
  cup: { p: [[1, 1, 1.5], [1.0032, .4, 2.5], [2, .11, 1], [2.32, .24, .55], [3, .05, .5], [4.25, .19, .26], [6.63, .1, .13], [9.4, .05, .06]], atk: .0006, nz: [.10, 3000, 3], len: 2.2 },
  cupsoft: { p: [[1, 1, .7], [1.004, .3, 1.2], [2, .1, .5], [2.32, .12, .25], [4.25, .05, .1]], atk: .003, nz: [.05, 1500, 4], len: 1.2 },
  clay: { p: [[1, 1, .5], [1.003, .3, 1.1], [2, .16, .4], [3.95, .3, .13], [6.9, .1, .05], [9.6, .05, .03]], atk: .0008, nz: [.28, 900, 7], len: 1.1 },
  bowl: { p: [[1, 1, 3.4], [1.0045, .6, 3.8], [2, .1, 1.8], [2.72, .22, 1.5], [2.737, .14, 1.6], [5.05, .07, .6], [7.9, .03, .25]], atk: .005, nz: [.04, 1200, 6], len: 3 },
  kalimba: { p: [[1, 1, .95], [1.002, .3, 1.7], [2, .24, .55], [3, .08, .3], [5.42, .11, .13], [6.3, .07, .08]], atk: .001, nz: [.22, 1300, 6], len: 1.6 },
  musicbox: { p: [[1, 1, 1.3], [1.002, .3, 2], [2, .24, .9], [3.01, .09, .5], [4.01, .18, .42], [6.27, .08, .22], [10.1, .02, .09]], atk: .0006, nz: [.07, 3500, 2.5], len: 1.9 },
  stone: { p: [[1, 1, .8], [1.005, .4, 1.4], [2, .5, .6], [2.92, .26, .3], [4.1, .16, .16], [5.6, .09, .08]], atk: .001, nz: [.3, 600, 9], len: 1.5 },
  glass: { p: [[1, 1, 2.5], [1.0026, .55, 3.2], [2, .1, 1.3], [2.76, .12, .9], [5.4, .05, .35]], atk: .003, nz: [.05, 3800, 2.5], len: 2.8 },
  kettle: { p: [[1, 1, 1.1], [1.006, .5, 1.6], [1.51, .12, .5], [2, .5, .8], [2.94, .24, .45], [3.46, .1, .3], [4.4, .08, .2]], atk: .0012, nz: [.2, 900, 7], len: 1.8 },
  chalk: { p: [[1, 1, .42], [1.002, .3, 1], [2, .2, .25], [2.9, .2, .09], [5.7, .1, .04]], atk: .0005, nz: [.4, 2000, 3], len: 1 },
  ember: { p: [[1, 1, 1], [1.008, .5, 1.5], [2.01, .5, .9], [2.42, .2, .6], [3.02, .2, .5], [3.9, .14, .35], [5.2, .08, .2]], atk: .0012, nz: [.2, 800, 8], len: 1.7 },
  santur: { p: [[1, 1, .95], [1.003, .6, 1.3], [2.002, .55, .7], [3.008, .33, .5], [4.02, .2, .36], [5.04, .12, .26], [6.07, .08, .18], [7.1, .05, .12]], atk: .0006, nz: [.16, 1800, 4], len: 1.5 },
  pluck: { p: [[1, 1, .6], [1.004, .3, 1.1], [2, .34, .35], [3, .17, .2], [4, .07, .12]], atk: .001, nz: [.12, 1200, 5], len: 1.1 },
  pearl: { p: [[1, 1, .5], [2, .16, .35], [2.76, .12, .18], [5.4, .04, .06]], atk: .0008, nz: [.05, 4200, 2], len: .8 },
  felt: { p: [[1, 1, 1], [1.002, .25, 1.6], [2, .95, .8], [3, .6, .55], [4, .3, .34], [5, .16, .22], [6, .08, .15]], atk: .007, nz: [.1, 260, 18], len: 1.5, sr: 1 / 3, k: .12 },
  pad: { p: [[1, 1, 6], [1.0035, .7, 6], [.9972, .6, 6], [2, .22, 5], [2.006, .14, 5], [3, .08, 3.5], [4, .03, 3]], atk: .3, nz: null, len: 3.6, sr: 1 / 2, k: .1 },
  hum: { p: [[1, 1, 7], [1.005, .7, 7], [2, .5, 6], [2.008, .35, 6], [3, .3, 5], [3.01, .2, 5], [4, .14, 4], [5.01, .08, 4]], atk: .35, nz: null, len: 3.6, sr: 1 / 2, k: .1 },
  ice: { p: [[1, 1, 7], [1.0026, .8, 7], [2, .1, 5], [2.004, .1, 5], [2.76, .05, 3]], atk: .5, nz: null, len: 4, sr: 1 / 2, k: .1 },
};

// fill `out` with decaying sines; stops each partial once inaudible
function modes(out, sr, list, from = 0) {
  const n = out.length;
  for (const [f, amp, t60, phase = 0] of list) {
    if (f > sr * .45 || f < 15) continue;
    const w = (2 * Math.PI * f) / sr, r = Math.exp(-6.91 / (t60 * sr));
    const c = Math.cos(w) * r, s = Math.sin(w) * r;
    let x = amp * Math.cos(phase), y = amp * Math.sin(phase);
    const end = Math.min(n, from + Math.ceil(t60 * sr * 1.15));
    for (let i = from; i < end; i++) {
      out[i] += y;
      const nx = x * c - y * s; y = x * s + y * c; x = nx;
    }
  }
}
// a puff of band-limited noise (two one-pole low-passes minus a slower one) with its own envelope
function puff(out, sr, rand, amp, hz, seconds, from = 0, attack = .00022) {
  const n = Math.min(out.length - from, Math.ceil(seconds * sr * 5)), a = 1 - Math.exp((-2 * Math.PI * hz * 1.5) / sr), b = 1 - Math.exp((-2 * Math.PI * hz * .5) / sr);
  const r = Math.exp(-1 / (seconds * sr)), at = attack * sr;
  let l1 = 0, l2 = 0, h = 0, e = amp * 2.2;
  for (let i = 0; i < n; i++) {
    l1 += a * (rand() * 2 - 1 - l1); l2 += a * (l1 - l2); h += b * (l2 - h);
    out[from + i] += (l2 - h) * e * (i < at ? i / at : 1);
    e *= r;
  }
}
// one sine whose pitch glides from f0 to f1 with time constant tau
function glide(out, sr, amp, f0, f1, tau, t60, from = 0, attack = .002) {
  const n = Math.min(out.length - from, Math.ceil(t60 * sr * 1.1)), k = Math.exp(-1 / (tau * sr)), r = Math.exp(-6.91 / (t60 * sr));
  let d = f0 - f1, ph = 0, e = amp;
  for (let i = 0; i < n; i++) {
    out[from + i] += Math.sin(ph) * e * Math.min(1, i / (attack * sr));
    ph += (2 * Math.PI * (f1 + d)) / sr; d *= k; e *= r;
  }
}
function finish(out, sr, peak) {
  const n = out.length, fade = Math.min(n, Math.ceil(.03 * sr));
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  let m = 1e-9;
  for (let i = 0; i < n; i++) { const a = Math.abs(out[i]); if (a > m) m = a; }
  const g = peak / m;
  for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}
// porcelain highs: lovely in small doses. Partials fade out smoothly above ~2.2 kHz
const tame = (f) => 1 / (1 + (f / 4200) ** 2.4);

function renderNote(sr, name, midi) {
  const I = INST[name], f0 = mtof(midi), k = (440 / f0) ** (I.k ?? .35);
  const len = Math.min(I.len, Math.max(...I.p.map((p) => p[2])) * k * .95 + I.atk);
  const out = new Float32Array(Math.ceil(len * sr));
  modes(out, sr, I.p.map(([q, a, t], i) => [f0 * q, a * (i ? tame(f0 * q) / tame(f0) ** .5 : 1), t * k]));
  const at = Math.ceil(I.atk * sr);
  for (let i = 0; i < at && i < out.length; i++) out[i] *= .5 - .5 * Math.cos((Math.PI * i) / at);
  // equal loudness: scale so that the loudest 60 ms have the same energy, lighter for high notes
  const win = Math.ceil(.06 * sr), st = Math.min(at, out.length - win - 1);
  let e = 0; for (let i = st; i < st + win; i++) e += out[i] * out[i];
  const g = .3 / Math.sqrt(e / win) * (330 / Math.max(220, f0)) ** .22;
  for (let i = 0; i < out.length; i++) out[i] *= g;
  if (I.nz) puff(out, sr, rng(hash(name, midi)), I.nz[0], I.nz[1], I.nz[2] / 1000 / 2.5);
  const fade = Math.min(out.length >> 1, Math.ceil((I.atk > .1 ? .8 : .25) * sr));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= .5 - .5 * Math.cos((Math.PI * i) / fade);
  return out;
}

// small porcelain splinters: pitches from a set common to all the keys (D E A B, high), slightly off
const SHARD = [86, 88, 93, 95, 98, 100, 105];
function splinters(out, sr, r, count, span, amp, low = 0, bright = 1) {
  for (let i = 0; i < count; i++) {
    const at = span * r() ** 1.9, f = mtof(SHARD[(r() * SHARD.length) | 0] - low) * (1 + (r() - .5) * .05), a = amp * (.25 + .75 * r()) * (1 - .6 * (at / span));
    const t = .05 + .16 * r(), from = Math.ceil(at * sr);
    if (from > out.length - 200) continue;
    modes(out, sr, [[f, a, t], [f * 2.31, a * .4 * bright * tame(f * 1.4), t * .5], [f * 1.53, a * .3, t * .6]], from);
    puff(out, sr, r, a * .5 * bright, 3200, .0012, from);
  }
}

const N_VAR = { grit: 5, brush: 3, udu: 2, slap: 3, drum: 2, cast: 3, tick: 4, tok: 3, drip: 3, pop: 2, clank: 2, gong: 1, click: 6, rattle: 3, crack: 5, shatter: 8, smash: 3, hoof: 4, clink: 3 };
const HIT = {
  grit(sr, r) { const o = new Float32Array(.12 * sr); for (let i = 0; i < 14; i++) puff(o, sr, r, .3 + .7 * r(), 4200 + 2400 * r(), .0025 + .003 * r(), ((.004 + .04 * r()) * sr) | 0, .001); puff(o, sr, r, .5, 5200, .016, 0, .008); return finish(o, sr, .5); },
  brush(sr, r) { const o = new Float32Array(.34 * sr); puff(o, sr, r, .6, 2600, .06, 0, .05); for (let i = 0; i < 26; i++) puff(o, sr, r, .5 * r(), 3600 + 2200 * r(), .003, ((.02 + .2 * r()) * sr) | 0, .001); return finish(o, sr, .45); },
  udu(sr, r, v) { const o = new Float32Array(.5 * sr), f = v ? 1.12 : 1; glide(o, sr, 1, 92 * f, 158 * f, .05, .42, 0, .004); glide(o, sr, .4, 190 * f, 316 * f, .045, .24, 0, .004); glide(o, sr, .18, 300 * f, 470 * f, .04, .13); puff(o, sr, r, .35, 500, .012); return finish(o, sr, .9); },
  slap(sr, r) { const o = new Float32Array(.22 * sr), f = 1 + .06 * (r() - .5); modes(o, sr, [[310 * f, 1, .14], [545 * f, .7, .09], [1130 * f, .35, .05], [1800 * f, .15, .03]]); puff(o, sr, r, .9, 1300, .006); return finish(o, sr, .75); },
  drum(sr, r, v) { const o = new Float32Array(.8 * sr), f = v ? 1.2 : 1; glide(o, sr, 1, 128 * f, 72 * f, .035, .6, 0, .003); glide(o, sr, .55, 200 * f, 146 * f, .03, .34, 0, .003); glide(o, sr, .3, 290 * f, 222 * f, .03, .2); puff(o, sr, r, .6, 380, .012); return finish(o, sr, .95); },
  cast(sr, r) { const o = new Float32Array(.14 * sr), f = 1 + .08 * (r() - .5); for (const [d, a] of [[0, 1], [.016, .4]]) { modes(o, sr, [[1080 * f, a, .05], [1720 * f, a * .6, .035], [2500 * f, a * .25, .02]], (d * sr) | 0); puff(o, sr, r, .5 * a, 1600, .0025, (d * sr) | 0); } return finish(o, sr, .6); },
  tick(sr, r) { const o = new Float32Array(.1 * sr), f = 1 + .16 * (r() - .5); modes(o, sr, [[1480 * f, 1, .05], [2380 * f, .4, .03], [3900 * f, .15, .015]]); puff(o, sr, r, .4, 2600, .0015); return finish(o, sr, .5); },
  tok(sr, r) { const o = new Float32Array(.2 * sr), f = 1 + .05 * (r() - .5); modes(o, sr, [[590 * f, 1, .1], [1010 * f, .4, .06], [1580 * f, .25, .035]]); puff(o, sr, r, .45, 900, .004); return finish(o, sr, .7); },
  drip(sr, r) { const o = new Float32Array(.25 * sr), f = mtof([74, 79, 81][(r() * 3) | 0]); glide(o, sr, 1, f * .8, f * 1.5, .06, .16, 0, .006); glide(o, sr, .4, f * 1.1, f * 2, .03, .09, (.07 * sr) | 0, .004); return finish(o, sr, .5); },
  pop(sr, r, v) { const o = new Float32Array(.16 * sr), f = v ? 1.33 : 1; glide(o, sr, 1, 260 * f, 620 * f, .02, .11, 0, .003); glide(o, sr, .3, 520 * f, 1240 * f, .02, .06); return finish(o, sr, .6); },
  clank(sr, r, v) { const o = new Float32Array(.6 * sr), f = v ? 1.19 : 1; modes(o, sr, [[440 * f, 1, .4], [443 * f, .5, .5], [672 * f, .6, .26], [1065 * f, .5, .18], [1690 * f, .25, .1], [2380 * f, .1, .06]]); puff(o, sr, r, .4, 1200, .004); return finish(o, sr, .7); },
  gong(sr, r) { const o = new Float32Array(2.6 * sr), f = 146.8; modes(o, sr, [[f, 1, 2.4], [f * 1.007, .6, 2.6], [f * 1.49, .5, 1.6], [f * 2.02, .7, 1.8], [f * 2.71, .35, 1.1], [f * 3.02, .4, 1.2], [f * 4.23, .2, .7], [f * 5.4, .12, .4]]); for (let i = 0; i < .006 * sr; i++) o[i] *= i / (.006 * sr); puff(o, sr, r, .3, 500, .02); return finish(o, sr, .9); },
  // the contact itself: glass on glaze, over in a few milliseconds
  click(sr, r) { const o = new Float32Array(.05 * sr), f = 1 + .12 * (r() - .5); modes(o, sr, [[2150 * f, .6, .016], [3700 * f, .45, .011], [5900 * f, .35, .007], [8200 * f, .2, .004]]); puff(o, sr, r, .8, 3400, .0011); puff(o, sr, r, .5, 900, .002); for (let i = 0; i < 14; i++) o[i] *= i / 14; return finish(o, sr, .7); },
  clink(sr, r) { const o = new Float32Array(.3 * sr), f = 1 + .1 * (r() - .5); modes(o, sr, [[1320 * f, 1, .12], [1905 * f, .55, .09], [2810 * f, .25, .05], [4400 * f, .1, .03]]); puff(o, sr, r, .5, 2500, .002); return finish(o, sr, .7); },
  // a plate wobbling on its pole: taps that quicken and die, like a coin settling
  rattle(sr, r) {
    const o = new Float32Array(.95 * sr); let t = .07, gap = .085 + .02 * r(), a = 1, side = 0;
    while (t < .8 && gap > .012) {
      const f = (side ? 905 : 790) * (1 + .02 * (r() - .5)), from = (t * sr) | 0;
      modes(o, sr, [[f, a, .06], [f * 1.49, a * .4, .04], [f * 2.4, a * .25, .025]], from); puff(o, sr, r, a * .25, 1800, .002, from);
      t += gap; gap *= .89; a *= .9; side ^= 1;
    }
    return finish(o, sr, .6);
  },
  crack(sr, r) { const o = new Float32Array(.16 * sr); let t = 0; const c = 2 + (r() * 3) | 0; for (let i = 0; i < c; i++) { const f = 1100 + 900 * r(), a = i ? .5 * r() + .2 : 1; modes(o, sr, [[f, a, .03], [f * 1.7, a * .5, .02]], (t * sr) | 0); puff(o, sr, r, a * .8, 2200, .0015, (t * sr) | 0); t += .008 + .02 * r(); } return finish(o, sr, .6); },
  shatter(sr, r, v) { const o = new Float32Array(.62 * sr); puff(o, sr, r, .5, 1500, .012); modes(o, sr, [[520 + 220 * r(), .5, .07], [980 + 300 * r(), .35, .05]]); splinters(o, sr, r, 6 + (v % 4) * 3, .34, .55, v & 1 ? 12 : 5, .7); return finish(o, sr, .7); },
  smash(sr, r) {
    const o = new Float32Array(1.5 * sr);
    glide(o, sr, .9, 210, 105, .03, .28); glide(o, sr, .4, 390, 250, .03, .16);
    puff(o, sr, r, 1.1, 1100, .022); puff(o, sr, r, .7, 2600, .012); puff(o, sr, r, .25, 2200, .12, (.02 * sr) | 0, .02);
    modes(o, sr, [[640, .4, .14], [1015, .35, .12], [1490, .25, .09]]);
    splinters(o, sr, r, 16, .3, .5, 12, .8); splinters(o, sr, r, 16, 1.1, .3, 5, .6);
    return finish(o, sr, .95);
  },
  hoof(sr, r, v) { const o = new Float32Array(.24 * sr), f = [1, 1.12, .94, 1.26][v]; glide(o, sr, .8, 150 * f, 98 * f, .02, .16); modes(o, sr, [[395 * f, 1, .085], [640 * f, .6, .06], [1120 * f, .35, .035], [1900 * f, .12, .02]]); puff(o, sr, r, .5, 800, .004); return finish(o, sr, .9); },
};

// --------------------------------------------------------------------------------------------------- places

const Q = { maj: [0, 4, 7], add9: [0, 4, 7, 14], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14], m: [0, 3, 7], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], 7: [0, 4, 7, 10], 6: [0, 4, 7, 9], '7sus': [0, 5, 7, 10], lyd: [0, 4, 6, 11], 5: [0, 7] };

// Degrees count along the scale from the lead tonic (0); x.5 is the semitone under the next degree.
// A: two-bar hooks. H: how the answer opens. B: the middle, higher or turned over. C: how it closes (V, then home).
// Patterns: 16 steps a bar, the marble itself is on 0 4 8 12, so the band dances around it.
const PLACES = {
  delft: { tonic: 2, lead: 'cup', base: 74, scale: [0, 2, 4, 7, 9], wet: .30, echo: .20, swing: .55, comp: 'cupsoft', compAt: 69, pad: 'pad', g: { lead: 1.24, comp: .95, pad: 0.75, bass: 0.85, perc: 1 },
    chords: [[[0, 'add9']], [[9, 'm7']], [[0, 'add9', 4]], [[7, '7sus']], [[5, 'maj9']], [[9, 'm7']], [[0, 'add9'], [5, 'add9']], [[7, '7sus'], [0, 'add9']]],
    A: [[2, 3, 5, 3, 4, 3, 2, 1], [0, 2, 3, 4, 3, 2, 1, 2], [3, 3, 4, 3, 5, 4, 3, 2], [5, 4, 3, 2, 4, 3, 2, 0], [2, 3, 4, 6, 5, 4, 3, 1]], H: [[5, 4, 3, 1], [3, 4, 3, 1], [1, 2, 3, 1]], B: [[5, 6, 7, 6, 5, 4, 3, 4], [7, 6, 5, 4, 6, 5, 4, 3], [4, 5, 6, 5, 4, 5, 3, 2]], C: [[3, 1, 0, 0], [1, 2, 0, 0], [4, 1, 0, 3]],
    bass: ['R.......5.......', 'R.....5.r...r.a.'], arp: ['..0...2...1...3.', '..02..3...1.2.3.'], perc: { grit: ['..3...3...3...4.', '..5.2.5...5.2.52'], tok: ['', '...3......3..2..|...3..2...3..3.4'], udu: ['', '4.....4...5.....'], tick: ['......2.......2.', '......3.......3.'] }, counter: 'bowl' },
  terracotta: { tonic: 4, lead: 'clay', base: 64, scale: [0, 2, 3, 5, 7, 9, 10], tap: [1.05, .72], wet: .2, echo: .14, swing: .59, comp: 'kalimba', compAt: 59, pad: 'hum', g: { lead: 1.45, comp: .62, pad: 0.42, bass: 0.92, perc: 0.95 },
    chords: [[[0, 'm7']], [[5, 'maj']], [[0, 'm7']], [[10, 'maj']], [[3, 'maj']], [[5, 'maj']], [[0, 'm7'], [10, 'maj']], [[7, 'm7'], [0, 'm7']]],
    A: [[0, 2, 4, 2, 5, 4, 3, 2], [4, 4, 6, 4, 5, 3, 4, 2], [7, 6, 4, 6, 5, 4, 3, 1], [0, 0, 2, 4, 5, 4, 3, 1]], H: [[6, 4, 3, 1], [3, 1, 3, 4], [1, 3, 6, 4]], B: [[9, 9, 8, 6, 7, 8, 7, 5], [6, 7, 9, 7, 10, 9, 7, 5], [9, 8, 6, 4, 7, 5, 3, 5]], C: [[4, 1, 0, 0], [1, -1, 0, 0], [6, 4, 7, 7]],
    bass: ['R.........5.....', 'R..r..5.....r.o.'], arp: ['......0.......2.', '..0..1....0..2..'], perc: { udu: ['5.....4.........', '7.....5..4..6...|7..3..5...6..4.3'], slap: ['', '..3....5..3....4'], tok: ['..3.......3.....', '..4..4....4.4...'], grit: ['', '2.3.2.3.2.3.2.3.'] }, counter: 'clay' },
  celadon: { tonic: 7, lead: 'bowl', base: 67, scale: [0, 2, 5, 7, 9], tap: [.55, .85], wet: .46, echo: .26, swing: .5, comp: 'glass', compAt: 79, pad: 'ice', g: { lead: 0.96, comp: 0.6, pad: 0.8, bass: 0.9, perc: 1.1 },
    chords: [[[0, 'sus4']], [[5, '6']], [[0, 'sus4']], [[7, 'sus4']], [[5, 'add9']], [[2, 'm7']], [[0, 'sus4'], [5, '6']], [[7, 'sus4'], [0, 'sus2']]],
    A: [[3, 4, 3, 2, 1, 2, 1, 0], [0, 3, 4, 3, 2, 4, 3, 1], [5, 4, 3, 4, 2, 1, 2, 3], [2, 3, 5, 3, 4, 3, 2, 1]], H: [[3, 2, 1, 1], [1, 2, 3, 3], [3, 4, 3, 1]], B: [[7, 6, 5, 4, 6, 5, 4, 3], [4, 5, 7, 5, 6, 4, 5, 3], [5, 7, 6, 5, 4, 5, 4, 2]], C: [[3, 1, 0, 0], [1, -1, 0, 0], [3, 4, 5, 5]],
    bass: ['R...............', 'R.........5.....'], arp: ['..0.......2.....', '..0...2...3...1.'], perc: { drip: ['......3.........|..........2.....', '......4......2..|...2......4.....'], brush: ['', '....3.......3...'], drum: ['', '4.........3.....'] }, counter: 'bowl' },
  majolica: { tonic: 9, lead: 'kalimba', base: 69, scale: [0, 2, 4, 5, 7, 9, 10], tap: [.9, .9], wet: .22, echo: .16, swing: .57, comp: 'clay', compAt: 64, pad: 'pad', g: { lead: 1.45, comp: .8, pad: 0.55, bass: 0.85, perc: 1.05 },
    chords: [[[0, 'maj']], [[10, 'add9']], [[0, 'maj']], [[7, 'm7']], [[5, 'maj']], [[0, 'maj', 4]], [[0, 'maj'], [5, 'maj']], [[10, 'maj'], [0, 'maj']]],
    A: [[0, 2, 4, 5, 6, 6, 5, 4], [4, 4, 5, 4, 6, 4, 3, 1], [7, 6, 4, 6, 8, 6, 5, 3], [2, 4, 7, 4, 6, 5, 4, 3]], H: [[4, 6, 4, 1], [6, 5, 4, 3], [1, 3, 4, 6]], B: [[5, 7, 8, 7, 9, 8, 7, 4], [7, 8, 7, 5, 7, 6, 4, 2], [10, 9, 7, 5, 4, 5, 7, 4]], C: [[6, 5, 7, 7], [1, -1, 0, 0], [3, 1, 0, 0]],
    bass: ['R.......5.......', 'R..5..r.R..5..a.'], arp: ['..0...1...0...2.', '..0..2..1..3..2.'], perc: { cast: ['......3.......3.', '..5..44...5..4..|..5..44...5.4.45'], grit: ['..3...3...3...3.', '2.4.2.4.2.4.2.4.'], udu: ['', '5.....5...6.....'], tick: ['', '.......2.......3'] }, counter: 'kalimba' },
  rose: { tonic: 0, lead: 'musicbox', base: 72, scale: [0, 2, 4, 6, 7, 9, 11], tap: [.75, 1.15], wet: .34, echo: .2, swing: .52, comp: 'cupsoft', compAt: 67, pad: 'pad', g: { lead: 1.1, comp: 0.75, pad: 0.68, bass: 0.8, perc: 1.5 },
    chords: [[[0, 'maj7']], [[2, 'maj', 0]], [[0, 'maj7', 4]], [[7, 'add9']], [[4, 'm7']], [[2, 'maj', 6]], [[0, 'maj7'], [2, 'maj']], [[7, 'maj', 11], [0, 'add9']]],
    A: [[4, 6, 7, 6, 5, 4, 3, 1], [2, 4, 6, 4, 3, 5, 8, 5], [9, 8, 6, 8, 8, 7, 5, 3], [7, 6, 4, 6, 5, 7, 5, 3]], H: [[6, 4, 1, 4], [8, 6, 5, 4], [4, 5, 6, 8]], B: [[9, 10, 9, 8, 8, 7, 5, 3], [6, 8, 9, 8, 10, 8, 7, 5], [9, 8, 6, 4, 8, 7, 5, 3]], C: [[4, 1, 0, 0], [6, 8, 7, 7], [1, 3, 4, 7]],
    bass: ['R...............', 'R.....3.5.......'], arp: ['..1.2.3...1.2...', '..3.2.1...3.2.1.|..1.2.3.2.1.2.3.'], perc: { tick: ['..2.......2.....', '..3...3.2.3...3.'], grit: ['', '..2...2...2...2.'], brush: ['', '....2.......2...'] }, counter: 'cupsoft' },
  raku: { tonic: 11, lead: 'stone', base: 59, scale: [0, 1, 5, 7, 10], tap: [1, .66], wet: .34, echo: .16, swing: .5, comp: 'bowl', compAt: 76, pad: 'hum', g: { lead: 1.26, comp: 0.55, pad: 0.5, bass: 0.9, perc: 0.85 },
    chords: [[[0, 'sus4']], [[1, 'lyd']], [[0, 'sus4']], [[10, 'm']], [[5, 'sus4']], [[1, 'lyd']], [[0, 'sus4'], [1, 'maj7']], [[10, 'm'], [0, '5']]],
    A: [[0, 1, 0, 3, 2, 1, 0, -1], [5, 4, 3, 2, 3, 2, 1, 0], [2, 3, 5, 3, 5, 3, 2, 1], [3, 2, 1, 0, 1, 3, 4, 3]], H: [[4, 2, 1, 2], [1, 2, 4, 2], [-1, 1, 2, 4]], B: [[5, 6, 7, 6, 5, 3, 2, 3], [7, 6, 5, 4, 6, 5, 3, 2], [7, 7, 6, 5, 3, 5, 3, 2]], C: [[-1, 1, 0, 0], [4, 1, 0, 0], [4, 6, 5, 5]],
    bass: ['R...............', 'R.........r...a.'], arp: ['..........2.....|................', '......1...2.....|..........0..1..'], perc: { drum: ['6...............', '8.........5..3..|8......3..6.....'], tok: ['', '......4......3..'], brush: ['', '....3.......4...'], gong: ['', '................|................|................|............3...'] }, counter: 'stone' },
  moon: { tonic: 11, lead: 'glass', base: 71, scale: [0, 2, 3, 5, 7, 8, 10], tap: [.65, 1.1], wet: .55, echo: .32, swing: .5, comp: 'pearl', compAt: 78, pad: 'ice', g: { lead: 1.02, comp: 0.62, pad: 0.85, bass: 0.8, perc: 1.1 },
    chords: [[[0, 'm9']], [[8, 'maj9']], [[0, 'm9', 3]], [[7, 'm7']], [[5, 'm9']], [[8, 'maj9']], [[0, 'm9'], [10, 'add9']], [[7, 'm7'], [0, 'm9']]],
    A: [[4, 7, 8, 7, 6, 4, 2, 4], [8, 7, 4, 7, 6, 4, 2, 1], [2, 4, 8, 7, 9, 8, 7, 4], [4, 8, 7, 4, 5, 7, 6, 4]], H: [[8, 6, 4, 1], [6, 4, 1, 4], [4, 6, 8, 6]], B: [[9, 8, 7, 5, 6, 5, 4, 2], [5, 7, 9, 8, 7, 6, 4, 2], [7, 8, 9, 5, 9, 7, 6, 4]], C: [[4, 1, 0, 0], [6, 8, 7, 7], [1, 3, 2, 0]],
    bass: ['R...............', 'R.........5.....'], arp: ['..0...1...2...3.', '..0.1.2...3.2.1.'], perc: { brush: ['', '....3.......3...'], tick: ['', '..........2....2'], drum: ['', '3...............'] }, counter: 'glass' },
  oxblood: { tonic: 2, lead: 'kettle', base: 62, scale: [0, 3, 5, 7, 10], tap: [1, .78], wet: .24, echo: .12, swing: .53, comp: 'stone', compAt: 57, pad: 'hum', g: { lead: 1.48, comp: .6, pad: 0.45, bass: 0.82, perc: 0.78 },
    chords: [[[0, 'm']], [[10, 'sus2']], [[0, 'm7']], [[7, 'm7']], [[8, 'maj7']], [[10, 'sus2']], [[0, 'm'], [10, 'maj']], [[10, 'maj'], [0, 'm']]],
    A: [[0, 0, 1, 2, 4, 3, 2, 1], [5, 4, 3, 4, 2, 3, 2, 1], [0, 3, 0, 4, 2, 4, 3, 2], [5, 4, 5, 3, 4, 2, 1, 0]], H: [[3, 4, 3, 2], [4, 3, 2, 3], [3, 2, 4, 3]], B: [[5, 6, 5, 3, 7, 6, 5, 4], [3, 5, 6, 5, 4, 6, 7, 6], [6, 5, 3, 5, 7, 5, 4, 2]], C: [[4, 4, 5, 5], [2, -1, 0, 0], [4, 2, 0, 0]],
    bass: ['R.......r...r...', 'R.r..r.rR.r..r.o'], arp: ['......0.......0.', '..0...0..1..0...'], perc: { drum: ['6.....4...5.....', '8..5..6...7..5..|8..5..6..57..5.6'], tok: ['..2...2...2...2.', '..3.3..3..3.3..3'], grit: ['', '2.3.2.3.2.3.2.33'], gong: ['', '3...............|................|................|................'] }, counter: 'kettle' },
  bisque: { tonic: 9, lead: 'chalk', base: 69, scale: [0, 2, 4, 5, 7, 9, 11], tap: [1.25, .95], wet: .13, echo: .12, swing: .54, comp: 'clay', compAt: 64, pad: 'pad', g: { lead: 1.42, comp: .95, pad: .62, bass: 1, perc: 1.7 },
    chords: [[[0, 'maj']], [[5, 'add9']], [[0, 'maj']], [[7, 'maj']], [[9, 'm7']], [[5, 'add9']], [[0, 'maj'], [5, 'maj']], [[7, 'maj'], [0, 'maj']]],
    A: [[4, 4, 2, 4, 5, 4, 3, 1], [0, 1, 2, 4, 5, 3, 4, 2], [7, 4, 5, 4, 3, 5, 4, 2], [2, 4, 7, 4, 5, 7, 5, 3]], H: [[1, 2, 4, 1], [4, 3, 1, 1], [6, 4, 3, 1]], B: [[7, 8, 9, 8, 7, 5, 4, 5], [9, 8, 7, 5, 7, 5, 3, 4], [4, 5, 7, 9, 7, 5, 4, 3]], C: [[1, 3, 2, 0], [4, 1, 0, 0], [6, 8, 7, 7]],
    bass: ['R...............', 'R.....r.......5.'], arp: ['......0.........', '......0...2.....|......0.....1.2.'], perc: { tick: ['..........3.....', '....3..3....3..3|....3..3..2.3..4'], tok: ['', '..4.......4..4..'], slap: ['', '......3.........'] }, counter: 'chalk' },
  kiln: { tonic: 9, lead: 'ember', base: 57, scale: [0, 3, 5, 6, 7, 10], tap: [.95, .7], wet: .3, echo: .18, swing: .6, comp: 'kettle', compAt: 64, pad: 'hum', g: { lead: 1.14, comp: 0.52, pad: 0.6, bass: 0.85, perc: 0.82 },
    chords: [[[0, 'm7']], [[10, 'maj', 0]], [[0, 'm7']], [[7, 'm7']], [[5, 'm7']], [[3, 'maj']], [[0, 'm7'], [10, 'maj']], [[7, 'm7'], [0, 'm7']]],
    A: [[0, 1, 2, 1, 5, 4, 2, 1], [4, 3, 2, 1, 2, 1, -1, 0], [6, 6, 4, 5, 5, 4, 2, 1], [4, 3, 4, 6, 5, 4, 2, 1]], H: [[4, 5, 4, 2], [4, 2, 5, 4], [5, 4, 3, 2]], B: [[8, 8, 7, 6, 7, 5, 4, 1], [2, 4, 6, 8, 7, 6, 5, 4], [8, 7, 6, 5, 4, 5, 7, 5]], C: [[-1, 1, 0, 0], [5, 4, 6, 6], [4, 1, 0, 0]],
    bass: ['R.........r.....', 'R..r....r..r..a.'], arp: ['..0.............', '..0.....1..0....'], perc: { drum: ['5...............', '7.....5.......5.|7.....5..3..5...'], clank: ['', '....2.......4..3'], grit: ['', '2..32..32..32..3'], slap: ['', '.......3.....4..'] }, counter: 'ember' },
  turquoise: { tonic: 4, lead: 'santur', base: 64, scale: [0, 1, 4, 5, 7, 8, 10], tap: [.9, 1], wet: .28, echo: .16, swing: .52, comp: 'kalimba', compAt: 59, pad: 'hum', g: { lead: 1.16, comp: 0.56, pad: 0.42, bass: 0.82, perc: 0.82 },
    chords: [[[0, 'maj']], [[1, 'maj7']], [[0, 'maj']], [[10, 'm']], [[5, 'm']], [[1, 'maj']], [[0, 'maj'], [1, 'maj']], [[10, 'm'], [0, 'maj']]],
    A: [[4, 5, 4, 2, 3, 5, 3, 1], [0, 1, 2, 4, 5, 4, 3, 1], [7, 8, 7, 4, 5, 3, 1, 2], [4, 3, 2, 1, 3, 5, 3, 1]], H: [[6, 5, 3, 1], [3, 5, 6, 3], [1, 3, 5, 3]], B: [[7, 9, 10, 9, 8, 7, 5, 3], [7, 6, 5, 3, 8, 7, 5, 4], [10, 9, 10, 7, 8, 7, 5, 4]], C: [[3, 1, 0, 0], [6, 8, 7, 7], [1, 3, 2, 0]],
    bass: ['R.........5.....', 'R.....5.R.....a.'], arp: ['..0...1.........', '..0.0...2.1.0...'], perc: { drum: ['5...............', '7.......6.......'], slap: ['......3.........', '..5...5.....5..4|..5..35.....5.34'], grit: ['', '2.4.2.4.2.4.2.44'], cast: ['', '.......2.......2'] }, counter: 'santur' },
  memphis: { tonic: 7, lead: 'pluck', base: 67, scale: [0, 2, 4, 7, 9], tap: [.9, .82], wet: .22, echo: .18, swing: .6, comp: 'kalimba', compAt: 62, pad: 'pad', g: { lead: 1.5, comp: .62, pad: 0.55, bass: 0.85, perc: 1 }, bend: .05,
    chords: [[[0, 'add9']], [[5, 'maj9']], [[0, 'add9', 4]], [[7, '7sus']], [[9, 'm7']], [[2, '7']], [[5, 'maj9'], [7, '7sus']], [[7, '7sus'], [0, '6']]],
    A: [[2, 1.5, 2, 4, 3, 2, 1, 0], [3, 2.5, 3, 5, 4, 3, 2, 1], [5, 3, 4, 2, 1, 2, 4, 3], [0, 2, 3, 2, 4, 3, 1.5, 2]], H: [[1, 1.5, 2, 3], [3, 4, 3, 1], [3, 2.5, 3, 1]], B: [[5, 6, 7, 5, 6, 5, 4, 1], [7, 6.5, 7, 5, 6, 5.5, 6, 4], [4, 5, 7, 5, 4, 6, 5.5, 6]], C: [[3, 1, 0, 0], [1, -.5, 0, 0], [6, 4.5, 5, 5]],
    bass: ['R.......5.......', 'R..o..r.5..o..a.'], arp: ['..0...2...0...1.', '..0.0...2..2.1..'], perc: { pop: ['..3.......3.....', '..4....3..4...3.|..4....3..4.4.35'], udu: ['', '5..3..5...6.....'], cast: ['', '....3.......3..2'], grit: ['......2.......2.', '2.4.2.4.2.4.2.4.'] }, counter: 'pluck' },
};
const FIRST = 'delft';
const placeOf = (id) => (PLACES[id] ? id : FIRST);

// ---------------------------------------------------------------------------------------------- composition

function degree(P, d) { // scale degree to midi; halves are chromatic approaches from below
  const L = P.scale.length, up = Math.ceil(d), m = P.base + P.scale[((up % L) + L) % L] + 12 * Math.floor(up / L);
  return up === d ? m : m - 1;
}
const chordAt = (P, beat) => { const bar = P.chords[Math.floor(beat / 4) % 8]; return bar[bar.length > 1 && beat % 4 >= 2 ? 1 : 0]; };
const pcsOf = (P, [root, q]) => Q[q].map((i) => (P.tonic + root + i) % 12);

function compose(P, seed) {
  const r = rng(seed), pick = (a) => a[(r() * a.length) | 0], a = pick(P.A);
  const shuffled = (list) => list.map((x) => [r(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const h = shuffled(P.H), b = shuffled(P.B), c = shuffled(P.C), passes = [];
  for (let k = 0; k < 3; k++) {
    const line = [...a, ...a.slice(0, 4), ...h[k % h.length], ...b[k % b.length], ...a.slice(0, 4), ...c[k % c.length]];
    const fits = (d, beat, strict) => {
      const pcs = pcsOf(P, chordAt(P, beat)), m = degree(P, d) % 12;
      return pcs.includes(m) || (!strict && !pcs.some((p, i) => (p + 1) % 12 === m || (i && (p + 11) % 12 === m)));
    };
    const deg = line.map((d, i) => {
      if (i % 2) return d;
      const strict = i % 4 === 0;
      if (fits(d, i, strict) || !Number.isInteger(d)) return d;
      const before = i ? line[i - 1] : d; // the nearest degree that fits, without stuttering on the note before
      return [d - 1, d + 1, d - 2, d + 2].sort((x, y) => Math.abs(x - d) + (x === before ? 1.5 : 0) - Math.abs(y - d) - (y === before ? 1.5 : 0)).find((x) => fits(x, i, strict)) ?? d;
    });
    passes.push(deg);
  }
  return passes;
}

// chord voicings that move as little as possible from bar to bar, for a register centred on `at`
function voicings(P, at, n) {
  const out = [], half = [];
  P.chords.forEach((bar) => half.push(bar[0], bar[bar.length - 1]));
  let prev = null;
  for (const ch of half) {
    const pcs = [...new Set(pcsOf(P, ch))], near = (pc, m) => m + ((((pc - m) % 12) + 18) % 12) - 6;
    let v;
    if (!prev) v = pcs.map((pc) => near(pc, at));
    else {
      v = []; const left = pcs.slice();
      for (const m of prev) { // each voice takes the closest chord tone not yet sung
        const pool = left.length ? left : pcs, pc = pool.reduce((x, y) => (Math.abs(near(y, m) - m) < Math.abs(near(x, m) - m) ? y : x));
        if (left.length) left.splice(left.indexOf(pc), 1);
        v.push(near(pc, m));
      }
      for (const pc of left) v.push(near(pc, at));
    }
    v = [...new Set(v.map((m) => (m > at + 10 ? m - 12 : m < at - 10 ? m + 12 : m)))].sort((x, y) => x - y);
    for (let i = 0; v.length < n; i++) { const m = v[i] + 12; if (!v.includes(m)) v.push(m); }
    v = v.slice(0, Math.max(n, 3)).sort((x, y) => x - y);
    out.push(v); prev = v;
  }
  return out;
}

const steps = (s) => s.split('|'); // a pattern may span several bars

// --------------------------------------------------------------------------------------------------- engine

export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    this.sr = ctx.sampleRate;
    this.offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
    this.cache = new Map(); this.bytes = 0; this.renderMs = 0; this.renders = 0; this.slowest = 0;
    this.voices = []; this.queue = []; this.scores = new Map(); this.round = {};
    this.rand = rng(20240607);
    this.seed = 1; this.place = FIRST; this.starts = {}; this.fallen = false; this.bed = null;
    this.grid = { time: 0, dur: 60 / 108, beat: 0 }; this.leapEnd = 0; this.leapStart = 0; this.ringing = [];
    this.shardSlots = []; this.later = [];
    this._graph();
    this._warm(FIRST);
  }
  get output() { return this.out; }

  _graph() {
    const c = this.ctx, gain = (v, ...to) => { const g = c.createGain(); g.gain.value = v; to.forEach((n) => g.connect(n)); return g; };
    const filter = (type, f, q, g, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; b.connect(to); return b; };
    const squash = (o, to) => { const d = c.createDynamicsCompressor(); for (const k in o) d[k].value = o[k]; d.connect(to); return d; };
    this.out = gain(.9, c.destination);
    const safe = c.createWaveShaper(), curve = new Float32Array(2049); // only ever touches what slips past the limiter
    for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 1.5, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .72 ? a : .72 + .16 * Math.tanh((a - .72) / .16)); }
    safe.curve = curve; safe.connect(this.out);
    const pad = gain(1 / 1.5, safe);
    const limit = squash({ threshold: -5, ratio: 20, knee: 2, attack: .001, release: .09 }, pad);
    const makeup = gain(.82, limit); this.makeup = makeup;
    const glue = squash({ threshold: -22, ratio: 2.2, knee: 14, attack: .014, release: .22 }, makeup);
    const sweet = filter('peaking', 3500, .8, -1.5, filter('highshelf', 6500, .7, 3, glue));
    const pre = filter('highpass', 34, .6, 0, sweet); this.pre = pre;

    this.wet = gain(1, pre);
    const conv = c.createConvolver(); conv.normalize = false; conv.buffer = this._room(); conv.connect(this.wet);
    // a soft ping-pong echo, a dotted eighth behind the melody
    this.echoL = c.createDelay(1.5); this.echoR = c.createDelay(1.5);
    const merge = c.createChannelMerger(2), damp = filter('lowpass', 2300, .4, 0, this.echoL), echoHp = filter('highpass', 260, .4, 0, damp);
    this.echoIn = gain(.2, echoHp); this.echoL.connect(merge, 0, 0); this.echoR.connect(merge, 0, 1);
    this.echoL.connect(this.echoR); const fb = gain(.3, damp); this.echoR.connect(fb);
    this.echoLevel = gain(.9, pre); merge.connect(this.echoLevel); merge.connect(gain(.25, conv));

    const bus = (level, wet, to = pre) => { const g = gain(level, to); const s = gain(wet, conv); g.connect(s); g.send = s; return g; };
    this.lead = bus(1, .3); this.lead.connect(this.echoIn);
    this.acc = filter('lowpass', 17000, .3, 0, gain(1)); // the band; dips on a fall
    this.accGain = gain(1, pre); this.acc.disconnect(); this.acc.connect(this.accGain);
    this.accSend = gain(.3, conv); this.accGain.connect(this.accSend);
    this.padBus = gain(1, this.acc); this.compBus = gain(1, this.acc); this.bassBus = gain(1, this.acc); this.percBus = gain(1, this.acc);
    this.shards = bus(1, .35); this.fx = bus(1, .28);
    this.far = filter('lowpass', 1900, .4, 0, gain(.22, pre)); this.far.connect(gain(1.1, conv));
    this.bedBus = gain(1, pre); this.bedBus.connect(gain(.5, conv));
  }

  _room() { // ~1.6 s: a tiled room with a little plate in it
    const sr = this.sr, n = Math.ceil(1.7 * sr), buf = this.ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch), r = rng(77 + ch);
      let lo = 0, lo2 = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, a = .12 + .62 * Math.exp(-t * 3.2); // highs die sooner than lows
        lo += a * (r() * 2 - 1 - lo); lo2 += (a + .1) * (lo - lo2); hp += .03 * (lo2 - hp);
        d[i] = (lo2 - hp) * Math.exp(-6.91 * t / 1.6) * (1 - Math.exp(-t / .012)) * (1 + 1.6 * t);
      }
      for (let k = 0; k < 9; k++) { const at = ((.006 + .011 * k + .006 * r()) * sr) | 0, a = .55 * .8 ** k * (r() < .5 ? -1 : 1); for (let i = 0; i < 24; i++) d[at + i] += a * Math.sin((Math.PI * i) / 24) * .5; }
      const list = []; for (let k = 0; k < 26; k++) list.push([280 + 2600 * r() ** 1.4, .006, .5 + .9 * r(), 6.28 * r()]);
      modes(d, sr, list, (.01 * sr) | 0);
      let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i];
      const g = 1 / Math.sqrt(e), f = (.1 * sr) | 0; for (let i = 0; i < n; i++) d[i] *= g * (i > n - f ? (n - i) / f : 1);
    }
    return buf;
  }

  // ---- buffers
  _buffer(key, sr, make) {
    let b = this.cache.get(key);
    if (b) { this.cache.delete(key); this.cache.set(key, b); return b; } // keep recently used at the end
    const t0 = globalThis.performance?.now() ?? 0, data = make(sr);
    b = this.ctx.createBuffer(1, data.length, sr); b.getChannelData(0).set(data);
    const ms = (globalThis.performance?.now() ?? 0) - t0; this.renderMs += ms; this.renders++; this.slowest = Math.max(this.slowest, ms);
    this.cache.set(key, b); this.bytes += data.length * 4;
    for (const [k, old] of this.cache) { if (this.bytes < CACHE_BYTES) break; this.bytes -= old.length * 4; this.cache.delete(k); }
    return b;
  }
  _note(name, midi) { const I = INST[name]; return this._buffer(name + midi, Math.max(8000, Math.round(this.sr * (I.sr ?? 1))), (sr) => renderNote(sr, name, midi)); }
  _hit(name, v) { const n = N_VAR[name]; v = v === undefined ? (this.round[name] = ((this.round[name] ?? 0) + 1 + ((this.rand() * (n - 1)) | 0)) % n) : v % n; return this._buffer(name + '#' + v, this.sr, (sr) => HIT[name](sr, rng(hash(name, v)), v)); }
  _noise() { return this._buffer('noise', this.sr, (sr) => { const o = new Float32Array(2 * sr), r = rng(5); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; }); }

  // render what a place needs ahead of time, a slice at a time
  _warm(id) {
    if (this.offline) return;
    const P = PLACES[id], S = this._score(id), want = [];
    const note = (n, m) => want.push(() => this._note(n, m));
    const tune = (k, i) => { const m = degree(P, S.mel[k][i]), pcs = pcsOf(P, chordAt(P, i)); note(P.lead, m); note(P.lead, this._below(pcs, m, 3, 9)); if (k === 0) { note('glass', m + 12 > 96 ? m : m + 12); note('pearl', this._above(pcs, m + 3, 0)); } };
    const first = pcsOf(P, P.chords[0][0]), bass0 = this._bassNote(P, P.chords[0][0]);
    S.run.forEach((m) => note(P.comp, m)); // in the order they are first needed: the run up, the arrival, the first phrase
    S.arp[0].forEach((m) => note(P.lead, m)); note('felt', bass0); note('felt', bass0 + 12); note('bowl', bass0 + 12); want.push(() => this._hit('drum', 0), () => this._hit('brush'), () => this._noise());
    for (let i = 0; i < 4; i++) note('glass', this._above(first, Math.max(79, P.base + 12), i));
    for (let i = 0; i < 8; i++) tune(0, i);
    S.pad.slice(0, 4).flat().forEach((m) => note(P.pad, m)); S.arp.slice(0, 4).flat().forEach((m) => note(P.comp, m));
    for (const bar of P.chords) for (const ch of bar) note('felt', this._bassNote(P, ch));
    for (let v = 0; v < 6; v++) want.push(() => this._hit('click', v));
    for (const n of Object.keys(P.perc)) for (let v = 0; v < N_VAR[n]; v++) want.push(() => this._hit(n, v));
    for (let v = 0; v < 8; v++) want.push(() => this._hit('shatter', v), () => this._hit('crack', v));
    for (let k = 0; k < 3; k++) for (let i = 0; i < 32; i++) tune(k, i);
    for (let m = 79; m < 99; m++) if (pcsOf(P, P.chords[0][0]).includes(m % 12)) { note('pearl', m); if (m > 84) note('glass', m); }
    for (const n of new Set(S.pad.flat())) if (P.counter !== P.comp) for (const k of [0, 12]) if (Math.abs(n + k - P.base) < 14) note(P.counter, n + k);
    S.pad.flat().forEach((m) => note(P.pad, m)); S.arp.flat().forEach((m) => note(P.comp, m));
    for (let v = 0; v < 3; v++) want.push(() => this._hit('rattle', v), () => this._hit('clink', v), () => this._hit('smash', v));
    for (let v = 0; v < 4; v++) want.push(() => this._hit('hoof', v));
    this.queue = want; this._pump();
  }
  _pump() {
    if (this.pumping || !this.queue.length) return;
    this.pumping = true;
    const idle = globalThis.requestIdleCallback ? (f) => globalThis.requestIdleCallback(f, { timeout: 40 }) : (f) => setTimeout(f, 12);
    idle((dl) => {
      this.pumping = false;
      const t0 = performance.now();
      do this.queue.shift()?.(); while (this.queue.length && performance.now() - t0 < Math.max(2.5, Math.min(8, (dl?.timeRemaining?.() ?? 5) - 3)));
      this._pump();
    });
  }

  // ---- voices
  _at(time) { return Math.max(this.ctx.currentTime, num(time, 0) - LATENCY); }
  // t is already corrected by _at. hold: seconds before an early release; rel: release time constant
  _play(buf, t, gain, { bus = this.fx, pan = 0, rate = 1, hold = 0, rel = .08, prio = 1, bend = 0, sustained = false, swell = 0 } = {}) {
    if (!(gain > .0004)) return null;
    const c = this.ctx, now = c.currentTime, V = this.voices;
    let w = 0; for (const v of V) if (v.end > now) V[w++] = v; V.length = w;
    let busy = 0, same = 0, weakest = null;
    for (const v of V) if (v.end > t && !v.dying) { busy++; if (Math.abs(v.start - t) < .002) same++; if (!weakest || v.prio < weakest.prio || (v.prio === weakest.prio && v.start < weakest.start)) weakest = v; }
    if (same > 18) return null; // a backlog (hidden tab, suspended context) must not go off all at once
    if (busy >= MAX_VOICES) {
      if (weakest.prio > prio) return null;
      this._release(weakest, Math.max(t, weakest.start), .012); weakest.dying = true;
    }
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf;
    src.playbackRate.value = rate;
    if (bend) { src.playbackRate.setValueAtTime(rate * (1 + bend), t); src.playbackRate.setTargetAtTime(rate, t, .014); }
    if (swell) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(gain, t + swell); } else g.gain.setValueAtTime(gain, t);
    src.connect(g);
    let tail = g;
    if (Math.abs(pan) > .02 && c.createStereoPanner) { tail = c.createStereoPanner(); tail.pan.value = clamp(pan, -1, 1); g.connect(tail); }
    tail.connect(bus);
    const v = { src, g, tail, gain, prio, start: t, end: t + buf.duration / rate, sustained, rate };
    src.start(t);
    src.onended = () => { src.disconnect(); g.disconnect(); if (tail !== g) tail.disconnect(); };
    if (hold && t + hold < v.end) this._release(v, t + hold, rel);
    V.push(v);
    return v;
  }
  _release(v, t, tau) {
    if (t >= v.end) return;
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tau);
    const end = t + tau * 7; if (end < v.end) { v.end = end; try { v.src.stop(end); } catch { /* already over */ } }
  }
  // filtered breath: points [[fraction, gain, Hz], ...] over dur
  _air(t, dur, points, { q = 1.2, pan = 0, pan2 = pan, bus = this.fx } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this._noise(); s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    points.forEach(([x, a, hz], i) => {
      const at = t + x * dur, v = Math.max(a, .0001);
      if (i) { g.gain.exponentialRampToValueAtTime(v, at); f.frequency.exponentialRampToValueAtTime(hz, at); } else { g.gain.setValueAtTime(v, at); f.frequency.setValueAtTime(hz, at); }
    });
    g.gain.linearRampToValueAtTime(0, t + dur + .03);
    s.connect(f); f.connect(g); let tail = g;
    if (c.createStereoPanner && (pan || pan2)) { tail = c.createStereoPanner(); tail.pan.setValueAtTime(clamp(pan, -1, 1), t); tail.pan.linearRampToValueAtTime(clamp(pan2, -1, 1), t + dur); g.connect(tail); }
    tail.connect(bus); s.start(t, this.rand() * 1.5); s.stop(t + dur + .05);
    s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); tail.disconnect(); };
  }
  _tone(t, dur, points, { type = 'sine', pan = 0, bus = this.fx, vib = 0 } = {}) { // an oscillator with the same kind of path
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type;
    points.forEach(([x, a, hz], i) => { const at = t + x * dur, v = Math.max(a, .0001); if (i) { g.gain.exponentialRampToValueAtTime(v, at); o.frequency.exponentialRampToValueAtTime(hz, at); } else { g.gain.setValueAtTime(v, at); o.frequency.setValueAtTime(hz, at); } });
    g.gain.linearRampToValueAtTime(0, t + dur + .03);
    let l, lg; if (vib) { l = c.createOscillator(); lg = c.createGain(); l.frequency.value = 5.3; lg.gain.value = vib; l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + .05); }
    o.connect(g); let tail = g; if (pan && c.createStereoPanner) { tail = c.createStereoPanner(); tail.pan.value = clamp(pan, -1, 1); g.connect(tail); }
    tail.connect(bus); o.start(t); o.stop(t + dur + .05);
    o.onended = () => { o.disconnect(); g.disconnect(); tail.disconnect(); l?.disconnect(); lg?.disconnect(); };
  }

  // ---- musical state
  _score(id) {
    let s = this.scores.get(id);
    if (!s) {
      const P = PLACES[id];
      s = { mel: compose(P, hash(this.seed, id)), pad: voicings(P, 58, 4), arp: voicings(P, P.compAt, 4), counter: rng(hash('counter', this.seed, id))(), run: [] };
      for (let i = 0, top = Math.ceil(s.mel[0][0]); i < 6; i++) s.run.push(degree(P, top - 6 + i));
      this.scores.set(id, s);
    }
    return s;
  }
  _enter(id, start, t) {
    this.starts[id] = start;
    if (this.place === id && this.entered) return;
    this.place = id; this.entered = true;
    const P = PLACES[id];
    this.lead.send.gain.setTargetAtTime(P.wet, t, .15); this.accSend.gain.setTargetAtTime(P.wet * .85, t, .15); this.echoIn.gain.setTargetAtTime(P.echo, t, .15);
    this._warm(id);
  }
  _pos(id, beat) { return beat - (this.starts[id] ?? 0); }
  _degreeAt(id, pos) {
    const S = this._score(id), p = Math.max(0, pos), i = Math.floor(p), at = (k) => S.mel[Math.floor(k / 32) % S.mel.length][k % 32];
    const d = at(i), next = at(i + 1);
    if (p - i < .25) return d;
    const a = Math.ceil(d), b = Math.ceil(next); // half-beats: the step between, or a neighbour
    return Math.abs(b - a) >= 2 ? Math.round((a + b) / 2) : b === a ? a + 1 : b > a ? b + 1 : a + 1 > b + 1 ? a + 1 : b - 1;
  }
  _bassNote(P, [root, , slash]) { let m = 24 + ((P.tonic + (slash ?? root)) % 12); while (m < 38) m += 12; return m; } // D2..C#3
  _chordTones(id, pos) { const P = PLACES[id]; return pcsOf(P, chordAt(P, Math.max(0, Math.floor(pos)))); }
  _above(pcs, m, k) { const list = []; for (let x = m; list.length <= k; x++) if (pcs.includes(((x % 12) + 12) % 12)) list.push(x); return list[k]; }
  _below(pcs, m, from, to) { for (let x = m - from; x >= m - to; x--) if (pcs.includes(((x % 12) + 12) % 12)) return x; return m - 12; }
  _slot(t) { // nearest sixteenth of the running grid
    const { time, dur } = this.grid; if (!time) return t;
    const s = dur / 4, q = time + Math.round((t + LATENCY - time) / s) * s - LATENCY;
    return q < this.ctx.currentTime - .004 ? q + s : q;
  }

  // ================================================================================================= interface
  setVolume(v) { this.out.gain.setTargetAtTime(clamp(num(v, 1)) * .9, this.ctx.currentTime, .04); }

  begin({ time = 0, seed = 1 } = {}) {
    const t = this._at(time);
    this.seed = seed; this.scores.clear(); this.starts = {}; this.entered = false; this.fallen = false; this.leapEnd = 0; this.leapStart = 0; this.shardSlots = []; this.later = [];
    this.place = FIRST;
    this.acc.frequency.cancelScheduledValues(t); this.acc.frequency.setTargetAtTime(17000, t, .05);
    this.accGain.gain.cancelScheduledValues(t); this.accGain.gain.setTargetAtTime(1, t, .05);
    this._bed(null, t);
    for (const v of this.voices) if (v.sustained) this._release(v, t, .1);
  }

  // a bed that needs no calls to keep sounding (title screen, after a fall)
  _bed(id, t, level = .1) {
    if (this.bed && this.bed.id === id) return;
    if (this.bed) { this.bed.g.gain.cancelScheduledValues(t); this.bed.g.gain.setTargetAtTime(0, t, .35); this.bed.s.stop(t + 3); this.bed = null; }
    if (!id) return;
    const P = PLACES[id], c = this.ctx, s = c.createBufferSource(), g = c.createGain(), T = 6;
    s.buffer = this._buffer('bed' + id, Math.round(this.sr / 3), (sr) => { // loops without a seam: every frequency is a multiple of 1/T
      const o = new Float32Array(Math.round(T * sr)), root = 48 + P.tonic, fifth = P.scale.includes(7) ? 7 : 5, col = P.scale[1] > 1 ? P.scale[1] + 12 : 12;
      for (const [m, a] of [[root - (P.tonic > 6 ? 12 : 0), 1], [root, .6], [root + fifth - 12, .6], [root + fifth, .45], [root + col, .3]]) for (const [h, ha] of [[1, 1], [2, .25], [3, .09]]) for (const off of [0, 1]) {
        modes(o, sr, [[(Math.round(mtof(m) * h * T) + off) / T, a * ha * .12, 1e9, m * 1.7 + h + off * 2]]);
      }
      return o;
    });
    s.loop = true; s.connect(g); g.connect(this.bedBus); g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(level, t, .8); s.start(t);
    s.onended = () => { s.disconnect(); g.disconnect(); };
    this.bed = { id, s, g };
  }

  beat({ time, dur = .5, beat = 0, place, placeBeat, tension = 0, level = 0, streak = 0, rest = false } = {}) {
    const id = placeOf(place), P = PLACES[id], t0 = this._at(time), now = this.ctx.currentTime;
    this.grid = { time: num(time, t0), dur, beat };
    const pb = Math.max(0, Math.floor(num(placeBeat, this._pos(id, beat))));
    if (this.place !== id || !this.entered || this.starts[id] !== beat - pb) this._enter(id, beat - pb, t0);
    this.echoL.delayTime.setTargetAtTime(dur * .75, t0, .08); this.echoR.delayTime.setTargetAtTime(dur * .75, t0, .08);
    if (this.fallen) return;
    if (this.later.length) this._flush(t0 + dur);
    const S = this._score(id), bar = Math.floor(pb / 4), inBar = ((pb % 4) + 4) % 4, hi = (bar % 8) * 2 + (inBar >= 2 ? 1 : 0), chord = chordAt(P, Math.max(0, pb));
    const leaping = time > this.leapStart - .02 && time < this.leapEnd - .02;
    // energy brings the layers in one after another; a rest phrase takes them away again
    const e = bar / 4 + Math.max(0, level - 1) * .28 + tension * 1.3, on = (from, over = .5) => clamp((e - from) / over + .001) * (rest ? 0 : 1) * (leaping ? .35 : 1);
    const drive = .85 + .15 * clamp(tension + level * .04), G = P.g, r = this.rand;
    const when = (s) => { // step to time: swung sixteenths, a little human
      const base = time + (s * dur) / 4 + (s & 1 ? ((P.swing - .5) * dur) / 2 : 0) - LATENCY;
      return base + (s ? (r() - .35) * .009 : 0);
    };
    const vel = () => .86 + .28 * r();
    const each = (pat, fn) => { if (!pat) return; const b = steps(pat), s = b[bar % b.length]; for (let k = 0; k < 4; k++) { const ch = s[inBar * 4 + k]; if (!ch || ch === '.') continue; let t = k ? when(k) : t0; if (k && t < now - .02) continue; fn(ch, Math.max(t, now), k); } };

    // pads: on each chord change
    const changes = inBar === 0 || (inBar === 2 && P.chords[bar % 8].length > 1);
    if (changes && !leaping) {
      const hold = dur * (inBar === 0 && P.chords[bar % 8].length === 1 ? 4 : 2) - .05, v = S.pad[hi], level = .105 * G.pad * (rest ? 1.25 : 1) * (.9 + .25 * clamp(e / 3));
      v.forEach((m, i) => this._play(this._note(P.pad, m), t0 + i * .012, level * (i === 0 ? .9 : 1), { bus: this.padBus, pan: (i / (v.length - 1) - .5) * .9, hold, rel: .28, prio: 2, sustained: true }));
    }
    // bass: felt mallet on something large and hollow
    const full = on(.6, .3) > .5, root = this._bassNote(P, chord);
    if (!leaping) each(P.bass[full ? 1 : 0], (ch, t, k) => {
      let m = root;
      if (ch === '5') m = root + (P.scale.includes(7) ? 7 : 5); else if (ch === 'o') m = root + 12; else if (ch === '3') m = root + (Q[chord[1]][1] ?? 4);
      else if (ch === 'a') { const n = this._bassNote(P, chordAt(P, pb + 1)); m = P.scale.includes((n - 2 - P.tonic + 24) % 12) ? n - 2 : n - 1; if (n === root) m = root + (P.scale.includes(7) ? 7 : 5); }
      if (m > 52) m -= 12;
      const loud = ch === 'R' ? 1 : .68;
      this._play(this._note('felt', m), t, .3 * G.bass * loud * drive * (rest ? .7 : 1) * (full ? 1 : .85) * (k ? vel() : 1), { bus: this.bassBus, hold: ch === 'R' ? dur * 1.8 : dur * .9, rel: .07, prio: 3 });
    });
    // chords, broken into offbeats
    const busyArp = e >= 1 && !rest;
    each(P.arp[busyArp ? 1 : 0], (ch, t) => {
      const v = S.arp[hi], m = v[(+ch + (bar >> 3)) % v.length]; // the figure turns over every eight bars
      this._play(this._note(P.comp, m), t, .36 * G.comp * vel() * (leaping ? .6 : 1) * (rest ? .8 : 1), { bus: this.compBus, pan: +ch % 2 ? .38 : -.38, hold: dur * 1.6, rel: .12, prio: 1 });
    });
    if (streak >= 5 && !rest && !leaping) { // a run of dead centres sets pearls dancing between the landings
      const v = S.arp[hi], s = clamp((streak - 3) / 15); let m = v[(pb * 3 + 1) % v.length | 0] + 12; while (m < 80) m += 12;
      this._play(this._note('pearl', m), Math.max(now, when(inBar % 2 ? 1 : 3)), .05 + .08 * s, { bus: this.compBus, pan: inBar % 2 ? -.6 : .6, prio: 0 });
    }
    // percussion: light set, then the full set
    const breath = bar >= 8 && bar % 8 === 0 && inBar < 3 ? .4 : 1, light = on(.2, .5) * breath, heavy = on(1.2, .7) * breath;
    for (const [name, [a, b]] of Object.entries(P.perc)) {
      const useFull = heavy > 0 && b, lev = useFull ? .55 + .45 * heavy : light * .8;
      const pan = { grit: .3, tick: -.45, tok: .42, cast: -.35, slap: .18, drip: -.5, pop: .4, clank: -.3, brush: .15 }[name] ?? 0, mix = { grit: .42, brush: .36, udu: .42, slap: .34, drum: .42, cast: .3, tick: .3, tok: .32, drip: .34, pop: .34, clank: .26, gong: .34 }[name];
      each(useFull ? b : a, (ch, t) => this._play(this._hit(name), t, mix * G.perc * lev * drive * (+ch / 6) * vel(), { bus: this.percBus, pan: pan + (r() - .5) * .12, rate: name === 'gong' ? mtof(48 + P.tonic + (P.tonic < 4 ? 12 : 0)) / 146.8 : 1 + (r() - .5) * .04, prio: name === 'gong' ? 2 : 0 }));
      if (useFull && heavy > .8 && name === 'grit' && r() < .35 + .4 * tension) this._play(this._hit('grit'), when(r() < .5 ? 1 : 3), .05 * G.perc * vel(), { bus: this.percBus, pan: -.4, prio: 0 }); // ghosts
    }
    if (heavy > .5 && bar % 4 === 3 && inBar === 3) { // a little fill into the next phrase
      const names = Object.keys(P.perc).filter((n) => n !== 'gong' && n !== 'brush' && n !== 'grit');
      for (let k = 1; k < 4; k++) if (bar % 8 === 7 || k > 1) this._play(this._hit(names[(k + (bar >> 2)) % names.length]), Math.max(now, when(k)), (.08 + .05 * k) * G.perc * vel(), { bus: this.percBus, pan: (k - 2) * .5, rate: 1 + .06 * k, prio: 1 });
    }
    if (full && tension > .45 && !leaping && !rest && P.g.perc < 1.1) this._play(this._note('felt', root + 12), Math.max(now, when(2)), .2 * (tension - .4) * G.bass * vel(), { bus: this.bassBus, hold: dur * .35, rel: .05, prio: 1 }); // pulse under pressure
    // counter-line: short answers on the offbeats, in step, under or over the tune
    const c = on(2, .5);
    if (c > 0 && bar % 2 === 1) {
      const shape = S.counter < .34 ? { 1: [2], 2: [2], 3: [0, 2] } : S.counter < .67 ? { 0: [2], 1: [2], 3: [2] } : { 1: [2, 3], 2: [2], 3: [2] }, hits = shape[inBar];
      if (hits) for (const k of hits) {
        const low = P.base >= 69, target = P.base + (low ? -7 : 12) + (S.counter < .5 ? inBar * 2 : -inBar * 2), m = this._above(pcsOf(P, chord), target - 3, 0), t = when(k);
        if (t >= now - .02) this._play(this._note(P.counter, m), t, .2 * c * vel(), { bus: this.compBus, pan: .5, hold: dur * 1.4, rel: .15, prio: 1 });
      }
    }
  }

  land({ time, beat = 0, center = 1, streak = 0, kind = 'plate', pan = 0, strength = 1, place } = {}) {
    const id = placeOf(place ?? this.place), P = PLACES[id], t = this._at(time), p = pan * .55;
    if (this.place !== id || !this.entered) this._enter(id, Math.floor(beat), t);
    const pos = this._pos(id, beat), d = this._degreeAt(id, pos), m = degree(P, d), st = .55 + .45 * clamp(num(strength, 1)), good = clamp(center), rim = clamp((.34 - good) / .34), bar0 = ((pos % 4) + 4) % 4;
    const accent = (bar0 === 0 ? 1.06 : bar0 === 2 ? 1 : .93) * (pos % 1 ? .8 : 1) * (.96 + .09 * Math.sin((Math.PI * (Math.max(0, pos) % 32)) / 32)), level = .46 * P.g.lead * st * accent;
    for (const v of this.ringing) if (v && v.end > t && v.start < t) { v.g.gain.setTargetAtTime(v.gain * .34, t, .16); this._release(v, t + 1, .14); } // the plates before settle
    this.ringing = [];
    const L = { bus: this.lead, pan: p, prio: 5, bend: P.bend ?? 0 };
    const [tapLevel, tapRate] = P.tap ?? [1, 1]; // the contact: glass on this place's own clay
    this._play(this._hit('click'), t, (.19 + .05 * rim) * st * tapLevel * (kind === 'saucer' ? 1.15 : 1), { bus: this.lead, pan: p, rate: (kind === 'platter' ? .78 : kind === 'bowl' ? .88 : 1) * tapRate * (.96 + .08 * this.rand()), prio: 4 });
    if (rim > 0) { // choked, a shade flat, and the plate rattles on its pole
      const v = this._play(this._note(P.lead, m), t, level * (1 - .3 * rim), { ...L, rate: 1 - .008 * rim }); if (v) this._release(v, t + .09 + .2 * (1 - rim), .05 + .1 * (1 - rim));
      this._play(this._hit('clink'), t, .12 * rim * st, { bus: this.lead, pan: p, prio: 3 });
      this._play(this._hit('rattle'), t, .2 * rim * st, { bus: this.fx, pan: p, rate: .95 + .1 * this.rand(), prio: 2 });
      return;
    }
    this.ringing.push(this._play(this._note(P.lead, m), t, level * (.86 + .14 * good), L));
    if (P.lead === 'santur') this._play(this._note(P.lead, m), t + this.grid.dur / 4, level * .3, { ...L, pan: p + .2, prio: 2 }); // the second stroke
    const pcs = this._chordTones(id, pos);
    const rich = clamp((good - .62) / .3);
    if (rich > 0) this.ringing.push(this._play(this._note(P.lead, this._below(pcs, m, 3, 9)), t + .004, level * .5 * rich, { ...L, pan: p - .22, prio: 4 })); // harmony voice
    if (kind === 'bowl') this._play(this._note('bowl', m - 12), t, level * .3, { ...L, prio: 2 });
    if (kind === 'platter') { this._play(this._note('stone', m - 12), t, level * .4, { ...L, prio: 3 }); this._play(this._hit('drum'), t, .16 * st, { bus: this.lead, prio: 2 }); }
    if (kind === 'launch') this._play(this._note('felt', this._bassNote(P, chordAt(P, Math.max(0, pos))) + 12), t, .3 * st, { bus: this.lead, prio: 3 });
    if (rich > .5 && streak >= 3) { // a run of dead centres begins to shimmer
      const s = clamp((streak - 2) / 14), top = m + 12 > 96 ? m : m + 12;
      this.ringing.push(this._play(this._note('glass', top), t + .006, level * (.1 + .16 * s), { ...L, pan: p + .3, prio: 2, bend: 0 }));
      if (streak >= 10) this._play(this._note('pearl', this._above(pcs, m + 3, 0)), t + this.grid.dur / 2, level * .14 * s, { ...L, pan: -p, prio: 1, bend: 0 });
    }
  }

  bead({ time, index = 0, beat = 0, place, pan = 0 } = {}) {
    const id = placeOf(place ?? this.place), P = PLACES[id], pcs = this._chordTones(id, this._pos(id, beat));
    const from = P.base + 12 > 84 ? 81 : P.base + 14; let m = this._above(pcs, from, index); while (m > 98) m -= 12;
    this._play(this._note('pearl', m), this._at(time), .2 + .02 * Math.min(index, 4), { bus: this.lead, pan: pan * .6, prio: 3 });
  }

  graze({ time, pan = 0, place } = {}) {
    const id = placeOf(place ?? this.place), t = this._at(time), pcs = this._chordTones(id, this._pos(id, this.grid.beat));
    this._air(t, .42, [[0, .001, 700], [.35, .16, 2100], [1, .001, 800]], { q: 1.1, pan: pan * .9, pan2: -pan * .5 });
    const m = this._above(pcs, 86, 0);
    this._play(this._note('glass', m), t + .03, .19, { pan: pan * .6, prio: 3 }); this._play(this._note('glass', this._above(pcs, m + 3, 0)), t + .11, .13, { pan: -pan * .3, prio: 3 });
  }

  gold({ time, streak = 5, place } = {}) {
    const id = placeOf(place ?? this.place), t = this._at(time), pcs = this._chordTones(id, this._pos(id, this.grid.beat)), n = Math.min(8, 5 + Math.floor(streak / 10)), gap = this.grid.dur / 6;
    for (let i = 0; i < n; i++) { let m = this._above(pcs, 74, i); if (m > 98) m -= 12; this._play(this._note('musicbox', m), t + gap * (i + 1), .13 + .012 * i, { bus: this.lead, pan: (i % 2 ? .45 : -.45) * (i / n), prio: 3 }); }
    this._air(t, gap * (n + 4), [[0, .001, 3000], [.5, .02, 5200], [1, .001, 6500]], { q: .8 });
  }

  _flush(until) { const keep = []; for (const x of this.later) if (x.t < until) x.go(Math.max(x.t, this.ctx.currentTime)); else keep.push(x); this.later = keep; }

  _shardRoom(t, most) { // how many shards already share this sixteenth
    this.shardSlots = this.shardSlots.filter((x) => x > t - .4);
    const n = this.shardSlots.filter((x) => Math.abs(x - t) < .02).length; this.shardSlots.push(t);
    return n >= most ? 0 : .7 ** n;
  }
  crack({ time, pan = 0 } = {}) {
    if (this.fallen) return;
    const t = Math.max(this.ctx.currentTime, this._slot(this._at(time))), k = this._shardRoom(t, 2);
    this._play(this._hit('crack'), t, .17 * k * (.8 + .4 * this.rand()), { bus: this.shards, pan: pan * .8, rate: .85 + .3 * this.rand(), prio: 0 });
  }
  shatter({ time, size = .5, pan = 0, distance = .3 } = {}) {
    const t = Math.max(this.ctx.currentTime, this._slot(this._at(time))), k = this._shardRoom(t, 2) * (this.fallen ? .5 : 1), far = clamp(distance), g = (.11 + .13 * clamp(size)) * k * (1 - .55 * far) * (.8 + .4 * this.rand());
    this._play(this._hit('shatter'), t, g, { bus: far > .6 ? this.far : this.shards, pan: pan * .85, rate: 1.14 - .34 * clamp(size) + .1 * (this.rand() - .5), prio: 1 });
  }

  smash({ time, pan = 0, size = .7, place } = {}) {
    const t = this._at(time), s = clamp(num(size, .7)), id = placeOf(place ?? this.place);
    this._play(this._hit('smash'), t, .42 + .28 * s, { pan: pan * .5, rate: 1.16 - .3 * s, prio: 5 });
    this._play(this._hit('shatter'), t + .07, .16, { pan: -pan * .5 || .4, prio: 2 });
    if (!this.fallen) { const g = this.accGain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.5, t, .015); g.setTargetAtTime(1, t + .16, .18); }
    const pcs = this._chordTones(id, this._pos(id, this.grid.beat)); // what is left rings, in key
    for (let i = 0; i < 3; i++) this._play(this._note('pearl', this._above(pcs, 84, 2 - i)), t + .16 + .09 * i + .02 * this.rand(), .06, { pan: pan * .5 + (i - 1) * .4, prio: 1 });
  }

  leap({ time, dur = 1, place, nextPlace } = {}) {
    if (this.fallen) return;
    const id = placeOf(nextPlace ?? place ?? this.place), P = PLACES[id], t = this._at(time), end = t + dur; this._score(id);
    this.leapStart = num(time, t); this.leapEnd = this.leapStart + dur;
    if (id !== this.place) this._warm(id);
    for (const v of this.voices) if (v.sustained && v.start < t + .05) this._release(v, t, .25);
    this._air(t, dur, [[0, .002, 420], [.55, .035, 900], [.94, .10, 2300], [1, .004, 2600]], { q: .9, pan: -.25, pan2: .25 });
    // the next key's dominant, suspended, swelling into the landing
    const has = (x) => P.scale.includes(x), sus = [7, 12, has(1) ? 13 : 14, has(6) && !has(5) ? 18 : 17].map((x) => P.tonic + x).map((x) => 55 + ((((x - 55) % 12) + 12) % 12)).sort((a, b) => a - b);
    sus.forEach((m, i) => this._play(this._note(P.pad === 'ice' ? 'ice' : 'pad', m), t + .02 * i, .13, { bus: this.padBus, pan: (i - 1.5) * .35, hold: dur - .06, rel: .09, prio: 3, swell: dur * .9, sustained: true }));
    // a run of sixteenths up to the first note of the new tune
    const s = this.grid.dur / 4, run = this._score(id).run, n = Math.min(6, Math.max(3, Math.floor(dur / s) - 2));
    this.later = run.slice(6 - n).map((m, i) => ({ t: end - (n - i) * s, go: (at) => this._play(this._note(P.comp, m), at, .08 + .13 * ((i + 1) / n), { bus: this.compBus, pan: -.4 + (.8 * i) / n, prio: 2, hold: s * 2.5 }) }));
    this._flush(t + this.grid.dur);
    this._play(this._hit('brush'), end - s * 2, .12, { bus: this.percBus, prio: 1 });
  }

  arrive({ time, place } = {}) {
    if (this.fallen) return;
    const id = placeOf(place ?? this.place), P = PLACES[id], t = this._at(time);
    if (this.place !== id || !this.entered) this._enter(id, this.grid.time ? this.grid.beat + Math.round((num(time, t) - this.grid.time) / this.grid.dur) : 0, t);
    this.leapEnd = Math.min(this.leapEnd, num(time, t));
    const S = this._score(id), root = this._bassNote(P, P.chords[0][0]), pcs = pcsOf(P, P.chords[0][0]);
    this._play(this._note('felt', root), t, .42, { bus: this.bassBus, prio: 4 }); this._play(this._note('felt', root + 12), t, .2, { bus: this.bassBus, prio: 3 });
    this._play(this._hit('drum', 0), t, .3, { bus: this.percBus, prio: 3 });
    S.arp[0].forEach((m, i) => this._play(this._note(P.lead, m), t + .004 + .026 * i, .13 * P.g.lead, { bus: this.compBus, pan: -.5 + i * .33, prio: 3 })); // strummed
    for (let i = 0; i < 4; i++) this._play(this._note('glass', this._above(pcs, Math.max(79, P.base + 12), i)), t + this.grid.dur * (.25 + .25 * i), .055 - .006 * i, { bus: this.compBus, pan: i % 2 ? .55 : -.55, prio: 1 });
    this._play(this._note('bowl', root + 12), t, .12, { bus: this.padBus, prio: 2, sustained: true });
    this._air(t, 1.1, [[0, .05, 3200], [.25, .022, 2400], [1, .001, 900]], { q: .7 });
  }

  fall({ time, reason, pan = 0 } = {}) {
    const t = this._at(time), id = this.place; this.fallen = true; this.leapEnd = 0; this.later = [];
    const f = this.acc.frequency, g = this.accGain.gain;
    f.cancelScheduledValues(t); f.setValueAtTime(9000, t); f.exponentialRampToValueAtTime(380, t + .5); g.cancelScheduledValues(t); g.setTargetAtTime(.5, t + .1, .3);
    for (const v of this.voices) { // tape-slow
      if (v.start > t + .005) { v.src.stop(t); v.end = t; continue; } // not yet sounding: never will
      if (v.end > t + .1) { v.src.playbackRate.setTargetAtTime(v.rate * .88, t, .35); if (v.sustained) this._release(v, t + .6, .5); }
    }
    this._bed(id, t + .35, .12);
    this._tone(t + .04, 1.02, [[0, .001, 1250], [.12, .075, 1180], [.6, .05, 620], [1, .001, 260]], { pan, vib: 22 }); // the whistle down
    this._air(t + .04, 1.02, [[0, .001, 1500], [.2, .04, 1250], [1, .001, 300]], { q: 3, pan });
    const c = t + 1.1; // and far below
    this._play(this._hit('smash', 1), c, reason === 'quiet' ? .1 : .2, { bus: this.far, pan: pan * .4, rate: .9, prio: 5 });
    this._play(this._hit('shatter', 3), c + .16, .15, { bus: this.far, pan: -.3, prio: 3 }); this._play(this._hit('shatter', 6), c + .39, .11, { bus: this.far, pan: .35, rate: 1.15, prio: 3 });
    this._play(this._hit('rattle', 1), c + .55, .07, { bus: this.far, pan: .1, prio: 2 });
  }

  best({ time, place } = {}) {
    const id = placeOf(place ?? this.place), P = PLACES[id], t = this._at(time), s = this.grid.dur / 2, pcs = pcsOf(P, P.chords[0][0]), base = 62;
    const IV = [5, 9, 12].map((i) => (P.tonic + (P.scale.includes(i % 12) ? i : i - 1) + 24) % 12);
    [[0, IV], [1, IV], [2, pcs]].forEach(([k, set]) => { for (let i = 0; i < 3; i++) this._play(this._note('musicbox', this._above(set, base + k * 2, i)), t + s * k + .012 * i, k === 2 ? .17 : .12, { bus: this.lead, pan: (i - 1) * .4, prio: 4 }); });
    for (let i = 0; i < 5; i++) { let m = this._above(pcs, 74, i); if (m > 96) m -= 12; this._play(this._note('glass', m), t + s * (2.5 + i * .5), .12 - .012 * i, { bus: this.lead, pan: i % 2 ? .5 : -.5, prio: 3 }); }
    this._play(this._note('felt', this._bassNote(P, P.chords[0][0])), t + s * 2, .3, { bus: this.fx, prio: 3 }); this._play(this._hit('brush'), t + s, .1, { prio: 1 });
  }

  rumble({ time, dur = 2, pan = 0 } = {}) {
    const t = num(time, 0), s = this.grid.dur / 4, n = Math.max(3, Math.round(dur / s)), first = this._slot(this._at(t));
    for (let i = 0, h = 0; i < n; i++) { // a gallop: short short LONG, the long one on the beat
      const at = first + i * s, step = Math.round((at + LATENCY - this.grid.time) / s) & 3; if (step === 1) continue;
      const x = i / (n - 1), near = Math.sin(Math.PI * clamp(x)) ** 1.6, g = (.09 + .58 * near) * (step === 0 ? 1 : step === 3 ? .62 : .5);
      this._play(this._hit('hoof', h++), at + (this.rand() - .5) * .006, g, { pan: pan * (1 - 2 * x) * .85, rate: (step === 0 ? .9 : 1.04) * (.97 + .06 * this.rand()), prio: 4, bus: this.fx });
      if (step === 0 && near > .35) this._play(this._hit('drum', 0), at, .24 * near, { pan: pan * (1 - 2 * x) * .4, prio: 3 });
    }
  }

  wind({ time, dur = 1, pan = 0 } = {}) {
    const t = this._at(time), pcs = this._chordTones(this.place, this._pos(this.place, this.grid.beat)), f = mtof(this._above(pcs, 81, 0));
    this._air(t, dur, [[0, .001, 900], [.12, .09, 1600], [.7, .075, 1400], [1, .001, 800]], { q: .6, pan: pan * .8 });
    this._tone(t, dur, [[0, .0005, f * .94], [.2, .02, f], [.75, .018, f], [1, .0005, f * .97]], { pan: pan * .6, vib: 9 });
  }

  idle({ time, beat = 0, place } = {}) {
    const id = placeOf(place), P = PLACES[id], t = this._at(time), L = P.scale.length;
    this._bed(id, t, .085);
    const near = (semi) => P.scale.reduce((b, x, i) => (Math.abs(x - semi) < Math.abs(P.scale[b] - semi) ? i : b), 0), third = near(4), fifth = near(7);
    const m = degree(P, [0, fifth, third, fifth, 1, fifth, third, beat % 16 < 8 ? fifth : L][((Math.floor(beat) % 8) + 8) % 8]);
    this.lead.send.gain.setTargetAtTime(.45, t, .1); this.entered = false;
    this._play(this._hit('click'), t, .05, { bus: this.lead, rate: .9 + .1 * this.rand(), prio: 3 });
    this._play(this._note(P.lead, m), t, .24 * P.g.lead * (beat % 4 === 0 ? 1.1 : .9), { bus: this.lead, pan: beat % 2 ? .12 : -.12, prio: 4 });
  }

  ui() { this._play(this._hit('tick', 0), this.ctx.currentTime, .3, { prio: 3 }); }
}

// for tests and tools: the tune as midi numbers
export function tune(place, seed) { const P = PLACES[placeOf(place)]; return compose(P, hash(seed, placeOf(place))).map((p) => p.map((d) => degree(P, d))); }
export const PLACE_IDS = Object.keys(PLACES);
