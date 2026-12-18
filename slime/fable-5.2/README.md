# Slime — a living slime mold you can play with

A full-window Physarum simulation. About three million agents live on the GPU.
Each one does only three things, every frame: smell the trail at three points
ahead of it, turn toward the best one, take a step and leave a mark. The trail
spreads and fades. Veins, rivers, lace and pulsing cells come out of that by
themselves — nothing in the picture is drawn or scripted.

## Run it

```
./build              # nothing to compile; just checks the files are there
./run --port 8080    # serves http://127.0.0.1:8080/
```

No dependencies beyond Node (for the 40-line static server). No network at
run time: one HTML file, no CDN, no fonts, no images.

## The three species

They share one dish and can smell each other.

| | Temperament | What it builds |
|---|---|---|
| **Gold** | medium speed, medium sight, classic Physarum | branching vein networks |
| **Cyan** | fast, far-sighted, turns gently | long braided rivers that cross the whole screen |
| **Magenta** | slow, short-sighted, turns hard, flees its own crowds | curdled cells, lace and blobs with holes |

A few agents of every species are always drifting off as "spores" to start
again somewhere else, and many more do so where their own kind is badly
overcrowded. That is what stops the dish from slowly collapsing into a few fat
ropes.

Relations are a loop: gold avoids cyan and drifts toward magenta, cyan chases
gold and avoids magenta, magenta avoids gold and follows cyan. Each one's trail
also wears down the trail of the one it chases. Nobody wins, so the dish keeps
rearranging itself. Sensor angles, sight distance and the strength of those
feelings drift slowly over minutes ("seasons"), which is why it looks different
at five minutes than at one.

## Touching it

Drag on the picture (mouse, pen, or up to three fingers at once). Four tools,
in the small pill at the bottom, or keys `1`–`4`:

1. **Feed** — paints food (pale green). Everything nearby smells it and rushes in; the food is eaten away.
2. **Cut** — a blade. Erases trail, scatters agents and leaves a scar nothing will cross for a few seconds. Right-drag always cuts.
3. **Seed** — carries part of one species to your cursor and starts a new colony there. Each new drag seeds the next species (the button ring shows which colour is next).
4. **Swirl** — bends every heading near the cursor into a vortex. Hold still for a galaxy, drag for a wake.

Other keys: `M` mute, `R` start a fresh dish, `F` fullscreen.

Sound is generated live (Web Audio): a slow drone, and each tool has a voice
whose pitch follows the cursor's height and whose pan follows left/right.
Browsers only allow sound after a first click/tap unless autoplay is allowed.

If nobody touches it for a while it plays with itself (a random feed, seed or
swirl every few seconds). Touching the canvas takes control back immediately.

### What to try first

- Feed: draw one long line straight through all three colours and watch them fight over it.
- Cut a closed loop around a patch, then seed a different species inside it.
- Hold Swirl still on a dense cyan area for three seconds, then let go.
- Use two fingers with Feed on a touch screen.

## `?film=1`

Plays a fixed 60-second performance with the same four tools (the ring you see
is the autopilot's cursor), starting on its own, then falls back to idle play.

## Other URL switches

`?stats` shows fps / agent count. `?agents=N` forces an agent count,
`?scale=0.5` lowers simulation resolution, `?mute` starts silent,
`?fixed` turns off the automatic agent-count adjustment.

## How it works

- WebGL2, four passes per step: agent update (fragment shader over a 2048-wide
  RGBA32F state texture) → deposit (one additive GL point per agent, position
  fetched in the vertex shader) → trail diffuse/decay/brushes (RGBA16F, one
  channel per species, alpha = food/scar) → display.
- Display treats trail density as height and lights it, plus a glow from the
  trail texture's mip chain.
- Agent count: 1.5 per pixel, 3,145,728 at 1920×1080 (never fewer than
  1,048,576 requested on desktop). If frames run long, rows of the agent
  texture are switched off (deposit is rescaled so the look holds) and switched
  back on when there is headroom. `window.__slime.agents` is the live number;
  `window.__slime.species` is 3 (species are fixed per agent and cannot die out).

## Honest notes / unfinished

- **Not tested on a real GPU.** The machine I built this on could only give
  Chromium a software renderer (llvmpipe), so everything was checked there at
  reduced agent counts and a few frames per second. The 60 fps / 3.1 M-agent
  figure on an RTX 4090 is an estimate from the workload (it is a light one for
  that card), not a measurement. The adaptive agent count is the safety net and
  was itself only exercised under software rendering.
- The frame-rate governor only sees `requestAnimationFrame` timing; it has no
  GPU timer, so it sheds agents after frames are already late rather than before.
  If shedding three times in a row does not shorten frames (for example a 30 Hz
  display), it concludes the simulation is not the bottleneck and puts the
  agents back. Under software rendering I watched it shed from 600 k to its
  floor (196,608) and the frame rate rise accordingly; the put-back path was
  not observed running.
- **The five-minute picture is only partly verified.** Software rendering runs
  this at a few steps per second, so the longest run I could afford was about
  2.5 simulated minutes at a third of the resolution, and that was before the
  "spores" rule was added (it showed the pattern coarsening into fat ropes,
  which is why spores exist). With spores I only checked the first 40 simulated
  seconds at a third of the resolution (plus 12 s at half resolution). Nothing I saw went to noise, blank or one colour, but a
  true five-minute run at full size was never watched.
- The film script was checked frame by frame up to about 47 s; the last three
  gestures (a vertical cut, a feed ring, a final seed) use the same tools but
  were not individually looked at.
- Sound could not be listened to in this environment; levels and timbre were
  set by reasoning, not by ear.
- The world wraps at the edges, but brush strokes do not wrap.
- Resizing the window restarts the dish.
- WebGPU is not used; WebGL2 only.
