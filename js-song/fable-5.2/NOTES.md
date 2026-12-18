# Neon Coastline

A synthwave / outrun instrumental, computed from nothing by `song.js` (plain Node, no dependencies, no audio
libraries, no samples, no data files). `./build` writes `song.wav`: stereo, 44,100 Hz, 16-bit, 2:18.

- **Genre:** synthwave (80s-style outrun: gated snare, rolling sidechained saw bass, supersaw pad, pluck arpeggio, gliding saw lead, FM electric piano)
- **Key:** A minor (the two builds use E major, the harmonic-minor dominant)
- **Tempo:** 110 BPM, 4/4, with a ritardando over the last bar and a half
- **Measured:** 138.4 s, integrated loudness about -11.2 LUFS, sample peak -1.6 dBFS, true peak about -1.5 dBFS (ffmpeg `ebur128`)
- **Build:** about 25 s on one thread, byte-for-byte identical every run (all randomness comes from a seeded generator)

## Structure

| Time | Bars | Section | What happens |
|---|---|---|---|
| 0:00 | 1-8 | Intro | Am F C G. Filtered pad and arpeggio open up slowly; electric piano hints at the verse tune; from bar 5 a kick on each downbeat, ticking hats and a held bass. Tom fill and reverse cymbal into the verse. |
| 0:18 | 9-16 | Verse | Am F C G twice. Kick / gated snare groove, eighth-note bass with walking approach notes, the tune on FM electric piano. Small tom fill half way, snare-and-tom fill at the end. |
| 0:35 | 17-20 | Build 1 | Dm Dm Esus4 E. Four-on-the-floor, the lead enters with a rising line, bass goes to sixteenths, filters open, noise riser, snare roll from eighths to sixteenths, two toms, then a half-beat of air. |
| 0:44 | 21-28 | Chorus 1 (the hook) | F G Am C / F G Em Am. The lead plays the hook (a 3+3+6+2+2 rhythm that climbs, falls, then climbs higher), sixteenth-note bass with octave pops, wide pad pumping against the kick, arpeggio an octave up, clap on the snare, electric-piano stabs. Big tom fill out. |
| 1:01 | 29-36 | Breakdown | Dm Am F C / Dm Am F G. Drums drop out on an impact; sub bass, soft pad and broken electric-piano chords. From bar 33 a half-time beat, the arpeggio creeps back and the lead answers with a slow phrase. |
| 1:19 | 37-40 | Build 2 | Same harmony as build 1, bigger: the roll ends in thirty-second notes and a four-tom run. |
| 1:27 | 41-56 | Chorus 2 | The hook twice. First pass doubles the long notes an octave down. Second pass (1:45) adds a harmony a third below (moved to the nearest chord tone wherever a third would clash), an extra high arpeggio, off-beat open hats, a busier bass and a varied tune that reaches its highest note and ends high. Different fills every four bars. |
| 2:02 | 57-60 | Outro | F G F E. Half-time drums, the opening of the hook played once more, thinning out; the last bar slows down over quarter-note toms while the lead falls B - G#. |
| 2:12 | 61 | Final chord | The G# resolves to A on a struck Am(add9): kick, cymbal, low boom, the electric piano rolled upwards, everything left to ring out into the reverb. No fade-out: the only gain ramp is 0.4 s on reverb that has already decayed below -50 dBFS, so the file ends at true zero. |

## How each instrument is made

**Drums and percussion**

- **Kick** - a sine whose pitch falls from about 370 Hz to 46 Hz in two exponential stages, a 0.2 s amplitude decay, a few milliseconds of high-passed noise for the click, then `tanh` saturation.
- **Snare** - two sines (about 180 Hz and 330 Hz, pitch dropping) for the body, band-passed white noise for the crack, plus a synthesised "gated reverb": independent left/right band-passed noise held for 160 ms and then shut in 20 ms. Ghost notes leave the gated burst out.
- **Clap** - three 11 ms band-passed noise bursts and a short tail, layered on the chorus backbeats.
- **Hi-hats** - six inharmonic square waves mixed with white noise through a 7.4 kHz high-pass; 30 ms decay for closed, 160 ms and choked for open.
- **Toms** - four tuned sines (205 / 154 / 116 / 87 Hz) with a downward pitch sweep and a soft noise thump, panned left to right.
- **Crash and reverse cymbal** - stereo high-passed noise plus the square-wave cluster with a two-stage decay; the reverse cymbal is the same thing computed and then written backwards into a downbeat.
- **Riser, downlifter, impact** - band-pass-swept noise, and a 85 to 40 Hz sine boom with low-passed noise.

**Pitched**

- **Bass** - a band-limited (polyBLEP) sawtooth through a state-variable low-pass with a fast decaying cutoff envelope, a sine sub phase-locked to the saw's fundamental (mono), and a quiet pair of detuned saws an octave up for stereo width above the lows.
- **Pad** - "supersaw": every chord note is five detuned polyBLEP saws spread across the stereo field, through a low-pass whose cutoff is automated over the song, slow attack and release, then a stereo chorus.
- **Arpeggio** - a saw plus a slightly detuned square per note, resonant low-pass with a pluck envelope, alternating left/right, fed to a dotted-eighth ping-pong delay.
- **Lead** - three detuned saws (the outer two spread left and right) and a sub-octave square, low-pass with an envelope, a 22 ms glide from the previous note, and vibrato that only arrives after the note has been held for a while.
- **Electric piano / bell** - two-operator FM, DX style: a 1:1 pair for the body and a 1:14 pair with a very short modulation envelope for the tine, through a chorus.

**Effects and mix (also all in `song.js`)**

- Reverbs: an 8-line feedback delay network with a Hadamard mixing matrix, damping, and four all-pass diffusers per side. One long hall (2.6 s) for pad, lead, piano and cymbals, one short plate (0.85 s) for snare and toms.
- Dotted-eighth ping-pong delay with filtered feedback for arpeggio, lead and piano.
- Sidechain: a ducking envelope computed from the kick's own hit times is applied to bass, pad, arpeggio, piano and the reverb returns.
- Per-instrument EQ (RBJ biquads): everything except kick and bass is high-passed, and everything below 120 Hz is summed to mono.
- Levels are set to explicit targets in the code (drums by peak, pitched parts by RMS in the chorus), with small fader rides per section so choruses sit above verses.
- Master: 24 Hz high-pass, a light 1.5:1 glue compressor, loudness normalisation using a BS.1770 meter written in the program, a soft clipper for the tallest kick transients, and a look-ahead limiter whose detector interpolates 4x so inter-sample peaks stay under the ceiling. TPDF dither to 16 bits.

**"Played, not typed"**

Every note gets its own small timing offset (about 1 ms on the kick, 2-3 ms on snare and hats with the backbeat a touch late, 5-6 ms on lead and piano) and its own velocity, which also changes brightness. Hats have accent patterns, off-beat sixteenths lean late, there are ghost snares, the bass walks into the next chord, and the fills before every section change are all different.

## Honest notes

- I could not listen to this. The balance was set from measurements, not by ear: octave-band energy per section, per-instrument RMS per section, mid/side ratios, loudness and true peak. The first render measured far too dark above 2.5 kHz and was rebalanced; I believe the tonal balance is now sensible, but nobody has heard it.
- The reverb is a plain unmodulated FDN; on exposed snare hits it may sound a little more metallic than a good plate.
- Things I would still do with ears and more time: fine-tune the lead level against the pad in the second chorus, and check the hi-hat level on bright speakers.
- `SONG_VERBOSE=1 ./build` prints the per-section level table used while mixing. It does not change the output.
