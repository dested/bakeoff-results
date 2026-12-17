'use strict';

export const SR = 44100;
export const TWO_PI = Math.PI * 2;

export function rngFrom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mtof(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiFromName(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error('bad note name: ' + name);
  let v = NOTE_INDEX[m[1]];
  if (m[2] === '#') v += 1;
  if (m[2] === 'b') v -= 1;
  return v + 12 * (parseInt(m[3], 10) + 1);
}

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function dbToLin(db) {
  return Math.pow(10, db / 20);
}

export class Biquad {
  constructor() {
    this.b0 = 1;
    this.b1 = 0;
    this.b2 = 0;
    this.a1 = 0;
    this.a2 = 0;
    this.x1 = 0;
    this.x2 = 0;
    this.y1 = 0;
    this.y2 = 0;
  }

  _coeffs(b0, b1, b2, a0, a1, a2) {
    const inv = 1 / a0;
    this.b0 = b0 * inv;
    this.b1 = b1 * inv;
    this.b2 = b2 * inv;
    this.a1 = a1 * inv;
    this.a2 = a2 * inv;
  }

  _core(fc, q) {
    const sr = SR;
    const f = clamp(fc, 8, sr * 0.47);
    const w0 = (TWO_PI * f) / sr;
    const cw = Math.cos(w0);
    const sw = Math.sin(w0);
    const al = sw / (2 * clamp(q, 0.05, 40));
    return { cw, sw, al };
  }

  lp(fc, q) {
    const { cw, sw, al } = this._core(fc, q);
    this._coeffs((1 - cw) / 2, 1 - cw, (1 - cw) / 2, 1 + al, -2 * cw, 1 - al);
  }

  hp(fc, q) {
    const { cw, sw, al } = this._core(fc, q);
    this._coeffs((1 + cw) / 2, -(1 + cw), (1 + cw) / 2, 1 + al, -2 * cw, 1 - al);
  }

  bp(fc, q) {
    const { cw, sw, al } = this._core(fc, q);
    this._coeffs(al, 0, -al, 1 + al, -2 * cw, 1 - al);
  }

  notch(fc, q) {
    const { cw } = this._core(fc, q);
    this._coeffs(1, -2 * cw, 1, 1, -2 * cw, 1);
  }

  peak(fc, q, gainDb) {
    const { cw, al } = this._core(fc, q);
    const A = dbToLin(gainDb);
    this._coeffs(1 + al * A, -2 * cw, 1 - al * A, 1 + al / A, -2 * cw, 1 - al / A);
  }

  lowShelf(fc, q, gainDb) {
    const { cw, al } = this._core(fc, q);
    const A = dbToLin(gainDb);
    const s = 2 * Math.sqrt(A) * al;
    this._coeffs(
      A * (A + 1 - (A - 1) * cw + s),
      2 * A * (A - 1 - (A + 1) * cw),
      A * (A + 1 - (A - 1) * cw - s),
      A + 1 + (A - 1) * cw + s,
      -2 * ((A - 1) + (A + 1) * cw),
      A + 1 + (A - 1) * cw - s
    );
  }

  highShelf(fc, q, gainDb) {
    const { cw, al } = this._core(fc, q);
    const A = dbToLin(gainDb);
    const s = 2 * Math.sqrt(A) * al;
    this._coeffs(
      A * (A + 1 + (A - 1) * cw + s),
      -2 * A * (A - 1 + (A + 1) * cw),
      A * (A + 1 + (A - 1) * cw - s),
      A + 1 - (A - 1) * cw + s,
      2 * ((A - 1) - (A + 1) * cw),
      A + 1 - (A - 1) * cw - s
    );
  }

  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

const tableCache = new Map();

function harmonicsFor(kind, n, duty) {
  if (kind === 'saw') return 1 / n;
  if (kind === 'square') return n % 2 === 1 ? 1 / n : 0;
  if (kind === 'tri') {
    if (n % 2 === 0) return 0;
    const k = (n - 1) >> 1;
    return (k % 2 === 0 ? 1 : -1) / (n * n);
  }
  if (kind === 'pulse') return (2 / (n * Math.PI)) * Math.sin(Math.PI * n * duty);
  throw new Error('unknown wave kind ' + kind);
}

export function wavetable(kind, freq, duty) {
  const key = kind + '|' + freq.toFixed(3) + '|' + (duty || 0.5);
  const hit = tableCache.get(key);
  if (hit) return hit;
  const len = 4096;
  const data = new Float32Array(len);
  const nyq = SR / 2;
  let h = Math.floor((0.42 * nyq) / freq);
  if (h > 72) h = 72;
  if (h < 1) h = 1;
  let peak = 0;
  for (let i = 0; i < len; i++) {
    const ph = i / len;
    let s = 0;
    for (let n = 1; n <= h; n++) {
      const a = harmonicsFor(kind, n, duty || 0.5);
      if (a !== 0) s += a * Math.sin(TWO_PI * n * ph);
    }
    data[i] = s;
    const abs = Math.abs(s);
    if (abs > peak) peak = abs;
  }
  const norm = peak > 0 ? 1 / peak : 1;
  for (let i = 0; i < len; i++) data[i] *= norm;
  const tbl = { data, len };
  tableCache.set(key, tbl);
  return tbl;
}

export function readTable(tbl, phase) {
  const { data, len } = tbl;
  let x = phase * len;
  let i0 = Math.floor(x);
  const f = x - i0;
  i0 = ((i0 % len) + len) % len;
  const im2 = (i0 + len - 2) % len;
  const im1 = (i0 + len - 1) % len;
  const i1 = (i0 + 1) % len;
  const i2 = (i0 + 2) % len;
  const p0 = data[im2];
  const p1 = data[i0];
  const p2 = data[i1];
  const p3 = data[i2];
  return (
    p1 +
    0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
  );
}

export class Osc {
  constructor(kind, freq, duty, phase) {
    this.tbl = wavetable(kind, freq, duty);
    this.phase = phase || 0;
    this.inc = freq / SR;
  }

  next() {
    this.phase += this.inc;
    if (this.phase >= 1) this.phase -= Math.floor(this.phase);
    return readTable(this.tbl, this.phase);
  }
}

export class OnePole {
  constructor(a) {
    this.a = a;
    this.s = 0;
  }
  run(x) {
    this.s = this.a * this.s + (1 - this.a) * x;
    return this.s;
  }
}

export class Comb {
  constructor(delay, fb, dampHz) {
    const len = Math.max(2, Math.round(delay));
    this.buf = new Float32Array(len);
    this.len = len;
    this.i = 0;
    this.fb = fb;
    this.a = Math.exp((-TWO_PI * dampHz) / SR);
    this.lp = 0;
  }
  run(x) {
    const d = this.buf[this.i];
    const lp = this.a * this.lp + (1 - this.a) * d;
    this.lp = lp;
    const y = x + this.fb * lp;
    this.buf[this.i] = y;
    this.i = this.i + 1 === this.len ? 0 : this.i + 1;
    return y;
  }
}

export class AllPass {
  constructor(delay, g) {
    const len = Math.max(2, Math.round(delay));
    this.buf = new Float32Array(len);
    this.len = len;
    this.i = 0;
    this.g = g;
    this.ys = 0;
  }
  run(x) {
    const d = this.buf[this.i];
    this.buf[this.i] = x;
    this.i = this.i + 1 === this.len ? 0 : this.i + 1;
    const y = -this.g * x + d + this.g * this.ys;
    this.ys = y;
    return y;
  }
}

export class DelayLine {
  constructor(delaySamples) {
    const len = Math.max(1, Math.round(delaySamples));
    this.buf = new Float32Array(len);
    this.len = len;
    this.i = 0;
  }
  read() {
    return this.buf[this.i];
  }
  write(v) {
    this.buf[this.i] = v;
    this.i = this.i + 1 === this.len ? 0 : this.i + 1;
  }
}

export class PingPongDelay {
  constructor(timeSec, fb, dampHz, mix) {
    this.dL = new DelayLine(timeSec * SR);
    this.dR = new DelayLine(timeSec * SR);
    this.fL = new Biquad();
    this.fL.lp(dampHz, 0.7);
    this.fR = new Biquad();
    this.fR.lp(dampHz, 0.7);
    this.fb = fb;
    this.mix = mix;
  }
  run(x) {
    const yL = x + this.fb * this.fL.run(this.dR.read());
    const yR = x + this.fb * this.fR.run(this.dL.read());
    this.dL.write(yL);
    this.dR.write(yR);
    return [yL * this.mix, yR * this.mix];
  }
}

export class Reverb {
  constructor(combs, aps, predelaySamples, wet) {
    this.combs = combs.map((c) => new Comb(c[0], c[1], c[2]));
    this.aps = aps.map((a) => new AllPass(a[0], a[1]));
    this.preLen = Math.max(1, Math.round(predelaySamples));
    this.preBuf = new Float32Array(this.preLen);
    this.preI = 0;
    this.wet = wet;
    this.norm = 1 / this.combs.length;
  }
  run(x) {
    const d = this.preBuf[this.preI];
    this.preBuf[this.preI] = x;
    this.preI = this.preI + 1 === this.preLen ? 0 : this.preI + 1;
    let acc = 0;
    for (let i = 0; i < this.combs.length; i++) acc += this.combs[i].run(d);
    let y = acc * this.norm;
    for (let i = 0; i < this.aps.length; i++) y = this.aps[i].run(y);
    return y * this.wet;
  }
}

export function reverbCalib(combs, aps, predelaySamples, refSec) {
  const rv = new Reverb(combs, aps, predelaySamples, 1);
  const rng = rngFrom(0x5eed1234);
  const n = Math.round(refSec * SR);
  let e = 0;
  for (let i = 0; i < n; i++) {
    const x = rng() * 2 - 1;
    const y = rv.run(x);
    e += y * y;
  }
  return Math.sqrt(e / n);
}

export function softClip(x, knee) {
  const t = knee;
  const ax = Math.abs(x);
  if (ax <= t) return x;
  const over = ax - t;
  const comp = t + (1 - t) * Math.tanh(over / (1 - t));
  return x < 0 ? -comp : comp;
}

export function tanhDrive(x, drive) {
  return Math.tanh(x * drive);
}

export function envAdsr(t, a, d, s, r, dur) {
  if (a > 0 && t < a) {
    const u = t / a;
    return 0.5 - 0.5 * Math.cos(Math.PI * u);
  }
  if (d > 0 && t < a + d) {
    const u = (t - a) / d;
    return s + (1 - s) * Math.exp(-5 * u);
  }
  if (t < dur) return s;
  const u = clamp((t - dur) / r, 0, 1);
  const rel = 1 - u;
  return s * rel * rel;
}

export function envPerc(t, attack, decay) {
  if (attack > 0 && t < attack) {
    const u = t / attack;
    return 0.5 - 0.5 * Math.cos(Math.PI * u);
  }
  return Math.exp(-(t - attack) / decay);
}

export function envLinear(t, dur) {
  return clamp(t / dur, 0, 1);
}

export function noiseBurst(rng, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng() * 2 - 1;
  return out;
}