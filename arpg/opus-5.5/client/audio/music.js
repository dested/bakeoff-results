// Generative music. Each track is a step sequencer driven by a lookahead scheduler: the engine calls
// track.schedule(untilTime) and the track emits notes (via synth primitives) for every step before that time.
// Notes are created only when their step is reached, so node count stays bounded.
import { tone, noise, fm, pluck, kRate } from './synth.js';
import { vox, bell as sfxBell } from './sfx.js';
import { mtof, rand, pick, chance, clamp, wave } from './dsp.js';
import { MUSIC_LEVELS } from './levels.js';

const BASIC = new Set(['sine', 'square', 'sawtooth', 'triangle']);

// ---------------------------------------------------------------- harmony helpers
const Q = { m: [0, 3, 7], M: [0, 4, 7], s4: [0, 5, 7], d: [0, 3, 6], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], s2: [0, 2, 7] };
const ch = (root, q = 'm') => ({ r: root, t: Q[q] });
const arpNotes = (c) => [c.r + 12, c.r + 12 + c.t[2], c.r + 24, c.r + 24 + c.t[1], c.r + 24 + c.t[2], c.r + 36];
const padNotes = (c, oct = 12) => [c.r + oct, c.r + oct + c.t[2], c.r + oct + 12 + c.t[1]];
const chordPcs = (c) => c.t.map((x) => (c.r + x) % 12);

function scaleRange(root, steps, lo, hi) {
  const out = [];
  for (let m = lo; m <= hi; m++) if (steps.includes(((m - root) % 12 + 12) % 12)) out.push(m);
  return out;
}
const AEOL = [0, 2, 3, 5, 7, 8, 10];
const DOR = [0, 2, 3, 5, 7, 9, 10];
const PHRY = [0, 1, 3, 5, 7, 8, 10];

/** Random-walk melody over a scale; ends on a chord tone. Returns [[midi, steps], ...]. */
function walk(scale, startNear, len, c, durs = [2, 2, 3, 4]) {
  let idx = 0, best = 1e9;
  for (let i = 0; i < scale.length; i++) if (Math.abs(scale[i] - startNear) < best) { best = Math.abs(scale[i] - startNear); idx = i; }
  const pcs = chordPcs(c);
  const out = [];
  for (let k = 0; k < len; k++) {
    if (k > 0) idx = clamp(idx + pick([-2, -1, -1, -1, 1, 1, 1, 2, 0, 3, -3]), 0, scale.length - 1);
    if (k === len - 1 || k === 0) {
      // snap to chord tone
      let j = idx, d = 0;
      while (d < 4) {
        if (scale[idx + d] != null && pcs.includes(scale[idx + d] % 12)) { j = idx + d; break; }
        if (scale[idx - d] != null && pcs.includes(scale[idx - d] % 12)) { j = idx - d; break; }
        d++;
      }
      idx = j;
    }
    out.push([scale[idx], k === len - 1 ? pick([4, 6, 8]) : pick(durs)]);
  }
  return out;
}

