'use strict';

const SR = 44100;
const PI = Math.PI;
const TAU = 2 * Math.PI;

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function dbToLin(db) {
  return Math.pow(10, db / 20);
}

function linToDb(x) {
  return 20 * Math.log10(Math.max(x, 1e-12));
}

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Slightly smoother distribution in [-1,1] than plain uniform (sum of 2 uniforms)
function randBi(rng) {
  return rng() + rng() - 1;
}

function polyBlep(t, dt) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  } else if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

function sawSample(phase, dt) {
  return 2 * phase - 1 - polyBlep(phase, dt);
}

function pulseSample(phase, dt, pw) {
  let v = phase < pw ? 1 : -1;
  v += polyBlep(phase, dt);
  let t2 = phase - pw;
  if (t2 < 0) t2 += 1;
  v -= polyBlep(t2, dt);
  return v * 0.8;
}

function triSample(phase) {
  return 4 * Math.abs(phase - 0.5) - 1;
}

// ---------------------------------------------------------------------------
// RBJ biquads
// ---------------------------------------------------------------------------
class Biquad {
  constructor(type, freq, q = 0.70710678, gainDb = 0) {
    this.z1 = 0;
    this.z2 = 0;
    this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
    this.set(type, freq, q, gainDb);
  }
  set(type, freq, q = 0.70710678, gainDb = 0) {
    const f = clamp(freq, 10, SR * 0.47);
    const w0 = TAU * f / SR;
    const cw = Math.cos(w0);
    const sw = Math.sin(w0);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lp' || type === 'hp') {
      const alpha = sw / (2 * q);
      if (type === 'lp') {
        b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2;
      } else {
        b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2;
      }
      a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
    } else if (type === 'bp') {
      const alpha = sw / (2 * q);
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
    } else if (type === 'notch') {
      const alpha = sw / (2 * q);
      b0 = 1; b1 = -2 * cw; b2 = 1;
      a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha;
    } else if (type === 'peak') {
      const A = Math.pow(10, gainDb / 40);
      const alpha = sw / (2 * q);
      b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A;
    } else if (type === 'lowshelf' || type === 'highshelf') {
      const A = Math.pow(10, gainDb / 40);
      const S = 0.9;
      const alpha = sw / 2 * Math.sqrt((A + 1 / A) * (1 / S - 1) + 2);
      const c = 2 * Math.sqrt(A) * alpha;
      if (type === 'lowshelf') {
        b0 = A * ((A + 1) - (A - 1) * cw + c);
        b1 = 2 * A * ((A - 1) - (A + 1) * cw);
        b2 = A * ((A + 1) - (A - 1) * cw - c);
        a0 = (A + 1) + (A - 1) * cw + c;
        a1 = -2 * ((A - 1) + (A + 1) * cw);
        a2 = (A + 1) + (A - 1) * cw - c;
      } else {
        b0 = A * ((A + 1) + (A - 1) * cw + c);
        b1 = -2 * A * ((A - 1) + (A + 1) * cw);
        b2 = A * ((A + 1) + (A - 1) * cw - c);
        a0 = (A + 1) - (A - 1) * cw + c;
        a1 = 2 * ((A - 1) - (A + 1) * cw);
        a2 = (A + 1) - (A - 1) * cw - c;
      }
    } else {
      throw new Error('unknown biquad type ' + type);
    }
    const inv = 1 / a0;
    this.b0 = b0 * inv; this.b1 = b1 * inv; this.b2 = b2 * inv;
    this.a1 = a1 * inv; this.a2 = a2 * inv;
  }
  process(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
  processReplace(buf) {
    for (let i = 0; i < buf.length; i++) buf[i] = this.process(buf[i]);
    return buf;
  }
}

function bqApply(buf, type, freq, q, gainDb = 0) {
  const bq = new Biquad(type, freq, q, gainDb);
  return bq.processReplace(buf);
}

function bqApplyStereo(L, R, type, freq, q, gainDb = 0) {
  const bl = new Biquad(type, freq, q, gainDb);
  const br = new Biquad(type, freq, q, gainDb);
  for (let i = 0; i < L.length; i++) {
    L[i] = bl.process(L[i]);
    R[i] = br.process(R[i]);
  }
}

