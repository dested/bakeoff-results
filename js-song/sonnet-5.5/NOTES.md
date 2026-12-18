# Second Wind

**Genre:** nu-disco / French house (filtered intro, four-on-the-floor, slap-style bass,
scratch guitar, string section, talk-box hook).
**Key:** F minor / A-flat major. The last chorus and the ending move up a whole step
to G minor / B-flat major.
**Tempo:** 118 BPM, 4/4, off-beat 16ths swung to 54.5 %. It slows to 116, 110 and 100
in the last three bars.
**Length:** 2:17. Stereo, 44.1 kHz, 16-bit. About -11 LUFS integrated, -1.25 dBFS true peak.

`./build` needs only Node (no packages, no data files) and writes `song.wav` in about
15 s on six threads. The same bytes come out every time, on three threads or six.

## Structure

| Time | Bars | Section | What happens |
|---|---|---|---|
| 0:00 | 1–8 | Intro | A low-pass filter opens over piano, strings and the hook on the glass pluck. The voice peeks in. Kick and bass arrive at 0:08. Snare and tom fill, string run. |
| 0:16 | 9–16 | Verse 1 | F dorian vamp. The talk box sings a low, spaced-out verse; bass lick; muted guitar. |
| 0:32 | 17–20 | Pre-chorus | Voice and strings climb, snare roll, riser, the kick stops for one beat. |
| 0:40 | 21–28 | **Chorus 1 (the hook)** | Open hats, tambourine, brass answering the voice. |
| 0:57 | 29–36 | Verse 2 | A new synth-pluck tune, the voice answering "yeah" and "ow", congas. |
| 1:13 | 37–44 | Breakdown and build | Drums out, long sung notes, arpeggios. Kick returns, choir swells, a high-pass thins everything, snare roll, the voice stutters upward into the drop. |
| 1:29 | 45–52 | Chorus 2 | Hook plus a string counter-line, congas, hook doubled on the pluck; the harmony voice enters halfway. |
| 1:45 | 53–60 | Chorus 3 | Up a whole step, with harmony voice, choir, ride cymbal and ad-lib. |
| 2:02 | 61–65 | Ending | Two bars of hook, then the whole band hits its rhythm together, a tom fill, and a held B-flat 6/9 that rings out. No fade, no cut. |

Chorus chords: D♭maj9 · E♭13 · Cm7 · Fm9 · D♭maj9 · E♭13 · A♭6/9 · C7
(bar 8 of chorus 2 becomes B♭13 to pivot into the new key).
Verse chords: Fm9 · B♭13 · Fm9 · B♭13 · D♭maj9 · Cm7 · B♭m9 · E♭9sus.

## How each instrument is made

All oscillators are phase accumulators; saw and pulse waves are band-limited with
polyBLEP. Filters are zero-delay state-variable filters or RBJ biquads. Noise comes from
a seeded generator. Code is in `src/instruments.js`.

| Instrument | Synthesis |
|---|---|
| Kick | Sine swept from about 190 Hz down to 44 Hz (49 Hz after the key change), 2 ms high-passed noise click, `tanh` saturation. |
| Clap | Three noise bursts about 10 ms apart, then a tail, through band-pass and high-pass; separate noise left and right. |
| Snare | Two sine "shell modes" (188 and 331 Hz) with a small pitch drop, plus high-passed noise for the wires. |
| Hi-hats | Six inharmonic square waves mixed with noise, band-passed near 8.6 kHz. Closed and open envelopes. |
| Shaker, tambourine | Noise with a slow attack (shaker); noise through four narrow resonators with a double strike (tambourine). |
| Congas, toms | Pitched sines with a falling pitch envelope and a short noise slap. |
| Cymbals | Crash: 22 random inharmonic sines over noise. Ride: seven high partials with a short ping. |
| Riser / downlifter | Noise through a sweeping band-pass, plus a faint rising sine. |
| Bass | Saw and pulse through two enveloped low-passes (24 dB/oct), a sine sub, saturation, and a noise "thumb" click. Octave pops, ghost notes, slides. |
| Electric piano | Two FM pairs: 1:1 for the body (brighter when hit harder) and 14:1 for the tine, then stereo tremolo and chorus. |
| Funk guitar | Karplus-Strong strings excited by a filtered noise burst with a pick-position comb. Strummed up and down with muted scratches, then an auto-wah. |
| String section | Six detuned saws per note, each with its own vibrato, split left and right, low-passed, three-voice ensemble chorus. |
| Brass stabs | Three detuned saws with a fast filter "bwah" and a slight pitch scoop. |
| Glass pluck / synth pluck | 3:1 FM with a fast-falling index; in verse 2 a filtered pulse-and-saw layer is added. |
| Choir | Detuned saws and a little breath noise through three formant band-passes that open from "oh" to "ah". |
| Talk box harmony | The same voice again, on the nearest chord tone a third or more below, widened. It joins halfway through chorus 2 and stays for chorus 3 and the ending. |
| Talk box (lead) | One monophonic voice: saw, pulse and a sub-octave, overdriven, through three band-passes that move between vowel shapes ("wa", "yeah", "da", "love"…). Glides between slurred notes, delayed vibrato, pitch scoops, a consonant click on "d". |

## Played, not typed

- Every part has its own lean (clap and piano late, strings and guitar early) and its own
  random timing and velocity spread.
- Piano chords are rolled and guitar chords strummed, each stroke at a slightly different speed.
- Bass runs, tom fills, snare rolls, hat doubles, string runs and piano flourishes mark the
  section changes.
- No eight bars repeat unchanged: the choruses gain parts, and the last one changes key.

## Mix and master (`src/mix.js`)

Per-track EQ and compression; everything except kick and bass is high-passed; bass, piano,
strings and choir duck under the kick; two Dattorro plate reverbs and a ping-pong delay
(with extra "throws" on phrase endings). Sides are removed below about 160 Hz and lifted a
little above it. The fader is ridden so choruses arrive louder than verses, then glue
compression, soft clipping and a true-peak look-ahead limiter.

## What has not been checked

Nobody has listened to it. I can't hear audio, so the mix and the sounds were judged from
loudness, spectrum, stereo and spectrogram measurements and from checking the notes against
the chords. Things only ears can settle: whether the talk box's vowels read as words-like
singing, and whether the balance between voice, piano and guitar is right.
