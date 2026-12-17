# Writing music for a table

The `music` block of a table is a `MusicDef` (`src/audio/types.ts`): plain JSON, no samples. Everything is synthesised.
Mistakes never crash anything: unreadable tokens are skipped and reported in the browser console as `[music] ...`. Read those warnings.

## The idea

1. Choose `bpm`, `key`, `scale`, and 6-12 **tracks** (instrument + mix position).
2. Write **sections** of 4-8 bars: a `chords` line and one pattern per track.
3. List section names per game **state**: `attract`, `plunge`, `play`, `multiball`, `gameover`.

| state | when | what works |
|---|---|---|
| `attract` | menu, nobody playing | spacious, slower, 8-16 bars |
| `plunge` | ball waits in the shooter lane | 2-4 bar vamp that builds and wants to resolve |
| `play` | ball in play | 32+ bars (A A B A, plus a break) so it does not get tedious |
| `multiball` | several balls | same themes, bigger: faster, double-time drums, `transpose` 1-3 |
| `gameover` | after the last ball | short cadence, then a quiet loop (`loopFrom: 1`) |

A missing state borrows another one's music. Loudness is levelled automatically per state; only the balance *between* tracks matters.

## Fields

- top level: `title, bpm, swing (0..1), beats (quarters per bar, default 4), key, scale, tracks, patterns, sections, states, gain`
- scales: `major minor dorian phrygian lydian mixolydian locrian harmonicMinor melodicMinor phrygianDominant majorPentatonic minorPentatonic blues wholeTone`
- track: `inst`, `gain` (0.3 background, 0.6 normal, 1 lead), `pan` (-1..1), `octave`, `minIntensity` / `maxIntensity`, `voices` (chord size, default 3), `gate` (held fraction), sends `reverb`, `spring`, `echo` (0..1), `tremolo` (0..1), `lowpass`, `highpass` (Hz)
- section: `chords`, `bars` (default: the number of chord bars), `parts` {track: pattern}, `fill` (drum part replacing the last bar of the first drum track), `dynamics` {track: [0.5, 1]} (loudness ramp over the section), `transpose`, `like` (copy another section, then override; a part set to `null` is removed)
- state: a section name, a list of names, or `{ "form": [...], "loopFrom": 0, "bpm": 150, "transpose": 2, "enter": "bar" | "half" | "beat" }`

`minIntensity`: during `play` the game sends an intensity 0..1 (0.35 at first, 1 when things are hot). Leave melody, bass and drums always on; add layers at 0.45, 0.6, 0.75, 0.9.

## Melodic patterns

Bars are separated by `|`. Inside a bar, tokens are separated by spaces and **share the bar equally**: 4 tokens = quarters, 8 = eighths, 16 = sixteenths, 6 or 12 = triplets (in 4/4; in a waltz with `"beats": 3`, 6 are eighths and 12 sixteenths). `beats` holds for the whole table.

| token | meaning |
|---|---|
| `D4` `F#4` `Bb3` | a note (C4 = middle C) |
| `1` .. `7`, `8`, `10`, `b7`, `#4` | scale degree of the key, starting in the track's `octave` |
| `r` `r3` `r5` `r7` `r8` | root, third, fifth... of the **current chord** (bass lines that follow the harmony) |
| `v1` `v2` `v3` `v4` | voices of the current chord from low to high, v4 wraps up an octave (arpeggios) |
| `x` | the whole chord, voice-led automatically |
| `-` | hold the previous note longer (also across a bar line) |
| `.` | rest |
| `%` | (alone in a bar) repeat the previous bar; `%2` the previous two |
| `[a b]` | squeeze several tokens into one slot |
| `D4+A4` | several notes at once |

Modifiers: `D4!` accent, `D4?` soft, `D4'` staccato, `D4*4` re-strike 4 times within its length (tremolo picking), `~D4` slide from the previous note, `<r5` / `>r5` octave down / up.
A pattern shorter than the section repeats. `"@name"` uses an entry of `patterns`.

Chords: `Dm | G7 | C/E | Bb A7` (two chords share the bar). Qualities: none, `m 6 m6 7 m7 maj7 mmaj7 9 m9 maj9 add9 m(add9) 69 sus2 sus4 7sus4 dim dim7 m7b5 aug 7b9 7#9 11 m11 13 5`.

## Drum parts

An object `{piece: steps}`, one character per step, spaces ignored, bars separated by `|`: `x` hit, `X` accent, `o` ghost, `1`-`9` exact strength, `r` roll, `.` rest. 8 characters = eighths, 16 = sixteenths, 12 = triplets.

Pieces: `kick snare rim brush clap hat openHat pedalHat ride rideBell crash swell tomLow tomMid tomHigh taiko taikoRim tambourine shaker cowbell woodblock conga bongo triangle sleigh anvil gong kick808 snareMachine` and the atmospheres `sea` (one 7 s wave) and `thunder`. `swell` is a cymbal crescendo of 1.75 s: put it about one bar before the downbeat it leads to.

## Instruments