// ---------------------------------------------------------------------------
// Zero-delay-feedback state variable filter (Simper / Cytomic)
// ---------------------------------------------------------------------------
class SVF {
  constructor(fc = 1000, q = 0.7071) {
    this.ic1 = 0;
    this.ic2 = 0;
    this.set(fc, q);
  }
  set(fc, q) {
    const f = clamp(fc, 20, SR * 0.45);
    const g = Math.tan(PI * f / SR);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    this.k = k;
    this.a1 = a1;
    this.a2 = g * a1;
    this.a3 = g * this.a2;
  }
  // returns lowpass, leaves bandpass in this.bp
  lp(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.bp = v1;
    return v2;
  }
  // highpass
  hp(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.bp = v1;
    return x - this.k * v1 - v2;
  }
  // bandpass (output of v1)
  band(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.bp = v1;
    return v1;
  }
}

// ---------------------------------------------------------------------------
// FFT (radix-2, in-place)
// ---------------------------------------------------------------------------
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (inverse ? 2 : -2) * PI / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let j = 0; j < half; j++) {
        const a = i + j;
        const b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        const ur = re[a], ui = im[a];
        re[a] = ur + xr; im[a] = ui + xi;
        re[b] = ur - xr; im[b] = ui - xi;
        const nwr = wr * wlenR - wi * wlenI;
        wi = wr * wlenI + wi * wlenR;
        wr = nwr;
      }
    }
  }
  if (inverse) {
    const inv = 1 / n;
    for (let i = 0; i < n; i++) { re[i] *= inv; im[i] *= inv; }
  }
}

// Partitioned convolution of a stereo signal with two independent IRs.
// Packs L in the real part and R in the imag part of one complex FFT.
function convolveStereoIR(inL, inR, irL, irR, B = 32768) {
  const N = inL.length;
  const NF = 2 * B;
  const maxIr = Math.max(irL.length, irR.length);
  const P = Math.ceil(maxIr / B);

  const hLre = [], hLim = [], hRre = [], hRim = [];
  for (let p = 0; p < P; p++) {
    const lr = new Float64Array(NF), li = new Float64Array(NF);
    const rr = new Float64Array(NF), ri = new Float64Array(NF);
    for (let i = 0; i < B; i++) {
      const idx = p * B + i;
      if (idx < irL.length) lr[i] = irL[idx];
      if (idx < irR.length) rr[i] = irR[idx];
    }
    fft(lr, li, false);
    fft(rr, ri, false);
    hLre.push(lr); hLim.push(li); hRre.push(rr); hRim.push(ri);
  }

  const histRe = [], histIm = [];
  for (let p = 0; p < P; p++) {
    histRe.push(new Float64Array(NF));
    histIm.push(new Float64Array(NF));
  }
  const xr = new Float64Array(NF), xi = new Float64Array(NF);
  const yr = new Float64Array(NF), yi = new Float64Array(NF);
  const outL = new Float32Array(N);
  const outR = new Float32Array(N);
  const numBlocks = Math.ceil(N / B);

  for (let m = 0; m < numBlocks; m++) {
    const base = m * B;
    for (let i = 0; i < B; i++) {
      const idx = base + i;
      xr[i] = idx < N ? inL[idx] : 0;
      xi[i] = idx < N ? inR[idx] : 0;
    }
    xr.fill(0, B, NF); xi.fill(0, B, NF);
    fft(xr, xi, false);
    const slot = m % P;
    histRe[slot].set(xr);
    histIm[slot].set(xi);

    yr.fill(0); yi.fill(0);
    const maxP = Math.min(P - 1, m);
    for (let p = 0; p <= maxP; p++) {
      const hs = (m - p) % P;
      const Xre = histRe[hs], Xim = histIm[hs];
      const HLre = hLre[p], HLim = hLim[p], HRre = hRre[p], HRim = hRim[p];
      for (let k = 0; k < NF; k++) {
        const k2 = (NF - k) & (NF - 1);
        const a = Xre[k], b = Xim[k];
        const c = Xre[k2], d = Xim[k2];
        const Lre = 0.5 * (a + c), Lim = 0.5 * (b - d);
        const Rre = 0.5 * (b + d), Rim = 0.5 * (c - a);
        const Ar = Lre * HLre[k] - Lim * HLim[k];
        const Ai = Lre * HLim[k] + Lim * HLre[k];
        const Br = Rre * HRre[k] - Rim * HRim[k];
        const Bi = Rre * HRim[k] + Rim * HRre[k];
        yr[k] += Ar - Bi;
        yi[k] += Ai + Br;
      }
    }
    fft(yr, yi, true);
    for (let i = 0; i < B; i++) {
      const o1 = base + i;
      if (o1 < N) { outL[o1] += yr[i]; outR[o1] += yi[i]; }
      const o2 = o1 + B;
      if (o2 < N) { outL[o2] += yr[i + B]; outR[o2] += yi[i + B]; }
    }
  }
  return { L: outL, R: outR };
}

