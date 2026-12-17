export type Sfx =
  // ui
  | 'hover' | 'select' | 'build' | 'upgrade' | 'sell' | 'undo' | 'deny' | 'pause' | 'resume' | 'speed'
  // flow
  | 'wave_start' | 'wave_clear' | 'win' | 'lose' | 'leak' | 'boss' | 'new_enemy'
  // towers firing
  | 'pepper' | 'pepper_coarse' | 'pepper_long' | 'brine' | 'crystal' | 'crystal_break' | 'honey' | 'wax'
  | 'vinegar' | 'mist' | 'chili_throw' | 'chili_land' | 'flame' | 'fizz_pop' | 'fizz_bomb' | 'lens' | 'koji'
  // what happened to pests
  | 'tink' | 'shell' | 'shell_crack' | 'die' | 'die_big' | 'split'
  | 'pickle' | 'caramel' | 'froth'
  | 'douse' | 'web' | 'snuff' | 'squeal' | 'lick' | 'bite';
export interface SfxOpts { pan?: number; gain?: number; size?: number }

export interface Def {
  /** variants */ n: number;
  /** level (samples are loudness-matched) */ gain: number;
  /** min seconds between two */ gap: number;
  /** max simultaneous */ max: number;
  /** 0 chatter, 1 combat, 2 notable, 3 must be heard */ prio: number;
  /** random pitch, ± semitones */ jit: number;
  /** pitch span of `size`, ± semitones */ sz: number;
  /** reverb send 0..2 */ send: number;
  /** duck the music to [level, seconds] */ duck?: [number, number];
  bus?: 'ui';
}
const d = (n: number, gain: number, gap: number, max: number, prio: number, jit: number, sz: number, send: number, duck?: [number, number]): Def => ({ n, gain, gap, max, prio, jit, sz, send, duck });
const ui = (gain: number, gap: number, jit = 0.3, duck?: [number, number]): Def => ({ n: 1, gain, gap, max: 3, prio: 3, jit, sz: 0, send: 0, bus: 'ui', duck });

/** The mix, in one place. */
export const SFX: Record<Sfx, Def> = {
  hover: ui(0.42, 0.04, 0.8), select: ui(0.5, 0.04), build: ui(0.95, 0.05, 0.6), upgrade: ui(0.9, 0.08, 0), sell: ui(0.7, 0.06), undo: ui(0.65, 0.05),
  deny: ui(0.75, 0.12), pause: ui(0.75, 0.1, 0), resume: ui(0.75, 0.1, 0), speed: ui(0.55, 0.06),
  wave_start: d(1, 1.1, 0.5, 1, 3, 0, 0, 1, [0.75, 0.25]), wave_clear: d(1, 1.2, 0.8, 1, 3, 0, 0, 1, [0.55, 0.9]), win: d(1, 1.2, 2, 1, 3, 0, 0, 2, [0.5, 0.9]), lose: d(1, 1.3, 2, 1, 3, 0, 0, 2, [0.35, 1.4]),
  leak: d(1, 1.25, 0.28, 2, 3, 0.15, 0, 1, [0.4, 0.45]), boss: d(1, 1.35, 1.5, 1, 3, 0, 0, 2, [0.35, 1.0]), new_enemy: d(1, 0.85, 0.6, 1, 3, 0, 0, 1, [0.65, 0.5]),
  pepper: d(8, 0.24, 0.05, 3, 0, 1.2, 0, 0), pepper_coarse: d(5, 0.27, 0.06, 3, 0, 1, 0, 0), pepper_long: d(4, 0.3, 0.08, 2, 0, 0.8, 0, 1), brine: d(5, 0.34, 0.08, 3, 1, 1.2, 0, 0),
  crystal: d(4, 0.31, 0.12, 2, 1, 0.3, 0, 1), crystal_break: d(5, 0.41, 0.08, 3, 1, 1.2, 0, 1), honey: d(4, 0.36, 0.1, 2, 1, 1, 0, 0), wax: d(4, 0.31, 0.1, 2, 1, 1, 0, 0),
  vinegar: d(1, 0, 0, 1, 1, 0, 0, 1), mist: d(1, 0, 0, 1, 1, 0, 0, 1), flame: d(1, 0, 0, 1, 1, 0, 0, 1), lens: d(1, 0, 0, 1, 1, 0, 0, 1),
  chili_throw: d(3, 0.41, 0.09, 2, 1, 0.7, 0, 1), chili_land: d(4, 0.56, 0.1, 3, 2, 0.9, 0, 1), fizz_pop: d(5, 0.43, 0.07, 3, 1, 0.8, 4, 1), fizz_bomb: d(3, 0.78, 0.15, 2, 2, 0.6, 3, 1, [0.72, 0.15]), koji: d(5, 0.31, 0.12, 2, 1, 0, 0, 1),
  tink: d(8, 0.21, 0.06, 2, 0, 1.2, 0, 0), shell: d(5, 0.27, 0.05, 3, 0, 1, 1.5, 0), shell_crack: d(4, 0.56, 0.09, 2, 2, 0.8, 2, 1), die: d(10, 0.31, 0.042, 4, 1, 1.2, 4, 0), die_big: d(4, 0.74, 0.09, 2, 2, 0.6, 3, 1, [0.82, 0.08]), split: d(4, 0.37, 0.08, 2, 1, 0.8, 2, 0),
  pickle: d(3, 0.9, 0.13, 2, 3, 0.1, 0, 1, [0.8, 0.12]), caramel: d(3, 0.95, 0.13, 2, 3, 0.1, 0, 1, [0.8, 0.2]), froth: d(3, 0.95, 0.13, 2, 3, 0.3, 0, 1, [0.8, 0.25]),
  douse: d(2, 0.47, 0.15, 2, 2, 0.6, 0, 1), web: d(3, 0.47, 0.12, 2, 2, 0.6, 0, 1), snuff: d(2, 0.58, 0.15, 2, 2, 0.5, 0, 1), squeal: d(5, 0.39, 0.14, 2, 2, 0.8, 5, 1), lick: d(3, 0.33, 0.12, 2, 1, 1, 2, 0), bite: d(5, 0.47, 0.08, 2, 2, 0.9, 2.5, 0),
};
export type LoopName = 'vinegar' | 'mist' | 'flame' | 'lens';
export const LOOPS: Partial<Record<Sfx, { gain: number }>> & Record<LoopName, { gain: number }> = { vinegar: { gain: 0.22 }, mist: { gain: 0.19 }, flame: { gain: 0.34 }, lens: { gain: 0.32 } };
