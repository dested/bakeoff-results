// Lasthearth sound table: every one-shot voice, synthesised from the primitives in core.js.
// S[name] = { len: seconds (for the voice cap), gap: minimum seconds between two plays, fn(A, dest, time, opts) }
// Gains are conservative by construction: components peak at <= 0.3 before the sfx bus.
import { tone, nz, metal, bell, growl, choir, drum, crack, pluck } from './core.js';

export const S = {};
const def = (name, len, fn, gap) => { S[name] = { len, fn, gap: gap ?? 0.05 }; };

// ---------------------------------------------------------------- Warden
def('sk_cleave', 0.35, (A, d, t) => {
  nz(A, d, t, { f: 350, fm: 2000, f2: 500, q: 1.2, dur: 0.26, a: 0.04, g: 0.24 });
  nz(A, d, t, { ft: 'highpass', f: 3500, dur: 0.14, a: 0.05, g: 0.06 });
  tone(A, d, t, { type: 'triangle', f: 130, f2: 62, dur: 0.2, g: 0.14 });
});
def('sk_bash', 0.7, (A, d, t) => {
  nz(A, d, t, { f: 300, f2: 900, dur: 0.12, a: 0.05, g: 0.12 });
  const u = t + 0.13;
  metal(A, d, u, { f: 310, dur: 0.55, g: 0.13 });
  drum(A, d, u, { f: 150, f2: 55, dur: 0.22, g: 0.26, n: 0.5, nf: 900 });
  nz(A, d, u, { ft: 'highpass', f: 2500, dur: 0.05, g: 0.1 });
});
def('sk_charge', 0.6, (A, d, t) => {
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 180, f2: 1100, dur: 0.5, a: 0.08, g: 0.28, am: 17, amD: 0.5 });
  tone(A, d, t, { type: 'sawtooth', f: 62, f2: 150, dur: 0.45, a: 0.05, g: 0.12, lp: 500 });
  nz(A, d, t + 0.05, { f: 900, fm: 2200, f2: 700, dur: 0.4, a: 0.1, g: 0.1 });
});
def('sk_rally', 1.3, (A, d, t) => {
  for (const [f, g] of [[146.8, 0.13], [220, 0.1], [293.7, 0.05]]) {
    tone(A, d, t, { type: 'sawtooth', f: f * 0.94, fm: f, mp: 0.12, dur: 1.15, a: 0.09, r: 0.35, g, lp: 500, lp2: 1500, lpt: 0.35, vib: 5, vibD: f * 0.006, vibA: 0.5 });
  }
  growl(A, d, t, { f: 150, fm: 190, f2: 120, dur: 0.7, g: 0.1, form: 900, form2: 700, rough: 34 });
  drum(A, d, t, { f: 90, f2: 45, dur: 0.4, g: 0.18 });
}, 0.3);
def('sk_quake', 0.5, (A, d, t) => {
  nz(A, d, t, { f: 250, fm: 1400, f2: 300, dur: 0.4, a: 0.15, g: 0.16 });
  growl(A, d, t, { f: 120, fm: 170, f2: 90, dur: 0.35, g: 0.12, form: 800 });
});
def('sk_whirl', 3.1, (A, d, t) => {
  nz(A, d, t, { f: 700, fm: 1100, mp: 0.1, f2: 800, q: 1.5, dur: 3, a: 0.15, r: 0.3, g: 0.17, am: 6.5, amD: 0.85, amT: 'sawtooth' });
  nz(A, d, t, { ft: 'highpass', f: 4200, dur: 3, a: 0.2, r: 0.3, g: 0.035, am: 13, amD: 0.9 });
  tone(A, d, t, { type: 'sawtooth', f: 92, dur: 3, a: 0.2, r: 0.4, g: 0.05, lp: 420, vib: 6.5, vibD: 8 });
  for (let i = 0; i < 5; i++) metal(A, d, t + 0.25 + i * 0.56, { f: 1400 + A.rnd() * 500, dur: 0.14, g: 0.03, bright: 1 });
}, 0.5);

