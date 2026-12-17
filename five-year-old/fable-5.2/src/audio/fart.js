// The fart engine.
//
// A fart is a relaxation oscillator: pressure builds, two soft lips are blown apart, a
// jet of air escapes, they slap shut again. So this works pulse by pulse, not by
// oscillator: every single flap draws its own period, strength and width, lets out its own
// little burst of turbulence, sometimes sticks, sometimes blows a bubble, and then rings
// the body resonances behind it. Slow flaps are heard one by one ("p..p.p"), fast ones
// fuse into a pitch.

import { TAU, clamp, curve, sat, addTone, addNoise, addBlip } from './dsp.js';

export const FART_SR = 32000;

const DEF = {
  t: 0, len: 0.4, amp: 1,
  f: [[0, 120], [1, 110]], // pitch contour in Hz over 0..1
  jit: 0.02,      // per-flap timing noise
  walk: 0.012,    // per-flap random-walk of pitch
  shim: 0.15,     // per-flap loudness noise
  sub: 0,         // every second flap weaker (period doubling, the "brraa" in a fart)
  oq: 0.5,        // how much of a cycle the lips are open
  skew: 0.68,     // slow opening, fast closing
  hard: 0.85,     // slap of the closing edge, 0 = flute-soft
  air: 0.3,       // turbulence gated by the opening
  leak: 0.01,     // air that escapes all the time
  wet: 0,         // bubbles + lumpy flow
  drop: 0,        // chance that a flap sticks shut
  wob: null,      // [rate Hz, pitch depth, loudness depth] lumpy random modulation
  flut: null,     // [rate Hz, depth] regular raspberry flutter
  vib: null,      // [rate Hz, depth]
  env: null,      // extra loudness curve
  atk: 0.008, rel: 0.04,
  plos: 0.5,      // the "p" / "b"
  form: [[260, 260, 3, 1], [620, 620, 4, 0.8], [1250, 1250, 5, 0.4]], // [from Hz, to Hz, Q, gain]
  dry: 0.25,
  wow: 0.4,       // the louder it blows, the wider the cheeks: resonances open and close
  rat: 0,         // a second loose fold rattling along
  ratio: 1.49,
  gate: 0.45,     // how much the sound is shut in again when the lips close: flappiness
  lp: 3200,
  drive: 1.5,
  seed: 1,
};

// flow and flow-derivative of one flap, tabulated for a given skew/hardness
const shapeCache = new Map();
const TN = 512;
function shape(skew, hard) {
  const key = Math.round(skew * 50) * 100 + Math.round(hard * 20);
  let s = shapeCache.get(key);
  if (s) return s;
  const flow = new Float32Array(TN + 2), d = new Float32Array(TN + 2);
  let mx = 0;
  for (let i = 0; i <= TN; i++) {
    const x = i / TN;
    if (x < skew) {
      const a = x / skew;
      flow[i] = 0.5 - 0.5 * Math.cos(Math.PI * a);
      d[i] = (0.5 * Math.PI * Math.sin(Math.PI * a)) / skew;
    } else {
      const b = (x - skew) / (1 - skew), w = 1 - skew;
      flow[i] = hard * Math.cos((Math.PI / 2) * b) + (1 - hard) * (0.5 + 0.5 * Math.cos(Math.PI * b));
      d[i] = (-(hard * (Math.PI / 2) * Math.sin((Math.PI / 2) * b)) - (1 - hard) * 0.5 * Math.PI * Math.sin(Math.PI * b)) / w;
    }
    mx = Math.max(mx, Math.abs(d[i]));
  }
  // rounded corner so the slap has no infinitely sharp edge
  for (let i = TN - 6; i <= TN; i++) d[i] *= (TN - i) / 6;
  for (let i = 0; i <= TN; i++) d[i] /= mx;
  s = { flow, d };
  if (shapeCache.size > 64) shapeCache.clear();
  shapeCache.set(key, s);
  return s;
}

const CHUNK = 8192; // a blow is computed in steps of this many samples (~0.25 s)

