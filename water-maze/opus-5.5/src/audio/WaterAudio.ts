/**
 * WaterAudio: everything you hear is synthesised here, nothing is loaded.
 *
 *   water  five seamless loops (stream, trickle, gurgle, splash, pink noise) written
 *          once at start out of thousands of Minnaert bubbles, then mixed, filtered and
 *          pitched by the simulation, plus live one-shot bubbles on top
 *   notes  modal mallets on an 84 bpm grid, one per newly wetted cell (thinned out)
 *   pad    a PADsynth ensemble tone, re-voiced on every chord change
 *   room   one generated impulse response and a ping-pong echo for the notes
 *
 * `buildWaterGraph` works on any BaseAudioContext and takes every time from the context
 * clock (or an explicit argument), so a session can be replayed into an
 * OfflineAudioContext sample for sample. Randomness is seeded.
 */

export interface AudioFrame {
  /** 0..1 how hard the tap is running right now */
  pour: number;
  /** 0..1 how much water is moving overall */
  flow: number;
  /** 0..1 turbulence, impacts, whitewater */
  splash: number;
  /** 0..1 fraction of the maze that is under water */
  fill: number;
  /** -1..1 horizontal centre of the action */
  pan: number;
  /** 0..1 how hard water is running out of the exit */
  exit: number;
}

export interface WaterGraph {
  /** Resolves when all loops and tones are rendered. Until then layers are silent. */
  ready: Promise<void>;
  /** Last node, already connected to ctx.destination. */
  output: GainNode;
  /** Pre-master busses, for solo renders or rebalancing. */
  buses: { water: GainNode; notes: GainNode; pad: GainNode };
  /** Main-thread cost of the pre-render. Complete once `ready` has resolved. */
  stats: { prerenderMs: number; longestSliceMs: number };
  update(f: AudioFrame, t?: number): void;
  cellReached(x: number, y: number, t?: number): void;
  solved(t?: number, silent?: boolean): void;
  inkArrived(t?: number, silent?: boolean): void;
  reset(t?: number): void;
  setVolume(v: number, t?: number): void;
  setPaused(p: boolean, t?: number): void;
}

type Rng = () => number;
type Task<T> = Generator<void, T, void>;

const TAU = Math.PI * 2;

const clamp = (v: number, lo: number, hi: number) => (v > lo ? (v < hi ? v : hi) : lo);
/** Clamp to 0..1; NaN becomes 0. */
const unit = (v: number) => clamp(v, 0, 1);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => {
  const u = unit(k);
  return u * u * (3 - 2 * u);
};
const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

