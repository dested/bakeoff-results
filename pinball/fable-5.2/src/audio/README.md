# Sound

Everything is synthesised; there are no samples to add. A table picks a **kit** (how the machine
itself sounds) and brings its **music** as plain JSON, in `theme.sound`:

```json
"sound": { "kit": "modern", "music": { "tempo": 124, "key": "D minor", "tracks": { "main": { "parts": [] } } } }
```

| kit | character |
|---|---|
| `modern` | powerful solenoids, synth and bell callouts. The default. |
| `electromech` | 1950s-70s: softer coils, relays, score motor, real chime bars. |
| `arcade` | 1980s solid state: the coils plus chunky sound-board zaps. |

`sfxGain` and `musicGain` (0..2, default 1) trim the balance. Music is levelled automatically, so
compose the balance *between* parts and leave the overall level alone.

Bad input never breaks anything: unknown names and tokens are skipped, numbers are clamped, and
bars with the wrong number of steps are fitted. Each problem logs one `[audio]` warning in the console.

## Composing music

### Tracks

`main` is required and plays during normal play. Add `multiball` (fastest and fullest), `mode`
(tenser, or a different feel) and `attract` (calm, nobody is playing). Other names are allowed.

**Intensity** runs 0..1 and follows the action. A part enters at its `at` and leaves at its `until`.
Build `main` in layers: about a third of the parts with no `at` (it must already be music), then more
from 0.15 to 0.8. Save the kick, the big lead and the ride for the upper half if you want a build.

### Fields

| on the music | |
|---|---|
| `tempo`, `key` | `key`: `"D minor"`, `"F# dorian"`, `"G mixolydian"`, `"E phrygian"`, `"A blues"`... |
| `swing`, `swingOn` | `swing` 0..1 (1 = full shuffle). `swingOn` 16 (funk, house) or 8 (shuffle, jazz, western) |
| `space` | the reverb: `room` `club` `plate` `hall` `cave` `abyss` `spring` |
| `echo` | `{ "time": "1/8.", "feedback": 0.4 }` |
| `tracks` | the tracks by name |

| on a track | |
|---|---|
| `form` | order of sections, `"A A B A C"`. The whole form loops. Default `"A"` |
| `bars` | bars per section: `8`, or `{ "A": 8, "B": 4 }`. Default 8 |
| `chords` | one chord per bar, see **Chords** below. One string for all sections, or `{ "A": "...", "B": "..." }` |
| `pump` | how hard the kick ducks the rest, 0..1. Dance 0.4-0.6, acoustic styles 0-0.15 |
| `beats` | beats per bar, default 4 |
| `tempo` `key` `swing` `swingOn` `gain` | override the music's own |
| `parts` | the layers |

| on a part | |
|---|---|
| `inst` | an instrument from the list below |
| `play` | what it plays, see next section |
| `at`, `until` | intensity at which it enters and leaves |
| `gain` | 0.7 is normal, 0.35 is background. Instruments are pre-levelled |
| `step` | length of one step: `"1/16"` (default), `"1/8"`, `"1/4"`, `"1/8t"` |
| `oct` | octave for degrees, chords and arps. Each instrument has a sensible default |
| `follow` | `true`: degrees count from the current chord. `false`: from the key. Basses default to `true` |
| `arp`, `range` | `"up"` `"down"` `"updown"` `"random"`: each hit plays the next chord note, over `range` octaves |
| `pan` | -1..1. Spread the parts out; keep kick, snare, bass and lead near 0 |
| `filter` | cutoff in Hz, or `{ "freq": 400, "to": 4000, "q": 1.5, "lfo": 8, "depth": 1 }`. `to` = cutoff at intensity 1, `lfo` = sweep length in bars, `depth` in octaves |
| `reverb`, `echo` | sends, 0..1 |
| `fill` | a pattern that replaces `play` in the last bar of every section |
| `gate` `drive` `duck` `human` `transpose` | note length, overdrive, kick ducking, looseness (0..1), semitones |

### Patterns

**Rhythm patterns**, one character per step. A bar of 4/4 is 16 steps.

```
"x...x...x...x..."      x hit   X accent   o soft   . rest   1-9 exact loudness
```

On drums that is all you need. On other instruments each hit plays the chord (a bass plays its root,
an `arp` part its next note), and `_` holds the last hit.

**Note patterns**, tokens with spaces between. A duration counts as that many steps.

| token | |
|---|---|
| `D4` `F#3` `Bb2` | a note (capital letter) |
| `1` ... `15`, `b3`, `#4` | scale degree; 8 is the octave. With `follow`, 1 3 5 7 are the chord's own notes |
| `5'` `5,` | an octave up, an octave down |
| `@` | the current chord |
| `Dm7` | this chord (a letter plus a digit, like `C7`, is a *note* here) |
| `D4+F4` or `[D4 F4]` | together |
| `5:6` | lasts 6 steps |
| `_` or `-`, `.` | hold, rest |
| `5!` `5?` | loud, soft |
| `~5` | slide into it from the note before |