// ---------------------------------------------------------------------------
// Synthetic impulse responses
// ---------------------------------------------------------------------------
function normalizeIREnergy(L, R) {
  let eL = 0, eR = 0;
  for (let i = 0; i < L.length; i++) { eL += L[i] * L[i]; eR += R[i] * R[i]; }
  const gL = 1 / Math.sqrt(eL || 1), gR = 1 / Math.sqrt(eR || 1);
  for (let i = 0; i < L.length; i++) { L[i] *= gL; R[i] *= gR; }
  return { L, R };
}

// Smooth, dense hall/plate IR built from band-shaped decorrelated noise.
function makeNoiseIR(opts) {
  const {
    seed, seconds, predelay = 0.02,
    tauLow, tauMid, tauHigh,
    hp = 160, lp = 8500,
    lowFrac = 0.4, midFrac = 0.45, highFrac = 0.15,
    attack = 0.012, earlyLevel = 0.35, decayShape = 1.0,
  } = opts;
  const len = Math.round(seconds * SR);
  const pre = Math.round(predelay * SR);
  const outL = new Float32Array(len), outR = new Float32Array(len);
  for (let ch = 0; ch < 2; ch++) {
    const rng = mulberry32(seed + ch * 7919);
    const out = ch === 0 ? outL : outR;
    // band filters
    const lowLp = new Biquad('lp', 550, 0.707);
    const midHp = new Biquad('hp', 550, 0.707);
    const midLp = new Biquad('lp', 3800, 0.707);
    const highHp = new Biquad('hp', 3800, 0.707);
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / SR;
      const n = rng() * 2 - 1;
      const low = lowLp.process(n);
      const mid = midLp.process(midHp.process(n));
      const high = highHp.process(n);
      const dLow = Math.exp(-Math.pow(t / tauLow, decayShape));
      const dMid = Math.exp(-Math.pow(t / tauMid, decayShape));
      const dHigh = Math.exp(-Math.pow(t / tauHigh, decayShape));
      const att = 1 - Math.exp(-t / attack);
      out[i] = att * (lowFrac * low * dLow + midFrac * mid * dMid + highFrac * high * dHigh);
    }
    if (earlyLevel > 0) {
      // sparse early reflections in the first 110 ms
      const rngE = mulberry32(seed + 991 + ch * 3571);
      const nTaps = 11;
      for (let k = 0; k < nTaps; k++) {
        const d = (0.012 + 0.095 * Math.pow(k / (nTaps - 1), 1.35) + rngE() * 0.006) * SR;
        const gi = Math.round(pre + d);
        if (gi < len - 10) {
          const g = earlyLevel * (0.5 + 0.5 * rngE()) * Math.exp(-k * 0.22) * (rngE() < 0.5 ? -1 : 1);
          // tiny two-sample smear
          out[gi] += g * 0.7;
          out[gi + 1] += g * 0.3;
        }
      }
    }
    // tone shaping
    bqApply(out, 'hp', hp, 0.707);
    bqApply(out, 'lp', lp, 0.707);
    // fade out the very end smoothly
    const fadeN = Math.min(2000, len >> 3);
    for (let i = 0; i < fadeN; i++) {
      const w = 0.5 - 0.5 * Math.cos(PI * i / fadeN);
      out[len - 1 - i] *= w;
    }
  }
  return normalizeIREnergy(outL, outR);
}

