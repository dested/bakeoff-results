/**
 * MUSIC FORMAT - the `music` block of a table. See docs/MUSIC.md for the authoring guide.
 * Everything is plain JSON. Anything missing or wrong is skipped with a warning, never an exception.
 */
export type MusicState = 'attract' | 'plunge' | 'play' | 'multiball' | 'gameover' | 'off';

export type ScaleName = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'locrian'
  | 'harmonicMinor' | 'melodicMinor' | 'phrygianDominant' | 'majorPentatonic' | 'minorPentatonic' | 'blues' | 'wholeTone';

export type InstrumentName =
  | 'uprightBass' | 'electricBass' | 'synthBass'
  | 'surfGuitar' | 'mutedGuitar' | 'nylonGuitar' | 'steelGuitar' | 'banjo' | 'harp' | 'pizzicato'
  | 'accordion' | 'reedOrgan' | 'organ' | 'strings' | 'tremoloStrings' | 'choir' | 'choirOoh'
  | 'brass' | 'lowBrass' | 'trumpet' | 'flute' | 'whistle' | 'clarinet'
  | 'vibraphone' | 'marimba' | 'xylophone' | 'celesta' | 'musicBox' | 'tubularBells' | 'timpani'
  | 'theremin' | 'lead' | 'squareLead' | 'arp' | 'pad' | 'epiano' | 'piano' | 'drums';

export type DrumName =
  | 'kick' | 'snare' | 'rim' | 'brush' | 'clap' | 'hat' | 'openHat' | 'pedalHat' | 'ride' | 'rideBell' | 'crash' | 'swell'
  | 'tomLow' | 'tomMid' | 'tomHigh' | 'taiko' | 'taikoRim' | 'tambourine' | 'shaker' | 'cowbell' | 'woodblock' | 'conga' | 'bongo'
  | 'triangle' | 'sleigh' | 'anvil' | 'gong' | 'sea' | 'thunder' | 'kick808' | 'snareMachine';

/** lets editors autocomplete the known names while JSON imports stay assignable */
type Loose<T extends string> = T | (string & {});

export interface TrackDef {
  /** Instrument, or "drums" for a drum kit */
  inst: Loose<InstrumentName>;
  /** Loudness, 1 = normal (default 0.7). Instruments are pre-balanced so equal gains sound about equally loud. */
  gain?: number;
  /** -1 left .. 1 right */
  pan?: number;
  /** Send to the hall reverb 0..1 (default depends on the instrument) */
  reverb?: number;
  /** Send to the surf spring reverb 0..1 */
  spring?: number;
  /** Send to a tempo-synced echo 0..1 */
  echo?: number;
  /** Amp tremolo depth 0..1 (surf guitar defaults to 0.35) */
  tremolo?: number;
  /** Octave that scale degrees, chord tones and chord voicings are placed in (default per instrument) */
  octave?: number;
  /** In state "play" the track only sounds while the game's intensity is at least this (0..1) */
  minIntensity?: number;
  /** ... and at most this */
  maxIntensity?: number;
  /** Number of chord voices for "x" (default 3) */
  voices?: number;
  /** Fraction of the written length that is held, 0.1..1.2 (default 0.95) */
  gate?: number;
  /** Low-pass, Hz: darkens the track */
  lowpass?: number;
  /** High-pass, Hz: thins the track */
  highpass?: number;
}

/** A melodic pattern string, a drum part { piece: steps }, or "@name" for an entry of `patterns`. */
export type Pattern = string | Record<string, string>;

export interface SectionDef {
  /** Start from a copy of another section and override what is given here */
  like?: string;
  /** Length in bars. Default: number of bars in `chords` */
  bars?: number;
  /** "Dm | G7 | C | Am A7" */
  chords?: string;
  /** Track name -> pattern. Shorter patterns repeat to fill the section. null removes an inherited part. */
  parts?: Record<string, Pattern | null>;
  /** Drum part that replaces the (first) drum track in the last bar */
  fill?: Record<string, string>;
  /** Loudness ramp per track over the section: {"strings": [0.3, 1]} */
  dynamics?: Record<string, number[]>;
  /** Semitones */
  transpose?: number;
}

export interface StateDef {
  /** Section names in playing order */
  form: string[];
  /** After the last section continue from this index (default 0). -1 = stop. */
  loopFrom?: number;
  /** Tempo of this state (default: global bpm) */
  bpm?: number;
  /** Semitones added to everything in this state */
  transpose?: number;
  /** When a switch INTO this state happens: on the next bar, half bar or beat */
  enter?: Loose<'bar' | 'half' | 'beat'>;
  gain?: number;
}

export interface MusicDef {
  title?: string;
  bpm?: number;
  /** 0 = straight, 1 = full triplet swing on the eighths */
  swing?: number;
  /** Quarter-note beats per bar (default 4) */
  beats?: number;
  /** "D", "F#", "Bb" */
  key?: string;
  scale?: Loose<ScaleName>;
  tracks?: Record<string, TrackDef>;
  /** Reusable patterns, referenced as "@name" */
  patterns?: Record<string, Pattern>;
  sections?: Record<string, SectionDef>;
  states?: Partial<Record<Exclude<MusicState, 'off'>, string | string[] | StateDef>>;
  /** Overall trim (the loudness is levelled automatically) */
  gain?: number;
}
