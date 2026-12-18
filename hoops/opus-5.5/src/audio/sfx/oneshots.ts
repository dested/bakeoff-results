// Pre-rendered one-shot sound effects. Every generator returns a mono Float32Array at `sr`.
// Physical-ish models: resonator banks excited by contact pulses/noise bursts, swept noise,
// band-limited oscillators, Karplus-Strong, waveshaping.

import {
  Rng, TAU, Svf, Biquad, OnePole, mk, modes, burst, pulse, combine, thump, sweptNoise, envAD, envBell,
  blep, karplus, highpass, lowpass, softClip, peakOf, scale, midiHz, mixInto, fsin, ftanh,
} from './dsp';

export type Gen = (sr: number, r: Rng, variant: number) => Float32Array;
type Mode = readonly [number, number, number];

const S = (sr: number, t: number) => Math.round(sr * t);
const norm = (b: Float32Array, p = 0.9) => { const pk = peakOf(b); return pk > 0 ? scale(b, p / pk) : b; };

/** piecewise-linear interpolation of [x, y] points at x */
function pw(pts: ReadonlyArray<readonly [number, number]>, x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  }
  return pts[pts.length - 1][1];
}

/** steel ring bending-mode ratios n(n²-1)/sqrt(n²+1), n = 2.. normalised to n=2 */
const RING = [2, 3, 4, 5, 6, 7, 8].map(n => n * (n * n - 1) / Math.sqrt(n * n + 1) / 2.683);

/** short metallic click resonators reused for rattles */
function rattle(out: Float32Array, sr: number, r: Rng, at: number, count: number, span: number, amp: number, fLo: number, fHi: number, rate = 0) {
  let t = 0;
  for (let k = 0; k < count; k++) {
    t = rate ? t + (1 / rate) * r.range(0.7, 1.3) : Math.pow(r.next(), 1.4) * span;
    if (t > span) break;
    const decay = Math.exp(-t / (span * 0.45));
    const e = burst(sr, r, 0.0015, 0.0003);
    modes(out, sr, e, at + S(sr, t), [
      [r.range(fLo, fHi), r.range(0.01, 0.03), amp * decay * r.range(0.4, 1)],
      [r.range(fLo, fHi) * 1.7, r.range(0.008, 0.02), amp * 0.6 * decay * r.range(0.3, 1)],
    ]);
  }
}

// ---------------------------------------------------------------- ball / court

function bounceGen(loose: boolean): Gen {
  return (sr, r) => {
    const out = mk(sr, loose ? 0.8 : 0.36);
    // floor + ball body thump
    thump(out, sr, 0, r.range(150, 185), r.range(64, 80), 0.011, loose ? 0.045 : 0.055, 1.0, 0.0006);
    // contact: rubber ball on hardwood (soft pulse + a little noise)
    const exc = combine(pulse(sr, r.range(0.0016, 0.0024)), burst(sr, r, 0.004, 0.0006), 0.12);
    modes(out, sr, exc, 0, [
      [r.range(195, 235), 0.08, 0.5],
      [r.range(370, 440), 0.05, 0.55],
      [r.range(610, 720), 0.035, 0.35],
      [r.range(980, 1150), 0.025, 0.22],
      [r.range(1500, 1800), 0.016, 0.14],
    ]);
    // ball cavity ping (a loose ball rings much longer)
    const pf = r.range(880, 990);
    const pe = burst(sr, r, 0.003, 0.0005);
    modes(out, sr, pe, 0, [
      [pf, loose ? 0.5 : 0.12, loose ? 0.34 : 0.13],
      [pf * 1.006, loose ? 0.45 : 0.1, loose ? 0.12 : 0.04],
      [pf * 1.59, loose ? 0.22 : 0.06, loose ? 0.12 : 0.05],
      [pf * 2.13, loose ? 0.1 : 0.035, 0.04],
      // leather slap
      [r.range(2600, 3400), 0.012, 0.1], [r.range(4200, 5200), 0.008, 0.05],
    ]);
    return out;
  };
}

function swishGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.62);
  const p1 = r.range(0.055, 0.075);
  // nylon whoosh: ball pushes through (hump 1), net snaps back (hump 2)
  sweptNoise(out, sr, r, 0, out.length, t => 2600 + 3800 * envBell(p1, 0.05, 0.1)(t), 0.9,
    t => envBell(p1, 0.028, 0.08)(t) + 0.5 * envBell(p1 + 0.13, 0.05, 0.13)(t), 0.85);
  sweptNoise(out, sr, r, 0, out.length, () => 6000, 0.7, envBell(p1 + 0.02, 0.035, 0.16), 0.4, 'hp');
  // cords brushing: many tiny resonant ticks
  const e = new Float32Array(S(sr, 0.0012));
  for (let k = 0; k < 150; k++) {
    const t = 0.02 + Math.pow(r.next(), 1.7) * 0.42;
    for (let i = 0; i < e.length; i++) e[i] = r.bi() * (1 - i / e.length) * 0.35;
    const d = Math.exp(-Math.max(0, t - p1) / 0.12);
    modes(out, sr, e, S(sr, t), [[r.range(2500, 8000), r.range(0.004, 0.014), r.range(0.03, 0.09) * d]]);
  }
  highpass(out, sr, 900);
  return out;
}

function netRustleGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 1.0);
  sweptNoise(out, sr, r, 0, out.length, t => 3200 + 1500 * Math.exp(-t / 0.2), 0.8, t => envAD(0.03, 0.18)(t), 0.35);
  const e = new Float32Array(S(sr, 0.0015));
  for (let k = 0; k < 200; k++) {
    const t = Math.pow(r.next(), 1.5) * 0.75;
    for (let i = 0; i < e.length; i++) e[i] = r.bi() * (1 - i / e.length) * 0.35;
    modes(out, sr, e, S(sr, t), [[r.range(1800, 6500), r.range(0.005, 0.02), r.range(0.02, 0.08) * Math.exp(-t / 0.25)]]);
  }
  highpass(out, sr, 700);
  return out;
}

/** rim clank. hard = more energy in high modes, longer ring + breakaway spring rattle. */
function rimGen(hard: boolean): Gen {
  return (sr, r) => {
    const out = mk(sr, hard ? 1.4 : 1.0);
    const base = r.range(158, 176);
    const exc = combine(pulse(sr, hard ? 0.0006 : 0.0011), burst(sr, r, 0.003, hard ? 0.0005 : 0.0004), hard ? 0.5 : 0.25);
    const list: Mode[] = [];
    const amps = hard ? [0.25, 0.6, 0.65, 0.55, 0.45, 0.32, 0.22] : [0.25, 0.65, 0.55, 0.4, 0.26, 0.15, 0.08];
    RING.forEach((rt, i) => {
      const f = base * rt * r.range(0.99, 1.01);
      const t60 = (hard ? 1.2 : 0.75) * Math.pow(0.8, i);
      list.push([f, t60, amps[i]]);
      list.push([f * r.range(1.003, 1.008), t60 * 0.9, amps[i] * 0.6]); // split degenerate pair -> beating
    });
    modes(out, sr, exc, 0, list);
    // ball: soft thump + cavity ping
    thump(out, sr, 0, 200, 120, 0.01, 0.035, hard ? 0.5 : 0.4);
    modes(out, sr, exc, 0, [[r.range(900, 990), 0.08, 0.12], [r.range(110, 135), 0.1, 0.35]]);
    if (hard) {
      // breakaway spring: twangy KS string + a rattle of the bracket
      karplus(out, sr, r, S(sr, 0.004), r.range(88, 104), 0.5, 0.12, 0.85);
      rattle(out, sr, r, S(sr, 0.01), 12, 0.35, 0.22, 2200, 3600, 32);
    }
    return out;
  };
}

function backboardGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.9);
  const f11 = r.range(58, 72);
  const ratios = [1, 1.76, 3.04, 3.23, 4.0, 4.82, 5.27, 6.96, 8.2, 9.6, 11.4, 13.5, 17.2, 22.5];
  const exc = combine(pulse(sr, 0.0022), burst(sr, r, 0.004, 0.0006), 0.35);
  modes(out, sr, exc, 0, ratios.map((k, i) => [f11 * k * r.range(0.98, 1.02), 0.35 * Math.pow(0.85, i) + 0.03, 0.55 * Math.pow(0.88, i)] as Mode));
  thump(out, sr, 0, 170, 90, 0.01, 0.04, 0.7);
  // leather on acrylic "pak"
  sweptNoise(out, sr, r, 0, S(sr, 0.05), () => 2200, 0.8, envAD(0.0005, 0.007), 0.5);
  // frame / bracket rattle
  rattle(out, sr, r, S(sr, 0.006), 14, 0.3, 0.12, 1700, 3200);
  // shaking frame low ring
  modes(out, sr, exc, 0, [[r.range(38, 46), 0.4, 0.35]]);
  return out;
}

function dunkSlamGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 2.9);
  const n = out.length;
  // 1) rim yank: hard strike on the ring
  const base = r.range(150, 165);
  const exc = combine(pulse(sr, 0.0007), burst(sr, r, 0.003, 0.0006), 0.6);
  const rl: Mode[] = [];
  RING.forEach((rt, i) => {
    const f = base * rt * r.range(0.99, 1.01), t60 = 1.3 * Math.pow(0.8, i), a = [0.3, 0.7, 0.7, 0.6, 0.45, 0.32, 0.22][i] * 0.8;
    rl.push([f, t60, a], [f * 1.006, t60 * 0.9, a * 0.6]);
  });
  modes(out, sr, exc, 0, rl);
  // 2) rim bends + springs back: wobbly low "doing"
  {
    let ph = 0, e1 = 1, e2 = 1, e3 = 1;
    const k1 = Math.exp(-1 / (0.15 * sr)), k2 = Math.exp(-1 / (0.05 * sr)), k3 = Math.exp(-1 / (0.35 * sr));
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const f = 92 * (1 + 0.06 * e1 * fsin(11 * t)) * (1 + 0.15 * e2);
      ph += f / sr;
      out[i] += fsin(ph) * e3 * Math.min(1, t / 0.004) * 0.55;
      e1 *= k1; e2 *= k2; e3 *= k3;
    }
  }
  karplus(out, sr, r, S(sr, 0.003), 96, 0.7, 0.18, 0.9);
  rattle(out, sr, r, S(sr, 0.008), 26, 0.6, 0.25, 2000, 3800, 30);
  // 3) backboard shudder: low plate modes with a ~9 Hz wobble
  {
    const sh = new Float32Array(n);
    modes(sh, sr, pulse(sr, 0.003), 0, [[r.range(44, 50), 0.9, 0.8], [r.range(68, 74), 0.7, 0.6], [r.range(98, 108), 0.5, 0.45], [r.range(150, 165), 0.35, 0.3], [r.range(230, 250), 0.25, 0.2]]);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      out[i] += sh[i] * (1 - 0.55 * (0.5 + 0.5 * fsin(9 * t + 0.25)) * Math.exp(-t / 0.6)) * 1.3;
    }
  }
  // 4) boom: big kick with a crack on top
  {
    const boom = new Float32Array(n);
    thump(boom, sr, 0, 150, 38, 0.03, 0.32, 1.0, 0.001);
    softClip(boom, 2.2);
    mixInto(out, boom, 0, 1.0);
    sweptNoise(out, sr, r, 0, S(sr, 0.12), t => 3000 - 18000 * t, 0.6, envAD(0.0008, 0.025), 0.8, 'lp');
  }
  // 5) bass drop: falling sub with a little grit for small speakers
  {
    let ph = 0;
    for (let i = S(sr, 0.03); i < n; i++) {
      const t = i / sr - 0.03;
      const f = 30 + 70 * Math.exp(-t / 0.35);
      ph += f / sr; if (ph > 1) ph -= 1;
      const env = Math.min(1, t / 0.02) * Math.exp(-t / 0.7);
      out[i] += ftanh(fsin(ph) * 2.5) * 0.55 * env;
    }
  }
  // 6) net snap + rustle
  sweptNoise(out, sr, r, S(sr, 0.01), S(sr, 0.5), t => 3500 + 3000 * Math.exp(-t / 0.08), 0.8, envAD(0.006, 0.09), 0.35);
  const e = new Float32Array(S(sr, 0.0012));
  for (let k = 0; k < 120; k++) {
    const t = 0.01 + Math.pow(r.next(), 1.8) * 0.6;
    for (let i = 0; i < e.length; i++) e[i] = r.bi() * (1 - i / e.length) * 0.35;
    modes(out, sr, e, S(sr, t), [[r.range(2500, 7500), r.range(0.004, 0.015), r.range(0.03, 0.1) * Math.exp(-t / 0.2)]]);
  }
  norm(out, 1);
  softClip(out, 1.6);
  return out;
}

// ---------------------------------------------------------------- bodies

const SQUEAKS: ReadonlyArray<{ d: number; f: ReadonlyArray<readonly [number, number]>; dbl?: boolean; chat?: boolean; noisy?: boolean }> = [
  { d: 0.15, f: [[0, 950], [0.35, 1500], [1, 1150]] },
  { d: 0.085, f: [[0, 1250], [1, 2300]] },
  { d: 0.22, f: [[0, 1650], [0.45, 1900], [0.55, 1700], [1, 1350]], dbl: true },
  { d: 0.12, f: [[0, 2100], [1, 1350]] },
  { d: 0.26, f: [[0, 1100], [0.3, 1350], [0.6, 1200], [1, 1480]], chat: true },
  { d: 0.11, f: [[0, 820], [1, 1060]], noisy: true },
  { d: 0.18, f: [[0, 1400], [0.2, 2400], [1, 2000]] },
];

function squeakGen(sr: number, r: Rng, v: number): Float32Array {
  const p = SQUEAKS[v % SQUEAKS.length];
  const d = p.d * r.range(0.85, 1.15), fm = r.range(0.9, 1.12);
  const out = mk(sr, d + 0.03);
  const N = S(sr, d);
  const res1 = new Svf().set(sr, r.range(2500, 3300), 3), res2 = new Svf().set(sr, r.range(4300, 5400), 4);
  let ph = 0, walk = 0, am = 1, amT = 1;
  for (let i = 0; i < N; i++) {
    const t = i / sr, x = t / d;
    walk += (r.bi() * 0.6 - walk) * 0.004;
    const f = pw(p.f, x) * fm * (1 + walk * 0.04);
    if ((i & 127) === 0) amT = 0.65 + 0.35 * r.next();
    am += (amT - am) * 0.01; // rough stick-slip amplitude
    let env = Math.min(1, t / 0.006) * Math.min(1, (d - t) / 0.025) * am;
    if (p.chat) env *= 0.55 + 0.45 * Math.max(0, fsin(38 * t));
    if (p.dbl) env *= x < 0.4 ? 1 : x < 0.52 ? Math.max(0.03, 1 - (x - 0.4) * 20) : Math.min(1, (x - 0.52) * 20);
    ph += f / sr; if (ph > 1) ph -= 1;
    const s = fsin(ph) + 0.45 * fsin(2 * ph) + 0.25 * fsin(3 * ph) + 0.12 * fsin(4 * ph);
    const y = s * 0.6 + r.bi() * (p.noisy ? 0.45 : 0.1);
    out[i] = (y + res1.tick(y) * 0.8 + res2.tick(y) * 0.35) * env;
  }
  highpass(out, sr, 500);
  return out;
}

function jumpGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.45);
  thump(out, sr, 0, 125, 70, 0.01, 0.03, 0.45);
  sweptNoise(out, sr, r, 0, S(sr, 0.08), () => r.range(1800, 2600), 1.3, envAD(0.004, 0.02), 0.35);
  sweptNoise(out, sr, r, S(sr, 0.015), S(sr, 0.42), t => 320 + 1900 * Math.min(1, t / 0.3), 0.8, envBell(0.11, 0.07, 0.12), 0.6);
  sweptNoise(out, sr, r, S(sr, 0.015), S(sr, 0.42), () => 4000, 0.7, envBell(0.1, 0.06, 0.08), 0.12, 'hp');
  return out;
}

function landGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.55);
  thump(out, sr, 0, r.range(115, 135), r.range(48, 56), 0.015, 0.09, 1.0, 0.0015);
  sweptNoise(out, sr, r, 0, S(sr, 0.08), () => 550, 0.7, envAD(0.002, 0.02), 0.6, 'lp');
  const dt = S(sr, r.range(0.012, 0.03));
  for (const [at, g] of [[0, 1], [dt, 0.7]] as const) {
    const e = combine(pulse(sr, 0.0015), burst(sr, r, 0.004, 0.0007), 0.4);
    modes(out, sr, e, at, [
      [r.range(190, 230), 0.07, 0.35 * g], [r.range(300, 360), 0.05, 0.4 * g], [r.range(520, 600), 0.04, 0.3 * g],
      [r.range(850, 1000), 0.03, 0.18 * g], [r.range(1800, 2600), 0.012, 0.2 * g], [r.range(3200, 4200), 0.008, 0.1 * g],
    ]);
  }
  return out;
}

function passGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.36);
  const spin = r.range(26, 40), pk = r.range(0.11, 0.14);
  const e = envBell(pk, 0.07, 0.09);
  sweptNoise(out, sr, r, 0, out.length, t => 650 + 2000 * envBell(pk, 0.08, 0.07)(t), 1.5,
    t => e(t) * (0.75 + 0.25 * Math.sin(TAU * spin * t)), 1.0);
  sweptNoise(out, sr, r, 0, out.length, () => 900, 0.6, e, 0.5, 'lp');
  return out;
}

/** leather slap into hands (also used for steal/block flavours) */
function slapInto(out: Float32Array, sr: number, r: Rng, at: number, bright: number, amp: number) {
  for (const [dt, g] of [[0, 1], [S(sr, r.range(0.002, 0.006)), 0.55]] as const) {
    const e = combine(burst(sr, r, 0.006, 0.0009 / bright), pulse(sr, 0.0012 / bright), 0.6);
    modes(out, sr, e, at + dt, [
      [r.range(300, 380), 0.05, 0.45 * g * amp], [r.range(700, 850), 0.035, 0.45 * g * amp],
      [r.range(1300, 1600), 0.025, 0.35 * g * amp], [r.range(2300, 2900), 0.018, 0.25 * g * amp * bright],
      [r.range(3800, 4600), 0.01, 0.14 * g * amp * bright],
    ]);
  }
  sweptNoise(out, sr, r, at, S(sr, 0.05), () => 1800 * bright, 0.7, envAD(0.0005, 0.007), 0.7 * amp);
  thump(out, sr, at, 175, 110, 0.008, 0.03, 0.55 * amp);
  modes(out, sr, burst(sr, r, 0.002, 0.0004), at, [[r.range(900, 990), 0.07, 0.07 * amp]]);
}

function catchGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.25);
  slapInto(out, sr, r, 0, 1, 1);
  return out;
}

function stealGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.42);
  sweptNoise(out, sr, r, 0, S(sr, 0.14), t => 1100 + 3500 * (t / 0.11), 1.2, envBell(0.075, 0.045, 0.02), 0.55);
  slapInto(out, sr, r, S(sr, 0.088), 1.35, 0.9);
  return out;
}

function shoveGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.6);
  thump(out, sr, 0, r.range(125, 140), 60, 0.015, 0.09, 1.0, 0.002);
  sweptNoise(out, sr, r, 0, S(sr, 0.09), () => 480, 0.7, envAD(0.002, 0.02), 0.8, 'lp');
  modes(out, sr, pulse(sr, 0.003), 0, [[r.range(230, 280), 0.06, 0.45], [r.range(500, 600), 0.04, 0.2]]);
  // jerseys / cloth
  const lf = (t: number) => 0.6 + 0.4 * Math.sin(TAU * 31 * t + 1);
  sweptNoise(out, sr, r, S(sr, 0.004), S(sr, 0.28), () => 2400, 0.8, t => envAD(0.01, 0.07)(t) * lf(t), 0.28);
  norm(out, 1); softClip(out, 1.5);
  return out;
}

function fallGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.9);
  const hits: Array<[number, number, number]> = [[0, 1, 0.8], [r.range(0.08, 0.11), 1, 1.0], [r.range(0.2, 0.25), 0.4, 0.5]];
  for (const [t, g, low] of hits) {
    const at = S(sr, t);
    thump(out, sr, at, 120 * (1.1 - low * 0.2), 52, 0.015, 0.1, g * low, 0.002);
    sweptNoise(out, sr, r, at, S(sr, 0.08), () => 600, 0.7, envAD(0.002, 0.02), 0.5 * g, 'lp');
    const e = combine(pulse(sr, 0.002), burst(sr, r, 0.004, 0.0008), 0.3);
    modes(out, sr, e, at, [[r.range(170, 200), 0.15, 0.4 * g], [r.range(250, 290), 0.12, 0.35 * g], [r.range(380, 430), 0.08, 0.3 * g],
      [r.range(620, 700), 0.05, 0.2 * g], [r.range(1400, 1700), 0.02, 0.12 * g]]);
  }
  // sliding on the floor
  sweptNoise(out, sr, r, S(sr, 0.1), S(sr, 0.45), () => 1100, 0.6, t => Math.min(1, t / 0.03) * Math.exp(-t / 0.12), 0.25);
  // a short shoe squeak while sliding
  const sq = squeakGen(sr, r, 5);
  mixInto(out, sq, S(sr, 0.12), 0.18);
  return out;
}

function blockGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.35);
  sweptNoise(out, sr, r, 0, S(sr, 0.04), () => 3000, 0.8, envAD(0.0003, 0.005), 1.0);
  const e = burst(sr, r, 0.003, 0.0004);
  modes(out, sr, e, 0, [
    [r.range(420, 480), 0.05, 0.35], [r.range(920, 1000), 0.14, 0.2], [r.range(920, 1000) * 1.59, 0.06, 0.08],
    [r.range(1500, 1700), 0.05, 0.2], [r.range(2300, 2600), 0.03, 0.3], [r.range(3400, 3900), 0.02, 0.25], [r.range(5000, 5600), 0.012, 0.15],
  ]);
  thump(out, sr, 0, 210, 120, 0.008, 0.035, 0.6);
  return out;
}

// ---------------------------------------------------------------- horns / whistle

/** band-limited saw voice sum with an envelope, added to out */
function saws(out: Float32Array, sr: number, at: number, len: number, freqs: number[], detuneCents: number, env: (t: number) => number, amp: number, scoop = 0, scoopT = 0.03) {
  const end = Math.min(out.length, at + len);
  const voices: number[] = [];
  for (const f of freqs) { voices.push(f * Math.pow(2, -detuneCents / 1200), f, f * Math.pow(2, detuneCents / 1200)); }
  const ph = voices.map((_, i) => (i * 0.37) % 1);
  const g = amp / voices.length;
  for (let i = at; i < end; i++) {
    const t = (i - at) / sr;
    const pm = scoop ? Math.pow(2, (scoop * Math.exp(-t / scoopT)) / 12) : 1;
    let s = 0;
    for (let k = 0; k < voices.length; k++) {
      const dt = voices[k] * pm / sr;
      let p = ph[k] + dt; if (p >= 1) p -= 1; ph[k] = p;
      s += 2 * p - 1 - blep(p, dt);
    }
    out[i] += s * g * env(t);
  }
}

function hornChord(sr: number, dur: number, freqs: number[], drive: number): Float32Array {
  const out = mk(sr, dur + 0.08);
  const env = (t: number) => Math.min(1, t / 0.012) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.05) : 1);
  saws(out, sr, 0, out.length, freqs, 6, env, 1, -1.2, 0.025);
  // rasp: slight AM at the lowest frequency's sub-octave
  for (let i = 0; i < out.length; i++) out[i] *= 0.82 + 0.18 * fsin(freqs[0] * 0.5 * i / sr);
  softClip(norm(out, 1), drive);
  new Biquad().peak(sr, 1100, 1.2, 7).run(out);
  new Biquad().peak(sr, 2500, 1.5, 4).run(out);
  new Biquad().lp(sr, 5200, 0.7).run(out);
  new Biquad().hp(sr, 110, 0.7).run(out);
  return out;
}

const buzzerGen: Gen = sr => hornChord(sr, 1.2, [196, 277.2, 311.1], 3.2);
const shotClockGen: Gen = sr => hornChord(sr, 0.32, [261.6, 370], 2.6);

function whistleGen(sr: number, r: Rng): Float32Array {
  const d = 0.45;
  const out = mk(sr, d + 0.05);
  const trill = r.range(38, 46), f0 = r.range(2950, 3250);
  const bn = new Svf().set(sr, f0, 6);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.015) * (t > d ? Math.max(0, 1 - (t - d) / 0.04) : 1);
    const tr = fsin(trill * t);
    const f = f0 * (1 + 0.04 * Math.exp(-t / 0.05)) + 170 * tr;
    ph += f / sr; if (ph > 1) ph -= 1;
    const tone = fsin(ph) + 0.12 * fsin(2 * ph) + 0.05 * fsin(3 * ph);
    out[i] = (tone * (0.8 + 0.2 * tr) + bn.tick(r.bi()) * 0.6 + r.bi() * 0.02) * env;
  }
  return out;
}

function airhornGen(sr: number): Float32Array {
  const out = mk(sr, 1.4);
  const blasts: Array<[number, number]> = [[0, 0.13], [0.2, 0.13], [0.4, 0.85]];
  for (const [t0, d] of blasts) {
    const env = (t: number) => Math.min(1, t / 0.008) * (t > d ? Math.max(0, 1 - (t - d) / 0.03) : 1);
    saws(out, sr, S(sr, t0), S(sr, d + 0.04), [466, 470.5, 233.5], 9, env, 1, -2, 0.03);
  }
  softClip(norm(out, 1), 4);
  new Biquad().peak(sr, 1300, 1, 6).run(out);
  new Biquad().peak(sr, 2900, 2, 5).run(out);
  new Biquad().lp(sr, 6500, 0.7).run(out);
  new Biquad().hp(sr, 180, 0.7).run(out);
  return out;
}

// ---------------------------------------------------------------- fire / power-ups

