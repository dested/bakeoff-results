# Neon Horizon — synthesised synthwave track

A complete, fully procedural synthwave / outrun track rendered from scratch in plain
JavaScript (Node.js, no dependencies, no samples, no audio libraries). `./build` writes
`song.wav`.

## At a glance

| Property | Value |
|---|---|
| Genre | Synthwave / outrun (mid-tempo, melodic, retro-futuristic) |
| Key / scale | F# minor (natural minor, major V avoided; E major / Amaj9 colour chords) |
| Tempo | 110 BPM, 4/4, straight sixteenths |
| Length | 2:25.42 (65 bars + 3.6 s ring-out; bar = 2.1818 s) |
| File | `song.wav` — stereo, 44.1 kHz, 16-bit PCM, 25.7 MB |
| Integrated loudness | −12.5 LUFS (ITU-R BS.1770-4, ffmpeg `ebur128` agrees exactly) |
| Loudness range | 6.0 LU (quiet intro to full final chorus; not flattened) |
| True peak | −2.9 dBFS (sample peak −3.6 dBFS, 8× oversampled −2.91 dBFS) |
| Determinism | Byte-identical on every run (all randomness from seeded PRNGs) |
| Build time | ~30–50 s on the test machine (limit 5 min); no network, <50 MB RAM-ish working set |

## How to build

```
./build            # runs `node src/main.js`, writes ./song.wav
SONG_DEBUG=1 ./build   # prints per-stem RMS/peak tables and master iterations
SONG_STEMS=1 ./build   # additionally writes post-gain stems to /tmp/stems/*.wav
```

Source layout:

- `src/dsp.js` — synthesis/DSP primitives: seeded PRNG, polyBLEP saw/pulse
  oscillators, RBJ biquads, TPT state-variable filter, radix-2 FFT, uniform
  partitioned convolution, synthetic reverbs, ping-pong delay, stereo chorus,
  look-ahead peak limiter, BS.1770-4 loudness meter, 16-bit WAV writer with TPDF dither.
- `src/instruments.js` — the 13 instruments, all synthesised sample-by-sample.
- `src/compose.js` — score/arrangement: chords, melodies, bass, drums, pads, arps, FX,
  velocity/timing humanisation and per-section brightness curves.
- `src/main.js` — mix buses, panning, sends, sidechain, convolution reverbs, master
  bus, loudness normalisation, stem debug tables, WAV export.

## Timed structure

Bar 1 starts at 0:00.00. Every section is 8 bars (17.45 s) except the 2-bar finale bar
and the ring-out. Timestamps are exact (`(bar−1) × 4 × 60/110` s).

| Time | Bars | Section | Harmony (2 bars each) | What happens |
|---|---|---|---|---|
| 0:00.00–0:17.45 | 1–8 | Intro | F#m – D – A – E | Wide pad alone, 8th-note arp enters bar 2, glass-bell motif from bar 3, kick + bass + hats at bar 5, 16th hats at bar 7, riser + tom fill into verse |
| 0:17.45–0:34.91 | 9–16 | Verse 1 | F#m – D – A – E | Four-on-floor kick, backbeat snare with light gated reverb, closed 16th hats, driving 8th-note bass with approach notes, bell carries the verse melody, pad + arp |
| 0:34.91–0:52.36 | 17–24 | Verse 2 | F#m – D – Bm – E | Clap layered on snare, open hats and tambourine added, bass gains octave pushes, brighter pad/arp/bass filters, bell variation (`VERSE_BELL_B`) over Bm, snare fill |
| 0:52.36–1:09.82 | 25–32 | Pre-chorus | D – E – F#m – E | Lead synth enters with a rising 8-bar melody (octave doubling in 2nd half), claps, 2-bar riser, accelerating snare roll and tom pickups into the drop |
| 1:09.82–1:27.27 | 33–40 | Chorus 1a | F#m – D – A – E | Main 8-bar hook melody, impact + crash, full kit with claps and gated-reverb snare, 16th hats + open hats, tambourine, bright arp 16ths, bass octave pushes |
| 1:27.27–1:44.73 | 41–48 | Chorus 1b | F#m – D – A – E | Hook repeated with diatonic third above + octave below (wider stereo), brighter lead filter, 16th tambourine, bigger snare gate send, snare/tom fill |
| 1:44.73–2:02.18 | 49–56 | Breakdown / Build | F#m – D – (Bm – E) | Bars 49–52: sparse pad, bell melody, sustained bass roots, one kick per bar, downlifter + long crash. Bars 53–54: 8th hats/arp/bass, kick and soft snare return. Bars 55–56: 16th hats, snare-roll build, riser, 16th bass drive, tom fill |
| 2:02.18–2:19.64 | 57–64 | Final Chorus | F#m – D – A – E | Hook in its biggest form: lead + third + octave + high octave on long notes, loudest drums (claps, extra kick pushes on bars 59/63, 16th tambourine), crash + impact, double-length tom/snare fill in bar 64 |
| 2:19.64–2:25.42 | 65 (+3.6 s) | Finale + ring-out | F#m9 | Full-band hit on F#1 with crash/impact/clap/kick/snare, sustained C#6+A5+C#5 lead chord, bell + arp flourishes, bass octave push, natural releases and reverb tails, gentle master safety fade over the last 0.35 s |

