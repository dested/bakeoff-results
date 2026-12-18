# The Keeper and the Whale

A lighthouse stands on a crag above a sea of cloud. The moon rises out of the
mist, and a whale the size of a cathedral swims up out of the cloud, arcs
across the moon, rolls onto its side and dives back in. The lighthouse beam
follows your pointer.

Everything on screen is drawn by **one fragment shader on one full-screen
rectangle, in one pass** — no textures, no images, no meshes, no feedback
buffer, nothing laid over the top. The shader is [`scene.glsl`](scene.glsl) and
it is written to be read.

## Run it

```
./build                 # nothing to compile; checks the files are there
./run --port 8080       # then open http://127.0.0.1:8080/
```

Needs only Node (no packages) and a browser with WebGL2. No network access is
used at any point.

## What to try first

1. **Just watch the first 30 seconds.** The moon lifts out of the horizon mist,
   a teal glow moves under the cloud by the lighthouse, the foghorn sounds, and
   at about 4.5 s the whale's snout breaks the surface. It is at the top of its
   leap, in front of the moon, at 12.5 s and gone again by about 20 s. It comes
   round again every 24 s, for ever, with no cut: it really is swimming a loop.
2. **Move the pointer.** The lighthouse beam swings to point at whatever is
   under the cursor — the cloud tops (you can paint a warm pool of light across
   them) or the sky. Put the beam on the whale: its skin lights up warm where
   the lamp lands and its own lights flare.
3. **Hold the mouse button** to make the keeper signal: the lamp and beam
   brighten and the whale's lights answer.
4. Leave the pointer alone for four seconds and the lighthouse takes over
   again: it sweeps the cloud sea, then lifts to follow the whale when it leaps.

A click or key press also starts the sound if your browser blocked it on load.

### URL options

| | |
|---|---|
| `?film=1` | Hands-off mode for recording: ignores the pointer, hides the cursor. Sound starts by itself where the browser allows autoplay. Leaps peak at 12.5 s, 36.5 s and 60.5 s, so a 60 s film ends with the whale in front of the moon. |
| `?t=12.5` | Start that many seconds into the scene. |
| `?t=12.5&freeze` | Draw that single moment and stop (handy for looking closely). |
| `?scale=0.5` | Fix the render resolution to that fraction of the window. |

## How it works (short version — the long one is the comments in `scene.glsl`)

- **The whale** is a signed distance field: a body of revolution with a
  teardrop radius profile, plus flattened ellipsoids for flukes, pectoral fins
  and dorsal fin, blended with a smooth minimum. It is modelled straight and
  then *bent along a vertical circle* by measuring space in polar coordinates
  around the circle's centre. Only the top of that circle is above the clouds,
  so the leap, the arch of its back and the endless loop all fall out of one
  idea. A sine term in the timing makes it hang in the air and hurry through
  the unseen deep.
- **The cloud sea** is a ray-marched volume (fractal value noise shaped by
  height). Each sample takes one extra noise reading towards the moon to decide
  whether it sits on a moon-facing slope or behind a billow. Clear air is
  skipped in big strides; step lengths are jittered per pixel so marching
  artefacts become fine grain. Where the whale's body cuts the surface the
  cloud heaves up and rings spread out.
- **Light**: the moon is behind everything, so the whale is mostly a rim-lit
  silhouette; its own teal lights and the warm lamp do the rest. The whale
  glows through the cloud before it surfaces and casts a soft shadow on the
  cloud tops as it comes up. The beam is not marched: the closest approach
  between the view ray and the beam axis gives the glow in closed form.
- **The page** (`index.html`, `main.js`) compiles the shader and feeds it
  `uTime`, `uRes` and `uPointer` (position, an "in use" fade, and an eased
  button state). Nothing else.
- **Sound** is synthesised live with WebAudio in `main.js` (no audio files):
  wind, a slow chord, a foghorn before each leap and whale calls timed to the
  emergence, the apex and the dive.

## Files

| | |
|---|---|
| `scene.glsl` | The whole picture. |
| `main.js` | WebGL2 setup, uniforms, pointer, synthesised sound. |
| `index.html` | A canvas. |
| `server.js`, `run`, `build` | A dependency-free static server and its wrappers. |

## What is unfinished or unverified — honestly

- **Frame rate was not measured on the target GPU.** I only had a software
  renderer here (it draws a 1080p frame in one to two seconds on 6 shared CPU threads,
  which suggests a few milliseconds on an RTX 4090, but that is an estimate,
  not a measurement). As a safety net the page can lower its render resolution:
  it reads the GPU's own draw time (`EXT_disjoint_timer_query_webgl2`) and
  scales down only if a frame costs more than 13 ms; without that extension it
  tries a lower resolution once and keeps it only if frames really got faster.
  On a fast GPU this never triggers. That safety net was itself only exercised
  under software rendering.
- **The sound was written blind.** I could confirm that the audio graph starts
  and that events are scheduled on time, but not listen to it. Levels and
  timbre are by calculation, not by ear.
- **Autoplay**: sound starts by itself only where the browser allows it;
  otherwise the first click or key press starts it.
- The clouds carry visible grain from the jittered march, by choice over
  banding; there is no temporal accumulation to smooth it.
- The whale has no cloud streaming off its body as it leaves the surface —
  only the swell and rings in the cloud itself. Its eye is small and sits
  higher on the head than a real humpback's.
- The whale's glow under the cloud and its shadow use a simple sausage-shaped
  stand-in for the body, not the real shape.
- The moon stops rising after about a minute and then stays put.
- Only the mouse/pen/touch position and button are used; there is no keyboard
  control.
