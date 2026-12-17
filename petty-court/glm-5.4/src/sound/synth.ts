export const SAMPLE_RATE = 44100;

export type SoundName =
  | 'tap' | 'pop' | 'tick' | 'gavel' | 'stamp' | 'whoosh' | 'drumroll' | 'stingGuilty' | 'stingClear'
  | 'ding' | 'served' | 'paper' | 'applause' | 'rise' | 'error' | 'boop' | 'heartbeat';

const SR = SAMPLE_RATE;
const TAU = Math.PI * 2;
const EDGE = 64;

type Fn = (t: number) => number;
type Env = Fn | Float32Array | number[];
type Wave = (phase: number) => number;

const sine: Wave = (p) => Math.sin(p * TAU);
const saw: Wave = (p) => 2 * p - 1;
const square: Wave = (p) => (p < 0.5 ? 1 : -1);
const triangle: Wave = (p) => (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4);

const buffer = (seconds: number): Float32Array => new Float32Array(Math.round(seconds * SR));
const pole = (hz: number): number => 1 - Math.exp((-TAU * hz) / SR);
const up = (x: number): number => Math.sin((Math.PI / 2) * x) ** 2;
const down = (x: number): number => Math.cos((Math.PI / 2) * x) ** 2;
const perc = (atk: number, a: number, tauA: number, b = 0, tauB = tauA): number[] => [atk, a, tauA, b, tauB];
const shape = (len: number, [atk, a, tauA, b, tauB]: number[]): Float32Array => {
  const e = new Float32Array(len);
  const n = Math.min(len, Math.round(atk * SR));
  let va = 1;
  let vb = 1;
  const da = Math.exp(-1 / (tauA * SR));
  const db = Math.exp(-1 / (tauB * SR));
  for (let i = 0; i < len; i++) {
    e[i] = (i < n ? up(i / n) : 1) * (a * va + b * vb);
    va *= da;
    vb *= db;
  }
  return e;
};
const curve = (amp: Env, len: number): Float32Array | null =>
  typeof amp === 'function' ? null : Array.isArray(amp) ? shape(len, amp) : amp;
const glide = (from: number, to: number, over: number): Fn => (t) =>
  t >= over ? to : from * Math.pow(to / from, t / over);
const hump = (peakAt: number, total: number): Fn => (t) =>
  t <= 0 ? 0 : t < peakAt ? up(t / peakAt) : t < total ? down((t - peakAt) / (total - peakAt)) : 0;
const note = (hold: number, atk: number, rel: number): Fn => (t) =>
  (t < atk ? up(t / atk) : 1) * (t < hold ? 1 : t < hold + rel ? down((t - hold) / rel) : 0);

function tone(out: Float32Array, wave: Wave, freq: Fn, amp: Env, at = 0, gain = 1, len = out.length - at): void {
  let p = 0;
  const end = at + Math.min(out.length - at, Math.round(len));
  const e = curve(amp, end - at);
  for (let i = at; i < end; i++) {
    const t = (i - at) / SR;
    out[i] += wave(p) * (e ? e[i - at] : (amp as Fn)(t)) * gain;
    p += freq(t) / SR;
    if (p >= 1) p -= 1;
  }
}

function noise(out: Float32Array, amp: Env, low: number | Fn, high: number, at = 0, gain = 1,
  len = out.length - at, rough = 0): void {
  let l1 = 0;
  let l2 = 0;
  let h1 = 0;
  let h2 = 0;
  let r = 0;
  const end = at + Math.min(out.length - at, Math.round(len));
  const e = curve(amp, end - at);
  const kh = pole(high);
  const kr = pole(150);
  const k0 = typeof low === 'number' ? pole(low) : 0;
  for (let i = at; i < end; i++) {
    const j = i - at;
    const k = k0 || pole((low as Fn)(j / SR));
    l1 += k * (Math.random() * 2 - 1 - l1);
    l2 += k * (l1 - l2);
    h1 += kh * (l2 - h1);
    const hp = l2 - h1;
    h2 += kh * (hp - h2);
    let g = (e ? e[j] : (amp as Fn)(j / SR)) * gain;
    if (rough > 0) {
      r += kr * (Math.random() * 2 - 1 - r);
      g *= 1 - rough + rough * (0.5 + 2.5 * r);
    }
    out[i] += (hp - h2) * g;
  }
}

