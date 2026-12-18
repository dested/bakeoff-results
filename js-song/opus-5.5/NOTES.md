# Neon Coastline

A synthwave song (80s-revival / outrun) computed from nothing by `song.js`.
`./build` runs `node song.js song.wav`. It takes about 20 s and writes the same file, byte for byte, on every run.

- **Genre:** synthwave (retro 80s electronic: gated-reverb snare, pulsing octave bass, supersaw pads, FM e-piano, saw lead hook)
- **Key:** A minor (natural minor; E major borrowed from harmonic minor as V at phrase ends)
- **Tempo:** 100 BPM, 4/4. Ritardando to 74 BPM across the last two bars into the final chord.
- **Length:** 2:10.7 (the final chord is struck at 2:03.2 and rings out)
- **Format:** stereo, 44.1 kHz, 16-bit. Integrated loudness −11.6 LUFS, sample peak −1.6 dBFS, true peak −1.4 dBTP (checked with ffmpeg `ebur128`).

## Structure

| Time | Bars | Section | Chords (one per bar) | What happens |
|---|---|---|---|---|
| 0:00–0:19 | 1–8 | Intro | Am F C G ×2 | The arpeggio fades in from nothing under a dark pad whose filter slowly opens. Kick, hats and bass come in at bar 5, the FM bell previews the motif, and a snare build and noise riser lead into the verse. |
| 0:19–0:38 | 9–16 | Verse | Am F C G Am F C E | Full beat: kick on 1 and 3 with syncopated pickups, gated snare on 2 and 4, ghost notes. Octave-pulse bass, syncopated FM e-piano stabs, and the verse melody on the soft PWM lead. Small fill at bar 12 and a tom fill into the pre-chorus. |
| 0:38–0:48 | 17–20 | Pre-chorus | Dm Em F G | Four-on-the-floor kick, 16th-note bass, and a snare roll that goes from quarter notes to 16ths. A rising melody, the pad filter opening, and a noise riser. The drums leave a short gap just before the drop. |
| 0:48–1:07 | 21–28 | **Chorus 1 (hook)** | F G Em Am F G Am Am | Crash and sub drop. The saw-lead hook uses a 3+3+2 rhythm in a rising sequence, then climbs to C6 and comes back to A. Snare+clap, 16th hats with open hats on the off-beats, galloping bass, off-beat e-piano. Tom fill out. |
| 1:07–1:26 | 29–36 | Breakdown | Dm Am F C Dm Am B♭ E | The drums stop. Rolled e-piano chords, sustained bass and a slow bell melody. At bar 33 a half-time groove comes back and the soft lead doubles the bell an octave lower. The section ends on E major. |
| 1:26–1:36 | 37–40 | Build | Dm Em F G | The pre-chorus melody, now on the bright saw lead. The snare roll speeds up, the riser is longer, and the pad and arp filters sweep open. |
| 1:36–1:55 | 41–48 | **Chorus 2** | F G Em Am F G Am Am | The hook again. This time it has a harmony line on the PWM lead (panned left), always on a chord tone a third to a sixth below the melody, a bell doubling an octave above (panned right), and a wider, busier arp pattern. |
| 1:55–2:03 | 49–51 | Outro | F G E | The second half of the hook resolves onto E major while the tempo slows to 74 BPM. A big 80s tom run leads into the last chord. |
| 2:03–2:11 | 52 | Ending | Am | Final hit: kick, gated snare, crash and sub. The lead glides from B5 to A5 and holds it, with the harmony on E5 and bells on top. The pad, e-piano and bass all ring on an open A-minor chord and fade out naturally through the reverb, so the song ends without a fade or a cut. |

## Instruments (all synthesised in `song.js`)

Every sound comes from oscillators, a seeded noise generator and filters. The code uses no samples, wavetables or downloaded data, and no audio libraries. Saw and pulse oscillators are band-limited with PolyBLEP. Filters are trapezoidal (Simper) state-variable filters.

