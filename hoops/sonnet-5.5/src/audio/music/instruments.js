// Synth instruments for the procedural music. Every function schedules one note/hit at time `t` through `m.mk(t, opts)`
// (a Builder whose output feeds the track slot; opts.pump routes through the side-chain pump bus, opts.echo adds delay send).
import { mtof } from '../core/util.js';

let pulse25 = null;
/** 25% pulse wave (classic arcade lead timbre), built lazily per context. */
function pulseWave(ctx) {
  if (pulse25 && pulse25.ctx === ctx) return pulse25.w;
  const n = 32, real = new Float32Array(n), imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25); // duty 0.25
  const w = ctx.createPeriodicWave(real, imag);
  pulse25 = { ctx, w };
  return w;
}

export const drums = {
  kick(m, t, v = 1, kind = 'punch') {
    const b = m.mk(t);
    if (kind === '808') {
      b.tone({ f: 120, to: 40, sweep: 0.13, a: 0.001, d: 0.62, g: 0.8 * v, shape: 'clip2' });
      b.noiseBurst({ kind: 'white', lp: 2500, a: 0.001, d: 0.01, g: 0.2 * v });
    } else {
      b.tone({ f: 165, to: 48, sweep: 0.075, a: 0.001, d: 0.26, g: 0.8 * v });
      b.noiseBurst({ kind: 'white', hp: 2500, a: 0.0005, d: 0.008, g: 0.28 * v });
    }
    b.seal();
  },
  snare(m, t, v = 1, kind = 'tight') {
    const b = m.mk(t);
    if (kind === 'gated') {
      b.noiseBurst({ kind: 'white', bp: [2300, null, 0.6], a: 0.001, hold: 0.11, d: 0.02, g: 0.75 * v, curve: 'lin' });
      b.tone({ type: 'triangle', f: 210, to: 160, a: 0.001, hold: 0.04, d: 0.07, g: 0.5 * v });
    } else {
      b.noiseBurst({ kind: 'white', bp: [1900, null, 0.7], a: 0.001, d: 0.15, g: 0.7 * v });
      b.noiseBurst({ kind: 'white', hp: 5000, a: 0.001, d: 0.06, g: 0.18 * v });
      b.tone({ type: 'triangle', f: 190, to: 150, a: 0.001, d: 0.1, g: 0.5 * v });
    }
    b.seal();
  },
  clap(m, t, v = 1) {
    const b = m.mk(t);
    for (let i = 0; i < 3; i++) b.noiseBurst({ kind: 'white', t: i * 0.011, bp: [1250, null, 1.1], a: 0.0005, d: 0.012, g: 0.6 * v });
    b.noiseBurst({ kind: 'white', t: 0.033, bp: [1250, null, 0.9], a: 0.001, d: 0.14, g: 0.55 * v });
    b.seal();
  },
  hat(m, t, v = 1, open = false) {
    const b = m.mk(t);
    b.noiseBurst({ kind: 'white', hp: open ? 6500 : 8000, a: 0.0005, d: open ? 0.2 : 0.03, g: (open ? 0.2 : 0.22) * v });
    b.seal();
  },
  shaker(m, t, v = 1) {
    const b = m.mk(t);
    b.noiseBurst({ kind: 'white', bp: [6500, null, 0.9], a: 0.012, d: 0.05, g: 0.2 * v });
    b.seal();
  },
  cowbell(m, t, v = 1) {
    const b = m.mk(t);
    b.tone({ type: 'square', f: 587, a: 0.001, d: 0.1, g: 0.18 * v, bp: [800, null, 2.5] });
    b.tone({ type: 'square', f: 845, a: 0.001, d: 0.1, g: 0.18 * v, bp: [800, null, 2.5] });
    b.seal();
  },
  rim(m, t, v = 1) {
    const b = m.mk(t);
    b.tone({ f: 1750, a: 0.0005, d: 0.02, g: 0.3 * v });
    b.noiseBurst({ kind: 'white', bp: [2800, null, 2], a: 0.0005, d: 0.015, g: 0.25 * v });
    b.seal();
  },
  crash(m, t, v = 1) {
    const b = m.mk(t);
    b.noiseBurst({ kind: 'white', hp: 4200, a: 0.002, d: 1.4, g: 0.3 * v });
    b.noiseBurst({ kind: 'white', bp: [8200, null, 1.5], a: 0.002, d: 0.9, g: 0.12 * v });
    b.seal();
  },
  tom(m, t, f, v = 1) {
    const b = m.mk(t);
    b.tone({ f: f * 1.5, to: f, sweep: 0.08, a: 0.001, d: 0.2, g: 0.7 * v });
    b.noiseBurst({ kind: 'white', bp: [900, null, 1], a: 0.001, d: 0.02, g: 0.2 * v });
    b.seal();
  },
  riser(m, t, dur, v = 1) {
    const b = m.mk(t);
    b.noiseBurst({ kind: 'white', bp: [400, 7000, 1.2], a: dur * 0.9, d: 0.1, g: 0.35 * v });
    b.tone({ type: 'sawtooth', f: 110, to: 880, sweep: dur, a: dur * 0.9, d: 0.1, g: 0.12 * v, lp: [600, 5000, 1] });
    b.seal();
  },
};