// ---------------------------------------------------------------- Kindler
def('sk_bolt', 0.3, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 500, fm: 2600, f2: 900, q: 0.9, dur: 0.24, a: 0.03, g: 0.2, am: 45, amD: 0.35 });
  tone(A, d, t, { f: 620, f2: 190, dur: 0.2, g: 0.07 });
  crack(A, d, t, { dur: 0.15, n: 3, g: 0.07, f: 2600 });
});
def('sk_flare', 0.8, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 400, fm: 1700, mp: 0.3, f2: 600, q: 0.6, dur: 0.7, a: 0.12, g: 0.26, am: 27, amD: 0.4 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 260, dur: 0.6, a: 0.1, g: 0.14 });
  crack(A, d, t + 0.05, { dur: 0.6, n: 12, g: 0.09, f: 2200 });
});
def('sk_step', 0.5, (A, d, t) => {
  nz(A, d, t, { ft: 'highpass', f: 1200, f2: 6500, dur: 0.16, a: 0.01, g: 0.14 });
  for (let i = 0; i < 7; i++) tone(A, d, t + 0.02 + i * 0.035 + A.rnd() * 0.02, { f: 1700 + A.rnd() * 3200, dur: 0.12 + A.rnd() * 0.15, a: 0.002, g: 0.045 });
  tone(A, d, t, { f: 300, f2: 1500, dur: 0.14, g: 0.07 });
});
def('sk_hearth', 1.9, (A, d, t) => {
  choir(A, d, t, { f: [196, 293.7], dur: 1.8, a: 0.3, r: 0.9, g: 0.14 });
  tone(A, d, t, { f: 98, dur: 1.6, a: 0.2, r: 0.8, g: 0.1 });
  nz(A, d, t + 0.25, { color: 'brown', ft: 'lowpass', f: 500, dur: 0.5, a: 0.05, g: 0.14 });
  crack(A, d, t + 0.3, { dur: 1.2, n: 14, g: 0.07, f: 2000 });
}, 0.3);
def('sk_sunfall', 1.2, (A, d, t) => {
  tone(A, d, t, { f: 440, f2: 1320, dur: 0.25, a: 0.05, g: 0.07 });
  tone(A, d, t + 0.2, { f: 2600, f2: 420, dur: 0.9, a: 0.25, g: 0.09, vib: 11, vibD: 40 });
  nz(A, d, t + 0.2, { f: 5000, f2: 700, q: 2, dur: 0.9, a: 0.5, g: 0.09 });
});
def('sk_lance', 1.3, (A, d, t) => {
  tone(A, d, t, { f: 300, f2: 1800, dur: 0.45, a: 0.4, g: 0.08 });
  nz(A, d, t, { ft: 'highpass', f: 6000, f2: 2000, dur: 0.45, a: 0.4, g: 0.06 });
  const u = t + 0.42;
  for (const [f, g] of [[440, 0.07], [660, 0.06], [880, 0.05], [1320, 0.03]]) {
    tone(A, d, u, { type: 'sawtooth', f, dur: 0.75, a: 0.01, r: 0.4, g, lp: 900, lp2: 7000, lpt: 0.12, vib: 31, vibD: f * 0.01 });
  }
  nz(A, d, u, { ft: 'highpass', f: 3500, dur: 0.7, a: 0.01, g: 0.1, am: 60, amD: 0.3 });
  drum(A, d, u, { f: 140, f2: 50, dur: 0.3, g: 0.18 });
}, 0.3);

// ---------------------------------------------------------------- Nightjar
def('sk_loose', 0.3, (A, d, t) => {
  tone(A, d, t, { type: 'triangle', f: 260, f2: 150, dur: 0.11, a: 0.001, g: 0.18 });
  tone(A, d, t, { type: 'sawtooth', f: 520, f2: 300, dur: 0.05, g: 0.05, lp: 2500 });
  nz(A, d, t + 0.02, { ft: 'highpass', f: 2800, f2: 6000, dur: 0.2, a: 0.01, g: 0.1 });
});
def('sk_volley', 0.5, (A, d, t) => {
  for (let i = 0; i < 5; i++) {
    const u = t + i * 0.028;
    tone(A, d, u, { type: 'triangle', f: 230 + i * 22, f2: 140 + i * 12, dur: 0.1, a: 0.001, g: 0.1 });
    nz(A, d, u + 0.02, { ft: 'highpass', f: 2600 + i * 300, f2: 6500, dur: 0.22, a: 0.01, g: 0.055 });
  }
  nz(A, d, t, { f: 800, f2: 300, dur: 0.12, g: 0.08 });
});
def('sk_tumble', 0.4, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 900, fm: 350, mp: 0.5, f2: 1100, q: 0.8, dur: 0.32, a: 0.05, g: 0.2 });
  nz(A, d, t + 0.2, { color: 'brown', ft: 'lowpass', f: 300, dur: 0.1, g: 0.12 });
});
def('sk_snare', 0.6, (A, d, t) => {
  nz(A, d, t, { f: 1200, f2: 600, dur: 0.14, a: 0.04, g: 0.07 });
  const u = t + 0.15;
  metal(A, d, u, { f: 880, dur: 0.22, g: 0.12, bright: 1, ratios: [1, 1.6, 2.9, 4.3, 6.1] });
  nz(A, d, u, { ft: 'highpass', f: 3000, dur: 0.03, a: 0.0005, g: 0.2 });
  for (let i = 0; i < 6; i++) metal(A, d, u + 0.05 + i * 0.045, { f: 2100 + A.rnd() * 1400, dur: 0.05, g: 0.03, bright: 1 });
});
def('sk_mark', 1.0, (A, d, t) => {
  tone(A, d, t, { type: 'sawtooth', f: 116.5, f2: 110, dur: 0.9, a: 0.02, g: 0.13, lp: 1400, lp2: 300 });
  tone(A, d, t, { type: 'sawtooth', f: 164.8, f2: 155.6, dur: 0.8, a: 0.02, g: 0.09, lp: 1200, lp2: 300 });
  nz(A, d, t, { f: 3000, f2: 300, q: 3, dur: 0.5, a: 0.01, g: 0.1 });
  tone(A, d, t, { f: 55, dur: 0.6, g: 0.14 });
}, 0.3);
def('sk_barrage', 1.6, (A, d, t) => {
  for (let i = 0; i < 5; i++) tone(A, d, t + i * 0.03, { type: 'triangle', f: 210 + i * 15, f2: 130, dur: 0.1, g: 0.07 });
  for (let i = 0; i < 16; i++) {
    const u = t + 0.25 + A.rnd() * 1.2;
    nz(A, d, u, { f: 6500, f2: 1800, q: 2.5, dur: 0.16 + A.rnd() * 0.1, a: 0.06, g: 0.07 });
    if (i % 2) nz(A, d, u + 0.18, { color: 'brown', ft: 'lowpass', f: 700, dur: 0.04, g: 0.08 });
  }
}, 0.3);

