// Little sounds made on the spot with Web Audio (no audio files, works with no
// signal). On the web they also stand in for the phone's haptics.
import { isWeb } from './env';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function audio(): AudioContext | null {
  if (!isWeb || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC() as AudioContext;
      master = ctx.createGain();
      master.gain.value = 1;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      master.connect(limiter);
      limiter.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function out(): AudioNode | null {
  audio();
  return master;
}

if (isWeb && typeof window !== 'undefined') {
  const unlock = () => {
    audio();
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true, passive: true });
}

function tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const a = audio();
  const o = out();
  if (!a || !o) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = a.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(o);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(start: number, dur: number, gain: number, freq = 2000, q = 0.8) {
  const a = audio();
  const o = out();
  if (!a || !o) return;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f);
  f.connect(g);
  g.connect(o);
  src.start(a.currentTime + start);
}

export const sounds = {
  tap() {
    tone(1700, 0, 0.04, 0.22, 'triangle');
    noise(0, 0.025, 0.35, 3000, 1.1);
  },
  select() {
    tone(660, 0, 0.1, 0.26, 'sine');
    tone(990, 0.045, 0.12, 0.18, 'sine');
  },
  shutter() {
    noise(0, 0.05, 2.2, 2600, 0.7);
    noise(0.075, 0.06, 1.6, 1800, 0.7);
  },
  saved() {
    tone(523.25, 0, 0.3, 0.3);
    tone(659.25, 0.11, 0.4, 0.27);
  },
  sent() {
    tone(587.33, 0, 0.3, 0.3);
    tone(739.99, 0.12, 0.3, 0.28);
    tone(880, 0.24, 0.7, 0.3);
    tone(440, 0.24, 0.8, 0.12);
  },
  message() {
    tone(880, 0, 0.22, 0.28);
    tone(1174.66, 0.13, 0.55, 0.25);
  },
  warn() {
    tone(440, 0, 0.2, 0.26, 'triangle');
    tone(392, 0.17, 0.35, 0.22, 'triangle');
  },
};
