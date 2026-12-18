// Crowd reactions built from detuned "voice" oscillators through shared vowel formants + shaped noise.
// All recipes are fn(v: Builder, intensity) and are used live (the graphs are only ~25 nodes).
import { clamp, rn } from '../core/util.js';

/**
 * A group of crowd voices sharing a vowel path.
 * o: { t, a, hold, d, g, groups:[[f0lo,f0hi,count]], pitch:[[t,mult]...], vowels:[[t,F1,F2,F3]...], noise, vib:[hz,cents], q }
 */
function choir(v, o) {
  const ctx = v.ctx;
  const t = v.t0 + (o.t || 0);
  const a = o.a ?? 0.15, hold = o.hold ?? 0.3, d = o.d ?? 0.8;
  const total = a + hold + d;
  const stopT = t + total + 0.06;
  const sum = ctx.createGain();
  const pitch = o.pitch || [[0, 1]];
  let nVoices = 0;
  for (const gr of o.groups) nVoices += gr[2];
  const gv = 1 / Math.sqrt(nVoices);
  for (const [lo, hi, n] of o.groups) {
    let lfo = null, lfoGain = null;
    if (o.vib) {
      lfo = ctx.createOscillator(); lfo.frequency.value = o.vib[0] * rn(0.85, 1.15);
      lfoGain = ctx.createGain(); lfoGain.gain.value = o.vib[1];
      lfo.connect(lfoGain); lfo.start(t); lfo.stop(stopT); v._track(lfo, stopT);
    }
    for (let i = 0; i < n; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const f = rn(lo, hi);
      osc.frequency.setValueAtTime(f * pitch[0][1], t);
      for (let k = 1; k < pitch.length; k++) osc.frequency.linearRampToValueAtTime(f * pitch[k][1], t + pitch[k][0]);
      osc.detune.value = rn(-25, 25);
      if (lfoGain) lfoGain.connect(osc.detune);
      const g = ctx.createGain();
      const onset = rn(0, a * 0.7);
      g.gain.setValueAtTime(0, t);
      g.gain.setValueAtTime(0, t + onset);
      g.gain.linearRampToValueAtTime(gv * rn(0.6, 1), t + onset + a * 0.5);
      osc.connect(g).connect(sum);
      osc.start(t); osc.stop(stopT);
      v._track(osc, stopT);
    }
  }
  if (o.noise) {
    const nz = ctx.createBufferSource();
    nz.buffer = v.noise.white; nz.loop = true;
    const ng = ctx.createGain(); ng.gain.value = o.noise;
    nz.connect(ng).connect(sum);
    nz.start(t, Math.random() * 2); nz.stop(stopT);
    v._track(nz, stopT);
  }
  // three parallel formant band-passes sliding along the vowel path
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(o.g ?? 0.5, t + a);
  if (hold > 0) env.gain.setValueAtTime(o.g ?? 0.5, t + a + hold);
  env.gain.exponentialRampToValueAtTime(0.0005, t + total);
  env.connect(o.dest || v.out);
  const qs = o.q || [3, 4.5, 6], gains = [1, 0.8, 0.5];
  for (let k = 0; k < 3; k++) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = qs[k];
    f.frequency.setValueAtTime(o.vowels[0][k + 1], t);
    for (let j = 1; j < o.vowels.length; j++) f.frequency.linearRampToValueAtTime(o.vowels[j][k + 1], t + o.vowels[j][0]);
    const fg = ctx.createGain(); fg.gain.value = gains[k] * 2.2;
    sum.connect(f).connect(fg).connect(env);
  }
  v.nodes += 20;
}

// a short excited "woo!" yelp from one or two people
function whoop(v, t, f0, g = 0.2) {
  choir(v, { t, a: 0.03, hold: 0.08, d: 0.3, g, groups: [[f0, f0 * 1.15, 2]], pitch: [[0, 0.8], [0.14, 1.28], [0.4, 1.0]],
    vowels: [[0, 340, 900, 2300], [0.15, 640, 1250, 2500]], noise: 0.1, q: [4, 6, 8] });
}