/** One blow (one burst of a fart), computable bit by bit so huge ones never stall a frame. */
class Blow {
  constructor(sr, part) {
    const p = (this.p = { ...DEF, ...part });
    this.sr = sr;
    this.N = Math.max(16, Math.floor(p.len * sr));
    this.M = this.N + Math.floor(0.04 * sr); // resonances ring on
    this.buf = new Float32Array(this.M);
    this.at = Math.max(0, Math.round(p.t * sr));
    this.i = 0;
    this.mixed = 0;
    this.gain = 0;
    this.rs = (p.seed | 0) || 1;
    for (let i = 0; i < 4; i++) this.rnd();
    this.fl = p.f.map(([u, hz]) => [u, Math.log(Math.max(6, hz))]);
    this.wob = p.wob || (p.wet ? [12, 0.22 * p.wet, 0.5 * p.wet] : null);
    // resonator coefficients and memories: [b0 a1 a2 y1 y2 gain] x 4
    this.F = new Float64Array(24);
    p.form.slice(0, 4).forEach((f, m) => { this.F[m * 6 + 5] = f[3] * 2.2; });
    this.S = { pos: 0, T: 1, inv: 1, A: 0, k: 0, walk: 0, oqI: 2, noiseA: 1, pos2: 0, T2: sr / (Math.exp(this.fl[0][1]) * p.ratio), B: 0.6, e: 0, de: 0, lk: 0.3, l1: 0, l2: 0, nl: 0, x1: 0, x2: 0, gt: 0, ns: this.rs ^ 0x5bd1e995, first: true };
    this.W = { a: 0, b: 0, la: 0, lb: 0, ph: 1, f: 0, e2: 0 };
  }
  rnd() { this.rs = (Math.imul(this.rs, 1664525) + 1013904223) | 0; return (this.rs >>> 0) * 2.3283064365e-10; }
  gau() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.15; }

  /** slow things, every 32 samples: envelope, flutter, brightness, moving resonances */
  control(i) {
    const { p, sr, N, S, W, wob, F } = this, u = Math.min(1, i / N), ti = i / sr, ii = i + 32;
    let t = blowEnv(p, ii / N, N / sr);
    W.e2 += t * t * 32;
    if (wob) {
      W.ph += (32 / sr) * wob[0];
      if (W.ph >= 1) { W.ph %= 1; W.a = W.b; W.b = this.rnd() * 2 - 1; W.la = W.lb; W.lb = this.rnd(); }
      const c = W.ph * W.ph * (3 - 2 * W.ph);
      W.f = (W.a + (W.b - W.a) * c) * wob[1];
      t *= 1 - (W.la + (W.lb - W.la) * c) * wob[2];
    }
    if (p.flut) t *= 1 - p.flut[1] * (0.5 + 0.5 * Math.sin(TAU * p.flut[0] * ti));
    S.de = (t - S.e) / 32;
    S.lk = 1 - Math.exp((-TAU * p.lp * (0.4 + 0.6 * Math.min(1, t))) / sr); // louder = brighter, as in brass
    if ((i & 127) === 0) {
      for (let m = 0; m < p.form.length; m++) {
        const fm = p.form[m];
        const hz = (fm[0] + (fm[1] - fm[0]) * u) * (1 + 0.04 * Math.sin(ti * (5 + 3 * m) + m) + W.f * 0.35 + (p.wow * (Math.min(1.2, t) - 0.75)) / (1 + 0.6 * m));
        const w = (TAU * clamp(hz, 40, sr * 0.42)) / sr, al = Math.sin(w) / (2 * fm[2]), a0 = 1 + al;
        F[m * 6] = al / a0; F[m * 6 + 1] = (-2 * Math.cos(w)) / a0; F[m * 6 + 2] = (1 - al) / a0;
      }
    }
  }

  /** the lips meet: decide what the next flap will be like */
  flap(i) {
    const { p, sr, N, S, W } = this, u = Math.min(1, i / N);
    S.walk = S.walk * 0.93 + this.gau() * p.walk;
    let hz = Math.exp(curve(this.fl, u)) * (1 + S.walk + W.f);
    if (p.vib) hz *= 1 + p.vib[1] * Math.sin((TAU * p.vib[0] * i) / sr);
    hz = clamp(hz, 8, 1600);
    // slow flaps are far less regular than fast ones
    const T = (sr / hz) * Math.max(0.35, 1 + this.gau() * (p.jit + (hz < 50 ? (50 - hz) * 0.006 : 0)));
    S.T = T; S.inv = 1 / T;
    let A = 1 + this.gau() * p.shim;
    if (S.k++ & 1) A *= 1 - p.sub;
    if (p.drop && this.rnd() < p.drop) A *= 0.08;
    A *= Math.min(1.35, Math.pow(150 / hz, 0.4)); // more flaps per second carry more energy; even that out
    S.A = A < 0.05 ? 0.05 : A;
    // once the flaps are slow, the lips stay open for a time rather than a fraction
    const oq = Math.min(p.oq * (1 + this.gau() * 0.12), (0.0085 * sr) / T);
    S.oqI = 1 / clamp(oq, 0.03, 0.97);
    S.noiseA = 0.6 + 0.8 * this.rnd();
    if (p.wet && i < N && this.rnd() < p.wet * Math.min(0.5, 26 / hz)) this.bubble(Math.floor(i + this.rnd() * T), 230 + 900 * this.rnd() * this.rnd(), 0.55 * p.wet * (0.35 + 0.65 * this.rnd()) * S.e);
  }

  /** wet: a short rising chirp */
  bubble(n0, f0, a) {
    const { buf, sr } = this, L = Math.min(this.M - n0, Math.floor((0.012 + 7 / f0) * sr));
    let ph = 0;
    for (let i = 0; i < L; i++) {
      const u = i / L;
      ph += (TAU * f0 * (1 + 0.9 * u * u)) / sr;
      buf[n0 + i] += Math.sin(ph) * a * Math.min(1, i / 40) * (1 - u) * (1 - u);
    }
  }

  /** the "p": lips bursting open */
  plosive() {
    const { buf, sr, p } = this, L = Math.min(this.M, Math.floor(0.045 * sr)), f0 = clamp(p.f[0][1], 70, 420);
    let ph = 0, n2 = 0;
    for (let i = 0; i < L; i++) {
      const u = i / L;
      ph += (TAU * f0 * (1.9 - 1.1 * u)) / sr;
      n2 += 0.22 * (this.rnd() * 2 - 1 - n2);
      buf[i] += p.plos * Math.min(1, i / 24) * (0.5 * Math.sin(ph) * (1 - u) * (1 - u) + n2 * Math.exp(-u * 9));
    }
  }

  /** compute samples up to `end` */
  run(end) {
    const { p, S, F, buf, M } = this, { flow, d } = shape(p.skew, p.hard);
    if (this.i === 0 && p.plos > 0) this.plosive();
    end = Math.min(end, M);
    const drive = p.drive, dry = p.dry, air = p.air * 1.6, leak = p.leak, rat = p.rat, four = p.form.length > 3, gate = p.gate, shut = 1 - gate, gk = Math.exp(-1 / (0.0022 * this.sr));
    let { e, de, l1, l2, lk, nl, x1, x2, gt, pos, T, inv, oqI, A, noiseA, pos2, T2, B, ns, first } = S;
    let a1 = F[3], a2 = F[4], b1 = F[9], b2 = F[10], c1 = F[15], c2 = F[16], d1 = F[21], d2 = F[22];
    let fa = F[0], ga = F[1], ha = F[2], fb = F[6], gb = F[7], hb = F[8], fc = F[12], gc = F[13], hc = F[14], fd = F[18], gd = F[19], hd = F[20];
    const Ga = F[5], Gb = F[11], Gc = F[17], Gd = F[23];
    for (let i = this.i; i < end; i++) {
      if ((i & 31) === 0) {
        S.e = e;
        this.control(i);
        de = S.de; lk = S.lk;
        if ((i & 127) === 0) { fa = F[0]; ga = F[1]; ha = F[2]; fb = F[6]; gb = F[7]; hb = F[8]; fc = F[12]; gc = F[13]; hc = F[14]; fd = F[18]; gd = F[19]; hd = F[20]; }
      }
      e += de;
      // the main fold
      if (pos >= T || first) {
        pos = first ? 0 : pos - T;
        first = false;
        S.e = e;
        this.flap(i);
        T = S.T; inv = S.inv; oqI = S.oqI; A = S.A; noiseA = S.noiseA;
      }
      let x = 0, open = 0;
      const xi = pos * inv * oqI;
      if (xi < 1) {
        const q = xi * TN, qi = q | 0, qf = q - qi;
        open = (flow[qi] + (flow[qi + 1] - flow[qi]) * qf) * A;
        x = (d[qi] + (d[qi + 1] - d[qi]) * qf) * A;
      }
      pos++;
      // a second, looser fold rattling along
      if (rat) {
        if (pos2 >= T2) {
          pos2 -= T2;
          T2 = (T / p.ratio) * (1 + this.gau() * (p.jit * 3 + 0.03));
          B = (0.3 + 0.9 * this.rnd()) * rat;
        }
        const y = (pos2 / T2) * 2.2;
        if (y < 1) { const qi = (y * TN) | 0; x += d[qi] * B; open += flow[qi] * 0.5 * B; }
        pos2++;
      }
      // turbulence through the gap
      ns = (Math.imul(ns, 1664525) + 1013904223) | 0;
      const nz = ns * 4.656612873e-10;
      nl += 0.55 * (nz - nl);
      x = (x + (nz - nl * 0.6) * (open * air * noiseA + leak)) * e;
      // body resonances
      const dx = x - x2;
      const va = fa * dx - ga * a1 - ha * a2; a2 = a1; a1 = va;
      const vb = fb * dx - gb * b1 - hb * b2; b2 = b1; b1 = vb;
      const vc = fc * dx - gc * c1 - hc * c2; c2 = c1; c1 = vc;
      let y = x * dry + va * Ga + vb * Gb + vc * Gc;
      if (four) { const vd = fd * dx - gd * d1 - hd * d2; d2 = d1; d1 = vd; y += vd * Gd; }
      x2 = x1; x1 = x;
      gt *= gk;
      const wide = open > 0.5 ? 1 : open * 2;
      if (wide > gt) gt += 0.25 * (wide - gt);
      y *= shut + gate * gt;
      l1 += lk * (y - l1);
      l2 += lk * (l1 - l2);
      const z = l2 * drive;
      if (z > 3) buf[i] += 1;
      else if (z < -3) buf[i] -= 1;
      else { const q = z * z; buf[i] += (z * (27 + q)) / (27 + 9 * q); }
    }
    F[3] = a1; F[4] = a2; F[9] = b1; F[10] = b2; F[15] = c1; F[16] = c2; F[21] = d1; F[22] = d2;
    Object.assign(S, { e, de, l1, l2, lk, nl, x1, x2, gt, pos, T, inv, oqI, A, noiseA, pos2, T2, B, ns, first });
    this.i = end;
  }

  /** add everything before absolute sample `end` to out */
  mixTo(out, end) {
    const want = Math.min(this.M, end - this.at);
    if (want <= this.mixed) return;
    while (this.i < want) {
      this.run(this.i + CHUNK);
      if (!this.gain) this.calibrate();
    }
    const { buf, gain, at } = this, n = Math.min(want, out.length - at);
    for (let i = this.mixed; i < n; i++) out[at + i] += buf[i] * gain;
    this.mixed = want;
    if (want >= this.M) this.buf = null;
  }

  /** scale so that `amp` means loudness whatever the timbre: body energy against envelope energy */
  calibrate() {
    const { buf, p } = this, n = Math.min(this.i, this.N), hk = 1 - Math.exp((-TAU * 150) / this.sr);
    let en = 0, hy = 0;
    for (let i = 0; i < n; i++) { hy += hk * (buf[i] - hy); const h = buf[i] - 0.85 * hy; en += h * h; }
    this.gain = (p.amp * BODY * Math.sqrt(this.W.e2 + 1)) / (Math.sqrt(en) + 0.02);
  }
}