| name | range | use |
|---|---|---|
| `uprightBass` `electricBass` `synthBass` | D1-C4 | one always on. Jazz, noir, folk / rock, funk / disco, sci-fi |
| `surfGuitar` | D2-E6 | twangy lead with spring reverb and tremolo, best D3-D5 |
| `mutedGuitar` | D2-G5 | palm-muted eighths, quiet motor rhythm |
| `nylonGuitar` `steelGuitar` `banjo` `harp` `pizzicato` | | Latin / folk, country / bluegrass / dreamy arpeggios / sneaky, comic |
| `accordion` `reedOrgan` | F2-A6 | shanty, tango, Paris / harmonium pads, hymn |
| `organ` | C2-C7 | 60s combo, gospel, horror, circus |
| `strings` `tremoloStrings` | C2-C7 | pads, long lines / suspense. Slow attack: nothing faster than quarters |
| `choir` `choirOoh` | E2-E6 | epic "ah" / soft "ooh" pads |
| `brass` `lowBrass` `trumpet` | E2-E6 | short stabs and big melodies / weight under them / solo fanfare |
| `flute` `whistle` `clarinet` | | airy lines / lonely western, sea / klezmer, cartoon |
| `vibraphone` `marimba` `xylophone` `celesta` `musicBox` `tubularBells` | | noir lounge / jungle / skeletons / magic / eerie childhood / doom, church |
| `timpani` | A1-C4 | orchestral weight, one or two notes a bar |
| `theremin` | C3-C7 | 50s sci-fi, ghosts: long notes joined with `~` |
| `lead` `squareLead` `arp` `pad` | | synth solo / 8-bit / sequenced sixteenths / warm bed |
| `epiano` `piano` | | soul, lounge / ragtime, saloon |

Starting points: **western** steelGuitar, whistle, banjo, 110 bpm, E minor. **Space** arp, synthBass, pad, theremin, 124, A phrygian. **Circus** organ, xylophone, lowBrass, tambourine, `beats: 3`, 170, C major. **Haunted** organ, celesta, tremoloStrings, tubularBells, 126, C harmonicMinor. **Jungle** marimba, flute, conga, taiko, 118, G dorian. **Spy** surfGuitar, brass, vibraphone, bongo, 132, E minor with chromatic inner lines. **Disco** electricBass octaves, strings, clap, openHat on the off-beat, 120, A minor.

## Writing something people hum

- Start with a **motif** of 3-5 notes with a distinctive rhythm (long-short-long). Repeat the rhythm and move the pitches with the chords.
- Think in 8 bars: bars 1-4 ask, bars 5-8 answer. End A1 on V (open), A2 on i (closed).
- Strong beats get chord tones; passing notes go on weak eighths. Move mostly by step, with one memorable leap. One high point per 8 bars.
- Leave holes, and let another track answer in them. Never two busy melodies at once.
- B contrasts: another instrument, longer notes, relative major. Then bring A back with a harmony (thirds) or an octave higher.
- Registers: bass below D3, chords D3-A4, melody above them or clearly louder. Pads at gain 0.3-0.4.
- Drums: a steady groove, a crash on bar 1, a `fill` in bar 8. Minor keys: use the major V chord (A7 in D minor) before going home.
- The reward sounds (chimes, jackpot stabs) tune themselves to the current chord, so keep the chord line truthful.

## Complete example

```json
{
  "title": "Dust Devil", "bpm": 112, "key": "E", "scale": "minor",
  "tracks": {
    "guitar": { "inst": "surfGuitar", "gain": 0.95, "pan": -0.1 },
    "whistle": { "inst": "whistle", "gain": 0.5, "pan": 0.2, "echo": 0.2 },
    "strum": { "inst": "steelGuitar", "gain": 0.4, "pan": 0.35, "octave": 3 },
    "bass": { "inst": "uprightBass", "gain": 0.85 },
    "strings": { "inst": "strings", "gain": 0.35, "minIntensity": 0.4 },
    "brass": { "inst": "brass", "gain": 0.5, "pan": -0.3, "minIntensity": 0.7 },
    "kit": { "inst": "drums", "gain": 0.65 }
  },
  "patterns": {
    "gallop": { "kick": "x...x...", "rim": "..x...x.", "shaker": "x.oxx.oxx.oxx.ox", "crash": "x | . | . | . | . | . | . | ." }
  },
  "sections": {
    "A": {
      "chords": "Em | Em | C | D | Em | G | B7 | Em",
      "parts": {
        "guitar": "E4 - - B3 E4 - G4 - | F#4 - E4 D4 B3 - - - | C4 - - E4 G4 - E4 - | F#4 - - - D4 - - - | E4 - - B3 E4 - G4 - | B4 - A4 G4 D4 - G4 - | F#4 - - A4 G4 - F#4 - | E4! - - - - - . .",
        "strum": ". x? . x? . x? [x? x?] x?",
        "bass": "r - . r r5 - . r5",
        "strings": "x - - -",
        "brass": ". | . . . . . . x' x!'",
        "kit": "@gallop"
      },
      "fill": { "kick": "x...x...", "snare": "x.xxx.xxx.x.XXXX" }
    },
    "B": {
      "like": "A",
      "chords": "G | D | Am | Em | G | D | C | B7",
      "parts": {
        "guitar": null,
        "whistle": "B4 - - - D5 - B4 - | A4 - - - - - F#4 A4 | C5 - - B4 A4 - C5 - | B4 - - - - - . . | D5 - - - G5 - D5 - | F#5 - E5 - D5 - A4 - | E5 - - - D5 - C5 - | B4 - - - ~D#5 - - -"
      }
    },
    "wait": {
      "chords": "Em | Em | C | B7",
      "parts": { "bass": "r . . r . . r .", "strum": "v1 v2 v3 v2 v4 v3 v2 v3", "strings": "x - - -", "kit": { "shaker": "x.oxx.ox", "kick": "x.......", "tomLow": ". | . | . | ....x.xx" } },
      "dynamics": { "strum": [0.6, 1] }
    }
  },
  "states": {
    "attract": { "form": ["wait", "B"], "bpm": 92 },
    "plunge": "wait",
    "play": ["A", "A", "B", "A"],
    "multiball": { "form": ["A", "B"], "bpm": 140, "transpose": 2 },
    "gameover": { "form": ["wait"], "bpm": 80 }
  }
}
```

A larger one with intensity layers and a 56-bar form: `src/audio/demo/maelstrom.music.json`.
