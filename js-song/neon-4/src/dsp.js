'use strict';

const SR = 44100;
const TWO_PI = Math.PI * 2;

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function midiToFreq(midi) {
  return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
}

function dbToGain(db) {
  return Math.pow(10.0, db / 20.0);
}

function gainToDb(g) {
  return 20.0 * Math.log10(Math.max(g, 1e-12));
}

// Smooth warm tape-like saturation (clean odd-harmonic soft saturation)
function warmSat(x, drive = 1.0) {
  const d = x * drive;
  return Math.tanh(d);
}

// Pure symmetric tanh saturation normalized to unity gain at small signals
function softClip(x, drive = 1.0) {
  if (drive <= 0.001) return x;
  return Math.tanh(x * drive) / Math.tanh(drive);
}

// --- Band-Limited Oscillators (PolyBLEP) ---

function polyBlep(t, dt) {
  if (t < dt) {
    const u = t / dt;
    return u + u - u * u - 1.0;
  } else if (t > 1.0 - dt) {
    const u = (t - 1.0) / dt;
    return u * u + u + u + 1.0;
  }
  return 0.0;
}

function blepSaw(phase, dt) {
  return 2.0 * phase - 1.0 - polyBlep(phase, dt);
}

function blepPulse(phase, dt, pw = 0.5) {
  const p = clamp(pw, 0.06, 0.94);
  let t2 = phase - p;
  if (t2 < 0.0) t2 += 1.0;
  const raw = phase < p ? 1.0 : -1.0;
  // Subtract DC offset (2*p - 1) so PWM stays strictly centered
  return raw + polyBlep(phase, dt) - polyBlep(t2, dt) - (2.0 * p - 1.0);
}

function blepSquare(phase, dt) {
  return blepPulse(phase, dt, 0.5);
}

function triWave(phase) {
  return 4.0 * Math.abs(phase - 0.5) - 1.0;
}

// --- Zero-Delay Feedback State Variable Filter (Cytomic SVF) ---

class SVF {
  constructor() {
    this.ic1eq = 0.0;
    this.ic2eq = 0.0;
    this.g = 0.1;
    this.k = 1.0;
    this.a1 = 0.0;
    this.a2 = 0.0;
    this.a3 = 0.0;
    this.setParams(1000, 0.707);
  }

  reset() {
    this.ic1eq = 0.0;
    this.ic2eq = 0.0;
  }

  setParams(cutoff, q = 0.707) {
    const fc = clamp(cutoff, 18.0, SR * 0.45);
    const Q = clamp(q, 0.4, 14.0);
    const g = Math.tan((Math.PI * fc) / SR);
    const k = 1.0 / Q;
    const a1 = 1.0 / (1.0 + g * (g + k));
    this.g = g;
    this.k = k;
    this.a1 = a1;
    this.a2 = g * a1;
    this.a3 = g * this.a2;
  }

  processLP(v0) {
    const v3 = v0 - this.ic2eq;
    const v1 = this.a1 * this.ic1eq + this.a2 * v3;
    const v2 = this.ic2eq + this.a2 * this.ic1eq + this.a3 * v3;
    this.ic1eq = 2.0 * v1 - this.ic1eq;
    this.ic2eq = 2.0 * v2 - this.ic2eq;
    return v2;
  }

  processHP(v0) {
    const v3 = v0 - this.ic2eq;
    const v1 = this.a1 * this.ic1eq + this.a2 * v3;
    const v2 = this.ic2eq + this.a2 * this.ic1eq + this.a3 * v3;
    this.ic1eq = 2.0 * v1 - this.ic1eq;
    this.ic2eq = 2.0 * v2 - this.ic2eq;
    return v0 - this.k * v1 - v2;
  }

  processBP(v0) {
    const v3 = v0 - this.ic2eq;
    const v1 = this.a1 * this.ic1eq + this.a2 * v3;
    const v2 = this.ic2eq + this.a2 * this.ic1eq + this.a3 * v3;
    this.ic1eq = 2.0 * v1 - this.ic1eq;
    this.ic2eq = 2.0 * v2 - this.ic2eq;
    return v1;
  }
}