export const crowdRecipes = {
  cheer(v, I) {
    const dur = 1.3 + 0.8 * I;
    choir(v, { a: 0.14, hold: 0.25 + 0.4 * I, d: dur * 0.55, g: 0.55, groups: [[95, 185, 5 + ((I * 4) | 0)], [195, 330, 4 + ((I * 3) | 0)]],
      pitch: [[0, 0.85], [0.2, 1], [dur, 0.93]], vowels: [[0, 640, 1100, 2500], [0.4, 790, 1300, 2600], [dur, 700, 1200, 2500]], noise: 0.35 });
    v.noiseBurst({ kind: 'pink', bp: [900, 1700, 0.7], a: 0.12, hold: 0.3 + 0.3 * I, d: dur * 0.5, g: 0.5 });
    v.noiseBurst({ kind: 'white', hp: 2600, a: 0.15, hold: 0.2, d: dur * 0.5, g: 0.1 });
    const w = 2 + ((I * 3) | 0);
    for (let i = 0; i < w; i++) whoop(v, rn(0.05, 0.9), rn(360, 520));
  },
  roar(v, I) {
    choir(v, { a: 0.35, hold: 0.9 + 0.5 * I, d: 1.7, g: 0.62, groups: [[85, 165, 7], [170, 300, 5]],
      pitch: [[0, 0.9], [0.4, 1.02], [3.2, 0.9]], vowels: [[0, 600, 1000, 2400], [1.2, 740, 1150, 2500], [3.2, 640, 1050, 2450]], noise: 0.55 });
    v.noiseBurst({ kind: 'pink', bp: [520, 1100, 0.6], a: 0.5, hold: 1.0 + 0.4 * I, d: 1.5, g: 0.8 });
    v.noiseBurst({ kind: 'brown', lp: 260, a: 0.4, hold: 1.0, d: 1.5, g: 0.8 });
    v.noiseBurst({ kind: 'white', hp: 3000, a: 0.4, hold: 0.6, d: 1.5, g: 0.1 });
    const w = 3 + ((I * 4) | 0);
    for (let i = 0; i < w; i++) whoop(v, rn(0.2, 2.2), rn(340, 500), 0.16);
  },
  // sharp collective inhale: "hhOH!"
  gasp(v, I) {
    v.noiseBurst({ kind: 'white', bp: [650, 2500, 1.2], a: 0.1, d: 0.32, g: 0.85 });
    v.noiseBurst({ kind: 'pink', bp: [900, null, 0.8], a: 0.08, d: 0.4, g: 0.35 });
    choir(v, { t: 0.04, a: 0.12, hold: 0.05, d: 0.5, g: 0.34, groups: [[165, 260, 5], [270, 380, 4]],
      pitch: [[0, 0.9], [0.3, 1.12], [0.9, 1.0]], vowels: [[0, 500, 900, 2400], [0.3, 640, 1050, 2450]], noise: 0.3 });
  },
  // disappointed "awwww"
  groan(v, I) {
    choir(v, { a: 0.18, hold: 0.4 + 0.2 * I, d: 0.9, g: 0.5, groups: [[85, 150, 7], [160, 240, 4]],
      pitch: [[0, 1.12], [0.9, 0.74], [1.8, 0.68]], vowels: [[0, 700, 1050, 2400], [1.2, 520, 850, 2400]], noise: 0.45 });
    v.noiseBurst({ kind: 'pink', bp: [520, 380, 0.7], a: 0.2, hold: 0.3, d: 0.9, g: 0.3 });
  },
  // "boooo"
  boo(v, I) {
    choir(v, { a: 0.25, hold: 0.9 + 0.5 * I, d: 0.9, g: 0.6, groups: [[80, 140, 8], [150, 220, 4]],
      pitch: [[0, 0.95], [0.5, 1.0], [2.4, 0.8]], vowels: [[0, 330, 800, 2300]], noise: 0.28, vib: [5.5, 35] });
    v.noiseBurst({ kind: 'brown', lp: 280, a: 0.3, hold: 0.8, d: 1.0, g: 0.5 });
  },
  // rising-falling "ooOOooh" of a near miss
  oooh(v, I) {
    choir(v, { a: 0.3, hold: 0.3, d: 0.75, g: 0.55, groups: [[110, 190, 6], [200, 320, 6]],
      pitch: [[0, 0.88], [0.55, 1.28], [1.4, 1.0]], vowels: [[0, 330, 820, 2300], [0.55, 470, 900, 2400], [1.4, 360, 800, 2300]], noise: 0.2, vib: [5, 20] });
  },
  // "DEE-FENSE! DEE-FENSE!" with stomps and claps
  chant(v, I) {
    const beat = 0.5;
    for (let r = 0; r < 2; r++) {
      const t = r * beat * 4;
      choir(v, { t, a: 0.02, hold: 0.12, d: 0.12, g: 0.5, groups: [[100, 190, 8], [200, 300, 4]], pitch: [[0, 1.1], [0.2, 1.0]], vowels: [[0, 300, 2250, 2900]], noise: 0.35, q: [5, 6, 7] });
      choir(v, { t: t + beat, a: 0.02, hold: 0.14, d: 0.18, g: 0.55, groups: [[100, 190, 8], [200, 300, 4]], pitch: [[0, 1.0], [0.35, 0.82]], vowels: [[0, 560, 1850, 2500], [0.3, 600, 1800, 2500]], noise: 0.35, q: [5, 6, 7] });
      v.noiseBurst({ kind: 'white', t: t + beat + 0.15, hp: 4500, a: 0.01, d: 0.12, g: 0.35 }); // the S
      for (let s = 0; s < 3; s++) {
        const ts = t + beat * (2 + s * 0.5) * 1.0;
        if (s < 2) v.tone({ f: 85, to: 45, t: ts, a: 0.002, d: 0.12, g: 0.7 });
        else v.noiseBurst({ kind: 'white', t: ts, bp: [1700, null, 1], a: 0.001, d: 0.06, g: 0.55 });
      }
    }
  },
};

export const crowdMeta = {
  cheer: { gap: 0.2, max: 3, g: 0.68 }, roar: { gap: 0.4, max: 2, g: 0.7 }, gasp: { gap: 0.3, max: 2, g: 0.7 },
  groan: { gap: 0.3, max: 2, g: 0.7 }, boo: { gap: 0.4, max: 2, g: 0.7 }, oooh: { gap: 0.3, max: 2, g: 0.7 },
  chant: { gap: 1.0, max: 1, g: 0.65 },
};
export const clampI = (i) => clamp(i ?? 1, 0.1, 1.5);
