// Sound-effect recipes. Each recipe takes a voice (see synth.js) and schedules nodes starting at v.t.
// Everything is synthesised; loudness is normalised afterwards by levels.js (measured offline).
import { tone, noise, fm, pluck, lfo, mtof, kRate } from './synth.js';
import { rand, shaperCurve } from './dsp.js';

// ---------------------------------------------------------------- building blocks
const VOWELS = {
  a: [[800, 1], [1150, 0.5], [2900, 0.2]],
  e: [[420, 1], [1800, 0.45], [2600, 0.22]],
  i: [[300, 1], [2250, 0.4], [3000, 0.25]],
  o: [[470, 1], [820, 0.65], [2800, 0.12]],
  u: [[330, 1], [720, 0.45], [2500, 0.1]],
  ah: [[650, 1], [1080, 0.6], [2650, 0.18]],
};

/** Formant "voice": sawtooth source(s) (+ optional raspy noise) through parallel vowel band-passes. */
export function vox(v, o) {
  const ctx = v.ctx;
  const t0 = v.t + (o.t || 0);
  const a = o.a ?? 0.02, h = o.h ?? 0, d = o.d ?? 0.3;
  const total = a + h + d;
  const end = t0 + total;
  const mix = ctx.createGain();
  mix.gain.value = 1;
  const freqs = Array.isArray(o.f) ? o.f : [o.f];
  const oscs = [];
  for (const f0 of freqs) {
    for (let k = 0; k < (o.unison || 1); k++) {
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sawtooth';
      kRate(osc.frequency, osc.detune);
      const f = f0 * v.p;
      if (o.fp) {
        const k = (f0 / freqs[0]) * v.p;
        osc.frequency.setValueAtTime(o.fp[0][1] * k, t0);
        for (let i = 1; i < o.fp.length; i++) osc.frequency.exponentialRampToValueAtTime(o.fp[i][1] * k, t0 + o.fp[i][0]);
      } else {
        osc.frequency.setValueAtTime(f, t0);
        if (o.f2) osc.frequency.exponentialRampToValueAtTime((o.f2 * f) / f0, t0 + (o.glide ?? total));
      }
      osc.detune.value = (k - ((o.unison || 1) - 1) / 2) * (o.spread ?? 12);
      if (o.vib) lfo(v, osc.detune, o.vib[0] * rand(0.9, 1.1), o.vib[1], t0, end, 'sine', o.vib[2]);
      osc.connect(mix);
      osc.start(t0);
      osc.stop(end + 0.03);
      v.srcs.push(osc);
      oscs.push(osc);
      v.n += 1;
    }
  }
  if (o.rasp) {
    noise(v, { t: o.t, color: 'pink', a, h, d, vol: o.rasp, to: mix, flt: 'highpass', ff: 300, dry: 1 });
  }
  let src = mix;
  if (o.drive) {
    const ws = ctx.createWaveShaper();
    ws.curve = shaperCurve(ctx, o.drive);
    mix.connect(ws);
    src = ws;
    v.n++;
  }
  const g = ctx.createGain();
  const peak = o.vol ?? 0.5;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + a);
  if (h) g.gain.setValueAtTime(peak, t0 + a + h);
  g.gain.exponentialRampToValueAtTime(peak * 0.001, end);
  g.gain.setValueAtTime(0, end + 0.001);
  const fs = (o.fs ?? 1) * Math.sqrt(v.p);
  const V1 = VOWELS[o.vowel || 'a'];
  const V2 = o.vowel2 ? VOWELS[o.vowel2] : null;
  for (let i = 0; i < V1.length; i++) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    kRate(bp.frequency, bp.Q, bp.gain, bp.detune);
    bp.Q.value = o.Q ?? 8;
    bp.frequency.setValueAtTime(V1[i][0] * fs, t0);
    if (V2) bp.frequency.exponentialRampToValueAtTime(V2[i][0] * fs, t0 + (o.vglide ?? total));
    const bg = ctx.createGain();
    bg.gain.value = V1[i][1] * 3.2;
    src.connect(bp);
    bp.connect(bg);
    bg.connect(g);
    v.n += 2;
  }
  v.n += 2;
  let last = g;
  if (o.trem) {
    const tg = ctx.createGain();
    tg.gain.value = 1 - o.trem[1] / 2;
    lfo(v, tg.gain, o.trem[0], o.trem[1] / 2, t0, end, 'sine');
    g.connect(tg);
    last = tg;
  }
  if (o.pan != null) {
    const pn = ctx.createStereoPanner();
    pn.pan.value = o.pan;
    last.connect(pn);
    last = pn;
  }
  last.connect(v.out);
  if (o.wet && v.wet) {
    const s = ctx.createGain();
    s.gain.value = o.wet;
    last.connect(s);
    s.connect(v.wet);
  }
  if (end > v.end) v.end = end;
}

const whoosh = (v, o) =>
  noise(v, {
    color: o.color || 'pink',
    t: o.t,
    flt: 'bandpass',
    Q: o.Q ?? 1.6,
    ffp: [[0, o.f1], [o.dur * (o.peak ?? 0.45), o.f2], [o.dur, o.f3 ?? o.f1 * 1.3]],
    a: o.dur * (o.peak ?? 0.45),
    d: o.dur * (1 - (o.peak ?? 0.45)),
    rel: 'lin',
    vol: o.vol ?? 0.9,
    wet: o.wet,
    pan: o.pan,
    pan2: o.pan2,
  });

const thud = (v, o = {}) => {
  const f = o.f ?? 120;
  tone(v, { t: o.t, f, f2: f * 0.42, glide: o.glide ?? 0.08, a: 0.001, d: o.d ?? 0.16, vol: o.vol ?? 0.55, drive: o.drive });
  noise(v, { t: o.t, color: 'brown', flt: 'lowpass', ff: o.ff ?? 700, a: 0.001, d: (o.d ?? 0.16) * 0.7, vol: (o.vol ?? 0.55) * 1.1 });
};

const boom = (v, o = {}) => {
  const f = o.f ?? 75;
  tone(v, { t: o.t, f: f * 1.6, f2: f * 0.38, glide: o.glide ?? 0.35, a: 0.002, d: o.d ?? 0.9, vol: o.vol ?? 0.8, drive: o.drive ?? 2 });
  noise(v, { t: o.t, color: 'brown', flt: 'lowpass', ff: o.ff ?? 450, ff2: 110, a: 0.003, h: o.h ?? 0.05, d: (o.d ?? 0.9) * 1.1, vol: (o.vol ?? 0.8) * 1.2, wet: o.wet });
  noise(v, { t: o.t, flt: 'lowpass', ff: 3500, a: 0.0005, d: 0.06, vol: (o.vol ?? 0.8) * 0.5 });
};