`"play": "chords"` simply holds every chord. It is what pads want.

**Longer lines.** `play` is one of:
- a string: loops. `"|"` separates bars.
- a list: one entry per bar, then it loops. `"%"` repeats the bar before, `"."` is an empty bar,
  `".*6"` is six of them. An entry may be longer than a bar: `"1:32"` fills two.
- an object with one of those per section: `{ "A": "...", "B": ["...", "..."] }`. A section you leave
  out is silent; `"*"` covers the rest. `A2` falls back to `A` if it has no entry of its own.

A single string shorter than three quarters of a bar loops at its own length: `"x.."` against 4/4 is
a polyrhythm.

**Chords:** `"Dm | Bb | F | C"` is one chord per bar, `"Dm | Gm A7"` puts two in the second bar, and the list
loops inside its section. Qualities: `C Cm C7 Cmaj7 Cm7 C9 Cm9 Cmaj9 C6 Cm6 Csus2 Csus4 C7sus4 Cadd9 Cdim Cdim7 Cm7b5 Caug C5
C7#9 C7b9`, with a bass note `C/E`. Roman numerals work too: `i | VI | III | VII`.

### Instruments

**Drums:** `kick` tight punchy club kick · `kickDeep` 808-style boom, long sub tail · `kickRock` acoustic bass drum in a room · `snare` crisp electronic snare · `snareRock` fat acoustic backbeat snare · `rim` rimshot click · `clap` layered hand clap · `snap` finger snap · `hat` closed hi-hat · `hatOpen` open hi-hat · `hatRock` acoustic closed hi-hat · `ride` ride cymbal · `crash` crash cymbal · `china` trashy dark crash · `tomLow` low tom · `tomMid` mid tom · `tomHigh` high tom · `taiko` huge ceremonial drum · `timpani` tuned kettledrum (takes notes) · `shaker` shaker · `tambourine` tambourine · `cowbell` cowbell · `clave` claves · `woodblock` woodblock · `clipClop` coconut-shell horse hooves (alternates) · `congaHigh` open conga, high · `congaLow` open conga, low · `bongo` bongo · `brush` brush swish on a snare · `brushTap` brush tap on a snare · `anvil` struck steel

**Basses:** `bass` round analogue synth bass · `bassSub` pure sub with a little edge · `bassAcid` squelchy resonant 303 · `bassReese` detuned, growling, dark · `bassPluck` short rubbery house bass · `bassFm` hard digital slap bass · `bassFinger` fingered electric bass · `bassPick` picked electric bass, bright · `bassSlap` popped funk bass · `bassUpright` plucked double bass

**Keys and mallets:** `piano` upright piano · `honkytonk` detuned saloon piano · `epiano` electric tine piano · `clav` funky clavinet · `harpsichord` harpsichord · `organ` drawbar organ with rotary speaker · `organSoft` mellow flute-stop organ · `calliope` fairground steam organ · `accordion` musette accordion · `marimba` wooden marimba · `vibes` vibraphone with motor · `glock` glockenspiel · `musicbox` music box · `chimes` pinball chime bars · `bells` glassy digital bells · `churchBell` big bronze bell · `steelpan` steel drum

**Leads, guitars, winds, brass:** `pluck` short filtered synth pluck · `pluckIce` cold glass pluck · `pluckSoft` mellow triangle pluck · `guitarTwang` surf guitar, bridge pickup, dripping spring reverb · `guitarBari` low tremolo western/spy guitar · `guitarMute` palm-muted chug / scratch · `guitarFuzz` overdriven garage guitar · `guitarNylon` Spanish nylon guitar · `guitarSteel` strummed steel-string acoustic · `banjo` five-string banjo · `sitar` buzzing sitar · `lead` fat analogue lead with late vibrato · `leadSquare` hollow square lead · `chip` 8-bit pulse wave · `supersaw` huge trance/festival saw stack · `stab` rave chord stab · `theremin` wobbling sci-fi theremin · `whistle` human whistling · `flute` breathy flute · `harmonica` wailing harmonica · `brass` brass section stab · `trumpet` solo trumpet

**Pads, strings, voices:** `horns` low, dark, sustained French horns / tubas · `pad` warm analogue pad · `padDark` deep, slow, dark pad · `padIce` frozen, airy shimmer · `padBright` glossy 80s poly synth · `strings` string section · `stringsShort` staccato strings · `choir` choir, "aah" · `choirLow` monks, "ooh"

**Effects:** `riser` 4-second noise riser: place it so it ends on the drop · `fall` noise downlifter after a drop · `impact` cinematic boom · `sonar` submarine ping (takes notes) · `bubbles` a cluster of rising bubbles · `whip` whip crack · `roar` giant monster roar · `wind` howling air, sustained · `vinyl` record crackle, sustained