function lowpass(out: Float32Array, cutoff: Fn, src: Float32Array, gain = 1): void {
  let lp = 0;
  for (let i = 0; i < src.length && i < out.length; i++) {
    lp += pole(cutoff(i / SR)) * (src[i] - lp);
    out[i] += lp * gain;
  }
}

function finish(out: Float32Array, peak: number, release = 0.005): Float32Array {
  const n = out.length;
  const fadeIn = Math.round(0.003 * SR);
  const fadeOut = Math.max(EDGE + 1, Math.round(release * SR));
  let mean = 0;
  for (let i = 0; i < n; i++) mean += out[i];
  mean /= n;
  let max = 0;
  for (let i = 0; i < n; i++) {
    let g = i < EDGE ? 0 : i < fadeIn ? up((i - EDGE) / (fadeIn - EDGE)) : 1;
    if (i >= n - fadeOut) g *= up(Math.max(0, (n - EDGE - i) / (fadeOut - EDGE)));
    out[i] = (out[i] - mean) * g;
    const a = Math.abs(out[i]);
    if (a > max) max = a;
  }
  if (max > 0) for (let i = 0; i < n; i++) out[i] *= peak / max;
  return out;
}

function bell(out: Float32Array, freq: number, at: number, gain: number, tau: number): void {
  const partials = [[1, 1, 1], [2, 0.25, 0.5], [2.76, 0.35, 0.35], [5.4, 0.12, 0.2]];
  for (const [ratio, amp, len] of partials) {
    tone(out, sine, () => freq * ratio, perc(0.001, 1, tau * len), at, gain * amp, tau * len * 6 * SR);
  }
}

function knock(out: Float32Array, at: number, gain: number, pitch: number): void {
  const len = Math.round(0.3 * SR);
  tone(out, sine, glide(pitch * 1.5, pitch, 0.03), perc(0.002, 0.7, 0.045, 0.3, 0.13), at, gain, len);
  const modes = [[2.9, 0.55, 0.035], [6.1, 0.45, 0.025], [11.7, 0.3, 0.015]];
  for (const [ratio, amp, tau] of modes) {
    tone(out, sine, () => pitch * ratio, perc(0.001, 1, tau), at, gain * amp, len);
  }
  noise(out, perc(0.0005, 1, 0.008), 6000, 500, at, gain * 2.4, len);
}

const tap = () => {
  const out = buffer(0.05);
  tone(out, sine, glide(1400, 950, 0.012), perc(0.001, 1, 0.01));
  noise(out, perc(0.001, 1, 0.004), 6000, 1500, 0, 0.8, Math.round(0.02 * SR));
  return finish(out, 0.6);
};

const pop = () => {
  const out = buffer(0.1);
  const env = perc(0.002, 1, 0.03);
  tone(out, sine, glide(320, 1000, 0.07), env);
  tone(out, sine, glide(640, 2000, 0.07), env, 0, 0.2);
  return finish(out, 0.65);
};

const tick = () => {
  const out = buffer(0.03);
  noise(out, perc(0.0003, 1, 0.003), 9000, 2500, 0, 1.6);
  tone(out, sine, glide(3600, 2800, 0.005), perc(0.0003, 1, 0.0025), 0, 0.25);
  return finish(out, 0.6);
};

const gavel = () => {
  const out = buffer(0.45);
  knock(out, 0, 1, 150);
  knock(out, Math.round(0.14 * SR), 0.85, 150);
  return finish(out, 0.85);
};