// ---------------------------------------------------------------- monsters
def('m_growl', 0.5, (A, d, t, o) => growl(A, d, t, { f: 85 * (o.p || 1), fm: 105 * (o.p || 1), f2: 70 * (o.p || 1), dur: 0.45, form: 500, form2: 350, g: 0.16 }), 0.12);
def('m_bite', 0.3, (A, d, t) => {
  growl(A, d, t, { f: 190, fm: 240, f2: 130, dur: 0.22, form: 1100, rough: 45, g: 0.14, a: 0.01 });
  nz(A, d, t + 0.16, { ft: 'highpass', f: 2200, dur: 0.03, a: 0.0005, g: 0.12 });
}, 0.1);
def('m_snarl', 0.45, (A, d, t) => growl(A, d, t, { f: 150, fm: 280, f2: 200, dur: 0.4, form: 900, form2: 1500, rough: 40, g: 0.15 }), 0.12);
def('m_swoop', 0.45, (A, d, t) => {
  nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 600, dur: 0.4, a: 0.05, g: 0.14, am: 15, amD: 0.9 });
  tone(A, d, t + 0.05, { type: 'sawtooth', f: 1900, f2: 1300, dur: 0.2, a: 0.02, g: 0.045, lp: 3200 });
}, 0.12);
def('m_fuse', 1.0, (A, d, t, o) => {
  const w = Math.max(0.3, Math.min(2, o.dur || 0.9));
  nz(A, d, t, { ft: 'highpass', f: 2200, f2: 5200, dur: w, a: w * 0.8, g: 0.14 });
  tone(A, d, t, { f: 180, f2: 540, dur: w, a: w * 0.7, g: 0.06, vib: 14, vibD: 20 });
}, 0.15);
def('m_inhale', 0.4, (A, d, t) => nz(A, d, t, { f: 500, f2: 1600, q: 2, dur: 0.38, a: 0.3, g: 0.07 }), 0.15);
def('m_spit', 0.2, (A, d, t) => {
  nz(A, d, t, { f: 1600, f2: 500, dur: 0.12, a: 0.005, g: 0.15 });
  tone(A, d, t, { f: 330, f2: 140, dur: 0.1, g: 0.1 });
}, 0.08);
def('m_hex', 0.5, (A, d, t) => {
  tone(A, d, t, { f: 700, f2: 330, dur: 0.45, a: 0.03, g: 0.09, vib: 18, vibD: 60 });
  tone(A, d, t, { type: 'triangle', f: 466, f2: 220, dur: 0.4, a: 0.03, g: 0.05 });
  nz(A, d, t, { f: 2500, q: 6, dur: 0.3, a: 0.05, g: 0.04 });
}, 0.12);
def('m_orb', 0.5, (A, d, t) => {
  tone(A, d, t, { f: 220, f2: 110, dur: 0.45, a: 0.01, g: 0.14, vib: 24, vibD: 14 });
  nz(A, d, t, { f: 1800, f2: 500, q: 2, dur: 0.3, g: 0.07 });
}, 0.12);
def('m_eye', 1.0, (A, d, t, o) => {
  const w = Math.max(0.3, Math.min(2, o.dur || 0.8));
  tone(A, d, t, { type: 'sawtooth', f: 70, f2: 260, dur: w, a: w * 0.8, g: 0.1, lp: 300, lp2: 1800 });
  tone(A, d, t, { f: 800, f2: 1600, dur: w, a: w * 0.75, g: 0.04 });
}, 0.15);
def('m_roar', 1.0, (A, d, t) => {
  growl(A, d, t, { f: 75, fm: 95, f2: 55, dur: 0.95, form: 450, form2: 300, rough: 22, g: 0.22, hold: 0.3, body: 0.7 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 400, dur: 0.8, a: 0.1, g: 0.1 });
}, 0.2);
def('m_chitter', 0.2, (A, d, t) => { for (let i = 0; i < 4; i++) tone(A, d, t + i * 0.035, { type: 'square', f: 1500 + A.rnd() * 1100, dur: 0.022, a: 0.001, g: 0.035 }); }, 0.1);
def('m_steel', 0.3, (A, d, t) => {
  nz(A, d, t, { f: 500, fm: 2200, f2: 600, dur: 0.22, a: 0.05, g: 0.14 });
  metal(A, d, t + 0.02, { f: 620, dur: 0.18, g: 0.05 });
}, 0.1);
def('m_whisper', 0.6, (A, d, t) => {
  nz(A, d, t, { f: 2600, q: 3.5, dur: 0.55, a: 0.15, g: 0.1, am: 8, amD: 0.8 });
  tone(A, d, t, { f: 233, f2: 208, dur: 0.5, a: 0.1, g: 0.03 });
}, 0.15);
def('m_bell', 2.2, (A, d, t) => bell(A, d, t, { f: 196, dur: 2.2, g: 0.11 }), 0.5);
def('m_chant', 1.1, (A, d, t) => choir(A, d, t, { f: [220, 233], dur: 1.0, a: 0.15, r: 0.4, g: 0.12, vowel: 'oo' }), 0.4);
def('m_nova', 0.6, (A, d, t) => {
  nz(A, d, t, { f: 4000, f2: 400, q: 2, dur: 0.5, a: 0.01, g: 0.14 });
  tone(A, d, t, { f: 1400, f2: 250, dur: 0.45, g: 0.07 });
}, 0.15);