/** crackles: sparse tiny pops through resonators */
export function crackles(out: Float32Array, sr: number, r: Rng, at: number, len: number, rate: (t: number) => number, amp: number) {
  const e = new Float32Array(S(sr, 0.0012));
  let t = 0;
  const dur = len / sr;
  while (t < dur) {
    t += -Math.log(1 - r.next() * 0.999) / Math.max(1, rate(t));
    if (t >= dur) break;
    const big = r.next() < 0.08;
    for (let i = 0; i < e.length; i++) e[i] = r.bi() * (1 - i / e.length);
    const a = amp * Math.pow(r.next(), 2) * (big ? 2.5 : 1);
    modes(out, sr, e, at + S(sr, t), [[r.range(1200, 6500), r.range(0.003, big ? 0.03 : 0.012), a], [r.range(400, 1200), 0.01, big ? a * 0.6 : 0]]);
  }
}

/** brown-ish flame roar with flicker, added to out */
export function roar(out: Float32Array, sr: number, r: Rng, at: number, len: number, env: (t: number) => number, amp: number, cutoff = 700) {
  const lp = new Svf().set(sr, cutoff, 0.6);
  const lp2 = new OnePole().set(sr, cutoff * 2);
  let br = 0;
  const fl1 = r.range(5, 8), fl2 = r.range(9, 14), fl3 = r.range(2, 3.5);
  const end = Math.min(out.length, at + len);
  let e = 0;
  for (let i = at; i < end; i++) {
    const t = (i - at) / sr;
    if (((i - at) & 31) === 0) e = env(t) * (0.65 + 0.15 * Math.sin(TAU * fl1 * t) + 0.12 * Math.sin(TAU * fl2 * t + 2) + 0.08 * Math.sin(TAU * fl3 * t + 4));
    br = br * 0.985 + r.bi() * 0.15;
    lp.tick(br + r.bi() * 0.08);
    out[i] += lp2.tick(lp.lp) * e * amp * 3;
  }
}

function fireIgniteGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 2.6);
  const n = out.length;
  // ignition whoosh (filter opens)
  sweptNoise(out, sr, r, 0, n, t => (t < 0.32 ? 200 * Math.pow(25, t / 0.32) : 5000 * Math.exp(-(t - 0.32) / 0.5) + 900), 0.7,
    t => (t < 0.3 ? Math.pow(t / 0.3, 2) : Math.exp(-(t - 0.3) / 0.35)), 0.9, 'lp');
  // fwoomp
  thump(out, sr, S(sr, 0.22), 95, 38, 0.05, 0.3, 0.9, 0.01);
  // roar body
  roar(out, sr, r, S(sr, 0.18), n - S(sr, 0.18), t => Math.min(1, t / 0.12) * Math.exp(-t / 0.75), 0.9, 900);
  crackles(out, sr, r, S(sr, 0.25), n - S(sr, 0.25), t => 70 * Math.exp(-t / 0.6) + 10, 0.35);
  return out;
}

function fireShotGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 1.1);
  const n = out.length;
  const pk = 0.16;
  sweptNoise(out, sr, r, 0, n, t => 400 + 2400 * envBell(pk, 0.1, 0.2)(t), 0.75, envBell(pk, 0.09, 0.22), 1.0);
  roar(out, sr, r, 0, n, envBell(pk + 0.04, 0.1, 0.3), 0.8, 1100);
  crackles(out, sr, r, S(sr, 0.05), n - S(sr, 0.05), t => 90 * envBell(0.15, 0.1, 0.3)(t) + 5, 0.3);
  thump(out, sr, S(sr, 0.08), 80, 40, 0.05, 0.18, 0.5, 0.02);
  return out;
}

function turboGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.45);
  const n = out.length;
  sweptNoise(out, sr, r, 0, n, t => 500 * Math.pow(10, Math.min(1, t / 0.25)), 3, envBell(0.12, 0.08, 0.13), 0.7);
  // rising zap tone through a resonant sweep
  const tone = new Float32Array(n);
  saws(tone, sr, 0, n, [180], 15, envBell(0.13, 0.09, 0.12), 1, 0);
  // pitch rise by resampling-ish: simple approach: modulate with FM ring
  const f = new Svf();
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 31) === 0) f.set(sr, 300 * Math.pow(16, Math.min(1, t / 0.28)), 6);
    f.tick(tone[i]);
    out[i] += f.lp * 0.5 + f.bp * 0.2;
  }
  thump(out, sr, 0, 160, 90, 0.04, 0.06, 0.3, 0.01);
  return out;
}

function flashGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.14);
  for (const [t, g] of [[0, 1], [r.range(0.04, 0.055), 0.6]] as const) {
    const e = burst(sr, r, 0.0015, 0.0003);
    modes(out, sr, e, S(sr, t), [[r.range(2900, 3400), 0.012, 0.6 * g], [r.range(4800, 5600), 0.008, 0.45 * g], [r.range(8000, 9500), 0.005, 0.3 * g], [r.range(850, 1000), 0.02, 0.25 * g]]);
  }
  highpass(out, sr, 400);
  return out;
}

// ---------------------------------------------------------------- organ