The master-level RMS by section walks upward through the song and drops in the
breakdown before the final lift (dBFS): Intro −19.6, Verse 1 −17.2, Verse 2 −16.3,
Pre −15.6, Chorus 1a −15.2, Chorus 1b −14.3, Breakdown/Build −16.8 (Break A −17.8,
Build A −17.6, Build B −14.9), Final Chorus −13.8, Finale/ring −17.2. Momentary
loudness peaks at the final-chorus downbeat.

## Composition

- **Chords / voicings.** F# minor with lush extended pad voicings: F#m9
  (F#–A–C#–E–G#), Dmaj9, Amaj9, Eadd9 and Bm7. Bass plays chord roots (F#1 = 46.25 Hz
  is the lowest note); the kick is tuned to F#1 so kick and tonic bass reinforce each
  other. Final chord is F#m9 with a high C#6/A5 lead and F#1/F#2 bass.
- **Hook melody.** 40-note 8-bar lead hook (`HOOK_MELODY`, C#5–B5) with a pickup figure
  in bar 2 and a resolving fall in bars 7–8. It appears three times: solo (1a), with a
  diatonic third above and octave below (1b), and with an added high octave on long
  notes, brighter filter and higher velocity (final chorus).
- **Other melodic material.** Pre-chorus lead melody (`PRE_MELODY`) rising over
  D–E–F#m–E; bell melodies for verses (`VERSE_BELL_A/B`) and the breakdown
  (`BREAK_BELL`); intro bell foreshadows the D–A–E half of the verse motif; finale
  bell/arp flourishes.
- **Rhythm section.** Syncopated four-on-the-floor kick with ghost pickups, snare
  backbeat with burst clap layer, 16th closed hats, offbeat open hats, tambourine,
  four-tom fills at phrase ends, crashes at section starts, risers/impacts/downlifter.
  Bass is a driving 8th-note pattern (root, octave pushes, extra octave 16ths,
  diatonic approach note from above into each new chord) with a 16th-note drive only
  in the final build bar; breakdown has long breathing roots.
- **Humanisation ("played, not typed").** Every part uses a seeded PRNG for per-note
  timing and velocity variation: hats/cymbals/toms jitter timing by ±1–6 ms;
  snare/clap flam offset (+3 ms snare, +21 ms clap); bass ±1.2 ms; arp ±2.25 ms;
  lead/ bell ±4.5–9 ms with pickups leaning forward and long notes sitting back.
  Velocities vary ±4–12 % with accented downbeats, ghost notes, crescendo rolls,
  tom fills, 6 detuned voices per pad chord, three detuned saws per lead note, and
  per-note random phases/filter jitter on hats, claps, crashes, bell and arp. Section
  filter cutoffs, pad string layers, gate-reverb sends, sidechain depth and bus gains
  are automated over time.

## Instruments (13 distinct instrument voices + FX, all synthesised from scratch)

1. **Kick** — pitch-swept sine (starts ≈213 Hz, quickly settles to F#1 46.25 Hz) with
   `tanh` body drive, dual-exponential amp envelope (105 ms / 300 ms), 1 ms attack,
   plus a short band-passed noise + 1150 Hz sine click transient. Mono centre.
2. **Snare** — white noise through HP 420 Hz, +5 dB peak at 2.15 kHz, LP 8.8 kHz with
   fast/medium noise decay, layered with three pitched body modes (sweeping 220→175 Hz,
   360→330 Hz and 140 Hz) and soft `tanh` saturation; velocity-dependent brightness.
   Sent to a dedicated gated-reverb (80s style) plus hall. Mono centre.
3. **Clap** — stereo-decorrelated noise bursts (4 ms attack bursts at 0/10/21/31 ms)
   through HP 520 / +4 dB 1.45 kHz / LP 5.6 kHz, last burst decaying over 85 ms;
   L/R use independent noise with a 0.5 ms offset → very wide, flam-timed behind snare.
4. **Closed hi-hat** — six detuned polyBLEP square partials (263–845 Hz, inharmonic set)
   mixed with HP-filtered noise, then HP 6.5 kHz, +3 dB at 8.8 kHz, LP 13.6 kHz;
   envelope 17 ms + 55 ms decays; pan alternates by 16th step for movement.
5. **Open hi-hat** — same metallic engine, longer 55 ms + 160 ms decay, HP 6 kHz,
   softer velocity, panned left of centre.
6. **Tambourine** — white noise + six inharmonic jingling sines (5.2–10.8 kHz), HP 5.6 kHz,
   +3 dB at 8.8 kHz, fast 18 ms + 62 ms envelope; 16th-note sizzle in choruses, wide
   randomised pan.
7. **Toms** — four tuned drums (pitch sweeps 168→112, 134→90, 106→72, 84→56 Hz) with
   a 2nd-harmonic layer, stick-noise transient (LP 4.5 kHz) and `tanh` drive; panned
   across the field (−0.38, −0.14, +0.14, +0.38).
8. **Crash** — decorrelated L/R noise wash (HP 3.2 kHz, +3 dB 6.4 kHz, LP 11 kHz) plus
   ten inharmonic ringing sine partials (3.2–11.2 kHz); 2.4 s or 3.2 s long envelopes;
   fully wide stereo.
9. **Bass** — polyBLEP saw (55 %) + pulse (42 %, width 0.42) through a resonant TPT
   state-variable low-pass (Q 1.4) with decaying cutoff envelope, plus a clean sine
   sub at the note frequency, soft `tanh` drive and a gentle attack; mono centre,
   optional pitch glide for octave pushes. Cutoff opens from 280 Hz (breakdown) to
   800 Hz (final chorus) with per-note 8th-note envelopes.
10. **Pad** — five chord voices, each three saws detuned −8/0/+8 cents plus a high
    octave saw layer (strings), panned hard-ish left/right for the outer detunes,
    through two slowly opening TPT low-pass filters (Q 0.9, cutoff rises ~47 % during
    the chord), slow attack and release, then bus stereo chorus (15 ms base, 3.2 ms
    depth, 0.29/0.21 Hz LFOs, 55 % wet), HP 150 Hz and +1.5 dB high shelf at 3.2 kHz.
    Wide, slow and lush.
11. **Arp** — 16th-note (8ths in intro/breakdown) plucks: two saws (±6 cents) + square
    through a resonant SVF (Q 1.4) with a snappy decaying cutoff envelope, fast
    1.2 ms attack and two-stage decay (62 ms + 300 ms); panned alternately ±0.42,
    followed by subtle stereo chorus, HP 260 Hz, and a dotted-8th ping-pong delay.
12. **Lead** — three saws detuned −7/+7/0 cents + 30 % pulse + high octave saw + low
    octave saw, filtered by two (L/R) SVF low-pass filters (cutoff 3.1–4.1 kHz
    depending on section, 26 % envelope closure, tanh saturation), delayed-onset
    5.4 Hz vibrato (15–22 cents), 9 ms attack, 0.82 sustain + 0.22 s decay, 70 ms
    release, subtle 0.85 Hz swell; panned harmony layers widen 1b/2.
13. **FM glass bell** — 2-operator FM (carrier, modulator at 2× frequency, decaying
    modulation index from ≈2.9 to 0.18, exponential index decay), slightly detuned
    L/R carriers (±3 cents) for width, plus a 3rd-harmonic shimmer sine and a tiny
    4×f contact transient; long 0.30 s + 0.85 s decay and loose release. Carries
    intro/verse/breakdown melodies.
14. **FX** — *risers* (2 bars or 1 bar): up-swept resonant band-passed stereo noise
    with `u^2.4` envelope plus two detuned saws gliding up one octave under an 1.8 kHz
    low-pass; *downlifter*: down-swept band-passed noise decaying over 2.6 s;
    *impacts*: 1.8 s mono sub-thump (pitch sweep 91→36 Hz) with LP noise thump;
    placed at the three chorus downbeats and the finale.

(Thirteen instrument voices plus the FX family; all are mixed and audible in the
sections listed above. Per-stem RMS tables can be printed with `SONG_DEBUG=1`.)

## Mixing and mastering

- **Gain staging / mix.** All buses are rendered into `Float32Array` in float; the
  master mix sum is `Float64Array`, so there is no clipping before the final 16-bit
  quantiser. Relative bus gains (after per-bus automation) put the lead on top of the
  choruses, pad/bell on top of verses, and kick+bass as the low-end anchor. Typical
  final-chorus stem RMS (pre-master): lead −15.5, pad −18.1, kick −18.3, bass −20.4,
  arp −22.3, snare −24.3, clap −31.0, closed hat −32.4, open hat −32.9, tamb −35.3,
  crash −36.4 dB.
- **EQ and tone.** Per-bus clean-up (bass HP 30 Hz / LP 3.4 kHz / +1.5 dB at 95 Hz;
  pad HP 150 Hz + 3.2 kHz shelf; arp/lead/bell high-passed; hats/cymbals high-passed).
  Side channel is high-passed at 120 Hz for mono low end. Master: HP 26 Hz,
  −1.2 dB at 280 Hz, +0.8 dB at 3.2 kHz, +0.8 dB at 5.2 kHz, +1.8 dB shelf at 9 kHz,
  then gentle `tanh` glue saturation and −12.5 LUFS normalisation (no limiting needed:
  0.0 dB gain reduction; final sample peak −3.6 dBFS, true peak −2.9 dBTP).
- **Stereo.** Kick, bass, impact and snare/clap core are centred; pad, arp, bell,
  crash, clap and chorus harmonies are wide. L/R correlation and side/mid ratio by
  section: Intro 0.38 / −3.5 dB, Verse 1 0.49 / −4.7, Verse 2 0.44 / −4.1, Pre 0.56
  / −5.5, Chorus 1a 0.60 / −6.0, 1b 0.56 / −5.5, Break 0.28 / −2.5, Final Chorus 0.57
  / −5.6, Finale 0.30 / −2.7. A mono fold-down loses only 1.0–1.9 dB everywhere.
- **Sidechain.** Kick-triggered ducking envelope (4 ms attack, 18 ms hold, 115 ms
  release) on bass, pad and arp, depth automated per section (e.g. pad 0.47 in final
  chorus, bass 0.58, arp 0.32; breakdown lighter) for the classic synthwave pump.
- **Reverb / delay.** Synthetic stereo impulse responses generated from seeded noise:
  a hall (long, for pad/arp/lead/bell/claps/crash), a brighter plate, and a gated
  reverb for the snare (automated send: off in intro, 0.40 verse 1, 0.44 verse 2,
  0.72/0.78 choruses, off in breakdown's first half, back up in the build). Delay is
  a tempo-synced dotted-8th ping-pong (feedback 0.42) fed from arp/lead/bell. Wet
  returns are summed at unity-ish levels before the master chain.
- **Tone balance (octave-band energy, dB relative to total).** 20–40 −27.1, 40–80
  −6.6, 80–160 −10.8, 160–320 −11.6, 320–640 −9.8, 640–1280 −5.9, 1280–2560 −8.4,
  2560–5120 −11.6, 5120–10240 −15.5, 10240–20480 −19.2. Low end carries ≈27 % of
  energy with the sub centred on F#1/A1, mids carry the hook, air shelf keeps hats
  and bells open; nothing is clipped (astats flat factor 0, DC 0.0003).
- **Ending.** The final chord and its reverbs decay naturally over ~5 s; the last
  0.35 s applies a cosine safety fade to guarantee a sample-exact zero ending. No
  hard cut, no fade of the final chorus.
- **Output.** Stereo 44.1 kHz 16-bit PCM with deterministic TPDF dither
  (`mulberry32(20261218)`).

## Verification performed

- `./build` run 3 consecutive times on the final code: identical SHA-256
  `793aeeed190db5b64812f86238b525d36c2f760fdbc2be469d7250bb5e415c85` each time.
  Build time 27–32 s on the final runs, well under 5 min.
- `ffprobe`: pcm_s16le, 44100 Hz, 2 channels, 145.418 s.
- `ffmpeg ebur128=peak=true`: integrated −12.5 LUFS, LRA 6.0 LU, true peak −2.9 dBFS.
  A 8× polyphase oversampling check confirms −2.91 dBFS; target ceiling −2.0 dBFS
  sample (limiter inactive).
- Loudness is inside −16…−9 LUFS; peak inside ≤ −1 dBFS; duration 2:25 inside 1:45–2:30.
- Edge checks: first 0.5 s is the pad attack (no abrupt transient), final 50 ms below
  −90 dBFS, no inter-section dropouts, no NaN/Inf.