function mulberry(seed: number): Rng {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------
// Offline synthesis. Every builder is a generator that yields between small pieces of work
// so that runSliced can spread it over many short slices of the main thread.
// ---------------------------------------------------------------------------------------

const SINE_SIZE = 8192;
const SINE_MASK = SINE_SIZE - 1;
let sineTable: Float32Array | null = null;
function sine(): Float32Array {
  if (!sineTable) {
    sineTable = new Float32Array(SINE_SIZE);
    for (let i = 0; i < SINE_SIZE; i++) sineTable[i] = Math.sin((i / SINE_SIZE) * TAU);
  }
  return sineTable;
}

/**
 * Damping (1/s) of an air bubble that rings at f Hz, after van den Doel:
 * f = 3/r and d = 0.13/r + 0.0072 r^-1.5 with r in metres.
 */
const bubbleDamping = (f: number) => 0.0433 * f + 0.00139 * f * Math.sqrt(f);

interface Bubble {
  at: number; // seconds
  f: number;
  amp: number;
  pan: number; // -1..1
  damp: number;
  rise: number; // relative pitch rise per decay time
}

/** Adds one bubble into a circular stereo buffer, so loops have no seam. */
function addBubble(L: Float32Array, R: Float32Array, sr: number, b: Bubble): void {
  const tab = sine();
  const n = L.length;
  let i = Math.floor(b.at * sr) % n;
  if (i < 0) i += n;
  // Level and a sub-millisecond arrival difference place it in the stereo field.
  const lag = Math.round(Math.abs(b.pan) * 0.0004 * sr);
  let j = i;
  if (b.pan > 0) i = (i + lag) % n;
  else j = (j + lag) % n;
  const a = ((b.pan * 0.85 + 1) * Math.PI) / 4;
  const gl = Math.cos(a) * b.amp;
  const gr = Math.sin(a) * b.amp;
  let ph = 0;
  let inc = (b.f / sr) * SINE_SIZE;
  const bend = (inc * b.rise * b.damp) / sr;
  let e1 = 1;
  let e2 = 1;
  const k1 = Math.exp(-b.damp / sr);
  const k2 = Math.exp(-(b.damp + b.f * 2.2) / sr);
  // Quiet bubbles sink below the rest sooner, so they can be cut sooner.
  const len = Math.min(n - 1, Math.ceil((Math.log(Math.max(1.5, b.amp / 0.004)) * sr) / b.damp));
  for (let c = 0; c < len; c++) {
    const v = (e1 - e2) * tab[ph & SINE_MASK];
    L[i] += v * gl;
    R[j] += v * gr;
    ph += inc;
    inc += bend;
    e1 *= k1;
    e2 *= k2;
    if (++i === n) i = 0;
    if (++j === n) j = 0;
  }
}

/** Smooth random curve in 0..1 that is periodic over the loop. One value per 64 samples. */
const CTRL = 64;
function activityCurve(rng: Rng, n: number, sr: number, maxHz: number, depth: number): Float32Array {
  const m = Math.ceil(n / CTRL) + 1;
  const out = new Float32Array(m);
  const loop = n / sr;
  const waves = 14;
  for (let w = 0; w < waves; w++) {
    const cycles = Math.max(1, Math.round(loop * maxHz * ((w + rng()) / waves) ** 1.7));
    const ph = rng() * TAU;
    const g = 1 / Math.sqrt(1 + cycles / loop);
    const step = (TAU * cycles * CTRL) / n;
    for (let i = 0; i < m; i++) out[i] += g * Math.sin(ph + step * i);
  }
  let e = 0;
  for (let i = 0; i < m; i++) e += out[i] * out[i];
  const k = depth / Math.sqrt(e / m);
  for (let i = 0; i < m; i++) out[i] = 1 / (1 + Math.exp(-k * out[i]));
  return out;
}

interface Field {
  clusters: number; // per second
  kids: [number, number];
  spread: number; // seconds between siblings
  lo: number;
  hi: number;
  skew: number; // >1 favours low pitches
  alpha: number; // amplitude ~ f^-alpha
  tail: number; // bigger = fewer loud ones
  width: number;
  gain: number;
}

/** Bubbles come in little families of similar size, denser where the activity is high. */
function* bubbleField(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  rng: Rng,
  act: Float32Array,
  o: Field,
): Task<void> {
  const n = L.length;
  const dur = n / sr;
  const total = Math.round(o.clusters * dur);
  const ratio = Math.log(o.hi / o.lo);
  let work = 0;
  for (let c = 0; c < total; c++) {
    let at = rng() * dur;
    for (let tries = 0; tries < 6 && rng() > act[Math.floor((at * sr) / CTRL)]; tries++) at = rng() * dur;
    const parent = o.lo * Math.exp(ratio * rng() ** o.skew);
    const place = (rng() * 2 - 1) * o.width;
    const kids = o.kids[0] + Math.floor(rng() * (o.kids[1] - o.kids[0] + 1));
    const loud = (0.15 + rng() ** o.tail) * o.gain;
    for (let k = 0; k < kids; k++) {
      const f = clamp(parent * 2 ** ((rng() - 0.45) * 1.1), o.lo * 0.8, o.hi * 1.1);
      const damp = bubbleDamping(f) * (0.65 + rng() * 0.5);
      addBubble(L, R, sr, {
        at,
        f,
        amp: loud * (0.3 + 0.7 * rng()) * (1000 / f) ** o.alpha,
        pan: clamp(place + (rng() - 0.5) * 0.5, -1, 1),
        damp,
        rise: rng() < 0.12 ? 0.16 + rng() * 0.16 : 0.02 + rng() * 0.1,
      });
      work += sr / damp;
      at += -Math.log(1 - rng() * 0.98) * o.spread;
    }
    if (work > 60000) {
      work = 0;
      yield;
    }
  }
}

function rms(L: Float32Array, R: Float32Array): number {
  let e = 0;
  // Every third sample is plenty for a level estimate.
  for (let i = 0; i < L.length; i += 3) e += L[i] * L[i] + R[i] * R[i];
  return Math.sqrt((e * 3) / (2 * L.length)) || 1;
}

const LOOP_RMS = 0.1;

function normalise(L: Float32Array, R: Float32Array): void {
  const g = LOOP_RMS / rms(L, R);
  for (let i = 0; i < L.length; i++) {
    L[i] *= g;
    R[i] *= g;
  }
}

/** Two-pole lowpassed, one-pole highpassed noise steered by `act`. Returns its energy. */
function fillWash(
  out: Float32Array,
  sr: number,
  seed: number,
  act: Float32Array,
  blocks: number,
  dark: number,
  bright: number,
  hp: number,
  power: number,
): number {
  const khp = 1 - Math.exp((-TAU * hp) / sr);
  let s = seed;
  let a = 0;
  let b = 0;
  let c = 0;
  let e = 0;
  for (let i = 0, blk = 0; i < out.length; blk++) {
    const u = act[blk % blocks];
    const k = 1 - Math.exp((-TAU * lerp(dark, bright, u)) / sr);
    let g = u ** power;
    const dg = (act[(blk + 1) % blocks] ** power - g) / CTRL;
    const end = Math.min(i + CTRL, out.length);
    for (; i < end; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      a += (s * 4.656613e-10 - a) * k;
      b += (a - b) * k;
      c += (b - c) * khp;
      const v = (b - c) * g;
      g += dg;
      out[i] = v;
      e += v * v;
    }
  }
  return e;
}

/**
 * Band-shaped noise whose level and brightness follow `act`, mixed into the loop at
 * `level` times the RMS of what is already there. The head is crossfaded with the overrun
 * so the loop stays seamless.
 */
function* addWash(
  chans: [Float32Array, Float32Array],
  sr: number,
  rng: Rng,
  act: Float32Array,
  level: number,
  dark: number,
  bright: number,
  hp: number,
  power: number,
): Task<void> {
  const n = chans[0].length;
  const fade = Math.floor(sr * 0.25);
  const base = rms(chans[0], chans[1]);
  for (const ch of chans) {
    const tmp = new Float32Array(n + fade);
    const e = fillWash(tmp, sr, (rng() * 4294967296) | 0, act, Math.ceil(n / CTRL), dark, bright, hp, power);
    yield;
    const gain = (level * base) / Math.sqrt(e / tmp.length);
    closeLoop(tmp, n);
    for (let i = 0; i < n; i++) ch[i] += tmp[i] * gain;
    yield;
  }
}

// Nothing in the water reaches past 14 kHz, so its loops can be a third shorter in samples.
const WATER_RATE = 32000;
const TONE_RATE = 24000;

function stereo(ctx: BaseAudioContext, seconds: number, sr: number): [AudioBuffer, Float32Array, Float32Array] {
  const buf = ctx.createBuffer(2, Math.round(seconds * sr), sr);
  return [buf, buf.getChannelData(0), buf.getChannelData(1)];
}

/** The tap at full bore: a dense babble over a breathing wash. */
function* renderStream(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = WATER_RATE;
  const rng = mulberry(11);
  const [buf, L, R] = stereo(ctx, 8.71, sr);
  const act = activityCurve(rng, L.length, sr, 7, 1.1);
  yield* bubbleField(L, R, sr, rng, act, {
    clusters: 95, kids: [1, 5], spread: 0.018, lo: 480, hi: 5400, skew: 0.95, alpha: 0.4, tail: 4, width: 0.75, gain: 1,
  });
  yield* bubbleField(L, R, sr, rng, act, {
    clusters: 4, kids: [1, 4], spread: 0.05, lo: 280, hi: 900, skew: 1.1, alpha: 0.4, tail: 2, width: 0.5, gain: 0.6,
  });
  yield* addWash([L, R], sr, rng, act, 0.4, 900, 3400, 420, 1.3);
  normalise(L, R);
  return buf;
}

/** A thin thread of water: separate, clearly pitched drops and runs. */
function* renderTrickle(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = WATER_RATE;
  const rng = mulberry(23);
  const [buf, L, R] = stereo(ctx, 10.37, sr);
  const act = activityCurve(rng, L.length, sr, 4, 1.9);
  yield* bubbleField(L, R, sr, rng, act, {
    clusters: 13, kids: [1, 6], spread: 0.055, lo: 620, hi: 3900, skew: 1, alpha: 0.35, tail: 2.4, width: 0.9, gain: 1,
  });
  yield* bubbleField(L, R, sr, rng, act, {
    clusters: 30, kids: [1, 4], spread: 0.02, lo: 1500, hi: 5600, skew: 1, alpha: 0.6, tail: 4, width: 0.9, gain: 0.6,
  });
  yield* addWash([L, R], sr, rng, act, 0.1, 1200, 3600, 700, 1.6);
  normalise(L, R);
  return buf;
}

/** Air being swallowed by a filling chamber: trains of big bubbles, each a bit higher. */
function* renderGurgle(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = WATER_RATE;
  const rng = mulberry(37);
  const [buf, L, R] = stereo(ctx, 8.29, sr);
  const dur = L.length / sr;
  const act = activityCurve(rng, L.length, sr, 3, 1.5);
  for (let at = 0; at < dur - 0.2; at += 0.14 + rng() * 0.42) {
    const glugs = 2 + Math.floor(rng() * 6);
    const gap = 0.055 + rng() * 0.07;
    const pan = (rng() - 0.5) * 1.1;
    let f = 150 * 2 ** (rng() * 1.9);
    const loud = 0.25 + rng() ** 2;
    for (let g = 0; g < glugs; g++) {
      addBubble(L, R, sr, {
        at: at + g * gap * (0.85 + rng() * 0.3),
        f,
        amp: loud * (0.5 + rng() * 0.5) * (300 / f) ** 0.5,
        pan,
        damp: Math.max(15, bubbleDamping(f)) * (0.9 + rng() * 0.5),
        rise: 0.06 + rng() * 0.16,
      });
      f *= 1 + (rng() - 0.3) * 0.16;
    }
    yield;
  }
  yield* bubbleField(L, R, sr, rng, act, {
    clusters: 16, kids: [1, 4], spread: 0.04, lo: 380, hi: 1500, skew: 1.3, alpha: 0.9, tail: 2.5, width: 0.8, gain: 0.35,
  });
  yield* addWash([L, R], sr, rng, act, 0.3, 160, 420, 70, 1);
  normalise(L, R);
  return buf;
}

/** Noise whose brightness collapses as it falls back, added into a circular buffer. */
function addSpray(L: Float32Array, R: Float32Array, sr: number, at: number, size: number, pan: number, seed: number): void {
  const n = L.length;
  const len = Math.floor((0.12 + size * 0.34) * sr);
  const rise = 1 / ((0.012 + size * 0.016) * sr);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4) * size * 1.35;
  const gr = Math.sin(((pan + 1) * Math.PI) / 4) * size * 1.35;
  let j = Math.floor(at * sr) % n;
  let s = seed;
  let a1 = 0;
  let b1 = 0;
  let c1 = 0;
  let a2 = 0;
  let b2 = 0;
  let c2 = 0;
  for (let i = 0; i < len; i++) {
    const x = i / len;
    const env = Math.min(1, i * rise) * (1 - x) * (1 - x) * (1 - x);
    const k = 0.25 - 0.17 * x;
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    a1 += (s * 4.656613e-10 - a1) * k;
    b1 += (a1 - b1) * k;
    c1 += (b1 - c1) * 0.07;
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    a2 += (s * 4.656613e-10 - a2) * k;
    b2 += (a2 - b2) * k;
    c2 += (b2 - c2) * 0.07;
    L[j] += (b1 - c1) * env * gl;
    R[j] += (b2 - c2) * env * gr;
    if (++j === n) j = 0;
  }
}

