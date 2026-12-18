'use strict';

const {
  SR, PI, TAU, midiToFreq, clamp, mulberry32,
  polyBlep, sawSample, pulseSample,
  Biquad, bqApply, SVF,
} = require('./dsp.js');

class Bus {
  constructor(N) {
    this.L = new Float32Array(N);
    this.R = new Float32Array(N);
  }
}

function panGains(pan) {
  const a = (clamp(pan, -1, 1) + 1) * PI / 4;
  return [Math.cos(a), Math.sin(a)];
}

function addMonoCenter(bus, start, arr, gain) {
  const N = bus.L.length;
  let s = start;
  let i0 = 0;
  if (s < 0) { i0 = -s; s = 0; }
  const L = bus.L, R = bus.R;
  for (let i = i0; i < arr.length; i++, s++) {
    if (s >= N) break;
    const v = arr[i] * gain;
    L[s] += v;
    R[s] += v;
  }
}

function addMonoPanned(bus, start, arr, gain, pan) {
  const [gl, gr] = panGains(pan);
  const N = bus.L.length;
  let s = start, i0 = 0;
  if (s < 0) { i0 = -s; s = 0; }
  const L = bus.L, R = bus.R;
  const gL = gain * gl, gR = gain * gr;
  for (let i = i0; i < arr.length; i++, s++) {
    if (s >= N) break;
    const v = arr[i];
    L[s] += v * gL;
    R[s] += v * gR;
  }
}

function addStereo(bus, start, arrL, arrR, gain) {
  const N = bus.L.length;
  let s = start, i0 = 0;
  if (s < 0) { i0 = -s; s = 0; }
  const L = bus.L, R = bus.R;
  for (let i = i0; i < arrL.length; i++, s++) {
    if (s >= N) break;
    L[s] += arrL[i] * gain;
    R[s] += arrR[i] * gain;
  }
}

function normalizePeak(buf, target = 1) {
  let pk = 0;
  for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > pk) pk = a; }
  if (pk > 0) { const s = target / pk; for (let i = 0; i < buf.length; i++) buf[i] *= s; }
  return pk;
}