function makeGatedIR(seed) {
  const seconds = 0.34;
  const len = Math.round(seconds * SR);
  const pre = Math.round(0.006 * SR);
  const outL = new Float32Array(len), outR = new Float32Array(len);
  const gateStart = 0.215 * SR, gateEnd = 0.305 * SR;
  for (let ch = 0; ch < 2; ch++) {
    const rng = mulberry32(seed + ch * 4441);
    const out = ch === 0 ? outL : outR;
    const hp = new Biquad('hp', 200, 0.7);
    const lp = new Biquad('lp', 6200, 0.7);
    const peak = new Biquad('peak', 1300, 1.0, 3.0);
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / SR;
      const n = rng() * 2 - 1;
      let v = peak.process(lp.process(hp.process(n)));
      const att = 1 - Math.exp(-t / 0.006);
      let env = att * (0.32 + 0.68 * Math.exp(-t / 0.16));
      if (i > gateStart) {
        const g = clamp((i - gateStart) / (gateEnd - gateStart), 0, 1);
        env *= 0.5 + 0.5 * Math.cos(PI * g);
      }
      if (i > gateEnd) env = 0;
      out[i] = v * env;
    }
    // big early slaps
    const rngE = mulberry32(seed + 73 + ch * 17);
    for (let k = 0; k < 7; k++) {
      const gi = pre + Math.round((0.004 + k * 0.008 + rngE() * 0.004) * SR);
      if (gi < len) out[gi] += (rngE() * 2 - 1) * 0.5 * Math.exp(-k * 0.3);
    }
    // short fade at end
    for (let i = len - 300; i < len; i++) {
      if (i >= 0) out[i] *= clamp((len - i) / 300, 0, 1);
    }
  }
  return normalizeIREnergy(outL, outR);
}

// ---------------------------------------------------------------------------
// Stereo ping-pong delay
// ---------------------------------------------------------------------------
function pingPongDelay(input, delaySamples, feedback = 0.42, lpHz = 3600, hpHz = 220, wetOutL = null, wetOutR = null) {
  const N = input.length;
  const outL = wetOutL || new Float32Array(N);
  const outR = wetOutR || new Float32Array(N);
  const bufL = new Float32Array(delaySamples);
  const bufR = new Float32Array(delaySamples);
  const D = delaySamples;
  let idx = 0;
  const aLp = 1 - Math.exp(-TAU * lpHz / SR);
  const aHp = 1 - Math.exp(-TAU * hpHz / SR);
  let lpL = 0, hpL = 0, lpR = 0, hpR = 0;
  const filt = (x, st) => {
    // one-pole lowpass then one-pole highpass
    st.lp += aLp * (x - st.lp);
    st.hp += aHp * (st.lp - st.hp);
    return st.lp - st.hp;
  };
  const stL = { lp: 0, hp: 0 }, stR = { lp: 0, hp: 0 };
  for (let n = 0; n < N; n++) {
    const outLEcho = bufL[idx];
    const outREcho = bufR[idx];
    const x = input[n];
    // first echo left, second right...
    bufL[idx] = x + feedback * filt(outREcho, stR);
    bufR[idx] = filt(outLEcho, stL);
    outL[n] = outLEcho;
    outR[n] = outREcho;
    idx++;
    if (idx >= D) idx = 0;
  }
  return { L: outL, R: outR };
}