// --- 4-Pole Non-Linear Analog Ladder Filter (2x oversampled) ---

class LadderFilter {
  constructor() {
    this.s0 = 0.0;
    this.s1 = 0.0;
    this.s2 = 0.0;
    this.s3 = 0.0;
    this.prevIn = 0.0;
  }

  reset() {
    this.s0 = this.s1 = this.s2 = this.s3 = this.prevIn = 0.0;
  }

  process(input, cutoff, res = 0.1, drive = 1.15) {
    const fc = clamp(cutoff, 25.0, 17500.0);
    const r = clamp(res, 0.0, 0.92);
    // 2x oversampled coefficient
    const f = (fc / (SR * 2.0)) * 2.0 * Math.PI;
    const g = Math.min(f / (1.0 + f), 0.85);
    const k = r * 3.85;

    // Pass 1 (interpolated midpoint)
    const mid = 0.5 * (this.prevIn + input);
    this.prevIn = input;

    let fb = this.s3;
    // Slight bass preservation when resonance is turned up
    let u = Math.tanh((mid * drive) - k * (fb - 0.35 * mid * drive));
    this.s0 += g * (u - Math.tanh(this.s0));
    this.s1 += g * (Math.tanh(this.s0) - Math.tanh(this.s1));
    this.s2 += g * (Math.tanh(this.s1) - Math.tanh(this.s2));
    this.s3 += g * (Math.tanh(this.s2) - Math.tanh(this.s3));

    // Pass 2 (current sample)
    fb = this.s3;
    u = Math.tanh((input * drive) - k * (fb - 0.35 * input * drive));
    this.s0 += g * (u - Math.tanh(this.s0));
    this.s1 += g * (Math.tanh(this.s0) - Math.tanh(this.s1));
    this.s2 += g * (Math.tanh(this.s1) - Math.tanh(this.s2));
    this.s3 += g * (Math.tanh(this.s2) - Math.tanh(this.s3));

    return this.s3;
  }
}

// --- RBJ Biquad EQ (Mono and Stereo) ---

class Biquad {
  constructor() {
    this.b0 = 1; this.b1 = 0; this.b2 = 0;
    this.a1 = 0; this.a2 = 0;
    this.x1 = 0; this.x2 = 0;
    this.y1 = 0; this.y2 = 0;
  }

  reset() {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
  }

  setType(type, freq, q = 0.707, gainDb = 0.0) {
    const fc = clamp(freq, 15.0, SR * 0.47);
    const w0 = (TWO_PI * fc) / SR;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const Q = Math.max(q, 0.1);
    const alpha = sinw / (2.0 * Q);
    const A = Math.pow(10.0, gainDb / 40.0);

    let b0, b1, b2, a0, a1, a2;

    if (type === 'lowpass') {
      b0 = (1 - cosw) * 0.5;
      b1 = 1 - cosw;
      b2 = (1 - cosw) * 0.5;
      a0 = 1 + alpha;
      a1 = -2 * cosw;
      a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cosw) * 0.5;
      b1 = -(1 + cosw);
      b2 = (1 + cosw) * 0.5;
      a0 = 1 + alpha;
      a1 = -2 * cosw;
      a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cosw;
      a2 = 1 - alpha;
    } else if (type === 'peaking') {
      b0 = 1 + alpha * A;
      b1 = -2 * cosw;
      b2 = 1 - alpha * A;
      a0 = 1 + alpha / A;
      a1 = -2 * cosw;
      a2 = 1 - alpha / A;
    } else if (type === 'lowshelf') {
      const sq = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) - (A - 1) * cosw + sq);
      b1 = 2 * A * ((A - 1) - (A + 1) * cosw);
      b2 = A * ((A + 1) - (A - 1) * cosw - sq);
      a0 = (A + 1) + (A - 1) * cosw + sq;
      a1 = -2 * ((A - 1) + (A + 1) * cosw);
      a2 = (A + 1) + (A - 1) * cosw - sq;
    } else if (type === 'highshelf') {
      const sq = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) + (A - 1) * cosw + sq);
      b1 = -2 * A * ((A - 1) + (A + 1) * cosw);
      b2 = A * ((A + 1) + (A - 1) * cosw - sq);
      a0 = (A + 1) - (A - 1) * cosw + sq;
      a1 = 2 * ((A - 1) - (A + 1) * cosw);
      a2 = (A + 1) - (A - 1) * cosw - sq;
    } else {
      b0 = 1; b1 = 0; b2 = 0; a0 = 1; a1 = 0; a2 = 0;
    }

    const inv = 1.0 / a0;
    this.b0 = b0 * inv;
    this.b1 = b1 * inv;
    this.b2 = b2 * inv;
    this.a1 = a1 * inv;
    this.a2 = a2 * inv;
  }

  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2
            - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

