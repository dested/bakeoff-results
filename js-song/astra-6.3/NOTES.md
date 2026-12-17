# Velvet Hotline

An instrumental nu-disco single in **F♯ minor**, **114 BPM**, **4/4**. The sixteenths swing about 54 to 46. The snare hangs back a little and the left guitar plays just ahead of the beat.

The bell at the start is a phone ringing in tune. Listen for the skip from A up to C♯ on the second half of the first bar. The synth sings it two octaves lower when the hook arrives. The verse borrows a D♯ from F♯ Dorian for the B13 chord. The hook goes through Dmaj9, E6/9 and C♯m7 on the way home to F♯m9. The second time around, the C♯ chord turns into an augmented dominant.

## Cue sheet

Times mark section downbeats, rounded to a tenth. The two pickup notes before each hook belong to the incoming melody.

| Time | Bars | What to listen for |
| --- | --- | --- |
| 0:00.0 | 1–4 | The ring, electric piano, then a tom pickup into the groove |
| 0:08.5 | 5–12 | First verse with a single-note synth over clipped guitar and octave bass |
| 0:25.3 | 13–16 | Strings open out under the first vowel sounds. A snare roll stops short |
| 0:33.8 | 17–24 | First hook. The bell and high synth answer the low voice |
| 0:50.6 | 25–32 | A solo over a broken kick pattern, then the four-beat pulse returns and the leads swap places |
| 1:07.4 | 33–36 | Second lift, with a new climbing phrase |
| 1:15.9 | 37–44 | Second hook. The solo synth takes over part of the tune |
| 1:32.7 | 45–48 | The opening call drops an octave and comes through a narrow mono filter, then the stereo field opens up |
| 1:41.1 | 49–56 | Last hook with high bell answers and a new upper-octave resolution |
| 1:58.0 | 57–58 | Three band hits. A pickup leads to F♯m6/9 at 2:00.1. The bell climbs to G♯ and the chord rings out |

## Inside the band

| Part | Synthesis |
| --- | --- |
| Bass | A pulse and a ramp with their low harmonics aligned to a sine. Two low-pass stages close after the pluck. The short muted notes and the wide slides have separate markings in the bass part. |
| Electric piano | Phase modulation gives the note a bark that dies away faster than its body. A high, slightly detuned partial supplies the tine. Chord tones roll in one at a time. |
| Rhythm guitars | Each plucked string is a sum of stretched harmonics. Pick and pickup positions set the amplitude of each mode. High modes die first. Finger damping, pick noise, strum direction and a moving wah filter shape the short strokes. |
| Hook voice | Two detuned ramps and a little breath noise feed three resonances. The three-letter syllables in `melody.mjs` move the resonances between vowel shapes. Separate takes supply the harmonies. |
| Solo synth | Sine, ramp, moving pulse width and a detuned upper octave through a low-pass filter. Each phrase has written scoops, delayed vibrato and falls. It also doubles some hook notes an octave up. |
| Bells | Phase-modulated sine with a close unison and three faster-decaying, slightly inharmonic partials. Rapid amplitude modulation puts a trill on the phone calls. |
| String section | Pairs of ramp oscillators on both sides of each note, with individual pitch drift, vibrato, bow attack and filter movement. |
| Brass chords | Two detuned ramps scoop up to pitch as a resonant filter opens briefly, then closes. |
| Kick | A sine drops in two stages to about 51 Hz, with a brief second harmonic, a filtered noise beater and soft saturation. |
| Snare and claps | Two falling shell modes and filtered wire noise. Offset bursts of noise on each side give the clap several distinct hand impacts. |
| Hats, crash and shaker | Six inharmonic pulse trains mixed with noise give the cymbals their metal. Separate filters and decay times distinguish closed, open and crash sounds. The shaker is band-limited noise with a slower attack. |
| Toms and congas | A few damped, pitch-bending membrane modes per drum, with a noisy impact. The congas alternate open and muted strokes. |
| Swells | Independent noise on each side through rising band-pass filters. |

## Render

Run `./build` in this directory. Node computes the parts, mixes them in memory and writes `song.wav` as 44,100 Hz stereo, 16-bit little-endian PCM. There are no package dependencies. The performance variations, noise and final triangular dither all use seeded generators.

The kick briefly lowers the bass and backing chords. Modulated delay, cross-fed echoes and two eight-line feedback reverbs put the instruments at different depths. The master uses stereo-linked compression, soft saturation and a lookahead peak limiter. The last sound is the natural decay of the instruments and effects.

## Checks

The 2:04.730 master measures −12.1 LUFS integrated, −1.65 dBFS sample peak and −1.4 dBTP true peak. A build from just the sources and executable produced the same 22,002,464 bytes. SHA-256 is `cf84c2877fa9962995e2febf4f60c8c7fa443195130cf6c8101ddfb06fbb5f53`.