// ---------------------------------------------------------------- instruments (tr = Track)
function padChord(tr, t, notes, hold, vel, o = {}) {
  const ctx = tr.ctx;
  const a = o.a ?? 1.2, r = o.r ?? 1.8;
  const end = t + a + hold + r;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + a);
  g.gain.setValueAtTime(vel, t + a + hold);
  g.gain.linearRampToValueAtTime(0, end);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  kRate(lp.frequency, lp.Q, lp.gain, lp.detune);
  lp.Q.value = o.Q ?? 0.7;
  const cut = o.cut ?? 1200;
  lp.frequency.setValueAtTime(cut * (o.cut0 ?? 0.5), t);
  lp.frequency.linearRampToValueAtTime(cut, t + a + hold * 0.5);
  lp.frequency.linearRampToValueAtTime(cut * 0.55, end);
  lp.connect(g);
  g.connect(tr.out);
  let n = 2;
  if (o.wet) {
    const s = ctx.createGain();
    s.gain.value = o.wet;
    g.connect(s);
    s.connect(tr.wet);
    n++;
    tr.eng.retire(end, [s], 0);
  }
  let lfoG = null;
  if (o.vib) {
    const lo = ctx.createOscillator();
    lo.frequency.value = o.vib[0];
    lfoG = ctx.createGain();
    lfoG.gain.value = o.vib[1];
    lo.connect(lfoG);
    lo.start(t);
    lo.stop(end + 0.05);
    n += 2;
  }
  const det = o.det ?? [-8, 8];
  const type = o.type || 'sawtooth';
  const scale = 1 / Math.sqrt(notes.length * det.length);
  const mix = ctx.createGain();
  mix.gain.value = scale;
  mix.connect(lp);
  for (const m of notes) {
    for (const d of det) {
      const osc = ctx.createOscillator();
      if (BASIC.has(type)) osc.type = type;
      else osc.setPeriodicWave(wave(ctx, type));
      kRate(osc.frequency, osc.detune);
      osc.frequency.value = mtof(m);
      osc.detune.value = d + rand(-2, 2);
      if (lfoG) lfoG.connect(osc.detune);
      osc.connect(mix);
      osc.start(t);
      osc.stop(end + 0.05);
      n++;
    }
  }
  tr.eng.retire(end, [g], n + 1);
}

