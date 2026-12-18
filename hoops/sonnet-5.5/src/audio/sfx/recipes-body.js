// Players: shoes, hands, bodies.
import { clamp, rn } from '../core/util.js';

export const bodyRecipes = {
  // shoe squeak on hardwood: stick-slip chirp
  squeak(v, o) {
    const p = o.pitch * rn(0.75, 1.25);
    const up = Math.random() < 0.7;
    const f0 = (up ? 1000 : 2100) * p, f1 = (up ? 2300 : 1100) * p;
    v.tone({ type: 'triangle', f: f0, to: f1, a: 0.004, d: 0.1, g: 0.45, am: [rn(52, 90), 0.55, 'square'], bp: [1800 * p, null, 1.2], vib: [9, 40] });
    v.noiseBurst({ kind: 'white', hp: 3500, a: 0.004, d: 0.07, g: 0.07 });
  },
  jump(v, o) {
    const p = o.pitch * rn(0.95, 1.06);
    v.tone({ f: 150 * p, to: 78 * p, sweep: 0.06, a: 0.001, d: 0.1, g: 0.75 });
    v.noiseBurst({ kind: 'pink', bp: [900, null, 1], a: 0.001, d: 0.05, g: 0.4 });
    v.noiseBurst({ kind: 'white', bp: [2100, 1500, 0.7], t: 0.01, a: 0.025, d: 0.13, g: 0.14 });          // breath
    v.tone({ type: 'triangle', f: 1350 * p, to: 1900 * p, t: 0.02, a: 0.004, d: 0.05, g: 0.06, am: [60, 0.6, 'square'] });
  },
  land(v, o) {
    const s = clamp(o.vol, 0.1, 1.4), p = o.pitch * rn(0.92, 1.08);
    v.tone({ f: 118 * p, to: 58 * p, sweep: 0.08, a: 0.001, d: 0.14, g: 0.8 });
    v.noiseBurst({ kind: 'brown', lp: 450, a: 0.001, d: 0.1, g: 0.8 });
    v.noiseBurst({ kind: 'white', bp: [1700, null, 0.9], a: 0.0005, d: 0.03, g: 0.4 * s });
    v.noiseBurst({ kind: 'white', hp: 4200, t: 0.0, a: 0.0005, d: 0.01, g: 0.12 });
  },
  // chest pass: hands slap, then a whoosh
  pass(v, o) {
    const p = o.pitch * rn(0.95, 1.05);
    v.noiseBurst({ kind: 'white', bp: [1500 * p, null, 1], a: 0.0005, d: 0.022, g: 0.45 });
    v.tone({ f: 190 * p, to: 130 * p, a: 0.001, d: 0.04, g: 0.3 });
    v.noiseBurst({ kind: 'white', t: 0.012, bp: [700 * p, 2900 * p, 1.5], a: 0.05, d: 0.15, g: 0.7 });
    v.noiseBurst({ kind: 'pink', t: 0.02, hp: 3000, a: 0.05, d: 0.12, g: 0.18 });
  },
  // hand slap on the ball: crisp pop
  catch(v, o) {
    const p = o.pitch * rn(0.94, 1.08);
    v.noiseBurst({ kind: 'white', bp: [1900 * p, null, 1.3], a: 0.0004, d: 0.03, g: 0.85 });
    v.tone({ f: 235 * p, to: 150 * p, sweep: 0.04, a: 0.001, d: 0.07, g: 0.55 });
    v.noiseBurst({ kind: 'white', hp: 5500, a: 0.0004, d: 0.008, g: 0.35 });
    v.tone({ f: 780 * p, a: 0.001, d: 0.04, g: 0.1, type: 'triangle' });
  },
  // alley-oop lob: rising whistle-whoosh
  lob(v, o) {
    const p = o.pitch;
    v.tone({ f: 480 * p, to: 2100 * p, sweep: 0.5, a: 0.22, d: 0.34, g: 0.4, vib: [7, 22], lp: 4200 });
    v.tone({ type: 'triangle', f: 960 * p, to: 4200 * p, sweep: 0.5, a: 0.24, d: 0.3, g: 0.1 });
    v.noiseBurst({ kind: 'white', bp: [800 * p, 3400 * p, 1.2], a: 0.2, d: 0.35, g: 0.45 });
  },
  // arm sweep: lower, airy, falling doppler
  swipe(v, o) {
    const p = o.pitch * rn(0.95, 1.05);
    v.noiseBurst({ kind: 'white', bp: [1700 * p, 480 * p, 1.4], a: 0.045, d: 0.2, g: 0.8 });
    v.noiseBurst({ kind: 'pink', bp: [600 * p, 300 * p, 1], a: 0.04, d: 0.18, g: 0.35 });
  },
  // sharp smack of a steal
  steal(v, o) {
    const p = o.pitch * rn(0.96, 1.05);
    v.noiseBurst({ kind: 'white', bp: [2700 * p, null, 1.3], a: 0.0003, d: 0.04, g: 1 });
    v.noiseBurst({ kind: 'white', hp: 6000, a: 0.0003, d: 0.012, g: 0.55 });
    v.tone({ f: 330 * p, to: 190 * p, sweep: 0.05, a: 0.001, d: 0.08, g: 0.55 });
    v.tone({ type: 'square', f: 700 * p, to: 1500 * p, sweep: 0.06, a: 0.002, d: 0.07, g: 0.09, lp: 3000 });
  },
  // shove: body thud plus a grunt
  shove(v, o) {
    const p = o.pitch * rn(0.93, 1.07);
    v.tone({ f: 100 * p, to: 48 * p, sweep: 0.12, a: 0.001, d: 0.24, g: 0.95 });
    v.noiseBurst({ kind: 'brown', lp: 550, a: 0.001, d: 0.16, g: 0.9 });
    v.noiseBurst({ kind: 'white', bp: [950, null, 0.9], a: 0.001, d: 0.06, g: 0.4 });
    // grunt: sawtooth through two vowel formants
    const g = v.bus({ shape: 'clip2.5', gain: 1 });
    for (const [fr, q, gg] of [[640, 5, 1], [1150, 6, 0.7], [2400, 7, 0.25]]) {
      v.tone({ type: 'sawtooth', f: 148 * p, to: 92 * p, sweep: 0.2, t: 0.03, a: 0.012, d: 0.2, g: 0.5 * gg, bp: [fr, null, q], dest: g, vib: [15, 30] });
    }
  },
  // body hits the floor: heavy double thud
  body(v, o) {
    const s = clamp(o.vol, 0.1, 1.4), p = o.pitch * rn(0.94, 1.06);
    v.tone({ f: 82 * p, to: 38 * p, sweep: 0.14, a: 0.001, d: 0.36, g: 1.05 });
    v.noiseBurst({ kind: 'brown', lp: 380, a: 0.001, d: 0.2, g: 1 });
    v.noiseBurst({ kind: 'white', bp: [1100, null, 0.8], t: 0.01, a: 0.002, d: 0.1, g: 0.3 * s });   // cloth/skin slap
    v.tone({ f: 70 * p, to: 42 * p, t: 0.17, a: 0.001, d: 0.16, g: 0.5 });                           // second, smaller bounce
    v.noiseBurst({ kind: 'brown', lp: 300, t: 0.17, a: 0.001, d: 0.09, g: 0.4 });
  },
  // hand blocks the ball: hard THWACK
  block(v, o) {
    const p = o.pitch * rn(0.96, 1.05);
    v.noiseBurst({ kind: 'white', lp: 7500, a: 0.0003, d: 0.035, g: 1 });
    v.noiseBurst({ kind: 'white', bp: [2300 * p, null, 0.8], a: 0.0003, d: 0.07, g: 0.8 });
    v.tone({ f: 540 * p, to: 360 * p, sweep: 0.08, a: 0.001, d: 0.1, g: 0.6 });
    v.tone({ f: 170 * p, to: 95 * p, sweep: 0.06, a: 0.001, d: 0.1, g: 0.6 });
    v.ring(1480 * p, [[1, 0.12, 1], [2.1, 0.06, 0.6]], { d: 0.12 });
  },
  // rebound: grab + body thump + tiny arcade blip
  rebound(v, o) {
    const p = o.pitch * rn(0.95, 1.05);
    v.noiseBurst({ kind: 'white', bp: [1500 * p, null, 1.1], a: 0.0005, d: 0.04, g: 0.65 });
    v.tone({ f: 205 * p, to: 115 * p, sweep: 0.06, a: 0.001, d: 0.1, g: 0.65 });
    v.noiseBurst({ kind: 'brown', lp: 500, t: 0.01, a: 0.002, d: 0.1, g: 0.5 });
    v.tone({ type: 'square', f: 620 * p, to: 930 * p, sweep: 0.05, t: 0.035, a: 0.002, d: 0.07, g: 0.1, lp: 3000 });
  },
  // tip-off: wooden tap, then the ball whooshes up
  tip(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'white', bp: [1000 * p, null, 2], a: 0.0004, d: 0.025, g: 0.9 });
    v.tone({ f: 310 * p, to: 190 * p, sweep: 0.05, a: 0.001, d: 0.08, g: 0.7 });
    v.noiseBurst({ kind: 'white', hp: 5000, a: 0.0004, d: 0.006, g: 0.3 });
    v.noiseBurst({ kind: 'white', t: 0.03, bp: [450 * p, 2300 * p, 1.2], a: 0.1, d: 0.2, g: 0.28 });
    v.tone({ type: 'triangle', f: 700 * p, to: 1400 * p, sweep: 0.2, t: 0.03, a: 0.04, d: 0.18, g: 0.08 });
  },
};
