# Neon Horizon

A 2-minute-11-second **Melodic Synthwave** track synthesized completely from scratch in pure JavaScript (Node.js built-ins `fs` and `path` only — zero external packages, zero audio libraries, zero samples, and zero pre-recorded data). Every sample in `song.wav` is computed mathematically from deterministic equations and a seeded PRNG (`0x4E454F4E`).

## Musical Overview

- **Genre:** Melodic Synthwave (1980s Outrun / Dreamwave / Retro Synth-Pop)
- **Key:** D minor (D natural minor with voice-led 7th/9th extensions and an occasional harmonic-minor `A7 -> Dm9` turnaround)
- **Tempo:** 118 BPM (4/4 time), easing gracefully into a continuous quadratic *ritardando* over bars 59–60 (118 BPM slowing smoothly down to ~84 BPM into the final tonic chord)
- **Duration:** `2:11.28` (`131.28 s`, 5,789,448 stereo frames at 44,100 Hz, 16-bit PCM)

## Structure & Timestamps

| Section | Bars | Time | Harmony & Musical Role |
|---|---|---|---|
| **Intro** | 1–8 | `0:00.0 – 0:16.3` | `Dm9 \| Dm9 \| Bbmaj7 \| Cadd9 \| Dm9 \| Bbmaj7 \| Gm9 \| Cadd9`. Opens on wide Juno chorus pads, an intimate rolled DX7 FM electric piano motif, and a low-passed arpeggiator slowly blooming open. At `0:08.1` (bar 5), a filtered four-on-the-floor kick and pulsing bass wake up, hats tiptoe in on bar 7, and a snare/tom fill launches into Verse 1. |
| **Verse 1** | 9–16 | `0:16.3 – 0:32.5` | `Dm9 \| Bbmaj7 \| Gm9 \| A7sus4–A7 \| Dm9 \| Bbmaj7 \| Gm9 \| Cadd9`. Tight synthwave groove pocket: punchy kick, gated snare on 2 & 4 with quiet dry ghost notes, syncopated analog bass with octave pops and glides, and an intimate crystalline FM electric piano melody over rolled chords. Ends with a stereo tom fill. |
| **Pre-Chorus** | 17–20 | `0:32.5 – 0:40.7` | `Bbmaj7 \| Cadd9 \| Dm9 \| Csus4–C`. Harmonic lift as filter cutoffs sweep upward, 16th-note shaker enters, OB-Xa poly-brass swells in on bars 19–20, and a resonant noise riser pairs with an accelerating snare build and L→C→R stereo tom cascade before a split-second breathless 16th-note gap. |
| **Chorus 1 (The Hook)** | 21–28 | `0:40.7 – 0:56.9` | `Dm9 \| Bbmaj7 \| Fmaj9 \| Cadd9 \| Dm9 \| Bbmaj7 \| Gm9 \| Csus4–C`. Full crash drop. The expressive gliding analog lead synth delivers the song's central hook (`A4–C5–D5` 3-3-2 call resolving onto the nostalgic `A4` maj7 over `Bbmaj7`, then soaring up to `F5–E5–C5–D5` over `Fmaj9–Cadd9`). Layered claps, offbeat open hi-hats, pumping octave bass, sparkling 16th arp, and call-and-response poly-brass stabs fill the lead's breathing spaces. |
| **Verse 2** | 29–36 | `0:56.9 – 1:13.2` | `Dm9 \| Bbmaj7 \| Gm9 \| A7sus4–A7 \| Dm9 \| Bbmaj7 \| Gm9 \| Cadd9`. Maintains higher momentum than Verse 1 with a driving 16th shaker, busier syncopated synth-disco bassline, bouncy FM electric piano call-and-response riffs (bars 29–32), and a warm low-register lead synth counter-tease (bars 33–36) before pulling back cleanly into the Bridge. |
| **Bridge Breakdown** | 37–40 | `1:13.2 – 1:21.4` | `Gm9 \| Dm9 \| Bbmaj7 \| A7sus4–A7`. Drums drop out completely under a shimmering crash wash, leaving wide Juno pads, a deep sustained sub-bass pedal, and a poignant solo DX7 FM electric piano passage. Dreamy low-passed arps re-enter quietly on bar 39. |
| **Bridge Build** | 41–44 | `1:21.4 – 1:29.5` | `Gm9 \| F/A \| Bbmaj7 \| Csus4–C`. Stepwise ascending bass (`G1 → A1 → Bb1 → C2`) under a filtered heartbeat kick opening up, swelling brass fanfare, a 3-bar noise riser, four-on-the-floor snare crescendo accelerating to 16ths, and a massive L→C→R stereo tom cascade into the climax. |
| **Final Chorus (Elevated Hook)** | 45–52 | `1:29.5 – 1:45.8` | `Dm9 \| Bbmaj7 \| Fmaj9 \| Cadd9 \| Dm9 \| Bbmaj7 \| Gm9 \| Cadd9`. The hook returns at peak intensity. On bars 49–52, a second analog harmony lead synth enters panned slightly right in diatonic 3rds/6ths as the melody climbs higher (`D5 → E5`) directly into the post-chorus tag. |
| **Post-Chorus Climax Tag** | 53–56 | `1:45.8 – 1:53.9` | `Dm9 \| Bbmaj7 \| Fmaj9 \| Cadd9`. Euphoric four-bar instrumental release with twin leads climbing to the song's highest apex (`G5 → F5 → E5` over `Fmaj9`) and brass counter-hits, ending in a decompressing tom fill into the Outro. |
| **Outro & Ritardando** | 57–60 | `1:53.9 – 2:02.9` | `Bbmaj7 \| Cadd9 \| Gm9 \| Cadd9`. Half-time drums gently bow out by bar 58 while the lead whispers one final nostalgic echo of the hook motif. Bars 59–60 slow gracefully via continuous ritardando as the arp decelerates to quarter notes and solo FM electric piano plays an ascending `G4–A4–C5–E5` cadence home. |
| **Resolved Final Cadence** | 61+ | `2:02.9 – 2:11.3` | `Dm9`. Not a fade-out and not an abrupt cut: deep D2 sub-bass, wide Juno pad, a slow upward-rolled 7-note DX7 FM electric piano `Dm9` chord, a velvety soft-mallet low-passed cymbal shimmer, and a final delicate crystalline `D5` note strike together and decay naturally through the hall reverb to silence. |