/** Impacts: a soft slap of spray, a shower of small bubbles, one or two plunging ones. */
function* renderSplash(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = WATER_RATE;
  const rng = mulberry(53);
  const [buf, L, R] = stereo(ctx, 7.43, sr);
  const dur = L.length / sr;
  const act = activityCurve(rng, L.length, sr, 5, 1.2);
  for (let at = 0; at < dur - 0.1; at += 0.06 + rng() * 0.34) {
    const size = 0.2 + 0.8 * rng() ** 2;
    const pan = (rng() - 0.5) * 1.7;
    const drops = Math.floor(8 + size * 26);
    for (let d = 0; d < drops; d++) {
      const late = rng() ** 1.6 * (0.12 + size * 0.3);
      const f = 700 * 2 ** (rng() * 2.9);
      addBubble(L, R, sr, {
        at: at + 0.006 + late,
        f,
        amp: size * 0.5 * rng() ** 2 * (1000 / f) ** 0.7 * (1 - late),
        pan: clamp(pan + (rng() - 0.5) * 0.9, -1, 1),
        damp: bubbleDamping(f) * (0.8 + rng() * 0.5),
        rise: 0.03 + rng() * 0.15,
      });
    }
    const deep = 190 * 2 ** (rng() * 1.2);
    addBubble(L, R, sr, {
      at: at + 0.02 + rng() * 0.03, f: deep, amp: size * 0.4, pan: pan * 0.5, damp: 30 + rng() * 30, rise: 0.12,
    });
    addSpray(L, R, sr, at, size, pan * 0.6, (rng() * 4294967296) | 0);
    yield;
  }
  yield* addWash([L, R], sr, rng, act, 0.22, 1400, 4200, 600, 1.4);
  normalise(L, R);
  return buf;
}

function fillPink(out: Float32Array, seed: number): void {
  let s = seed;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < out.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    const w = s * 4.656613e-10;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    out[i] = b0 + b1 + b2 + w * 0.1848;
  }
}

/** Equal-power crossfade of the overrun into the head, so that the first n samples loop. */
function closeLoop(x: Float32Array, n: number): void {
  const fade = x.length - n;
  for (let i = 0; i < fade; i++) {
    const a = ((i / fade) * Math.PI) / 2;
    x[i] = x[i] * Math.sin(a) + x[n + i] * Math.cos(a);
  }
}

/** Pink noise, raw material for the live rumble and air filters. */
function* renderPink(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = WATER_RATE;
  const [buf, L, R] = stereo(ctx, 6.07, sr);
  const rng = mulberry(71);
  for (const ch of [L, R]) {
    const tmp = new Float32Array(L.length + Math.floor(sr * 0.3));
    fillPink(tmp, (rng() * 4294967296) | 0);
    closeLoop(tmp, L.length);
    ch.set(tmp.subarray(0, L.length));
    yield;
  }
  normalise(L, R);
  return buf;
}

/** A few single bubbles at 1 kHz, replayed live at any pitch. */
function* renderDrops(ctx: BaseAudioContext): Task<AudioBuffer[]> {
  const out: AudioBuffer[] = [];
  for (let i = 0; i < 6; i++) {
    const n = Math.round(WATER_RATE * 0.11);
    const buf = ctx.createBuffer(1, n, WATER_RATE);
    const ch = buf.getChannelData(0);
    const spare = new Float32Array(n);
    addBubble(ch, spare, WATER_RATE, {
      at: 0, f: 1000, amp: 1.4, pan: 0, damp: 58 + i * 11, rise: 0.04 + i * 0.035,
    });
    out.push(buf);
  }
  yield;
  return out;
}

function addPartial(out: Float32Array, cycles: number, amp: number, tau: number, phase: number): void {
  const tab = sine();
  const len = Math.min(out.length, Math.ceil(tau * 7));
  const k = Math.exp(-1 / tau);
  const inc = cycles * SINE_SIZE;
  let e = amp;
  let ph = phase;
  for (let i = 0; i < len; i++) {
    out[i] += e * tab[ph & SINE_MASK];
    ph += inc;
    e *= k;
  }
}

// Mallet partials: ratio, level, decay relative to the fundamental. A marimba-like tuned
// bar (1 : 4 : 10) with a faint octave for glass and the 6.27 clamped-tine mode of a kalimba.
const MALLET: [number, number, number][] = [
  [1, 1, 1],
  [1.0026, 0.32, 0.9],
  [2.003, 0.085, 0.5],
  [3.99, 0.17, 0.2],
  [6.27, 0.045, 0.07],
  [9.9, 0.035, 0.03],
];
const ANCHOR_LO = 38;
const ANCHOR_STEP = 5;
const ANCHORS = 11;

