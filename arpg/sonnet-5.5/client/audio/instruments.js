// Musical instruments, percussion and ambience one-shots built from the toolbox.
// Pitched: (V, t, midi, dur, vel, o)   Percussion: (V, t, vel, o)
import { stack, tone, noise, noiseAM, fm, bell, metal, growl, thump, whoosh, pulses, crackle, subVoice, mtof, VOWELS, rr } from './toolbox.js';

// ---------------------------------------------------------------- pads
export function padSoft(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(2.6, dur * 0.35);
  stack(V, t, { f, osc: [{ type: 'triangle', det: -6, g: 0.5 }, { type: 'triangle', det: 7, g: 0.5 }, { type: 'sine', g: 0.55 }], lp: { f: o.lp ?? 1000, q: 0.4 }, a, dur, rel: o.r ?? 2.4, aexp: true, g: 0.3 * vel * (o.g ?? 1), wet: o.wet ?? 0.5, echo: o.echo });
}
export function padDark(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(3.5, dur * 0.4);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -9, g: 0.35 }, { type: 'sawtooth', det: 8, g: 0.35 }, { type: 'sine', g: 0.6 }], lp: { f: o.lp ?? 480, q: 0.7, lfo: { r: 0.09, d: 140 } }, vib: { r: 0.35, d: 9, delay: 0.5, ramp: 2 }, a, dur, rel: o.r ?? 3, aexp: true, g: 0.3 * vel * (o.g ?? 1), wet: o.wet ?? 0.6 });
}
export function padWaver(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(3.2, dur * 0.4);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -13, g: 0.35 }, { type: 'sawtooth', det: 12, g: 0.35 }, { type: 'triangle', g: 0.5 }], lp: { f: o.lp ?? 750, q: 1.1, lfo: { r: 0.13, d: 260 } }, vib: { r: 0.28, d: 16, delay: 0.3, ramp: 1.5 }, a, dur, rel: o.r ?? 3, aexp: true, g: 0.26 * vel * (o.g ?? 1), wet: o.wet ?? 0.7, echo: o.echo });
}
export function padHeavy(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(4, dur * 0.4);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -8 }, { type: 'sawtooth', det: 9 }, { type: 'square', m: 0.5, g: 0.7 }], lp: { f: o.lp ?? 260, q: 1.5, lfo: { r: 0.07, d: 90 } }, a, dur, rel: o.r ?? 3.5, aexp: true, g: 0.3 * vel * (o.g ?? 1), wet: o.wet ?? 0.5, dist: o.dist });
}
export function padBrass(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(2.2, dur * 0.35);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -11 }, { type: 'sawtooth', det: 0 }, { type: 'sawtooth', det: 11 }], lp: { f: 250, f2: o.lp2 ?? 1700, t: a * 1.1, q: 1.2 }, vib: { r: 4.8, d: 6, delay: 0.8, ramp: 1 }, a, dur, rel: o.r ?? 2.5, aexp: true, g: 0.22 * vel * (o.g ?? 1), wet: o.wet ?? 0.5 });
}
export function choirPad(V, t, m, dur, vel, o = {}) {
  const vows = [VOWELS.o, VOWELS.a, VOWELS.u, VOWELS.ae];
  const i = o.vi ?? Math.floor(V.rng() * vows.length), j = (i + 1 + Math.floor(V.rng() * 2)) % vows.length;
  growl(V, t, { f0: mtof(m), dur, a: o.a ?? Math.min(2.5, dur * 0.4), r: o.r ?? 2.5, types: ['sawtooth', 'sawtooth'], det2: 12, v1: vows[i], v2: vows[j], vib: { r: 4.9, d: 14, delay: 0.5, ramp: 1.5 }, jit: 8, g: 0.35 * vel * (o.g ?? 1), boost: o.boost ?? 3.2, wet: o.wet ?? 0.7, q: [6, 7, 8] });
}
export function drone(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), a = o.a ?? Math.min(4, dur * 0.4);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -6 }, { type: 'sawtooth', det: 6 }, { type: 'sine', g: 0.9 }], lp: { f: o.lp ?? 200, q: 2, lfo: { r: 0.05 + V.rng() * 0.05, d: (o.lp ?? 200) * 0.45 } }, a, dur, rel: o.r ?? 4, aexp: true, g: 0.32 * vel * (o.g ?? 1), wet: o.wet ?? 0.3, dist: o.dist });
}