const harp = (tr, t, m, vel, o = {}) => {
  const v = tr.voice(t);
  pluck(v, { m, kind: 'harp', vol: vel, wet: o.wet ?? 0.35, pan: o.pan, flt: o.ff ? 'lowpass' : null, ff: o.ff, fixf: true });
  tr.done(v);
};
const lute = (tr, t, m, vel, o = {}) => {
  const v = tr.voice(t);
  pluck(v, { m, kind: 'lute', vol: vel, wet: o.wet ?? 0.3, pan: o.pan, flt: 'lowpass', ff: o.ff ?? 2600, fixf: true, d: o.d });
  tr.done(v);
};
const bellN = (tr, t, m, vel, o = {}) => {
  const v = tr.voice(t, o.dry === 0);
  sfxBell(v, { f: mtof(m), d: o.d ?? 3, vol: vel, wet: o.wet ?? 0.5, ratio: o.ratio ?? 3.5, index: o.index ?? 1.6, pan: o.pan });
  tr.done(v);
};
const flute = (tr, t, m, dur, vel, o = {}) => {
  const v = tr.voice(t);
  const f = mtof(m);
  tone(v, { type: o.type || 'soft', fp: [[0, f * 0.985], [0.09, f]], a: 0.12, h: Math.max(0.05, dur - 0.12), d: 0.7, vol: vel, vib: [4.8, 14], wet: o.wet ?? 0.55, flt: 'lowpass', ff: 3000, fixf: true });
  noise(v, { flt: 'bandpass', ff: f * 2, Q: 3, a: 0.06, h: dur * 0.3, d: dur * 0.6, vol: vel * 0.35, wet: 0.4, fixf: true });
  tr.done(v);
};
const choirN = (tr, t, notes, hold, vel, o = {}) => {
  const v = tr.voice(t);
  vox(v, { f: notes.map(mtof), vowel: o.vowel || 'o', vowel2: o.vowel2, a: o.a ?? 1.4, h: hold, d: o.d ?? 3, vol: vel, vib: [4.6, 9], unison: 2, spread: 11, Q: o.Q ?? 6, wet: o.wet ?? 0.6, fs: o.fs ?? 1 });
  tr.done(v);
};
const taiko = (tr, t, vel, size = 1) => {
  const v = tr.voice(t);
  tone(v, { f: 110 / size, f2: 55 / size, glide: 0.12, a: 0.002, d: 0.4 * size, vol: vel * 0.55 });
  tone(v, { f: 210 / size, f2: 150 / size, glide: 0.06, a: 0.001, d: 0.14, vol: vel * 0.3 });
  noise(v, { color: 'pink', flt: 'bandpass', ff: 450 / size, Q: 1.2, a: 0.001, d: 0.14, vol: vel * 1.1, wet: 0.2 });
  noise(v, { flt: 'bandpass', ff: 1800, Q: 1, a: 0.0005, d: 0.035, vol: vel * 0.35 });
  tr.done(v);
};
const metal = (tr, t, m, vel, o = {}) => {
  const v = tr.voice(t);
  fm(v, { f: mtof(m), ratio: o.ratio ?? 2.76, index: o.index ?? 2.5, index2: 0.1, d: o.d ?? 1.6, vol: vel, wet: o.wet ?? 0.6, pan: o.pan ?? rand(-0.6, 0.6) });
  noise(v, { flt: 'highpass', ff: 3000, a: 0.0005, d: 0.04, vol: vel * 1.5, pan: o.pan });
  tr.done(v);
};
const pulse = (tr, t, m, vel, d = 0.7) => {
  const v = tr.voice(t);
  const f = mtof(m);
  tone(v, { f: f * 2.2, f2: f, glide: 0.05, a: 0.003, d, vol: vel });
  tr.done(v);
};
const drop = (tr, t, m, vel) => {
  const v = tr.voice(t);
  const f = mtof(m);
  tone(v, { f, f2: f * 1.6, glide: 0.035, a: 0.002, d: 0.16, vol: vel, wet: 0.9, pan: rand(-0.7, 0.7) });
  tone(v, { t: 0.01, f: f * 2.01, a: 0.002, d: 0.6, vol: vel * 0.25, wet: 0.9, pan: rand(-0.7, 0.7) });
  tr.done(v);
};
const bass = (tr, t, m, vel, d = 0.25, ff = 1400) => {
  const v = tr.voice(t);
  tone(v, { type: 'sawtooth', f: mtof(m), a: 0.003, d, vol: vel, flt: 'lowpass', ff, ff2: 220, fglide: d * 0.6, Q: 3, fixf: true });
  tone(v, { f: mtof(m), a: 0.003, d: d * 1.2, vol: vel * 0.4 });
  tr.done(v);
};
const hat = (tr, t, vel) => {
  const v = tr.voice(t);
  noise(v, { flt: 'highpass', ff: 7000, a: 0.001, d: 0.05, vol: vel, pan: rand(-0.3, 0.3) });
  tr.done(v);
};
const riser = (tr, t, dur, vel) => {
  const v = tr.voice(t);
  noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 250], [dur, 4500]], Q: 2.5, a: dur, d: 0.05, rel: 'lin', vol: vel, wet: 0.4 });
  tr.done(v);
};
const crash = (tr, t, vel) => {
  const v = tr.voice(t);
  noise(v, { flt: 'highpass', ff: 3500, a: 0.002, d: 2.2, vol: vel, wet: 0.6 });
  tone(v, { f: 70, f2: 35, glide: 0.4, a: 0.002, d: 1.2, vol: vel * 2.2 });
  tr.done(v);
};

// ---------------------------------------------------------------- the main theme (D minor, 3/4, eighth-note steps)
const THEME_CHORDS = [
  ch(38), ch(46, 'M'), ch(41, 'M'), ch(45, 'M'), ch(46, 'M'), ch(41, 'M'), ch(45, 'M'), ch(38),
  ch(38), ch(43), ch(38), ch(45, 'M'), ch(46, 'M'), ch(41, 'M'), ch(45, 'M'), ch(38),
];
const THEME = [
  [[69, 4], [65, 2]], [[67, 3], [65, 1], [62, 2]], [[69, 2], [72, 2], [70, 2]], [[69, 6]],
  [[65, 4], [67, 2]], [[69, 3], [67, 1], [65, 2]], [[64, 2], [62, 2], [61, 2]], [[62, 6]],
  [[74, 4], [72, 2]], [[70, 3], [69, 1], [67, 2]], [[69, 2], [65, 2], [62, 2]], [[64, 6]],
  [[70, 4], [69, 2]], [[69, 2], [72, 2], [69, 2]], [[67, 2], [64, 2], [61, 2]], [[62, 6]],
];
// step-indexed lookup: THEME_STEPS[bar][step] = [midi, durSteps] | undefined
const THEME_STEPS = THEME.map((bar) => {
  const arr = [];
  let s = 0;
  for (const [m, d] of bar) { arr[s] = [m, d]; s += d; }
  return arr;
});