function* renderMallets(ctx: BaseAudioContext): Task<AudioBuffer[]> {
  const sr = TONE_RATE;
  const rng = mulberry(97);
  const out: AudioBuffer[] = [];
  for (let a = 0; a < ANCHORS; a++) {
    const f0 = midiHz(ANCHOR_LO + a * ANCHOR_STEP);
    const tau = 1.15 * (220 / f0) ** 0.42;
    const n = Math.round(Math.min(4.6, tau * 5) * sr);
    const buf = ctx.createBuffer(1, n, sr);
    const ch = buf.getChannelData(0);
    for (const [ratio, level, decay] of MALLET) {
      const f = f0 * ratio;
      if (f > 9000) continue;
      // Upper modes speak less on high notes, like a soft mallet on a short bar.
      const amp = level * (ratio > 2.5 ? Math.min(1, (520 / f0) ** 0.5) : 1) * 0.6;
      addPartial(ch, f / sr, amp, tau * decay * sr, rng() * 0.1 * SINE_SIZE);
    }
    // The felt: a dull few-millisecond thud.
    let s = 12345 + a * 7919;
    let lp = 0;
    let lp2 = 0;
    const thud = Math.floor(0.05 * sr);
    const kn = 1 - Math.exp((-TAU * (380 + f0 * 0.6)) / sr);
    const kd = Math.exp(-1 / (0.009 * sr));
    for (let i = 0, e = 0.5; i < thud; i++, e *= kd) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      lp += (s * 4.656613e-10 - lp) * kn;
      lp2 += (lp - lp2) * kn;
      ch[i] += lp2 * e;
    }
    const attack = Math.floor(0.0022 * sr);
    for (let i = 0; i < attack; i++) ch[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / attack);
    const release = Math.floor(0.4 * sr);
    for (let i = 0; i < release; i++) ch[n - 1 - i] *= smooth(i / release);
    out.push(buf);
    yield;
  }
  return out;
}

const PAD_ROOT = 50; // D3

/**
 * PADsynth: harmonics smeared into narrow Gaussian bands with random phases, then one
 * inverse FFT. Left goes in as the real part and right as the imaginary part. The result
 * sounds like an ensemble and loops perfectly by construction.
 */
function* renderPadTone(ctx: BaseAudioContext): Task<AudioBuffer> {
  const N = 1 << 17;
  const sr = TONE_RATE;
  const rng = mulberry(131);
  const buf = ctx.createBuffer(2, N, sr);
  const re = buf.getChannelData(0);
  const im = buf.getChannelData(1);
  const f0 = midiHz(PAD_ROOT);
  for (let h = 1; h <= 22; h++) {
    const f = f0 * h;
    const level = h ** -1.55 * (h % 2 ? 1 : 0.75) * (1 + 1.1 * Math.exp(-(((f - 620) / 260) ** 2)));
    const bw = (2 ** (34 / 1200) - 1) * f;
    const mid = (f / sr) * N;
    const half = (bw / sr) * N;
    const reach = Math.ceil(half * 2.6);
    for (let k = Math.max(1, Math.floor(mid - reach)); k < mid + reach; k++) {
      let g = (level * Math.exp(-(((k - mid) / half) ** 2))) / Math.sqrt(half);
      // One steady line inside the lowest bands keeps bass notes from wobbling.
      if (k === Math.round(mid)) g += (level * 1.3) / h;
      const p = rng() * TAU;
      const q = rng() * TAU;
      const [lr, li, rr, ri] = [g * Math.cos(p), g * Math.sin(p), g * Math.cos(q), g * Math.sin(q)];
      re[k] += lr - ri;
      im[k] += li + rr;
      re[N - k] += lr + ri;
      im[N - k] += rr - li;
    }
  }
  yield;
  bitReverse(re, im);
  yield;
  const cos = new Float32Array(N / 2);
  const sin = new Float32Array(N / 2);
  fillTwiddles(cos, sin);
  yield;
  for (let size = 2; size <= N; size <<= 1) {
    fftStage(re, im, cos, sin, size);
    yield;
  }
  normalise(re, im);
  return buf;
}

function bitReverse(re: Float32Array, im: Float32Array): void {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = re[i];
      const b = im[i];
      re[i] = re[j];
      im[i] = im[j];
      re[j] = a;
      im[j] = b;
    }
  }
}

function fillTwiddles(cos: Float32Array, sin: Float32Array): void {
  for (let i = 0; i < cos.length; i++) {
    const a = (Math.PI * i) / cos.length;
    cos[i] = Math.cos(a);
    sin[i] = Math.sin(a);
  }
}

function fftStage(re: Float32Array, im: Float32Array, cos: Float32Array, sin: Float32Array, size: number): void {
  const N = re.length;
  const half = size >> 1;
  const step = N / size;
  for (let i = 0; i < N; i += size) {
    for (let j = i, k = 0; j < i + half; j++, k += step) {
      const m = j + half;
      const tr = re[m] * cos[k] - im[m] * sin[k];
      const ti = re[m] * sin[k] + im[m] * cos[k];
      re[m] = re[j] - tr;
      im[m] = im[j] - ti;
      re[j] += tr;
      im[j] += ti;
    }
  }
}

/** A pale stone room: a few early reflections, then a tail whose highs die first. */
function* renderRoom(ctx: BaseAudioContext): Task<AudioBuffer> {
  const sr = ctx.sampleRate;
  const [buf, L, R] = stereo(ctx, 3.3, sr);
  const rng = mulberry(173);
  const n = L.length;
  for (const ch of [L, R]) {
    for (let e = 0; e < 9; e++) {
      const at = Math.floor((0.011 + 0.068 * ((e + rng()) / 9)) * sr);
      const g = (rng() < 0.5 ? -1 : 1) * 0.75 * (1 - e / 12);
      ch[at] += g * 0.5;
      ch[at + 1] += g;
      ch[at + 2] += g * 0.5;
    }
    let s = (rng() * 4294967296) | 0;
    let lo = 0;
    let mid = 0;
    const from = Math.floor(0.02 * sr);
    const kLo = 1 - Math.exp((-TAU * 900) / sr);
    const kMid = 1 - Math.exp((-TAU * 4200) / sr);
    let eLo = 1;
    let eMid = 0.55;
    const dLo = Math.exp(-6.91 / (3.0 * sr));
    const dMid = Math.exp(-6.91 / (1.5 * sr));
    const rise = 0.05 * sr;
    const tail = 0.35 * sr;
    for (let i = from; i < n; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const w = s * 4.656613e-10;
      mid += (w - mid) * kMid;
      lo += (mid - lo) * kLo;
      const shape = Math.min(1, (i - from) / rise) * Math.min(1, (n - i) / tail);
      ch[i] += (lo * eLo * 1.5 + (mid - lo) * eMid) * shape * 0.5;
      eLo *= dLo;
      eMid *= dMid;
    }
    yield;
  }
  return buf;
}

/** Runs a task in slices of a few milliseconds, giving the page its thread back in between. */
function runSliced(task: Task<void>, stats: WaterGraph['stats']): Promise<void> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const slice = () => {
      const t0 = performance.now();
      try {
        for (;;) {
          const done = task.next().done;
          const spent = performance.now() - t0;
          if (!done && spent < 4) continue;
          stats.prerenderMs += spent;
          stats.longestSliceMs = Math.max(stats.longestSliceMs, spent);
          if (!done) {
            channel.port2.postMessage(0);
            return;
          }
          channel.port1.close();
          resolve();
          return;
        }
      } catch (err) {
        channel.port1.close();
        reject(err);
      }
    };
    channel.port1.onmessage = slice;
    channel.port2.postMessage(0);
  });
}

// ---------------------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------------------

interface Chord {
  pad: number[]; // midi, low to high
  tones: number[]; // pitch classes the mallets may use
}