## Instruments (All Synthesized from Scratch)

All oscillators producing sawtooth or pulse waveforms use **PolyBLEP anti-aliasing** to prevent digital aliasing grit, and pulse-width modulation is DC-offset-compensated.

1. **80s Analog Drum Machine & Percussion (`renderDrums` in `src/instruments.js`)**
   - **Kick:** Phase-integrated sine wave with a two-stage exponential pitch sweep (`196 Hz → 72 Hz → 46.5 Hz`), subtle 2nd-harmonic punch, soft `tanh` saturation, and a short bandpass-filtered beater transient click. Supports per-hit lowpass cutoff automation for filtered intro/build entries.
   - **Snare:** Dual pitch-swept shell oscillators (`172 Hz` fundamental + `1.84x` overtone) layered with bandpass/highpass-shaped white noise wires rolled off warmly at `7.6 kHz`. Velocity below `0.48` automatically switches to a tighter dry ghost-note articulation that stays below the gated-reverb threshold.
   - **Clap:** Classic 80s multi-tap stereo handclap built from four micro-staggered noise bursts (`0, 9.5, 19, 29 ms`) through decorrelated L/R resonant bandpass filters (`1.42 / 1.52 kHz`).
   - **Hi-Hats (Closed & Open):** 6-oscillator inharmonic square-wave metallic cluster (`298, 421.5, 547.2, 628.8, 817.4, 1054 Hz`) mixed with filtered air noise (`5.8–12 kHz`), with dynamic velocity-linked openness and true **pedal-choke** muting when a closed hat follows an open hat.
   - **Shaker:** Softly rising (`14 ms` attack) bandpass noise (`5.4–8.8 kHz`) panned left (`-0.38`) to balance the right-panned hi-hats (`+0.34`).
   - **80s Stereo Pitch-Sweeping Toms (High / Mid / Low):** Pitched sine+harmonic bodies sweeping smoothly downward (`255→152`, `192→112`, `138→74 Hz`) with short stick-attack noise and stereo panning (`-0.45`, `+0.02`, `+0.48`) for sweeping fills.
   - **Crash Cymbal & Sweeping Riser:** 8-oscillator metallic shimmer + stereo noise routed through a time-varying Cytomic SVF whose cutoff naturally darkens over the decay tail (like bronze damping). The riser sweeps dual gently resonant stereo bandpass SVFs (`280 Hz → 5.6 kHz`).