const stamp = () => {
  const out = buffer(0.3);
  const env = perc(0.003, 0.7, 0.035, 0.3, 0.09);
  tone(out, sine, glide(105, 80, 0.05), env);
  tone(out, triangle, glide(105, 80, 0.05), env, 0, 0.5);
  noise(out, perc(0.001, 1, 0.02), 3000, 150, 0, 4);
  noise(out, perc(0.0005, 1, 0.0025), 9000, 3000, 0, 2.5, Math.round(0.02 * SR));
  return finish(out, 0.8);
};

const whoosh = () => {
  const out = buffer(0.28);
  const peakAt = 0.12;
  const sweep = (from: number, to: number, back: number): Fn => (t) =>
    t < peakAt ? glide(from, to, peakAt)(t) : glide(to, back, 0.28 - peakAt)(t - peakAt);
  noise(out, hump(peakAt, 0.28), sweep(250, 3500, 350), 150);
  tone(out, sine, sweep(150, 600, 150), hump(peakAt, 0.28), 0, 0.25);
  return finish(out, 0.65);
};

const drumroll = () => {
  const out = buffer(1.8);
  const len = Math.round(0.05 * SR);
  const hit = shape(len, perc(0.0005, 1, 0.012));
  const body = shape(len, perc(0.001, 1, 0.015));
  for (let t = 0.004; t < 1.76; t += 0.042) {
    const at = Math.round(t * SR);
    const g = 0.2 * Math.pow(5, t / 1.8) * (0.85 + Math.random() * 0.3);
    noise(out, hit, 5000, 600, at, g * 2.2, len);
    tone(out, sine, glide(280, 190, 0.01), body, at, g * 0.25, len);
  }
  return finish(out, 0.8);
};

const stingGuilty = () => {
  const out = buffer(1.6);
  const chord = buffer(1.6);
  const env = shape(chord.length, perc(0, 0.6, 0.3, 0.4, 0.7));
  for (const f of [98, 146.83, 196, 233.08]) {
    tone(chord, saw, () => f * 0.996, env, 0, 0.35);
    tone(chord, saw, () => f * 1.004, env, 0, 0.35);
    tone(chord, triangle, () => f * 2, env, 0, 0.25);
  }
  lowpass(out, glide(3500, 350, 1.6), chord, 1.5);
  const sub = perc(0.003, 0.7, 0.25, 0.3, 0.5);
  tone(out, triangle, glide(70, 44, 0.1), sub, 0, 0.6);
  tone(out, sine, glide(70, 44, 0.1), sub, 0, 0.6);
  noise(out, perc(0.001, 1, 0.03), 3000, 200, 0, 3);
  return finish(out, 0.85, 0.2);
};

const stingClear = () => {
  const out = buffer(1.3);
  const notes = [[523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.27], [1318.5, 0.42]];
  for (const [f, at] of notes) bell(out, f, Math.round(at * SR), 0.7, 0.45);
  return finish(out, 0.7, 0.25);
};

const ding = () => {
  const out = buffer(1);
  bell(out, 1174.66, 0, 1, 0.35);
  return finish(out, 0.7, 0.2);
};

const served = () => {
  const out = buffer(0.8);
  const raw = buffer(0.8);
  const tones = [[740, 0, 0.2, 0], [587, 0.24, 0.22, 0], [494, 0.5, 0.3, 1]];
  for (const [f, at, dur, wah] of tones) {
    const freq = (t: number): number => f * Math.pow(0.92, t / dur) * (wah ? 1 + 0.04 * Math.sin(TAU * 9 * t) : 1);
    const env = note(dur - 0.04, 0.004, 0.04);
    const s = Math.round(at * SR);
    tone(raw, square, freq, env, s, 0.35);
    tone(out, triangle, freq, env, s, 0.9);
  }
  lowpass(out, () => 3500, raw);
  return finish(out, 0.6, 0.02);
};