const BODY = 0.2; // loudness of a blow with amp 1

/** envelope of a blow at u=0..1 */
function blowEnv(p, u, len) {
  if (u >= 1) return 0;
  const t = u * len, atk = p.atk ?? DEF.atk, rel = Math.max(0.0003, p.rel ?? DEF.rel), left = len - t;
  let e = t < atk ? t / atk : 1;
  if (left < rel) { const r = left / rel; e *= r * (2 - r); }
  return p.env ? e * curve(p.env, u) : e;
}

/** For animation: how hard it is blowing (0..1) at time t, dips and surges included. */
export function tootLevel(plan, t) {
  let v = 0;
  for (const q of plan.parts) {
    if (q.k || t < q.t || t >= q.t + q.len) continue;
    v = Math.max(v, Math.min(1, q.amp * blowEnv(q, (t - q.t) / q.len, q.len)));
  }
  return v;
}

/** Predict the loudest 100 ms of a plan without rendering it, so playback can start at once. */
function predict(plan, dur) {
  const H = 0.01, n = Math.ceil(dur / H) + 12, e = new Float32Array(n);
  for (const q of plan.parts) {
    const a = Math.max(0, Math.floor(q.t / H)), b = Math.min(n, Math.ceil((q.t + q.len) / H));
    for (let i = a; i < b; i++) {
      const t = Math.max(0, (i + 0.5) * H - q.t), u = Math.min(0.999, t / q.len);
      let v;
      if (!q.k) v = q.amp * BODY * blowEnv(q, u, q.len);
      else if (q.k === 'tone') v = q.amp * 0.72 * Math.exp(-(q.dec || 5) * t);
      else if (q.k === 'blip') v = q.amp * 0.6 * Math.exp(-(q.dec || 5) * u) * (1 - u);
      else { const f = curve(q.f, u); v = q.amp * 0.9 * Math.sqrt((Math.PI * Math.min(f, q.lp || 9e9)) / 32000) * curve(q.env || [[0, 0.5], [1, 0.5]], u) * Math.min(1, f / 220) * (1 - (q.flut || 0) * 0.5); }
      e[i] += v * v;
    }
  }
  let acc = 0, best = 0;
  for (let i = 0; i < n; i++) { acc += e[i]; if (i >= 10) acc -= e[i - 10]; if (acc > best) best = acc; }
  return Math.sqrt(best / 10) + 1e-4;
}