// ---------------------------------------------------------------- tracks
// Each: { bpm, spb (steps per beat), bpb (beats per bar), init(tr), step(tr, i, t) }
export const TRACKS = {
  title: {
    bpm: 63, spb: 2, bpb: 3,
    init: () => ({ arpPat: [0, 1, 2, 3, 4, 2] }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 6), s = i % 6;
      const tb = bar % 16, loop = Math.floor(bar / 16) % 4;
      const c = THEME_CHORDS[tb];
      const barDur = tr.stepDur * 6;
      if (s === 0) {
        if (tb % 2 === 0) padChord(tr, t, padNotes(c), barDur * 2 - 1.2, 0.05, { a: 1.2, r: 2.2, cut: 1100, wet: 0.5, vib: [0.3, 5] });
        else padChord(tr, t, padNotes(c), barDur - 1.0, 0.04, { a: 1.0, r: 2.0, cut: 1000, wet: 0.5 });
        if (tb % 4 === 0) padChord(tr, t, [38, 45], barDur * 4 - 1.5, 0.02, { type: 'soft', a: 2, r: 3, cut: 500, det: [-4, 4] });
        if (tb === 0) bellN(tr, t, 50, 0.07, { d: 6, wet: 0.9 });
        if (s === 0 && tb === 0) S.arpPat = pick([[0, 1, 2, 3, 4, 2], [0, 2, 3, 4, 5, 3], [0, 1, 3, 2, 4, 1]]);
      }
      // harp arpeggio (sparser in the quiet loop)
      const arp = arpNotes(c);
      const n = arp[S.arpPat[s]];
      if (loop !== 3 || s % 2 === 0) harp(tr, t + rand(0, 0.012), n, (s === 0 ? 0.3 : 0.2) * (loop === 3 ? 0.8 : 1));
      // melody
      const mel = THEME_STEPS[tb][s];
      if (mel) {
        const [m, d] = mel;
        const dur = d * tr.stepDur;
        if (loop === 0) { bellN(tr, t, m + 12, 0.13, { d: Math.max(1.5, dur * 1.6), ratio: 2, index: 1.1, wet: 0.5 }); harp(tr, t, m, 0.22); }
        else if (loop === 1) flute(tr, t, m + 12, dur * 0.95, 0.085);
        else if (loop === 2) { bellN(tr, t, m + 12, 0.1, { d: Math.max(1.5, dur * 1.6), ratio: 2, index: 1.1, wet: 0.5 }); choirN(tr, t, [m], dur * 0.6, 0.06, { a: 0.25, d: 1.2, vowel: 'o' }); }
        else if (loop === 3 && tb % 4 === 0 && s === 0) harp(tr, t, m + 12, 0.15);
      }
    },
  },

  town: {
    bpm: 60, spb: 2, bpb: 3,
    init: () => ({ phrase: null, pIdx: 0, pat: [0, 1, 2, 3, 2, 1], mel: null }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 6), s = i % 6;
      const barDur = tr.stepDur * 6;
      if ((s === 0 && bar % 4 === 0) || !S.phrase) {
        // new 4-bar phrase: either a theme quote or a free progression
        if (chance(0.3)) {
          const q = pick([0, 4, 8, 12]);
          S.phrase = { chords: THEME_CHORDS.slice(q, q + 4), theme: q };
        } else {
          const P = pick([
            [ch(38), ch(46, 'M'), ch(41, 'M'), ch(36, 'M')],
            [ch(46, 'M'), ch(41, 'M'), ch(36, 'M'), ch(38)],
            [ch(38), ch(41, 'M'), ch(36, 'M'), ch(46, 'M')],
            [ch(43), ch(38), ch(46, 'M'), ch(45, 'M')],
            [ch(38), ch(36, 'M'), ch(46, 'M'), ch(45, 's4')],
          ]);
          S.phrase = { chords: P, theme: -1 };
          S.mel = chance(0.45) ? { bar: (Math.random() * 2) | 0, notes: null } : null;
        }
        S.pat = pick([[0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 4, 2], [0, -1, 2, 3, -1, 2], [0, 1, 2, -1, 3, -1]]);
        padChord(tr, t, [38, 45], barDur * 4 - 1, 0.017, { type: 'soft', a: 2.5, r: 3, cut: 420, det: [-3, 3] });
        if (chance(0.4)) bellN(tr, t + barDur * rand(0, 2), pick([62, 57, 69]), 0.05, { d: 5, wet: 1, dry: 0 });
      }
      const pb = bar % 4;
      const c = S.phrase.chords[pb];
      if (s === 0) padChord(tr, t, padNotes(c), barDur - 0.8, 0.028, { a: 1, r: 1.8, cut: 900, wet: 0.4 });
      const arp = arpNotes(c);
      const k = S.pat[s];
      if (k >= 0 && !(s > 0 && chance(0.08))) lute(tr, t + rand(0, 0.015), arp[k], s === 0 ? 0.3 : 0.2 + rand(-0.04, 0.04), { pan: (k - 2) * 0.15, ff: 2200 });
      // melody: theme quote or random walk on the lute, an octave above
      if (S.phrase.theme >= 0) {
        const mel = THEME_STEPS[S.phrase.theme + pb][s];
        if (mel) lute(tr, t, mel[0] + 12, 0.24, { ff: 3200, wet: 0.4 });
      } else if (S.mel && pb >= S.mel.bar && pb < S.mel.bar + 2) {
        if (!S.mel.notes) {
          S.mel.notes = walk(scaleRange(2, AEOL, 62, 81), 72, 4 + ((Math.random() * 3) | 0), c, [1, 2, 2, 3]);
          S.mel.next = i;
          S.mel.k = 0;
        }
        if (i >= S.mel.next && S.mel.k < S.mel.notes.length) {
          const [m, d] = S.mel.notes[S.mel.k++];
          lute(tr, t, m, 0.22, { ff: 3200, wet: 0.4 });
          S.mel.next = i + d;
        }
      }
    },
  },

  fields: {
    bpm: 56, spb: 2, bpb: 4,
    init: () => ({ prog: null, fl: null }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 8), s = i % 8;
      const barDur = tr.stepDur * 8;
      if ((s === 0 && bar % 8 === 0) || !S.prog) {
        S.prog = pick([
          [ch(45), ch(41, 'M'), ch(38), ch(40)],
          [ch(45), ch(48, 'M'), ch(43, 'M'), ch(40)],
          [ch(45), ch(38), ch(41, 'M'), ch(40, 's4')],
          [ch(41, 'M'), ch(45), ch(38), ch(45)],
        ]);
      }
      const c = S.prog[Math.floor(bar / 2) % 4];
      if (s === 0 && bar % 2 === 0) {
        padChord(tr, t, [c.r, c.r + 7, c.r + 12, c.r + 12 + c.t[1]], barDur * 2 - 1.5, 0.06, { a: 2.2, r: 3, cut: 650, det: [-10, 0, 10], vib: [4.5, 7], wet: 0.45 });
      }
      if (s === 0 && bar % 4 === 0) padChord(tr, t, [45], barDur * 4 - 2, 0.035, { type: 'soft', a: 3, r: 3, cut: 300, det: [-3, 3] });
      // mournful flute phrase now and then
      if (s === 0 && !S.fl && bar % 2 === 0 && chance(0.33)) {
        S.fl = { notes: walk(scaleRange(9, AEOL, 69, 84), pick([76, 72, 81]), 3 + ((Math.random() * 4) | 0), c, [2, 3, 4, 4, 6]), next: i + pick([0, 2, 4]), k: 0 };
      }
      if (S.fl && i >= S.fl.next) {
        const [m, d] = S.fl.notes[S.fl.k++];
        flute(tr, t, m, d * tr.stepDur * 0.95, 0.1, { type: 'hollow' });
        S.fl.next = i + d;
        if (S.fl.k >= S.fl.notes.length) S.fl = null;
      }
      // sparse low harp
      if (s % 2 === 0 && chance(0.09)) harp(tr, t, pick(arpNotes(c).slice(0, 3)), 0.14, { wet: 0.6, ff: 1800 });
    },
  },

  mire: {
    bpm: 60, spb: 2, bpb: 4,
    init: () => ({ prog: null }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 8), s = i % 8;
      const barDur = tr.stepDur * 8;
      if ((s === 0 && bar % 8 === 0) || !S.prog) {
        S.prog = pick([
          [ch(40), ch(41, 'M'), ch(40), ch(38)],
          [ch(40), ch(45), ch(41, 'M'), ch(40)],
          [ch(40), ch(43, 'M'), ch(41, 'M'), ch(40, 's2')],
        ]);
      }
      const c = S.prog[Math.floor(bar / 2) % 4];
      if (s === 0 && bar % 2 === 0) {
        padChord(tr, t, [c.r + 12, c.r + 12 + c.t[2], c.r + 24 + c.t[1]], barDur * 2 - 1.5, 0.06, { a: 2, r: 2.5, cut: 520, det: [-19, 17], vib: [0.23, 14], wet: 0.5, Q: 2 });
        padChord(tr, t, [c.r, c.r + 7], barDur * 2 - 1.5, 0.04, { type: 'triangle', a: 2, r: 2.5, cut: 300, det: [-6, 6] });
      }
      const sc = scaleRange(4, PHRY, 76, 96);
      if (chance(0.13)) drop(tr, t + rand(0, 0.08), pick(sc), 0.1);
      if (s % 4 === 0 && chance(0.06)) bellN(tr, t, pick(scaleRange(4, PHRY, 64, 76)), 0.06, { ratio: 3.5, index: 1, d: 3, wet: 0.8 });
    },
  },

  vaults: {
    bpm: 84, spb: 2, bpb: 4,
    init: () => ({ pat: [1, 0, 0, 1, 0, 0, 1, 0] }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 8), s = i % 8;
      const barDur = tr.stepDur * 8;
      const root = 36; // C
      if (s === 0 && bar % 4 === 0) {
        S.pat = pick([[1, 0, 0, 1, 0, 0, 1, 0], [1, 0, 0, 1, 0, 1, 0, 0], [1, 0, 0, 0, 1, 0, 1, 0], [1, 0, 1, 1, 0, 0, 1, 0]]);
        const tense = bar % 8 === 4;
        padChord(tr, t, tense ? [root, root + 6, root + 13] : [root, root + 7, root + 12], barDur * 4 - 1.5, 0.08, { a: 1.5, r: 2, cut: 300, det: [-7, 7], vib: [0.15, 10], Q: 3 });
      }
      if (S.pat[s]) pulse(tr, t, s === 0 ? root : root + (bar % 8 >= 4 && s === 6 ? 1 : 0), s === 0 ? 0.4 : 0.26, 0.55);
      if (chance(0.09)) metal(tr, t + rand(0, 0.04), pick([72, 73, 78, 79, 84]), 0.07, { ratio: pick([2.76, 3.17, 1.41]) });
      if (s === 0 && bar % 4 === 2 && chance(0.6)) metal(tr, t, 60, 0.08, { ratio: 2.41, index: 3, d: 2.5, pan: 0 });
      if (s === 0 && bar % 8 === 6) {
        padChord(tr, t, [72, 73], barDur * 1.5, 0.025, { a: barDur * 1.5, r: 0.4, cut: 3000, det: [-12, 12], vib: [6, 12], wet: 0.5 });
        riser(tr, t, barDur * 2 - 0.05, 0.12);
      }
    },
  },

  cathedral: {
    bpm: 52, spb: 2, bpb: 4,
    init: () => ({ prog: null, line: null }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 8), s = i % 8;
      const barDur = tr.stepDur * 8;
      if ((s === 0 && bar % 8 === 0) || !S.prog) {
        S.prog = pick([
          [ch(47), ch(43, 'M'), ch(40), ch(42, 'M')],
          [ch(47), ch(38, 'M'), ch(45, 'M'), ch(42, 's4')],
          [ch(43, 'M'), ch(47), ch(40), ch(42, 'M')],
        ]);
      }
      const c = S.prog[Math.floor(bar / 2) % 4];
      if (s === 0 && bar % 2 === 0) {
        choirN(tr, t, [c.r + 12, c.r + 12 + c.t[2], c.r + 24 + c.t[1], c.r + 24], barDur * 2 - 1.6, 0.075, { a: 1.6, d: 4, vowel: pick(['o', 'ah', 'u']), wet: 0.7 });
      }
      if (s === 0 && bar % 4 === 0) padChord(tr, t, [35, 42, 47], barDur * 4 - 2, 0.06, { type: 'organ', a: 2.5, r: 3, cut: 900, det: [-3, 3], wet: 0.6 });
      if (s === 0 && bar % 2 === 1 && !S.line && chance(0.4)) {
        S.line = { notes: walk(scaleRange(11, AEOL, 66, 79), 71, 3 + ((Math.random() * 3) | 0), c, [3, 4, 4, 6]), next: i, k: 0 };
      }
      if (S.line && i >= S.line.next) {
        const [m, d] = S.line.notes[S.line.k++];
        choirN(tr, t, [m], d * tr.stepDur * 0.8, 0.06, { a: 0.4, d: 2, vowel: 'u', vowel2: 'o', wet: 0.8, fs: 1.1 });
        S.line.next = i + d;
        if (S.line.k >= S.line.notes.length) S.line = null;
      }
      if (s === 0 && bar % 8 === 0 && chance(0.6)) bellN(tr, t, 47, 0.09, { d: 7, wet: 1, index: 2.2 });
    },
  },

  boss: {
    bpm: 124, spb: 4, bpb: 4,
    init: () => ({ sec: 0, inten: 0, prog: null }),
    step(tr, i, t) {
      const S = tr.s;
      const bar = Math.floor(i / 16), s = i % 16;
      const barDur = tr.stepDur * 16;
      if ((s === 0 && bar % 8 === 0) || !S.prog) {
        S.sec = Math.floor(bar / 8);
        S.inten = S.sec === 0 ? 0 : 1 + ((S.sec - 1) % 3);
        S.prog = S.sec % 2 ? [ch(38), ch(39, 'M'), ch(36, 'M'), ch(45, 'M')] : [ch(38), ch(46, 'M'), ch(36, 'M'), ch(45, 'M')];
        if (S.sec > 0) crash(tr, t, 0.18);
      }
      const I = S.inten;
      const c = S.prog[Math.floor(bar / 2) % 4];
      const lastBar = bar % 8 === 7;
      // taiko
      const P = [
        { big: [0, 10], mid: [6], small: [3, 13] },
        { big: [0, 6, 10], mid: [8, 14], small: [3, 12, 13] },
        { big: [0, 3, 6, 10], mid: [8, 12, 14], small: [2, 5, 11, 13, 15] },
        { big: [0, 3, 6, 10], mid: [4, 8, 12, 14], small: [2, 5, 7, 11, 13, 15] },
      ][I];
      if (lastBar && s >= 8 && I > 0) taiko(tr, t, 0.35 + (s - 8) * 0.06, 0.8);
      else if (P.big.includes(s)) taiko(tr, t, 0.85, 1.25);
      else if (P.mid.includes(s)) taiko(tr, t, 0.5, 0.95);
      else if (P.small.includes(s)) taiko(tr, t, 0.28, 0.7);
      // ostinato
      const OST = [0, 0, 0, 1, 0, 0, 3, 0, 0, 0, 0, 1, 0, 5, 3, 1];
      const root = c.r;
      if (I === 0) { if (s % 4 === 0) bass(tr, t, root + 12 + (s === 8 ? 1 : 0), 0.2, 0.35, 1600); }
      else if (I === 1) { if (s % 2 === 0) bass(tr, t, root + 12 + OST[s], s % 4 === 0 ? 0.22 : 0.15, 0.22, 2000); }
      else bass(tr, t, root + 12 + OST[s], s % 4 === 0 ? 0.22 : 0.14, 0.18, 2600);
      // harmony
      if (s === 0 && bar % 2 === 0) {
        padChord(tr, t, [c.r + 12, c.r + 19, c.r + 24 + c.t[1], c.r + 24], barDur * 2 - 1, 0.075, { a: 0.5, r: 1, cut: 1500 + I * 500, det: [-9, 0, 9], vib: [5.5, 8], wet: 0.35 });
        if (I >= 1) for (const m of [c.r + 24, c.r + 31, c.r + 36 + c.t[1]]) {
          const v = tr.voice(t);
          tone(v, { type: 'sawtooth', f: mtof(m), a: 0.02, h: 0.12, d: 0.4, vol: I >= 2 ? 0.06 : 0.04, flt: 'lowpass', ffp: [[0, 400], [0.05, 3000], [0.3, 900]], wet: 0.4 });
          tr.done(v);
        }
        if (I >= 3) choirN(tr, t, [c.r + 24, c.r + 31, c.r + 36 + c.t[1]], barDur * 2 - 1.2, 0.07, { a: 0.6, d: 2, vowel: 'ah', wet: 0.5 });
      }
      if (s === 0) pulse(tr, t, root, 0.18, 0.7);
      if (I >= 2 && s % 2 === 0) hat(tr, t, s % 4 === 2 ? 0.1 : 0.05);
      if (lastBar && s === 0) riser(tr, t, barDur - 0.05, 0.18);
      if (I >= 1 && s === 8 && bar % 4 === 3 && !lastBar) metal(tr, t, 74, 0.04, { ratio: 3.17, d: 1.5 });
    },
  },
};

