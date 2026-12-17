// The only audio file the app imports.
//
//   import { sfx, blip, music, audioSettings, unlockAudio, haptics, onHaptic } from '@/audio';
//
// All sound is synthesised in code (see synth.ts); engine.ts (web) / engine.native.ts (iOS/Android) only play buffers.
import type { Voice } from '@/types';
import type { AudioEngine } from './engine.types';
import { settings } from './settings';
import { haptics, onHaptic } from './haptics';
import type { MusicTrack, SfxName } from './synth';

export type { SfxName, MusicTrack };
export type { HapticEvent, HapticKind } from './haptics';
export { haptics, onHaptic };

// Never let a missing/failed native audio module take the whole app down: fall back to silence.
const silent: AudioEngine = {
  init() {},
  unlock: async () => {},
  isRunning: () => false,
  playSfx() {},
  roll: () => ({ stop() {} }),
  stopAll() {},
  blip() {},
  playMusic() {},
  setMusicVolume() {},
  setSoundEnabled() {},
  setMusicEnabled() {},
};
let engine: AudioEngine = silent;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  engine = require('./engine').engine as AudioEngine;
} catch {
  engine = silent;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1.5 ? 1.5 : v);

export const sfx = {
  play(name: SfxName, opts?: { volume?: number; rate?: number }): void {
    try {
      engine.playSfx(name, clamp01(opts?.volume ?? 1), Math.max(0.25, Math.min(4, opts?.rate ?? 1)));
    } catch {}
  },
  /** Snare drumroll that accelerates and crescendos over `durationMs` (ends on an accent). */
  roll(durationMs: number, opts?: { volume?: number }): { stop(): void } {
    try {
      return engine.roll(durationMs, clamp01(opts?.volume ?? 1));
    } catch {
      return { stop() {} };
    }
  },
  stopAll(): void {
    try {
      engine.stopAll();
    } catch {}
  },
};

/** One Animal-Crossing style speech blip. Call once per typed character; charIndex varies the pitch in a gentle pattern. */
export function blip(voice: Voice, charIndex = 0): void {
  try {
    engine.blip(voice, charIndex);
  } catch {}
}

export const music = {
  /** Start (or crossfade to) a looping bed; null stops. If audio is still locked the request is remembered. */
  play(track: MusicTrack | null): void {
    try {
      engine.playMusic(track);
    } catch {}
  },
  stop(): void {
    try {
      engine.playMusic(null);
    } catch {}
  },
  /** 0..1 relative to the built-in bed level. */
  setVolume(v: number): void {
    try {
      engine.setMusicVolume(v);
    } catch {}
  },
};

export const audioSettings = {
  setSoundEnabled(b: boolean): void {
    settings.sound = b;
    try {
      engine.setSoundEnabled(b);
    } catch {}
  },
  setMusicEnabled(b: boolean): void {
    settings.music = b;
    try {
      engine.setMusicEnabled(b);
    } catch {}
  },
  setHapticsEnabled(b: boolean): void {
    settings.haptics = b;
  },
  soundEnabled: () => settings.sound,
  musicEnabled: () => settings.music,
  hapticsEnabled: () => settings.haptics,
};

/** Call from the first user gesture (also safe at startup). Never throws, never hangs. */
export async function unlockAudio(): Promise<void> {
  try {
    await engine.unlock();
  } catch {}
}

export function isAudioRunning(): boolean {
  try {
    return engine.isRunning();
  } catch {
    return false;
  }
}

// Create the output eagerly so a film run with no user gesture can still start sound as soon as the browser allows it.
try {
  engine.init();
} catch {}