// ---------------------------------------------------------------------------
// Stereo chorus (modulated delay)
// ---------------------------------------------------------------------------
function chorus(L, R, opts = {}) {
  const {
    baseMs = 16, depthMs = 2.6, rate1 = 0.33, rate2 = 0.27,
    mix = 0.45, phase = 0,
  } = opts;
  const N = L.length;
  const maxD = Math.ceil((baseMs * 1.4 + depthMs + 4) * 0.001 * SR);
  const bufL = new Float32Array(maxD), bufR = new Float32Array(maxD);
  const outL = new Float32Array(N), outR = new Float32Array(N);
  let w = 0;
  const base = baseMs * 0.001 * SR, depth = depthMs * 0.001 * SR;
  const p0 = TAU * rate1 / SR, p1 = TAU * rate2 / SR;
  for (let n = 0; n < N; n++) {
    bufL[w] = L[n];
    bufR[w] = R[n];
    const l0 = Math.sin(p0 * n + phase);
    const l1 = Math.sin(p1 * n + phase * 1.7 + 1.1);
    const r0 = Math.sin(p0 * n + phase + 2.1);
    const r1 = Math.sin(p1 * n + phase + 4.3);
    const dl0 = base + depth * l0, dr0 = base + depth * r0;
    const dl1 = base * 1.37 + depth * l1, dr1 = base * 1.37 + depth * r1;
    let il0 = w - dl0; if (il0 < 0) il0 += maxD;
    const il0i = Math.floor(il0), il0f = il0 - il0i, il0j = il0i + 1 >= maxD ? 0 : il0i + 1;
    const vl0 = bufL[il0i] * (1 - il0f) + bufL[il0j] * il0f;
    let il1 = w - dl1; if (il1 < 0) il1 += maxD;
    const il1i = Math.floor(il1), il1f = il1 - il1i, il1j = il1i + 1 >= maxD ? 0 : il1i + 1;
    const vl1 = bufL[il1i] * (1 - il1f) + bufL[il1j] * il1f;
    let ir0 = w - dr0; if (ir0 < 0) ir0 += maxD;
    const ir0i = Math.floor(ir0), ir0f = ir0 - ir0i, ir0j = ir0i + 1 >= maxD ? 0 : ir0i + 1;
    const vr0 = bufR[ir0i] * (1 - ir0f) + bufR[ir0j] * ir0f;
    let ir1 = w - dr1; if (ir1 < 0) ir1 += maxD;
    const ir1i = Math.floor(ir1), ir1f = ir1 - ir1i, ir1j = ir1i + 1 >= maxD ? 0 : ir1i + 1;
    const vr1 = bufR[ir1i] * (1 - ir1f) + bufR[ir1j] * ir1f;
    const wetL = 0.5 * (vl0 + vl1);
    const wetR = 0.5 * (vr0 + vr1);
    outL[n] = L[n] * (1 - mix * 0.35) + wetL * mix;
    outR[n] = R[n] * (1 - mix * 0.35) + wetR * mix;
    w++;
    if (w >= maxD) w = 0;
  }
  return { L: outL, R: outR };
}

// ---------------------------------------------------------------------------
// Sliding-window minimum (monotonic deque), window [n, n+W-1]
// ---------------------------------------------------------------------------
function slidingMinForward(arr, W) {
  const N = arr.length;
  const out = new Float32Array(N);
  const dq = new Int32Array(N);
  let head = 0, tail = 0;
  let next = 0; // next index to push
  for (let n = 0; n < N; n++) {
    const target = Math.min(N - 1, n + W - 1);
    while (next <= target) {
      const v = arr[next];
      while (tail > head && arr[dq[tail - 1]] >= v) tail--;
      dq[tail++] = next;
      next++;
    }
    while (dq[head] < n) head++;
    out[n] = arr[dq[head]];
  }
  return out;
}

// Look-ahead stereo-linked peak limiter. ceiling linear.
function limiter(L, R, ceiling, lookMs = 5, releaseMs = 140) {
  const N = L.length;
  const ceil = ceiling;
  const req = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const a = Math.abs(L[n]), b = Math.abs(R[n]);
    const pk = a > b ? a : b;
    req[n] = pk > ceil ? ceil / pk : 1;
  }
  const W = Math.max(1, Math.round(lookMs * 0.001 * SR));
  const gmin = slidingMinForward(req, W);
  // moving average of past W values of gmin
  const h = new Float32Array(N);
  let sum = W;
  for (let n = 0; n < N; n++) {
    sum += gmin[n];
    if (n >= W) sum -= gmin[n - W];
    else sum -= 1; // treat pre-history as 1.0? need consistent window
    h[n] = sum / W;
  }
  // Fix: first W samples pre-history = 1.0, so initial sum should be W (from prehistory)
  // Above loop: start sum=W (prehistory ones). At n: add gmin[n], if n>=W remove gmin[n-W] else remove 1. Correct.
  const rel = Math.exp(-1 / (releaseMs * 0.001 * SR));
  let gprev = 1;
  let maxGR = 0;
  for (let n = 0; n < N; n++) {
    const target = h[n];
    let g;
    if (target <= gprev) g = target;
    else g = target + (gprev - target) * rel;
    gprev = g;
    const gr = 1 - g;
    if (gr > maxGR) maxGR = gr;
    L[n] *= g;
    R[n] *= g;
  }
  return { maxGR };
}