function applyStereoBiquad(L, R, type, freq, q = 0.707, gainDb = 0.0) {
  const fL = new Biquad();
  const fR = new Biquad();
  fL.setType(type, freq, q, gainDb);
  fR.setType(type, freq, q, gainDb);
  const n = L.length;
  for (let i = 0; i < n; i++) {
    L[i] = fL.process(L[i]);
    R[i] = fR.process(R[i]);
  }
}

// --- Smooth ADSR Envelope Generator ---

class ADSR {
  constructor(a = 0.01, d = 0.2, s = 0.7, r = 0.25) {
    this.set(a, d, s, r);
  }

  set(a, d, s, r) {
    this.a = Math.max(a, 0.0005);
    this.d = Math.max(d, 0.001);
    this.s = clamp(s, 0.0, 1.0);
    this.r = Math.max(r, 0.002);
  }

  // Evaluate envelope at time t (seconds since note on), with gate duration dur (seconds)
  eval(t, dur) {
    if (t < 0) return 0.0;
    if (t <= dur) {
      if (t < this.a) {
        return t / this.a;
      }
      const td = t - this.a;
      // Exponential decay toward sustain
      const k = Math.exp(-3.5 * td / this.d);
      return this.s + (1.0 - this.s) * k;
    } else {
      // Value at release moment
      let vRel;
      if (dur < this.a) {
        vRel = dur / this.a;
      } else {
        const td = dur - this.a;
        vRel = this.s + (1.0 - this.s) * Math.exp(-3.5 * td / this.d);
      }
      const tr = t - dur;
      if (tr > this.r * 2.5) return 0.0;
      // Smooth exponential release with zero-endpoint taper
      const e = Math.exp(-4.5 * tr / this.r);
      return vRel * e;
    }
  }
}

// --- Juno-Style Stereo BBD Chorus ---

class StereoChorus {
  constructor(opts = {}) {
    this.baseMs = opts.baseMs ?? 8.5;
    this.depthMs = opts.depthMs ?? 3.6;
    this.rateHz = opts.rateHz ?? 0.48;
    this.mix = opts.mix ?? 0.5;
    this.maxDelay = Math.ceil((this.baseMs + this.depthMs + 5) * SR / 1000) + 8;
    this.bufL = new Float32Array(this.maxDelay);
    this.bufR = new Float32Array(this.maxDelay);
    this.wp = 0;
    this.lfoPhase1 = 0.0;
    this.lfoPhase2 = 0.37;
    this.lpL = new Biquad();
    this.lpR = new Biquad();
    this.lpL.setType('lowpass', opts.toneHz ?? 6800, 0.707);
    this.lpR.setType('lowpass', opts.toneHz ?? 6800, 0.707);
  }

  readInterp(buf, delaySamples) {
    let r = this.wp - delaySamples;
    while (r < 0) r += this.maxDelay;
    const i0 = Math.floor(r) % this.maxDelay;
    const i1 = (i0 + 1) % this.maxDelay;
    const frac = r - Math.floor(r);
    return buf[i0] + frac * (buf[i1] - buf[i0]);
  }