// ---------------------------------------------------------------- plucked / struck
export function pluck(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), d = o.d ?? 1.6;
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -5, g: 0.42 }, { type: 'triangle', det: 6, g: 0.5 }, { type: 'sine', m: 2, g: 0.16 }], lp: { f: Math.min(f * 9, 7000), f2: Math.max(f * 1.7, 260), t: 0.4, q: 0.6 }, a: 0.002, d, g: 0.5 * vel * (o.g ?? 1), wet: o.wet ?? 0.32, echo: o.echo });
  noise(V, t, { filter: 'bandpass', f: Math.min(f * 6, 5000), q: 1.4, a: 0.001, d: 0.014, g: 0.07 * vel * (o.g ?? 1) });
}
export function pluckSoft(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), d = o.d ?? 1.1;
  stack(V, t, { f, osc: [{ type: 'triangle', det: -4, g: 0.55 }, { type: 'sine', g: 0.5 }, { type: 'sine', m: 3, g: 0.05 }], lp: { f: Math.min(f * 5, 4000), f2: f * 1.3, t: 0.3, q: 0.5 }, a: 0.003, d, g: 0.5 * vel * (o.g ?? 1), wet: o.wet ?? 0.3, echo: o.echo });
}
export function bassPluck(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, osc: [{ type: 'triangle', g: 0.7 }, { type: 'sine', g: 0.7 }, { type: 'sawtooth', g: 0.15 }], lp: { f: 700, f2: 180, t: 0.25 }, a: 0.006, d: o.d ?? 0.9, g: 0.55 * vel * (o.g ?? 1), wet: o.wet ?? 0.15 });
}
export function pulseBass(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -5 }, { type: 'square', det: 5, g: 0.6 }, { type: 'sine', m: 0.5, g: 0.8 }], lp: { f: 520, f2: 120, t: 0.2, q: 2 }, a: 0.004, d: o.d ?? 0.28, g: 0.5 * vel * (o.g ?? 1), wet: o.wet ?? 0.1, dist: o.dist });
}
export function celeste(V, t, m, dur, vel, o = {}) {
  const f = mtof(m), d = o.d ?? 2.4;
  stack(V, t, { f, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.28 }, { type: 'sine', m: 4.02, g: 0.1 }, { type: 'sine', m: 5.95, g: 0.04 }], a: 0.003, d, g: 0.4 * vel * (o.g ?? 1), wet: o.wet ?? 0.6, echo: o.echo });
}
export function bellSoft(V, t, m, dur, vel, o = {}) {
  bell(V, t, { f: mtof(m), d: o.d ?? 2.4, g: 0.38 * vel * (o.g ?? 1), wet: o.wet ?? 0.55, ratio: o.ratio ?? 3.5, idx: o.idx ?? 1.8, echo: o.echo });
}
export function fmWater(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  bell(V, t, { f, d: o.d ?? 3.2, g: 0.4 * vel * (o.g ?? 1), wet: o.wet ?? 0.8, ratio: o.ratio ?? 2.0, idx: o.idx ?? 2.6, echo: o.echo ?? 0.5, hum: true });
  fm(V, t + 0.004, { f: f * 1.003, ratio: 3.01, idx: 1.2, idx2: 0.05, idxT: 0.25, a: 0.002, d: (o.d ?? 3.2) * 0.4, g: 0.12 * vel, wet: 0.7 });
}