// ---------------------------------------------------------------------------
// ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, gating)
// ---------------------------------------------------------------------------
function kWeightInPlace(buf) {
  // Stage 1: high shelf (De Man / ITU parameters), stage 2: highpass
  const f0s = 1681.974450955533, G = 3.999843853973347, Qs = 0.7071752369554196;
  let K = Math.tan(PI * f0s / SR);
  let Vh = Math.pow(10, G / 20);
  let Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Qs + K * K;
  let b0 = (Vh + Vb * K / Qs + K * K) / a0;
  let b1 = 2 * (K * K - Vh) / a0;
  let b2 = (Vh - Vb * K / Qs + K * K) / a0;
  let a1 = 2 * (K * K - 1) / a0;
  let a2 = (1 - K / Qs + K * K) / a0;
  let s1 = 0, s2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + s1;
    s1 = b1 * x - a1 * y + s2;
    s2 = b2 * x - a2 * y;
    buf[i] = y;
  }
  const f0h = 38.13547087602444, Qh = 0.5003270373238773;
  K = Math.tan(PI * f0h / SR);
  a0 = 1 + K / Qh + K * K;
  const hb0 = 1 / a0, hb1 = -2 / a0, hb2 = 1 / a0;
  const ha1 = 2 * (K * K - 1) / a0, ha2 = (1 - K / Qh + K * K) / a0;
  s1 = 0; s2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = hb0 * x + s1;
    s1 = hb1 * x - ha1 * y + s2;
    s2 = hb2 * x - ha2 * y;
    buf[i] = y;
  }
}

function integratedLoudness(L, R) {
  const N = L.length;
  const wl = new Float64Array(N), wr = new Float64Array(N);
  for (let i = 0; i < N; i++) { wl[i] = L[i]; wr[i] = R[i]; }
  kWeightInPlace(wl);
  kWeightInPlace(wr);
  // prefix sums of squares
  const pl = new Float64Array(N + 1), pr = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) {
    pl[i + 1] = pl[i] + wl[i] * wl[i];
    pr[i + 1] = pr[i] + wr[i] * wr[i];
  }
  const block = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  const energies = [];
  for (let s = 0; s + block <= N; s += hop) {
    const e = (pl[s + block] - pl[s] + pr[s + block] - pr[s]) / block;
    energies.push(e);
  }
  const absThresh = Math.pow(10, (-70 + 0.691) / 10);
  let sum = 0, cnt = 0;
  for (const e of energies) if (e > absThresh) { sum += e; cnt++; }
  if (!cnt) return -Infinity;
  const relThresh = (sum / cnt) * 0.1;
  sum = 0; cnt = 0;
  for (const e of energies) if (e > absThresh && e > relThresh) { sum += e; cnt++; }
  const loud = -0.691 + 10 * Math.log10(sum / cnt);
  return loud;
}

// ---------------------------------------------------------------------------
// WAV writer (16-bit stereo PCM, deterministic TPDF dither)
// ---------------------------------------------------------------------------
function writeWav16(path, L, R, seed = 12345) {
  const fs = require('fs');
  const N = L.length;
  const dataSize = N * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  const rng = mulberry32(seed);
  const sc = 32767;
  let off = 44;
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const d1 = (rng() - rng()) / 32768;
    const d2 = (rng() - rng()) / 32768;
    let l = Math.round((L[i] + d1) * sc);
    let r = Math.round((R[i] + d2) * sc);
    if (l > 32767) l = 32767; if (l < -32768) l = -32768;
    if (r > 32767) r = 32767; if (r < -32768) r = -32768;
    const al = Math.abs(l), ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
    buf.writeInt16LE(l, off); buf.writeInt16LE(r, off + 2);
    off += 4;
  }
  fs.writeFileSync(path, buf);
  return { peakInt: peak, peakDb: 20 * Math.log10(peak / 32767) };
}

module.exports = {
  SR, PI, TAU, midiToFreq, dbToLin, linToDb, clamp, mulberry32, randBi,
  polyBlep, sawSample, pulseSample, triSample,
  Biquad, bqApply, bqApplyStereo, SVF,
  fft, convolveStereoIR, makeNoiseIR, makeGatedIR, normalizeIREnergy,
  pingPongDelay, chorus, slidingMinForward, limiter,
  kWeightInPlace, integratedLoudness, writeWav16,
};
