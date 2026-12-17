import { Platform } from 'react-native';

export type Sfx = 'tap' | 'pop' | 'gavel' | 'tick' | 'drum' | 'guilty' | 'notguilty' | 'served' | 'boo' | 'page' | 'reveal' | 'chime';

let ctx: any = null;
let volume = 0.65;

export function setVolume(v: number) { volume = v; }

function ac(): any {
  if (Platform.OS !== 'web') return null;
  try {
    if (!ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch (e) { return null; }
}

export function wakeAudio() { ac(); }

function env(g: any, t: number, dur: number, peak: number, attack = 0.006) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * volume), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(c: any, freq: number, t: number, dur: number, type: string, peak: number, glide?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t + dur);
  env(g, t, dur, peak);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(c: any, t: number, dur: number, peak: number, cutoff = 2000, type: BiquadFilterType = 'lowpass') {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = cutoff;
  const g = c.createGain();
  env(g, t, dur, peak, 0.004);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t); src.stop(t + dur + 0.01);
}

function playWeb(name: Sfx) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.008;
  switch (name) {
    case 'tap':
      tone(c, 760, t, 0.055, 'triangle', 0.16, 480); tone(c, 1500, t, 0.03, 'sine', 0.05); break;
    case 'pop':
      tone(c, 320, t, 0.13, 'sine', 0.22, 720); noise(c, t, 0.045, 0.06, 3000); break;
    case 'gavel':
      tone(c, 155, t, 0.28, 'sine', 0.5, 48); tone(c, 320, t, 0.09, 'square', 0.08, 90);
      noise(c, t, 0.16, 0.28, 900); noise(c, t + 0.09, 0.1, 0.08, 2400); break;
    case 'tick':
      tone(c, 1180, t, 0.045, 'square', 0.1, 900); break;
    case 'drum':
      for (let i = 0; i < 44; i++) {
        const tt = t + (i / 44) * 2.15 * (1 - i * 0.004);
        noise(c, tt, 0.045, 0.055 + (i / 44) * 0.075, 700 + i * 24);
        if (i % 4 === 0) tone(c, 90, tt, 0.11, 'sine', 0.1 + (i / 44) * 0.12, 55);
      }
      noise(c, t + 2.1, 0.35, 0.14, 500); break;
    case 'guilty':
      [146.8, 174.6, 220, 293.7].forEach((f, i) => tone(c, f, t, 1.5, 'sawtooth', 0.085, f * 0.985));
      [73.4, 87.3, 110].forEach((f) => tone(c, f, t, 1.7, 'triangle', 0.12));
      tone(c, 880, t + 0.02, 0.16, 'square', 0.09, 220);
      noise(c, t, 0.4, 0.16, 1400);
      tone(c, 110, t + 0.02, 0.45, 'sine', 0.4, 35);
      [440, 554.4, 659.3].forEach((f, i) => tone(c, f, t + 0.42 + i * 0.09, 0.7, 'triangle', 0.07)); break;
    case 'notguilty':
      [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(c, f, t + i * 0.11, 0.5, 'triangle', 0.14));
      tone(c, 261.6, t, 0.9, 'sine', 0.12);
      noise(c, t + 0.44, 0.3, 0.05, 6000, 'highpass'); break;
    case 'served':
      [659.3, 784, 988, 1318.5, 1568].forEach((f, i) => tone(c, f, t + i * 0.085, 0.42, 'sine', 0.12));
      tone(c, 329.6, t, 0.8, 'triangle', 0.09); break;
    case 'chime':
      [880, 1174.7, 1568].forEach((f, i) => tone(c, f, t + i * 0.06, 0.38, 'sine', 0.09)); break;
    case 'boo':
      tone(c, 233, t, 0.55, 'sawtooth', 0.1, 196); tone(c, 196, t + 0.42, 0.6, 'sawtooth', 0.1, 155.6);
      tone(c, 155.6, t + 0.88, 0.75, 'sawtooth', 0.1, 116.5); break;
    case 'page':
      noise(c, t, 0.22, 0.1, 3200, 'bandpass'); tone(c, 500, t, 0.12, 'sine', 0.03, 300); break;
    case 'reveal':
      tone(c, 180, t, 0.85, 'sawtooth', 0.09, 1100); noise(c, t, 0.8, 0.07, 4000, 'bandpass'); break;
  }
}

const ASSETS: Record<Sfx, number> | null = Platform.OS === 'web' ? null : {
  tap: require('../assets/sounds/tap.wav'),
  pop: require('../assets/sounds/pop.wav'),
  gavel: require('../assets/sounds/gavel.wav'),
  tick: require('../assets/sounds/tick.wav'),
  drum: require('../assets/sounds/drum.wav'),
  guilty: require('../assets/sounds/guilty.wav'),
  notguilty: require('../assets/sounds/notguilty.wav'),
  served: require('../assets/sounds/served.wav'),
  boo: require('../assets/sounds/boo.wav'),
  page: require('../assets/sounds/page.wav'),
  reveal: require('../assets/sounds/reveal.wav'),
  chime: require('../assets/sounds/chime.wav'),
};

const players: any = {};

function playNative(name: Sfx) {
  if (!ASSETS) return;
  try {
    const { createAudioPlayer, setAudioModeAsync } = require('expo-audio');
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }).catch(() => {});
    if (!players[name]) players[name] = createAudioPlayer(ASSETS[name]);
    const p = players[name];
    p.seekTo(0);
    p.play();
  } catch (e) { /* the bench observes a moment of silence */ }
}

export function play(name: Sfx) {
  if (Platform.OS === 'web') playWeb(name);
  else playNative(name);
}