/** Tonewheel-ish organ: drawbars + key click + leslie wobble. notes: [time, dur, midi[]] */
export function organNotes(sr: number, r: Rng, notes: ReadonlyArray<readonly [number, number, readonly number[]]>, total: number): Float32Array {
  const out = mk(sr, total);
  const ratio = [0.5, 1, 1.5, 2, 3, 4, 6, 8], level = [0.55, 1, 0.6, 0.65, 0.3, 0.4, 0.12, 0.18];
  const inc = new Float64Array(8), ph = new Float64Array(8);
  for (const [t0, d, ms] of notes) {
    for (const m of ms) {
      const f = midiHz(m);
      const at = S(sr, t0), len = S(sr, d + 0.04);
      const end = Math.min(out.length, at + len);
      let nb = 0;
      for (let k = 0; k < 8; k++) { if (f * ratio[k] < sr * 0.45) { inc[nb] = f * ratio[k] / sr; ph[nb] = 0; nb++; } }
      const kPerc = Math.exp(-1 / (0.12 * sr));
      let perc = 0.6;
      for (let i = at; i < end; i++) {
        const t = (i - at) / sr;
        const env = Math.min(1, t / 0.004) * (t > d ? Math.max(0, 1 - (t - d) / 0.04) : 1);
        let s = 0;
        for (let k = 0; k < nb; k++) { ph[k] += inc[k]; s += fsin(ph[k]) * level[k]; }
        s += fsin(ph[3]) * perc; perc *= kPerc; // percussion (2nd harmonic decaying)
        out[i] += s * env * 0.25;
      }
      // key click
      const kc = burst(sr, r, 0.004, 0.0008);
      mixInto(out, highpass(kc, sr, 1500), at, 0.25);
    }
  }
  // leslie wobble, then mild overdrive
  for (let i = 0; i < out.length; i++) out[i] *= 1 + 0.18 * fsin(6.3 * i / sr);
  softClip(norm(out, 1), 1.8);
  new Biquad().lp(sr, 6000, 0.7).run(out);
  return out;
}

function organGen(sr: number, r: Rng): Float32Array {
  const s = 0.085; // sixteenth
  // original "rally" call: chromatic blues climb, three punchy dyads, then a held bright chord
  const C = 60;
  const N: Array<[number, number, number[]]> = [
    [0 * s, s * 0.9, [C]], [1 * s, s * 0.9, [C + 4]], [2 * s, s * 0.9, [C + 5]], [3 * s, s * 0.9, [C + 6]],
    [4 * s, s * 0.9, [C + 7]], [5 * s, s * 0.9, [C + 9]],
    [6 * s, s * 1.5, [C + 10, C + 14]], [8 * s, s * 0.8, [C + 9, C + 12]],
    [10 * s, s * 1.5, [C + 10, C + 14]], [12 * s, s * 0.8, [C + 11, C + 14]],
    [14 * s, s * 9, [C + 7, C + 12, C + 16, C + 19]], [14 * s, s * 9, [C - 12]],
  ];
  return organNotes(sr, r, N, 24 * s + 0.2);
}

// ---------------------------------------------------------------- UI

/** simple square/triangle blip */
function blip(out: Float32Array, sr: number, at: number, f0: number, f1: number, d: number, amp: number, shape: 'sq' | 'tri' | 'sin', decay = 0) {
  const end = Math.min(out.length, at + S(sr, d + 0.01));
  let ph = 0;
  for (let i = at; i < end; i++) {
    const t = (i - at) / sr;
    const f = f0 + (f1 - f0) * Math.min(1, t / Math.max(0.001, d * 0.4));
    const dt = f / sr;
    ph += dt; if (ph >= 1) ph -= 1;
    let s: number;
    if (shape === 'sin') s = fsin(ph);
    else if (shape === 'tri') s = 1 - 4 * Math.abs(ph - 0.5);
    else { let p2 = ph + 0.5; if (p2 >= 1) p2 -= 1; s = (2 * ph - 1 - blep(ph, dt)) - (2 * p2 - 1 - blep(p2, dt)); s *= 0.5; }
    const env = Math.min(1, t / 0.002) * (decay ? Math.exp(-t / decay) : 1) * (t > d ? Math.max(0, 1 - (t - d) / 0.01) : 1);
    out[i] += s * env * amp;
  }
}

function menuMoveGen(sr: number): Float32Array {
  const out = mk(sr, 0.08);
  blip(out, sr, 0, 1320, 1480, 0.045, 0.6, 'tri', 0.03);
  blip(out, sr, 0, 2640, 2960, 0.03, 0.15, 'sq', 0.012);
  return out;
}
function menuSelectGen(sr: number): Float32Array {
  const out = mk(sr, 0.5);
  blip(out, sr, 0, midiHz(79), midiHz(79), 0.06, 0.5, 'sq', 0.06);
  blip(out, sr, S(sr, 0.06), midiHz(86), midiHz(86), 0.26, 0.5, 'sq', 0.1);
  blip(out, sr, S(sr, 0.06), midiHz(98), midiHz(98), 0.2, 0.18, 'tri', 0.08);
  // echo
  const echo = out.slice();
  mixInto(out, echo, S(sr, 0.09), 0.25);
  lowpass(out, sr, 9000);
  return out;
}
function menuBackGen(sr: number): Float32Array {
  const out = mk(sr, 0.22);
  blip(out, sr, 0, midiHz(76), midiHz(76), 0.06, 0.5, 'tri', 0.06);
  blip(out, sr, S(sr, 0.065), midiHz(69), midiHz(69), 0.12, 0.5, 'tri', 0.06);
  return out;
}
function scoreTickGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.06);
  blip(out, sr, 0, 2093, 2093, 0.025, 0.5, 'sin', 0.012);
  modes(out, sr, burst(sr, r, 0.001, 0.0002), 0, [[4200, 0.01, 0.3], [6300, 0.006, 0.2]]);
  return out;
}