  processBlock(L, R) {
    const n = L.length;
    const baseS = (this.baseMs * SR) / 1000;
    const depthS = (this.depthMs * SR) / 1000;
    const inc1 = (TWO_PI * this.rateHz) / SR;
    const inc2 = (TWO_PI * (this.rateHz * 1.43)) / SR;
    const mix = this.mix;
    const dry = Math.sqrt(1.0 - mix * 0.5);

    for (let i = 0; i < n; i++) {
      const inL = L[i];
      const inR = R[i];
      this.bufL[this.wp] = inL;
      this.bufR[this.wp] = inR;

      const mod1 = Math.sin(this.lfoPhase1);
      const mod2 = Math.sin(this.lfoPhase2);
      this.lfoPhase1 += inc1;
      this.lfoPhase2 += inc2;

      const dL1 = baseS + depthS * mod1;
      const dL2 = baseS * 1.32 + depthS * 0.65 * (-mod2);
      const dR1 = baseS + depthS * (-mod1);
      const dR2 = baseS * 1.32 + depthS * 0.65 * mod2;

      const wL = this.lpL.process(0.55 * this.readInterp(this.bufL, dL1) + 0.45 * this.readInterp(this.bufR, dL2));
      const wR = this.lpR.process(0.55 * this.readInterp(this.bufR, dR1) + 0.45 * this.readInterp(this.bufL, dR2));

      L[i] = inL * dry + wL * mix;
      R[i] = inR * dry + wR * mix;

      this.wp++;
      if (this.wp >= this.maxDelay) this.wp = 0;
    }
  }
}

// --- Tempo-Synced Analog Stereo Ping-Pong Delay ---

class PingPongDelay {
  constructor(delaySecL, delaySecR, feedback = 0.36, opts = {}) {
    this.lenL = Math.max(16, Math.round(delaySecL * SR));
    this.lenR = Math.max(16, Math.round(delaySecR * SR));
    this.bufL = new Float32Array(this.lenL);
    this.bufR = new Float32Array(this.lenR);
    this.pL = 0;
    this.pR = 0;
    this.fb = clamp(feedback, 0.0, 0.85);
    this.hpL = new Biquad(); this.hpR = new Biquad();
    this.lpL = new Biquad(); this.lpR = new Biquad();
    this.hpL.setType('highpass', opts.hpHz ?? 320, 0.707);
    this.hpR.setType('highpass', opts.hpHz ?? 320, 0.707);
    this.lpL.setType('lowpass', opts.lpHz ?? 3600, 0.707);
    this.lpR.setType('lowpass', opts.lpHz ?? 3600, 0.707);
  }

  // Processes input bus into separate wet stereo buffers
  processSend(inL, inR, outL, outR) {
    const n = inL.length;
    const fb = this.fb;
    for (let i = 0; i < n; i++) {
      const tapL = this.bufL[this.pL];
      const tapR = this.bufR[this.pR];

      const filtL = this.lpL.process(this.hpL.process(tapL));
      const filtR = this.lpR.process(this.hpR.process(tapR));

      // True stereo ping-pong bounce: dry enters Left first -> bounces clean to Right -> Left
      const monoIn = 0.55 * inL[i] + 0.45 * inR[i];
      this.bufL[this.pL] = Math.tanh(monoIn + filtR * fb);
      this.bufR[this.pR] = Math.tanh(filtL * fb);

      outL[i] += filtL;
      outR[i] += filtR;

      this.pL++; if (this.pL >= this.lenL) this.pL = 0;
      this.pR++; if (this.pR >= this.lenR) this.pR = 0;
    }
  }
}

// --- Allpass Diffuser Helper ---

class Allpass {
  constructor(len, g = 0.62) {
    this.buf = new Float32Array(len);
    this.len = len;
    this.idx = 0;
    this.g = g;
  }