// boss
def('boss_roar', 1.8, (A, d, t) => {
  growl(A, d, t, { f: 52, fm: 70, f2: 40, dur: 1.7, form: 380, form2: 240, rough: 17, g: 0.28, hold: 0.5, body: 0.8 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 300, dur: 1.5, a: 0.2, g: 0.16 });
  tone(A, d, t, { f: 38, dur: 1.6, a: 0.1, g: 0.16 });
}, 0.6);
def('boss_cleave', 0.9, (A, d, t, o) => {
  const w = Math.max(0.3, Math.min(1.6, o.dur || 0.8));
  nz(A, d, t, { f: 200, fm: 1500, mp: 0.8, f2: 300, dur: w + 0.15, a: w * 0.85, g: 0.22 });
  growl(A, d, t, { f: 70, fm: 90, f2: 55, dur: w, form: 420, g: 0.14, rough: 20 });
}, 0.25);
def('boss_lance', 1.2, (A, d, t, o) => {
  const w = Math.max(0.4, Math.min(2, o.dur || 1));
  tone(A, d, t, { type: 'sawtooth', f: 50, f2: 200, dur: w, a: w * 0.8, g: 0.12, lp: 300, lp2: 2500 });
  nz(A, d, t, { ft: 'highpass', f: 5000, f2: 1500, dur: w, a: w * 0.85, g: 0.07 });
}, 0.3);
def('boss_dark', 6, (A, d, t, o) => { // the eclipse itself: a slow riser that peaks when the light returns
  const w = Math.max(1.5, Math.min(9, o.dur || 5));
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 90, f2: 900, dur: w + 0.1, a: w * 0.97, g: 0.26 });
  tone(A, d, t, { f: 46, f2: 58, dur: w, a: w * 0.5, r: 0.15, g: 0.12 });
  tone(A, d, t, { f: 1100, f2: 1760, dur: w, a: w * 0.95, g: 0.03, vib: 7, vibD: 12 });
}, 3);
def('boss_eclipse', 3.4, (A, d, t) => { // the light dies: quick intake, then the sub drop
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 120, f2: 2500, dur: 0.45, a: 0.4, g: 0.28 });
  nz(A, d, t, { ft: 'highpass', f: 7000, f2: 1500, dur: 0.45, a: 0.4, g: 0.06 });
  const u = t + 0.4;
  tone(A, d, u, { f: 90, f2: 24, ft: 2.2, dur: 2.6, a: 0.01, g: 0.3 });
  drum(A, d, u, { f: 70, f2: 25, dur: 1.2, g: 0.26, n: 0.8, nf: 250 });
  choir(A, d, u, { f: [73.4, 77.8, 110], dur: 2.8, a: 0.3, r: 1.5, g: 0.12, vowel: 'oo' });
}, 3);
def('boss_meteor', 1.0, (A, d, t, o) => {
  const w = Math.max(0.3, Math.min(2, o.dur || 0.9));
  tone(A, d, t, { f: 1800, f2: 300, dur: w, a: w * 0.4, g: 0.08, vib: 9, vibD: 30 });
  nz(A, d, t, { f: 4000, f2: 500, q: 2, dur: w, a: w * 0.6, g: 0.08 });
}, 0.2);
def('boss_summon', 1.5, (A, d, t) => {
  choir(A, d, t, { f: [98, 116.5], dur: 1.4, a: 0.2, r: 0.6, g: 0.14, vowel: 'oo' });
  growl(A, d, t, { f: 60, f2: 45, dur: 1.0, form: 350, g: 0.12, rough: 14 });
}, 0.5);
def('boss_phase', 2.4, (A, d, t) => {
  for (const [f, g] of [[73.4, 0.12], [110, 0.1], [155.6, 0.07], [220, 0.05]]) tone(A, d, t, { type: 'sawtooth', f, dur: 2.2, a: 0.05, r: 1.2, g, lp: 400, lp2: 1600, lpt: 0.6, vib: 5, vibD: f * 0.005 });
  drum(A, d, t, { f: 80, f2: 28, dur: 1.1, g: 0.28, n: 0.7, nf: 300 });
  drum(A, d, t + 0.45, { f: 70, f2: 26, dur: 1.0, g: 0.22, n: 0.6, nf: 260 });
  metal(A, d, t, { f: 140, dur: 1.6, g: 0.06 });
}, 1);
def('boss_light', 2.0, (A, d, t) => {
  for (const [i, f] of [293.7, 440, 587.3, 880].entries()) tone(A, d, t + i * 0.07, { f, dur: 1.7, a: 0.3, r: 1.0, g: 0.06 });
  nz(A, d, t, { ft: 'highpass', f: 2500, f2: 8000, dur: 1.2, a: 0.5, g: 0.05 });
}, 1);
def('boss_win', 5.0, (A, d, t) => {
  for (const [i, f] of [293.7, 370, 440, 587.3, 740, 880, 1174.7].entries()) pluck(A, d, t + 0.5 + i * 0.16, { f, dur: 2.4, g: 0.1, bright: 6 });
  bell(A, d, t + 0.4, { f: 293.7, dur: 4, g: 0.07 });
}, 3);

