import type { Voice } from '@/types';
import type { MusicTrack, SfxName } from './synth';

/** Shared shape of the two platform engines (engine.ts = WebAudio, engine.native.ts = expo-audio). */
export interface AudioEngine {
  /** Create/prepare the output (web: creates the AudioContext eagerly; native: audio mode + cache dir). Never throws. */
  init(): void;
  /** Try to get audio running (web: resume the AudioContext). Never throws, never hangs. */
  unlock(): Promise<void>;
  isRunning(): boolean;
  playSfx(name: SfxName, volume: number, rate: number): void;
  roll(durationMs: number, volume: number): { stop(): void };
  stopAll(): void;
  blip(voice: Voice, charIndex: number): void;
  /** Request a track (or null to stop). Remembered if audio is still locked. */
  playMusic(track: MusicTrack | null): void;
  setMusicVolume(v: number): void;
  setSoundEnabled(b: boolean): void;
  setMusicEnabled(b: boolean): void;
}
