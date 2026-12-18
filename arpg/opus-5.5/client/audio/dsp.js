// Low-level DSP helpers shared by sfx, music and ambience.
// Everything here works with any BaseAudioContext (live or offline); buffers are cached per context.

const caches = new WeakMap();
export function cacheOf(ctx) {
  let c = caches.get(ctx);
  if (!c) { c = { ks: new Map() }; caches.set(ctx, c); }
  return c;
}

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const chance = (p) => Math.random() < p;

function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

function normalizeRms(d, target) {
  let s = 0;
  for (let i = 0; i < d.length; i++) s += d[i] * d[i];
  const k = target / Math.sqrt(s / d.length || 1e-9);
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k));
}

/** Shared looping noise buffers: white, pink, brown, crackle (sparse pops), dust (dense tiny ticks). */
export function noiseBuffer(ctx, color = 'white') {
  const c = cacheOf(ctx);
  const key = 'n_' + color;
  if (c[key]) return c[key];
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.5);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const rnd = lcg(color.length * 7919 + 17);
  if (color === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd();
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = b0 + b1 + b2 + w * 0.1848;
    }
    normalizeRms(d, 0.3);
  } else if (color === 'brown') {
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * rnd()) / 1.02;
      d[i] = last;
    }
    // remove DC drift
    let m = 0; for (let i = 0; i < len; i++) m += d[i]; m /= len;
    for (let i = 0; i < len; i++) d[i] -= m;
    normalizeRms(d, 0.3);
  } else if (color === 'crackle' || color === 'dust') {
    const rate = color === 'crackle' ? 28 : 220; // events per second
    const p = rate / sr;
    let i = 0;
    while (i < len) {
      if (Math.random() < p * 1) {
        const amp = color === 'crackle' ? Math.pow(Math.random(), 2.2) : Math.pow(Math.random(), 3) * 0.6;
        const n = Math.floor(sr * (color === 'crackle' ? rand(0.0008, 0.004) : rand(0.0002, 0.0012)));
        for (let k = 0; k < n && i + k < len; k++) {
          d[i + k] += rnd() * amp * Math.exp(-5 * k / n);
        }
        i += n;
      } else i++;
    }
    let mx = 0; for (let j = 0; j < len; j++) mx = Math.max(mx, Math.abs(d[j]));
    const k = 0.95 / (mx || 1); for (let j = 0; j < len; j++) d[j] *= k;
  } else {
    for (let i = 0; i < len; i++) d[i] = rnd();
    normalizeRms(d, 0.3);
  }
  c[key] = buf;
  return buf;
}

/** Cached PeriodicWaves for richer oscillator timbres. */
const WAVES = {
  organ: [0, 1, 0.75, 0.45, 0.5, 0.12, 0.28, 0.05, 0.22, 0.03, 0.08, 0, 0.06],
  reed: [0, 1, 0.15, 0.55, 0.08, 0.3, 0.05, 0.16, 0.03, 0.08],
  soft: [0, 1, 0.22, 0.08, 0.03, 0.01],
  brass: Array.from({ length: 24 }, (_, i) => (i === 0 ? 0 : 1 / Math.pow(i, 1.15))),
  hollow: [0, 1, 0, 0.33, 0, 0.18, 0, 0.1, 0, 0.05],
  glass: [0, 1, 0, 0, 0.3, 0, 0, 0, 0.12, 0, 0, 0, 0, 0, 0, 0, 0.05],
};
export function wave(ctx, name) {
  const c = cacheOf(ctx);
  const key = 'w_' + name;
  if (c[key]) return c[key];
  const amps = WAVES[name] || WAVES.soft;
  const real = new Float32Array(amps.length);
  const imag = new Float32Array(amps);
  c[key] = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  return c[key];
}

/** Soft-clip waveshaper curve (cached). */
export function shaperCurve(ctx, drive = 4) {
  const c = cacheOf(ctx);
  const key = 'sh_' + drive;
  if (c[key]) return c[key];
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  c[key] = curve;
  return curve;
}