  process(x) {
    const delayed = this.buf[this.idx];
    const v = x + this.g * delayed;
    this.buf[this.idx] = v;
    this.idx++;
    if (this.idx >= this.len) this.idx = 0;
    return delayed - this.g * v;
  }
}

// --- 8-Channel Modulated Hadamard FDN Lush Hall/Plate Reverb ---

class LushReverb {
  constructor(opts = {}) {
    const decaySec = opts.decaySec ?? 2.6;
    const preDelayMs = opts.preDelayMs ?? 22;
    this.damp = clamp(opts.damp ?? 0.38, 0.05, 0.92);

    this.preLen = Math.max(1, Math.round((preDelayMs * SR) / 1000));
    this.preL = new Float32Array(this.preLen);
    this.preR = new Float32Array(this.preLen);
    this.preIdx = 0;

    this.apL = [new Allpass(149, 0.62), new Allpass(211, 0.62), new Allpass(353, 0.58), new Allpass(487, 0.55)];
    this.apR = [new Allpass(163, 0.62), new Allpass(229, 0.62), new Allpass(379, 0.58), new Allpass(509, 0.55)];

    // 8 mutually prime delay lines (~30ms to ~72ms)
    const lens = [1327, 1543, 1777, 2029, 2287, 2557, 2851, 3169];
    this.numLines = 8;
    this.lens = lens;
    this.maxExtra = 28;
    this.bufs = lens.map((l) => new Float32Array(l + this.maxExtra));
    this.wps = new Int32Array(8);
    this.lpState = new Float64Array(8);
    this.gains = new Float64Array(8);
    this.lfoPhases = new Float64Array([0.0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4, 0.4]);
    this.lfoIncs = new Float64Array([0.31, 0.37, 0.43, 0.49, 0.53, 0.61, 0.67, 0.73].map((f) => (TWO_PI * f) / SR));

    for (let i = 0; i < 8; i++) {
      this.gains[i] = Math.pow(10.0, (-3.0 * lens[i]) / (SR * decaySec));
    }

    this.outHpL = new Biquad(); this.outHpR = new Biquad();
    this.outLpL = new Biquad(); this.outLpR = new Biquad();
    this.outHpL.setType('highpass', opts.hpHz ?? 180, 0.707);
    this.outHpR.setType('highpass', opts.hpHz ?? 180, 0.707);
    this.outLpL.setType('lowpass', opts.lpHz ?? 7800, 0.707);
    this.outLpR.setType('lowpass', opts.lpHz ?? 7800, 0.707);
  }