/** text slams onto the screen: whoosh in, impact at ~0.11 s */
function whooshGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 0.95);
  const hit = 0.11, H = S(sr, hit);
  sweptNoise(out, sr, r, 0, H + S(sr, 0.02), t => 400 * Math.pow(9, t / hit), 1.2, t => Math.pow(Math.min(1, t / hit), 2.5), 0.8);
  thump(out, sr, H, 140, 42, 0.03, 0.18, 1.0, 0.001);
  sweptNoise(out, sr, r, H, S(sr, 0.5), t => 2500 * Math.exp(-t / 0.15) + 300, 0.7, envAD(0.001, 0.12), 0.5, 'lp');
  modes(out, sr, burst(sr, r, 0.002, 0.0004), H, [[2600, 0.02, 0.3], [4100, 0.015, 0.2]]);
  norm(out, 1); softClip(out, 1.4);
  return out;
}

function stingerGen(sr: number, r: Rng): Float32Array {
  const out = mk(sr, 1.5);
  const n = out.length;
  const rise = 0.22;
  const notes = [50, 57, 62, 66, 69]; // D major spread
  const tone = new Float32Array(n);
  const env = (t: number) => Math.min(1, t / 0.03) * (t < rise ? 0.6 + 0.4 * t / rise : Math.exp(-(t - rise) / 0.35));
  // pitch rises an octave into the hit
  const voices: number[] = [];
  for (const m of notes) for (const dc of [-10, 0, 10]) voices.push(midiHz(m) * Math.pow(2, dc / 1200));
  const ph = voices.map(() => r.next());
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const pm = t < rise ? Math.pow(2, -12 * Math.pow(1 - t / rise, 2) / 12) : 1;
    let s = 0;
    for (let k = 0; k < voices.length; k++) {
      const dt = voices[k] * pm / sr;
      let p = ph[k] + dt; if (p >= 1) p -= 1; ph[k] = p;
      s += 2 * p - 1 - blep(p, dt);
    }
    tone[i] = s / voices.length * env(t);
  }
  const f = new Svf();
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if ((i & 31) === 0) f.set(sr, t < rise ? 300 * Math.pow(25, t / rise) : 7500 * Math.exp(-(t - rise) / 0.4) + 1200, 1.4);
    f.tick(tone[i]);
    out[i] = f.lp * 2.2;
  }
  // noise riser + sub hit
  sweptNoise(out, sr, r, 0, S(sr, rise + 0.05), t => 1000 * Math.pow(8, t / rise), 1, t => Math.pow(t / rise, 2), 0.25, 'hp');
  thump(out, sr, S(sr, rise), 110, 45, 0.05, 0.2, 0.7, 0.003);
  return out;
}

// ---------------------------------------------------------------- registry

export interface OneShotDef { gen: Gen; variants: number }

export const ONESHOTS = {
  bounce: { gen: bounceGen(false), variants: 5 },
  bounceLoose: { gen: bounceGen(true), variants: 3 },
  swish: { gen: (sr, r) => swishGen(sr, r), variants: 3 },
  rim: { gen: rimGen(false), variants: 3 },
  rimHard: { gen: rimGen(true), variants: 2 },
  backboard: { gen: (sr, r) => backboardGen(sr, r), variants: 2 },
  dunkSlam: { gen: (sr, r) => dunkSlamGen(sr, r), variants: 1 },
  netRustle: { gen: (sr, r) => netRustleGen(sr, r), variants: 2 },
  squeak: { gen: squeakGen, variants: SQUEAKS.length },
  jump: { gen: (sr, r) => jumpGen(sr, r), variants: 2 },
  land: { gen: (sr, r) => landGen(sr, r), variants: 3 },
  pass: { gen: (sr, r) => passGen(sr, r), variants: 3 },
  catch: { gen: (sr, r) => catchGen(sr, r), variants: 3 },
  steal: { gen: (sr, r) => stealGen(sr, r), variants: 2 },
  shove: { gen: (sr, r) => shoveGen(sr, r), variants: 2 },
  fall: { gen: (sr, r) => fallGen(sr, r), variants: 2 },
  block: { gen: (sr, r) => blockGen(sr, r), variants: 2 },
  buzzer: { gen: buzzerGen, variants: 1 },
  shotClockBeep: { gen: shotClockGen, variants: 1 },
  whistle: { gen: (sr, r) => whistleGen(sr, r), variants: 1 },
  fireIgnite: { gen: (sr, r) => fireIgniteGen(sr, r), variants: 1 },
  fireShot: { gen: (sr, r) => fireShotGen(sr, r), variants: 2 },
  turbo: { gen: (sr, r) => turboGen(sr, r), variants: 2 },
  flash: { gen: (sr, r) => flashGen(sr, r), variants: 3 },
  airhorn: { gen: sr => airhornGen(sr), variants: 1 },
  organ: { gen: (sr, r) => organGen(sr, r), variants: 1 },
  menuMove: { gen: sr => menuMoveGen(sr), variants: 1 },
  menuSelect: { gen: sr => menuSelectGen(sr), variants: 1 },
  menuBack: { gen: sr => menuBackGen(sr), variants: 1 },
  scoreTick: { gen: (sr, r) => scoreTickGen(sr, r), variants: 1 },
  whoosh: { gen: (sr, r) => whooshGen(sr, r), variants: 1 },
  stinger: { gen: (sr, r) => stingerGen(sr, r), variants: 1 },
} satisfies Record<string, OneShotDef>;

export type SfxName = keyof typeof ONESHOTS;

