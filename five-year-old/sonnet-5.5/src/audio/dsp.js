// Pure DSP helpers. No WebAudio, no DOM: everything here also runs in Node.

export const TAU = Math.PI * 2;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Piecewise linear curve through [[x, y], ...] (x ascending). */
export function curve(points) {
  if (typeof points === 'number') return () => points;
  const n = points.length;
  let k = 0;
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    if (x < points[k][0]) k = 0;
    while (x > points[k + 1][0]) k++;
    const a = points[k];
    const b = points[k + 1];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
  };
}

/** Smooth random signal in [-1, 1] changing `rate` times per second. */
export function wander(rng, rate, seconds = 6) {
  const n = Math.ceil(rate * seconds) + 3;
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = rng() * 2 - 1;
  return (ts) => {
    const x = Math.max(0, ts * rate);
    const i = Math.floor(x) % (n - 1);
    let f = x - Math.floor(x);
    f = f * f * (3 - 2 * f);
    return v[i] + (v[i + 1] - v[i]) * f;
  };
}

export class Biquad {
  constructor() {
    this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0;
    this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
  }
  _set(b0, b1, b2, a0, a1, a2) {
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  bp(f, q, sr) {
    const w = (TAU * clamp(f, 20, sr * 0.45)) / sr;
    const al = Math.sin(w) / (2 * q);
    return this._set(al, 0, -al, 1 + al, -2 * Math.cos(w), 1 - al);
  }
  lp(f, q, sr) {
    const w = (TAU * clamp(f, 20, sr * 0.45)) / sr;
    const al = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    return this._set((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  }
  hp(f, q, sr) {
    const w = (TAU * clamp(f, 10, sr * 0.45)) / sr;
    const al = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    return this._set((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  }
  run(x) {
    let y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    if (y < 1e-18 && y > -1e-18) y = 0;
    this.x2 = this.x1; this.x1 = x;
    this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Sine-partial tone with a frequency curve. Times in seconds; curves use 0..1 of dur. */
export function tone(out, sr, { at = 0, dur, f, amp = [[0, 1], [1, 0]], harm = [[1, 1]], vib = [0, 0], gain = 1, attack = 0.004, release = 0.012 }) {
  const start = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - start);
  const fc = curve(f);
  const ac = curve(amp);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const ts = i / sr;
    let hz = fc(t);
    if (vib[1]) hz *= 1 + vib[1] * Math.sin(TAU * vib[0] * ts);
    ph += hz / sr;
    let y = 0;
    for (let h = 0; h < harm.length; h++) {
      if (hz * harm[h][0] < sr * 0.45) y += harm[h][1] * Math.sin(TAU * ph * harm[h][0]);
    }
    const edge = Math.min(1, ts / attack, (n - i) / sr / release);
    out[start + i] += y * ac(t) * edge * gain;
  }
}

/** Struck-bell / bar: decaying partials [[ratio, amp, decayMul]]. */
export function bell(out, sr, { at = 0, f, dur = 0.8, decay = 0.25, gain = 1, attack = 0.002, partials = [[1, 1, 1], [2.76, 0.35, 0.45], [5.4, 0.12, 0.25]], vib = [0, 0] }) {
  const start = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - start);
  if (n <= 0) return;
  const rel = Math.min(0.04, dur * 0.3) * sr;
  for (const [ratio, a, dm = 1] of partials) {
    const hz = f * ratio;
    if (hz > sr * 0.45) continue;
    const w = (TAU * hz) / sr;
    const k = Math.exp(-1 / (decay * dm * sr));
    let e = a * gain;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      ph += vib[1] ? w * (1 + vib[1] * Math.sin((TAU * vib[0] * i) / sr)) : w;
      let v = e * Math.sin(ph);
      const ts = i / sr;
      if (ts < attack) v *= ts / attack;
      if (n - i < rel) v *= (n - i) / rel;
      out[start + i] += v;
      e *= k;
      if (e < 1e-5) break;
    }
  }
}

/** Filtered noise with time-varying centre frequency and amplitude. */
export function noise(out, sr, rng, { at = 0, dur, type = 'bp', f = 1000, q = 1, amp = [[0, 0], [0.1, 1], [1, 0]], gain = 1 }) {
  const start = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - start);
  const fc = curve(f);
  const ac = curve(amp);
  const bq = new Biquad();
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if ((i & 31) === 0) bq[type](fc(t), q, sr);
    const edge = Math.min(1, i / (0.001 * sr), (n - i) / (0.004 * sr));
    out[start + i] += bq.run(rng() * 2 - 1) * ac(t) * gain * edge;
  }
}

/** A water bubble: sine whose pitch rises while it decays. */
export function blip(out, sr, { at = 0, f0, f1, dur, gain = 1, attack = 0.004, harm2 = 0.15, shape = 1 }) {
  const start = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - start);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const hz = f0 * Math.pow(f1 / f0, Math.pow(t, shape));
    ph += (TAU * hz) / sr;
    const env = Math.min(1, i / (attack * sr)) * Math.pow(1 - t, 1.6);
    out[start + i] += (Math.sin(ph) + harm2 * Math.sin(2 * ph)) * env * gain;
  }
}