const coin = (v, t, f, vol = 0.12) => {
  fm(v, { t, f, ratio: 1.47, index: 1.4, index2: 0.1, d: rand(0.18, 0.32), vol, flt: 'highpass', ff: 1200, fixf: true });
  fm(v, { t: t + 0.002, f: f * 1.34, ratio: 2.1, index: 0.8, d: rand(0.1, 0.2), vol: vol * 0.5, fixf: true });
};

const bell = (v, o) => {
  fm(v, { t: o.t, f: o.f, ratio: o.ratio ?? 3.5, index: o.index ?? 2.2, index2: 0.08, id: (o.d ?? 2) * 0.5, d: o.d ?? 2, vol: o.vol ?? 0.15, wet: o.wet, pan: o.pan });
  tone(v, { t: o.t, f: o.f * 2.76, a: 0.001, d: (o.d ?? 2) * 0.35, vol: (o.vol ?? 0.15) * 0.25, wet: o.wet, pan: o.pan });
};

const sparkle = (v, o) => {
  const notes = o.notes;
  for (let i = 0; i < notes.length; i++) {
    tone(v, {
      t: (o.t || 0) + i * (o.step ?? 0.05) + rand(0, o.jit ?? 0.01),
      type: o.type || 'sine', f: mtof(notes[i]), a: 0.002, d: o.d ?? 0.5, vol: o.vol ?? 0.08, wet: o.wet ?? 0.4,
      pan: o.spread ? rand(-o.spread, o.spread) : undefined,
    });
  }
};

const brass = (v, o) =>
  tone(v, {
    t: o.t, type: 'sawtooth', f: o.f, a: o.a ?? 0.03, h: o.h ?? 0.2, d: o.d ?? 0.5,
    flt: 'lowpass', ffp: [[0, 350], [0.06, o.bright ?? 3200], [(o.h ?? 0.2) + 0.2, (o.bright ?? 3200) * 0.45]], Q: 1.2,
    vol: o.vol ?? 0.12, vib: o.vib ?? [5.5, 8], wet: o.wet, pan: o.pan,
  });

const crackle = (v, o) =>
  noise(v, { t: o.t, color: 'crackle', flt: o.flt || 'highpass', ff: o.ff ?? 1500, Q: o.Q, a: o.a ?? 0.01, h: o.h, d: o.d ?? 0.4, vol: o.vol ?? 0.5, rate: o.rate, wet: o.wet });

const rumble = (v, o) =>
  noise(v, { t: o.t, color: 'brown', flt: 'lowpass', ff: o.ff ?? 250, ff2: o.ff2, a: o.a ?? 0.05, h: o.h ?? 0.3, d: o.d ?? 0.6, vol: o.vol ?? 1, trem: o.trem, wet: o.wet });

const bloop = (v, t, f, vol = 0.18, wet) => tone(v, { t, f, f2: f * 1.9, glide: 0.045, a: 0.003, d: 0.07, vol, wet });