// ---------------------------------------------------------------- ground effects landing
def('aoe_quake', 1.2, (A, d, t) => {
  drum(A, d, t, { f: 75, f2: 27, dur: 0.9, g: 0.3, n: 0.7, nf: 300 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 160, dur: 1.1, a: 0.01, g: 0.22, am: 13, amD: 0.3 });
  crack(A, d, t + 0.04, { dur: 0.5, n: 9, g: 0.1, f: 900 });
  metal(A, d, t, { f: 95, dur: 0.5, g: 0.06 });
}, 0.15);
def('aoe_sunfall', 1.4, (A, d, t) => {
  drum(A, d, t, { f: 110, f2: 30, dur: 1, g: 0.3, n: 0.8, nf: 500 });
  nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 6000, f2: 300, dur: 1.1, a: 0.005, g: 0.26 });
  crack(A, d, t + 0.05, { dur: 0.7, n: 14, g: 0.1, f: 2000 });
  tone(A, d, t, { type: 'sawtooth', f: 55, dur: 0.9, g: 0.1, lp: 300 });
}, 0.15);
def('aoe_meteor', 1.4, (A, d, t) => {
  drum(A, d, t, { f: 85, f2: 26, dur: 1.1, g: 0.3, n: 0.8, nf: 350 });
  nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 3500, f2: 200, dur: 1.2, a: 0.005, g: 0.24 });
  crack(A, d, t + 0.05, { dur: 0.8, n: 10, g: 0.09, f: 1200 });
}, 0.12);
def('aoe_slam', 0.9, (A, d, t) => {
  drum(A, d, t, { f: 80, f2: 30, dur: 0.6, g: 0.3, n: 0.7, nf: 350 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 220, dur: 0.7, g: 0.2 });
  crack(A, d, t + 0.03, { dur: 0.35, n: 7, g: 0.09, f: 800 });
}, 0.12);
def('aoe_blast', 0.8, (A, d, t) => {
  drum(A, d, t, { f: 130, f2: 40, dur: 0.5, g: 0.28, n: 0.6, nf: 600 });
  nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 4000, f2: 300, dur: 0.6, a: 0.004, g: 0.22 });
  nz(A, d, t + 0.02, { f: 900, q: 0.7, dur: 0.4, g: 0.1, am: 30, amD: 0.6 });
}, 0.1);
def('aoe_killburst', 0.6, (A, d, t) => {
  drum(A, d, t, { f: 120, f2: 45, dur: 0.35, g: 0.22, n: 0.5, nf: 700 });
  nz(A, d, t, { f: 700, f2: 250, q: 0.8, dur: 0.35, g: 0.16, am: 35, amD: 0.5 });
}, 0.1);
def('aoe_nova', 0.8, (A, d, t) => {
  nz(A, d, t, { f: 5000, f2: 500, q: 1.5, dur: 0.6, a: 0.01, g: 0.14 });
  tone(A, d, t, { f: 1600, f2: 300, dur: 0.5, g: 0.06 });
  for (let i = 0; i < 5; i++) tone(A, d, t + 0.05 + i * 0.06, { f: 2500 + A.rnd() * 3000, dur: 0.12, a: 0.002, g: 0.03 });
}, 0.12);
def('aoe_molten', 0.6, (A, d, t) => {
  nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 800, dur: 0.5, a: 0.05, g: 0.12, am: 20, amD: 0.5 });
  crack(A, d, t, { dur: 0.5, n: 6, g: 0.06, f: 1800 });
}, 0.3);
def('aoe_eclipse', 2.0, (A, d, t) => {
  drum(A, d, t, { f: 60, f2: 22, dur: 1.6, g: 0.3, n: 0.8, nf: 220 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 1500, f2: 120, dur: 1.6, a: 0.01, g: 0.24 });
}, 0.5);
def('aoe_safe', 1.0, (A, d, t) => { tone(A, d, t, { f: 587.3, dur: 0.9, a: 0.05, g: 0.07 }); tone(A, d, t + 0.12, { f: 880, dur: 0.9, a: 0.05, g: 0.05 }); }, 0.5);
def('aoe_hearth', 0.6, (A, d, t) => { nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 300, f2: 700, dur: 0.5, a: 0.1, g: 0.12 }); crack(A, d, t, { dur: 0.5, n: 6, g: 0.05 }); }, 0.3);
def('aoe_snare', 0.2, (A, d, t) => metal(A, d, t, { f: 1300, dur: 0.1, g: 0.06, bright: 1 }), 0.2);
def('aoe_barrage', 1.2, (A, d, t, o) => {
  const w = Math.max(0.5, Math.min(4, o.dur || 3));
  for (let i = 0; i < Math.round(w * 6); i++) {
    const u = t + A.rnd() * w;
    nz(A, d, u, { color: 'brown', ft: 'lowpass', f: 900, dur: 0.05, a: 0.001, g: 0.1 });
    tone(A, d, u, { type: 'triangle', f: 180 + A.rnd() * 80, f2: 90, dur: 0.05, g: 0.05 });
  }
}, 0.4);
def('aoe_stepburst', 0.5, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 2000, f2: 400, q: 0.7, dur: 0.3, a: 0.004, g: 0.2 });
  drum(A, d, t, { f: 140, f2: 55, dur: 0.25, g: 0.16 });
}, 0.1);
def('aoe_heartnova', 0.6, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 500, fm: 2500, f2: 600, q: 0.7, dur: 0.5, a: 0.03, g: 0.2 });
  drum(A, d, t, { f: 120, f2: 45, dur: 0.3, g: 0.16 });
}, 0.15);
def('aoe_bosscleave', 0.7, (A, d, t) => {
  nz(A, d, t, { f: 300, fm: 2400, f2: 400, dur: 0.45, a: 0.04, g: 0.26 });
  drum(A, d, t, { f: 90, f2: 35, dur: 0.5, g: 0.24, n: 0.6 });
  metal(A, d, t, { f: 210, dur: 0.5, g: 0.06 });
}, 0.15);
def('aoe_bosslance', 1.0, (A, d, t) => {
  for (const [f, g] of [[110, 0.09], [165, 0.07], [220, 0.06], [466, 0.03]]) tone(A, d, t, { type: 'sawtooth', f, dur: 0.8, a: 0.01, r: 0.4, g, lp: 700, lp2: 5000, lpt: 0.1, vib: 27, vibD: f * 0.012 });
  nz(A, d, t, { ft: 'highpass', f: 2500, dur: 0.7, a: 0.01, g: 0.1, am: 50, amD: 0.4 });
  drum(A, d, t, { f: 100, f2: 35, dur: 0.5, g: 0.22 });
}, 0.2);

