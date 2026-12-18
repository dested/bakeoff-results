// RIM RIOT audio — one-shot sound effects. Every builder is (k, out, t, P, imp) => duration in seconds, where
// k = kit (core.js), out = destination node, t = start time, P = pitch multiplier, imp = impact/volume 0..1+.
import { rnd, clamp } from './core.js';

// inharmonic steel partial ratios with beating pairs
const RIM = [[1, 0.3, 0.5], [1.012, 0.2, 0.42], [1.47, 0.22, 0.38], [2.09, 0.2, 0.3], [2.13, 0.12, 0.26], [2.56, 0.14, 0.22], [3.31, 0.12, 0.17], [4.12, 0.08, 0.12], [5.43, 0.05, 0.08]];

function clank(k, out, t, base, amp, len = 1, n = RIM.length) {
  const list = [];
  for (let i = 0; i < n; i++) list.push([base * RIM[i][0] * (1 + rnd(-0.008, 0.008)), RIM[i][1] * amp, RIM[i][2] * len]);
  k.partials(out, t, list, { a: 0.0015 });
  k.burst(out, t, { f0: base * 4.2, q: 0.8, a: 0.001, d: 0.035, peak: 0.45 * amp }); // strike transient
}

// spring-loaded rim rattle: a tremolo'd metallic ring. returns nothing
function rattle(k, out, t, base, amp, len, rate = 27) {
  const end = t + len + 0.05;
  const g = k.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.gain.linearRampToValueAtTime(0, t + len + 0.01);
  const trem = k.gain(0.5);
  const lfo = k.osc('square', rate, t, end);
  lfo.frequency.setValueAtTime(rate * 1.5, t); lfo.frequency.exponentialRampToValueAtTime(rate * 0.7, t + len);
  const ld = k.gain(0.5); lfo.connect(ld); ld.connect(trem.gain);
  const lp = k.bq('lowpass', 5200, 0.5);
  for (const [r, a] of [[1, 0.5], [1.47, 0.34], [2.09, 0.3], [2.56, 0.2], [3.31, 0.16], [4.6, 0.1]]) {
    const o = k.osc('triangle', base * r * (1 + rnd(-0.01, 0.01)), t, end);
    const og = k.gain(a); o.connect(og); og.connect(trem);
  }
  const n = k.noise(t, end, 'white'); const nf = k.bq('bandpass', base * 5, 2); const ng = k.gain(0.5);
  n.connect(nf); nf.connect(ng); ng.connect(trem);
  trem.connect(lp); lp.connect(g); g.connect(out);
}

function brass(k, out, t, freqs, { peak = 0.1, a = 0.012, hold = 0.16, d = 0.28, fall = 0, bright = 4200 } = {}) {
  const end = t + a + hold + d + 0.03;
  const f = k.bq('lowpass', 300, 2.2);
  k.xline(f.frequency, t, [[0, 350], [0.03, bright], [a + hold + d * 0.6, bright * 0.35]]);
  const g = k.gain(0);
  k.perc(g.gain, t, peak, a, d, hold);
  for (const fr of freqs) {
    for (const det of [-7, 8]) {
      const o = k.osc('sawtooth', fr, t, end); o.detune.value = det;
      if (fall) { o.frequency.setValueAtTime(fr, t + a + hold); o.frequency.exponentialRampToValueAtTime(fr * (1 - fall), t + a + hold + d); }
      o.connect(f);
    }
  }
  f.connect(g); g.connect(out);
}

function chirp(k, out, t, f, dur, peak, up) {
  const a = up ? 0.82 : 1.12, b = up ? 1.14 : 0.86;
  const o = k.tone(out, t, { type: 'sine', fenv: [[0, f * a], [dur * 0.7, f * b], [dur, f * b * 0.97]], a: 0.006, d: dur, peak });
  k.tone(out, t, { type: 'triangle', fenv: [[0, f * a * 2], [dur * 0.7, f * b * 2]], a: 0.006, d: dur * 0.8, peak: peak * 0.22 });
  // stick-slip roughness
  const lfo = k.osc('sine', rnd(55, 90), t, t + dur + 0.05); const lg = k.gain(f * 0.035); lfo.connect(lg); lg.connect(o.frequency);
  k.burst(out, t, { f0: f, q: 5, a: 0.006, d: dur * 0.8, peak: peak * 0.5 });
}

