// Sound and music format. Types only. See README.md for how to compose in it.
// Everything is optional and forgiving: unknown names, bad tokens and out-of-range
// numbers are ignored or clamped (with one console warning), never thrown.

export type SoundKit = 'modern' | 'electromech' | 'arcade';

export interface SoundSpec {
  kit: SoundKit;
  music?: MusicSpec;
  /** 0..2, default 1. */
  sfxGain?: number;
  /** 0..2, default 1. */
  musicGain?: number;
}

export interface MusicSpec {
  /** BPM, 40..220. Default 120. */
  tempo?: number;
  /** 0 = straight, 1 = full triplet shuffle. */
  swing?: number;
  /** Which notes swing: 16 (default, funk/house) or 8 (shuffle, jazz, western). */
  swingOn?: number;
  /** "D minor", "F# dorian", "G mixolydian", "E blues"… Default "A minor". */
  key?: string;
  /** The shared reverb: "room" | "club" | "hall" | "plate" | "cave" | "abyss" | "spring". Default "hall". */
  space?: string;
  /** The shared echo. */
  echo?: EchoSpec;
  /** Overall trim, default 1. Loudness is levelled automatically. */
  gain?: number;
  /** `main` is required. Conventional others: multiball, mode, attract. Any other name is allowed. */
  tracks: Record<string, TrackSpec>;
}

export interface EchoSpec {
  /** Note value: "1/8", "1/8." (dotted), "1/4", "1/8t" (triplet)… Default "1/8.". */
  time?: string;
  /** 0..0.85, default 0.4. */
  feedback?: number;
}

export interface TrackSpec {
  /** Any of these override the MusicSpec for this track. */
  tempo?: number;
  swing?: number;
  swingOn?: number;
  key?: string;
  /** Beats per bar. Default 4; 3 gives a waltz. */
  beats?: number;
  /** Order of the sections, e.g. "A A B A C". Default "A". The whole form loops. */
  form?: string | string[];
  /** Bars per section: one number for all, or { "A": 8, "B": 4 }. Default 8. */
  bars?: number | Record<string, number>;
  /** "Dm | Bb | F | C": one chord per bar, loops inside the section. Or per section: { "A": "…", "B": "…" }. */
  chords?: string | string[] | Record<string, string | string[]>;
  /** How hard the kick pushes the other parts down, 0..1. Default 0.35. */
  pump?: number;
  gain?: number;
  parts: PartSpec[];
}

/** A pattern string, a list of patterns (played one after the other, then looped), or one of those per section. */
export type PlaySpec = string | string[] | Record<string, string | string[]>;

export interface PartSpec {
  /** Instrument name; see the list in README.md. */
  inst: string;
  play: PlaySpec;
  /** Intensity (0..1) at which this layer comes in. Default 0 = always. */
  at?: number;
  /** Intensity at which it drops out again. */
  until?: number;
  /** Length of one step: "1/16" (default), "1/8", "1/4", "1/8t", "1/2", "1"… */
  step?: string;
  /** Octave for degrees, chords and arps (4 = the octave of middle C). Default depends on the instrument. */
  oct?: number;
  /** true: degrees count from the current chord's root. false: from the key. Default true for basses. */
  follow?: boolean;
  /** Walk the current chord on every hit: "up" | "down" | "updown" | "random" | "played". */
  arp?: string;
  /** How many octaves the arp covers. Default 1. */
  range?: number;
  /** 0..1.5, default 0.7. Instruments are pre-levelled, so 0.7 is "normal", 0.35 is "background". */
  gain?: number;
  /** -1 left … 1 right. */
  pan?: number;
  /** Lowpass cutoff in Hz, or a full filter. */
  filter?: number | FilterSpec;
  /** Reverb send 0..1. */
  reverb?: number;
  /** Echo send 0..1. */
  echo?: number;
  /** Note length, as a fraction of the written length. Default 0.95. */
  gate?: number;
  /** Overdrive 0..1. */
  drive?: number;
  /** How much the kick ducks this part, 0..1. Default depends on the instrument. */
  duck?: number;
  /** Random timing and velocity, 0..1. Default 0.2. */
  human?: number;
  /** Semitones. */
  transpose?: number;
  /** Pattern that replaces `play` in the last bar of every section. */
  fill?: string;
}

export interface FilterSpec {
  type?: 'lowpass' | 'highpass' | 'bandpass' | string;
  /** Cutoff in Hz. */
  freq?: number;
  /** Cutoff at intensity 1; it opens gradually as intensity rises. */
  to?: number;
  /** Resonance 0.3..15. Default 0.8. */
  q?: number;
  /** Slow sweep: length of one cycle in bars… */
  lfo?: number;
  /** …and depth in octaves. Default 1. */
  depth?: number;
}
