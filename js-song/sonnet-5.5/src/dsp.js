// Signal-processing primitives. Everything is computed here; nothing is loaded.
'use strict';

const SR = 44100;
const TAU = Math.PI * 2;

/** Seeded PRNG (mulberry32). Returns a function giving values in [0, 1). */
function rng(seed) {
  let a = seed >>> 0;
  const f = function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.bi = () => f() * 2 - 1;
  f.gauss = () => {
    // Clamped to 2.5 sigma so a "human" never lands wildly late.
    const u = Math.max(1e-9, f());
    const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * f());
    return Math.max(-2.5, Math.min(2.5, g));
  };
  return f;
}

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const db = (d) => Math.pow(10, d / 20);
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

const stereo = (n) => ({ L: new Float32Array(n), R: new Float32Array(n) });

/** Add a mono sample with constant-power panning (-1 left .. +1 right). */
function panGains(p) {
  const a = ((clamp(p, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2];
}

/** Band-limiting residual for naive saw/pulse waves. */
function blep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}
const saw = (ph, dt) => 2 * ph - 1 - blep(ph, dt);
function pulse(ph, dt, w) {
  let ph2 = ph + 1 - w;
  if (ph2 >= 1) ph2 -= 1;
  // Difference of two saws: a band-limited pulse with no DC offset.
  return saw(ph2, dt) - saw(ph, dt);
}

/** Zero-delay-feedback state-variable filter (stable under fast modulation). */
class SVF {
  constructor(fc = 1000, q = 0.707) {
    this.ic1 = 0;
    this.ic2 = 0;
    this.lp = 0;
    this.bp = 0;
    this.hp = 0;
    this.set(fc, q);
  }
  set(fc, q = this.q) {
    this.q = q;
    const g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.45)) / SR);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }
  tick(v0) {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2;
    this.bp = v1 * this.k; // unity gain at the centre frequency
    this.hp = v0 - this.k * v1 - v2;
    return v2;
  }
}