// ---------------------------------------------------------------- hits / deaths / projectiles
def('hit_flesh', 0.15, (A, d, t) => {
  drum(A, d, t, { f: 150 + A.rnd() * 40, f2: 70, dur: 0.1, g: 0.17, n: 0 });
  nz(A, d, t, { ft: 'lowpass', f: 1100 + A.rnd() * 500, dur: 0.06, a: 0.001, g: 0.14 });
}, 0.055);
def('hit_crit', 0.3, (A, d, t) => {
  drum(A, d, t, { f: 170, f2: 50, dur: 0.2, g: 0.24, n: 0.4, nf: 700 });
  nz(A, d, t, { ft: 'highpass', f: 1800, dur: 0.07, a: 0.0005, g: 0.2 });
  crack(A, d, t + 0.01, { dur: 0.08, n: 4, g: 0.12, f: 1500 });
  tone(A, d, t, { type: 'square', f: 95, f2: 60, dur: 0.12, g: 0.07, lp: 900 });
  tone(A, d, t, { f: 1760, f2: 1320, dur: 0.18, g: 0.035 });
}, 0.07);
def('hit_block', 0.35, (A, d, t) => {
  metal(A, d, t, { f: 500 + A.rnd() * 80, dur: 0.3, g: 0.13, bright: 1 });
  nz(A, d, t, { ft: 'highpass', f: 2800, dur: 0.03, a: 0.0005, g: 0.14 });
  drum(A, d, t, { f: 180, f2: 90, dur: 0.08, g: 0.12, n: 0 });
}, 0.08);
def('hit_dodge', 0.2, (A, d, t) => nz(A, d, t, { f: 1500, f2: 450, q: 1.4, dur: 0.15, a: 0.04, g: 0.1 }), 0.1);
def('hit_heal', 0.6, (A, d, t) => {
  tone(A, d, t, { f: 880, dur: 0.5, a: 0.02, g: 0.05 });
  tone(A, d, t + 0.07, { f: 1318.5, dur: 0.5, a: 0.02, g: 0.04 });
}, 0.45);
def('hit_dot', 0.1, (A, d, t) => nz(A, d, t, { f: 2400, q: 2, dur: 0.06, a: 0.005, g: 0.05 }), 0.22);
def('hit_fire', 0.3, (A, d, t) => { nz(A, d, t, { ft: 'highpass', f: 3000, f2: 6000, dur: 0.22, a: 0.01, g: 0.06, am: 50, amD: 0.5 }); }, 0.12);
def('hurt', 0.4, (A, d, t) => {
  drum(A, d, t, { f: 95, f2: 38, dur: 0.35, g: 0.3, n: 0.6, nf: 300 });
  tone(A, d, t, { type: 'triangle', f: 220, f2: 110, dur: 0.18, g: 0.07 });
}, 0.25);
def('heart', 0.4, (A, d, t) => {
  drum(A, d, t, { f: 62, f2: 36, dur: 0.16, g: 0.24, n: 0.15, nf: 150 });
  drum(A, d, t + 0.17, { f: 54, f2: 32, dur: 0.2, g: 0.17, n: 0.15, nf: 150 });
}, 0.3);

def('die_small', 0.3, (A, d, t) => {
  nz(A, d, t, { f: 1200, f2: 300, q: 0.8, dur: 0.18, g: 0.14, am: 40, amD: 0.5 });
  tone(A, d, t, { type: 'sawtooth', f: 900, f2: 300, dur: 0.15, g: 0.05, lp: 2000 });
}, 0.07);
def('die_med', 0.6, (A, d, t, o) => {
  const p = o.p || 1;
  growl(A, d, t, { f: 130 * p, f2: 55 * p, dur: 0.5, form: 700, form2: 300, g: 0.15, a: 0.01 });
  nz(A, d, t + 0.25, { color: 'brown', ft: 'lowpass', f: 400, dur: 0.14, g: 0.14 });
}, 0.08);
def('die_heavy', 1.2, (A, d, t) => {
  growl(A, d, t, { f: 90, f2: 35, dur: 1.0, form: 500, form2: 200, g: 0.2, rough: 18, body: 0.8 });
  drum(A, d, t + 0.55, { f: 70, f2: 28, dur: 0.6, g: 0.28, n: 0.7, nf: 300 });
  crack(A, d, t + 0.56, { dur: 0.3, n: 5, g: 0.06, f: 700 });
}, 0.15);
def('die_boss', 5.0, (A, d, t) => {
  growl(A, d, t, { f: 80, fm: 110, f2: 22, dur: 3.2, form: 600, form2: 150, g: 0.28, rough: 15, hold: 0.8, body: 0.9 });
  nz(A, d, t, { color: 'brown', ft: 'lowpass', f: 200, f2: 60, dur: 3.5, a: 0.3, g: 0.2, am: 9, amD: 0.4 });
  for (let i = 0; i < 4; i++) drum(A, d, t + 0.6 + i * 0.75, { f: 70 - i * 6, f2: 24, dur: 0.9, g: 0.24, n: 0.7, nf: 260 });
  crack(A, d, t + 0.5, { dur: 2.8, n: 26, g: 0.08, f: 900 });
  nz(A, d, t + 2.9, { ft: 'highpass', f: 1500, f2: 9000, dur: 1.6, a: 0.6, g: 0.07 });
  bell(A, d, t + 3.2, { f: 146.8, dur: 4, g: 0.1 });
}, 3);
def('die_player', 1.6, (A, d, t) => {
  for (const [f, g] of [[220, 0.1], [261.6, 0.08], [311.1, 0.06]]) tone(A, d, t, { type: 'sawtooth', f, f2: f * 0.5, ft: 1.4, dur: 1.5, a: 0.02, g, lp: 1800, lp2: 250 });
  drum(A, d, t, { f: 80, f2: 30, dur: 0.8, g: 0.26, n: 0.5 });
}, 1);

