import type { AreaId } from '../shared/config';

export type MusicTrack = 'menu' | 'town' | 'fields' | 'hollow' | 'wastes' | 'throne' | 'boss' | 'none';

export interface SfxOptions {
  x?: number;
  y?: number;
  vol?: number;
  rate?: number;
  delay?: number;
}

export interface MusicOptions {
  fade?: number;
}

const MAX_VOICES = 24;
const QUEUE_MAX = 8;
const QUEUE_MAX_AGE = 0.2;
const ROLLOFF_UNITS = 30;
const PAN_DIVISOR = 12;
const MUSIC_LEVEL = 0.35;
const AMB_LEVEL = 0.25;
const DEFAULT_THROTTLE = 0.045;

let liveVoices = 0;

export function activeVoices(): number {
  return liveVoices;
}

type OscWave = OscillatorType;

interface FilterSpec {
  type: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
}

interface ToneOpts {
  t: number;
  wave: OscWave;
  freq: number;
  freqTo?: number;
  glideT?: number;
  dur: number;
  a?: number;
  d?: number;
  s?: number;
  peak?: number;
  detune?: number;
  vib?: { rate: number; depth: number };
  filter?: FilterSpec;
  out: AudioNode;
  r?: number;
}

interface NoiseOpts {
  t: number;
  buf?: AudioBuffer;
  rate?: number;
  dur: number;
  a?: number;
  d?: number;
  s?: number;
  peak?: number;
  filter?: FilterSpec;
  out: AudioNode;
  r?: number;
}

interface FmOpts {
  t: number;
  wave: OscWave;
  freq: number;
  freqTo?: number;
  ratio: number;
  index: number;
  indexTo?: number;
  dur: number;
  a?: number;
  d?: number;
  peak?: number;
  filter?: FilterSpec;
  out: AudioNode;
}

interface SfxCtx {
  t: number;
  out: GainNode;
  rate: number;
  tone: (wave: OscWave, freq: number, dur: number, o?: Partial<ToneOpts>) => void;
  noise: (dur: number, o?: Partial<NoiseOpts>) => void;
  fm: (wave: OscWave, freq: number, ratio: number, index: number, dur: number, o?: Partial<FmOpts>) => void;
}

interface SfxDef {
  rev?: number;
  throttle?: number;
  level?: number;
  play: (s: SfxCtx) => number;
}

interface VoiceRec {
  gain: GainNode;
  end: number;
  extra: AudioNode[];
}

interface PendingSfx {
  id: string;
  opts?: SfxOptions;
  at: number;
}

interface MusicInst {
  id: Exclude<MusicTrack, 'none'>;
  gain: GainNode;
  fn: (step: number, t: number, out: GainNode) => void;
  step: number;
  nextTime: number;
  stepDur: number;
  dying: boolean;
  dieAt: number;
}

interface Ambience {
  area: AreaId;
  gain: GainNode;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  timer: number;
}

interface MusicApi {
  bufs: { white: AudioBuffer; pink: AudioBuffer; brown: AudioBuffer };
  tone: (o: ToneOpts) => void;
  noise: (o: NoiseOpts) => void;
  kick: (t: number, out: AudioNode, gain: number, f0?: number, f1?: number, dur?: number) => void;
  hat: (t: number, out: AudioNode, gain: number) => void;
  tom: (t: number, out: AudioNode, freq: number, gain: number) => void;
  pad: (t: number, out: AudioNode, midis: number[], dur: number, o?: { cutoff?: number; peak?: number; a?: number; r?: number }) => void;
  bell: (t: number, out: AudioNode, midi: number, dur: number, peak: number) => void;
}

const hz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

function makeNoiseBuffer(ctx: AudioContext, kind: 'white' | 'pink' | 'brown', secs: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } else if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = 0.5362 * (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.115926);
      b6 = w * 0.5362;
    }
  } else {
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  return buf;
}

function makeImpulse(ctx: AudioContext, secs: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const attack = Math.floor(ctx.sampleRate * 0.006);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const decay = Math.pow(1 - i / len, 2.4);
      const pre = i < attack ? i / attack : 1;
      d[i] = (Math.random() * 2 - 1) * decay * pre;
    }
  }
  return buf;
}