/** RBJ-cookbook biquad. */
class Biquad {
  constructor(type, fc, q = 0.707, gainDb = 0) {
    const w = (TAU * fc) / SR;
    const cw = Math.cos(w);
    const sw = Math.sin(w);
    const al = sw / (2 * q);
    const A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') {
      b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0;
      a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    } else if (type === 'hp') {
      b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0;
      a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al;
    } else if (type === 'peak') {
      b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A;
      a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A;
    } else {
      const s = 2 * Math.sqrt(A) * al;
      const d = type === 'lowshelf' ? 1 : -1;
      b0 = A * (A + 1 - d * (A - 1) * cw + s);
      b1 = 2 * d * A * (A - 1 - d * (A + 1) * cw);
      b2 = A * (A + 1 - d * (A - 1) * cw - s);
      a0 = A + 1 + d * (A - 1) * cw + s;
      a1 = -2 * d * (A - 1 + d * (A + 1) * cw);
      a2 = A + 1 + d * (A - 1) * cw - s;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
    this.z1 = 0; this.z2 = 0;
  }
  tick(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

/** Run a list of biquad specs over a stereo buffer in place. */
function eq(buf, specs) {
  for (const ch of [buf.L, buf.R]) {
    for (const s of specs) {
      const f = new Biquad(...s);
      for (let i = 0; i < ch.length; i++) ch[i] = f.tick(ch[i]);
    }
  }
  return buf;
}

/** Fractional-delay ring buffer. */
class Delay {
  constructor(maxSamples) {
    this.n = Math.ceil(maxSamples) + 4;
    this.b = new Float64Array(this.n);
    this.w = 0;
  }
  push(x) {
    this.b[this.w] = x;
    if (++this.w >= this.n) this.w = 0;
  }
  /** Read d samples behind the most recent push (d = 1 is the last value). */
  read(d) {
    let r = this.w - d;
    if (r < 0) r += this.n;
    const i = r | 0;
    const f = r - i;
    const a = this.b[i];
    if (f === 0) return a;
    return a + (this.b[i + 1 === this.n ? 0 : i + 1] - a) * f;
  }
}

/** Dattorro's plate reverb (1997), delay lengths rescaled from 29761 Hz. */
function plate(input, { decay = 0.6, damp = 0.35, predelay = 0.02, bandwidth = 0.75 } = {}) {
  const k = SR / 29761;
  const len = (x) => Math.round(x * k);
  const n = input.L.length;
  const out = stereo(n);
  const pre = new Delay(SR * 0.2);
  const inAp = [[142, 0.75], [107, 0.75], [379, 0.625], [277, 0.625]].map(([l, g]) => ({ d: new Delay(len(l)), l: len(l), g }));
  const mkAp = (l, g) => ({ d: new Delay(len(l) + 64), l: len(l), g });
  const mkD = (l) => ({ d: new Delay(len(l) + 8), l: len(l) });
  const A = { mod: mkAp(672, -0.7), d1: mkD(4453), ap: mkAp(1800, 0.5), d2: mkD(3720), lp: 0 };
  const B = { mod: mkAp(908, -0.7), d1: mkD(4217), ap: mkAp(2656, 0.5), d2: mkD(3163), lp: 0 };
  const allpass = (ap, x, l = ap.l) => {
    const z = ap.d.read(l);
    const v = x - ap.g * z;
    ap.d.push(v);
    return z + ap.g * v;
  };
  const pd = Math.max(1, Math.round(predelay * SR));
  let bw = 0;
  let endA = 0;
  let endB = 0;
  const T = [266, 2974, 1913, 1996, 1990, 187, 1066, 353, 3627, 1228, 2673, 2111, 335, 121].map(len);
  for (let i = 0; i < n; i++) {
    pre.push((input.L[i] + input.R[i]) * 0.5);
    bw += bandwidth * (pre.read(pd) - bw);
    let x = bw;
    for (const ap of inAp) x = allpass(ap, x);
    const lfoA = Math.sin((TAU * 0.93 * i) / SR) * 12;
    const lfoB = Math.sin((TAU * 1.07 * i) / SR + 1.7) * 12;
    const half = (T, inp, lfo) => {
      let y = allpass(T.mod, inp, T.mod.l + lfo);
      const z = T.d1.d.read(T.d1.l);
      T.d1.d.push(y);
      T.lp += (1 - damp) * (z - T.lp);
      y = allpass(T.ap, T.lp * decay);
      const e = T.d2.d.read(T.d2.l);
      T.d2.d.push(y);
      return e * decay;
    };
    const na = half(A, x + endB, lfoA);
    const nb = half(B, x + endA, lfoB);
    endA = na;
    endB = nb;
    out.L[i] = 0.6 * (B.d1.d.read(T[0]) + B.d1.d.read(T[1]) - B.ap.d.read(T[2]) + B.d2.d.read(T[3]) - A.d1.d.read(T[4]) - A.ap.d.read(T[5]) - A.d2.d.read(T[6]));
    out.R[i] = 0.6 * (A.d1.d.read(T[7]) + A.d1.d.read(T[8]) - A.ap.d.read(T[9]) + A.d2.d.read(T[10]) - B.d1.d.read(T[11]) - B.ap.d.read(T[12]) - B.d2.d.read(T[13]));
  }
  return out;
}

/** Tempo-synced ping-pong echo with filtered feedback. Returns the wet signal only. */
function pingPong(input, time, feedback = 0.35, lpHz = 3800, hpHz = 350) {
  const n = input.L.length;
  const out = stereo(n);
  const d = Math.round(time * SR);
  const a = new Delay(d + 4);
  const b = new Delay(d + 4);
  const lp = [new SVF(lpHz, 0.6), new SVF(lpHz, 0.6)];
  const hp = [new SVF(hpHz, 0.6), new SVF(hpHz, 0.6)];
  for (let i = 0; i < n; i++) {
    const za = a.read(d);
    const zb = b.read(d);
    lp[0].tick(za); hp[0].tick(lp[0].lp);
    lp[1].tick(zb); hp[1].tick(lp[1].lp);
    a.push((input.L[i] + input.R[i]) * 0.5 + hp[1].hp * feedback);
    b.push(hp[0].hp * feedback);
    out.L[i] = za;
    out.R[i] = zb;
  }
  return out;
}

/** Modulated multi-tap chorus / string ensemble, in place. */
function chorus(buf, { depth = 0.0025, base = 0.011, rate = 0.6, mix = 0.5, voices = 2 } = {}) {
  const n = buf.L.length;
  for (const [ci, ch] of [buf.L, buf.R].entries()) {
    const d = new Delay((base + depth * 2) * SR + 8);
    const comp = 1 / Math.sqrt(voices);
    for (let i = 0; i < n; i++) {
      const x = ch[i];
      d.push(x);
      let w = 0;
      for (let v = 0; v < voices; v++) {
        const ph = v / voices + ci * 0.25;
        const m = Math.sin(TAU * ((rate * (1 + v * 0.13) * i) / SR + ph)) + 0.25 * Math.sin(TAU * ((rate * 7.3 * i) / SR + ph * 3));
        w += d.read((base + depth * m) * SR);
      }
      ch[i] = x * (1 - mix * 0.5) + w * comp * mix;
    }
  }
  return buf;
}

/** Mix src into dst with a gain. */
function addInto(dst, src, g = 1) {
  for (let i = 0; i < dst.L.length; i++) {
    dst.L[i] += src.L[i] * g;
    dst.R[i] += src.R[i] * g;
  }
  return dst;
}

module.exports = { SR, TAU, rng, mtof, db, clamp, stereo, panGains, saw, pulse, SVF, Biquad, eq, Delay, plate, pingPong, chorus, addInto };
