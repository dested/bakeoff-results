# Totality

A total solar eclipse, seen by two people standing on a summit above a sea of
clouds, late in the afternoon. One fragment shader (`scene.glsl`) draws every
pixel, in one pass, on one full-screen rectangle. There are no textures, meshes
or overlays.

## What happens

The cycle is 90 seconds long and loops with no visible seam.

| time (s) | what you see |
|---|---|
| 0–14  | A partial eclipse. The crescent thins and the light turns strange and coppery. Venus comes out. |
| 14–20 | The moon's shadow shows up on the horizon under the sun. A dark blue curtain rises in the sky. |
| 19–22 | The shadow races across the cloud sea towards the watchers. Baily's beads appear, then the diamond ring, and a bell rings. |
| 22–36 | **Totality.** You see the corona, pink prominences and stars. A ring of sunset light runs round the whole horizon. The child raises an arm towards the sun and a choir chord swells. Crickets start up. |
| 36–39 | A second diamond ring, on the opposite limb. The shadow runs off behind the watchers. |
| 39–90 | Daylight comes back. The birds return. The moon slides off, wraps round while it can't be seen in full daylight, and comes back for the next eclipse. |

## How to use it

```
./build            # checks the files are there (nothing needs compiling)
./run --port 8080  # serves http://127.0.0.1:8080/
```

Open it in desktop Chrome. WebGL2 is required. The only dependency is Python 3,
which runs the tiny static server.

**Try first:** press and hold anywhere, then drag. You are holding the moon.
Drag it slowly across the sun and the whole world reacts: the shadow moves
across the clouds, the sky darkens, and the corona and the beads appear. Let go
and the moon drifts back to its orbit. Moving the pointer without pressing
shifts your head slightly, which gives a little parallax between the rock, the
watchers and the distant mountain.

URL options:

- `?film=1` hides the cursor. This is the mode used for the recording.
- `?t=18` starts 18 seconds into the cycle, just before the diamond ring.
- `?t=27&freeze=1` holds a single moment still.

Sound is made procedurally with Web Audio, following the same eclipse timeline
as the shader: wind, birds that go quiet in the dark, a drone that thickens as
the shadow comes, a bell at each diamond ring, then a choir chord and crickets
during totality. If the browser blocks autoplay, the first click or key press
starts the sound.

## How it works (the short version)

`scene.glsl` is commented section by section. The one idea in it is this:

- `sunVisible(d)` is the circle-overlap area formula. It returns how much of the
  sun is still showing when the moon is offset by `d`.
- `localSun(Q)` shifts `d` by parallax for any point `Q` in the world. Every
  cloud top and every sample of air in the sky gets its own private eclipse. The
  umbra, the penumbra gradient, the dark curtain in the sky, the shadow rushing
  in from the sun's side and the 360° horizon glow during totality are not
  painted. They all fall out of that one function.
- Light is shown through `pow(fraction, 0.4)`, a rough stand-in for the eye's
  logarithmic response. Without it, the umbra would be invisible against its
  already dim penumbra.
- The moon's limb is roughened with noise, so the last sunlight leaks through
  lunar valleys as Baily's beads. A short loop along that sliver gives each bead
  its own glare.
- The corona is value noise sampled on a circle in noise space. It varies slowly
  with `log(r)`, so features stretch into radial rays. The streamers crowd the
  solar equator and the plumes sit at the poles.
- The cloud sea is billow noise (sums of `|2n-1|`) on a plane, with three steps
  of parallax, lit from behind with a Henyey–Greenstein forward-scatter lobe.
- The moon moves as `A·sinh(s/T)`. That is fast while it is far from the sun and
  slow near the middle, so 90 seconds can hold both a long approach and a
  14-second totality.

The page (`main.js`) only compiles the shader and feeds it time, resolution and
the pointer. It also runs the sound, which uses a JavaScript copy of the
eclipse maths to stay in sync.

## What is unfinished or known to be rough

- I could not measure the frame rate on the target RTX 4090. The machine I
  built it on renders WebGL only on the CPU (SwiftShader). The shader is
  cheap: about 8 circle-overlap evaluations per sky pixel and about 40 value
  noise lookups per cloud pixel, so it should be far inside 60 fps at 1080p. I
  have not verified that.
- I have not heard the sound. It was designed blind and only checked for
  errors. Whether it plays without a click depends on the browser's autoplay
  policy.
- The full uneclipsed sun (roughly t = 64–84 s of each cycle) is just a bright
  disk. That stretch is the quiet part of the loop.
- The cloud sea is a heightfield with parallax, not a volume, so the cloud
  billows never overhang. Distant clouds are deliberately smoothed out to avoid
  shimmer.
- The scale is artistic. The sun is drawn about 8× its real size, and time is
  compressed so that the whole event fits in 90 seconds.