// ---------------------------------------------------------------- winds / voices
export function flute(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, f0m: 0.985, gs: 0.07, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.14 }, { type: 'sine', m: 3, g: 0.05 }], vib: { r: 5.1, d: 9, delay: 0.25, ramp: 0.4 }, a: o.a ?? 0.08, dur, rel: 0.3, aexp: true, g: 0.42 * vel * (o.g ?? 1), wet: o.wet ?? 0.5, echo: o.echo });
  noise(V, t, { filter: 'bandpass', f: f * 2.3, q: 6, a: 0.06, dur, rel: 0.25, aexp: true, g: 0.1 * vel * (o.g ?? 1), wet: 0.4 });
}
export function hollow(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, osc: [{ type: 'sine' }, { type: 'triangle', m: 2, g: 0.14 }, { type: 'sine', m: 3.01, g: 0.04 }], vib: { r: 4.3, d: 13, delay: 0.5, ramp: 0.8 }, lp: { f: 1800 }, a: o.a ?? 0.4, dur, rel: 1.4, aexp: true, g: 0.42 * vel * (o.g ?? 1), wet: o.wet ?? 0.7, echo: o.echo });
  noise(V, t, { filter: 'bandpass', f: f * 2, q: 4, a: 0.3, dur, rel: 1, aexp: true, g: 0.05 * vel, wet: 0.6 });
}
export function horn(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -6 }, { type: 'sawtooth', det: 6 }, { type: 'sine', g: 0.6 }], lp: { f: f * 1.5, f2: f * (o.bright ?? 5), t: 0.7, q: 1 }, vib: { r: 4.6, d: 8, delay: 0.5, ramp: 0.8 }, a: o.a ?? 0.45, dur, rel: 1.2, aexp: true, g: 0.3 * vel * (o.g ?? 1), wet: o.wet ?? 0.6 });
}
export function bowed(V, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  stack(V, t, { f, osc: [{ type: 'sawtooth', det: -4, g: 0.5 }, { type: 'sawtooth', det: 4, g: 0.5 }], lp: { f: 600, f2: 1100, t: 1.2, q: 0.8 }, vib: { r: 5.2, d: 14, delay: 0.6, ramp: 1 }, a: o.a ?? 0.9, dur, rel: 1.8, aexp: true, g: 0.3 * vel * (o.g ?? 1), wet: o.wet ?? 0.6 });
}

// ---------------------------------------------------------------- percussion
export function kick(V, t, vel, o = {}) {
  thump(V, t, { f: o.f ?? 135, f2: o.f2 ?? 44, glide: 0.07, d: o.d ?? 0.32, g: 0.95 * vel, wet: o.wet ?? 0.1 });
  noise(V, t, { filter: 'lowpass', f: 3000, a: 0.001, d: 0.02, g: 0.2 * vel });
}
export function tom(V, t, vel, o = {}) {
  const f = (o.f ?? 118) * (1 + (V.rng() - 0.5) * 0.04);
  thump(V, t, { f, f2: f * 0.55, glide: 0.1, d: o.d ?? 0.5, g: 0.85 * vel, wet: o.wet ?? 0.3 });
  noise(V, t, { filter: 'bandpass', f: 400, q: 1.2, a: 0.001, d: 0.05, g: 0.2 * vel });
}
export function taiko(V, t, vel, o = {}) {
  const f = o.f ?? 92;
  thump(V, t, { f, f2: f * 0.45, glide: 0.14, d: o.d ?? 1.0, g: 1.0 * vel, wet: o.wet ?? 0.5 });
  thump(V, t, { f: f * 0.5, f2: f * 0.3, glide: 0.2, d: 0.7, g: 0.6 * vel, wet: 0.3 });
  noise(V, t, { filter: 'bandpass', f: 220, q: 1.2, a: 0.001, d: 0.14, g: 0.35 * vel, wet: 0.3 });
  noise(V, t, { filter: 'highpass', f: 2500, a: 0.0006, d: 0.012, g: 0.14 * vel });
}
export function snare(V, t, vel, o = {}) {
  noise(V, t, { filter: 'bandpass', f: 2000, q: 0.8, a: 0.001, d: 0.16, g: 0.55 * vel, wet: o.wet ?? 0.2 });
  noise(V, t, { filter: 'highpass', f: 6000, a: 0.001, d: 0.08, g: 0.2 * vel });
  tone(V, t, { type: 'triangle', f: 200, f2: 150, glide: 0.08, a: 0.001, d: 0.09, g: 0.4 * vel });
}
export function shaker(V, t, vel, o = {}) {
  noise(V, t, { filter: 'highpass', f: o.f ?? 6500, a: 0.012, d: 0.05, g: 0.22 * vel });
}
export function rim(V, t, vel, o = {}) {
  tone(V, t, { f: 1750, f2: 1500, glide: 0.01, a: 0.001, d: 0.025, g: 0.22 * vel, type: 'triangle', wet: 0.2 });
  noise(V, t, { filter: 'bandpass', f: 2600, q: 1.5, a: 0.0006, d: 0.012, g: 0.25 * vel, wet: 0.15 });
}
export function woodKnock(V, t, vel, o = {}) {
  const f = o.f ?? 420;
  tone(V, t, { f, f2: f * 0.8, glide: 0.03, a: 0.001, d: 0.09, g: 0.5 * vel, type: 'triangle', wet: 0.4 });
  noise(V, t, { filter: 'bandpass', f: 1500, q: 2, a: 0.001, d: 0.02, g: 0.2 * vel, wet: 0.3 });
}
export function metalHit(V, t, vel, o = {}) {
  metal(V, t, { f: o.f ?? rr(V, 230, 300), d: o.d ?? 1.1, g: 0.5 * vel, wet: o.wet ?? 0.6, lp: { f: 5000 }, tick: 0.6 });
}
export function steam(V, t, vel, o = {}) {
  noise(V, t, { filter: 'bandpass', f: 4500, f2: 2500, q: 0.8, a: 0.01, d: 0.18, g: 0.15 * vel, wet: 0.2 });
}