function crackles(k, out, t, n, span, peak) {
  for (let i = 0; i < n; i++) {
    k.burst(out, t + rnd(span), { ft: 'highpass', f0: rnd(2200, 5000), q: 0.7, a: 0.0008, d: rnd(0.008, 0.03), peak: peak * rnd(0.3, 1) });
  }
}

function horn(k, out, t, P, { base, ratios, len, peak, lp, rough }) {
  const end = t + len + 0.2;
  const pre = k.gain(0.5);
  for (const [r, type, a] of ratios) {
    const f = base * P * r;
    const o = k.osc(type, f, t, end);
    o.frequency.setValueAtTime(f * 0.93, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    o.frequency.setValueAtTime(f, t + len); o.frequency.exponentialRampToValueAtTime(f * 0.94, t + len + 0.15);
    const g = k.gain(a); o.connect(g); g.connect(pre);
  }
  const sh = k.shaper('hard');
  const f1 = k.bq('lowpass', lp, 0.8);
  const f2 = k.bq('peaking', 700 * P, 1.2, 5);
  const f3 = k.bq('highpass', 90, 0.7);
  const g = k.gain(0);
  k.line(g.gain, t, [[0, 0], [0.014, peak], [len, peak * 0.96], [len + 0.13, 0]]);
  const am = k.gain(1);
  const lfo = k.osc('sawtooth', rough, t, end); const ld = k.gain(0.16); lfo.connect(ld); ld.connect(am.gain);
  pre.connect(sh); sh.connect(f1); f1.connect(f2); f2.connect(f3); f3.connect(am); am.connect(g); g.connect(out);
  return len + 0.16;
}

function sweepTone(k, out, t, { f0, f1, len, peak, type = 'sawtooth', lp = 3200, wob = 0 }) {
  const end = t + len + 0.1;
  const o = k.osc(type, f0, t, end);
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  if (wob) { const l = k.osc('sine', wob, t, end); const lg = k.gain(Math.min(f0, f1) * 0.06); l.connect(lg); lg.connect(o.frequency); }
  const f = k.bq('lowpass', lp, 1);
  const g = k.gain(0);
  k.line(g.gain, t, [[0, 0], [0.02, peak], [len * 0.8, peak], [len + 0.06, 0]]);
  o.connect(f); f.connect(g); g.connect(out);
}

export const SFX = {
  bounce: { gain: 0.7, rev: 0.14, fn(k, out, t, P, imp) {
    k.tone(out, t, { f0: 172 * P, f1: 60 * P, glide: 0.07, a: 0.002, d: 0.17, peak: 0.8 });
    k.tone(out, t, { type: 'triangle', f0: 335 * P, f1: 268 * P, glide: 0.08, a: 0.001, d: 0.12, peak: 0.24 }); // rubber ring
    k.burst(out, t, { f0: 1500 * P, f1: 700 * P, sweep: 0.03, q: 0.8, a: 0.001, d: 0.05, peak: 0.3 + 0.3 * clamp(imp, 0, 1) });
    k.burst(out, t, { ft: 'lowpass', f0: 420, q: 0.7, a: 0.001, d: 0.09, peak: 0.45 });
    return 0.25;
  } },
  dribble: { gain: 0.48, rev: 0.1, fn(k, out, t, P) {
    const v = rnd(0.94, 1.06) * P;
    k.tone(out, t, { f0: 190 * v, f1: 70 * v, glide: 0.05, a: 0.0015, d: 0.12, peak: 0.8 });
    k.tone(out, t, { type: 'triangle', f0: 350 * v, f1: 290 * v, glide: 0.06, a: 0.001, d: 0.09, peak: 0.22 });
    k.burst(out, t, { f0: 1700 * v, f1: 800 * v, sweep: 0.025, q: 0.8, a: 0.001, d: 0.04, peak: 0.42 });
    return 0.18;
  } },
  swish: { gain: 0.95, rev: 0.16, fn(k, out, t, P) {
    k.burst(out, t, { ft: 'highpass', f0: 6500 * P, q: 0.7, a: 0.001, d: 0.03, peak: 0.25 });
    k.burst(out, t, { f0: 5600 * P, f1: 2300 * P, sweep: 0.17, q: 0.8, a: 0.014, d: 0.2, peak: 0.8 });
    k.burst(out, t + 0.12, { ft: 'highpass', f0: 3800 * P, q: 0.6, a: 0.025, d: 0.24, peak: 0.34 }); // net snaps back
    k.burst(out, t + 0.19, { f0: 4500 * P, f1: 7500 * P, sweep: 0.1, q: 1.4, a: 0.01, d: 0.12, peak: 0.25 });
    return 0.48;
  } },
  swishFire: { gain: 0.8, rev: 0.25, fn(k, out, t, P) {
    SFX.swish.fn(k, out, t, P);
    k.burst(out, t, { ft: 'lowpass', fenv: [[0, 300], [0.12, 2600], [0.7, 380]], q: 1.2, a: 0.03, d: 0.75, peak: 0.6 });
    k.burst(out, t, { ft: 'highpass', f0: 5200, q: 0.7, a: 0.02, d: 0.7, peak: 0.16 });
    k.tone(out, t, { f0: 1500 * P, f1: 260 * P, glide: 0.32, a: 0.005, d: 0.36, peak: 0.13 });
    k.tone(out, t + 0.02, { f0: 110, f1: 48, glide: 0.25, a: 0.02, d: 0.4, peak: 0.5 });
    crackles(k, out, t + 0.05, 9, 0.6, 0.3);
    return 0.9;
  } },
  rim: { gain: 0.8, rev: 0.3, fn(k, out, t, P, imp) {
    clank(k, out, t, 545 * P * rnd(0.97, 1.03), 1, 1.15);
    k.tone(out, t, { f0: 210 * P, f1: 95 * P, glide: 0.04, a: 0.001, d: 0.07, peak: 0.55 }); // ball body
    k.tone(out, t, { type: 'triangle', f0: 330 * P, a: 0.001, d: 0.06, peak: 0.2 });
    rattle(k, out, t + 0.012, 545 * P, 0.1, 0.32, 34);
    return 0.75;
  } },
  rimRattle: { gain: 0.8, rev: 0.3, fn(k, out, t, P) {
    const times = [0, 0.115, 0.205, 0.275, 0.33, 0.372, 0.405];
    for (let i = 0; i < times.length; i++) {
      const a = Math.pow(0.74, i);
      clank(k, out, t + times[i], 545 * P * (i % 2 ? 1.07 : 0.98), a, 0.8, 6);
      k.tone(out, t + times[i], { f0: 200 * P, f1: 100 * P, glide: 0.03, a: 0.001, d: 0.05, peak: 0.4 * a });
    }
    rattle(k, out, t + 0.02, 545 * P, 0.16, 0.9, 30);
    return 1.15;
  } },
  board: { gain: 0.85, rev: 0.22, fn(k, out, t, P) {
    k.tone(out, t, { f0: 128 * P, f1: 68 * P, glide: 0.05, a: 0.002, d: 0.18, peak: 0.85 });
    k.partials(out, t, [[212, 0.32, 0.2], [357, 0.22, 0.15], [541, 0.13, 0.11], [913, 0.07, 0.08], [62, 0.25, 0.3]], { mul: P });
    k.burst(out, t, { ft: 'lowpass', f0: 950, q: 0.7, a: 0.001, d: 0.055, peak: 0.6 });
    k.burst(out, t, { f0: 2400, q: 1, a: 0.001, d: 0.02, peak: 0.2 });
    return 0.4;
  } },
  dunk: { gain: 1.0, rev: 0.34, fn(k, out, t, P) {
    k.tone(out, t, { f0: 150 * P, f1: 41 * P, glide: 0.13, a: 0.002, d: 0.55, peak: 1.1 });
    const sh = k.shaper('soft'); sh.connect(out);
    k.tone(sh, t, { type: 'triangle', f0: 96 * P, f1: 38 * P, glide: 0.2, a: 0.002, d: 0.4, peak: 0.9 });
    clank(k, out, t, 318 * P, 1.25, 1.8);
    clank(k, out, t + 0.004, 545 * P, 0.5, 1.2, 6);
    rattle(k, out, t + 0.03, 318 * P, 0.34, 0.75, 26);
    k.burst(out, t, { ft: 'highpass', f0: 2000, q: 0.7, a: 0.001, d: 0.04, peak: 0.6 });
    k.burst(out, t, { ft: 'lowpass', f0: 1400, f1: 180, sweep: 0.2, q: 0.8, a: 0.002, d: 0.32, peak: 0.8 });
    const o = k.tone(out, t + 0.02, { type: 'triangle', f0: 92 * P, a: 0.01, d: 0.55, peak: 0.3 }); // backboard shudder
    const l = k.osc('sine', 13, t, t + 0.7); const lg = k.gain(9); l.connect(lg); lg.connect(o.frequency);
    return 1.0;
  } },
  dunkBig: { gain: 1.0, rev: 0.45, fn(k, out, t, P) {
    // sub drop
    k.tone(out, t, { fenv: [[0, 118 * P], [0.1, 62 * P], [1.1, 27 * P]], a: 0.003, d: 1.5, peak: 1.25 });
    const sh = k.shaper('fuzz'); const shg = k.gain(0.55); sh.connect(shg); shg.connect(out);
    k.tone(sh, t, { type: 'triangle', f0: 170 * P, f1: 36 * P, glide: 0.3, a: 0.002, d: 0.75, peak: 1.0 });
    k.tone(sh, t, { type: 'sawtooth', f0: 84 * P, f1: 30 * P, glide: 0.5, a: 0.004, d: 0.6, peak: 0.35 });
    clank(k, out, t, 290 * P, 1.5, 2.4);
    clank(k, out, t + 0.006, 470 * P, 0.7, 1.7, 7);
    rattle(k, out, t + 0.03, 290 * P, 0.42, 1.45, 24);
    // explosion
    k.burst(out, t, { ft: 'highpass', f0: 1800, q: 0.7, a: 0.001, d: 0.06, peak: 0.8 });
    k.burst(out, t, { ft: 'lowpass', fenv: [[0, 7000], [0.25, 1200], [1.2, 140]], q: 0.9, a: 0.002, d: 1.3, peak: 0.95, buf: 'pink' });
    k.burst(out, t + 0.05, { fenv: [[0, 3000], [0.9, 500]], q: 0.7, a: 0.05, d: 0.9, peak: 0.25 });
    // backboard shudder
    const o = k.tone(out, t + 0.02, { type: 'triangle', f0: 78 * P, a: 0.01, d: 1.0, peak: 0.4 });
    const l = k.osc('sine', 11, t, t + 1.2); const lg = k.gain(10); l.connect(lg); lg.connect(o.frequency);
    // crowd hit: a short choir of band-passed noise
    for (const f of [640, 880, 1150, 1500, 2000, 2700]) {
      k.burst(out, t + rnd(0.03, 0.1), { f0: f * rnd(0.94, 1.06), q: 2.2, a: rnd(0.08, 0.16), hold: 0.15, d: rnd(0.9, 1.4), peak: 0.3 * Math.pow(640 / f, 0.4), buf: 'pink' });
    }
    return 2.1;
  } },
  whoosh: { gain: 1.15, rev: 0.08, fn(k, out, t, P) {
    k.burst(out, t, { fenv: [[0, 520 * P], [0.07, 2500 * P], [0.22, 620 * P]], q: 1.6, a: 0.05, d: 0.17, peak: 0.7 });
    k.burst(out, t, { ft: 'highpass', f0: 4000, q: 0.6, a: 0.04, d: 0.1, peak: 0.1 });
    return 0.26;
  } },
  lob: { gain: 1.1, rev: 0.12, fn(k, out, t, P) {
    k.burst(out, t, { f0: 320 * P, f1: 1700 * P, sweep: 0.36, q: 2, a: 0.12, d: 0.3, peak: 0.6 });
    k.tone(out, t, { f0: 330 * P, f1: 790 * P, glide: 0.36, a: 0.05, hold: 0.14, d: 0.22, peak: 0.13 });
    k.tone(out, t, { type: 'triangle', f0: 660 * P, f1: 1580 * P, glide: 0.36, a: 0.08, hold: 0.1, d: 0.2, peak: 0.05 });
    return 0.48;
  } },
  catch: { gain: 0.75, rev: 0.08, fn(k, out, t, P) {
    k.burst(out, t, { f0: 1150 * P, q: 1.1, a: 0.001, d: 0.05, peak: 0.7 });
    k.tone(out, t, { f0: 195 * P, f1: 108 * P, glide: 0.04, a: 0.001, d: 0.08, peak: 0.55 });
    k.tone(out, t, { type: 'triangle', f0: 310 * P, a: 0.001, d: 0.045, peak: 0.16 });
    return 0.12;
  } },
  steal: { gain: 0.85, rev: 0.12, fn(k, out, t, P) {
    k.burst(out, t, { ft: 'highpass', f0: 1800, q: 0.8, a: 0.0008, d: 0.06, peak: 0.85 });
    k.tone(out, t, { f0: 980 * P, f1: 250 * P, glide: 0.05, a: 0.001, d: 0.1, peak: 0.6 });
    const lp = k.bq('lowpass', 3500, 1); lp.connect(out);
    k.tone(lp, t + 0.035, { type: 'sawtooth', f0: 320 * P, f1: 1900 * P, glide: 0.09, a: 0.005, d: 0.1, peak: 0.13 });
    k.tone(out, t, { f0: 170 * P, f1: 80, glide: 0.04, a: 0.001, d: 0.07, peak: 0.4 });
    return 0.2;
  } },
  shove: { gain: 0.78, rev: 0.14, fn(k, out, t, P) {
    k.tone(out, t, { f0: 132 * P, f1: 46 * P, glide: 0.09, a: 0.002, d: 0.24, peak: 1.0 });
    k.burst(out, t, { ft: 'lowpass', f0: 750, f1: 200, sweep: 0.1, q: 0.8, a: 0.001, d: 0.17, peak: 0.8 });
    k.burst(out, t, { f0: 2200, q: 0.9, a: 0.001, d: 0.03, peak: 0.34 });
    // "oof": saw through two vocal formants
    const end = t + 0.3;
    const o = k.osc('sawtooth', 112 * P, t, end);
    o.frequency.setValueAtTime(118 * P * rnd(0.92, 1.1), t + 0.01); o.frequency.exponentialRampToValueAtTime(76 * P, t + 0.2);
    const g = k.gain(0); k.perc(g.gain, t + 0.012, 0.9, 0.02, 0.15, 0.04);
    for (const [f, q, a] of [[560, 6, 1], [980, 7, 0.6], [2400, 8, 0.2]]) { const b = k.bq('bandpass', f, q); const bg = k.gain(a); o.connect(b); b.connect(bg); bg.connect(g); }
    g.connect(out);
    return 0.34;
  } },
  fall: { gain: 0.68, rev: 0.14, fn(k, out, t, P) {
    k.tone(out, t, { f0: 112 * P, f1: 44 * P, glide: 0.07, a: 0.002, d: 0.2, peak: 0.9 });
    k.burst(out, t, { ft: 'lowpass', f0: 520, q: 0.7, a: 0.001, d: 0.12, peak: 0.7 });
    k.burst(out, t, { f0: 1800, q: 0.8, a: 0.001, d: 0.03, peak: 0.2 });
    k.tone(out, t + 0.115, { f0: 92 * P, f1: 40 * P, glide: 0.08, a: 0.002, d: 0.26, peak: 0.7 });
    k.burst(out, t + 0.115, { ft: 'lowpass', f0: 360, q: 0.7, a: 0.001, d: 0.15, peak: 0.55 });
    k.burst(out, t + 0.13, { f0: 950, f1: 480, sweep: 0.3, q: 0.8, a: 0.05, d: 0.3, peak: 0.16 }); // slide
    return 0.52;
  } },
  squeak: { gain: 0.85, rev: 0.16, fn(k, out, t, P) {
    const f = rnd(2500, 3500) * P, dur = rnd(0.05, 0.1), up = Math.random() < 0.6;
    chirp(k, out, t, f, dur, 0.5, up);
    if (Math.random() < 0.45) chirp(k, out, t + dur + rnd(0.02, 0.05), f * rnd(0.9, 1.15), dur * 0.6, 0.3, !up);
    return 0.26;
  } },
  jump: { gain: 0.8, rev: 0.08, fn(k, out, t, P) {
    k.burst(out, t, { f0: 360 * P, f1: 1400 * P, sweep: 0.12, q: 1.2, a: 0.03, d: 0.14, peak: 0.5 });
    k.tone(out, t, { f0: 125 * P, f1: 72 * P, glide: 0.05, a: 0.002, d: 0.07, peak: 0.5 });
    chirp(k, out, t + 0.004, 2900 * P, 0.035, 0.1, true);
    return 0.2;
  } },
  land: { gain: 0.62, rev: 0.1, fn(k, out, t, P) {
    k.tone(out, t, { f0: 118 * P, f1: 50 * P, glide: 0.06, a: 0.002, d: 0.15, peak: 0.9 });
    k.burst(out, t, { ft: 'lowpass', f0: 620, q: 0.7, a: 0.001, d: 0.09, peak: 0.6 });
    k.burst(out, t, { f0: 2500, q: 0.8, a: 0.001, d: 0.02, peak: 0.2 });
    return 0.2;
  } },
  block: { gain: 1.0, rev: 0.2, fn(k, out, t, P) {
    k.burst(out, t, { ft: 'highpass', f0: 1200, q: 0.7, a: 0.0008, d: 0.075, peak: 1.0 });
    k.burst(out, t, { f0: 3200, q: 0.7, a: 0.0008, d: 0.03, peak: 0.6 });
    k.tone(out, t, { type: 'triangle', f0: 430 * P, f1: 235 * P, glide: 0.05, a: 0.001, d: 0.13, peak: 0.55 });
    k.tone(out, t, { f0: 165 * P, f1: 58 * P, glide: 0.05, a: 0.001, d: 0.16, peak: 0.85 });
    const sh = k.shaper('hard'); const sg = k.gain(0.14); sh.connect(sg); sg.connect(out);
    k.tone(sh, t, { type: 'square', f0: 240 * P, f1: 105 * P, glide: 0.06, a: 0.001, d: 0.07, peak: 0.6 });
    return 0.24;
  } },
  buzzer: { gain: 1.0, rev: 0.35, fn(k, out, t, P) {
    return horn(k, out, t, P, { base: 148, len: 1.12, peak: 0.6, lp: 2700, rough: 49,
      ratios: [[1, 'sawtooth', 0.5], [1.011, 'sawtooth', 0.4], [1.498, 'square', 0.32], [2.006, 'square', 0.25], [0.5, 'square', 0.3]] });
  } },
  shotclock: { gain: 0.9, rev: 0.3, fn(k, out, t, P) {
    return horn(k, out, t, P, { base: 236, len: 0.55, peak: 0.5, lp: 3400, rough: 73,
      ratios: [[1, 'square', 0.5], [1.335, 'square', 0.4], [2.01, 'sawtooth', 0.3], [1.007, 'sawtooth', 0.3]] });
  } },
  whistle: { gain: 0.6, rev: 0.4, fn(k, out, t, P) {
    const len = 0.4, end = t + len + 0.1;
    const g = k.gain(0);
    k.line(g.gain, t, [[0, 0], [0.012, 0.5], [len, 0.45], [len + 0.04, 0]]);
    const trem = k.gain(0.7);
    const lfo = k.osc('sine', 41, t, end); const ld = k.gain(0.3); lfo.connect(ld); ld.connect(trem.gain);
    for (const [f, a] of [[2880, 0.6], [3090, 0.45], [5800, 0.08]]) {
      const o = k.osc('sine', f * P, t, end);
      o.frequency.setValueAtTime(f * P * 0.86, t); o.frequency.exponentialRampToValueAtTime(f * P, t + 0.03);
      const fm = k.gain(f * 0.022); lfo.connect(fm); fm.connect(o.frequency);
      const og = k.gain(a); o.connect(og); og.connect(trem);
    }
    const n = k.noise(t, end); const nf = k.bq('bandpass', 3000 * P, 2.5); const ng = k.gain(0.5);
    n.connect(nf); nf.connect(ng); ng.connect(trem);
    trem.connect(g); g.connect(out);
    return len + 0.06;
  } },
  tick: { gain: 1.0, rev: 0.06, fn(k, out, t, P) {
    k.tone(out, t, { type: 'square', f0: 1568 * P, a: 0.001, d: 0.035, peak: 0.2 });
    k.tone(out, t, { f0: 820 * P, f1: 600 * P, glide: 0.03, a: 0.001, d: 0.05, peak: 0.4 });
    k.burst(out, t, { ft: 'highpass', f0: 5000, q: 0.7, a: 0.0005, d: 0.008, peak: 0.35 });
    return 0.07;
  } },
  fireOn: { gain: 0.7, rev: 0.3, fn(k, out, t, P) {
    k.burst(out, t, { ft: 'lowpass', fenv: [[0, 160], [0.3, 5200], [1.1, 420]], q: 1.4, a: 0.26, d: 0.9, peak: 0.85, buf: 'pink' });
    k.burst(out, t, { fenv: [[0, 400], [0.3, 3200], [0.9, 900]], q: 2.5, a: 0.24, d: 0.6, peak: 0.4 });
    k.tone(out, t + 0.22, { f0: 96 * P, f1: 44 * P, glide: 0.3, a: 0.04, d: 0.6, peak: 0.85 }); // foomp
    sweepTone(k, out, t, { f0: 70 * P, f1: 640 * P, len: 0.3, peak: 0.1, lp: 1800 });
    crackles(k, out, t + 0.25, 12, 0.8, 0.35);
    return 1.25;
  } },
  sparkle: { gain: 0.95, rev: 0.3, fn(k, out, t, P) {
    const notes = [2093, 2637, 3136, 3520, 4186, 5274, 6272];
    for (let i = 0; i < 8; i++) {
      const f = notes[Math.floor(rnd(notes.length))] * P, tt = t + i * 0.038 + rnd(0.012);
      k.tone(out, tt, { f0: f, a: 0.002, d: rnd(0.15, 0.3), peak: 0.2 });
      k.tone(out, tt, { f0: f * 2.01, a: 0.002, d: 0.08, peak: 0.05 });
    }
    return 0.65;
  } },
  glass: { gain: 0.95, rev: 0.35, fn(k, out, t, P) {
    k.burst(out, t, { ft: 'highpass', f0: 2600, q: 0.7, a: 0.0008, d: 0.13, peak: 1.0 });
    k.burst(out, t, { f0: 1100, q: 0.6, a: 0.001, d: 0.09, peak: 0.6 });
    k.tone(out, t, { f0: 185 * P, f1: 58 * P, glide: 0.08, a: 0.001, d: 0.2, peak: 0.8 });
    for (let i = 0; i < 26; i++) {
      const tt = t + Math.pow(Math.random(), 1.8) * 0.55;
      k.tone(out, tt, { f0: rnd(1900, 9000) * P, a: 0.001, d: rnd(0.05, 0.4), peak: rnd(0.04, 0.16) });
    }
    for (let i = 0; i < 12; i++) {
      k.burst(out, t + 0.04 + Math.pow(Math.random(), 1.4) * 0.7, { f0: rnd(4500, 8500), q: rnd(2, 6), a: 0.001, d: rnd(0.02, 0.07), peak: rnd(0.1, 0.35) });
    }
    k.burst(out, t + 0.05, { ft: 'highpass', f0: 5000, q: 0.7, a: 0.05, d: 0.8, peak: 0.12 });
    return 1.1;
  } },
  replayIn: { gain: 0.7, rev: 0.18, fn(k, out, t, P) {
    sweepTone(k, out, t, { f0: 140 * P, f1: 1560 * P, len: 0.3, peak: 0.2, wob: 28 });
    k.burst(out, t, { f0: 420, f1: 6200, sweep: 0.3, q: 2.2, a: 0.06, hold: 0.2, d: 0.1, peak: 0.55 });
    k.tone(out, t + 0.3, { type: 'square', f0: 1976 * P, a: 0.002, d: 0.14, peak: 0.12 });
    k.tone(out, t + 0.3, { f0: 2960 * P, a: 0.002, d: 0.2, peak: 0.1 });
    return 0.52;
  } },
  replayOut: { gain: 0.7, rev: 0.18, fn(k, out, t, P) {
    sweepTone(k, out, t, { f0: 1560 * P, f1: 120 * P, len: 0.3, peak: 0.2, wob: 28 });
    k.burst(out, t, { f0: 6200, f1: 320, sweep: 0.3, q: 2.2, a: 0.03, hold: 0.2, d: 0.12, peak: 0.55 });
    k.tone(out, t + 0.29, { f0: 130 * P, f1: 55 * P, glide: 0.08, a: 0.002, d: 0.18, peak: 0.6 });
    return 0.5;
  } },
  stinger: { gain: 0.85, rev: 0.3, fn(k, out, t, P) {
    brass(k, out, t, [146.83 * P, 220 * P, 293.66 * P, 369.99 * P, 440 * P, 587.33 * P], { peak: 0.11, fall: 0.2 });
    k.tone(out, t, { f0: 135, f1: 48, glide: 0.07, a: 0.002, d: 0.22, peak: 0.8 });
    k.burst(out, t, { ft: 'highpass', f0: 5000, q: 0.7, a: 0.002, d: 0.3, peak: 0.16 });
    k.burst(out, t, { f0: 1800, q: 0.7, a: 0.001, d: 0.09, peak: 0.3 });
    return 0.55;
  } },
  uiMove: { gain: 0.95, rev: 0.04, fn(k, out, t, P) {
    const lp = k.bq('lowpass', 3800, 0.7); lp.connect(out);
    k.tone(lp, t, { type: 'square', f0: 740 * P, a: 0.002, d: 0.06, peak: 0.28 });
    k.tone(out, t, { f0: 1480 * P, a: 0.001, d: 0.03, peak: 0.14 });
    return 0.08;
  } },
  uiOk: { gain: 0.9, rev: 0.1, fn(k, out, t, P) {
    const lp = k.bq('lowpass', 4500, 0.7); lp.connect(out);
    k.tone(lp, t, { type: 'square', f0: 880 * P, a: 0.002, d: 0.07, peak: 0.26 });
    k.tone(lp, t + 0.065, { type: 'square', f0: 1318.5 * P, a: 0.002, d: 0.16, peak: 0.26 });
    k.tone(out, t + 0.065, { f0: 2637 * P, a: 0.002, d: 0.2, peak: 0.08 });
    return 0.26;
  } },
  uiBack: { gain: 0.95, rev: 0.08, fn(k, out, t, P) {
    const lp = k.bq('lowpass', 3200, 0.7); lp.connect(out);
    k.tone(lp, t, { type: 'square', f0: 659.3 * P, a: 0.002, d: 0.07, peak: 0.26 });
    k.tone(lp, t + 0.065, { type: 'square', f0: 440 * P, f1: 392 * P, glide: 0.12, a: 0.002, d: 0.15, peak: 0.26 });
    return 0.24;
  } },
  uiStart: { gain: 0.7, rev: 0.3, fn(k, out, t, P) {
    const lp = k.bq('lowpass', 5200, 0.7); lp.connect(out);
    const arp = [659.3, 830.6, 987.8, 1318.5];
    for (let i = 0; i < arp.length; i++) {
      k.tone(lp, t + i * 0.055, { type: 'square', f0: arp[i] * P, a: 0.002, d: 0.12, peak: 0.2 });
      k.tone(lp, t + i * 0.055, { type: 'sawtooth', f0: arp[i] * P * 0.5, a: 0.002, d: 0.1, peak: 0.12 });
    }
    const t2 = t + 0.23;
    brass(k, out, t2, [164.8 * P, 247 * P, 329.6 * P, 415.3 * P, 493.9 * P, 659.3 * P], { peak: 0.1, hold: 0.22, d: 0.4, bright: 5000 });
    k.tone(out, t2, { f0: 140, f1: 46, glide: 0.08, a: 0.002, d: 0.3, peak: 0.9 });
    k.burst(out, t2, { ft: 'highpass', f0: 4500, q: 0.7, a: 0.002, d: 0.6, peak: 0.2 });
    for (let i = 0; i < 5; i++) k.tone(out, t2 + 0.05 + i * 0.05, { f0: [2637, 3322, 3951, 5274, 6645][i] * P, a: 0.002, d: 0.25, peak: 0.07 });
    return 0.95;
  } },
};

export const SFX_NAMES = Object.keys(SFX);

// Play one effect on a kit/mix pair at time t. Returns { dur, nodes } (nodes to disconnect after dur) or null.
export function playSfx(k, mix, name, t, { vol = 1, x = 0, pitch = 1 } = {}) {
  const def = SFX[name];
  if (!def) return null;
  const v = clamp(+vol || 0, 0, 2), P = clamp(+pitch || 1, 0.25, 4);
  const shot = k.gain(def.gain * v);
  const pan = k.pan(clamp((+x || 0) / 12.5, -1, 1) * 0.7);
  const send = k.gain(def.rev);
  shot.connect(pan); pan.connect(mix.sfx); pan.connect(send); send.connect(mix.sfxRev);
  const dur = def.fn(k, shot, t, P, v);
  return { dur, nodes: [shot, pan, send] };
}