2. **Analog Moog/Prophet Sub-Saw Bass (`renderBass`)**
   - Monophonic synth with free-running analog oscillator phase and exponential **legato portamento glide**.
   - Combines two detuned PolyBLEP sawtooth oscillators (`0`, `+6.5 cents`) with a pure sine sub oscillator that automatically reinforces the `42–95 Hz` fundamental sweet spot without dropping into muddy sub-35 Hz territory.
   - Driven through a **2x-oversampled 4-pole non-linear Ladder filter** (`tanh` stage saturation with bass-preserving feedback compensation), velocity-scaled filter envelope, macro cutoff automation, and kick-triggered sidechain ducking.

3. **Juno-60 Warm Stereo Chorused Pad (`renderPad`)**
   - Polyphonic analog polysynth combining a PolyBLEP sawtooth, a slow-LFO pulse-width-modulated PolyBLEP pulse (`pw 0.26–0.74`), and a quiet triangle sub-oscillator per voice, each with slight analog pitch drift and stereo spread.
   - Filtered per voice through a **Zero-Delay Feedback Cytomic SVF** controlled by macro song-arc automation, then passed through a dual-LFO **Stereo BBD Chorus** (`9.2 ms` base delay, `3.9 ms` depth, warm `6.4 kHz` wet lowpass).

4. **DX7-Style 4-Operator FM Electric Piano / Crystal Keys (`renderFMEP`)**
   - Dual parallel 2-operator FM voice architecture inspired by classic 1980s FM electric pianos:
     - **Pair A (Warm Tine Body):** `1:1` carrier/modulator sine pair with medium velocity-sensitive modulation index decaying smoothly over `~0.9 s`.
     - **Pair B (Glassy Bell Attack):** Detuned (`+0.75 Hz`) `1:14` carrier/modulator pair with fast-decaying (`~115 ms`), velocity-squared index for bell-like chime on accented notes and silky warmth on soft notes.
   - Includes pitch-dependent key-scaling on decay & modulation index, natural keyboard stereo panning (low left to high right), subtle stereo tremolo, soft stereo chorus, and upward pianist chord rolling (`10–34 ms` per voice).

5. **Sparkling Analog 16th-Note Arpeggiator / Pluck (`renderArp`)**
   - PolyBLEP sawtooth + narrow pulse (`pw 0.34`, detuned `+5.5 cents`) shaped by a snappy percussive ADSR and fast exponential resonant SVF filter pluck modulated by the song-wide macro brightness curve.
   - Panned dynamically across the left-center field while feeding a tempo-synced dotted-8th stereo ping-pong delay so echoes dance across the right channel.

6. **Expressive Soaring Analog Lead Synth & Harmony Voice (`renderLead`)**
   - Monophonic singing lead combining twin detuned PolyBLEP saws (`±7.5 cents`), warm PWM vocal pulse, and fundamental triangle body through the **4-pole non-linear Ladder filter** and subtle warm stereo micro-chorus.
   - Expressive performance modeling: exponential **legato portamento**, subtle attack pitch scoop, and **delayed vibrato** (`5.55 Hz`, smoothly blooming in `175 ms` after note onset like a player rolling the mod wheel on held phrases). A second slightly warmer, right-panned harmony lead joins in the Final Chorus and Climax Tag.

7. **Heroic 80s Analog Poly-Brass (`renderBrass`)**
   - OB-Xa/Prophet-inspired polyphonic brass ensemble: three detuned PolyBLEP sawtooth oscillators per voice (`-10.5`, `0`, `+10.5 cents`) featuring an authentic **upward lip-buzz pitch scoop** (`-32 cents → 0` over `~28 ms`) and a blooming resonant SVF filter envelope, spread across stereo and glued with gentle chorus.

## Humanization, Mixing, Spatial FX & Mastering