// ---------------------------------------------------------------- ambience one-shots
export function owl(V, t, o = {}) {
  const f = o.f ?? rr(V, 330, 400);
  const pats = [[[0, 0.38], [0.6, 0.32], [1.0, 0.32], [1.4, 0.7]], [[0, 0.45], [0.7, 0.75]], [[0, 0.3], [0.5, 0.3], [0.95, 0.5]]];
  const pat = pats[Math.floor(V.rng() * pats.length)];
  pat.forEach(([off, dur], i) => {
    const ff = f * (i === pat.length - 1 ? 0.96 : 1);
    stack(V, t + off, { f: ff, f2: ff * 0.93, glide: dur, osc: [{ type: 'sine' }, { type: 'sine', m: 2, g: 0.15 }], lp: { f: 1100 }, a: 0.07, dur, rel: 0.14, aexp: true, g: 0.55, wet: 0.7 });
    noise(V, t + off, { filter: 'bandpass', f: ff * 2, q: 3, a: 0.05, dur, rel: 0.1, aexp: true, g: 0.05, wet: 0.5 });
  });
}
export function crow(V, t, o = {}) {
  const k = 2 + Math.floor(V.rng() * 3), f = rr(V, 520, 640);
  for (let i = 0; i < k; i++) {
    growl(V, t + i * rr(V, 0.3, 0.42), { f0: f * (1 - i * 0.03), f0b: f * 0.65, dur: 0.17, a: 0.012, r: 0.08, v1: [700, 1250, 2600], v2: [650, 1100, 2400], rasp: 0.5, raspf: 1500, am: { r: 75, d: 0.5 }, boost: 4, g: 0.7, wet: 0.5 });
  }
}
export function cricket(V, t, o = {}) {
  const f = o.f ?? rr(V, 4100, 4900), n = 3 + Math.floor(V.rng() * 3);
  pulses(V, t, { f, n, gap: 0.05, w: 0.032, a: 0.008, g: 0.3, type: 'sine', wet: 0.1 });
}
export function frog(V, t, o = {}) {
  const f = o.f ?? rr(V, 170, 260), n = 3 + Math.floor(V.rng() * 4);
  pulses(V, t, { type: 'sawtooth', f, f2: f * 0.6, fstep: -0.03, n, gap: 0.052, w: 0.046, a: 0.006, g: 0.45, gdecay: 0.93, bp: { f: f * 3.2, q: 3 }, wet: 0.35 });
  pulses(V, t, { type: 'square', f: f * 0.5, f2: f * 0.3, n, gap: 0.052, w: 0.046, a: 0.006, g: 0.15, lp: { f: 500 } });
}
export function drip(V, t, o = {}) {
  const f = o.f ?? rr(V, 900, 1900);
  tone(V, t, { f, f2: f * 0.5, glide: 0.07, a: 0.002, d: 0.13, g: 0.5, wet: 0.9, echo: 0.4 });
  tone(V, t, { f: f * 2.5, f2: f * 1.1, glide: 0.04, a: 0.001, d: 0.04, g: 0.12, wet: 0.5 });
  noise(V, t, { filter: 'bandpass', f: f * 2, q: 2, a: 0.001, d: 0.012, g: 0.1, wet: 0.5 });
}
export function creak(V, t, o = {}) {
  growl(V, t, { f0: rr(V, 70, 95), f0b: rr(V, 100, 140), dur: rr(V, 0.7, 1.4), a: 0.2, r: 0.3, v1: [400, 700, 1100], v2: [560, 1000, 1500], q: [18, 18, 18], am: { r: rr(V, 10, 16), d: 0.9, type: 'sawtooth' }, jit: 50, boost: 9, g: 0.3, wet: 0.4 });
}
export function stoneGroan(V, t, o = {}) {
  growl(V, t, { f0: rr(V, 38, 48), f0b: rr(V, 30, 40), dur: rr(V, 2, 3.5), a: 0.8, r: 1.2, types: ['sawtooth', 'square'], v1: [250, 500, 900], v2: [200, 420, 800], q: [6, 7, 8], am: { r: 6, d: 0.5 }, jit: 30, boost: 5, g: 0.5, wet: 0.5 });
}
export function emberPop(V, t, o = {}) {
  noise(V, t, { filter: 'bandpass', f: rr(V, 1500, 4500), q: 2.5, a: 0.0006, d: rr(V, 0.01, 0.03), g: rr(V, 0.2, 0.5), wet: 0.3 });
  if (V.rng() < 0.3) tone(V, t, { f: rr(V, 150, 300), f2: 70, glide: 0.03, a: 0.001, d: 0.06, g: 0.2 });
}
export function riser(V, t, dur, o = {}) {
  const root = o.f ?? 55;
  noise(V, t, { filter: 'bandpass', f: 180, f2: 6500, q: 3, ft: dur, a: dur * 0.95, d: 0.3, g: 0.5, wet: 0.5 });
  stack(V, t, { f: root, f2: root * 3, glide: dur, osc: [{ type: 'sawtooth' }, { type: 'sawtooth', det: 18 }], lp: { f: 200, f2: 2600, t: dur, q: 2 }, a: dur * 0.95, d: 0.4, g: 0.35, wet: 0.5 });
  tone(V, t, { f: root * 4, f2: root * 12, glide: dur, a: dur * 0.95, d: 0.3, g: 0.12, type: 'triangle', wet: 0.4, vib: { r: 6, d: 25 } });
  const te = t + dur;
  thump(V, te, { f: 70, f2: 24, d: 1.4, g: 1.0, wet: 0.5 });
  noise(V, te, { color: 'pink', filter: 'lowpass', f: 2500, f2: 150, a: 0.001, d: 1.0, g: 0.55, wet: 0.5 });
}
export function heartDrone(V, t, vel = 1) {
  thump(V, t, { f: 82, f2: 46, glide: 0.09, d: 0.4, g: 0.8 * vel, wet: 0.3 });
  noise(V, t, { filter: 'lowpass', f: 260, a: 0.002, d: 0.08, g: 0.2 * vel });
  thump(V, t + 0.26, { f: 74, f2: 44, glide: 0.09, d: 0.35, g: 0.5 * vel, wet: 0.3 });
}
export function heartbeat(V, t, vel = 1) {
  thump(V, t, { f: 98, f2: 52, glide: 0.06, d: 0.2, g: 0.62 * vel });
  noise(V, t, { filter: 'lowpass', f: 320, a: 0.002, d: 0.05, g: 0.2 * vel });
  thump(V, t + 0.19, { f: 88, f2: 48, glide: 0.06, d: 0.17, g: 0.36 * vel });
}
