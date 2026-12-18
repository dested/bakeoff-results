// Ball, floor, hoop and glass sounds. Each recipe is fn(v: Builder, o: {vol, pitch}) and builds a short WebAudio graph.
// Gains here are only relative inside one sound; absolute loudness is calibrated in levels.js.
import { clamp, rn } from '../core/util.js';

const metalParts = [[1, 1, 1], [1.51, 0.42, 0.7], [2.32, 0.55, 0.55], [3.87, 0.36, 0.42], [5.43, 0.2, 0.3], [7.9, 0.1, 0.2]];

export const ballRecipes = {
  // ball on the floor: opts.vol = impact strength
  bounce(v, o) {
    const p = o.pitch * rn(0.93, 1.08), s = clamp(o.vol, 0.05, 1.4);
    v.tone({ f: 205 * p, to: 78 * p, sweep: 0.075, a: 0.001, d: 0.17, g: 0.95 });         // rubber thump
    v.tone({ f: 345 * p, to: 255 * p, a: 0.001, d: 0.1, g: 0.3 });                         // hollow ball cavity
    v.noiseBurst({ kind: 'white', bp: [1150 * p, null, 1.1], a: 0.0005, d: 0.035, g: 0.55 * s * s }); // leather slap
    v.noiseBurst({ kind: 'white', hp: 4500, d: 0.007, g: 0.15 * s });                       // click
  },
  // dribble: softer, duller thud
  dribble(v, o) {
    const p = o.pitch * rn(0.92, 1.1);
    v.tone({ f: 150 * p, to: 80 * p, sweep: 0.06, a: 0.001, d: 0.12, g: 0.8 });
    v.tone({ f: 285 * p, to: 230 * p, a: 0.001, d: 0.06, g: 0.2 });
    v.noiseBurst({ kind: 'pink', bp: [850 * p, null, 1], a: 0.0005, d: 0.022, g: 0.45 });
  },

  // ---- hoop --------------------------------------------------------------------------------------------------------
  // clean net: airy bright hiss with fabric flutter
  swish(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'white', hp: 2200 * p, bp: [6800 * p, 2800 * p, 0.7], a: 0.012, d: 0.36, g: 0.9 });
    v.noiseBurst({ kind: 'pink', bp: [2600 * p, 1500 * p, 0.9], t: 0.02, a: 0.02, d: 0.24, g: 0.55 });
    for (let i = 0; i < 4; i++) v.noiseBurst({ kind: 'white', hp: 6000, t: rn(0.04, 0.3), a: 0.001, d: 0.012, g: rn(0.08, 0.2) });
    v.tone({ f: 1250 * p, to: 700 * p, a: 0.005, d: 0.1, g: 0.05, type: 'triangle' });
  },
  // ball through the net after touching the iron: more flap, less hiss
  net(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'pink', bp: [1900 * p, 850 * p, 1.4], a: 0.006, d: 0.28, g: 0.85 });
    v.noiseBurst({ kind: 'white', hp: 5000, a: 0.004, d: 0.14, g: 0.3, am: [38, 0.7] });
    v.tone({ f: 230 * p, to: 140 * p, a: 0.003, d: 0.08, g: 0.35 });
    for (let i = 0; i < 3; i++) v.noiseBurst({ kind: 'white', hp: 4500, t: rn(0.05, 0.25), a: 0.001, d: 0.012, g: rn(0.08, 0.16) });
  },
  // iron rim clank: vol = hit strength
  rim(v, o) {
    const s = clamp(o.vol, 0.1, 1.4), p = o.pitch * rn(0.9, 1.12);
    const f = 440 * p;
    v.ring(f, metalParts, { d: 0.5 * (0.55 + 0.5 * s), g: 0.55 * (0.5 + 0.5 * s), hp: 200 });
    v.tone({ f: f * 1.008, a: 0.001, d: 0.4 * (0.6 + 0.4 * s), g: 0.3 });                                  // beating partial
    v.tone({ f: 230 * p, to: 135 * p, sweep: 0.06, a: 0.001, d: 0.09, g: 0.8 });                           // ball into iron
    v.noiseBurst({ kind: 'white', bp: [3300 * p, null, 1.2], a: 0.0005, d: 0.012, g: 0.5 });              // click
    v.noiseBurst({ kind: 'pink', bp: [1500, null, 2], a: 0.001, d: 0.05, g: 0.28 });
  },
  // backboard thud with a glassy rattle
  board(v, o) {
    const s = clamp(o.vol, 0.1, 1.4), p = o.pitch * rn(0.94, 1.06);
    v.tone({ f: 165 * p, to: 92 * p, sweep: 0.09, a: 0.001, d: 0.2, g: 1 });
    v.noiseBurst({ kind: 'brown', lp: 700, a: 0.001, d: 0.1, g: 0.9 });
    v.noiseBurst({ kind: 'white', bp: [2100, null, 1.4], a: 0.0005, d: 0.02, g: 0.4 * s });
    v.ring(1180 * p, [[1, 0.2, 0.9], [1.63, 0.14, 0.7], [2.3, 0.09, 0.5]], { d: 0.2, g: 0.6 * s });
  },
  // big dunk: low boom + metal rim shudder + net rip
  dunk(v, o) {
    const p = o.pitch;
    const dist = v.bus({ shape: 'clip3', lp: 2500 });
    v.tone({ f: 118 * p, to: 33 * p, sweep: 0.5, a: 0.001, d: 0.6, g: 1, dest: dist });                  // boom
    v.tone({ f: 58 * p, to: 29 * p, sweep: 0.5, a: 0.004, d: 0.9, g: 0.75 });                             // sub
    v.noiseBurst({ kind: 'brown', lp: [900, 180], a: 0.001, d: 0.3, g: 1.0 });                              // body
    v.noiseBurst({ kind: 'white', bp: [1500, null, 0.9], a: 0.0005, d: 0.045, g: 0.55 });                  // ball slam
    v.ring(405 * p, metalParts, { t: 0.01, d: 1.0, g: 0.34, am: [27, 0.5] });                               // rim shudder
    v.tone({ f: 405 * p, to: 360 * p, t: 0.01, a: 0.001, d: 0.55, g: 0.22, type: 'triangle', am: [19, 0.6] });
    v.noiseBurst({ kind: 'white', t: 0.03, hp: 1600, bp: [6500, 2400, 0.8], a: 0.004, d: 0.34, g: 0.55 }); // net rip
  },
  // even bigger: sub boom + crowd-like whump + glass rattle
  dunkBig(v, o) {
    const p = o.pitch;
    const dist = v.bus({ shape: 'clip4', lp: 2800 });
    v.tone({ f: 125 * p, to: 30 * p, sweep: 0.6, a: 0.001, d: 0.8, g: 1, dest: dist });
    v.tone({ f: 70 * p, to: 24 * p, sweep: 0.9, a: 0.004, d: 1.5, g: 0.95 });
    v.noiseBurst({ kind: 'brown', lp: [1100, 150], a: 0.001, d: 0.45, g: 1.2 });
    v.noiseBurst({ kind: 'white', bp: [1400, null, 0.8], a: 0.0005, d: 0.05, g: 0.7 });
    v.noiseBurst({ kind: 'white', t: 0.0, hp: 2500, a: 0.001, d: 0.06, g: 0.5 });                          // crack
    v.ring(390 * p, metalParts, { t: 0.01, d: 1.3, g: 0.38, am: [24, 0.55] });
    v.noiseBurst({ kind: 'white', t: 0.03, hp: 1600, bp: [6500, 2200, 0.8], a: 0.004, d: 0.4, g: 0.6 });
    // crowd-like roar swelling under the hit
    v.noiseBurst({ kind: 'pink', t: 0.05, bp: [650, 1400, 0.6], a: 0.3, d: 1.1, g: 0.75 });
    // glass rattle: tiny high pings scattered in time
    for (let i = 0; i < 12; i++) {
      v.tone({ f: rn(3200, 9500) * p, t: rn(0.05, 0.85), a: 0.001, d: rn(0.03, 0.09), g: rn(0.05, 0.14) });
    }
    v.noiseBurst({ kind: 'white', t: 0.05, hp: 5200, a: 0.01, d: 0.6, g: 0.2, am: [46, 0.9, 'square'] });
    // arcade-y zap down
    v.tone({ type: 'sawtooth', f: 520 * p, to: 55 * p, sweep: 0.3, a: 0.001, d: 0.3, g: 0.3, lp: 1400 });
  },
  // glass backboard explodes
  shatter(v, o) {
    const p = o.pitch;
    const dist = v.bus({ shape: 'clip3', lp: 3500 });
    v.tone({ f: 130 * p, to: 38 * p, sweep: 0.45, a: 0.001, d: 0.7, g: 1, dest: dist });
    v.noiseBurst({ kind: 'brown', lp: 400, a: 0.001, d: 0.9, g: 0.9 });
    v.noiseBurst({ kind: 'white', bp: [1200, null, 0.8], a: 0.0005, d: 0.08, g: 0.7 });
    v.noiseBurst({ kind: 'white', hp: [2500, 6500], a: 0.002, d: 1.5, g: 0.9 });                         // crash
    v.noiseBurst({ kind: 'white', t: 0.07, hp: 4200, a: 0.004, d: 1.0, g: 0.55, am: [38, 0.8, 'square'] }); // tinkle texture
    v.noiseBurst({ kind: 'crackle', t: 0.1, hp: 2500, a: 0.01, d: 1.4, g: 0.9 });
    for (let i = 0; i < 40; i++) {
      const at = Math.pow(Math.random(), 1.6) * 1.8 + 0.04;
      v.tone({ f: rn(2800, 10500) * p, t: at, a: 0.001, d: rn(0.05, 0.22), g: rn(0.04, 0.16) * (1 - at / 2.4) });
    }
  },
  // swish when the shooter is on fire: net + flames
  swishFire(v, o) {
    const p = o.pitch;
    v.noiseBurst({ kind: 'white', hp: 2400 * p, bp: [7000 * p, 3200 * p, 0.7], a: 0.01, d: 0.34, g: 0.7 });
    v.noiseBurst({ kind: 'pink', bp: [500, 2600, 0.8], a: 0.06, d: 0.55, g: 0.8 });
    v.noiseBurst({ kind: 'crackle', hp: 1500, a: 0.02, d: 0.7, g: 0.9 });
    v.tone({ f: 95 * p, to: 55 * p, sweep: 0.2, a: 0.004, d: 0.3, g: 0.55 });
    [1319, 1760, 2349, 3136].forEach((f, i) => v.tone({ f: f * p, t: 0.05 + i * 0.05, a: 0.002, d: 0.22, g: 0.13, type: 'triangle' }));
  },
};