const SFX: Record<string, SfxDef> = {
  hit_light: {
    throttle: 0.035, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.noise(0.07, { peak: 0.45, filter: { type: 'highpass', freq: 1100 * r, q: 0.7 } });
      s.tone('triangle', 300 * r, 0.06, { freqTo: 170 * r, peak: 0.2 });
      return 0.14;
    },
  },
  hit_heavy: {
    throttle: 0.04,
    play: (s) => {
      const r = s.rate;
      s.noise(0.13, { peak: 0.5, filter: { type: 'lowpass', freq: 520 * r, q: 0.8 } });
      s.tone('sine', 135 * r, 0.15, { freqTo: 52 * r, peak: 0.42 });
      return 0.3;
    },
  },
  crit: {
    throttle: 0.05,
    play: (s) => {
      const r = s.rate;
      s.fm('sine', 880 * r, 3.01, 620, 0.35, { a: 0.002, d: 0.3, peak: 0.32 });
      s.noise(0.09, { peak: 0.3, filter: { type: 'highpass', freq: 3200 * r } });
      s.tone('sine', 1320 * r, 0.2, { t: s.t + 0.015, freqTo: 1760 * r, peak: 0.16 });
      return 0.5;
    },
  },
  miss: {
    throttle: 0.05, level: 0.7,
    play: (s) => {
      const r = s.rate;
      s.noise(0.18, { a: 0.02, peak: 0.18, filter: { type: 'bandpass', freq: 850 * r, to: 300 * r, q: 1.2 } });
      return 0.26;
    },
  },
  block: {
    throttle: 0.04, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('square', 620 * r, 0.09, { peak: 0.22, filter: { type: 'bandpass', freq: 1400 * r, q: 2.5 } });
      s.tone('square', 933 * r, 0.08, { detune: 12, peak: 0.16, filter: { type: 'bandpass', freq: 1900 * r, q: 3 } });
      s.noise(0.03, { peak: 0.25, filter: { type: 'highpass', freq: 2200 * r } });
      return 0.2;
    },
  },
  swing: {
    throttle: 0.05, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.noise(0.14, { a: 0.03, peak: 0.3, filter: { type: 'bandpass', freq: 420 * r, to: 1500 * r, q: 1.4 } });
      return 0.2;
    },
  },
  bash: {
    throttle: 0.05,
    play: (s) => {
      const r = s.rate;
      s.tone('square', 410 * r, 0.1, { peak: 0.24, filter: { type: 'bandpass', freq: 1000 * r, q: 2 } });
      s.tone('sine', 105 * r, 0.13, { freqTo: 48 * r, peak: 0.5 });
      s.noise(0.09, { peak: 0.4, filter: { type: 'lowpass', freq: 700 * r } });
      return 0.32;
    },
  },
  slam: {
    throttle: 0.06, rev: 0.5, level: 1.1,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 92 * r, 0.5, { a: 0.004, peak: 0.68, freqTo: 27 * r });
      s.noise(0.35, { peak: 0.5, filter: { type: 'lowpass', freq: 300 * r } });
      for (let i = 0; i < 3; i++) {
        s.noise(0.03, { t: s.t + 0.06 + i * 0.07, peak: 0.12, filter: { type: 'highpass', freq: 2400 } });
      }
      return 0.8;
    },
  },
  verdict: {
    throttle: 0.1, rev: 0.6, level: 1.1,
    play: (s) => {
      const r = s.rate;
      s.noise(0.24, { a: 0.05, peak: 0.3, filter: { type: 'bandpass', freq: 300 * r, to: 950 * r, q: 1.2 } });
      const hit = s.t + 0.2;
      s.tone('sine', 72 * r, 0.6, { t: hit, peak: 0.8, freqTo: 24 * r });
      s.noise(0.4, { t: hit, peak: 0.5, filter: { type: 'lowpass', freq: 260 * r } });
      s.fm('sine', 520 * r, 2.7, 320, 0.9, { t: hit, peak: 0.18 });
      return 1.25;
    },
  },
  execute: {
    throttle: 0.08, level: 0.9,
    play: (s) => {
      const r = s.rate;
      for (let i = 0; i < 4; i++) {
        const st = s.t + i * 0.045;
        s.noise(0.05, { t: st, peak: 0.34, filter: { type: 'bandpass', freq: (2100 - i * 320) * r, q: 3 } });
        s.tone('sawtooth', 900 * r, 0.04, { t: st, freqTo: 300 * r, peak: 0.12 });
      }
      return 0.42;
    },
  },
  knives: {
    throttle: 0.06, level: 0.8,
    play: (s) => {
      const r = s.rate;
      for (let i = 0; i < 3; i++) {
        const st = s.t + i * 0.055;
        s.fm('sine', (1750 + i * 240) * r, 2.4, 210, 0.17, { t: st, peak: 0.18 });
        s.noise(0.03, { t: st, peak: 0.14, filter: { type: 'highpass', freq: 5200 * r } });
      }
      return 0.42;
    },
  },
  strike: {
    throttle: 0.05, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.noise(0.12, { a: 0.02, peak: 0.3, filter: { type: 'bandpass', freq: 600 * r, to: 2300 * r, q: 1.5 } });
      const cut = s.t + 0.09;
      s.noise(0.05, { t: cut, peak: 0.4, filter: { type: 'highpass', freq: 1600 * r } });
      s.tone('sawtooth', 210 * r, 0.06, { t: cut, freqTo: 80 * r, peak: 0.18 });
      return 0.3;
    },
  },
  poison: {
    throttle: 0.06, level: 0.8,
    play: (s) => {
      const r = s.rate;
      for (let i = 0; i < 4; i++) {
        s.tone('sine', (520 - i * 70) * r, 0.06, { t: s.t + i * 0.07, freqTo: (260 - i * 30) * r, peak: 0.18 });
      }
      s.noise(0.3, { a: 0.05, peak: 0.14, filter: { type: 'lowpass', freq: 420 * r } });
      return 0.5;
    },
  },
  mark: {
    throttle: 0.08, rev: 0.3, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 98 * r, 0.9, { a: 0.25, peak: 0.2, filter: { type: 'lowpass', freq: 600 } });
      s.tone('sawtooth', 139 * r, 0.9, { a: 0.3, peak: 0.12, filter: { type: 'lowpass', freq: 500 } });
      s.tone('sine', 49 * r, 0.9, { a: 0.2, peak: 0.25 });
      return 1.0;
    },
  },

  firebolt: {
    throttle: 0.04, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.noise(0.13, { a: 0.01, peak: 0.35, filter: { type: 'bandpass', freq: 700 * r, to: 2600 * r, q: 1.2 } });
      s.tone('sawtooth', 320 * r, 0.15, { freqTo: 120 * r, peak: 0.18, filter: { type: 'lowpass', freq: 1800 } });
      for (let i = 0; i < 3; i++) {
        s.noise(0.025, { t: s.t + 0.05 + i * 0.04, peak: 0.12, filter: { type: 'highpass', freq: 3400 } });
      }
      return 0.36;
    },
  },
  flame: {
    throttle: 0.08, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.noise(0.5, { a: 0.08, peak: 0.34, filter: { type: 'lowpass', freq: 850 * r, to: 420 * r } });
      s.noise(0.4, { t: s.t + 0.05, a: 0.1, peak: 0.14, filter: { type: 'bandpass', freq: 500 * r, q: 0.8 } });
      for (let i = 0; i < 4; i++) {
        s.noise(0.02, { t: s.t + 0.08 + i * 0.09, peak: 0.1, filter: { type: 'highpass', freq: 3000 + Math.random() * 2000 } });
      }
      return 0.6;
    },
  },
  nova: {
    throttle: 0.08, rev: 0.35, level: 0.95,
    play: (s) => {
      const r = s.rate;
      s.fm('sine', 1200 * r, 3.5, 800, 0.5, { peak: 0.28, freqTo: 600 * r, indexTo: 200 });
      s.noise(0.25, { peak: 0.24, filter: { type: 'highpass', freq: 4200 * r } });
      s.tone('sine', 2000 * r, 0.3, { freqTo: 620 * r, peak: 0.16 });
      return 0.7;
    },
  },
  meteor: {
    throttle: 0.1, rev: 0.4, level: 1.05,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 1900 * r, 0.7, { a: 0.05, peak: 0.22, freqTo: 280 * r });
      s.noise(0.7, { a: 0.1, peak: 0.12, filter: { type: 'bandpass', freq: 1200 * r, to: 400 * r, q: 1 } });
      const hit = s.t + 0.68;
      s.tone('sine', 84 * r, 0.5, { t: hit, peak: 0.7, freqTo: 28 * r });
      s.noise(0.4, { t: hit, peak: 0.5, filter: { type: 'lowpass', freq: 340 * r } });
      return 1.3;
    },
  },
  chain: {
    throttle: 0.05, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.fm('square', 190 * r, 14.1, 420, 0.16, { peak: 0.26, filter: { type: 'bandpass', freq: 1600 * r, q: 1.5 } });
      s.tone('square', 197 * r, 0.14, { peak: 0.14 });
      s.noise(0.11, { peak: 0.24, filter: { type: 'highpass', freq: 3000 * r } });
      return 0.3;
    },
  },
  ward: {
    throttle: 0.08, level: 0.8,
    play: (s) => {
      const r = s.rate;
      const notes = [440, 554, 659];
      for (let i = 0; i < notes.length; i++) {
        s.tone('sine', notes[i] * r, 0.4, { t: s.t + i * 0.07, a: 0.01, peak: 0.16 });
      }
      s.tone('sawtooth', 220 * r, 0.6, { a: 0.15, peak: 0.1, filter: { type: 'lowpass', freq: 700 } });
      return 0.8;
    },
  },
  buff: {
    throttle: 0.08, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 160 * r, 0.8, { freqTo: 185 * r, a: 0.22, peak: 0.16, filter: { type: 'lowpass', freq: 700, to: 1300 } });
      s.tone('sawtooth', 163 * r, 0.8, { freqTo: 188 * r, a: 0.25, peak: 0.12, filter: { type: 'lowpass', freq: 650, to: 1200 } });
      return 0.9;
    },
  },
  heal: {
    throttle: 0.08, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 660 * r, 1.0, { a: 0.02, peak: 0.22, vib: { rate: 5, depth: 3 } });
      s.tone('sine', 990 * r, 0.9, { t: s.t + 0.03, a: 0.02, peak: 0.14 });
      s.tone('sine', 1320 * r, 0.8, { t: s.t + 0.06, a: 0.02, peak: 0.08 });
      return 1.2;
    },
  },
  veil: {
    throttle: 0.06, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.noise(0.35, { a: 0.05, peak: 0.3, filter: { type: 'lowpass', freq: 520 * r, to: 200 * r } });
      s.noise(0.12, { t: s.t + 0.02, peak: 0.09, filter: { type: 'highpass', freq: 1800 * r } });
      return 0.45;
    },
  },
  rally: {
    throttle: 0.08, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 220 * r, 0.5, { a: 0.06, peak: 0.2, filter: { type: 'lowpass', freq: 1200 }, vib: { rate: 5.5, depth: 4 } });
      s.tone('sawtooth', 330 * r, 0.5, { a: 0.07, peak: 0.14, filter: { type: 'lowpass', freq: 1300 }, vib: { rate: 5.5, depth: 4 } });
      s.tone('sawtooth', 440 * r, 0.45, { t: s.t + 0.05, a: 0.08, peak: 0.08, filter: { type: 'lowpass', freq: 1500 } });
      return 0.7;
    },
  },

  growl: {
    throttle: 0.08, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 66 * r, 0.55, { a: 0.08, peak: 0.3, filter: { type: 'lowpass', freq: 320 }, vib: { rate: 9, depth: 11 } });
      s.noise(0.5, { a: 0.1, peak: 0.2, filter: { type: 'lowpass', freq: 210 * r } });
      return 0.7;
    },
  },
  skitter: {
    throttle: 0.05, level: 0.7,
    play: (s) => {
      const r = s.rate;
      for (let i = 0; i < 6; i++) {
        s.noise(0.02, { t: s.t + i * 0.035 + Math.random() * 0.012, peak: 0.24, filter: { type: 'highpass', freq: (3200 + Math.random() * 1600) * r } });
      }
      return 0.35;
    },
  },
  spit: {
    throttle: 0.05, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 720 * r, 0.07, { freqTo: 190 * r, peak: 0.28 });
      s.noise(0.05, { t: s.t + 0.01, peak: 0.24, filter: { type: 'bandpass', freq: 1250 * r, q: 2 } });
      return 0.2;
    },
  },
  boar: {
    throttle: 0.07, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.noise(0.06, { peak: 0.2, filter: { type: 'highpass', freq: 1500 * r } });
      s.tone('sawtooth', 92 * r, 0.16, { t: s.t + 0.02, freqTo: 68 * r, a: 0.02, peak: 0.34, filter: { type: 'lowpass', freq: 500 } });
      s.noise(0.12, { t: s.t + 0.02, peak: 0.3, filter: { type: 'bandpass', freq: 310 * r, q: 3 } });
      return 0.35;
    },
  },
  howl: {
    throttle: 0.1, rev: 0.4, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('triangle', 300 * r, 0.85, { freqTo: 520 * r, glideT: 0.25, a: 0.08, peak: 0.26, vib: { rate: 5.5, depth: 9 } });
      s.tone('sine', 600 * r, 0.7, { t: s.t + 0.05, freqTo: 1010 * r, glideT: 0.3, a: 0.1, peak: 0.1 });
      return 0.95;
    },
  },
  arrow: {
    throttle: 0.04, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.noise(0.25, { a: 0.03, peak: 0.2, filter: { type: 'bandpass', freq: 900 * r, to: 2500 * r, q: 1.6 } });
      s.noise(0.1, { t: s.t + 0.12, peak: 0.08, filter: { type: 'highpass', freq: 3200 * r } });
      return 0.35;
    },
  },
  bow: {
    throttle: 0.04, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 185 * r, 0.08, { freqTo: 120 * r, peak: 0.3, filter: { type: 'bandpass', freq: 800 * r, q: 2 } });
      s.noise(0.02, { peak: 0.3, filter: { type: 'highpass', freq: 2600 * r } });
      s.noise(0.06, { t: s.t + 0.01, peak: 0.16, filter: { type: 'bandpass', freq: 750 * r, q: 1.5 } });
      return 0.25;
    },
  },
  groan: {
    throttle: 0.08, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 88 * r, 0.7, { freqTo: 58 * r, a: 0.1, peak: 0.28, filter: { type: 'lowpass', freq: 420 }, vib: { rate: 4, depth: 5 } });
      s.tone('sine', 45 * r, 0.7, { a: 0.12, peak: 0.22 });
      return 0.85;
    },
  },
  squish: {
    throttle: 0.05, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 260 * r, 0.1, { freqTo: 85 * r, peak: 0.3 });
      s.noise(0.12, { a: 0.01, peak: 0.28, filter: { type: 'bandpass', freq: 520 * r, to: 240 * r, q: 1.5 } });
      s.tone('sine', 390 * r, 0.05, { t: s.t + 0.06, freqTo: 620 * r, peak: 0.13 });
      return 0.3;
    },
  },
  wail: {
    throttle: 0.1, rev: 0.7, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 510 * r, 1.1, { freqTo: 430 * r, a: 0.2, peak: 0.2, vib: { rate: 3, depth: 16 } });
      s.noise(0.8, { a: 0.25, peak: 0.07, filter: { type: 'bandpass', freq: 1250 * r, q: 0.8 } });
      return 1.3;
    },
  },
  smash: {
    throttle: 0.06, rev: 0.3,
    play: (s) => {
      const r = s.rate;
      s.noise(0.25, { peak: 0.55, filter: { type: 'lowpass', freq: 420 * r } });
      s.tone('sine', 72 * r, 0.3, { freqTo: 33 * r, peak: 0.6 });
      for (let i = 0; i < 3; i++) {
        s.noise(0.025, { t: s.t + 0.08 + i * 0.06, peak: 0.1, filter: { type: 'highpass', freq: 2100 } });
      }
      return 0.6;
    },
  },
  zap: {
    throttle: 0.05, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.fm('square', 95 * r, 7.3, 520, 0.18, { peak: 0.26 });
      s.noise(0.12, { peak: 0.28, filter: { type: 'highpass', freq: 2100 * r } });
      for (let i = 0; i < 4; i++) {
        s.noise(0.018, { t: s.t + i * 0.03, peak: 0.14, filter: { type: 'highpass', freq: 4200 + Math.random() * 2000 } });
      }
      return 0.35;
    },
  },
  golem: {
    throttle: 0.08, rev: 0.3, level: 1.05,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 56 * r, 0.5, { a: 0.02, peak: 0.6, freqTo: 29 * r });
      s.noise(0.4, { a: 0.05, peak: 0.42, filter: { type: 'lowpass', freq: 210 * r } });
      for (let i = 0; i < 4; i++) {
        s.noise(0.05, { t: s.t + 0.05 + i * 0.08, peak: 0.1, filter: { type: 'lowpass', freq: 850 } });
      }
      return 0.8;
    },
  },
  screech: {
    throttle: 0.06, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.fm('sine', 2500 * r, 2.7, 950, 0.35, { peak: 0.22, freqTo: 1400 * r, indexTo: 300 });
      s.noise(0.3, { peak: 0.18, filter: { type: 'bandpass', freq: 3100 * r, to: 1500 * r, q: 2 } });
      return 0.45;
    },
  },
  firebreath: {
    throttle: 0.1, level: 0.95,
    play: (s) => {
      const r = s.rate;
      s.noise(0.7, { a: 0.1, peak: 0.38, filter: { type: 'lowpass', freq: 1300 * r, to: 480 * r } });
      s.tone('sawtooth', 72 * r, 0.5, { a: 0.12, peak: 0.18, filter: { type: 'lowpass', freq: 260 } });
      for (let i = 0; i < 5; i++) {
        s.noise(0.02, { t: s.t + 0.06 + i * 0.11, peak: 0.09, filter: { type: 'highpass', freq: 2800 + Math.random() * 2400 } });
      }
      return 0.85;
    },
  },
  royal: {
    throttle: 0.1, level: 0.95,
    play: (s) => {
      const r = s.rate;
      for (const m of [196, 247, 294]) {
        s.tone('sawtooth', m * r, 0.5, { a: 0.04, peak: 0.16, filter: { type: 'lowpass', freq: 1500 } });
      }
      s.tone('sine', 98 * r, 0.5, { a: 0.05, peak: 0.22 });
      return 0.7;
    },
  },
  king: {
    throttle: 0.12, rev: 0.6, level: 1.1,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 56 * r, 0.8, { freqTo: 37 * r, a: 0.05, peak: 0.44, filter: { type: 'lowpass', freq: 300 }, vib: { rate: 7, depth: 6 } });
      s.fm('sine', 56 * r, 2.1, 220, 0.8, { peak: 0.2 });
      s.noise(0.7, { a: 0.08, peak: 0.34, filter: { type: 'lowpass', freq: 260 * r } });
      s.tone('sine', 30 * r, 0.8, { a: 0.06, peak: 0.4 });
      return 1.1;
    },
  },

  footstep: {
    throttle: 0.03, level: 0.75,
    play: (s) => {
      const r = s.rate;
      s.noise(0.05, { peak: 0.24, filter: { type: 'lowpass', freq: 620 * r } });
      s.tone('sine', 92 * r, 0.04, { freqTo: 60 * r, peak: 0.13 });
      return 0.12;
    },
  },
  footstep_hard: {
    throttle: 0.03, level: 0.85,
    play: (s) => {
      const r = s.rate;
      s.noise(0.04, { peak: 0.3, filter: { type: 'bandpass', freq: 1600 * r, q: 0.8 } });
      s.tone('sine', 210 * r, 0.03, { freqTo: 120 * r, peak: 0.18 });
      return 0.1;
    },
  },
  portal: {
    throttle: 0.15, rev: 0.5, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 300 * r, 0.5, { a: 0.05, peak: 0.22, freqTo: 1250 * r });
      s.noise(0.6, { a: 0.2, peak: 0.14, filter: { type: 'highpass', freq: 2100 * r } });
      s.tone('sine', 80 * r, 0.5, { a: 0.1, peak: 0.18, freqTo: 165 * r });
      return 0.9;
    },
  },
  levelup: {
    throttle: 0.2, level: 0.9,
    play: (s) => {
      const r = s.rate;
      const notes = [523, 659, 784, 1046];
      for (let i = 0; i < notes.length; i++) {
        s.tone('triangle', notes[i] * r, 0.5, { t: s.t + i * 0.09, a: 0.01, peak: 0.2 });
      }
      s.noise(0.2, { t: s.t + 0.3, peak: 0.09, filter: { type: 'highpass', freq: 5200 } });
      return 1.0;
    },
  },
  loot: {
    throttle: 0.05, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.fm('sine', 1046 * r, 2.0, 160, 0.25, { peak: 0.2 });
      s.fm('sine', 1318 * r, 2.0, 160, 0.25, { t: s.t + 0.07, peak: 0.18 });
      return 0.45;
    },
  },
  potion: {
    throttle: 0.08, level: 0.8,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 310 * r, 0.06, { freqTo: 180 * r, peak: 0.26 });
      s.tone('sine', 280 * r, 0.06, { t: s.t + 0.12, freqTo: 160 * r, peak: 0.22 });
      s.noise(0.08, { t: s.t + 0.26, peak: 0.18, filter: { type: 'lowpass', freq: 520 * r } });
      s.noise(0.05, { t: s.t + 0.26, peak: 0.09, filter: { type: 'highpass', freq: 1500 * r } });
      return 0.5;
    },
  },
  gold: {
    throttle: 0.06, level: 0.8,
    play: (s) => {
      const r = s.rate;
      for (let i = 0; i < 5; i++) {
        const f = (1900 + Math.random() * 1200) * r;
        s.fm('sine', f, 2.4, 120, 0.12, { t: s.t + i * 0.045 + Math.random() * 0.02, peak: 0.12 });
      }
      s.noise(0.05, { peak: 0.08, filter: { type: 'highpass', freq: 6000 } });
      return 0.5;
    },
  },
  ui_click: {
    throttle: 0.03, level: 0.7,
    play: (s) => {
      const r = s.rate;
      s.noise(0.02, { peak: 0.2, filter: { type: 'highpass', freq: 2100 * r } });
      s.tone('sine', 1250 * r, 0.025, { peak: 0.1 });
      return 0.08;
    },
  },
  ui_open: {
    throttle: 0.05, level: 0.7,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 660 * r, 0.12, { freqTo: 880 * r, a: 0.01, peak: 0.16 });
      s.tone('sine', 990 * r, 0.1, { t: s.t + 0.02, a: 0.01, peak: 0.08 });
      return 0.3;
    },
  },
  ui_close: {
    throttle: 0.05, level: 0.7,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 880 * r, 0.12, { freqTo: 587 * r, a: 0.01, peak: 0.16 });
      s.tone('sine', 660 * r, 0.1, { t: s.t + 0.02, a: 0.01, peak: 0.08 });
      return 0.3;
    },
  },
  chat: {
    throttle: 0.05, level: 0.6,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 990 * r, 0.07, { a: 0.005, peak: 0.15 });
      s.noise(0.02, { peak: 0.07, filter: { type: 'highpass', freq: 3200 } });
      return 0.2;
    },
  },
  error: {
    throttle: 0.1, level: 0.7,
    play: (s) => {
      const r = s.rate;
      s.tone('square', 132 * r, 0.18, { peak: 0.18, filter: { type: 'lowpass', freq: 800 } });
      s.tone('square', 137 * r, 0.18, { peak: 0.12, filter: { type: 'lowpass', freq: 750 } });
      return 0.25;
    },
  },
  death: {
    throttle: 0.15, rev: 0.3, level: 0.95,
    play: (s) => {
      const r = s.rate;
      s.tone('sawtooth', 220 * r, 0.8, { a: 0.02, peak: 0.26, freqTo: 58 * r, filter: { type: 'lowpass', freq: 620, to: 190 } });
      s.noise(0.6, { a: 0.1, peak: 0.18, filter: { type: 'lowpass', freq: 420 * r } });
      s.tone('sine', 52 * r, 0.7, { t: s.t + 0.1, freqTo: 30 * r, peak: 0.26 });
      return 1.0;
    },
  },
  respawn: {
    throttle: 0.15, rev: 0.3, level: 0.9,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 220 * r, 0.5, { a: 0.06, peak: 0.2, freqTo: 660 * r });
      s.tone('sine', 330 * r, 0.45, { t: s.t + 0.05, a: 0.08, peak: 0.12, freqTo: 990 * r });
      s.noise(0.4, { a: 0.15, peak: 0.11, filter: { type: 'highpass', freq: 2600 * r } });
      return 0.8;
    },
  },
  boss_phase: {
    throttle: 0.2, rev: 0.4,
    play: (s) => {
      const r = s.rate;
      for (const m of [110, 155, 220]) {
        s.tone('sawtooth', m * r, 0.6, { a: 0.03, peak: 0.18, filter: { type: 'lowpass', freq: 900 } });
      }
      s.noise(0.5, { a: 0.05, peak: 0.18, filter: { type: 'bandpass', freq: 400 * r, to: 2100 * r, q: 1.2 } });
      const hit = s.t + 0.45;
      s.tone('sine', 62 * r, 0.4, { t: hit, freqTo: 28 * r, peak: 0.5 });
      s.noise(0.3, { t: hit, peak: 0.3, filter: { type: 'lowpass', freq: 300 * r } });
      return 1.1;
    },
  },
  boss_die: {
    throttle: 0.3, rev: 0.7, level: 1.1,
    play: (s) => {
      const r = s.rate;
      s.tone('sine', 100 * r, 1.2, { a: 0.02, peak: 0.7, freqTo: 19 * r });
      s.noise(1.0, { a: 0.05, peak: 0.45, filter: { type: 'lowpass', freq: 320 * r, to: 120 * r } });
      for (let i = 0; i < 6; i++) {
        s.noise(0.03, { t: s.t + 0.15 + i * 0.13, peak: 0.1, filter: { type: 'highpass', freq: 1800 + Math.random() * 1800 } });
      }
      s.fm('sine', 82 * r, 1.41, 380, 1.5, { t: s.t + 0.1, peak: 0.16 });
      return 1.8;
    },
  },
  victory: {
    throttle: 0.3, level: 0.95,
    play: (s) => {
      const r = s.rate;
      const notes = [392, 494, 587, 784];
      for (let i = 0; i < notes.length; i++) {
        const st = s.t + i * 0.12;
        s.tone('triangle', notes[i] * r, 0.8, { t: st, a: 0.015, peak: 0.18 });
        s.tone('sawtooth', notes[i] * r, 0.7, { t: st, a: 0.02, peak: 0.07, filter: { type: 'lowpass', freq: 1600 } });
      }
      s.tone('sine', 98 * r, 1.2, { a: 0.2, peak: 0.2 });
      s.noise(0.3, { t: s.t + 0.4, peak: 0.07, filter: { type: 'highpass', freq: 5000 } });
      return 1.4;
    },
  },
};