1. **Kick:** a sine with a fast pitch sweep (≈400 Hz → 51 Hz), two-stage exponential decay, and a high-passed noise click. Soft-saturated with `tanh`. Every kick also drives a sidechain envelope that ducks the pad, arp, e-piano and bass.
2. **Snare (gated reverb):** two sine body modes (188 Hz with a pitch drop, and 335 Hz) plus band-limited noise. The "gated reverb" tail is a separate decorrelated noise for each channel (band-passed at about 2 kHz and 300 Hz). It is held for 270 ms and then chopped off, which gives the Phil Collins-style 80s snare.
3. **Clap:** four noise bursts 10 ms apart through band-pass filters, with a short tail and a different filter on each side. Layered with the snare in the choruses.
4. **Hi-hats and crash:** six square-wave oscillators at inharmonic "808" ratios mixed with noise, then band-passed and high-passed. Closed and open hats differ only in decay. The crash uses the same oscillators a ratio of 1.73 higher, with independent noise on each side for width.
5. **Toms:** sines with a downward pitch bend and a noise attack, panned left to right across the kit for fills.
6. **Bass:** two detuned PolyBLEP saws through a 4-pole low-pass with a plucky filter envelope, plus a sine sub. It plays 8th-note octave pulses in the verse, a 16th-note drive in the builds, and a gallop in the choruses, with approach notes into chord changes.
7. **Pad:** a supersaw with 6 detuned saws per chord note, spread across the stereo field. Each side has its own 4-pole low-pass that is automated through the song (dark in the intro, open in the choruses). The pad is high-passed at 170 Hz to keep the low end clean.
8. **Arpeggio:** a saw+square pluck with a fast filter envelope, playing 16ths that alternate left and right. It feeds a dotted-8th ping-pong delay.
9. **Electric piano:** two-operator FM in the style of a DX7 e-piano (ratio 1:1, with the modulation index decaying), plus a ratio-14 "tine" transient and stereo tremolo.
10. **Bell:** FM with an inharmonic modulator ratio of 3.5:1 plus a 2:1 partial. It plays the intro motif and the breakdown melody, and doubles the hook in chorus 2.
11. **Hook lead:** two saws detuned ±7 cents and panned apart, plus a square an octave below, through a low-pass with an envelope. Monophonic, with portamento between legato notes, a small pitch scoop into detached notes, and vibrato that fades in on long notes.
12. **Soft lead:** a pulse wave with slow PWM plus a quiet saw, darker filter. It plays the verse, the pre-chorus, the breakdown double and the chorus-2 harmony.
13. **FX:** a band-pass-swept noise riser, and a sub "boom" (pitch-dropping sine) on the big downbeats.

## Mix and master

- **Sends:** an 8-line feedback-delay-network reverb (Householder matrix, damped lines, input diffusion, 22 ms pre-delay, RT60 ≈ 2.6 s). Its input is high-passed at 280 Hz so the reverb never muddies the bass. The ping-pong delay is a dotted 8th long, filtered inside the feedback loop, and also feeds the reverb.
- **Sidechain** ducking from the kick schedule makes the pumping synthwave feel.
- **Master:** a 32 Hz high-pass, then an in-code ITU-R BS.1770 integrated loudness meter (K-weighting plus gating). The mix is normalised to −11.5 LUFS and passed through a look-ahead limiter. The limiter estimates true peak with 4× windowed-sinc oversampling and has a −1.6 dBFS ceiling (mean gain reduction ≈ 0.5 dB). The 16-bit output uses seeded TPDF dither.

## How it is "played"

- Timing jitter: about ±2–7 ms depending on the part. Hats and arp off-beats are pushed slightly late for a light swing.
- Velocities vary randomly around accent patterns. The leads shape phrases, playing higher notes and downbeats louder.
- Snare ghost notes are random in the verse. Fills come at 4-bar and 8-bar boundaries, and the snare rolls speed up through the builds.
- The melodies leave rests between phrases. The tempo slows at the end.
- All randomness comes from seeded `mulberry32` generators, so the humanisation is identical on every build.

## Honest limitations

- I could not listen to the result while making it. The balance was set by measuring each bus's RMS, the band energies per section, and spectrograms, not by ear. Expect some balance choices to differ from a hand-mixed track.
- The delay time does not follow the final ritardando, so the echoes drift slightly during the last two bars.
