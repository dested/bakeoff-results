# The Lamplighter

A colossal hermit crab carries the last lighthouse across a moonlit tidal flat.
Everything on screen — sky, moon, sea, wet sand, crab, lighthouse, beam, flowers,
fireflies and the pointer itself — is drawn procedurally by **one fragment
shader** (`scene.glsl`) on one full-screen rectangle. No textures, meshes,
sprites, libraries, or network requests: the page only feeds the shader the time,
the resolution and a smoothed pointer.

The piece is a **seamless 60-second loop** and also a **60-second self-playing
film** at `?film=1` with a fully synthesised WebAudio soundtrack.

## Run

```bash
./build               # syntax checks + shader sanity check (no dependencies)
./run --port 8080     # serves this folder on http://127.0.0.1:8080/
```

- Interactive: <http://127.0.0.1:8080/>
- Film: <http://127.0.0.1:8080/?film=1>

Requires a WebGL2 browser. Open it through `./run` (not `file://`), because the
host fetches `scene.glsl` as a module/asset.

### Film mode and sound

`?film=1` runs the full 60 s arc by itself: the star-moth follows a looping
choreographed path, "clicks" at the two blooms (22.4 s and 46.5 s), and the
soundtrack plays alongside.

Browsers normally block audio until a user gesture. If autoplay is blocked, the
picture still starts; a click or keypress starts the music and it joins in sync
at the current film time. With autoplay allowed it starts on its own — e.g.
Chromium/Chrome with `--autoplay-policy=no-user-gesture-required`, which is how
the film is meant to be captured.

In interactive mode no AudioContext is created until the first click, tap or
keypress; after that the same 60 s score loops under the scene.

## Controls

- **Move the pointer** — the cursor is a luminous star-moth living inside the
  world. The lighthouse beam swings to follow it, the crab's eyestalks and
  pupils track it, low passes over water/sand send out ripples and open the
  shore flowers, and drifting near the lantern brightens it.
- **Click / tap** — `u_press` fires a ring, a warm flash, a small extra pulse in
  the lantern and a sparkle in the star-moth's wings. It also unlocks audio in
  interactive mode.
- **Any key** — unlocks audio in interactive mode.
- In `?film=1` mode real pointer input is ignored for the choreography (so the
  film is deterministic) but a click/key can still unlock blocked audio.

No visible UI or text overlays exist by design.

## What happens in the loop

| time | beat |
|---|---|
| 0 – 6.5 s | Calm night. Moon, star-flecks, breathing surf, glowing star-flowers. The star-moth drifts along the horizon. |
| 6.5 – 22 s | **Act I.** The crab wakes and walks left; legs, feelers, eyestalks and shell bob with the gait. Around 16–22 s it rears up and opens its big pincer. |
| 22.4 s | **First bloom.** The claw snaps shut; the lantern flares, a shockwave ring rolls over the sand, the 9 flowers open, 20 sparks fly, the camera breathes in. |
| 26 – 34 s | Settle and hold; a shooting star crosses; the moth wanders back over the tower. |
| 34 – 54 s | **Act II.** The crab walks back to the right in a second, warmer passage. Its beam sweeps across the frame; the moth visits the moon side. |
| 46.5 s | **Second bloom.** Bigger and longer: stronger flash, wider shockwave, 20 more sparks. |
| 47 – ~58 s | **The star-tide.** 64 teal-and-gold motes rise from the shallows in a curling column, while the camera releases and the stars and sea fold back into the opening frame. |
| 60.0 s → 0.0 s | Loop. Every time-driven term is periodic over 60 s, so the last frame flows into the first. |

## What to try

- Move the star-moth slowly across the flowers at the bottom-left; then click
  while hovering them.
- Trace a circle around the lantern and watch the eyes, beam and shell highlight.
- Hold the pointer at the very bottom over the wet sand to see the ripple rings
  and the compressed reflection of the tower and crab in the sand.
- Let the loop run past the seam at 60 s, or use `?film=1` to watch the whole
  thing with sound and record one full loop.
- Try a narrow window: the world is height-normalised, so it crops horizontally
  rather than stretching.

## How it is built