export const synths = {
  // plucked/slapped funk bass: saw through a closing low-pass + sub sine
  bass(m, t, midi, dur, v = 1, kind = 'funk') {
    const f = mtof(midi);
    const b = m.mk(t, { pump: true });
    if (kind === 'sub') {
      b.tone({ f, a: 0.004, hold: Math.max(0, dur - 0.05), d: 0.06, g: 0.45 * v });
      b.tone({ type: 'sawtooth', f, a: 0.004, hold: Math.max(0, dur - 0.05), d: 0.06, g: 0.14 * v, lp: 380 });
    } else if (kind === 'pump') {
      b.tone({ type: 'sawtooth', f, a: 0.003, hold: Math.max(0, dur - 0.04), d: 0.05, g: 0.42 * v, lp: [1500, 280, 3], hp: 40 });
      b.tone({ type: 'square', f: f * 0.5, a: 0.003, hold: Math.max(0, dur - 0.04), d: 0.05, g: 0.35 * v, lp: 300 });
      b.tone({ f: f * 0.5, a: 0.003, hold: Math.max(0, dur - 0.04), d: 0.05, g: 0.5 * v });
    } else {
      b.tone({ type: 'sawtooth', f, a: 0.002, d: Math.max(0.1, dur * 1.1), g: 0.45 * v, lp: [1700, 230, 5], hp: 35 });
      b.tone({ f, a: 0.002, d: Math.max(0.1, dur * 1.2), g: 0.42 * v });
      b.tone({ type: 'square', f: f * 2, a: 0.002, d: 0.06, g: 0.06 * v, lp: 1800 });
    }
    b.seal();
  },
  // chord stab: pairs of detuned saws, low-pass closing
  stab(m, t, notes, dur, v = 1, kind = 'funk') {
    const b = m.mk(t, { pump: true, echo: kind === 'funk' ? 0.18 : 0.1 });
    const opt = { lp: kind === 'brass' ? 4200 : 3200, hp: 180 };
    const buses = { '-8': b.bus({ ...opt, pan: -0.45 }), 8: b.bus({ ...opt, pan: 0.45 }) };
    const att = kind === 'brass' ? 0.025 : 0.004;
    for (const n of notes) {
      const f = mtof(n);
      for (const det of [-8, 8]) {
        b.tone({ type: 'sawtooth', f, det, a: att, hold: kind === 'brass' ? dur * 0.6 : 0, d: dur, g: (0.2 / Math.sqrt(notes.length)) * v, dest: buses[det],
          lp: kind === 'brass' ? [1400, 3600, 1] : [3400, 900, 2.2] });
      }
    }
    b.seal();
  },
  pad(m, t, notes, dur, v = 1) {
    const b = m.mk(t, { pump: true, echo: 0.2 });
    const opt = { lp: 2400, hp: 120 };
    const buses = { '-11': b.bus({ ...opt, pan: -0.6 }), 0: b.bus(opt), 11: b.bus({ ...opt, pan: 0.6 }) };
    for (const n of notes) {
      const f = mtof(n);
      for (const det of [-11, 0, 11]) b.tone({ type: 'sawtooth', f, det, a: Math.min(0.7, dur * 0.3), hold: Math.max(0, dur * 0.4), d: Math.min(0.9, dur * 0.4), g: (0.16 / Math.sqrt(notes.length)) * v, dest: buses[det], lp: [700, 2000, 0.8] });
    }
    b.seal();
  },
  // 25% pulse lead with delayed vibrato + echo
  lead(m, t, midi, dur, v = 1, echo = 0.3) {
    const f = mtof(midi);
    const b = m.mk(t, { echo });
    const w = pulseWave(m.ctx);
    b.tone({ wave: w, f, a: 0.008, hold: Math.max(0, dur - 0.08), d: 0.09, g: 0.3 * v, lp: 4800, vib: [5.6, 14] });
    b.tone({ type: 'triangle', f: f * 2, a: 0.01, hold: Math.max(0, dur - 0.08), d: 0.09, g: 0.07 * v });
    b.seal();
  },
  // 16th-note plucks (arps)
  pluck(m, t, midi, dur, v = 1, kind = 'saw') {
    const f = mtof(midi);
    const b = m.mk(t, { pump: true, echo: 0.35 });
    if (kind === 'saw') b.tone({ type: 'sawtooth', f, a: 0.002, d: dur, g: 0.2 * v, lp: [3600, 700, 2], det: 6 });
    else b.tone({ type: 'square', f, a: 0.002, d: dur, g: 0.14 * v, lp: [3200, 600, 2] });
    b.seal();
  },
  // electric piano (FM tine + body)
  epiano(m, t, notes, dur, v = 1) {
    const b = m.mk(t, { echo: 0.12 });
    for (const n of notes) {
      const f = mtof(n);
      b.tone({ f, a: 0.003, d: dur, g: 0.2 * v });
      b.tone({ f: f * 2, a: 0.002, d: dur * 0.5, g: 0.08 * v });
      b.tone({ f: f * 14, a: 0.001, d: 0.09, g: 0.04 * v });
    }
    b.seal();
  },
  // low pulse pizzicato/ muted lead
  blip(m, t, midi, dur, v = 1) {
    const b = m.mk(t, { echo: 0.25 });
    b.tone({ wave: pulseWave(m.ctx), f: mtof(midi), a: 0.003, d: dur, g: 0.2 * v, lp: 2600 });
    b.seal();
  },
};