// D lydian, drifting I - vi - II - V. G sharp only appears over E, as a lift.
const JOURNEY: Chord[] = [
  { pad: [38, 45, 54, 57, 64], tones: [2, 6, 9, 4] },
  { pad: [35, 42, 50, 57, 64], tones: [11, 2, 6, 9] },
  { pad: [40, 47, 56, 59, 66], tones: [4, 8, 11, 6] },
  { pad: [33, 45, 52, 59, 61], tones: [9, 1, 4, 11] },
];
const HOME: Chord[] = [
  { pad: [38, 45, 54, 57, 64, 69], tones: [2, 6, 9, 4] },
  { pad: [38, 47, 54, 57, 62, 66], tones: [2, 11, 6, 9] },
];
const BLOOM: Chord = { pad: [38, 45, 50, 57, 66, 73], tones: [2, 6, 9, 4] };
const CADENCE: Chord[] = [
  { pad: [43, 50, 59, 66], tones: [7, 11, 2, 6] },
  { pad: [45, 52, 59, 62], tones: [9, 4, 11, 2] },
  { pad: [38, 45, 54, 57, 62], tones: [2, 6, 9] },
];

const STEP = 60 / 84 / 4; // a sixteenth at 84 bpm
const CHORD_STEPS = 32;
// How readily each sixteenth of the bar takes a note.
const METRE = [1, 0.2, 0.56, 0.36, 0.76, 0.22, 0.62, 0.42, 0.92, 0.26, 0.54, 0.46, 0.72, 0.3, 0.66, 0.5];
const LOOKAHEAD = 0.14;
const MAX_VOICES = 16;

type Mood = 'journey' | 'home' | 'rest';

/** An AudioParam that is only touched when its target really moves. */
class Knob {
  private last: number;
  constructor(
    private readonly param: AudioParam,
    value: number,
    private readonly tc: number,
  ) {
    param.value = value;
    this.last = value;
  }
  to(v: number, t: number, tc = this.tc): void {
    if (Math.abs(v - this.last) <= 0.0004 + Math.abs(this.last) * 0.004) return;
    this.last = v;
    this.param.setTargetAtTime(v, t, tc);
  }
}

interface PadVoice {
  midi: number;
  gain: GainNode;
  src: AudioBufferSourceNode;
}