def('pend_ember', 0.3, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 1800, f2: 400, q: 0.7, dur: 0.22, a: 0.003, g: 0.15 });
  tone(A, d, t, { f: 200, f2: 80, dur: 0.12, g: 0.08 });
}, 0.06);
def('pend_arrow', 0.15, (A, d, t) => {
  tone(A, d, t, { type: 'triangle', f: 320, f2: 120, dur: 0.06, a: 0.001, g: 0.12 });
  nz(A, d, t, { ft: 'lowpass', f: 1800, dur: 0.04, a: 0.001, g: 0.1 });
}, 0.06);
def('pend_goo', 0.25, (A, d, t) => {
  nz(A, d, t, { f: 800, f2: 250, q: 1, dur: 0.16, g: 0.12, am: 45, amD: 0.5 });
  tone(A, d, t, { f: 400, f2: 150, dur: 0.1, g: 0.06 });
}, 0.07);

// ---------------------------------------------------------------- world / progression
def('tp', 0.4, (A, d, t) => {
  nz(A, d, t, { f: 3000, f2: 600, q: 2, dur: 0.3, a: 0.02, g: 0.1 });
  tone(A, d, t, { f: 1200, f2: 300, dur: 0.25, g: 0.05 });
}, 0.1);
def('lvl', 1.8, (A, d, t) => {
  for (const [i, f] of [293.7, 370, 440, 587.3, 740, 1174.7].entries()) {
    const u = t + i * 0.085;
    tone(A, d, u, { type: 'triangle', f, dur: 0.9, a: 0.005, g: 0.1 });
    tone(A, d, u, { f: f * 2, dur: 0.5, a: 0.005, g: 0.035 });
  }
  for (const f of [293.7, 440, 587.3]) tone(A, d, t + 0.5, { type: 'sawtooth', f, dur: 1.2, a: 0.08, r: 0.8, g: 0.04, lp: 2200 });
  nz(A, d, t + 0.4, { ft: 'highpass', f: 5000, f2: 9000, dur: 0.9, a: 0.2, g: 0.035 });
  drum(A, d, t, { f: 110, f2: 55, dur: 0.3, g: 0.14 });
}, 0.8);
def('quest', 1.0, (A, d, t) => { for (const [i, f] of [440, 587.3, 740].entries()) pluck(A, d, t + i * 0.11, { f, dur: 0.9, g: 0.11 }); }, 0.5);
def('drop0', 0.1, (A, d, t) => { tone(A, d, t, { type: 'triangle', f: 700, f2: 420, dur: 0.05, a: 0.001, g: 0.07 }); nz(A, d, t, { ft: 'lowpass', f: 2000, dur: 0.03, g: 0.05 }); }, 0.08);
def('drop1', 0.6, (A, d, t) => { tone(A, d, t, { f: 880, dur: 0.5, a: 0.003, g: 0.08 }); tone(A, d, t + 0.09, { f: 1318.5, dur: 0.5, a: 0.003, g: 0.07 }); }, 0.12);
def('drop2', 1.0, (A, d, t) => {
  for (const [i, f] of [987.8, 1318.5, 1975.5].entries()) tone(A, d, t + i * 0.08, { f, dur: 0.8, a: 0.003, g: 0.08 });
  bell(A, d, t, { f: 987.8, dur: 0.9, g: 0.04, strike: false });
}, 0.15);
def('drop3', 2.4, (A, d, t) => {
  for (const [i, f] of [587.3, 740, 880, 1174.7, 1480, 1760, 2349.3].entries()) {
    const u = t + i * 0.1;
    tone(A, d, u, { f, dur: 1.3, a: 0.004, g: 0.075 });
    tone(A, d, u, { type: 'triangle', f: f * 2.005, dur: 0.6, a: 0.004, g: 0.02 });
  }
  choir(A, d, t + 0.2, { f: [293.7, 440], dur: 2.0, a: 0.5, r: 1.0, g: 0.1 });
  nz(A, d, t, { ft: 'highpass', f: 3000, f2: 10000, dur: 1.4, a: 0.9, g: 0.05 });
  bell(A, d, t + 0.7, { f: 587.3, dur: 1.6, g: 0.06, strike: false });
  drum(A, d, t, { f: 120, f2: 60, dur: 0.3, g: 0.12 });
}, 0.6);
def('drop_gold', 0.2, (A, d, t) => { for (let i = 0; i < 2; i++) metal(A, d, t + i * 0.05, { f: 2400 + A.rnd() * 900, dur: 0.1, g: 0.04, bright: 1 }); }, 0.1);
def('drop_flask', 0.2, (A, d, t) => { tone(A, d, t, { f: 1900, f2: 2300, dur: 0.12, a: 0.002, g: 0.06 }); tone(A, d, t + 0.05, { f: 2850, dur: 0.1, a: 0.002, g: 0.035 }); }, 0.1);
def('pick', 0.2, (A, d, t) => { tone(A, d, t, { type: 'triangle', f: 420, f2: 840, dur: 0.09, a: 0.003, g: 0.09 }); nz(A, d, t, { f: 1500, dur: 0.05, g: 0.04 }); }, 0.06);
def('coins', 0.4, (A, d, t) => { for (let i = 0; i < 4; i++) metal(A, d, t + i * 0.045 + A.rnd() * 0.015, { f: 2200 + A.rnd() * 1400, dur: 0.12, g: 0.045, bright: 1 }); }, 0.08);
def('flask', 0.7, (A, d, t) => {
  for (let i = 0; i < 3; i++) tone(A, d, t + i * 0.13, { f: 300 + i * 40, f2: 520 + i * 60, dur: 0.1, a: 0.01, g: 0.08 });
  tone(A, d, t + 0.42, { f: 660, dur: 0.4, a: 0.03, g: 0.04 });
}, 0.5);
def('rez', 1.6, (A, d, t) => {
  choir(A, d, t, { f: [220, 330], dur: 1.5, a: 0.4, r: 0.7, g: 0.12 });
  for (const [i, f] of [440, 554.4, 659.3, 880].entries()) tone(A, d, t + 0.3 + i * 0.1, { f, dur: 0.8, a: 0.005, g: 0.06 });
}, 0.6);
def('way', 2.2, (A, d, t) => {
  bell(A, d, t, { f: 392, dur: 2.2, g: 0.09 });
  for (let i = 0; i < 6; i++) tone(A, d, t + 0.1 + i * 0.07, { f: 1568 + i * 196, dur: 0.5, a: 0.003, g: 0.03 });
  nz(A, d, t, { ft: 'highpass', f: 4000, f2: 9000, dur: 0.9, a: 0.4, g: 0.04 });
}, 0.6);
def('recall', 3.0, (A, d, t, o) => {
  const w = Math.max(0.5, Math.min(4, o.dur || 3));
  tone(A, d, t, { f: 196, f2: 392, dur: w, a: w * 0.7, g: 0.06, vib: 6, vibD: 3 });
  nz(A, d, t, { f: 1500, f2: 5000, q: 2, dur: w, a: w * 0.8, g: 0.05 });
}, 1);
def('buff_glint', 0.3, (A, d, t) => { tone(A, d, t, { f: 2093, dur: 0.25, a: 0.002, g: 0.05 }); tone(A, d, t + 0.04, { f: 3136, dur: 0.2, a: 0.002, g: 0.035 }); }, 0.3);
def('buff_phoenix', 1.6, (A, d, t) => {
  nz(A, d, t, { color: 'pink', f: 400, f2: 3500, q: 0.8, dur: 0.9, a: 0.6, g: 0.2, am: 30, amD: 0.3 });
  for (const [i, f] of [440, 659.3, 880, 1318.5].entries()) tone(A, d, t + 0.5 + i * 0.08, { f, dur: 0.9, a: 0.005, g: 0.07 });
}, 1);
def('buff_enrage', 0.9, (A, d, t) => growl(A, d, t, { f: 100, fm: 150, f2: 80, dur: 0.8, form: 600, form2: 900, g: 0.17, rough: 30 }), 0.3);
def('buff_ward', 0.9, (A, d, t) => { bell(A, d, t, { f: 523.3, dur: 0.9, g: 0.05 }); }, 0.4);