Common synonyms (`hihat`, `808`, `rhodes`, `hammond`, `upright`...) are understood.

### What makes it sound good

- Count your steps. 16 per bar at `1/16`, 8 at `1/8`, 4 at `1/4`.
- Give it a tune. One 8-bar melody people can hum beats five layers of arpeggio.
- Use at least `"form": "A A2 B A C"` (40 bars), with fills, so it does not wear out.
- One job per register: one sub or bass, one mid chord part, one lead. Thin the rest with `gain` and `filter`.
- Pick instruments from the theme, not from habit: `theremin` and `roar` for monsters, `sonar` and
  `choirLow` for the deep, `banjo` and `whip` for the west.
- Put a `riser` as `"1:32"` in the last two bars before a big section, and `crash` or `impact` on its first beat.

### A complete example

```json
{
  "tempo": 108, "key": "D dorian", "swing": 0.4, "space": "club", "echo": { "time": "1/8.", "feedback": 0.35 },
  "tracks": {
    "main": {
      "form": "A A2 B A", "bars": 4, "pump": 0.2,
      "chords": { "A": "Dm7 | Dm7 | G7 | Dm7", "B": "Fmaj7 | G | Bb | A7" },
      "parts": [
        { "inst": "kickRock", "play": "x.....x...x.....", "fill": "x.....x...x.x.x." },
        { "inst": "snareRock", "play": "....X..o....X..o", "fill": "....X..oX.xxXXXX", "gain": 0.65 },
        { "inst": "hatRock", "play": "x.x.x.x.x.x.x.xx", "gain": 0.5, "pan": 0.2 },
        { "inst": "bassFinger", "play": ["1 . . 1 . . 8 . 5 . . b7 . . 8 .", "1 . . 1 . . 5 . b7 . 8 . 5 3 2 1"] },
        { "inst": "epiano", "play": ". . @:3 . . @ . . . @:3 . .", "gain": 0.5, "pan": -0.25 },
        { "inst": "brass", "play": { "B": ["@:6 . . @:2 @:4 . .", "@:6 . . @:8"] }, "gain": 0.55, "at": 0.3 },
        { "inst": "lead", "play": { "A2": ["5:3 4 3:2 1:2 . . 1 3 4:4", "5:8 7:4 5:4", "8:3 7 5:4 4:4 3:4", "1:12 . . . ."] }, "gain": 0.5, "at": 0.2 },
        { "inst": "pluck", "play": "x.xx.x.xx.xx.x.x", "arp": "updown", "range": 2, "gain": 0.4, "pan": 0.3, "at": 0.55, "filter": { "freq": 900, "to": 5000 } },
        { "inst": "shaker", "play": "oxoxoxoxoxoxoxox", "gain": 0.45, "pan": -0.4, "at": 0.4 }
      ]
    }
  }
}
```

Three full-size ones are in `presets/`: `hadal.json` (deep-sea techno), `kaiju.json` (surf funk) and
`rodeo.json` (honky-tonk western).

## Sounds for rules

Use any of these as `{ "sound": "<name>" }`. The table already plays its own mechanical sounds, so
rules mostly want the musical ones. These are in the key of the music and land on its beat.

| | |
|---|---|
| small | `light` `bonusTick` `comboUp` `chime1` `chime2` `chime3` `chime4` `uiMove` `uiSelect` |
| medium | `complete` `lock` `ballSaved` `skillShot` `modeStart` `modeEnd` `bonusTotal` |
| big, the music makes room | `jackpot` `superJackpot` `multiball` `gameStart` `gameOver` |
| trouble | `tiltWarning` `tilt` |
| mechanical | `flipperUp` `flipperDown` `bumper` `sling` `rubber` `wood` `metal` `plastic` `target` `dropDown` `dropReset` `spinner` `rollover` `gate` `kickerIn` `kickerOut` `plungerPull` `plungerRelease` `autoLaunch` `drain` `ballDrop` `ballBall` `rampEnter` `rampMade` `magnet` `knocker` `nudge` `coin` |

`knocker` is the loud wooden crack of a won replay. Keep it, and `superJackpot`, for things that deserve it.

## For programmers

- `engine.ts` is the API. `unlock()` and `load()` return at once; sounds are rendered in workers and
  anything requested before it is ready is skipped. `music.play()` waits for its notes.
- `play(name, { strength, pan, pitch, gain, delay })`: strength changes timbre as well as loudness.
  On musical sounds `pitch` snaps to the key, so `comboUp` can simply climb 0, 1, 2, 3...
- `engine.output` is the finished mix as an `AudioNode`, for recording.
- `offline.ts` renders a scripted session to a buffer without playing it: exact, glitch-free film sound.
