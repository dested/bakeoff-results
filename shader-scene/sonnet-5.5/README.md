# The First Cinema

A limestone cave, one torch, and a wall painted during the Ice Age. The flame
wakes the animals and they gallop across the rock. The fire sinks, they come to
rest, and a painter's hand presses against the wall while ochre is blown around
it. The stencil stays.

Everything you see is one GLSL fragment shader, [`scene.glsl`](scene.glsl),
drawn on a full-screen triangle. The rock, the paint, the animals, the hands, the
flame and the embers are all computed per pixel. There are no textures, meshes,
images or 2D-canvas drawing.

## Run it

```sh
./build            # nothing to compile; checks the files are there
./run --port 8000  # then open http://127.0.0.1:8000/ in desktop Chrome
```

It needs WebGL2 and Python 3, and nothing from the network.

## What to try first

1. **Just watch for a minute.** Sound starts on its own if the browser allows it;
   otherwise click once.
2. **Move the mouse.** You are carrying the torch. The rock's relief and shadows
   swing round as you move it, the flame streams behind you, and the far parts of
   the wall fall into the dark.
3. **Press and hold on bare rock.** Your hand goes to the wall and ochre is blown
   round it. Let go, and your handprint stays among the old ones while the herd
   runs beneath it. Leave a few.

| Key | |
|---|---|
| `r` | start again (also clears your handprints) |
| `m` | mute |
| `f` | full screen |

Leave the mouse still for 12 seconds and the torch drifts on its own again.

`?film=1` plays the story hands-off and ignores the mouse. `?t=20` jumps to
second 20.

## The story

| Time | |
|---|---|
| 0 to 4 s | two strikes of flint, the torch catches, the painted wall appears |
| 8 s | the animals stir |
| 10 to 36 s | full gallop; five more animals that are only there while the fire roars come out of the rock |
| 36 to 40 s | the flame gutters and everything comes to rest exactly where it was painted |
| 40 to 52 s | the painter's hand, three breaths of ochre, the hand lifts away |
| 58 s | the flame flares and it begins again, 50 s per cycle, each with a hand in a new place |

## How it works (the short version)

- **One timeline.** Story time drives the flame, the gait and the hands. The
  distance run is the exact integral of a speed curve, so every animal covers a
  whole number of screen-widths and ends precisely where it started.
- **Rock** is a height field of gradient noise. Its slope gives the normal, and a
  short march towards the flame gives soft shadows.
- **Animals** are smooth unions of tapered capsules and Bezier brush strokes, with
  jointed legs on a gallop cycle. The faint second set of legs echoes a trick
  Palaeolithic painters used to suggest movement.
- **Memory.** The shader reads its own previous frame, and only the alpha channel:
  one value per pixel for the ochre you have blown, plus 13 pixels in the bottom
  row holding the torch and hand state.
- **Sound** is synthesised in [`audio.js`](audio.js) with WebAudio (fire, water,
  flint, a bone flute, frame drum, hooves, breath). It follows the same clock; the
  constants at the top mirror the shader's.

The page ([`main.js`](main.js)) only compiles the shader, feeds it time,
resolution and pointer, swaps two float buffers, and copies the result to the
screen.

## Performance

About 1.5 ms of GPU time per 1920x1080 frame on an RTX 4090 (timed as batches of
draws followed by a read-back), in headless Chrome on the test machine: WSL2,
through Mesa's D3D12 driver. That is well inside the 16.7 ms budget, but I could
not confirm 60 frames a second on screen: headless Chrome there does not reach 60
even when a page only clears its canvas. The canvas is capped at about 2560x1440
pixels on larger screens.

The shader takes a few seconds to compile the first time on some drivers; the
clock starts after it has drawn its first frame.

## Unfinished, and honest limits

- I have not seen it in a real desktop Chrome window on Windows or native Linux,
  so its Direct3D 11 and native OpenGL or Vulkan compile paths are untested.
- I have not listened to the sound. I checked that it starts, and rendered the
  soundtrack offline to measure its levels (about -18 LUFS, no clipping).
- Resizing the window clears your handprints.
- The animals are flat silhouettes in a cave-painting manner. Their legs cross
  and clip a little mid-stride, knees can show as small knots, and the far legs
  look a bit like shadows.
- The wall was designed for wide screens. On a narrow or square window the
  animals crowd each other.
- Animals do not react to where the torch is; only the light on them changes.
- The painter's arm is simpler than the rest of the scene.
