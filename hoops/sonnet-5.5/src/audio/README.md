# RIM RIOT audio (`src/audio/`)

Everything is synthesised at runtime with WebAudio (no sample files, no network). Entry: `import { createAudio } from './audio/index.js'`.

```js
const audio = createAudio();        // never throws; returns an inert stub with the same shape if WebAudio is missing
```

## Public API

| call | meaning |
|---|---|
| `audio.running` | getter, `true` when the AudioContext is `running` |
| `audio.unlock()` | `ctx.resume()`; returns `Promise<boolean>`. Harmless when already running. Already done for you: at creation, every 400 ms while suspended, on `statechange`/`visibilitychange`, on every `pointerdown/up, mousedown, click, touchstart/end, keydown/up, gamepadconnected`, and the timer also polls `navigator.getGamepads()` for button presses. Sound calls made while suspended are dropped (not queued) so nothing bursts out on resume. |
| `audio.update(dt)` | optional per-frame housekeeping (crowd smoothing, music/voice scheduling). An internal 25 ms timer does the same, so a slow frame rate does not break the music. |
| `audio.sfx(name, {vol=1, pitch=1 (alias rate), pan=0, delay=0, at, force})` | fire and forget; returns `true` if it played. `delay` in seconds. Rate limits/polyphony guards are built in (`force:true` bypasses the per-sound rate limit). |
| `audio.say(key, {vol=1, priority, interrupt=false, queue=false, pitch=1, delay, force})` | announcer line. Never overlaps itself: higher priority (or `interrupt:true`) cuts the current line, otherwise one line waits in a 1-deep queue (dropped after 1.8 s). `queue:true` appends to a strict sequence instead (max 5, e.g. `say('final',{queue:true}); say('team0',{queue:true}); say('wins',{queue:true})`). The same key is ignored if repeated within 1 s. Ducks music (-9 dB) and crowd (-5 dB) while speaking (the line starts 35 ms after the duck). Returns `true` if played/queued. |
| `audio.isSpeaking` | getter |
| `audio.crowd.setLevel(0..1)` | baseline excitement murmur -> roar, smoothed (~0.5 s). Call it every frame if you like. |
| `audio.crowd.react(kind, intensity=1)` | `'cheer' 'roar' 'gasp' 'groan' 'boo' 'oooh' 'clap' 'chant'` (intensity 0.1..1.5) |
| `audio.music.start(track, {fade, startBar})` | `'menu' 'game' 'break' 'fire' 'final'`. Crossfades (1 s) from the current track; same track = no-op. `startBar` (dev/testing) jumps into the form, e.g. `startBar: 16` = section 2 of `game`. |
| `audio.music.stop(fadeSecs=1)` | |
| `audio.music.setIntensity(0..1)` | smoothed; layers + up to +7 % tempo on `game` (+4 % `fire`). Set it from the score margin/clock/fire state. |
| `audio.music.current` | name or `null` |
| `audio.setVolumes({master, music, sfx, crowd, voice})` | 0..1 (any subset). Defaults: master .9, music .5, sfx 1, crowd .45, voice 1. `audio.volumes` returns the current values. |
| `audio.duck(amount, secs)` | duck music+crowd (crowd ducks 85 % as much). `say()` already does it. Additionally, important hits (`rim board swish net swishFire steal block dunk dunkBig shatter`) dip the crowd by 3-8 dB for 0.1-0.4 s so a roar never buries them. |
| `audio.loop(name, on, {vol, rate, pitch})` | sustained effects, idempotent: `'fireLoop'` (flames, while a player is on fire), `'tick'` (`rate` = ticks per second; last-seconds clock), `'heartbeat'` (`rate`), `'turbo'` (sprint burn), `'replay'` (tape-whirr bed for replays) |
| `audio.master` | output `GainNode` (after compressor + limiter): connect it to a `MediaStreamDestination` to record |
| `audio.ctx` | the `AudioContext` |
| `audio.names` | `{sfx, lines, tracks, loops, crowd}` arrays of every valid name |
| `audio.dispose()` | stop timers/listeners, close the context |