/** Feedback echo, in place. */
export function echo(out, sr, time = 0.12, fb = 0.3, mix = 0.35) {
  const d = Math.max(1, Math.round(time * sr));
  const line = new Float32Array(d);
  let idx = 0;
  let lpz = 0;
  for (let i = 0; i < out.length; i++) {
    const wet = line[idx];
    lpz += 0.45 * (wet - lpz);
    line[idx] = out[i] + lpz * fb;
    out[i] += wet * mix;
    idx = (idx + 1) % d;
  }
  return out;
}

/** Loudest 100 ms RMS after a gentle 120 Hz high-pass (roughly what small speakers give). */
export function loudness(buf, sr) {
  const hp = new Biquad().hp(120, 0.7, sr);
  const hop = Math.round(sr * 0.025);
  const blocks = [];
  let acc = 0;
  for (let i = 0; i < buf.length; i++) {
    const y = hp.run(buf[i]);
    acc += y * y;
    if ((i + 1) % hop === 0 || i === buf.length - 1) { blocks.push(acc); acc = 0; }
  }
  let best = 0;
  for (let i = 0; i < blocks.length; i++) {
    const s = blocks[i] + (blocks[i + 1] || 0) + (blocks[i + 2] || 0) + (blocks[i + 3] || 0);
    if (s > best) best = s;
  }
  return Math.sqrt(best / (hop * 4));
}

function dcBlock(buf, sr, f = 28) {
  const hp = new Biquad().hp(f, 0.707, sr);
  for (let i = 0; i < buf.length; i++) buf[i] = hp.run(buf[i]);
}

/**
 * Make a raw synthesis buffer safe and consistent: DC removal, loudness normalisation,
 * soft peak limiting, click-free edges. NaNs are zeroed.
 */
export function finalize(buf, sr, { target = 0.2, fadeIn = 0.0015, fadeOut = 0.012 } = {}) {
  for (let i = 0; i < buf.length; i++) if (!Number.isFinite(buf[i])) buf[i] = 0;
  dcBlock(buf, sr);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak < 1e-6) return buf;
  const loud = loudness(buf, sr) || peak * 0.3;
  // never push peaks more than ~6 dB into the soft knee, however spiky the sound is
  const g = Math.min(target / loud, 1.8 / peak);
  const knee = 0.6;
  const room = 0.27;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i] * g;
    const a = Math.abs(x);
    buf[i] = a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  }
  dcBlock(buf, sr, 20);
  // the high-pass can overshoot a squashed waveform; keep some headroom
  peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak > 0.93) for (let i = 0; i < buf.length; i++) buf[i] *= 0.93 / peak;
  const fi = Math.max(1, Math.round(fadeIn * sr));
  const fo = Math.max(1, Math.round(Math.min(fadeOut * sr, buf.length / 3)));
  for (let i = 0; i < fi && i < buf.length; i++) buf[i] *= i / fi;
  for (let i = 0; i < fo; i++) buf[buf.length - 1 - i] *= i / fo;
  return buf;
}