// ---------------------------------------------------------------- footsteps / UI
def('step_stone', 0.08, (A, d, t) => { nz(A, d, t, { ft: 'lowpass', f: 1400 + A.rnd() * 500, dur: 0.035, a: 0.001, g: 0.055 }); tone(A, d, t, { f: 150, f2: 90, dur: 0.03, g: 0.03 }); }, 0.12);
def('step_grass', 0.1, (A, d, t) => nz(A, d, t, { f: 2600 + A.rnd() * 900, q: 0.8, dur: 0.06, a: 0.008, g: 0.04 }), 0.12);
def('step_mud', 0.12, (A, d, t) => { nz(A, d, t, { ft: 'lowpass', f: 600, dur: 0.07, a: 0.006, g: 0.06 }); tone(A, d, t + 0.02, { f: 260, f2: 120, dur: 0.05, g: 0.025 }); }, 0.12);

def('ui_click', 0.06, (A, d, t) => { tone(A, d, t, { type: 'triangle', f: 1100, f2: 700, dur: 0.035, a: 0.001, g: 0.07 }); }, 0.03);
def('ui_open', 0.2, (A, d, t) => { nz(A, d, t, { f: 900, f2: 2400, q: 1, dur: 0.12, a: 0.03, g: 0.06 }); tone(A, d, t, { type: 'triangle', f: 330, f2: 495, dur: 0.1, g: 0.05 }); }, 0.05);
def('ui_close', 0.2, (A, d, t) => { nz(A, d, t, { f: 2200, f2: 800, q: 1, dur: 0.1, a: 0.02, g: 0.05 }); tone(A, d, t, { type: 'triangle', f: 440, f2: 293, dur: 0.09, g: 0.05 }); }, 0.05);
def('ui_equip', 0.3, (A, d, t) => { metal(A, d, t, { f: 700, dur: 0.18, g: 0.07, bright: 1 }); nz(A, d, t, { color: 'pink', ft: 'lowpass', f: 1200, dur: 0.08, g: 0.09 }); drum(A, d, t, { f: 160, f2: 80, dur: 0.07, g: 0.08, n: 0 }); }, 0.05);
def('ui_sell', 0.4, (A, d, t) => S.coins.fn(A, d, t, {}), 0.06);
def('ui_buy', 0.3, (A, d, t) => { metal(A, d, t, { f: 2600, dur: 0.12, g: 0.045, bright: 1 }); tone(A, d, t + 0.05, { type: 'triangle', f: 660, f2: 880, dur: 0.1, g: 0.06 }); }, 0.05);
def('ui_error', 0.25, (A, d, t) => { tone(A, d, t, { type: 'square', f: 196, dur: 0.08, g: 0.05, lp: 900 }); tone(A, d, t + 0.1, { type: 'square', f: 155.6, dur: 0.12, g: 0.05, lp: 900 }); }, 0.25);
def('ui_notify', 0.5, (A, d, t) => { tone(A, d, t, { f: 659.3, dur: 0.3, a: 0.004, g: 0.07 }); tone(A, d, t + 0.12, { f: 987.8, dur: 0.4, a: 0.004, g: 0.06 }); }, 0.3);
def('ui_chat', 0.1, (A, d, t) => tone(A, d, t, { f: 1318.5, dur: 0.07, a: 0.002, g: 0.03 }), 0.2);