### SFX names (39)
`bounce dribble swish net rim board dunk dunkBig shatter swishFire squeak jump land pass catch lob swipe steal shove body block rebound tip buzzer shotclock beep whistle ui uiok uiback coin tick perfect turboOn turboEmpty fireOn fireOut cheerStab buzzerBeater`.
`vol` on `bounce`, `rim`, `board`, `land`, `body` is impact strength (timbre changes, not only loudness). `pitch` (clamped to 0.5..2) on `tick`/`coin`/`beep` is handy for rising meters/countdowns.

### Announcer lines (`say`)
All 40 from the contract (`tipoff dunk1..5 oop three1 three2 swish block1 block2 steal1 steal2 shove fire1..3 fireOut goaltend shotclock brick buzzerbeater overtime final q1end q2end q3end lastminute comeback crowd team0..3 wins ready fight nice smoke again`) plus extras `c3 c2 c1 go` ("THREE! TWO! ONE! GO!") for the READY/GO banner.
Default priorities: 4 = final/overtime/buzzerbeater, 3 = fire/period ends/intro/countdown, 2 = big plays, 1 = chatter (`shove brick nice smoke again`).

### Suggested event -> sound mapping
| sim event | audio |
|---|---|
| dribble / ball hits floor | `dribble` (low vol) / `bounce {vol: impact}` ; shoe `squeak` on sharp turns, `jump`, `land {vol}` |
| pass / lob / catch | `pass` / `lob` / `catch` |
| shot release | `tick` while the meter runs (pitch up toward the window), `perfect` on a perfect release |
| rim / board | `rim {vol}` / `board {vol}` |
| score | `swish` (clean) or `net` (after rim); `swishFire` if the shooter is on fire; `coin`; `crowd.react('cheer')`; say `swish` / `three1/2` |
| dunk | `dunk` (`dunkBig` for show >= 4), `crowd.react('roar')`, say `dunk1..5`; `shatter` + `crowd.react('gasp')` for the glass |
| block / steal / swipe / shove / fall | `block`, `steal`, `swipe`, `shove`, `body` (+ say `block1/2`, `steal1/2`, `shove`) |
| fire ignition / out | `fireOn` + `loop('fireLoop', true)` + `music.start('fire')` + say `fire1..3`; `fireOut` + `loop(.., false)` + `music.start('game')` |
| shot clock / quarter end / final | `shotclock`, `buzzer`, `whistle`; `music.start('break')` in the break, `'final'` on the result screen |
| countdown | say `c3 c2 c1 go` (or `ready`, `fight`) |

## Architecture

```
core/engine.js     AudioContext, buses (sfx/voice/music/crowd), glue compressor -> limiter -> soft clipper -> master, reverb, ducking, unlock
core/noise.js      shared pre-rendered noise buffers (white/pink/brown/crackle)
sfx/builder.js     tiny synthesis DSL (tone/noiseBurst/ring/bus) used by sfx, crowd and music; auto-disconnects when finished
sfx/recipes-*.js   the 39 sound recipes; sfx/levels.js = calibrated per-sound trims; sfx/loops.js = sustained loops
sfx/index.js       player: rate limits, polyphony guards, pan/reverb send; the 25 most frequent sounds are pre-rendered into a few
                   variants each (OfflineAudioContext, ~1 s after startup) so a call costs one buffer source + gain; the rest build live
crowd/             bed (JS-synthesised babble loops), reactions (formant "choir" + noise), applause buffer
voice/             formant speech synthesiser (see below) + manager (priority/queue/ducking)
music/             sequencer + instruments + 5 procedural tracks. `game` is a 64-bar form: E minor, G minor, A minor, E minor again (each 2 x 8 bars,
                   three different lead riffs, per-section bass/kick/hat/stab grooves, mini fill every 4 bars, big fill every 8, crash+riser at section changes,
                   3-bar breakdown in section 3, octave-doubled lead + arps in the last section), about 2.3 minutes per cycle; each cycle reorders the sections and rotates the lead riffs, so it takes ~14 min to come back to the start
core/idle.js       time-sliced background jobs (reverb IR, crowd loops, announcer lines, SFX cache): generators run in <= 2.2 ms slices
tools/             headless render/analysis tooling (see below)
src/dev/audio.js   audition page
```

