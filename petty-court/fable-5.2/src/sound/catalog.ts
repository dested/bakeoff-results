// Every sound in Tiny Claims. The WAVs are synthesised by `node scripts/make-sounds.mjs`.

export type SoundName =
  | 'tap'
  | 'pop'
  | 'unpop'
  | 'whoosh'
  | 'gavel'
  | 'gavel3'
  | 'stamp'
  | 'slam'
  | 'drumroll'
  | 'tick'
  | 'voteGuilty'
  | 'voteNot'
  | 'guilty'
  | 'notguilty'
  | 'gasp'
  | 'murmur'
  | 'heartbeat'
  | 'ding'
  | 'summons'
  | 'scribble'
  | 'type'
  | 'swell'
  | 'sparkle'
  | 'served'
  | 'trombone'
  | 'nope'
  | 'snail'
  | 'theme';

export type PlayOptions = { volume?: number; rate?: number; delayMs?: number };
export type LoopOptions = { volume?: number; fadeMs?: number };

export const FILES: Record<SoundName, number> = {
  tap: require('../../assets/sounds/tap.wav'),
  pop: require('../../assets/sounds/pop.wav'),
  unpop: require('../../assets/sounds/unpop.wav'),
  whoosh: require('../../assets/sounds/whoosh.wav'),
  gavel: require('../../assets/sounds/gavel.wav'),
  gavel3: require('../../assets/sounds/gavel3.wav'),
  stamp: require('../../assets/sounds/stamp.wav'),
  slam: require('../../assets/sounds/slam.wav'),
  drumroll: require('../../assets/sounds/drumroll.wav'),
  tick: require('../../assets/sounds/tick.wav'),
  voteGuilty: require('../../assets/sounds/voteGuilty.wav'),
  voteNot: require('../../assets/sounds/voteNot.wav'),
  guilty: require('../../assets/sounds/guilty.wav'),
  notguilty: require('../../assets/sounds/notguilty.wav'),
  gasp: require('../../assets/sounds/gasp.wav'),
  murmur: require('../../assets/sounds/murmur.wav'),
  heartbeat: require('../../assets/sounds/heartbeat.wav'),
  ding: require('../../assets/sounds/ding.wav'),
  summons: require('../../assets/sounds/summons.wav'),
  scribble: require('../../assets/sounds/scribble.wav'),
  type: require('../../assets/sounds/type.wav'),
  swell: require('../../assets/sounds/swell.wav'),
  sparkle: require('../../assets/sounds/sparkle.wav'),
  served: require('../../assets/sounds/served.wav'),
  trombone: require('../../assets/sounds/trombone.wav'),
  nope: require('../../assets/sounds/nope.wav'),
  snail: require('../../assets/sounds/snail.wav'),
  theme: require('../../assets/sounds/theme.wav'),
};

export const SOUND_NAMES: SoundName[] = Object.keys(FILES) as SoundName[];

/**
 * House mix. Every WAV is peak-normalised, so this table is what makes a `tap` sit under a `slam`.
 * The `volume` option of play()/loop() multiplies these (volume 1 = "as mixed").
 */
export const MIX: Record<SoundName, number> = {
  tap: 0.5,
  pop: 0.55,
  unpop: 0.5,
  whoosh: 0.5,
  gavel: 1,
  gavel3: 1,
  stamp: 0.85,
  slam: 1,
  drumroll: 0.8,
  tick: 0.55,
  voteGuilty: 0.85,
  voteNot: 0.7,
  guilty: 0.95,
  notguilty: 0.95,
  gasp: 0.85,
  murmur: 0.6,
  heartbeat: 0.9,
  ding: 0.7,
  summons: 0.85,
  scribble: 0.6,
  type: 0.45,
  swell: 0.75,
  sparkle: 0.6,
  served: 0.8,
  trombone: 0.8,
  nope: 0.55,
  snail: 0.8,
  theme: 0.6,
};

export interface SoundBackend {
  initSound(): Promise<void>;
  unlock(): void;
  play(name: SoundName, opts?: PlayOptions): void;
  loop(name: SoundName, opts?: LoopOptions): void;
  stop(name: SoundName, fadeMs?: number): void;
  stopAll(fadeMs?: number): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  audioReady(): boolean;
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
/** Final linear gain for a sound given the caller's volume (0..2, default 1). */
export const level = (name: SoundName, volume: number | undefined): number => clamp(num(volume, 1), 0, 2) * (MIX[name] ?? 1);