  processSend(inL, inR, outL, outR) {
    const n = inL.length;
    const damp = this.damp;
    const invDamp = 1.0 - damp;
    const scaleH = 0.3535533905932738; // 1 / sqrt(8)
    const t = new Float64Array(8);
    const mixed = new Float64Array(8);
    const modVal = new Float64Array(8);
    const lfoIncs32 = new Float64Array(8);
    for (let c = 0; c < 8; c++) lfoIncs32[c] = this.lfoIncs[c] * 32;

    for (let i = 0; i < n; i++) {
      // Pre-delay
      const pL = this.preL[this.preIdx];
      const pR = this.preR[this.preIdx];
      this.preL[this.preIdx] = inL[i];
      this.preR[this.preIdx] = inR[i];
      this.preIdx++;
      if (this.preIdx >= this.preLen) this.preIdx = 0;

      // Input diffusion
      let dL = pL;
      let dR = pR;
      for (let a = 0; a < 4; a++) {
        dL = this.apL[a].process(dL);
        dR = this.apR[a].process(dR);
      }

      // Update slow 0.3-0.7 Hz LFOs every 32 samples (~0.7ms) — indistinguishable and 32x faster
      if ((i & 31) === 0) {
        for (let c = 0; c < 8; c++) {
          modVal[c] = 10.0 * Math.sin(this.lfoPhases[c]);
          this.lfoPhases[c] += lfoIncs32[c];
        }
      }

      // Read modulated taps from 8 delay lines
      for (let c = 0; c < 8; c++) {
        const buf = this.bufs[c];
        const bLen = buf.length;
        let rp = this.wps[c] - (this.lens[c] + modVal[c]);
        if (rp < 0) rp += bLen;
        const i0 = rp | 0;
        const i1 = i0 + 1 < bLen ? i0 + 1 : 0;
        const frac = rp - i0;
        let s = buf[i0] + frac * (buf[i1] - buf[i0]);
        // 1-pole lowpass damping inside feedback
        s = this.lpState[c] = invDamp * s + damp * this.lpState[c];
        t[c] = s * this.gains[c];
      }

      // 8-point Fast Walsh-Hadamard orthonormal mixing
      const a0 = t[0] + t[1], a1 = t[0] - t[1];
      const a2 = t[2] + t[3], a3 = t[2] - t[3];
      const a4 = t[4] + t[5], a5 = t[4] - t[5];
      const a6 = t[6] + t[7], a7 = t[6] - t[7];

      const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3;
      const b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;

      const m0 = (b0 + b4) * scaleH;
      const m1 = (b1 + b5) * scaleH;
      const m2 = (b2 + b6) * scaleH;
      const m3 = (b3 + b7) * scaleH;
      const m4 = (b0 - b4) * scaleH;
      const m5 = (b1 - b5) * scaleH;
      const m6 = (b2 - b6) * scaleH;
      const m7 = (b3 - b7) * scaleH;

      // Feed stereo diffused input into alternating lines
      const inj = 0.35;
      mixed[0] = m0 + dL * inj;
      mixed[1] = m1 + dR * inj;
      mixed[2] = m2 + dL * inj;
      mixed[3] = m3 - dR * inj;
      mixed[4] = m4 - dL * inj;
      mixed[5] = m5 + dR * inj;
      mixed[6] = m6 - dL * inj;
      mixed[7] = m7 - dR * inj;

      for (let c = 0; c < 8; c++) {
        const buf = this.bufs[c];
        buf[this.wps[c]] = mixed[c];
        this.wps[c]++;
        if (this.wps[c] >= buf.length) this.wps[c] = 0;
      }

      // Decorrelated lush stereo output
      const rawL = (t[0] + t[2] - t[4] + t[6]) * 0.42;
      const rawR = (t[1] - t[3] + t[5] + t[7]) * 0.42;

      outL[i] += this.outLpL.process(this.outHpL.process(rawL));
      outR[i] += this.outLpR.process(this.outHpR.process(rawR));
    }
  }
}

// --- 80s Non-Linear Gated Snare/Tom Plate Reverb ---

class GatedReverb {
  constructor(opts = {}) {
    // Dense warm 80s AMS RMX16-style short chamber (silky top rolloff avoids white-noise fizz)
    this.reverb = new LushReverb({
      decaySec: opts.decaySec ?? 1.55,
      preDelayMs: opts.preDelayMs ?? 12,
      damp: opts.damp ?? 0.34,
      hpHz: opts.hpHz ?? 260,
      lpHz: opts.lpHz ?? 5400,
    });
    this.thresh = opts.thresh ?? 0.14;
    this.holdSamples = Math.round((opts.holdMs ?? 155) * SR / 1000);
    this.releaseCoef = Math.exp(-1.0 / (Math.max(opts.releaseMs ?? 52, 10) * 0.001 * SR));
    this.attackCoef = Math.exp(-1.0 / (0.003 * SR));
  }

