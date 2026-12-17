# FLUIDIC — GPU fluid maze solver

A real-time WebGL2 fluid simulation that pours water into a procedurally
generated maze and lets it find its own way to the drain, rendered as glowing
particle water with a bloom / tonemapped pipeline.

## Build & run

```sh
./build            # installs deps (npm ci) and produces dist/
./run --port 4173  # serves dist/ forever, offline-safe
```

Then open `http://127.0.0.1:4173/`.

Film mode (self-starting 60s loop with synthesized audio, 1920×1080):

```
http://127.0.0.1:4173/?film=1
```

## What you are looking at

- A random maze is generated (iterative backtracker + a little braiding),
  rasterised into a signed-distance wall field, and a BFS flow field toward the
  exit is built.
- Up to ~1.2M water particles live in a GPU ping-pong state texture. They are
  advected by gravity plus the maze flow field (with curl-style noise), collide
  with the wall SDF, and are recycled from the drain back to the inlet so the
  pour never stops.
- Particle positions are splatted into a density/momentum field each substep;
  that field is shaded as water (depth tint + foam), bloomed, and tonemapped.
- When water accumulates at the drain, the solve is detected and the solution
  path lights up.

## Controls (non-film mode)

- Drag on the maze: move the source / paint or erase walls (POUR / WALL / ERASE).
- `Space` pause, `N` new maze, `R` reset water, `1/2/3` tool, `M` mute.
- Sliders for particle count and substeps; `?p=`, `?sub=`, `?seed=`, `?fill=`
  URL params for quick experiments; `?debug=1` exposes `window.__stats()`.

## Honest status / unfinished

- The particle motion is driven by a BFS flow field + gravity rather than a full
  SPH pressure solve. A true SPH integrator was attempted but proved unstable to
  tune blind in this environment; the flow-field model is deterministic, stable,
  and still reads as flowing water while reliably solving the maze.
- Performance is tuned for a discrete GPU (target 60 fps at ~1M particles) but
  could only be exercised here under a software rasteriser, so the 60 fps claim
  on real hardware is unverified.
- Audio is fully synthesized (no assets) but browsers block autoplay until a user
  gesture; in film mode it starts on the first click/keypress if autoplay is
  denied.
- Wall painting is coarse (grid resolution) and the drain flow sensor is a
  coarse readback; the solve can also fall back to a time-based trigger.