// ---------------------------------------------------------------------------
// KICK - pitch-swept sine with click, tuned to F#1 (46.25 Hz)
// ---------------------------------------------------------------------------
function synthKick(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 1101);
  const len = Math.round(0.62 * SR);
  const buf = new Float32Array(len);
  const fadeN = Math.round(0.02 * SR);
  for (const ev of events) {
    let phase = 0;
    const hp = new Biquad('hp', 1100, 0.7);
    const bp = new Biquad('bp', 2500, 1.1);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = 46.25 + 135 * Math.exp(-t / 0.028) + 32 * Math.exp(-t / 0.006);
      phase += f / SR;
      const sine = Math.sin(TAU * phase);
      const att = 1 - Math.exp(-t / 0.0016);
      const dec = 0.72 * Math.exp(-t / 0.105) + 0.28 * Math.exp(-t / 0.30);
      const body = Math.tanh(sine * att * dec * 1.9) / Math.tanh(1.9);
      const noise = rng() * 2 - 1;
      const click = (bp.process(hp.process(noise)) * 0.6 + Math.sin(TAU * 1150 * t) * 0.3)
        * Math.exp(-t / 0.003) * 0.24;
      buf[i] = body * 0.92 + click;
    }
    normalizePeak(buf, 1);
    const sc = ev.vel;
    for (let i = 0; i < len; i++) {
      let g = sc;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      buf[i] *= g;
    }
    addMonoCenter(bus, Math.round(ev.t * SR), buf, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// SNARE - noise + three tuned body modes
// ---------------------------------------------------------------------------
function synthSnare(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 2203);
  const len = Math.round(0.42 * SR);
  const buf = new Float32Array(len);
  for (const ev of events) {
    const soft = ev.vel < 0.45;
    const hp = new Biquad('hp', 420, 0.7);
    const pk = new Biquad('peak', 2150, 0.9, soft ? 1.5 : 5.0);
    const lp = new Biquad('lp', soft ? 6200 : 8800, 0.7);
    let p1 = 0, p2 = 0, p3 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const n = rng() * 2 - 1;
      const nf = lp.process(pk.process(hp.process(n)));
      const nEnv = (1 - Math.exp(-t / 0.0006)) * (0.72 * Math.exp(-t / 0.06) + 0.28 * Math.exp(-t / 0.16));
      const noise = nf * nEnv * 0.85;
      const f1 = 175 + 45 * Math.exp(-t / 0.018);
      p1 += f1 / SR;
      const f2 = 330 + 30 * Math.exp(-t / 0.012);
      p2 += f2 / SR;
      p3 += 140 / SR;
      const a = 1 - Math.exp(-t / 0.0008);
      const b1 = Math.sin(TAU * p1) * Math.exp(-t / 0.075) * 0.60 * a;
      const b2 = Math.sin(TAU * p2) * Math.exp(-t / 0.045) * 0.28 * a;
      const b3 = Math.sin(TAU * p3) * Math.exp(-t / 0.095) * 0.26 * a;
      buf[i] = Math.tanh((noise + b1 + b2 + b3) * 1.35) / Math.tanh(1.35);
    }
    normalizePeak(buf, 1);
    const fadeN = 1000;
    const sc = ev.vel;
    for (let i = 0; i < len; i++) {
      let g = sc;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      buf[i] *= g;
    }
    addMonoCenter(bus, Math.round(ev.t * SR), buf, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// CLAP - wide stereo burst stack
// ---------------------------------------------------------------------------
function synthClap(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 3307);
  const len = Math.round(0.36 * SR);
  const bufL = new Float32Array(len), bufR = new Float32Array(len);
  for (const ev of events) {
    const start = Math.round(ev.t * SR);
    for (let ch = 0; ch < 2; ch++) {
      const out = ch === 0 ? bufL : bufR;
      const hp = new Biquad('hp', 520, 0.7);
      const pk = new Biquad('peak', 1450, 1.0, 4.0);
      const lp = new Biquad('lp', 5600, 0.7);
      const off = ch === 0 ? 0 : 0.0005;
      for (let i = 0; i < len; i++) {
        const t = i / SR - off;
        const n = rng() * 2 - 1;
        const f = lp.process(pk.process(hp.process(n)));
        let env = 0;
        if (t >= 0) {
          env += 0.50 * Math.exp(-t / 0.006);
          if (t >= 0.010) env += 0.62 * Math.exp(-(t - 0.010) / 0.0065);
          if (t >= 0.021) env += 0.80 * Math.exp(-(t - 0.021) / 0.007);
          if (t >= 0.031) env += 1.00 * Math.exp(-(t - 0.031) / 0.085);
        }
        const att = t > 0 ? (1 - Math.exp(-t / 0.0004)) : 0;
        out[i] = Math.tanh(f * env * 1.1) * att;
      }
    }
    // normalize combined peak
    let pk = 0;
    for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(bufL[i]), Math.abs(bufR[i]));
    const sc = ev.vel / (pk || 1);
    const fadeN = 1500;
    for (let i = 0; i < len; i++) {
      let g = sc;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      bufL[i] *= g; bufR[i] *= g;
    }
    addStereo(bus, start, bufL, bufR, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// HI-HAT - six detuned metallic squares + noise, closed or open
// ---------------------------------------------------------------------------
const HAT_FREQS = [263.0, 400.0, 421.0, 474.0, 587.0, 845.0];
function synthHat(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 4409);
  const open = !!opts.open;
  const len = Math.round((open ? 0.55 : 0.16) * SR);
  const buf = new Float32Array(len);
  const fadeN = 800;
  for (const ev of events) {
    const dt = HAT_FREQS.map(f => f * (1 + (rng() - 0.5) * 0.004) / SR);
    const ph = HAT_FREQS.map(() => rng());
    const hp = new Biquad('hp', open ? 6000 : 6500, 0.8);
    const pk = new Biquad('peak', 8800, 1.1, 3.0);
    const lp = new Biquad('lp', 13600, 0.7);
    const hpN = new Biquad('hp', 7000, 0.7);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let metal = 0;
      for (let j = 0; j < 6; j++) {
        let p = ph[j];
        metal += pulseSample(p, dt[j], 0.5);
        p += dt[j]; if (p >= 1) p -= 1;
        ph[j] = p;
      }
      metal *= 1 / 6;
      const n = hpN.process(rng() * 2 - 1);
      const x = hp.process(metal * 0.62 + n * 0.5);
      const y = lp.process(pk.process(x));
      let env;
      if (open) {
        env = (1 - Math.exp(-t / 0.0004)) * (0.62 * Math.exp(-t / 0.055) + 0.38 * Math.exp(-t / 0.16));
      } else {
        env = (1 - Math.exp(-t / 0.0003)) * (0.72 * Math.exp(-t / 0.017) + 0.28 * Math.exp(-t / 0.055));
      }
      buf[i] = y * env;
    }
    normalizePeak(buf, 1);
    const sc = ev.vel;
    for (let i = 0; i < len; i++) {
      let g = sc;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      buf[i] *= g;
    }
    addMonoPanned(bus, Math.round(ev.t * SR), buf, 1, ev.pan !== undefined ? ev.pan : (open ? -0.15 : 0.12));
  }
  return bus;
}

// ---------------------------------------------------------------------------
// TAMBOURINE - bright jingle noise, 16th sizzle
// ---------------------------------------------------------------------------
function synthTamb(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 5501);
  const len = Math.round(0.24 * SR);
  const buf = new Float32Array(len);
  const jf = [5230, 6410, 7180, 8420, 9670, 10820];
  const fadeN = 800;
  for (const ev of events) {
    const hp = new Biquad('hp', 5600, 0.8);
    const pk = new Biquad('peak', 8800, 1.0, 3.0);
    const lp = new Biquad('lp', 13200, 0.7);
    const jp = jf.map(() => rng());
    const jd = jf.map(f => f * (1 + (rng() - 0.5) * 0.01) / SR);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const n = hp.process(rng() * 2 - 1);
      let j = 0;
      for (let k = 0; k < jf.length; k++) {
        j += Math.sin(TAU * jp[k]);
        jp[k] += jd[k]; if (jp[k] >= 1) jp[k] -= 1;
      }
      j = j / jf.length;
      const x = lp.process(pk.process(n * 0.8 + j * 0.9));
      const env = (1 - Math.exp(-t / 0.0008)) * (0.55 * Math.exp(-t / 0.018) + 0.45 * Math.exp(-t / 0.062));
      buf[i] = x * env;
    }
    normalizePeak(buf, 1);
    for (let i = 0; i < len; i++) {
      let g = ev.vel;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      buf[i] *= g;
    }
    addMonoPanned(bus, Math.round(ev.t * SR), buf, 1, ev.pan !== undefined ? ev.pan : 0.36);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// TOMS - four pitched drums, panned across the field
// ---------------------------------------------------------------------------
const TOM_FREQS = [
  { start: 168, end: 112 },
  { start: 134, end: 90 },
  { start: 106, end: 72 },
  { start: 84, end: 56 },
];
const TOM_PANS = [-0.38, -0.14, 0.14, 0.38];
function synthToms(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 6607);
  const len = Math.round(0.55 * SR);
  const buf = new Float32Array(len);
  const fadeN = 1500;
  for (const ev of events) {
    const tf = TOM_FREQS[ev.tom];
    const hp = new Biquad('hp', 500, 0.7);
    const lp = new Biquad('lp', 4500, 0.7);
    let p1 = 0, p2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = tf.end + (tf.start - tf.end) * Math.exp(-t / 0.032);
      p1 += f / SR;
      p2 += (2 * f) / SR;
      const att = 1 - Math.exp(-t / 0.0012);
      const env = att * (0.72 * Math.exp(-t / 0.11) + 0.28 * Math.exp(-t / 0.24));
      const body = Math.sin(TAU * p1) * 0.9 + Math.sin(TAU * p2) * 0.18;
      const n = lp.process(hp.process(rng() * 2 - 1));
      const stick = n * Math.exp(-t / 0.006) * 0.45;
      buf[i] = Math.tanh((body + stick) * env * 1.4) / Math.tanh(1.4);
    }
    normalizePeak(buf, 1);
    for (let i = 0; i < len; i++) {
      let g = ev.vel;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      buf[i] *= g;
    }
    addMonoPanned(bus, Math.round(ev.t * SR), buf, 1, TOM_PANS[ev.tom]);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// CRASH - wide metallic cymbal wash
// ---------------------------------------------------------------------------
function synthCrash(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 7703);
  const partials = [3187, 4013, 4733, 5683, 6521, 7613, 8429, 9311, 10253, 11177];
  for (const ev of events) {
    const len = Math.round((ev.long ? 3.2 : 2.4) * SR);
    const bufL = new Float32Array(len), bufR = new Float32Array(len);
    for (let ch = 0; ch < 2; ch++) {
      const out = ch === 0 ? bufL : bufR;
      const hp = new Biquad('hp', 3200, 0.7);
      const pk = new Biquad('peak', 6400, 0.9, 3.0);
      const lp = new Biquad('lp', 11000, 0.7);
      const pp = partials.map(() => rng());
      const pamp = partials.map(() => 0.1 + rng() * 0.25);
      const ptau = partials.map(() => 0.35 + rng() * 0.55);
      const pdet = partials.map(() => 1 + (rng() - 0.5) * 0.004);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const n = rng() * 2 - 1;
        const nf = lp.process(pk.process(hp.process(n)));
        const nEnv = (1 - Math.exp(-t / 0.002)) * (0.5 * Math.exp(-t / 0.35) + 0.5 * Math.exp(-t / 0.85));
        let sh = 0;
        for (let k = 0; k < partials.length; k++) {
          sh += Math.sin(TAU * (pp[k] + partials[k] * pdet[k] * t)) * pamp[k] * Math.exp(-t / ptau[k]);
        }
        let v = nf * nEnv * 0.9 + sh * 0.09 * (1 - Math.exp(-t / 0.004));
        if (t > len / SR - 0.02) v *= (len / SR - t) / 0.02;
        out[i] = v;
      }
    }
    let pk = 0;
    for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(bufL[i]), Math.abs(bufR[i]));
    const sc = ev.vel / (pk || 1);
    const fadeN = 2000;
    for (let i = 0; i < len; i++) {
      let g = sc;
      if (i > len - fadeN) g *= (len - i) / fadeN;
      bufL[i] *= g; bufR[i] *= g;
    }
    addStereo(bus, Math.round(ev.t * SR), bufL, bufR, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// BASS - saw+pulse through resonant LPF, with sine sub and optional glide
// ---------------------------------------------------------------------------
function synthBass(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 8801);
  for (const ev of events) {
    const dur = ev.dur;
    const rel = 0.035;
    const len = Math.min(Math.round((dur + rel * 4) * SR) + 8, Math.round(4.5 * SR));
    const buf = new Float32Array(len);
    const fTarget = midiToFreq(ev.midi);
    const fStart = ev.glideFrom !== undefined ? midiToFreq(ev.glideFrom) : fTarget;
    const cutBase = ev.cut;
    const q = ev.res || 1.4;
    const vel = ev.vel;
    const envAmt = (ev.envAmt || 1900) * (0.55 + 0.45 * vel);
    let phSaw = 0, phPulse = 0, phSub = 0;
    const svf = new SVF(cutBase, q);
    let lastCutUpdate = -1;
    const att = 1 - Math.exp(-1 / (0.0035 * SR));
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = fTarget + (fStart - fTarget) * Math.exp(-t / 0.026);
      const inc = f / SR;
      const drift = 1 + 0.0006 * Math.sin(TAU * 0.31 * t + 1.3);
      const incD = inc * drift;
      phSaw += incD; if (phSaw >= 1) phSaw -= 1;
      phPulse += incD; if (phPulse >= 1) phPulse -= 1;
      phSub += inc; if (phSub >= 1) phSub -= 1;
      const s1 = sawSample(phSaw, incD);
      const s2 = pulseSample(phPulse, incD, 0.42);
      const osc = s1 * 0.55 + s2 * 0.42;
      // filter update every 16 samples
      if ((i & 15) === 0) {
        const fc = cutBase + envAmt * Math.exp(-t / 0.08) + Math.exp(-t / 0.3) * 120;
        svf.set(fc, q);
      }
      const filt = svf.lp(osc);
      const sub = Math.sin(TAU * phSub);
      let env = 1 - Math.exp(-t / 0.0035);
      env *= 0.78 + 0.22 * Math.exp(-t / 0.14);
      if (t > dur) env *= Math.exp(-(t - dur) / 0.028);
      let x = (filt * 0.9 + sub * 0.5) * env;
      x = Math.tanh(x * 1.45) / Math.tanh(1.45);
      buf[i] = x * vel * 0.9;
    }
    for (let i = len - 96; i < len; i++) if (i >= 0) buf[i] *= (len - 1 - i) / 96;
    addMonoCenter(bus, Math.round(ev.t * SR), buf, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// PAD - detuned saw stack, slowly opening LPF, lush stereo
// ---------------------------------------------------------------------------
function synthPad(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 9901);
  const DET = [-8, 1, 8]; // cents
  // panning weights [L,R] for the three saws and high octave layer
  const W = [[1.0, 0.18], [0.5, 0.5], [0.18, 1.0]];
  const WH = [0.72, 0.72];
  for (const ev of events) {
    const dur = ev.dur;
    const relTau = ev.rel !== undefined ? ev.rel : 0.42;
    const len = Math.min(Math.round((dur + relTau * 4) * SR), N - Math.round(ev.t * SR));
    if (len <= 0) continue;
    const outL = new Float32Array(len), outR = new Float32Array(len);
    const nv = ev.midis.length;
    const strings = ev.strings || 0;
    const cutBase = ev.cut;
    for (let v = 0; v < nv; v++) {
      const m = ev.midis[v];
      const f = midiToFreq(m);
      // voice-level amplitude: lower voices slightly stronger
      const vGain = (v === 0 ? 1.0 : 0.88) * ev.vel;
      const dts = DET.map(c => f * Math.pow(2, c / 1200) / SR);
      const phs = [rng(), rng(), rng()];
      const highF = 2 * f * Math.pow(2, 4 / 1200);
      const highDt = highF / SR;
      let phH = rng();
      const fl = new SVF(cutBase * 0.7, 0.9);
      const fr = new SVF(cutBase * 0.7, 0.9);
      // tiny per-voice start offsets are baked by rng for natural chorus; all start together
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        let l = 0, r = 0;
        for (let k = 0; k < 3; k++) {
          let p = phs[k];
          const s = sawSample(p, dts[k]);
          p += dts[k]; if (p >= 1) p -= 1;
          phs[k] = p;
          l += s * W[k][0];
          r += s * W[k][1];
        }
        if (strings > 0) {
          let p = phH;
          const s = sawSample(p, highDt);
          p += highDt; if (p >= 1) p -= 1;
          phH = p;
          l += s * strings * 0.85 * WH[0];
          r += s * strings * 0.85 * WH[1];
        }
        // amplitude envelope
        const att = 1 - Math.exp(-t / (ev.att || 0.4));
        let env = att;
        if (t > dur) env *= Math.exp(-(t - dur) / relTau);
        // filter opens slowly over the first second
        if ((i & 31) === 0) {
          const fc = cutBase * (0.68 + 0.32 * (1 - Math.exp(-t / 0.65)));
          fl.set(fc, 0.9);
          fr.set(fc, 0.9);
        }
        const yl = fl.lp(l * 0.6);
        const yr = fr.lp(r * 0.6);
        outL[i] += yl * env * vGain;
        outR[i] += yr * env * vGain;
      }
    }
    // smooth the final few ms so the 4*tau release never ends on a step
    const fadeN = Math.min(Math.round(0.25 * SR), len);
    for (let i = len - fadeN; i < len; i++) {
      const fg = 0.5 - 0.5 * Math.cos(PI * (len - 1 - i) / fadeN);
      outL[i] *= fg; outR[i] *= fg;
    }
    const start = Math.round(ev.t * SR);
    const g = 0.085 / Math.sqrt(nv / 5);
    addStereo(bus, start, outL, outR, g);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// ARP - short resonant plucks
// ---------------------------------------------------------------------------
function synthArp(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 10103);
  const maxLen = Math.round(0.36 * SR);
  const bufL = new Float32Array(maxLen), bufR = new Float32Array(maxLen);
  for (const ev of events) {
    const len = maxLen;
    const f = midiToFreq(ev.midi);
    const vel = ev.vel;
    const cut = ev.cut;
    const q = ev.res || 1.4;
    const envAmt = 2600 * (0.45 + 0.55 * vel) * (ev.bright !== undefined ? ev.bright : 1);
    const det1 = f * Math.pow(2, -6 / 1200) / SR;
    const det2 = f * Math.pow(2, 6 / 1200) / SR;
    const dtSq = f / SR;
    let p1 = rng(), p2 = rng(), p3 = rng();
    const svf = new SVF(cut, q);
    const [gl, gr] = panGains(ev.pan || 0);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let s1 = sawSample(p1, det1); p1 += det1; if (p1 >= 1) p1 -= 1;
      let s2 = sawSample(p2, det2); p2 += det2; if (p2 >= 1) p2 -= 1;
      let sq = pulseSample(p3, dtSq, 0.5); p3 += dtSq; if (p3 >= 1) p3 -= 1;
      const osc = s1 * 0.38 + s2 * 0.38 + sq * 0.30;
      if ((i & 15) === 0) {
        const fc = cut * (0.55 + 0.45 * vel) + envAmt * Math.exp(-t / 0.038) + 150;
        svf.set(fc, q);
      }
      let x = svf.lp(osc);
      x = Math.tanh(x * 1.5) / Math.tanh(1.5);
      const env = (1 - Math.exp(-t / 0.0012)) * (0.22 * Math.exp(-t / 0.30) + 0.78 * Math.exp(-t / 0.062));
      const v = x * env * vel * 0.42;
      // slight widening: micro delay on R via panning only; pan baked
      bufL[i] = v * gl * 1.4142;
      bufR[i] = v * gr * 1.4142;
    }
    addStereo(bus, Math.round(ev.t * SR), bufL, bufR, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// LEAD - detuned saw/pulse stack, vibrato, filter envelope
// ---------------------------------------------------------------------------
function synthLead(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 11111);
  for (const ev of events) {
    const vel = ev.vel;
    const dur = ev.dur;
    const rel = 0.07;
    const len = Math.min(Math.round((dur + rel * 5) * SR) + 16, Math.round(6.5 * SR));
    const fTarget = midiToFreq(ev.midi);
    const fStart = ev.glideFrom !== undefined ? midiToFreq(ev.glideFrom) : fTarget;
    const vibCents = ev.vib !== undefined ? ev.vib : 15;
    const cut = ev.cut || 3200;
    const DETL = [-7, 7, 0];
    // oscillator phase accumulators
    let phA = rng(), phB = rng(), phC = rng(), phP = rng(), phH = rng(), phL = rng();
    const fl = new SVF(cut, 0.9);
    const fr = new SVF(cut, 0.9);
    const [pgl, pgr] = panGains(ev.pan || 0);
    const gain = (ev.gain !== undefined ? ev.gain : 1);
    const bufL = new Float32Array(len), bufR = new Float32Array(len);
    let driftPhase = rng() * TAU;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      // vibrato with delayed onset
      let vx = (t - 0.20) / 0.38;
      vx = clamp(vx, 0, 1);
      vx = vx * vx * (3 - 2 * vx);
      const vib = 1 + (vibCents / 1200) * vx * Math.sin(TAU * 5.4 * t + driftPhase);
      const glide = Math.exp(-t / 0.035);
      const f = (fTarget + (fStart - fTarget) * glide) * vib;
      const inc = f / SR;
      const dA = inc * Math.pow(2, DETL[0] / 1200);
      const dB = inc * Math.pow(2, DETL[1] / 1200);
      const dC = inc;
      const dH = inc * 2 * Math.pow(2, 3 / 1200);
      const dL = inc * 0.5;
      let sA = sawSample(phA, dA); phA += dA; if (phA >= 1) phA -= 1;
      let sB = sawSample(phB, dB); phB += dB; if (phB >= 1) phB -= 1;
      let sC = sawSample(phC, dC); phC += dC; if (phC >= 1) phC -= 1;
      let sP = pulseSample(phP, dC, 0.30); phP += dC; if (phP >= 1) phP -= 1;
      let sH = sawSample(phH, dH); phH += dH; if (phH >= 1) phH -= 1;
      let sL = sawSample(phL, dL); phL += dL; if (phL >= 1) phL -= 1;
      let l = sA * 0.62 + sB * 0.26 + sC * 0.42 + sP * 0.28 + sH * 0.13 + sL * 0.22;
      let r = sA * 0.26 + sB * 0.62 + sC * 0.42 + sP * 0.28 + sH * 0.13 + sL * 0.22;
      if ((i & 15) === 0) {
        const fc = cut * (0.74 + 0.26 * Math.exp(-t / 0.24)) + 380 * (vel - 0.8);
        fl.set(fc, 0.9);
        fr.set(fc, 0.9);
      }
      let yl = fl.lp(l * 0.55);
      let yr = fr.lp(r * 0.55);
      // envelope
      let env = 1 - Math.exp(-t / 0.009);
      env *= 0.82 + 0.18 * Math.exp(-t / 0.22);
      if (t > dur) env *= Math.exp(-(t - dur) / rel);
      // light breath/life: subtle 0.8 Hz swell
      env *= 1 + 0.035 * Math.sin(TAU * 0.85 * t + driftPhase);
      yl = Math.tanh(yl * 1.25) / Math.tanh(1.25);
      yr = Math.tanh(yr * 1.25) / Math.tanh(1.25);
      bufL[i] = yl * env * vel * gain * pgl * 1.4142 * 0.52;
      bufR[i] = yr * env * vel * gain * pgr * 1.4142 * 0.52;
    }
    for (let i = len - 256; i < len; i++) if (i >= 0) { const fg = (len - 1 - i) / 256; bufL[i] *= fg; bufR[i] *= fg; }
    addStereo(bus, Math.round(ev.t * SR), bufL, bufR, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// BELL - glassy 2-op FM + shimmer partial
// ---------------------------------------------------------------------------
function synthBell(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 12121);
  for (const ev of events) {
    const vel = ev.vel;
    const gain = ev.gain !== undefined ? ev.gain : 1;
    const decayScale = ev.decay !== undefined ? ev.decay : 1;
    const relAt = ev.dur + 1.6;
    const len = Math.min(Math.round((ev.dur + 2.2) * SR), N - Math.round(ev.t * SR));
    if (len <= 0) continue;
    const f = midiToFreq(ev.midi);
    const detL = f * Math.pow(2, -3 / 1200);
    const detR = f * Math.pow(2, 3 / 1200);
    const [gl, gr] = panGains(ev.pan || 0);
    const bufL = new Float32Array(len), bufR = new Float32Array(len);
    const phM0 = rng() * TAU;
    const ph3 = rng() * TAU;
    const I0 = (1.5 + 1.4 * vel) * (ev.index !== undefined ? ev.index : 1);
    let pcL = 0, pcR = 0, pm = 0, p3 = 0;
    const dtL = detL / SR, dtR = detR / SR, dtM = (2 * f) / SR, dt3 = (3 * f) / SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const idx = (0.18 + I0 * Math.exp(-t / 0.085)) * Math.exp(-t / 0.9);
      const modL = Math.sin(TAU * pm + phM0);
      pcL += dtL; pcR += dtR; pm += dtM; p3 += dt3;
      if (pm >= 1) pm -= 1; if (p3 >= 1) p3 -= 1;
      const fmL = Math.sin(TAU * pcL + idx * modL);
      const fmR = Math.sin(TAU * pcR + idx * modL);
      const sh = Math.sin(TAU * p3 + ph3) * 0.10 * Math.exp(-t / 0.16);
      let env = (1 - Math.exp(-t / 0.0025)) * (0.62 * Math.exp(-t / (0.30 * decayScale)) + 0.38 * Math.exp(-t / (0.85 * decayScale)));
      if (t > relAt) env *= Math.exp(-(t - relAt) / 0.18);
      let yl = (fmL * 0.85 + sh) * env * vel * gain;
      let yr = (fmR * 0.85 + sh * 0.8) * env * vel * gain;
      // subtle contact transient
      const click = Math.exp(-t / 0.0015) * 0.02 * Math.sin(TAU * 4 * f * t);
      bufL[i] = (yl + click) * gl * 1.4142 * 0.5;
      bufR[i] = (yr + click) * gr * 1.4142 * 0.5;
    }
    addStereo(bus, Math.round(ev.t * SR), bufL, bufR, 1);
  }
  return bus;
}

// ---------------------------------------------------------------------------
// FX - risers, downlifters and sub impacts
// ---------------------------------------------------------------------------
function synthFX(events, N, opts = {}) {
  const bus = new Bus(N);
  const rng = mulberry32(opts.seed || 13131);
  for (const ev of events) {
    const start = Math.round(ev.t * SR);
    if (ev.type === 'riser') {
      const dur = ev.dur;
      const len = Math.min(Math.round(dur * SR), N - start);
      if (len <= 0) continue;
      const bufL = new Float32Array(len), bufR = new Float32Array(len);
      const fc0 = ev.fc0 || 220, fc1 = ev.fc1 || 7000;
      const q = ev.q || 1.3;
      const toneMidi0 = ev.toneMidi0 !== undefined ? ev.toneMidi0 : 52;
      const toneMidi1 = ev.toneMidi1 !== undefined ? ev.toneMidi1 : 64;
      const f0 = midiToFreq(toneMidi0), f1 = midiToFreq(toneMidi1);
      const sL = new SVF(fc0, q), sR = new SVF(fc0, q);
      const tLp = new SVF(1800, 0.8), tRp = new SVF(1800, 0.8);
      let p1 = 0, p2 = 0;
      const nFade = Math.round(0.008 * SR);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        if ((i & 31) === 0) {
          const fc = fc0 * Math.pow(fc1 / fc0, Math.pow(u, 1.15));
          sL.set(fc, q); sR.set(fc, q);
        }
        const nL = rng() * 2 - 1, nR = rng() * 2 - 1;
        const envN = Math.pow(u, 2.4) * (ev.noiseGain !== undefined ? ev.noiseGain : 0.75);
        let nl = sL.band(nL) * 1.9 * envN;
        let nr = sR.band(nR) * 1.9 * envN;
        // tonal part: saw pair gliding up an octave
        const f = f0 * Math.pow(f1 / f0, u);
        const dt = f / SR;
        p1 += dt; if (p1 >= 1) p1 -= 1;
        p2 += dt * 1.005; if (p2 >= 1) p2 -= 1;
        const tone = (sawSample(p1, dt) + sawSample(p2, dt * 1.005)) * 0.35;
        const envT = Math.pow(u, 2.0) * (ev.toneGain !== undefined ? ev.toneGain : 0.5);
        const tl = tLp.lp(tone) * envT, tr = tRp.lp(tone) * envT;
        let fade = 1;
        if (i > len - nFade) fade = (len - i) / nFade;
        bufL[i] = (nl + tl) * fade;
        bufR[i] = (nr + tr) * fade;
      }
      addStereo(bus, start, bufL, bufR, ev.gain !== undefined ? ev.gain : 1);
    } else if (ev.type === 'downlifter') {
      const dur = ev.dur || 2.0;
      const len = Math.min(Math.round(dur * SR), N - start);
      if (len <= 0) continue;
      const bufL = new Float32Array(len), bufR = new Float32Array(len);
      const fc0 = ev.fc0 || 5200, fc1 = ev.fc1 || 220;
      const sL = new SVF(fc0, 1.1), sR = new SVF(fc0, 1.1);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const u = i / len;
        if ((i & 31) === 0) {
          const fc = fc0 * Math.pow(fc1 / fc0, Math.pow(u, 0.8));
          sL.set(fc, 1.1); sR.set(fc, 1.1);
        }
        const env = (1 - Math.exp(-t / 0.01)) * Math.exp(-t / (dur * 0.35));
        const fade = i > len - 1500 ? (len - i) / 1500 : 1;
        bufL[i] = sL.band(rng() * 2 - 1) * 1.6 * env * fade;
        bufR[i] = sR.band(rng() * 2 - 1) * 1.6 * env * fade;
      }
      addStereo(bus, start, bufL, bufR, ev.gain !== undefined ? ev.gain : 1);
    } else if (ev.type === 'impact') {
      const len = Math.min(Math.round(1.8 * SR), N - start);
      if (len <= 0) continue;
      const buf = new Float32Array(len);
      let phase = 0;
      const lp = new Biquad('lp', 1500, 0.7);
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const f = 36 + 55 * Math.exp(-t / 0.12);
        phase += f / SR;
        const s = Math.sin(TAU * phase);
        const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.38);
        const thump = lp.process(rng() * 2 - 1) * Math.exp(-t / 0.02) * 0.25;
        const fade = i > len - 2500 ? (len - i) / 2500 : 1;
        buf[i] = Math.tanh((s * 0.9 + thump) * 1.3) * env * fade;
      }
      addMonoCenter(bus, start, buf, ev.gain !== undefined ? ev.gain : 1);
    }
  }
  return bus;
}

module.exports = {
  Bus, panGains, addMonoCenter, addMonoPanned, addStereo, normalizePeak,
  synthKick, synthSnare, synthClap, synthHat, synthTamb, synthToms, synthCrash,
  synthBass, synthPad, synthArp, synthLead, synthBell, synthFX,
};
