import type { MusicDef } from './types';
/** Plays when a table has no (usable) music: a relaxed lounge vamp */
export const DEFAULT_MUSIC: MusicDef = {
  title: 'House tune', bpm: 116, swing: 0.6, key: 'G', scale: 'dorian',
  tracks: {
    vibes: { inst: 'vibraphone', gain: 0.75, pan: 0.15 }, keys: { inst: 'epiano', gain: 0.42, pan: -0.25, octave: 4 }, bass: { inst: 'uprightBass', gain: 0.85 },
    flute: { inst: 'flute', gain: 0.5, pan: -0.1, minIntensity: 0.5 }, brass: { inst: 'brass', gain: 0.4, pan: 0.3, minIntensity: 0.7 }, kit: { inst: 'drums', gain: 0.6 },
  },
  patterns: { swing: { ride: 'x.xxx.xx', pedalHat: '.x.x', kick: 'o..o', rim: '...x' }, busy: { ride: 'x.xxx.xx', pedalHat: '.x.x', kick: 'x..xo..x', snare: '..x..ox.' } },
  sections: {
    vamp: { chords: 'Gm7 | C9 | Gm7 | C9', parts: { keys: '. x? . - x?\' . . . | %', bass: 'r - r5 - r8 - r5 r7 | r - r5 - r3 - r5 -', kit: '@swing' } },
    A: { like: 'vamp', chords: 'Gm7 | C9 | Gm7 | C9 | Ebmaj7 | D7 | Gm7 | D7', parts: { vibes: 'G4 - Bb4 D5 - F5 D5 - | E5 - - D5 - - C5 - | Bb4 - D5 F5 - G5 F5 - | E5 - - - - - . . | G5 - F5 D5 - Bb4 G4 - | F#4 - A4 C5 - D5 - - | G4 - - - - - . D4 | F#4 - - A4 - - . .', flute: '. | . . . . G5 - E5 - | . | . . G5 A5 Bb5 - G5 -' } },
    B: { like: 'vamp', chords: 'Cm7 | F9 | Bbmaj7 | Ebmaj7 | Am7b5 | D7 | Gm7 | G7', parts: { kit: '@busy', flute: 'Eb5 - - G5 - F5 Eb5 - | F5 - - D5 - - C5 - | D5 - - F5 - Eb5 D5 - | G5 - - - - - . . | C5 - - Eb5 - D5 C5 - | D5 - - F#5 - - A5 - | G5 - - - - - - - | .', vibes: '. | . . . . . A4 C5 D5 | . | . . G4 Bb4 D5 - F5 - | . | . . F#4 A4 C5 - Eb5 - | D5 - - - - - - - | F5 - D5 - B4 - G4 -', brass: ". . x' . . x' . . | %" } },
  },
  states: { attract: { form: ['vamp', 'A'], bpm: 100 }, plunge: 'vamp', play: ['A', 'A', 'B', 'A'], multiball: { form: ['B', 'A'], bpm: 138 }, gameover: { form: ['vamp'], bpm: 88 } },
};