export function buildWaterGraph(ctx: BaseAudioContext): WaterGraph {
  const rng = mulberry(2024);
  const stats = { prerenderMs: 0, longestSliceMs: 0 };

  const gain = (v: number, to?: AudioNode) => {
    const g = ctx.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q: number, to?: AudioNode, db = 0) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.gain.value = db;
    // Coefficients once per block are enough for slow sweeps, and much cheaper.
    for (const p of [b.frequency, b.Q, b.gain, b.detune]) p.automationRate = 'k-rate';
    if (to) b.connect(to);
    return b;
  };

  // --- master: glue, limiter, safety curve, volume, pause -------------------------------
  const output = gain(1, ctx.destination);
  const volume = gain(1, output);
  const ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    // Straight up to 0.7, then bends and never passes 0.85 (-1.4 dBFS). Input range is +-2.
    const x = (i / 2048 - 1) * 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.15 * Math.tanh((a - 0.7) / 0.15));
  }
  ceiling.curve = curve;
  ceiling.connect(volume);
  const intoCeiling = gain(0.5, ceiling);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -5;
  limiter.knee.value = 3;
  limiter.ratio.value = 18;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.16;
  limiter.connect(intoCeiling);
  const makeup = gain(1, limiter);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -22;
  glue.knee.value = 14;
  glue.ratio.value = 2;
  glue.attack.value = 0.03;
  glue.release.value = 0.35;
  glue.connect(makeup);
  const master = gain(0.46, filter('highpass', 30, 0.6, glue));

  // --- room ------------------------------------------------------------------------------
  const room = ctx.createConvolver();
  const roomOut = gain(0.9, master);
  room.connect(roomOut);

  // --- water -----------------------------------------------------------------------------
  const waterBus = gain(1, master);
  const waterSend = gain(0.16, room);
  waterBus.connect(waterSend);
  const duck = gain(1, waterBus);
  // A shallow dip where the mallets live, and a lid that closes as the maze fills.
  const carve = filter('peaking', 720, 0.6, duck, -2.5);
  const fresh = filter('highshelf', 2200, 0.7, carve, 4);
  const lid = filter('lowpass', 9800, 0.5, fresh);
  const waterPan = ctx.createStereoPanner();
  waterPan.connect(lid);
  const water = gain(0, waterPan); // opens once the loops exist
  // Two resonances of the air left above the water. They climb as it shrinks.
  const vesselGain = gain(0, duck);
  const vesselA = filter('bandpass', 200, 5, vesselGain);
  const vesselB = filter('bandpass', 560, 6, gain(0.45, vesselGain));
  water.connect(vesselA);
  water.connect(vesselB);

  const layer = () => gain(0, water);
  const gTrickle = layer();
  const gStream = layer();
  const gFlow = layer();
  const gGurgle = layer();
  const gSplash = layer();
  const gExit = layer();
  const gRumble = layer();
  const gAir = layer();
  const flowTone = filter('lowpass', 1500, 0.4, gFlow);
  const exitTone = filter('highpass', 480, 0.5, gExit);
  const rumbleTone = filter('lowpass', 130, 0.5, gRumble);
  const airTone = filter('bandpass', 1500, 0.45, gAir);
  const liveDrops = gain(1, water);

  const knobs = {
    trickle: new Knob(gTrickle.gain, 0, 0.12),
    stream: new Knob(gStream.gain, 0, 0.14),
    flow: new Knob(gFlow.gain, 0, 0.2),
    gurgle: new Knob(gGurgle.gain, 0, 0.25),
    splash: new Knob(gSplash.gain, 0, 0.07),
    exit: new Knob(gExit.gain, 0, 0.25),
    rumble: new Knob(gRumble.gain, 0, 0.3),
    air: new Knob(gAir.gain, 0, 0.2),
    flowTone: new Knob(flowTone.frequency, 1500, 0.2),
    lid: new Knob(lid.frequency, 9800, 0.3),
    pan: new Knob(waterPan.pan, 0, 0.25),
    vesselGain: new Knob(vesselGain.gain, 0, 0.3),
    vesselA: new Knob(vesselA.frequency, 200, 0.5),
    vesselB: new Knob(vesselB.frequency, 560, 0.5),
  };
  const speeds: { knob: Knob; rate: number }[] = [];

  // --- notes -----------------------------------------------------------------------------
  const notesBus = gain(0.88, master);
  notesBus.connect(gain(0.42, room));
  const noteTone = filter('lowpass', 5200, 0.4, notesBus);
  // Ping-pong echo, a dotted eighth per side.
  const echoIn = gain(0.2);
  noteTone.connect(echoIn);
  const echoL = ctx.createDelay(1);
  const echoR = ctx.createDelay(1);
  echoL.delayTime.value = STEP * 3;
  echoR.delayTime.value = STEP * 3;
  const left = ctx.createStereoPanner();
  const right = ctx.createStereoPanner();
  left.pan.value = -0.7;
  right.pan.value = 0.7;
  left.connect(notesBus);
  right.connect(notesBus);
  const echoTone = filter('lowpass', 1900, 0.4, echoL);
  echoIn.connect(echoTone);
  echoL.connect(left);
  echoL.connect(echoR);
  echoR.connect(right);
  echoR.connect(gain(0.36, echoTone));

  // --- pad -------------------------------------------------------------------------------
  const padBus = gain(1, master);
  padBus.connect(gain(0.35, room));
  const padLevel = gain(0, padBus);
  const padTone = filter('lowpass', 420, 0.5, padLevel);
  const padKnob = new Knob(padLevel.gain, 0, 1.2);
  const padToneKnob = new Knob(padTone.frequency, 420, 1.2);

  // --- state -----------------------------------------------------------------------------
  let drops: AudioBuffer[] = [];
  let mallets: AudioBuffer[] = [];
  let padBuf: AudioBuffer | null = null;
  let padVoices: PadVoice[] = [];

  const now = { pour: 0, flow: 0, splash: 0, fill: 0, pan: 0, exit: 0 };
  let lastUpdate = -1;
  let lastPush = -1;
  let paused = false;

  let mood: Mood = 'journey';
  let chord = JOURNEY[0];
  let chordIndex = 0;
  let bloomAt = -100;
  let gridAt = ctx.currentTime;
  let step = 0;
  let quietUntil = 0;
  let heat = 0;
  let lastMidi = 74;
  let climb = 1;
  let pending: { x: number; y: number; t: number }[] = [];
  let voices: number[] = []; // end times of ringing mallets
  let agenda: { at: number; run: (t: number) => void }[] = []; // the written-out phrases

  // --- voices ----------------------------------------------------------------------------
  function oneShot(buf: AudioBuffer, t: number, rate: number, level: number, pan: number, to: AudioNode): void {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = gain(level);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    src.connect(g).connect(p).connect(to);
    src.start(t);
    src.onended = () => p.disconnect();
  }

  function bubble(t: number, f: number, level: number, pan: number): void {
    if (!drops.length) return;
    oneShot(drops[Math.floor(rng() * drops.length)], t, f / 1000, level, pan, liveDrops);
  }

  function mallet(t: number, midi: number, vel: number, pan: number): void {
    if (!mallets.length) return;
    const a = clamp(Math.round((midi - ANCHOR_LO) / ANCHOR_STEP), 0, ANCHORS - 1);
    const rate = 2 ** ((midi - ANCHOR_LO - a * ANCHOR_STEP) / 12);
    // Softer strokes are duller; high notes need less level to read.
    const tone = filter('lowpass', clamp(midiHz(midi) * (2 + 7 * vel), 900, 7500), 0.3, noteTone);
    const level = vel * vel * 0.55 * (1 - unit((midi - 62) / 60));
    oneShot(mallets[a], t, rate, level, pan, tone);
    voices.push(t + (mallets[a].duration / rate) * 0.5);
  }

  /** A slowly blown glass: the pad tone as a single swelling note. */
  function swell(t: number, midi: number, level: number, attack: number, hold: number, pan: number): void {
    if (!padBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = padBuf;
    src.loop = true;
    src.playbackRate.value = 2 ** ((midi - PAD_ROOT) / 12);
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.setTargetAtTime(0, t + attack + hold, 0.9);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(g).connect(p).connect(noteTone);
    src.start(t, rng() * 5);
    src.stop(t + attack + hold + 6.5);
    src.onended = () => p.disconnect();
  }

  /** Re-voices the pad. Notes shared with the previous chord just keep sounding. */
  function setPad(next: Chord, t: number, attack: number, release: number): void {
    chord = next;
    if (!padBuf) return;
    const keep: PadVoice[] = [];
    for (const v of padVoices) {
      if (next.pad.includes(v.midi)) {
        keep.push(v);
      } else {
        v.gain.gain.setTargetAtTime(0, t, release);
        v.src.stop(t + release * 8);
        v.src.onended = () => v.gain.disconnect();
      }
    }
    next.pad.forEach((midi, i) => {
      if (keep.some((v) => v.midi === midi)) return;
      const src = ctx.createBufferSource();
      src.buffer = padBuf;
      src.loop = true;
      src.playbackRate.value = 2 ** ((midi - PAD_ROOT) / 12);
      const g = gain(0, padTone);
      g.gain.setTargetAtTime(i === 0 ? 0.3 : 0.28 - i * 0.03, t, attack);
      src.connect(g);
      src.start(t, rng() * 5);
      keep.push({ midi, gain: g, src });
    });
    padVoices = keep;
  }

  // --- score -----------------------------------------------------------------------------
  /** Nearest tone of the current chord. */
  function snap(target: number): number {
    const base = Math.round(target);
    for (let d = 0; d < 7; d++) {
      for (const m of rng() < 0.5 ? [base + d, base - d] : [base - d, base + d]) {
        if (chord.tones.includes(((m % 12) + 12) % 12)) return m;
      }
    }
    return base;
  }

  /** Takes the waiting cell that best continues the line, so bursts turn into arpeggios. */
  function takeCell(): { midi: number; pan: number } | null {
    if (!pending.length) return null;
    if (lastMidi > 85) climb = -1;
    else if (lastMidi < 58 || rng() < 0.12) climb = 1;
    else if (rng() < 0.1) climb = -climb;
    const want = lastMidi + climb * 3.5;
    let best = -1;
    let bestMidi = 0;
    let bestCost = Infinity;
    for (let i = 0; i < pending.length; i++) {
      const height = 87 - 31 * pending[i].y;
      for (const octave of [0, -12, 12]) {
        const m = height + octave;
        if (m < 55 || m > 89) continue;
        const cost = Math.abs(m - want) + (octave ? 5 : 0) + rng() * 3;
        if (cost < bestCost) {
          bestCost = cost;
          best = i;
          bestMidi = m;
        }
      }
    }
    if (best < 0) return null;
    const cell = pending[best];
    pending.splice(best, 1);
    let midi = snap(bestMidi);
    if (midi === lastMidi) midi = snap(bestMidi + climb * 4);
    lastMidi = midi;
    return { midi, pan: (cell.x * 2 - 1) * 0.75 };
  }

  function playStep(t: number): void {
    const slot = step % 16;
    if (step % CHORD_STEPS === 0 && t >= quietUntil) {
      const set = mood === 'journey' ? JOURNEY : HOME;
      if (mood !== 'rest' && step > 0) {
        chordIndex = (chordIndex + 1) % set.length;
        setPad(set[chordIndex], t, mood === 'journey' ? 0.9 : 1.6, 1.1);
      }
    }
    pending = pending.filter((c) => t - c.t < 1.3);
    heat += (Math.min(1, pending.length / 9) - heat) * 0.18;
    if (t < quietUntil) return;
    voices = voices.filter((end) => end > t);

    let drive = 0;
    if (mood === 'journey') {
      // Breathes over eight bars and leans forward as the maze fills.
      const breath = 0.5 - 0.5 * Math.cos((step / 64) * TAU);
      drive = 0.22 + heat * (0.2 + 0.2 * breath + 0.22 * now.fill);
    } else if (mood === 'home') {
      drive = 0.2 + heat * 0.16;
    } else {
      drive = 0.07 + heat * 0.05;
    }
    const metre = METRE[slot];
    if (voices.length < MAX_VOICES && metre + (rng() - 0.5) * 0.24 > 1 - drive) {
      // Once the way out is known the score keeps strolling even if no new cell is reached.
      if (mood !== 'journey' && !pending.length && now.flow > 0.04) pending.push({ x: rng(), y: rng() * 0.6, t });
      const cell = takeCell();
      if (cell) {
        const human = rng() * 0.009;
        const vel = clamp(0.4 + 0.24 * metre + 0.16 * heat + (rng() - 0.5) * 0.16, 0.2, 0.9);
        mallet(t + human, cell.midi, vel, cell.pan);
        // Each note is a drop falling into a tuned glass.
        if (rng() < 0.5) bubble(t + human, midiHz(cell.midi + 12) * (1 + rng() * 0.02), 0.05 * vel, cell.pan * 0.6);
        if (slot % 8 === 0 && heat > 0.5 && mood === 'journey') {
          mallet(t + human + 0.012, snap(cell.midi - 9), vel * 0.75, -cell.pan * 0.6);
        }
      }
    }
    if (mood === 'home' && step % 24 === 12) {
      swell(t, snap(lerp(74, 81, rng())), 0.1, 1.6, 0.8, rng() - 0.5);
    }
  }

  /**
   * Written-out phrases wait here instead of on the audio clock, so that a reset can drop
   * them and a pause can hold them.
   */
  function runAgenda(t: number): void {
    if (!agenda.length) return;
    const late = t - agenda[0].at;
    if (late > 0.1) for (const e of agenda) e.at += late;
    while (agenda.length && agenda[0].at < t + LOOKAHEAD) {
      const e = agenda.shift()!;
      e.run(Math.max(e.at, t));
    }
  }

  function plan(phrase: typeof agenda, t: number): void {
    agenda = phrase.sort((a, b) => a.at - b.at);
    runAgenda(t);
  }

  function runScore(t: number): void {
    runAgenda(t);
    // After a stall or a pause, skip what was missed instead of cramming it in.
    const due = Math.ceil((t - 0.03 - gridAt) / STEP);
    if (due > step) step = due;
    for (let at = gridAt + step * STEP; at < t + LOOKAHEAD; at = gridAt + step * STEP) {
      playStep(Math.max(at, t));
      step++;
    }
  }

  // --- frame -----------------------------------------------------------------------------
  function follow(key: keyof typeof now, target: number, dt: number, up: number, down: number): void {
    const v = now[key];
    now[key] = v + (target - v) * (1 - Math.exp(-dt / (target > v ? up : down)));
  }

  function pushMix(t: number): void {
    const { pour, flow, splash, fill, pan, exit } = now;
    const busy = Math.max(pour, flow);
    const move = 0.4 * pour + 0.6 * flow;
    knobs.trickle.to(0.5 * smooth(busy * 4) * (1 - 0.6 * busy) * (1 - 0.35 * fill) + 0.16 * exit, t);
    knobs.stream.to(0.72 * pour ** 1.2 * (1 - 0.25 * fill), t);
    knobs.flow.to(0.42 * flow ** 1.1, t);
    knobs.gurgle.to(0.46 * move ** 0.8 * (0.22 + 0.78 * smooth(fill * 1.4)), t);
    knobs.splash.to(0.75 * splash ** 1.25, t);
    knobs.exit.to(0.42 * exit, t);
    knobs.rumble.to(0.75 * move * (0.45 + 0.55 * fill), t);
    knobs.air.to(0.1 * flow + 0.12 * splash, t);
    knobs.flowTone.to(900 + 1500 * flow + 900 * splash, t);
    knobs.lid.to((9800 - 4600 * smooth(fill)) * (1 + 0.3 * splash), t);
    knobs.pan.to(0.55 * pan, t);
    knobs.vesselGain.to(0.6 * move, t);
    knobs.vesselA.to(190 * 2 ** (1.25 * fill), t);
    knobs.vesselB.to(530 * 2 ** (1.0 * fill), t);
    for (const s of speeds) s.knob.to(s.rate * (1.05 - 0.17 * fill), t);

    const since = t - bloomAt;
    const glow = mood === 'journey' ? 0 : Math.exp(-Math.max(0, since) / 6);
    const open = 0.34 + 0.5 * fill;
    padKnob.to(mood === 'journey' ? open : mood === 'home' ? 0.75 + 0.65 * glow : 0.62, t);
    padToneKnob.to(mood === 'journey' ? 380 + 900 * fill : 1150 + 1500 * glow, t, glow > 0.5 ? 0.5 : 1.2);
  }

  function update(f: AudioFrame, t = ctx.currentTime): void {
    const dt = lastUpdate < 0 ? 0.05 : clamp(t - lastUpdate, 0, 0.25);
    lastUpdate = t;
    follow('pour', unit(f.pour), dt, 0.1, 0.3);
    follow('flow', unit(f.flow), dt, 0.2, 0.35);
    follow('splash', unit(f.splash), dt, 0.04, 0.22);
    follow('fill', unit(f.fill), dt, 0.6, 0.8);
    follow('pan', clamp(f.pan || 0, -1, 1), dt, 0.3, 0.3);
    follow('exit', unit(f.exit), dt, 0.25, 0.5);
    if (t - lastPush >= 0.045 || t < lastPush) {
      lastPush = t;
      pushMix(t);
    }
    if (paused) return;
    runScore(t);

    // Foreground bubbles: the ones close enough to hear one by one.
    const wet = Math.max(now.pour * 0.7, now.flow);
    const rate = 13 * smooth(wet * 2) * (0.4 + 0.6 * wet) + 12 * now.splash + 5 * now.exit;
    let expect = rate * dt;
    while (expect > 0 && rng() < expect) {
      expect -= 1;
      const big = rng() < 0.12 + 0.3 * now.fill;
      const f0 = big ? 260 * 2 ** (rng() * 1.5) : 650 * 2 ** (rng() ** 1.2 * 2.4 - 0.5 * now.fill);
      const level = (0.03 + 0.13 * rng() ** 2.5) * (big ? 1.5 : (1000 / f0) ** 0.5);
      bubble(t + 0.01 + rng() * 0.07, f0, level, clamp((rng() - 0.5) * 1.5, -1, 1));
    }
  }

  function dip(t: number, depth: number, hold: number, back: number): void {
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(depth, t, 0.18);
    duck.gain.setTargetAtTime(1, t + hold, back);
  }

  function regrid(t: number): void {
    gridAt = t;
    step = 0;
    chordIndex = 0;
    pending = [];
  }

  function solved(t = ctx.currentTime, silent = false): void {
    if (mood !== 'journey') return;
    mood = 'home';
    bloomAt = t;
    regrid(t);
    if (silent) {
      setPad(HOME[0], t, 1, 1);
      return;
    }
    quietUntil = t + STEP * 22;
    setPad(BLOOM, t, 0.35, 0.5);
    dip(t, 0.5, 2.2, 2.4);
    const phrase: typeof agenda = [];
    const ring = (d: number, midi: number, vel: number, pan: number) =>
      phrase.push({ at: t + d, run: (when) => mallet(when, midi, vel, pan) });
    // Root, fifth and tenth land together...
    ring(0, 38, 0.72, 0);
    ring(0.006, 45, 0.62, -0.2);
    ring(0.014, 54, 0.7, 0.25);
    ring(0.02, 62, 0.74, -0.1);
    const sub = ctx.createOscillator();
    sub.frequency.value = midiHz(38);
    const subGain = gain(0, master);
    subGain.gain.setValueAtTime(0, t);
    subGain.gain.linearRampToValueAtTime(0.1, t + 0.35);
    subGain.gain.setTargetAtTime(0, t + 0.5, 1.7);
    sub.connect(subGain);
    sub.start(t);
    sub.stop(t + 11);
    sub.onended = () => subGain.disconnect();
    // ...then the line climbs three octaves, easing off towards the top.
    let d = STEP * 0.5;
    [57, 62, 64, 66, 69, 73, 74, 76, 78, 81, 85, 86].forEach((m, i) => {
      ring(d, m, 0.6 + 0.2 * Math.sin((i / 11) * Math.PI), (i % 2 ? 1 : -1) * (0.15 + i * 0.05));
      d += STEP * (0.5 + 0.055 * i);
    });
    ring(d + STEP, 90, 0.5, 0);
    phrase.push({ at: t + 0.2, run: (when) => swell(when, 69, 0.14, 1.5, 2.2, -0.4) });
    phrase.push({ at: t + 0.9, run: (when) => swell(when, 78, 0.12, 1.8, 2, 0.4) });
    plan(phrase, t);
    // The water answers with a rush of rising bubbles.
    for (let i = 0; i < 26; i++) {
      const u = i / 26;
      bubble(t + 0.05 + u * 1.7 + rng() * 0.05, 420 * 2 ** (u * 2.3 + rng() * 0.5), 0.1 * (1 - 0.6 * u), (rng() - 0.5) * 1.6);
    }
  }

  function inkArrived(t = ctx.currentTime, silent = false): void {
    if (mood === 'rest') return;
    mood = 'rest';
    regrid(t);
    if (silent) {
      setPad(CADENCE[2], t, 1, 1);
      return;
    }
    quietUntil = t + 7;
    dip(t, 0.72, 4.5, 2);
    // IV - Vsus - I, slowing down. The G natural leaves the lydian behind for good.
    const bars = [0, 1.5, 3.25];
    const phrase: typeof agenda = CADENCE.map((c, i) => ({
      at: t + bars[i],
      run: (when: number) => setPad(c, when, i === 2 ? 0.6 : 0.4, 0.5),
    }));
    const lines: [number, number, number, number][] = [
      [0, 43, 0.5, 0], [0.03, 66, 0.52, -0.3], [0.5, 71, 0.46, 0.2], [0.95, 74, 0.48, -0.1],
      [1.5, 45, 0.5, 0], [1.53, 76, 0.52, 0.3], [2.05, 71, 0.44, -0.2], [2.6, 69, 0.44, 0.1],
      [3.25, 38, 0.62, 0], [3.28, 57, 0.48, -0.3], [3.36, 66, 0.52, 0.3], [3.5, 74, 0.56, 0],
      [4.4, 78, 0.4, -0.4], [5.1, 81, 0.36, 0.4], [6.0, 86, 0.36, 0],
    ];
    for (const [d, m, v, p] of lines) phrase.push({ at: t + d, run: (when) => mallet(when, m, v, p) });
    phrase.push({ at: t + 3.2, run: (when) => swell(when, 74, 0.1, 1.2, 2.2, 0) });
    plan(phrase, t);
  }

  function reset(t = ctx.currentTime): void {
    mood = 'journey';
    bloomAt = -100;
    heat = 0;
    lastMidi = 74;
    climb = 1;
    agenda = [];
    regrid(t);
    quietUntil = t + 0.4;
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(1, t, 0.4);
    setPad(JOURNEY[0], t, 1.2, 1.2);
  }

  function* prepare(): Task<void> {
    const loop = (buf: AudioBuffer, rate: number, offset: number, to: AudioNode, follows = true) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(to);
      const knob = new Knob(src.playbackRate, rate, 0.8);
      if (follows) speeds.push({ knob, rate });
      src.start(ctx.currentTime, offset);
    };
    const streamBuf = yield* renderStream(ctx);
    loop(streamBuf, 1, 0, gStream);
    loop(streamBuf, 0.71, 5.1, flowTone);
    loop(streamBuf, 1.13, 7.3, exitTone);
    const trickleBuf = yield* renderTrickle(ctx);
    loop(trickleBuf, 1, 0, gTrickle);
    const pinkBuf = yield* renderPink(ctx);
    loop(pinkBuf, 0.83, 0, rumbleTone, false);
    loop(pinkBuf, 1, 3, airTone, false);
    drops = yield* renderDrops(ctx);
    const gurgleBuf = yield* renderGurgle(ctx);
    loop(gurgleBuf, 1, 0, gGurgle);
    const splashBuf = yield* renderSplash(ctx);
    loop(splashBuf, 1, 0, gSplash);
    water.gain.setTargetAtTime(1, ctx.currentTime, 0.1);
    room.buffer = yield* renderRoom(ctx);
    mallets = yield* renderMallets(ctx);
    padBuf = yield* renderPadTone(ctx);
    setPad(chord, ctx.currentTime, 1.2, 1);
  }

  return {
    ready: runSliced(prepare(), stats),
    output,
    buses: { water: waterBus, notes: notesBus, pad: padBus },
    stats,
    update,
    cellReached(x, y, t = ctx.currentTime) {
      if (pending.length < 40) pending.push({ x: unit(x), y: unit(y), t });
    },
    solved,
    inkArrived,
    reset,
    setVolume(v, t = ctx.currentTime) {
      volume.gain.setTargetAtTime(unit(v), t, 0.06);
    },
    setPaused(p, t = ctx.currentTime) {
      paused = p;
      output.gain.setTargetAtTime(p ? 0 : 1, t, p ? 0.09 : 0.16);
    },
  };
}