export const TRACK_NAMES = Object.keys(TRACKS);

export class Track {
  constructor(eng, name) {
    const ctx = eng.ctx;
    this.eng = eng;
    this.ctx = ctx;
    this.name = name;
    this.def = TRACKS[name];
    this.stepDur = 60 / this.def.bpm / this.def.spb;
    const lvl = (MUSIC_LEVELS[name] ?? 1);
    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(eng.musicIn);
    this.wfade = ctx.createGain();
    this.wfade.gain.value = 0;
    this.wfade.connect(eng.musicWetIn);
    this.out = ctx.createGain();
    this.out.gain.value = lvl;
    this.out.connect(this.fade);
    this.wet = ctx.createGain();
    this.wet.gain.value = lvl;
    this.wet.connect(this.wfade);
    this.s = this.def.init ? this.def.init(this) : {};
    this.i = 0;
    this.next = 0;
    this.stopAt = Infinity;
  }
  /** a voice with its own terminal gains (detached from the bus once finished) */
  voice(t, toWet = false) { return this.eng.voiceOn(toWet ? this.wet : this.out, this.wet, t); }
  done(v) { this.eng.done(v); }
  start(t, fade = 2) {
    this.next = t + 0.08;
    for (const g of [this.fade.gain, this.wfade.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(1, t + fade);
    }
  }
  stop(t, fade = 2) {
    this.stopAt = t + fade;
    for (const g of [this.fade.gain, this.wfade.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + fade);
    }
  }
  /** returns false once fully stopped */
  schedule(until, now = 0) {
    if (this.next >= this.stopAt) return false;
    if (this.next < now - 0.05) {
      // timer starvation (background tab): skip missed steps instead of playing them all at once
      const skip = Math.ceil((now - this.next) / this.stepDur);
      this.i += skip;
      this.next += skip * this.stepDur;
    }
    let guard = 0;
    while (this.next < until && guard++ < 64) {
      try { this.def.step(this, this.i, this.next); } catch (e) { if (!this.err) { this.err = e; console.warn('[audio] music step error', this.name, e); } }
      this.i++;
      this.next += this.stepDur;
    }
    return true;
  }
  dispose() {
    try { this.fade.disconnect(); this.wfade.disconnect(); } catch (e) { /* ignore */ }
  }
}