const ADD = { tone: addTone, puff: addNoise, blip: addBlip };
const TAIL = 0.06;

/**
 * A planned toot being rendered from left to right. upTo(sec) returns the finished samples
 * so far; out is valid for [0, done).
 */
export class TootRender {
  constructor(plan, sr = FART_SR) {
    let end = plan.dur;
    for (const q of plan.parts) end = Math.max(end, q.t + q.len);
    this.sr = sr;
    this.length = Math.ceil((end + TAIL) * sr);
    this.out = new Float32Array(this.length);
    this.todo = [...plan.parts].sort((a, b) => a.t - b.t);
    this.live = [];
    this.done = 0;
    this.gain = plan.level / predict(plan, end);
    this.hx = 0; this.hy = 0; this.lo = 0; this.ms = 0; this.sq = 1;
    this.roof = plan.level * 1.12;
    /** rough cost in blow-seconds, to decide whether to slice */
    this.cost = plan.parts.reduce((a, q) => a + q.len * (q.k ? 0.4 * (q.h ? q.h.length : 1) : 1), 0);
  }
  upTo(sec) {
    const { out, sr } = this, end = Math.min(this.length, Math.ceil(sec * sr)), from = this.done;
    if (end <= from) return out;
    while (this.todo.length && this.todo[0].t * sr < end) {
      const q = this.todo.shift();
      if (q.k) ADD[q.k](out, sr, q); else this.live.push(new Blow(sr, q));
    }
    for (const b of this.live) b.mixTo(out, end);
    this.live = this.live.filter((b) => b.buf);
    // DC/infrasound filter, level, soft ceiling
    const k = Math.exp((-TAU * 30) / sr), g = this.gain, ceil = 0.9, knee = 0.52, room = ceil - knee;
    let { hx, hy, lo, ms, sq } = this;
    const lk = 1 - Math.exp((-TAU * 150) / sr), mk = 1 - Math.exp(-1 / (0.05 * sr)), roof2 = this.roof * this.roof;
    const fi = Math.ceil(0.0008 * sr), fo = Math.ceil(0.015 * sr), len = this.length;
    for (let i = from; i < end; i++) {
      hy = out[i] - hx + k * hy; hx = out[i];
      let x = hy * g;
      // a swell may not outgrow the planned loudness by more than a whisker
      lo += lk * (x - lo);
      const h = x - 0.85 * lo;
      ms += mk * (h * h - ms);
      if ((i & 63) === 0) sq += 0.12 * ((ms > roof2 ? Math.sqrt(roof2 / ms) : 1) - sq);
      x *= sq;
      if (x > knee) x = knee + room * sat((x - knee) / room);
      else if (x < -knee) x = -knee + room * sat((x + knee) / room);
      if (i < fi) x *= i / fi;
      else if (i > len - fo) x *= (len - i) / fo;
      out[i] = x;
    }
    Object.assign(this, { hx, hy, lo, ms, sq });
    this.done = end;
    return out;
  }
  get finished() { return this.done >= this.length; }
}

/** Render a whole plan (see toots.js) to a mono Float32Array at `sr`. Pure and deterministic. */
export function renderToot(plan, sr = FART_SR) { return new TootRender(plan, sr).upTo(1e9); }