### Announcer voice
`voice/formant.js` is a Klatt-style synthesiser at 22.05 kHz: glottal-pulse source (derivative Rosenberg, jitter) -> cascade of 5 formant resonators
(+ nasal pole/zero) for voiced sound, parallel noise resonator branch (first-difference noise, two cascaded resonators) for fricatives and plosive bursts,
aspiration noise through the tract. `voice/phonemes.js` is the hand-written phoneme table (ARPAbet: 16 vowels/diphthongs, glides, nasals, fricatives, stops
with locus/burst data, affricates). `voice/speak.js` turns an ARPAbet string with stress marks into parameter tracks: durations (stress, clusters,
phrase-final lengthening), formant transitions, closure/burst/VOT timing and an excited pitch contour (accents on stressed vowels, big fall on the last one).
`voice/stylize.js` adds the arcade-PA character (presence EQ, light soft-clip, 11 kHz sample-rate reduction + 8-bit crush, horn band-pass, two slapback echoes).
All lines are rendered by time-sliced background jobs right after startup (core/idle.js: about 0.2-0.4 s of CPU in total, never more than ~2 ms per slice);
a line requested before it is ready is rendered synchronously on demand (~5 ms).
For intelligibility the effects adapt to the line: lines shorter than ~1 s get lighter distortion/crush/EQ and much less echo, and every buffer carries a faint
PA/mic noise floor (hiss + 100 Hz hum, about -44 dBFS) that also gives speech recognisers realistic non-digital-silence around short words.

## Tools (all optional, for development)

* Audition page: `node tools/bundle.mjs src/dev/audio.js /tmp/audio/dev && node tools/serve.mjs --root /tmp/audio/dev --port 8911` -> http://127.0.0.1:8911/
  (buttons for every sfx/line/track/crowd reaction/loop, volume sliders, live spectrum + peak meter, "play fake match" scenario).
* `node src/audio/tools/render.mjs --sfx all|names [--out dir]`, `--music track --secs 20 --intensity 0.5`, `--crowd kind`, `--scene file.json`, `--calibrate`
  (offline render through the real mixer in headless-ish Chromium -> WAV; `--calibrate` rewrites `sfx/levels.js` TRIM).
* `node src/audio/tools/voice.mjs [--lines all|keys] [--raw]` renders announcer lines in plain node (no browser), `--ph "L EH1 T S"` for ad-hoc phoneme strings.
* Python (venv with numpy/scipy/matplotlib/pocketsphinx): `analyze.py` (stats/spectrograms/contact sheets), `speech_spec.py` (speech spectrogram + LPC formant dots),
  `asr.py` and `phones.py` (PocketSphinx intelligibility checks: closed-set line recognition, phone error rate), `loudness.py` (A-weighted levels).
* `node src/audio/tools/unlock-test.mjs` (autoplay/unlock behaviour).
* `asr.py [--raw] [--fast] [--variants] <dir>`: `--fast` = closed-set only (4x quicker); `--variants` scores 5 pitch/tempo-perturbed renders per line (`voice.mjs --variants`).
* `mixcheck.py <stem dir> <events.json>`: voice-vs-rest margins while a line plays and SFX-vs-crowd/music at hit onset, from stems rendered with `render.mjs --scene` + `--volumes`
  (scene JSON accepts `"seed"` so every stem has identical random variation). `loudness.py` = A-weighted levels.

## Known gaps
* Nothing was auditioned by ear (no audio output on the dev box): sounds were designed from acoustic knowledge and checked with levels, spectrograms,
  A-weighted loudness and ASR (see the report). Expect some tuning once you listen.
* The voice is a deliberately robotic formant synth. ASR checks are a proxy only (PocketSphinx is picky about padding/CMN for very short clips: with `dither=yes` the
  hit-rate drops from ~97 % to ~91 %). `SHOVED!` and `TWO!` are the least stable lines.