  processSend(inL, inR, outL, outR) {
    const n = inL.length;
    const rawL = new Float32Array(n);
    const rawR = new Float32Array(n);
    this.reverb.processSend(inL, inR, rawL, rawR);

    let env = 0.0;
    let gate = 0.0;
    let holdCounter = 0;
    const envRel = Math.exp(-1.0 / (0.025 * SR));

    for (let i = 0; i < n; i++) {
      const trig = Math.max(Math.abs(inL[i]), Math.abs(inR[i]));
      if (trig > env) env = trig;
      else env *= envRel;

      if (env >= this.thresh) {
        holdCounter = this.holdSamples;
      }

      let target = 0.0;
      if (holdCounter > 0) {
        target = 1.0;
        holdCounter--;
      }

      if (target > gate) {
        gate = target + this.attackCoef * (gate - target);
      } else {
        gate = target + this.releaseCoef * (gate - target);
      }

      // Slight compression on gated burst for that iconic dense 80s bloom
      outL[i] += Math.tanh(rawL[i] * 1.45) * gate * 0.88;
      outR[i] += Math.tanh(rawR[i] * 1.45) * gate * 0.88;
    }
  }
}

// --- Stereo Linked Soft-Knee Bus Compressor ---

class StereoBusCompressor {
  constructor(opts = {}) {
    this.threshDb = opts.threshDb ?? -14.0;
    this.ratio = opts.ratio ?? 2.5;
    this.kneeDb = opts.kneeDb ?? 6.0;
    this.attackCoef = Math.exp(-1.0 / ((opts.attackMs ?? 18) * 0.001 * SR));
    this.releaseCoef = Math.exp(-1.0 / ((opts.releaseMs ?? 120) * 0.001 * SR));
    this.makeup = dbToGain(opts.makeupDb ?? 0.0);
  }

  processBlock(L, R) {
    const n = L.length;
    let envSq = 0.0;
    const rmsCoef = Math.exp(-1.0 / (0.008 * SR));
    let grDb = 0.0;
    const halfKnee = this.kneeDb * 0.5;
    const slope = 1.0 - 1.0 / this.ratio;

    for (let i = 0; i < n; i++) {
      const p = 0.5 * (L[i] * L[i] + R[i] * R[i]);
      envSq = p + rmsCoef * (envSq - p);
      const levelDb = 10.0 * Math.log10(Math.max(envSq, 1e-12)) + 3.0103; // RMS aligned to sine peak

      let targetGr = 0.0;
      const diff = levelDb - this.threshDb;
      if (diff <= -halfKnee) {
        targetGr = 0.0;
      } else if (diff >= halfKnee) {
        targetGr = -slope * diff;
      } else {
        const u = diff + halfKnee;
        targetGr = -slope * (u * u) / (2.0 * this.kneeDb);
      }

      if (targetGr < grDb) {
        grDb = targetGr + this.attackCoef * (grDb - targetGr);
      } else {
        grDb = targetGr + this.releaseCoef * (grDb - targetGr);
      }

      const g = Math.pow(10.0, grDb / 20.0) * this.makeup;
      L[i] *= g;
      R[i] *= g;
    }
  }
}

// --- Offline Zero-Latency Lookahead True-Peak Mastering Limiter ---

function cubicInterp(y0, y1, y2, y3, t) {
  const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
  const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
  const a2 = -0.5 * y0 + 0.5 * y2;
  const a3 = y1;
  return ((a0 * t + a1) * t + a2) * t + a3;
}