| file | role |
|---|---|
| `scene.glsl` | The entire picture: a single-pass GLSL ES 3.00 fragment shader. Everything is layered back-to-front in one `main()`: sky/stars/moon/clouds/sea-stacks → sea and moon/lantern roads → wet sand (with a compressed, rippled reflection that re-evaluates the hero and beam) → shockwaves and pointer ripples → lighthouse beam → hero (lighthouse, spiral shell with glowing spores, body, 7 legs, feelers, tracking eyes with blinks, animated pincer) → lantern halo, fireflies, flowers, bloom sparks, star-tide → star-moth pointer → foreground rocks/reeds → filmic tone curve, grade, vignette and 24 fps-stepped grain. |
| `index.html` | Nothing but a full-screen `<canvas>` and `app.js`; cursor hidden. |
| `app.js` | Creates the WebGL2 context, compiles the shader, draws **one 4-vertex `TRIANGLE_STRIP`** (the full-screen rectangle), feeds `u_res`, `u_time`, `u_pointer`, `u_press`, smooths the real pointer, runs the film's periodic Hermite pointer path and press envelope, and wires audio gestures. |
| `audio.js` | Procedural 60 s soundtrack, no samples: breathing filtered-noise surf, B/F# drone, 8 synth pad chords × 7.5 s (Bm(add9) – Gmaj7 – Dmaj9 – Aadd9 – Bm(add9) – Gmaj7(#11) – Dmaj9 – Asus2(add9)), a wind-chime/FM-celesta melody (74 notes), footsteps on the two walking passages, two filtered-noise swells + sub-boom blooms at 22.4 s and 46.5 s, a 28-note climbing bell run for the star-tide, convolution reverb from a seeded noise impulse, bus compression. Loops endlessly; schedules two cycles ahead. |
| `server.mjs` | Tiny zero-dependency Node static file server (`--port`, `--port=`). |
| `build` | `node --check` on all JS plus presence checks; prints the shader line count. |
| `run` | Executes `server.mjs` with the given arguments. |

There are **no runtime dependencies** and no build step bundling anything: the
project folder is served as-is.

### Timeline constants (kept in sync between shader and audio)

- Loop length `60 s`; angular base `W0 = TAU / 60`. Every periodic motion uses an
  integer number of cycles per loop; time-windowed events use envelopes that are
  zero outside their window, so `t = 60` and `t = 0` agree.
- First bloom at `22.4 s` (decay 0.62), second bloom at `46.5 s` (decay 0.55).
- The film's pointer keys live in `FILM_KEYS` in `app.js` (periodic cubic Hermite
  through 25 keys); its two clicks are `FILM_CLICKS = [22.4, 46.5]`.

## Debug API

`window.__lamplighter` is exposed for inspection and deterministic stills:

```js
__lamplighter.setTime(24.5)       // freeze at t = 24.5 s (film pointer/press auto-applied in film mode)
__lamplighter.setTime(12, 0.3, 0.8) // freeze at t = 12 with pointer at normalised (0.3, 0.8) (y up)
__lamplighter.release()           // unfreeze / resume real time
__lamplighter.time               // current visual time
__lamplighter.audio              // { started, state, time }
__lamplighter.error              // shader/runtime error, if any
```

## Verification done here

- Scripted headless Chromium runs (software WebGL via ANGLE/llvmpipe, since this
  container has no GPU): shader compiles and renders; frames at 0, 12, 22.5,
  24.5, 46.8, 49, 52, 56 and 59.8 s were inspected at 960×540 and 1920×1080.
- Loop seam: frames at `t = 59.999` and `t = 60.001` differ by RMSE 0.0083, which
  equals the difference from film grain alone (control: `0.001` vs `60.001`).
- Film mode with autoplay allowed: the film clock runs and audio reports
  `running`, `started` after load. Interactive mode: no AudioContext exists
  before a gesture; pointerdown starts it.
- Offline render of the full 60 s score (44.1 kHz stereo): peak 0.64, overall RMS
  ≈ 0.073, no clipped samples, no NaNs, blooms at 22.4 s (peak 0.55, RMS 0.13)
  and 46.5 s (peak 0.64, RMS 0.17).
- Visual seam test at the loop point; normal pointer + click test; clean console
  (no errors/warnings).

## Unfinished / honest notes

- **Performance is not measured on a real RTX 4090** in this environment (only
  software llvmpipe, where 1080p runs at a few fps). The shader is a single pass
  with one draw call, no textures and no feedback, so it should be comfortable
  there, but the 60 fps @ 1080p target has not been verified on hardware. The
  host caps backing-store pixels at 5.6 M and DPR at 2.
- **The shell** is a stylised form: broad spiral shading bands wind out from the
  spire, but it reads as a sculpted conch/boulder hybrid rather than a crisp
  geometric spiral. The spire bumps on the right are soft.
- **The wet-sand reflection** is deliberately compressed (×4 vertically, with
  rippled displacement and striped breaks) so the tower and eyes stay readable
  in frame; it is an artistic reflection, not a physically correct mirror, and
  it is cut off at the bottom edge at 16:9.
- **Film audio autoplay** depends on browser permission, as described above; if
  autoplay is blocked and nobody clicks, the film is silent.
- **Portrait/narrow windows** crop the sides (the crab may leave the frame
  partially); there is no separate portrait composition.
- **Audio is procedural synthesis**, not recorded music — bells are FM sines and
  the surf is filtered noise, so it sounds synth-like rather than like an
  orchestra. I could only check levels/waveform statistics, not listen to it.
- Particle counts (26 fireflies, 40 sparks, 64 star-tide motes) are fixed
  constants; there is no quality selector.
- `window.__lamplighter` and `audio.js`'s `renderOffline()` exist for testing and
  are harmless in production.