- **Played, Not Typed:** Deterministic Gaussian timing micro-jitter (`1.8–4.5 ms`), subtle 16th-note swing (`~53%` feel on hats/shaker/arp/bass), laid-back snare backbeat pocket (`+4.5 ms`), velocity phrasing, rolled EP chords, unique fills before every major transition, continuous macro filter curves, and the final ritardando.
- **Frequency Slotting & Stereo Staging:** Kick, sub-bass, snare core, and everything below `115 Hz` are phase-coherent in mono (`monoBelow`). Non-bass stems are cleanly high-passed (`155–420 Hz`), Juno pad dips around `2.5 kHz` to carve space for the lead, and harsh `3.3–4.3 kHz` / `>11 kHz` regions are gently tamed so nothing is brittle.
- **Sidechain Pumping:** Kick triggers sample-accurate smooth ducking envelopes on Bass (`56%` depth), Pad (`25%`), Brass (`24%`), and Arp (`22%`) for clean low-end punch and synthwave breath.
- **Spatial Send Architecture:**
  - *80s Non-Linear Gated Plate Reverb (`GatedReverb`):* Dense short chamber (`lpHz: 5.2 kHz`) gated by an envelope follower (`158 ms` hold, `54 ms` smooth release) so full backbeat snares and toms bloom wide while soft ghost notes remain crisp and dry.
  - *Dotted-8th Stereo Ping-Pong Delay (`PingPongDelay`):* Band-limited (`340 Hz – 3.4 kHz`), soft-saturated tempo-locked (`0.75` beat) L→R→L stereo bounces fed by Lead, Arp, and FM EP.
  - *8-Channel Hadamard FDN Hall Reverb (`LushReverb`):* `24 ms` pre-delay, 4 cascaded input allpass diffusers, 8 mutually prime delay lines (`30–72 ms`) with slow LFO modulation, orthonormal Walsh-Hadamard feedback mixing, and per-line lowpass damping.
- **Mastering Chain:** Gentle analog stereo bus glue compressor (`2:1`, soft 6 dB knee), built-in ITU-R BS.1770-4 K-weighted integrated loudness calibration targeting `-12 LUFS`, offline zero-latency **4x cubic true-peak lookahead mastering limiter** (`-1.35 dBFS` ceiling), and deterministic 1-LSB **TPDF dithering** to 16-bit signed PCM.

## Verification & Measurements

- **Format (`ffprobe`):** WAV, `pcm_s16le`, stereo (2 ch), `44,100 Hz`, 16-bit, `131.28 s` (`2:11.28`), `23,157,836 bytes` (`22.09 MiB`)
- **Loudness (`ffmpeg ebur128=peak=true`):**
  - Integrated Loudness: **`-12.2 LUFS`** (target range: `-16` to `-9 LUFS`)
  - Loudness Range (LRA): **`2.6 LU`**
  - True Peak: **`-1.6 dBFS`** (strictly `<= -1.0 dBFS`, zero clipping; `Flat factor: 0.000000`)
- **Determinism & Build Speed:** Verified across repeated clean `./build` runs — byte-for-byte identical SHA-256 hash (`8bde03778448ae3f0f1de3c91a6899de32c4178ee26b044e34f2d143e0ead639`) in ~60–95 seconds (well under the 5-minute budget).

## Project Files

- `build` — Executable entry point (`node src/render.js`) that writes `song.wav`.
- `src/prng.js` — Seeded Mulberry32 deterministic PRNG with stream forking and TPDF/Gaussian distributions.
- `src/dsp.js` — Core DSP library (PolyBLEP oscillators, Cytomic SVF, 2x oversampled 4-pole Ladder filter, RBJ biquads, ADSR, BBD stereo chorus, ping-pong delay, 8-channel Hadamard FDN reverb, gated reverb, bus compressor, 4x true-peak lookahead limiter).
- `src/instruments.js` — All 7 instrument synthesis engines.
- `src/song.js` — Composition, chord voicings, rhythms/fills, hook & countermelodies, humanization, ritardando tempo map, and macro automation.
- `src/render.js` — Multi-bus mixer, spatial send routing, ITU-R BS.1770 loudness calibration, mastering chain, and WAV encoder.
- `NOTES.md` — This document.