export const SFX_IDS: string[] = Object.keys(SFX);

type TrackFactory = (api: MusicApi, stepDur: number) => (step: number, t: number, out: GainNode) => void;

const menuTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  const mel: Array<[number, number]> = [[0, 57], [8, 60], [14, 64], [22, 62], [26, 59]];
  return (step, t, out) => {
    const s = step % 32;
    if (s === 0) api.pad(t, out, [45, 52, 57], loop * 1.03, { cutoff: 420, peak: 0.085, a: 2.2, r: 2.0 });
    for (const [ps, m] of mel) {
      if (ps === s) {
        api.tone({ t, wave: 'triangle', freq: hz(m), dur: 1.6, a: 0.02, d: 1.4, peak: 0.13, filter: { type: 'lowpass', freq: 2200 }, vib: { rate: 4, depth: 3 }, out });
      }
    }
    if (s === 16 && ((step >> 5) & 1) === 1) api.bell(t, out, 76, 2.2, 0.07);
  };
};

const townTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  const chords = [[50, 53, 57, 60], [45, 52, 57, 60]];
  return (step, t, out) => {
    const s = step % 32;
    if (s === 0) api.pad(t, out, [38, 45], loop * 1.03, { cutoff: 340, peak: 0.075, a: 1.6, r: 1.4 });
    if (s % 2 === 0) {
      const ch = chords[(s >> 3) & 1];
      const n = ch[(s >> 1) & 3];
      api.tone({ t, wave: 'triangle', freq: hz(n + 12), dur: 0.3, a: 0.004, d: 0.26, peak: 0.1, filter: { type: 'lowpass', freq: 2600 }, out });
      if (s % 8 === 0) api.tone({ t, wave: 'sine', freq: hz(ch[0] - 12), dur: 0.5, a: 0.01, d: 0.45, peak: 0.14, out });
    }
    if (s % 16 === 0) api.kick(t, out, 0.2, 120, 50, 0.22);
    if (s % 8 === 4) api.hat(t, out, 0.045);
  };
};

const fieldsTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  const mel: Array<[number, number]> = [[0, 69], [6, 72], [12, 74], [20, 76], [26, 72], [30, 67]];
  return (step, t, out) => {
    const s = step % 32;
    const L = step >> 5;
    if (s === 0) api.pad(t, out, (L & 1) === 0 ? [45, 52, 60] : [43, 50, 59], loop * 1.05, { cutoff: 520, peak: 0.07, a: 2.0, r: 1.8 });
    for (const [ps, m] of mel) {
      if (ps === s) {
        api.tone({ t, wave: 'triangle', freq: hz(m), dur: 1.3, a: 0.03, d: 1.1, peak: 0.12, filter: { type: 'lowpass', freq: 2400 }, vib: { rate: 5, depth: 2.5 }, out });
      }
    }
    if (s % 16 === 0) api.tone({ t, wave: 'sine', freq: hz((L & 1) === 0 ? 45 : 43), dur: 0.6, a: 0.02, d: 0.55, peak: 0.15, out });
  };
};

const hollowTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  const bells: Array<[number, number]> = [[0, 64], [8, 65], [16, 60], [24, 65], [28, 59]];
  return (step, t, out) => {
    const s = step % 32;
    if (s === 0) {
      api.pad(t, out, [28, 35], loop * 1.03, { cutoff: 210, peak: 0.1, a: 2.6, r: 2.0 });
      api.noise({ t, buf: api.bufs.white, dur: loop, a: 3, d: 0, s: 1, peak: 0.022, r: 2.5, filter: { type: 'bandpass', freq: 800, q: 0.6 }, out });
    }
    for (const [ps, m] of bells) {
      if (ps === s) api.bell(t, out, m, 2.4, 0.09);
    }
    if (s % 16 === 0) api.kick(t, out, 0.16, 62, 30, 0.45);
  };
};

const wastesTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  const ost = [40, 40, 41, 40, 40, 40, 43, 41];
  return (step, t, out) => {
    const s = step % 32;
    const L = step >> 5;
    if (s % 4 === 0) api.kick(t, out, s % 16 === 0 ? 0.28 : 0.15, 55, 30, 0.35);
    if (s % 2 === 0) {
      const n = ost[(s >> 1) & 7];
      api.tone({ t, wave: 'sawtooth', freq: hz(n), dur: 0.14, a: 0.004, d: 0.12, peak: 0.1, filter: { type: 'lowpass', freq: 620, q: 2 }, out });
    }
    if (s % 8 === 6) api.noise({ t, buf: api.bufs.white, dur: 0.04, peak: 0.055, filter: { type: 'highpass', freq: 3200 }, out });
    if (s === 0 && (L & 1) === 1) api.pad(t, out, [28, 34], loop * 2, { cutoff: 280, peak: 0.08, a: 2.0, r: 2.0 });
  };
};

const throneTrack: TrackFactory = (api, sd) => {
  const loop = 32 * sd;
  return (step, t, out) => {
    const s = step % 32;
    const L = step >> 5;
    if (s === 0) {
      api.pad(t, out, [28, 35, 40, 41], loop * 1.02, { cutoff: 320, peak: 0.11, a: 3.0, r: 2.5 });
      api.tone({ t, wave: 'sine', freq: hz(76), dur: loop, a: 2.5, d: 0, s: 1, peak: 0.026, r: 2.0, out });
      api.tone({ t, wave: 'sine', freq: hz(77), dur: loop, a: 2.5, d: 0, s: 1, peak: 0.026, r: 2.0, out });
    }
    if (s === 0 && (L & 1) === 0) api.bell(t, out, 40, 4.0, 0.13);
    if (s % 16 === 8) {
      api.kick(t, out, 0.26, 70, 24, 0.5);
      api.noise({ t, buf: api.bufs.brown, dur: 0.35, peak: 0.14, filter: { type: 'lowpass', freq: 220 }, out });
    }
  };
};

const bossTrack: TrackFactory = (api) => {
  const ost = [40, 40, 43, 40, 45, 43, 40, 38];
  const toms = [220, 180, 140, 100];
  return (step, t, out) => {
    const s = step % 32;
    if (s % 4 === 0) api.kick(t, out, 0.3, 150, 45, 0.16);
    if (s === 30) api.kick(t, out, 0.2, 150, 45, 0.14);
    if (s % 4 === 2) api.hat(t, out, 0.09);
    if (s % 16 === 14) api.hat(t, out, 0.15);
    if (s % 2 === 0) {
      const n = ost[(s >> 1) & 7];
      api.tone({ t, wave: 'sawtooth', freq: hz(n), dur: 0.1, a: 0.003, d: 0.09, peak: 0.13, filter: { type: 'lowpass', freq: 1000, q: 2 }, out });
    }
    if (s === 16) {
      for (const m of [52, 55, 59]) {
        api.tone({ t, wave: 'sawtooth', freq: hz(m), dur: 0.3, a: 0.005, d: 0.28, peak: 0.08, filter: { type: 'lowpass', freq: 1800 }, out });
      }
    }
    if (s >= 28) api.tom(t, out, toms[s - 28], 0.16);
  };
};