const paper = () => {
  const out = buffer(0.2);
  noise(out, hump(0.05, 0.2), 9000, 3000, 0, 1, out.length, 0.8);
  return finish(out, 0.6);
};

const applause = () => {
  const out = buffer(1.8);
  const len = Math.round(0.045 * SR);
  const claps = [0.006, 0.0087, 0.0113, 0.014].map((tau) => shape(len, perc(0.0005, 1, tau)));
  for (let k = 0; k < 170; k++) {
    const x = (1 - Math.sqrt(1 - 0.96 * Math.random())) / 0.8;
    const g = (0.4 + Math.random() * 0.6) * (1 - 0.6 * x);
    const low = 2500 + Math.random() * 3500;
    const hp = 500 + Math.random() * 700;
    noise(out, claps[Math.random() * 4 | 0], low, hp, Math.round(x * 1.7 * SR), g, len);
  }
  noise(out, perc(0.03, 1, 0.9), 1400, 200, 0, 2, out.length, 0.6);
  return finish(out, 0.75, 0.15);
};

const rise = () => {
  const out = buffer(1);
  const env = (t: number): number => Math.pow(t, 1.5) * (1 - 0.25 * Math.sin(TAU * 7 * t));
  tone(out, triangle, glide(180, 1100, 1), env);
  tone(out, sine, glide(90, 550, 1), env, 0, 0.6);
  noise(out, (t) => t * t, glide(400, 6000, 1), 200, 0, 0.5);
  return finish(out, 0.75);
};

const error = () => {
  const out = buffer(0.25);
  const raw = buffer(0.25);
  const env = note(0.07, 0.003, 0.015);
  tone(raw, square, () => 110, env);
  tone(raw, square, () => 98, env, Math.round(0.125 * SR));
  lowpass(out, () => 1500, raw);
  return finish(out, 0.6, 0.01);
};

const boop = () => {
  const out = buffer(0.07);
  tone(out, sine, glide(560, 500, 0.07), perc(0.004, 1, 0.02));
  return finish(out, 0.6);
};

const heartbeat = () => {
  const out = buffer(0.55);
  const thump = (at: number, gain: number, f: number, tau: number) => {
    const env = shape(Math.round(0.2 * SR), perc(0.005, 1, tau));
    const s = Math.round(at * SR);
    const freq = glide(f * 1.5, f, 0.08);
    tone(out, sine, freq, env, s, gain, Math.round(0.2 * SR));
    tone(out, triangle, freq, env, s, gain, Math.round(0.2 * SR));
    noise(out, env, 350, 50, s, gain * 20, Math.round(0.15 * SR));
  };
  thump(0, 1, 52, 0.08);
  thump(0.17, 0.75, 60, 0.06);
  return finish(out, 0.75);
};

export const SYNTHS: Record<SoundName, () => Float32Array> = {
  tap, pop, tick, gavel, stamp, whoosh, drumroll,
  stingGuilty, stingClear, ding, served, paper, applause, rise, error, boop, heartbeat,
};

export function encodeWav(samples: Float32Array): Uint8Array {
  const n = samples.length;
  const bytes = new Uint8Array(44 + n * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i);
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SR, true);
  view.setUint32(28, SR * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(x * 32767), true);
  }
  return bytes;
}

export function toBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const n = bytes.length;
  const end = n - (n % 3);
  const parts: string[] = [];
  for (let i = 0; i < end; i += 3) {
    const t = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    parts.push(chars[t >> 18] + chars[(t >> 12) & 63] + chars[(t >> 6) & 63] + chars[t & 63]);
  }
  if (end < n) {
    const t = (bytes[end] << 16) | ((end + 1 < n ? bytes[end + 1] : 0) << 8);
    const quad = chars[t >> 18] + chars[(t >> 12) & 63] + chars[(t >> 6) & 63] + chars[t & 63];
    parts.push(quad.slice(0, n - end + 1) + '='.repeat(3 - (n - end)));
  }
  return parts.join('');
}