// ---------------------------------------------------------------- recipes
export const SFX = {
  // ------------------------------------------------ UI
  ui_click(v) {
    tone(v, { type: 'triangle', f: 1400, f2: 850, glide: 0.03, a: 0.001, d: 0.05, vol: 0.35 });
    noise(v, { flt: 'bandpass', ff: 3200, Q: 2, a: 0.0005, d: 0.022, vol: 0.35 });
  },
  ui_open(v) {
    noise(v, { flt: 'bandpass', ff: 500, ff2: 2400, Q: 1.3, a: 0.07, d: 0.11, rel: 'lin', vol: 0.5, color: 'pink' });
    pluck(v, { t: 0.01, m: 72, kind: 'lute', vol: 0.25, d: 0.4 });
    pluck(v, { t: 0.07, m: 79, kind: 'lute', vol: 0.22, d: 0.45 });
  },
  ui_close(v) {
    noise(v, { flt: 'bandpass', ff: 2200, ff2: 450, Q: 1.3, a: 0.04, d: 0.12, rel: 'lin', vol: 0.5, color: 'pink' });
    pluck(v, { t: 0.01, m: 76, kind: 'lute', vol: 0.22, d: 0.35 });
    pluck(v, { t: 0.06, m: 69, kind: 'lute', vol: 0.22, d: 0.4 });
  },
  error(v) {
    for (const [t, f] of [[0, 155], [0.13, 138]]) {
      tone(v, { t, type: 'square', f, a: 0.004, h: 0.06, d: 0.05, rel: 'lin', vol: 0.2, flt: 'lowpass', ff: 900 });
      tone(v, { t, f: f / 2, a: 0.004, h: 0.06, d: 0.06, rel: 'lin', vol: 0.3 });
    }
  },
  equip(v) {
    noise(v, { flt: 'bandpass', ff: 1700, ff2: 900, Q: 1, a: 0.01, d: 0.1, vol: 0.5 });
    fm(v, { t: 0.025, f: 1250, ratio: 2.71, index: 1.6, d: 0.35, vol: 0.12 });
    fm(v, { t: 0.06, f: 1630, ratio: 1.93, index: 1.2, d: 0.25, vol: 0.07 });
    thud(v, { t: 0.02, f: 190, vol: 0.35, d: 0.08 });
  },
  pickup_item(v) {
    noise(v, { flt: 'bandpass', ff: 1400, ff2: 800, Q: 1, a: 0.012, d: 0.12, vol: 0.5 });
    tone(v, { type: 'triangle', f: 270, f2: 200, a: 0.002, d: 0.09, vol: 0.32 });
    tone(v, { t: 0.03, type: 'triangle', f: 620, a: 0.002, d: 0.07, vol: 0.08 });
  },
  pickup_gold(v) {
    const n = 4 + ((Math.random() * 2) | 0);
    for (let i = 0; i < n; i++) coin(v, i * 0.032 + rand(0, 0.02), rand(2300, 3500), 0.11);
    thud(v, { f: 300, vol: 0.12, d: 0.05 });
  },
  gold_sell(v) {
    for (let i = 0; i < 9; i++) coin(v, i * 0.035 + rand(0, 0.02), rand(2200, 3600), 0.1);
    bell(v, { t: 0.33, f: 2093, ratio: 3.5, index: 1.6, d: 0.9, vol: 0.12, wet: 0.3 });
    bell(v, { t: 0.33, f: 2637, ratio: 3.5, index: 1.3, d: 0.8, vol: 0.09, wet: 0.3 });
  },
  trade_done(v) {
    bell(v, { f: mtof(74), d: 1.1, vol: 0.13, wet: 0.35, ratio: 2, index: 1.2 });
    bell(v, { t: 0.13, f: mtof(81), d: 1.3, vol: 0.13, wet: 0.35, ratio: 2, index: 1.2 });
    for (let i = 0; i < 3; i++) coin(v, 0.05 + i * 0.04, rand(2400, 3400), 0.07);
  },
  chat(v) {
    tone(v, { f: 880, f2: 1150, glide: 0.04, a: 0.003, d: 0.09, vol: 0.22 });
    tone(v, { t: 0.06, f: 1320, a: 0.003, d: 0.14, vol: 0.15 });
  },
  party_join(v) {
    pluck(v, { m: 62, vol: 0.4, wet: 0.35 });
    pluck(v, { t: 0.09, m: 66, vol: 0.38, wet: 0.35 });
    pluck(v, { t: 0.18, m: 69, vol: 0.38, wet: 0.35 });
    bell(v, { t: 0.27, f: mtof(74), d: 1.4, vol: 0.1, wet: 0.45, ratio: 2, index: 1 });
  },
  levelup(v) {
    const seq = [[0, 62], [0.11, 69], [0.22, 74]];
    for (const [t, m] of seq) brass(v, { t, f: mtof(m), a: 0.02, h: 0.06, d: 0.25, vol: 0.1, wet: 0.3 });
    for (const m of [62, 66, 69, 74, 78]) brass(v, { t: 0.36, f: mtof(m) * rand(0.998, 1.002), a: 0.04, h: 0.55, d: 0.9, vol: 0.075, wet: 0.4, bright: 2800 });
    boom(v, { t: 0.36, f: 73, vol: 0.45, d: 0.8 });
    sparkle(v, { t: 0.4, notes: [86, 90, 93, 98, 102], step: 0.06, d: 0.9, vol: 0.06, wet: 0.5, spread: 0.5 });
    noise(v, { t: 0.3, flt: 'highpass', ff: 6000, a: 0.08, d: 1.2, vol: 0.25, wet: 0.5 });
    bell(v, { t: 0.36, f: mtof(86), d: 2, vol: 0.06, wet: 0.5, ratio: 2, index: 1.2 });
  },
  death(v) {
    for (const m of [50, 53, 57, 62]) {
      tone(v, { type: 'organ', f: mtof(m), fp: [[0, mtof(m)], [0.6, mtof(m)], [2.6, mtof(m - 1)]], a: 0.15, h: 0.8, d: 2.2, vol: 0.06, flt: 'lowpass', ff: 1400, ff2: 500, wet: 0.5 });
    }
    bell(v, { f: mtof(38) * 2, ratio: 3.5, index: 2.5, d: 4, vol: 0.22, wet: 0.6 });
    bell(v, { t: 1.4, f: mtof(38) * 2, ratio: 3.5, index: 2, d: 3.5, vol: 0.14, wet: 0.6 });
    noise(v, { color: 'pink', flt: 'lowpass', ff: 900, ff2: 200, a: 0.3, d: 2.0, vol: 0.35, wet: 0.5 });
    tone(v, { f: 55, f2: 41, a: 0.05, d: 2.2, vol: 0.4 });
  },
  potion(v) {
    noise(v, { flt: 'bandpass', ff: 2200, Q: 4, a: 0.001, d: 0.04, vol: 0.4 }); // cork
    for (let i = 0; i < 3; i++) {
      const t = 0.08 + i * 0.16;
      const f = 210 - i * 22;
      tone(v, { t, f, f2: f * 2.2, glide: 0.07, a: 0.006, d: 0.1, vol: 0.5, flt: 'lowpass', ff: 1200 });
      noise(v, { t, color: 'brown', flt: 'bandpass', ff: 500, Q: 2, a: 0.01, d: 0.08, vol: 0.4 });
    }
    sparkle(v, { t: 0.56, notes: [79, 83, 86], step: 0.05, d: 0.5, vol: 0.05, wet: 0.4 });
  },
  waypoint(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 250], [0.55, 2300], [1.4, 450]], Q: 2.5, a: 0.45, h: 0.15, d: 0.9, vol: 1, wet: 0.5 });
    tone(v, { type: 'triangle', f: 220, f2: 880, glide: 0.7, vib: [6, 25], a: 0.35, d: 1.0, vol: 0.1, wet: 0.5 });
    tone(v, { type: 'triangle', f: 330, f2: 1320, glide: 0.7, detune: 9, vib: [5, 25], a: 0.35, d: 1.0, vol: 0.08, wet: 0.5 });
    sparkle(v, { t: 0.45, notes: [81, 86, 88, 93, 98], step: 0.07, d: 0.6, vol: 0.05, wet: 0.6, spread: 0.6 });
    tone(v, { t: 0.5, f: 70, f2: 45, a: 0.02, d: 0.7, vol: 0.4 });
  },
  revive(v) {
    for (const m of [69, 73, 76, 81]) tone(v, { type: 'soft', f: mtof(m), a: 0.45, h: 0.2, d: 1.3, vol: 0.07, wet: 0.5, vib: [5, 6] });
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 300], [0.6, 3000]], Q: 1.5, a: 0.55, d: 0.4, vol: 0.6, wet: 0.5 });
    sparkle(v, { t: 0.5, notes: [88, 93, 97, 100, 105], step: 0.06, d: 0.8, vol: 0.05, wet: 0.6, spread: 0.6 });
    bell(v, { t: 0.55, f: mtof(81), d: 2, vol: 0.08, wet: 0.5, ratio: 2, index: 1 });
  },
  quest(v) {
    pluck(v, { m: 62, vol: 0.35, wet: 0.35 });
    pluck(v, { t: 0.1, m: 69, vol: 0.35, wet: 0.35 });
    pluck(v, { t: 0.2, m: 74, vol: 0.35, wet: 0.35 });
    bell(v, { t: 0.3, f: mtof(76), d: 1.8, vol: 0.12, wet: 0.5, ratio: 3.5, index: 1.5 });
    bell(v, { t: 0.3, f: mtof(81), d: 1.6, vol: 0.07, wet: 0.5, ratio: 2, index: 1 });
    noise(v, { t: 0.25, color: 'pink', flt: 'bandpass', ff: 1800, Q: 1, a: 0.05, d: 0.5, vol: 0.2, wet: 0.5 });
  },

  // ------------------------------------------------ loot
  drop_0(v) {
    thud(v, { f: 110, vol: 0.55, d: 0.14 });
    noise(v, { flt: 'bandpass', ff: 2000, Q: 1, a: 0.001, d: 0.03, vol: 0.15 });
  },
  drop_1(v) {
    thud(v, { f: 115, vol: 0.4, d: 0.12 });
    tone(v, { t: 0.03, f: 1318.5, a: 0.002, d: 0.7, vol: 0.14, wet: 0.2 });
    tone(v, { t: 0.03, f: 2637, a: 0.002, d: 0.3, vol: 0.035 });
  },
  drop_2(v) {
    thud(v, { f: 120, vol: 0.4, d: 0.12 });
    bell(v, { t: 0.03, f: 1568, ratio: 2, index: 1.3, d: 1.0, vol: 0.13, wet: 0.3 });
    bell(v, { t: 0.11, f: 2349, ratio: 2, index: 1.1, d: 1.0, vol: 0.11, wet: 0.3 });
  },
  drop_3(v) {
    thud(v, { f: 120, vol: 0.4, d: 0.12 });
    sparkle(v, { t: 0.03, notes: [86, 88, 92, 93, 97, 98, 100], step: 0.045, type: 'glass', d: 0.9, vol: 0.07, wet: 0.5, spread: 0.4 });
    for (const m of [74, 81, 88]) tone(v, { t: 0.05, type: 'triangle', f: mtof(m), detune: rand(-8, 8), a: 0.18, d: 1.2, vol: 0.05, wet: 0.5, vib: [5, 10] });
    noise(v, { t: 0.05, flt: 'highpass', ff: 7000, a: 0.15, d: 0.9, vol: 0.25, trem: [13, 0.8], wet: 0.4 });
  },
  drop_4(v) {
    boom(v, { f: 70, vol: 0.75, d: 1.2, drive: 2.5, wet: 0.3 });
    fm(v, { f: 523, ratio: 1.41, index: 4, index2: 0.2, d: 1.8, vol: 0.1, wet: 0.4 });
    sparkle(v, { t: 0.06, notes: [74, 78, 81, 86, 90, 93, 98], step: 0.055, type: 'glass', d: 1.3, vol: 0.09, wet: 0.5, spread: 0.5 });
    for (const m of [50, 57, 62, 66, 69]) brass(v, { t: 0.42, f: mtof(m) * rand(0.997, 1.003), a: 0.06, h: 0.7, d: 1.4, vol: 0.075, wet: 0.45, bright: 3000 });
    vox(v, { t: 0.4, f: [mtof(62), mtof(66), mtof(69), mtof(74)], vowel: 'ah', vowel2: 'o', a: 0.25, h: 0.6, d: 1.8, vol: 0.1, vib: [5, 10], unison: 2, spread: 12, Q: 5, wet: 0.6 });
    bell(v, { t: 0.42, f: mtof(86), d: 3, vol: 0.12, wet: 0.6, ratio: 2, index: 1.6 });
    bell(v, { t: 0.42, f: mtof(93), d: 2.6, vol: 0.08, wet: 0.6, ratio: 2, index: 1.2 });
    noise(v, { t: 0.1, flt: 'highpass', ff: 5000, a: 0.32, d: 1.6, vol: 0.32, wet: 0.5 });
    boom(v, { t: 0.42, f: 55, vol: 0.5, d: 1.4, drive: 1.5 });
  },

  // ------------------------------------------------ combat
  swing(v) {
    whoosh(v, { f1: 380, f2: 1600, f3: 600, dur: 0.24, Q: 1.8, vol: 0.9 });
  },
  hit_flesh(v) {
    tone(v, { f: 140, f2: 55, glide: 0.06, a: 0.001, d: 0.12, vol: 0.6 });
    noise(v, { flt: 'lowpass', ff: 2000, ff2: 400, a: 0.001, d: 0.09, vol: 0.75 });
    noise(v, { flt: 'bandpass', ff: 750, ff2: 350, Q: 3, a: 0.003, d: 0.1, vol: 0.45 });
  },
  hit_metal(v) {
    fm(v, { f: 740, ratio: 2.76, index: 3, index2: 0.3, d: 0.5, vol: 0.16 });
    fm(v, { f: 1180, ratio: 1.53, index: 2, d: 0.3, vol: 0.08 });
    noise(v, { flt: 'highpass', ff: 3000, a: 0.0005, d: 0.05, vol: 0.45 });
    thud(v, { f: 200, vol: 0.32, d: 0.06 });
  },
  hit_fire(v) {
    noise(v, { flt: 'bandpass', ff: 2200, ff2: 600, Q: 0.8, a: 0.002, d: 0.28, vol: 0.9 });
    crackle(v, { ff: 1500, a: 0.002, d: 0.35, vol: 0.4 });
    thud(v, { f: 120, vol: 0.3, d: 0.1 });
  },
  hit_frost(v) {
    fm(v, { f: 2600, ratio: 1.5, index: 1.2, d: 0.35, vol: 0.09 });
    fm(v, { t: 0.015, f: 3500, ratio: 2.2, index: 1, d: 0.25, vol: 0.07 });
    noise(v, { flt: 'highpass', ff: 4000, a: 0.0005, d: 0.07, vol: 0.35 });
    noise(v, { color: 'dust', flt: 'highpass', ff: 4500, a: 0.002, d: 0.22, vol: 0.5 });
    thud(v, { t: 0.004, f: 150, vol: 0.18, d: 0.07 });
  },
  hit_poison(v) {
    noise(v, { flt: 'bandpass', ffp: [[0, 1500], [0.13, 380]], Q: 4, a: 0.003, d: 0.18, vol: 0.9 });
    bloop(v, 0.03, 300, 0.22);
    bloop(v, 0.09, 430, 0.16);
    thud(v, { f: 110, vol: 0.18, d: 0.08 });
  },
  hit_gloom(v) {
    tone(v, { type: 'sawtooth', f: 110, f2: 60, glide: 0.2, flt: 'lowpass', ff: 1000, ff2: 200, a: 0.002, d: 0.35, vol: 0.32 });
    tone(v, { f: 233, a: 0.004, d: 0.45, vol: 0.12, vib: [9, 40] });
    tone(v, { f: 247, a: 0.004, d: 0.45, vol: 0.12 });
    noise(v, { color: 'pink', flt: 'bandpass', ff: 500, Q: 2, a: 0.002, d: 0.15, vol: 0.55 });
  },
  crit(v) {
    SFX.hit_flesh(v);
    noise(v, { t: 0.003, flt: 'bandpass', ff: 2500, Q: 0.7, a: 0.0005, d: 0.09, vol: 0.45, drive: 8 });
    crackle(v, { t: 0.006, ff: 1200, a: 0.001, d: 0.16, vol: 0.9 });
    tone(v, { t: 0.008, f: 95, f2: 35, glide: 0.15, a: 0.004, d: 0.32, vol: 0.4, drive: 3 });
    tone(v, { type: 'square', f: 3000, f2: 800, glide: 0.02, a: 0.0005, d: 0.03, vol: 0.1, flt: 'lowpass', ff: 5000 });
  },
  block(v) {
    fm(v, { f: 520, ratio: 1.83, index: 3.5, index2: 0.2, d: 0.65, vol: 0.15 });
    fm(v, { f: 870, ratio: 2.41, index: 2, d: 0.4, vol: 0.08 });
    thud(v, { t: 0.003, f: 150, vol: 0.3, d: 0.1 });
    noise(v, { flt: 'highpass', ff: 2500, a: 0.0005, d: 0.04, vol: 0.25 });
  },
  player_hurt(v) {
    const f = rand(150, 175);
    vox(v, { f, f2: f * 0.7, glide: 0.25, vowel: 'ah', vowel2: 'u', a: 0.015, h: 0.07, d: 0.22, vol: 0.45, rasp: 0.25, drive: 1.5, Q: 6 });
    thud(v, { t: 0.01, f: 100, vol: 0.12, d: 0.08 });
  },
  footstep(v) {
    noise(v, { color: 'brown', flt: 'lowpass', ff: 500, a: 0.003, d: 0.08, vol: 0.5 });
    noise(v, { flt: 'bandpass', ff: 1800, Q: 1, a: 0.002, d: 0.035, vol: 0.1 });
  },

  // ------------------------------------------------ warden
  strike(v) {
    whoosh(v, { f1: 300, f2: 1300, f3: 500, dur: 0.3, Q: 1.5, vol: 1 });
    noise(v, { t: 0.04, flt: 'bandpass', ff: 3600, ff2: 5200, Q: 14, a: 0.01, d: 0.32, vol: 0.45 });
    noise(v, { color: 'brown', flt: 'lowpass', ff: 300, a: 0.08, d: 0.15, rel: 'lin', vol: 0.5 });
  },
  bash(v) {
    tone(v, { f: 100, f2: 45, glide: 0.1, a: 0.001, d: 0.25, vol: 0.65, drive: 2 });
    noise(v, { color: 'brown', flt: 'lowpass', ff: 900, a: 0.001, d: 0.15, vol: 0.8 });
    fm(v, { f: 330, ratio: 2.3, index: 2.5, d: 0.45, vol: 0.11 });
    noise(v, { flt: 'bandpass', ff: 1200, a: 0.001, d: 0.06, vol: 0.4 });
  },
  leap(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 250], [0.4, 1400], [0.55, 900]], Q: 2, a: 0.35, d: 0.2, rel: 'lin', vol: 0.9 });
    vox(v, { f: 140, f2: 165, glide: 0.1, vowel: 'u', a: 0.01, d: 0.12, vol: 0.18, rasp: 0.2 });
    noise(v, { flt: 'bandpass', ff: 900, Q: 1, a: 0.05, d: 0.3, trem: [16, 0.7], vol: 0.25 });
  },
  leap_land(v) {
    boom(v, { f: 70, vol: 0.85, d: 1.0, drive: 2.5, ff: 400, wet: 0.3 });
    crackle(v, { flt: 'bandpass', ff: 1500, Q: 0.8, a: 0.005, d: 0.7, vol: 0.8 });
    noise(v, { flt: 'lowpass', ff: 3000, a: 0.0005, d: 0.08, vol: 0.5 });
  },
  warcry(v) {
    vox(v, { f: [110, 165], fp: [[0, 100], [0.1, 110], [1.0, 104]], vowel: 'ah', vowel2: 'o', a: 0.08, h: 0.5, d: 0.6, vol: 0.3, rasp: 0.35, drive: 2.2, vib: [6, 18], unison: 2, spread: 14, wet: 0.35 });
    brass(v, { f: mtof(50), a: 0.12, h: 0.55, d: 0.6, vol: 0.12, wet: 0.4, bright: 1800 });
    brass(v, { f: mtof(57), a: 0.14, h: 0.5, d: 0.6, vol: 0.1, wet: 0.4, bright: 1800 });
    noise(v, { color: 'pink', flt: 'bandpass', ff: 600, Q: 2, a: 0.08, h: 0.4, d: 0.5, trem: [28, 0.5], vol: 0.35 });
  },
  whirl(v) {
    for (let i = 0; i < 3; i++) {
      whoosh(v, { t: i * 0.4, f1: 350, f2: 1500, f3: 500, dur: 0.38, Q: 1.6, vol: 0.85, pan: i % 2 ? 0.6 : -0.6, pan2: i % 2 ? -0.6 : 0.6 });
      noise(v, { t: i * 0.4 + 0.1, flt: 'bandpass', ff: 4200, Q: 14, a: 0.05, d: 0.25, vol: 0.18 });
    }
  },
  quake(v) {
    rumble(v, { ff: 220, a: 0.05, h: 0.8, d: 0.9, vol: 1 });
    for (let i = 0; i < 8; i++) {
      const t = 0.06 + i * 0.12 + rand(0, 0.03);
      noise(v, { t, flt: 'bandpass', ff: rand(700, 2200), Q: 1, a: 0.001, d: 0.12, vol: 0.45, drive: 4, pan: (i / 7 - 0.5) * 0.4 });
      thud(v, { t, f: rand(80, 100), vol: 0.35, d: 0.22 });
    }
    crackle(v, { flt: 'bandpass', ff: 1200, a: 0.05, h: 0.6, d: 0.5, vol: 0.6 });
  },

  // ------------------------------------------------ stalker
  shot(v) {
    pluck(v, { m: 45, kind: 'bow', vol: 0.6, d: 0.35 });
    tone(v, { type: 'triangle', f: 185, f2: 150, a: 0.001, d: 0.2, vol: 0.22 });
    noise(v, { flt: 'highpass', ff: 2500, ff2: 5000, a: 0.006, d: 0.11, vol: 0.5 });
  },
  multi(v) {
    pluck(v, { m: 43, kind: 'bow', vol: 0.6, d: 0.4 });
    tone(v, { type: 'triangle', f: 165, f2: 135, a: 0.001, d: 0.22, vol: 0.22 });
    for (let i = 0; i < 5; i++) {
      noise(v, { t: 0.005 + i * 0.022, flt: 'bandpass', ff: rand(2500, 4500), ff2: 2000, Q: 2, a: 0.005, d: 0.09, vol: 0.32, pan: (i - 2) * 0.3 });
    }
  },
  roll(v) {
    noise(v, { color: 'pink', flt: 'lowpass', ff: 1000, ff2: 450, a: 0.06, h: 0.12, d: 0.16, rel: 'lin', vol: 0.75 });
    noise(v, { flt: 'bandpass', ff: 1500, Q: 1, a: 0.05, h: 0.1, d: 0.15, trem: [14, 0.7], vol: 0.25 });
    thud(v, { t: 0.33, f: 100, vol: 0.3, d: 0.1 });
  },
  trap(v) {
    for (const t of [0, 0.09]) tone(v, { t, type: 'square', f: 2200, a: 0.0005, d: 0.02, vol: 0.12, flt: 'bandpass', ff: 2500 });
    fm(v, { t: 0.09, f: 420, ratio: 3.1, index: 2, d: 0.28, vol: 0.1 });
    tone(v, { t: 0.1, f: 300, f2: 480, glide: 0.2, vib: [18, 120], a: 0.005, d: 0.26, vol: 0.08 });
    thud(v, { f: 160, vol: 0.3, d: 0.06 });
  },
  trap_trigger(v) {
    noise(v, { flt: 'highpass', ff: 1500, a: 0.0005, d: 0.05, vol: 0.5, drive: 5 });
    fm(v, { f: 600, ratio: 2.9, index: 3, d: 0.32, vol: 0.15 });
    thud(v, { f: 130, vol: 0.45, d: 0.12 });
    noise(v, { t: 0.03, flt: 'bandpass', ff: 800, Q: 6, trem: [35, 0.8], a: 0.01, d: 0.42, vol: 0.35 });
  },
  pierce(v) {
    tone(v, { type: 'sawtooth', f: 180, f2: 700, glide: 0.22, a: 0.2, d: 0.04, rel: 'lin', flt: 'lowpass', ff: 600, ff2: 3000, vol: 0.13, trem: [24, 0.5] });
    tone(v, { t: 0.22, type: 'sawtooth', f: 1400, f2: 180, glide: 0.35, a: 0.002, d: 0.45, flt: 'lowpass', ff: 5000, ff2: 400, Q: 6, vol: 0.22 });
    noise(v, { t: 0.22, color: 'pink', flt: 'bandpass', ffp: [[0, 3000], [0.3, 500]], Q: 1.5, a: 0.003, d: 0.4, vol: 0.75 });
    tone(v, { t: 0.22, f: 80, f2: 40, a: 0.002, d: 0.5, vol: 0.45 });
    tone(v, { t: 0.22, f: 1174, a: 0.005, d: 0.7, vol: 0.05, vib: [7, 30], wet: 0.5 });
    tone(v, { t: 0.22, f: 1245, a: 0.005, d: 0.7, vol: 0.04, wet: 0.5 });
  },
  rain(v) {
    noise(v, { flt: 'bandpass', ff: 4000, Q: 0.7, a: 0.3, h: 0.6, d: 0.5, vol: 0.25 });
    for (let i = 0; i < 14; i++) {
      const t = rand(0.08, 1.3);
      const f = rand(3000, 6000);
      noise(v, { t, flt: 'bandpass', ff: f, ff2: f * 0.5, Q: 3, a: 0.004, d: 0.07, vol: 0.32, pan: rand(-0.7, 0.7) });
      tone(v, { t: t + 0.06, f: rand(250, 350), f2: 120, a: 0.001, d: 0.05, vol: 0.14 });
    }
  },

  // ------------------------------------------------ lampwright
  ember(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 500], [0.15, 1800], [0.5, 700]], Q: 0.9, a: 0.06, d: 0.44, vol: 0.9 });
    rumble(v, { ff: 400, a: 0.05, h: 0, d: 0.4, vol: 0.6 });
    crackle(v, { ff: 2000, a: 0.01, d: 0.5, vol: 0.55 });
  },
  flare(v) {
    tone(v, { f: 3200, f2: 700, glide: 0.18, a: 0.002, d: 0.35, vol: 0.16 });
    noise(v, { flt: 'highpass', ff: 3000, ff2: 1500, a: 0.002, d: 0.45, vol: 0.7, wet: 0.3 });
    fm(v, { f: 1760, ratio: 2, index: 1.5, d: 1.0, vol: 0.08, wet: 0.5 });
    fm(v, { f: 2217, ratio: 2, index: 1.2, d: 1.0, vol: 0.07, wet: 0.5 });
    tone(v, { f: 70, f2: 40, a: 0.002, d: 0.3, vol: 0.4 });
  },
  mend(v) {
    vox(v, { f: [mtof(69), mtof(73), mtof(76), mtof(81)], vowel: 'ah', vowel2: 'o', a: 0.3, h: 0.3, d: 1.2, vol: 0.12, vib: [5, 10], unison: 2, spread: 10, Q: 5, wet: 0.6 });
    sparkle(v, { t: 0.15, notes: [88, 93, 97, 100, 105, 100], step: 0.09, d: 0.8, vol: 0.04, wet: 0.6, spread: 0.5 });
    tone(v, { type: 'soft', f: mtof(57), a: 0.3, d: 1.2, vol: 0.12, wet: 0.4 });
  },
  blink(v) {
    tone(v, { type: 'triangle', f: 300, f2: 2400, glide: 0.12, a: 0.003, d: 0.18, vol: 0.18 });
    noise(v, { flt: 'bandpass', ffp: [[0, 800], [0.12, 6000]], Q: 2, a: 0.06, d: 0.1, vol: 0.6 });
    tone(v, { t: 0.12, f: 1200, f2: 300, glide: 0.05, a: 0.001, d: 0.09, vol: 0.2 });
    sparkle(v, { t: 0.12, notes: [93, 98, 100], step: 0.03, d: 0.4, vol: 0.04, wet: 0.5, spread: 0.6 });
  },
  pillar(v) {
    tone(v, { type: 'triangle', f: 300, f2: 900, glide: 0.35, a: 0.3, d: 0.06, rel: 'lin', vol: 0.08, vib: [12, 30] });
    noise(v, { t: 0.32, color: 'pink', flt: 'bandpass', ffp: [[0, 3000], [0.3, 500]], Q: 0.8, a: 0.01, h: 0.4, d: 0.7, vol: 1, wet: 0.3 });
    rumble(v, { t: 0.32, ff: 500, a: 0.02, h: 0.5, d: 0.8, vol: 0.9 });
    crackle(v, { t: 0.32, ff: 1800, a: 0.02, h: 0.5, d: 0.7, vol: 0.6 });
    boom(v, { t: 0.32, f: 80, vol: 0.55, d: 0.8 });
  },
  sentinel(v) {
    noise(v, { flt: 'bandpass', ff: 3000, Q: 3, a: 0.0005, d: 0.04, vol: 0.4 });
    fm(v, { f: 1900, ratio: 2.5, index: 1, d: 0.4, vol: 0.06 });
    tone(v, { t: 0.05, type: 'glass', f: 440, a: 0.2, h: 0.35, d: 0.7, vol: 0.13, trem: [8, 0.4], wet: 0.4 });
    tone(v, { t: 0.05, type: 'glass', f: 660, a: 0.25, h: 0.3, d: 0.7, vol: 0.09, trem: [6, 0.4], wet: 0.4 });
    sparkle(v, { t: 0.2, notes: [81, 88, 93], step: 0.08, d: 0.6, vol: 0.04, wet: 0.5 });
    noise(v, { t: 0.05, flt: 'lowpass', ff: 600, a: 0.2, h: 0.3, d: 0.5, vol: 0.2, color: 'brown' });
  },

  // ------------------------------------------------ monsters
  husk_aggro(v) {
    vox(v, { f: 95, fp: [[0, 85], [0.15, 100], [0.7, 78]], vowel: 'o', vowel2: 'u', a: 0.06, h: 0.25, d: 0.45, vol: 0.38, rasp: 0.5, vib: [5, 30], drive: 2, Q: 6 });
    noise(v, { color: 'pink', flt: 'bandpass', ff: 1100, Q: 2, a: 0.05, h: 0.2, d: 0.4, vol: 0.18 });
  },
  husk_die(v) {
    vox(v, { f: 110, f2: 52, glide: 0.8, vowel: 'o', vowel2: 'u', a: 0.02, h: 0.1, d: 0.7, vol: 0.38, rasp: 0.45, drive: 2, Q: 6 });
    crackle(v, { t: 0.2, flt: 'lowpass', ff: 2500, a: 0.05, d: 0.7, vol: 0.7 });
    thud(v, { t: 0.4, f: 95, vol: 0.4, d: 0.16 });
  },
  crow_caw(v) {
    for (const [t, k] of [[0, 1], [0.27, 0.93]]) {
      tone(v, { t, type: 'sawtooth', fp: [[0, 720 * k], [0.04, 900 * k], [0.18, 600 * k]], a: 0.012, d: 0.18, vol: 0.32, drive: 2.5, flt: 'bandpass', ff: 1400, Q: 1.8 });
      noise(v, { t, flt: 'bandpass', ff: 1800, Q: 2, a: 0.01, d: 0.13, vol: 0.28 });
    }
  },
  strawman_laugh(v) {
    for (let i = 0; i < 5; i++) {
      const f = 215 - i * 9;
      vox(v, { t: i * 0.13, f, f2: f * 0.85, glide: 0.1, vowel: 'e', vowel2: 'ah', a: 0.01, d: 0.12, vol: 0.32, rasp: 0.6, drive: 2.5, Q: 7 });
    }
    crackle(v, { flt: 'bandpass', ff: 3000, a: 0.05, h: 0.4, d: 0.3, vol: 0.3 });
  },
  harvester_sweep(v) {
    whoosh(v, { f1: 200, f2: 950, f3: 300, dur: 0.62, Q: 1.5, vol: 1, color: 'pink' });
    noise(v, { t: 0.1, flt: 'bandpass', ff: 4000, Q: 15, a: 0.1, d: 0.5, vol: 0.32 });
    fm(v, { t: 0.08, f: 1900, ratio: 2.7, index: 1, d: 0.7, vol: 0.04 });
    rumble(v, { ff: 200, a: 0.2, h: 0, d: 0.4, vol: 0.4 });
  },
  bloater_pop(v) {
    noise(v, { color: 'pink', flt: 'lowpass', ff: 1100, ff2: 250, a: 0.001, d: 0.32, vol: 1.2, drive: 3 });
    noise(v, { flt: 'bandpass', ffp: [[0, 1800], [0.15, 300]], Q: 5, a: 0.002, d: 0.26, vol: 0.65 });
    tone(v, { f: 90, f2: 40, a: 0.001, d: 0.26, vol: 0.55 });
    for (let i = 0; i < 5; i++) bloop(v, 0.1 + i * rand(0.05, 0.1), rand(300, 700), 0.13);
  },
  wisp_whisper(v) {
    noise(v, { flt: 'bandpass', ffp: [[0, 1800], [0.3, 3200], [0.6, 2200], [1.0, 3800]], Q: 6, a: 0.2, h: 0.4, d: 0.5, vol: 0.9, trem: [7, 0.7], wet: 0.5 });
    noise(v, { flt: 'bandpass', ffp: [[0, 900], [0.5, 1300], [1.0, 800]], Q: 8, a: 0.3, h: 0.3, d: 0.5, vol: 0.6, trem: [5, 0.6], wet: 0.5 });
    tone(v, { f: 880, f2: 1320, glide: 1.0, vib: [5, 40], a: 0.3, h: 0.2, d: 0.6, vol: 0.035, wet: 0.6 });
  },
  hag_cackle(v) {
    for (let i = 0; i < 6; i++) {
      const f = 430 - i * 14;
      vox(v, { t: i * 0.09, f, f2: f * 0.8, glide: 0.08, vowel: 'e', vowel2: 'ah', a: 0.008, d: 0.09, vol: 0.32, rasp: 0.35, vib: [11, 50], Q: 8, fs: 1.15 });
    }
  },
  hex(v) {
    tone(v, { type: 'triangle', f: 466, f2: 233, glide: 0.6, a: 0.05, d: 0.75, vol: 0.11, vib: [6, 30], wet: 0.5 });
    tone(v, { type: 'triangle', f: 494, f2: 247, glide: 0.6, a: 0.05, d: 0.75, vol: 0.11, wet: 0.5 });
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 300], [0.4, 1500]], Q: 2, a: 0.38, d: 0.08, rel: 'lin', vol: 0.55 });
    tone(v, { t: 0.38, f: 60, f2: 45, a: 0.005, d: 0.5, vol: 0.4 });
  },
  lurker_burrow(v) {
    rumble(v, { ff: 700, a: 0.05, h: 0.4, d: 0.3, trem: [16, 0.8], vol: 1 });
    crackle(v, { flt: 'bandpass', ff: 1200, a: 0.05, h: 0.4, d: 0.3, vol: 0.5 });
    tone(v, { type: 'triangle', f: 120, f2: 50, glide: 0.6, a: 0.05, d: 0.7, vol: 0.3 });
  },
  lurker_emerge(v) {
    noise(v, { color: 'brown', flt: 'lowpass', ff: 1500, ff2: 400, a: 0.002, d: 0.5, vol: 1 });
    crackle(v, { flt: 'bandpass', ff: 1500, a: 0.002, d: 0.6, vol: 0.7 });
    noise(v, { t: 0.05, flt: 'bandpass', ffp: [[0, 400], [0.2, 1500]], Q: 5, a: 0.01, d: 0.25, vol: 0.4 });
    vox(v, { t: 0.08, f: 70, f2: 130, glide: 0.3, vowel: 'o', a: 0.05, h: 0.1, d: 0.3, vol: 0.35, rasp: 0.5, drive: 2.5, Q: 5 });
    thud(v, { f: 90, vol: 0.45, d: 0.2 });
  },
  imp_screech(v) {
    vox(v, { fp: [[0, 900], [0.08, 1500], [0.32, 1050]], f: 900, vowel: 'i', vowel2: 'e', a: 0.01, h: 0.08, d: 0.25, vol: 0.28, vib: [22, 60], drive: 2, Q: 6, fs: 1.6, rasp: 0.3 });
    noise(v, { flt: 'bandpass', ff: 4000, Q: 1, a: 0.01, d: 0.2, vol: 0.15 });
  },
  firebolt(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 900], [0.1, 2400], [0.3, 1000]], Q: 1, a: 0.04, d: 0.28, vol: 0.85 });
    crackle(v, { ff: 2500, a: 0.01, d: 0.35, vol: 0.5 });
    rumble(v, { ff: 500, a: 0.03, h: 0, d: 0.25, vol: 0.35 });
  },
  golem_charge(v) {
    const times = [0, 0.3, 0.55, 0.76, 0.93];
    for (const t of times) thud(v, { t, f: 70, vol: 0.6, d: 0.3, drive: 2, ff: 350 });
    rumble(v, { ff: 400, a: 0.15, h: 0.7, d: 0.35, trem: [11, 0.4], vol: 0.8 });
    noise(v, { color: 'pink', flt: 'bandpass', ff: 500, ff2: 900, Q: 1.5, a: 0.3, h: 0.5, d: 0.3, vol: 0.4 });
    crackle(v, { flt: 'lowpass', ff: 2000, a: 0.1, h: 0.7, d: 0.3, vol: 0.4 });
  },
  golem_smash(v) {
    boom(v, { f: 62, vol: 0.9, d: 1.0, drive: 3, ff: 600, wet: 0.3 });
    crackle(v, { flt: 'bandpass', ff: 1800, a: 0.002, d: 0.75, vol: 0.8 });
    fm(v, { f: 180, ratio: 1.9, index: 3, d: 0.5, vol: 0.08 });
  },
  knight_clang(v) {
    fm(v, { f: 380, ratio: 2.41, index: 4, index2: 0.4, d: 0.9, vol: 0.15 });
    fm(v, { f: 610, ratio: 1.73, index: 2.5, d: 0.6, vol: 0.09 });
    noise(v, { flt: 'highpass', ff: 2000, a: 0.0005, d: 0.06, vol: 0.5 });
    thud(v, { f: 140, vol: 0.35, d: 0.08 });
  },
  cocoon_pulse(v) {
    tone(v, { f: 62, a: 0.18, d: 0.6, vol: 0.5 });
    tone(v, { f: 124, a: 0.18, d: 0.4, vol: 0.12 });
    noise(v, { color: 'pink', flt: 'bandpass', ff: 380, ff2: 850, Q: 3, a: 0.2, d: 0.42, vol: 0.55 });
  },
  moth_flutter(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ff: 700, Q: 1.2, a: 0.05, h: 0.2, d: 0.2, vol: 0.85, trem: [26, 0.95, 21] });
    noise(v, { flt: 'highpass', ff: 3000, a: 0.05, h: 0.2, d: 0.2, vol: 0.15, trem: [26, 0.9, 21] });
  },
  monster_die(v) {
    vox(v, { f: 180, f2: 60, glide: 0.6, vowel: 'ah', vowel2: 'o', a: 0.015, h: 0.05, d: 0.55, vol: 0.34, rasp: 0.4, drive: 2, Q: 6 });
    thud(v, { t: 0.2, f: 100, vol: 0.4, d: 0.15 });
  },
  telegraph(v) {
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 400], [0.45, 1600]], Q: 3, a: 0.42, d: 0.08, rel: 'lin', vol: 0.55 });
    tone(v, { type: 'triangle', f: 220, f2: 330, glide: 0.45, a: 0.4, d: 0.1, rel: 'lin', vol: 0.06, wet: 0.2 });
  },
  boss_screech(v) {
    for (const [f, pan] of [[520, -0.3], [735, 0.3], [555, 0]]) {
      vox(v, { f, fp: [[0, f * 0.8], [0.4, f * 1.12], [1.7, f * 0.68]], vowel: 'i', vowel2: 'ah', a: 0.15, h: 0.75, d: 0.9, vol: 0.2, vib: [7, 60, 11], drive: 2, rasp: 0.4, Q: 5, pan, wet: 0.5 });
    }
    noise(v, { flt: 'bandpass', ff: 3000, ff2: 1800, Q: 2, a: 0.15, h: 0.6, d: 0.9, trem: [17, 0.6], vol: 0.35, wet: 0.5 });
    tone(v, { f: 55, f2: 42, a: 0.2, h: 0.9, d: 1, vol: 0.5 });
  },
  boss_phase(v) {
    noise(v, { flt: 'highpass', ff: 3000, a: 0.75, d: 0.06, rel: 'lin', vol: 0.45 });
    rumble(v, { ff: 300, a: 0.75, h: 0, d: 0.05, vol: 0.6 });
    const t = 0.78;
    fm(v, { t, f: 98, ratio: 1.41, index: 5, index2: 0.5, d: 3.5, vol: 0.28, wet: 0.6 });
    fm(v, { t, f: 147, ratio: 2.76, index: 3, d: 2.5, vol: 0.1, wet: 0.6 });
    boom(v, { t, f: 60, vol: 0.7, d: 1.2, drive: 2.5, wet: 0.4 });
    for (const m of [50, 51, 57]) brass(v, { t, f: mtof(m), a: 0.02, h: 0.3, d: 0.9, vol: 0.08, wet: 0.5, bright: 2200 });
  },
  boss_eclipse(v) {
    noise(v, { color: 'brown', flt: 'lowpass', ffp: [[0, 100], [1.8, 1400]], a: 1.8, d: 0.05, rel: 'lin', vol: 1, wet: 0.4 });
    noise(v, { color: 'pink', flt: 'bandpass', ffp: [[0, 200], [1.8, 2500]], Q: 2, a: 1.8, d: 0.05, rel: 'lin', vol: 0.4, wet: 0.4 });
    for (const f of [73.4, 77.8, 103.8]) {
      tone(v, { type: 'sawtooth', f, f2: f * 1.06, glide: 1.8, a: 1.75, d: 0.08, rel: 'lin', flt: 'lowpass', ff: 200, ff2: 1500, vol: 0.12 });
    }
    boom(v, { t: 1.86, f: 55, vol: 0.85, d: 1.6, drive: 2.5, wet: 0.6 });
    noise(v, { t: 1.86, color: 'pink', flt: 'lowpass', ff: 800, ff2: 150, a: 0.01, d: 2.5, vol: 0.4, wet: 0.6 });
    tone(v, { t: 1.86, f: 41, a: 0.01, d: 2.4, vol: 0.4 });
  },
  boss_die(v) {
    for (const [f, pan] of [[700, -0.3], [990, 0.3], [740, 0]]) {
      vox(v, { f, fp: [[0, f], [0.3, f * 1.15], [2.6, f * 0.2]], vowel: 'i', vowel2: 'o', vglide: 2.5, a: 0.1, h: 1.4, d: 1.4, vol: 0.18, vib: [6, 40, 14], drive: 2, rasp: 0.35, Q: 5, pan, wet: 0.5 });
    }
    for (const t of [0, 0.7, 1.4, 2.3]) boom(v, { t, f: 58, vol: 0.75, d: 1.3, drive: 2.5, wet: 0.4 });
    rumble(v, { ff: 300, a: 0.1, h: 2.0, d: 2.5, vol: 0.9, wet: 0.3 });
    crackle(v, { flt: 'bandpass', ff: 1500, a: 0.1, h: 1.8, d: 1.5, vol: 0.6 });
    fm(v, { t: 2.5, f: 73.4, ratio: 1.41, index: 4, index2: 0.3, d: 4, vol: 0.25, wet: 0.7 });
    noise(v, { t: 2.3, flt: 'highpass', ff: 5000, a: 0.05, d: 2.5, vol: 0.2, wet: 0.6 });
  },
  brazier_light(v) {
    noise(v, { color: 'pink', flt: 'lowpass', ffp: [[0, 200], [0.15, 2500], [0.6, 800]], a: 0.12, d: 0.6, vol: 0.9 });
    crackle(v, { ff: 1500, a: 0.1, d: 1.2, vol: 0.5 });
    tone(v, { f: 80, f2: 120, a: 0.05, d: 0.25, vol: 0.3 });
  },
};

export const SFX_NAMES = Object.keys(SFX);

// building blocks reused by music / ambience
export { whoosh, thud, boom, coin, bell, sparkle, brass, crackle, rumble, bloop };