const MUSIC_DEFS: Record<Exclude<MusicTrack, 'none'>, { bpm: number; make: TrackFactory }> = {
  menu: { bpm: 62, make: menuTrack },
  town: { bpm: 84, make: townTrack },
  fields: { bpm: 76, make: fieldsTrack },
  hollow: { bpm: 58, make: hollowTrack },
  wastes: { bpm: 88, make: wastesTrack },
  throne: { bpm: 54, make: throneTrack },
  boss: { bpm: 142, make: bossTrack },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private ok = false;
  private disposed = false;

  private master: GainNode | null = null;
  private sfxIn: GainNode | null = null;
  private musicIn: GainNode | null = null;
  private ambIn: GainNode | null = null;
  private convolver: ConvolverNode | null = null;

  private white: AudioBuffer | null = null;
  private pink: AudioBuffer | null = null;
  private brown: AudioBuffer | null = null;

  private lx = 0;
  private ly = 0;
  private masterVol = 0.8;
  private muted = false;

  private voices: VoiceRec[] = [];
  private lastPlay = new Map<string, number>();
  private pending: PendingSfx[] = [];

  private instances: MusicInst[] = [];
  private currentMusic: MusicTrack = 'none';
  private musicTimer = 0;
  private sweepTimer = 0;
  private api: MusicApi | null = null;

  private amb: Ambience | null = null;
  private timers: number[] = [];

  private curT = 0;
  private curOut: GainNode | null = null;
  private sfxTone = (wave: OscWave, freq: number, dur: number, o: Partial<ToneOpts> = {}): void => {
    this.tone({ wave, freq, dur, t: this.curT, out: this.curOut!, ...o });
  };
  private sfxNoise = (dur: number, o: Partial<NoiseOpts> = {}): void => {
    this.noise({ dur, t: this.curT, out: this.curOut!, ...o });
  };
  private sfxFm = (wave: OscWave, freq: number, ratio: number, index: number, dur: number, o: Partial<FmOpts> = {}): void => {
    this.fm({ wave, freq, ratio, index, dur, t: this.curT, out: this.curOut!, ...o });
  };

  private onGesture = (): void => { void this.unlock(); };
  private onStateChange = (): void => {
    if (this.ctx && this.ctx.state === 'running') this.flushQueue();
  };

  constructor() {
    let ctx: AudioContext | null = null;
    try {
      const w = window as Window & { webkitAudioContext?: typeof AudioContext };
      const Ctor = typeof AudioContext !== 'undefined' ? AudioContext : w.webkitAudioContext;
      if (Ctor) ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      ctx = null;
    }
    this.ctx = ctx;
    if (!ctx) return;
    try {
      this.buildGraph();
    } catch {
      this.ctx = null;
      this.ok = false;
      return;
    }
    window.addEventListener('pointerdown', this.onGesture);
    window.addEventListener('keydown', this.onGesture);
    window.addEventListener('focus', this.onGesture);
    document.addEventListener('visibilitychange', this.onGesture);
    ctx.addEventListener('statechange', this.onStateChange);
    this.sweepTimer = window.setInterval(() => this.sweep(), 1000);
  }

  get state(): 'suspended' | 'running' | 'closed' | 'unavailable' {
    if (!this.ctx) return 'unavailable';
    const s = this.ctx.state;
    if (s === 'running') return 'running';
    if (s === 'closed') return 'closed';
    return 'suspended';
  }

  async unlock(): Promise<boolean> {
    if (this.disposed || !this.ok || !this.ctx) return false;
    const ctx = this.ctx;
    try {
      if (ctx.state !== 'running') await ctx.resume();
    } catch {
      return ctx.state === 'running';
    }
    const running = ctx.state === 'running';
    if (running) this.flushQueue();
    return running;
  }

  setListener(x: number, y: number): void {
    this.lx = x;
    this.ly = y;
  }

  sfx(id: string, opts?: SfxOptions): void {
    if (this.disposed || !this.ok || !this.ctx) return;
    if (!Object.prototype.hasOwnProperty.call(SFX, id)) return;
    const now = this.ctx.currentTime;
    if (this.ctx.state !== 'running') {
      this.enqueue(id, opts, now);
      return;
    }
    this.playSfx(id, opts, now);
  }

  music(track: MusicTrack, opts?: MusicOptions): void {
    if (this.disposed || !this.ok || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const fade = Math.max(0.05, opts?.fade ?? 2);
    if (track === this.currentMusic && this.instances.some(i => i.id === track && !i.dying)) return;
    for (const inst of this.instances) {
      if (inst.dying) continue;
      inst.dying = true;
      inst.dieAt = now + fade + 0.05;
      try {
        inst.gain.gain.cancelScheduledValues(now);
        inst.gain.gain.setValueAtTime(inst.gain.gain.value, now);
        inst.gain.gain.linearRampToValueAtTime(0.0001, now + fade);
      } catch { /* ignore */ }
    }
    this.currentMusic = track;
    const musicIn = this.musicIn;
    if (track === 'none' || !this.api || !musicIn) return;
    const def = MUSIC_DEFS[track];
    const stepDur = 60 / def.bpm / 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + fade);
    gain.connect(musicIn);
    this.instances.push({
      id: track,
      gain,
      fn: def.make(this.api, stepDur),
      step: 0,
      nextTime: now + 0.08,
      stepDur,
      dying: false,
      dieAt: 0,
    });
    if (!this.musicTimer) {
      this.musicTimer = window.setInterval(() => this.scheduleMusic(), 120);
    }
  }

  ambience(area: AreaId | null): void {
    if (this.disposed || !this.ok || !this.ctx) return;
    this.stopAmbience(0.8);
    if (area) this.startAmbience(area);
  }

  setMaster(v: number): void {
    this.masterVol = Math.max(0, Math.min(1, v));
    this.applyMaster();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyMaster();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopAmbience(0.05);
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
    if (this.sweepTimer) window.clearInterval(this.sweepTimer);
    this.sweepTimer = 0;
    for (const id of this.timers) window.clearTimeout(id);
    this.timers.length = 0;
    window.removeEventListener('pointerdown', this.onGesture);
    window.removeEventListener('keydown', this.onGesture);
    window.removeEventListener('focus', this.onGesture);
    document.removeEventListener('visibilitychange', this.onGesture);
    if (this.ctx) {
      this.ctx.removeEventListener('statechange', this.onStateChange);
      this.ctx.onstatechange = null;
    }
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const v of this.voices) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(0, now);
        v.gain.disconnect();
      } catch { /* ignore */ }
      for (const n of v.extra) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    }
    this.voices.length = 0;
    liveVoices = 0;
    for (const inst of this.instances) {
      try { inst.gain.disconnect(); } catch { /* ignore */ }
    }
    this.instances.length = 0;
    this.pending.length = 0;
    if (this.ctx && this.ctx.state !== 'closed') {
      try { void this.ctx.close(); } catch { /* ignore */ }
    }
  }

  private buildGraph(): void {
    const ctx = this.ctx!;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const master = ctx.createGain();
    master.gain.value = this.masterVol;
    comp.connect(master);
    master.connect(ctx.destination);
    this.master = master;

    const sfxIn = ctx.createGain();
    sfxIn.gain.value = 1;
    sfxIn.connect(comp);
    this.sfxIn = sfxIn;

    const musicIn = ctx.createGain();
    musicIn.gain.value = MUSIC_LEVEL;
    musicIn.connect(comp);
    this.musicIn = musicIn;

    const ambIn = ctx.createGain();
    ambIn.gain.value = AMB_LEVEL;
    ambIn.connect(comp);
    this.ambIn = ambIn;

    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(ctx, 2.4);
    const rev = ctx.createGain();
    rev.gain.value = 0.5;
    conv.connect(rev);
    rev.connect(comp);
    this.convolver = conv;

    const mSend = ctx.createGain();
    mSend.gain.value = 0.12;
    musicIn.connect(mSend);
    mSend.connect(conv);

    const aSend = ctx.createGain();
    aSend.gain.value = 0.2;
    ambIn.connect(aSend);
    aSend.connect(conv);

    this.white = makeNoiseBuffer(ctx, 'white', 2);
    this.pink = makeNoiseBuffer(ctx, 'pink', 2);
    this.brown = makeNoiseBuffer(ctx, 'brown', 2.5);

    this.api = {
      bufs: { white: this.white!, pink: this.pink!, brown: this.brown! },
      tone: (o) => this.tone(o),
      noise: (o) => this.noise(o),
      kick: (t, out, gain, f0, f1, dur) => this.percKick(t, out, gain, f0, f1, dur),
      hat: (t, out, gain) => this.percHat(t, out, gain),
      tom: (t, out, freq, gain) => this.percTom(t, out, freq, gain),
      pad: (t, out, midis, dur, o) => this.pad(t, out, midis, dur, o),
      bell: (t, out, midi, dur, peak) => this.bell(t, out, midi, dur, peak),
    };
    this.ok = true;
  }

  private applyMaster(): void {
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0.0001 : Math.max(0.0001, this.masterVol);
    try {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
      this.master.gain.linearRampToValueAtTime(target, now + 0.08);
    } catch { /* ignore */ }
  }

  private sweep(): void {
    if (!this.ctx || this.disposed) return;
    const now = this.ctx.currentTime;
    this.pruneVoices(now);
    if (this.pending.length > 0) {
      this.pending = this.pending.filter(p => now - p.at <= QUEUE_MAX_AGE);
    }
  }

  private enqueue(id: string, opts: SfxOptions | undefined, now: number): void {
    const q = this.pending.filter(p => now - p.at <= QUEUE_MAX_AGE);
    q.push({ id, opts, at: now });
    while (q.length > QUEUE_MAX) q.shift();
    this.pending = q;
  }

  private flushQueue(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const q = this.pending;
    this.pending = [];
    for (const p of q) {
      if (now - p.at <= QUEUE_MAX_AGE) this.playSfx(p.id, p.opts, now);
    }
  }

  private playSfx(id: string, opts: SfxOptions | undefined, now: number): void {
    const def = SFX[id];
    if (!def) return;
    const ctx = this.ctx!;
    const thr = def.throttle ?? DEFAULT_THROTTLE;
    const last = this.lastPlay.get(id);
    if (last !== undefined && now - last < thr) return;
    this.lastPlay.set(id, now);

    const vol = opts?.vol ?? 1;
    if (!(vol > 0)) return;
    let att = 1;
    let pan = 0;
    if (opts?.x !== undefined || opts?.y !== undefined) {
      const dx = (opts.x ?? 0) - this.lx;
      const dy = (opts.y ?? 0) - this.ly;
      const d = Math.sqrt(dx * dx + dy * dy);
      att = d <= 2 ? 1 : 1 - (d - 2) / ROLLOFF_UNITS;
      if (att <= 0.02) return;
      pan = Math.max(-1, Math.min(1, (dx - dy) / PAN_DIVISOR));
    }

    this.pruneVoices(now);
    while (this.voices.length >= MAX_VOICES) this.dropOldest(now);

    const rate = Math.max(0.25, Math.min(4, opts?.rate ?? 1)) * (0.97 + Math.random() * 0.06);
    const t = now + 0.004 + Math.max(0, opts?.delay ?? 0);
    const out = ctx.createGain();
    out.gain.value = vol * att * (def.level ?? 1);
    const extra: AudioNode[] = [];
    let node: AudioNode = out;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      out.connect(p);
      node = p;
      extra.push(p);
    }
    node.connect(this.sfxIn!);
    if (def.rev && this.convolver) {
      const s = ctx.createGain();
      s.gain.value = def.rev;
      out.connect(s);
      s.connect(this.convolver);
      extra.push(s);
    }

    this.curT = t;
    this.curOut = out;
    let dur = 1.5;
    try {
      const r = def.play({ t, out, rate, tone: this.sfxTone, noise: this.sfxNoise, fm: this.sfxFm });
      if (typeof r === 'number' && r > 0) dur = r;
    } catch { /* ignore */ }
    this.curOut = null;

    this.voices.push({ gain: out, end: t + dur + 0.15, extra });
    liveVoices++;
  }

  private pruneVoices(now: number): void {
    const vs = this.voices;
    for (let i = vs.length - 1; i >= 0; i--) {
      const v = vs[i];
      if (v.end <= now) {
        vs.splice(i, 1);
        liveVoices--;
        try { v.gain.disconnect(); } catch { /* ignore */ }
        for (const n of v.extra) {
          try { n.disconnect(); } catch { /* ignore */ }
        }
      }
    }
  }

  private dropOldest(now: number): void {
    if (this.voices.length === 0) return;
    const v = this.voices.shift()!;
    liveVoices--;
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(v.gain.gain.value, now);
      v.gain.gain.linearRampToValueAtTime(0, now + 0.04);
    } catch { /* ignore */ }
    const gain = v.gain;
    const extra = v.extra;
    this.later(() => {
      try { gain.disconnect(); } catch { /* ignore */ }
      for (const n of extra) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    }, 90);
  }

  private later(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      const i = this.timers.indexOf(id);
      if (i >= 0) this.timers.splice(i, 1);
      if (!this.disposed) fn();
    }, ms);
    this.timers.push(id);
  }

  private env(param: AudioParam, t: number, dur: number, a: number, d: number, s: number, peak: number, r: number): void {
    const p = Math.max(0.0002, peak);
    const atk = Math.max(0.002, a);
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(p, t + atk);
    if (s > 0) {
      const holdFrom = t + atk;
      const holdTo = holdFrom + Math.max(0, d);
      if (d > 0) param.linearRampToValueAtTime(p * s, holdTo);
      const level = d > 0 ? p * s : p;
      const relStart = Math.max(holdFrom, t + dur - Math.max(0.001, r));
      if (relStart < t + dur) {
        param.setValueAtTime(level, relStart);
        param.linearRampToValueAtTime(0, t + dur);
      }
    } else {
      param.exponentialRampToValueAtTime(0.0002, t + Math.max(atk + d, dur * 0.999, atk + 0.002));
    }
  }

  private tone(o: ToneOpts): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = o.wave;
    osc.frequency.setValueAtTime(Math.max(20, o.freq), o.t);
    if (o.freqTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo), o.t + (o.glideT ?? o.dur));
    }
    if (o.detune) osc.detune.value = o.detune;
    const chain: AudioNode[] = [];
    let node: AudioNode = osc;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.Q.value = o.filter.q ?? 0.8;
      f.frequency.setValueAtTime(Math.max(20, o.filter.freq), o.t);
      if (o.filter.to !== undefined) {
        f.frequency.exponentialRampToValueAtTime(Math.max(20, o.filter.to), o.t + o.dur);
      }
      osc.connect(f);
      node = f;
      chain.push(f);
    }
    const g = ctx.createGain();
    this.env(g.gain, o.t, o.dur, o.a ?? 0.005, o.d ?? o.dur * 0.4, o.s ?? 0, o.peak ?? 0.4, o.r ?? Math.min(0.2, o.dur * 0.3));
    node.connect(g);
    g.connect(o.out);
    chain.push(g);
    if (o.vib) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = o.vib.rate;
      const lg = ctx.createGain();
      lg.gain.value = o.vib.depth;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(o.t);
      lfo.stop(o.t + o.dur + 0.05);
      lfo.onended = () => {
        try { lfo.disconnect(); lg.disconnect(); } catch { /* ignore */ }
      };
    }
    osc.start(o.t);
    osc.stop(o.t + o.dur + 0.05);
    osc.onended = () => {
      for (const n of chain) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    };
  }

  private noise(o: NoiseOpts): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = o.buf ?? this.white!;
    src.playbackRate.value = o.rate ?? 1;
    const chain: AudioNode[] = [];
    let node: AudioNode = src;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.Q.value = o.filter.q ?? 0.8;
      f.frequency.setValueAtTime(Math.max(20, o.filter.freq), o.t);
      if (o.filter.to !== undefined) {
        f.frequency.exponentialRampToValueAtTime(Math.max(20, o.filter.to), o.t + o.dur);
      }
      src.connect(f);
      node = f;
      chain.push(f);
    }
    const g = ctx.createGain();
    this.env(g.gain, o.t, o.dur, o.a ?? 0.003, o.d ?? o.dur * 0.5, o.s ?? 0, o.peak ?? 0.4, o.r ?? Math.min(0.15, o.dur * 0.4));
    node.connect(g);
    g.connect(o.out);
    chain.push(g);
    src.start(o.t);
    src.stop(o.t + o.dur + 0.05);
    src.onended = () => {
      for (const n of chain) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    };
  }

  private fm(o: FmOpts): void {
    const ctx = this.ctx!;
    const car = ctx.createOscillator();
    car.type = o.wave;
    car.frequency.setValueAtTime(Math.max(20, o.freq), o.t);
    if (o.freqTo !== undefined) {
      car.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo), o.t + o.dur);
    }
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(20, o.freq * o.ratio), o.t);
    if (o.freqTo !== undefined) {
      mod.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqTo * o.ratio), o.t + o.dur);
    }
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(Math.max(1, o.index), o.t);
    if (o.indexTo !== undefined) {
      mg.gain.exponentialRampToValueAtTime(Math.max(1, o.indexTo), o.t + o.dur);
    }
    mod.connect(mg);
    mg.connect(car.frequency);
    const chain: AudioNode[] = [car, mod, mg];
    let node: AudioNode = car;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.Q.value = o.filter.q ?? 0.8;
      f.frequency.setValueAtTime(Math.max(20, o.filter.freq), o.t);
      if (o.filter.to !== undefined) {
        f.frequency.exponentialRampToValueAtTime(Math.max(20, o.filter.to), o.t + o.dur);
      }
      car.connect(f);
      node = f;
      chain.push(f);
    }
    const g = ctx.createGain();
    this.env(g.gain, o.t, o.dur, o.a ?? 0.004, o.d ?? o.dur * 0.5, 0, o.peak ?? 0.3, Math.min(0.15, o.dur * 0.3));
    node.connect(g);
    g.connect(o.out);
    chain.push(g);
    car.start(o.t);
    car.stop(o.t + o.dur + 0.05);
    mod.start(o.t);
    mod.stop(o.t + o.dur + 0.05);
    car.onended = () => {
      for (const n of chain) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    };
  }

  private percKick(t: number, out: AudioNode, gain: number, f0 = 150, f1 = 45, dur = 0.2): void {
    this.tone({ t, wave: 'sine', freq: f0, freqTo: f1, glideT: dur * 0.7, dur, a: 0.002, peak: gain, out });
    this.noise({ t, dur: 0.02, peak: gain * 0.4, filter: { type: 'highpass', freq: 1200 }, out });
  }

  private percHat(t: number, out: AudioNode, gain: number): void {
    this.noise({ t, dur: 0.035, a: 0.001, peak: gain, filter: { type: 'highpass', freq: 7000 }, out });
  }

  private percTom(t: number, out: AudioNode, freq: number, gain: number): void {
    this.tone({ t, wave: 'sine', freq, freqTo: freq * 0.55, dur: 0.22, a: 0.003, peak: gain, out });
    this.noise({ t, buf: this.brown!, dur: 0.06, peak: gain * 0.3, filter: { type: 'lowpass', freq: 900 }, out });
  }

  private pad(t: number, out: AudioNode, midis: number[], dur: number, o?: { cutoff?: number; peak?: number; a?: number; r?: number }): void {
    const ctx = this.ctx!;
    const cutoff = o?.cutoff ?? 450;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    this.env(g.gain, t, dur, o?.a ?? 1.5, 0, 1, o?.peak ?? 0.1, o?.r ?? 1.2);
    f.connect(g);
    g.connect(out);
    const oscs: OscillatorNode[] = [];
    for (const m of midis) {
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = hz(m);
        osc.detune.value = det;
        osc.connect(f);
        osc.start(t);
        osc.stop(t + dur + 0.1);
        oscs.push(osc);
      }
    }
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = cutoff * 0.25;
    lfo.connect(lg);
    lg.connect(f.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
    const first = oscs[0];
    if (first) {
      first.onended = () => {
        try { f.disconnect(); g.disconnect(); lfo.disconnect(); lg.disconnect(); } catch { /* ignore */ }
        for (const os of oscs) {
          try { os.disconnect(); } catch { /* ignore */ }
        }
      };
    }
  }

  private bell(t: number, out: AudioNode, midi: number, dur: number, peak: number): void {
    const f = hz(midi);
    this.fm({ t, wave: 'sine', freq: f, ratio: 3.01, index: f * 1.2, dur, a: 0.005, d: dur * 0.8, peak, out });
    this.fm({ t, wave: 'sine', freq: f, ratio: 5.4, index: f * 0.5, dur: dur * 0.7, a: 0.004, d: dur * 0.6, peak: peak * 0.4, out });
  }

  private scheduleMusic(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.disposed) return;
    const now = this.ctx.currentTime;
    for (let i = this.instances.length - 1; i >= 0; i--) {
      const inst = this.instances[i];
      if (inst.dying && inst.dieAt <= now) {
        this.instances.splice(i, 1);
        try { inst.gain.disconnect(); } catch { /* ignore */ }
        continue;
      }
      if (inst.dying) continue;
      if (inst.nextTime < now - 0.5) inst.nextTime = now + 0.05;
      let guard = 0;
      while (inst.nextTime < now + 0.4 && guard++ < 64) {
        try {
          inst.fn(inst.step, inst.nextTime, inst.gain);
        } catch { /* ignore */ }
        inst.step++;
        inst.nextTime += inst.stepDur;
      }
    }
  }

  private startAmbience(area: AreaId): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + 1.6);
    g.connect(this.ambIn!);
    const amb: Ambience = { area, gain: g, nodes: [g], sources: [], timer: 0 };
    this.amb = amb;
    const W = this.white!;
    const B = this.brown!;
    const P = this.pink!;
    switch (area) {
      case 'town': {
        this.bed(amb, W, { type: 'bandpass', freq: 480, q: 0.5 }, 0.16, 0.13, 0.05, 0, 0);
        this.bed(amb, P, { type: 'lowpass', freq: 900 }, 0.06, 0, 0, 0.09, 0.02);
        this.ambLoop(amb, 4500, 10000, () => this.townClang(amb));
        break;
      }
      case 'fields': {
        this.bed(amb, W, { type: 'lowpass', freq: 420, q: 0.7 }, 0.2, 0.06, 200, 0.07, 0.05);
        this.ambLoop(amb, 3500, 9000, () => this.fieldChirp(amb));
        this.ambLoop(amb, 7000, 15000, () => this.fieldCreak(amb));
        break;
      }
      case 'hollow': {
        this.bed(amb, B, { type: 'lowpass', freq: 240 }, 0.26, 0.05, 90, 0.08, 0.06);
        this.ambLoop(amb, 2200, 6000, () => this.hollowDrip(amb));
        break;
      }
      case 'wastes': {
        this.bed(amb, B, { type: 'lowpass', freq: 95 }, 0.34, 0.045, 45, 0.1, 0.1);
        this.ambLoop(amb, 350, 1500, () => this.wasteCrackle(amb));
        break;
      }
      case 'throne': {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 320;
        lp.connect(amb.gain);
        amb.nodes.push(lp);
        this.droneOsc(amb, lp, 55, 0.14, 'triangle');
        this.droneOsc(amb, lp, 55.35, 0.12, 'triangle');
        this.droneOsc(amb, lp, 36.7, 0.1, 'sine');
        this.ambLoop(amb, 18000, 36000, () => this.throneToll(amb));
        break;
      }
    }
  }

  private droneOsc(amb: Ambience, out: AudioNode, freq: number, gainV: number, type: OscWave): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gainV;
    o.connect(g);
    g.connect(out);
    o.start();
    amb.sources.push(o);
    amb.nodes.push(g);
  }

  private bed(amb: Ambience, buf: AudioBuffer, f: FilterSpec, gain: number, lfoHz: number, lfoDepth: number, gainLfoHz: number, gainLfoDepth: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const filt = ctx.createBiquadFilter();
    filt.type = f.type;
    filt.frequency.value = f.freq;
    filt.Q.value = f.q ?? 0.7;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filt);
    filt.connect(g);
    g.connect(amb.gain);
    src.start();
    amb.sources.push(src);
    amb.nodes.push(filt, g);
    if (lfoHz > 0) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = lfoHz;
      const lg = ctx.createGain();
      lg.gain.value = lfoDepth;
      lfo.connect(lg);
      lg.connect(filt.frequency);
      lfo.start();
      amb.sources.push(lfo);
      amb.nodes.push(lg);
    }
    if (gainLfoHz > 0) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = gainLfoHz;
      const lg = ctx.createGain();
      lg.gain.value = gainLfoDepth;
      lfo.connect(lg);
      lg.connect(g.gain);
      lfo.start();
      amb.sources.push(lfo);
      amb.nodes.push(lg);
    }
  }

  private ambLoop(amb: Ambience, minMs: number, maxMs: number, fn: () => void): void {
    const tick = (): void => {
      amb.timer = window.setTimeout(() => {
        if (this.disposed || this.amb !== amb) return;
        if (this.ctx && this.ctx.state === 'running') {
          try { fn(); } catch { /* ignore */ }
        }
        tick();
      }, minMs + Math.random() * (maxMs - minMs));
    };
    tick();
  }

  private townClang(amb: Ambience): void {
    const t = this.ctx!.currentTime + 0.01;
    this.fm({ t, wave: 'sine', freq: 470 + Math.random() * 180, ratio: 2.76, index: 380, dur: 1.1, a: 0.002, d: 1.0, peak: 0.08, out: amb.gain });
    this.noise({ t, dur: 0.03, peak: 0.05, filter: { type: 'highpass', freq: 2500 }, out: amb.gain });
  }

  private fieldChirp(amb: Ambience): void {
    const t0 = this.ctx!.currentTime + 0.01;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const f = 2400 + Math.random() * 900;
      this.tone({ t: t0 + i * 0.09, wave: 'sine', freq: f, freqTo: f + 500 + Math.random() * 400, dur: 0.07, a: 0.005, peak: 0.045, out: amb.gain });
    }
  }

  private fieldCreak(amb: Ambience): void {
    const t = this.ctx!.currentTime + 0.01;
    this.noise({ t, dur: 0.7, a: 0.15, peak: 0.04, filter: { type: 'bandpass', freq: 330, to: 140, q: 2.5 }, out: amb.gain });
  }

  private hollowDrip(amb: Ambience): void {
    const t = this.ctx!.currentTime + 0.01;
    this.tone({ t, wave: 'sine', freq: 1250 + Math.random() * 350, freqTo: 420, dur: 0.13, a: 0.002, peak: 0.11, out: amb.gain });
    this.noise({ t, dur: 0.02, peak: 0.04, filter: { type: 'highpass', freq: 3200 }, out: amb.gain });
  }

  private wasteCrackle(amb: Ambience): void {
    const t = this.ctx!.currentTime + 0.01;
    this.noise({ t, dur: 0.02 + Math.random() * 0.03, peak: 0.06 + Math.random() * 0.05, rate: 0.8 + Math.random() * 0.6, filter: { type: 'highpass', freq: 2200 + Math.random() * 1600 }, out: amb.gain });
    if (Math.random() < 0.4) {
      this.noise({ t: t + 0.04 + Math.random() * 0.05, dur: 0.02, peak: 0.05, filter: { type: 'highpass', freq: 3000 }, out: amb.gain });
    }
  }

  private throneToll(amb: Ambience): void {
    const t = this.ctx!.currentTime + 0.01;
    this.fm({ t, wave: 'sine', freq: 82, ratio: 1.41, index: 160, dur: 3.2, a: 0.01, d: 3.0, peak: 0.09, out: amb.gain });
  }

  private stopAmbience(fade: number): void {
    const amb = this.amb;
    if (!amb || !this.ctx) return;
    this.amb = null;
    const now = this.ctx.currentTime;
    try {
      amb.gain.gain.cancelScheduledValues(now);
      amb.gain.gain.setValueAtTime(Math.max(0.0001, amb.gain.gain.value), now);
      amb.gain.gain.linearRampToValueAtTime(0.0001, now + fade);
    } catch { /* ignore */ }
    window.clearTimeout(amb.timer);
    const sources = amb.sources;
    const nodes = amb.nodes;
    this.later(() => {
      for (const s of sources) {
        try { s.stop(); } catch { /* ignore */ }
      }
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
    }, (fade + 0.2) * 1000);
  }
}