/** Generated stereo impulse response: pre-delay, early reflections, dark diffuse tail. */
export function impulseResponse(ctx, seconds = 3.2, t60 = 2.8) {
  const c = cacheOf(ctx);
  const key = 'ir_' + seconds + '_' + t60;
  if (c[key]) return c[key];
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const pre = Math.floor(sr * 0.018);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const rnd = lcg(991 + ch * 31337);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr;
      const env = Math.exp((-6.9 * t) / t60) * Math.min(1, t / 0.04 + 0.25);
      // tail gets darker over time (air absorption)
      const a = 0.25 + 0.7 * Math.min(1, t / (t60 * 0.7));
      lp += (1 - a) * (rnd() - lp);
      d[i] = lp * env * (1 + a * 1.5);
    }
    // fade the last 15% so the truncated tail ends smoothly
    const fl = Math.floor(len * 0.15);
    for (let i = 0; i < fl; i++) d[len - 1 - i] *= i / fl;
    // early reflections
    for (let k = 0; k < 10; k++) {
      const pos = pre + Math.floor(sr * (0.006 + Math.random() * 0.075));
      if (pos < len) d[pos] += (Math.random() < 0.5 ? -1 : 1) * rand(0.15, 0.5) * (1 - k / 12);
    }
  }
  c[key] = buf;
  return buf;
}

/**
 * Karplus-Strong plucked string, rendered once per (kind, midi) and cached.
 * Returns { buf, rate } — play the buffer at playbackRate `rate` for exact pitch.
 */
export function ksPluck(ctx, midi, kind = 'harp') {
  const c = cacheOf(ctx);
  const key = kind + midi;
  let e = c.ks.get(key);
  if (e) return e;
  const sr = 32000;
  const f = mtof(midi);
  const P = {
    harp: { dur: 2.6, t60: 3.2, soft: 0.35, b: 0.5, pickPos: 0 },
    lute: { dur: 1.8, t60: 1.6, soft: 0.75, b: 0.42, pickPos: 0.18 },
    bow: { dur: 0.9, t60: 0.6, soft: 0.9, b: 0.3, pickPos: 0.5 },
    bass: { dur: 1.2, t60: 0.9, soft: 0.3, b: 0.5, pickPos: 0 },
  }[kind] || { dur: 2, t60: 2, soft: 0.5, b: 0.5, pickPos: 0 };
  const b = P.b;
  const N = Math.max(2, Math.floor(sr / f - b));
  const real = sr / (N + b);
  const len = Math.floor(sr * P.dur);
  const y = new Float32Array(len);
  const rnd = lcg(midi * 131 + kind.length);
  let lp = 0;
  const ex = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    lp += P.soft * (rnd() - lp);
    ex[i] = lp;
  }
  if (P.pickPos > 0) {
    const off = Math.max(1, Math.floor(N * P.pickPos));
    for (let i = N - 1; i >= off; i--) ex[i] -= ex[i - off];
  }
  let m = 0; for (let i = 0; i < N; i++) m += ex[i]; m /= N;
  for (let i = 0; i < N; i++) y[i] = ex[i] - m;
  const rho = Math.pow(10, -3 / (P.t60 * real));
  for (let i = N; i < len; i++) {
    const a = y[i - N];
    const bb = i - N - 1 >= 0 ? y[i - N - 1] : 0;
    y[i] = rho * (a * (1 - b) + bb * b);
  }
  const fade = Math.floor(sr * 0.08);
  for (let i = 0; i < fade; i++) y[len - 1 - i] *= i / fade;
  let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(y[i]));
  const k = 0.9 / (mx || 1);
  for (let i = 0; i < len; i++) y[i] *= k;
  const buf = ctx.createBuffer(1, len, sr);
  buf.getChannelData(0).set(y);
  e = { buf, rate: f / real, dur: P.dur };
  c.ks.set(key, e);
  return e;
}