function applyTruePeakLimiter(L, R, ceilingDb = -1.65, lookaheadMs = 5.0, releaseMs = 115.0) {
  const n = L.length;
  const ceiling = dbToGain(ceilingDb);
  const look = Math.max(16, Math.round((lookaheadMs * SR) / 1000));
  const safeCeil = ceiling * 0.965;
  const scanThresh = safeCeil * 0.58;

  // Pass 1: 4x cubic true-peak estimate per sample (fast skip when well below ceiling)
  const gReq = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const aL = Math.abs(L[i]);
    const aR = Math.abs(R[i]);
    let pk = aL > aR ? aL : aR;
    if (pk > scanThresh) {
      const im1 = i > 0 ? i - 1 : 0;
      const ip1 = i + 1 < n ? i + 1 : n - 1;
      const ip2 = i + 2 < n ? i + 2 : n - 1;
      for (let s = 1; s <= 3; s++) {
        const t = s * 0.25;
        const pL = Math.abs(cubicInterp(L[im1], L[i], L[ip1], L[ip2], t));
        const pR = Math.abs(cubicInterp(R[im1], R[i], R[ip1], R[ip2], t));
        if (pL > pk) pk = pL;
        if (pR > pk) pk = pR;
      }
    }
    gReq[i] = pk > safeCeil ? safeCeil / pk : 1.0;
  }

  // Pass 2: Sliding window minimum over [i, min(n-1, i + look + 1)] via O(N) monotonic deque
  const gHold = new Float32Array(n);
  const dq = new Int32Array(n);
  let head = 0, tail = 0;
  const win = look + 2;

  for (let i = n - 1; i >= 0; i--) {
    const val = gReq[i];
    while (tail > head && gReq[dq[tail - 1]] >= val) tail--;
    dq[tail++] = i;
    while (head < tail && dq[head] > i + win) head++;
    gHold[i] = gReq[dq[head]];
  }

  // Pass 3: Forward instant-attack / smooth exponential release envelope
  const env = new Float32Array(n);
  const relCoef = Math.exp(-1.0 / ((releaseMs * 0.001) * SR));
  let cur = 1.0;
  for (let i = 0; i < n; i++) {
    const target = gHold[i];
    if (target < cur) cur = target;
    else cur = target + relCoef * (cur - target);
    env[i] = cur;
  }

  // Pass 4: Causal moving-average attack smoothing over `look` samples (guarantees gain[i] <= gReq[i])
  const smooth = new Float32Array(n);
  let sum = look; // pad pre-start with 1.0
  for (let i = 0; i < n; i++) {
    sum += env[i];
    sum -= (i >= look ? env[i - look] : 1.0);
    smooth[i] = sum / look;
  }

  // Apply smoothed gain (and verify hard ceiling safety)
  let minGain = 1.0;
  for (let i = 0; i < n; i++) {
    const g = smooth[i];
    if (g < minGain) minGain = g;
    L[i] = clamp(L[i] * g, -ceiling, ceiling);
    R[i] = clamp(R[i] * g, -ceiling, ceiling);
  }
  return { maxGainReductionDb: gainToDb(minGain) };
}

// --- Stereo Width / Mid-Side Shaping ---

function applyStereoWidth(L, R, width = 1.0) {
  const n = L.length;
  for (let i = 0; i < n; i++) {
    const mid = 0.5 * (L[i] + R[i]);
    const side = 0.5 * (L[i] - R[i]) * width;
    L[i] = mid + side;
    R[i] = mid - side;
  }
}

// Mono-maker below cutoff (keeps sub/low end rock-solid in center)
function monoBelow(L, R, freq = 125) {
  const lpL = new Biquad(); lpL.setType('lowpass', freq, 0.707);
  const lpR = new Biquad(); lpR.setType('lowpass', freq, 0.707);
  const hpL = new Biquad(); hpL.setType('highpass', freq, 0.707);
  const hpR = new Biquad(); hpR.setType('highpass', freq, 0.707);
  const n = L.length;
  for (let i = 0; i < n; i++) {
    const lo = 0.5 * (lpL.process(L[i]) + lpR.process(R[i]));
    const hiL = hpL.process(L[i]);
    const hiR = hpR.process(R[i]);
    L[i] = lo + hiL;
    R[i] = lo + hiR;
  }
}

module.exports = {
  SR,
  TWO_PI,
  clamp,
  lerp,
  midiToFreq,
  dbToGain,
  gainToDb,
  warmSat,
  softClip,
  polyBlep,
  blepSaw,
  blepPulse,
  blepSquare,
  triWave,
  SVF,
  LadderFilter,
  Biquad,
  applyStereoBiquad,
  ADSR,
  StereoChorus,
  PingPongDelay,
  LushReverb,
  GatedReverb,
  StereoBusCompressor,
  applyTruePeakLimiter,
  applyStereoWidth,
  monoBelow,
};
