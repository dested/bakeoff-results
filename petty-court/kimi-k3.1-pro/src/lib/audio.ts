import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';

export type SoundName = 'tap' | 'stamp' | 'tick' | 'gavel' | 'fanfare' | 'cheer' | 'swoosh' | 'success';

let enabled = true;
let ctx: AudioContext | null = null;
const nativeSounds: Partial<Record<SoundName, { play: () => void; seekTo: (seconds: number) => Promise<unknown>; volume: number }>> = {};
let loading = false;

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (value && Platform.OS === 'web') void ensureWebAudio();
}

function ensureWebAudio() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(audio: AudioContext, frequency: number, start: number, duration: number, volume: number, type: OscillatorType = 'sine', endFrequency?: number) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.018, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise(audio: AudioContext, start: number, duration: number, volume: number, lowpass = 1200) {
  const size = Math.ceil(audio.sampleRate * duration);
  const buffer = audio.createBuffer(1, size, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / size, 2);
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start);
}

function webPlay(name: SoundName) {
  const audio = ensureWebAudio();
  if (!audio) return;
  const t = audio.currentTime + 0.008;
  if (name === 'tap') { tone(audio, 340, t, 0.045, 0.055, 'triangle', 220); noise(audio, t, 0.025, 0.018, 2200); }
  if (name === 'stamp') { noise(audio, t, 0.16, 0.18, 700); tone(audio, 110, t, 0.17, 0.16, 'sine', 55); }
  if (name === 'tick') { tone(audio, 1250, t, 0.045, 0.07, 'square', 750); noise(audio, t, 0.025, 0.04, 3500); }
  if (name === 'swoosh') noise(audio, t, 0.32, 0.1, 1600);
  if (name === 'gavel') { noise(audio, t, 0.38, 0.35, 650); tone(audio, 135, t, 0.34, 0.27, 'triangle', 48); tone(audio, 80, t + 0.09, 0.25, 0.13, 'sine', 42); }
  if (name === 'fanfare') {
    [261.6, 329.6, 392, 523.2].forEach((f, i) => { tone(audio, f, t + i * 0.16, 0.55, 0.075, 'sawtooth'); tone(audio, f * 2, t + i * 0.16, 0.4, 0.025, 'triangle'); });
  }
  if (name === 'success') [392, 493.9, 587.3, 784].forEach((f, i) => tone(audio, f, t + i * 0.11, 0.5, 0.065, 'sine'));
  if (name === 'cheer') {
    [523, 659, 784, 1047, 880, 1175].forEach((f, i) => tone(audio, f, t + i * 0.1, 0.35, 0.035, i % 2 ? 'triangle' : 'sine'));
    noise(audio, t, 1.1, 0.035, 5000);
  }
}

export async function initAudio() {
  if (Platform.OS === 'web') { ensureWebAudio(); return; }
  if (loading) return;
  loading = true;
  try {
    const { createAudioPlayer, setAudioModeAsync } = await import('expo-audio');
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' });
    const files: Record<SoundName, number> = {
      tap: require('../../assets/tap.wav'), stamp: require('../../assets/stamp.wav'), tick: require('../../assets/tick.wav'),
      gavel: require('../../assets/gavel.wav'), fanfare: require('../../assets/fanfare.wav'), cheer: require('../../assets/cheer.wav'),
      swoosh: require('../../assets/swoosh.wav'), success: require('../../assets/success.wav'),
    };
    (Object.keys(files) as SoundName[]).forEach(name => {
      const player = createAudioPlayer(files[name]);
      player.volume = name === 'tap' ? 0.35 : 0.8;
      nativeSounds[name] = player;
    });
  } catch { /* Sound is an enhancement; the court remains fully usable. */ }
}

export function playSound(name: SoundName) {
  if (!enabled) return;
  if (Platform.OS === 'web') webPlay(name);
  else { const player = nativeSounds[name]; if (player) void player.seekTo(0).then(() => player.play()).catch(() => undefined); }
}

export function haptic(kind: 'light' | 'medium' | 'heavy' | 'success' = 'light') {
  if (Platform.OS === 'web') { if (typeof navigator !== 'undefined' && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(kind === 'heavy' ? [30, 35, 45] : 8); return; }
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  else void Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function tapFeedback() { playSound('tap'); haptic('light'); }
