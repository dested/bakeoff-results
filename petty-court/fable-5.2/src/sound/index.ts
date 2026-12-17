// Tiny Claims sound — public API.
// Metro picks ./player.web.ts on web (Web Audio) and ./player.ts on iOS/Android (expo-audio).
import type { LoopOptions, PlayOptions, SoundName } from './catalog';
import { backend } from './player';

export type { LoopOptions, PlayOptions, SoundName } from './catalog';
export { SOUND_NAMES } from './catalog';

/** Preload everything. Safe to call more than once. Never throws / rejects. */
export function initSound(): Promise<void> {
  try {
    return backend.initSound().catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

/** Call from any user gesture. Resumes the web AudioContext; no-op on native. */
export function unlock(): void {
  try {
    backend.unlock();
  } catch {}
}

/** Fire-and-forget one-shot. Overlapping allowed. Never throws. */
export function play(name: SoundName, opts?: PlayOptions): void {
  try {
    backend.play(name, opts);
  } catch {}
}

/** Start a looping bed, or change the volume of one that is already running. */
export function loop(name: SoundName, opts?: LoopOptions): void {
  try {
    backend.loop(name, opts);
  } catch {}
}

/** Stop a loop (and any one-shots of that name still ringing), with an optional fade. */
export function stop(name: SoundName, fadeMs?: number): void {
  try {
    backend.stop(name, fadeMs);
  } catch {}
}

export function stopAll(fadeMs?: number): void {
  try {
    backend.stopAll(fadeMs);
  } catch {}
}

export function setMuted(muted: boolean): void {
  try {
    backend.setMuted(muted);
  } catch {}
}

export function isMuted(): boolean {
  try {
    return backend.isMuted();
  } catch {
    return false;
  }
}

/** Web: the AudioContext is 'running'. Native: players are created. */
export function audioReady(): boolean {
  try {
    return backend.audioReady();
  } catch {
    return false;
  }
}