// ---------------------------------------------------------------------------------------

export class WaterAudio {
  private ctx: AudioContext | null = null;
  private graph: WaterGraph | null = null;
  private level = 1;
  private paused = false;
  private mood: Mood = 'journey';

  constructor() {
    // The context is made in start(), so building the app never trips the autoplay policy.
  }

  async start(): Promise<boolean> {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'balanced' });
      } catch {
        return false;
      }
      this.ctx.addEventListener('statechange', () => this.build());
    }
    const ctx = this.ctx;
    if (ctx.state !== 'running') {
      // Without a user gesture resume() can stay pending for ever, so do not wait on it.
      const resumed = ctx.resume().catch(() => undefined);
      await Promise.race([resumed, new Promise((done) => setTimeout(done, 300))]);
    }
    this.build();
    return this.running;
  }

  /** Synthesis waits until the browser really lets us play. */
  private build(): void {
    if (this.graph || !this.ctx || !this.running) return;
    const graph = buildWaterGraph(this.ctx);
    this.graph = graph;
    graph.ready.catch((err) => console.error('WaterAudio: synthesis failed', err));
    graph.setVolume(this.level);
    if (this.paused) graph.setPaused(true);
    if (this.mood !== 'journey') graph.solved(undefined, true);
    if (this.mood === 'rest') graph.inkArrived(undefined, true);
  }

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  setVolume(v: number): void {
    this.level = unit(v);
    this.graph?.setVolume(this.level);
  }

  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    this.graph?.setPaused(p);
  }

  update(f: AudioFrame): void {
    if (this.running) this.graph?.update(f);
  }

  cellReached(x: number, y: number): void {
    if (this.running && !this.paused) this.graph?.cellReached(x, y);
  }

  solved(): void {
    if (this.mood === 'journey') this.mood = 'home';
    this.graph?.solved(undefined, !this.running);
  }

  inkArrived(): void {
    this.mood = 'rest';
    this.graph?.inkArrived(undefined, !this.running);
  }

  reset(): void {
    this.mood = 'journey';
    this.graph?.reset();
  }
}
