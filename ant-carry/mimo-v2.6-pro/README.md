# Ants carry a T

A colony of ants collectively hauls a rigid T-shaped load through two narrow
slits into a nest. Purely local rules — each ant senses only its own state,
nearby ants, a local scent gradient, and the load surface within reach. No
planner of any kind: the route, the ~90° turn between the slits, and every
jam/recovery are emergent. See [RULES.md](RULES.md) for the full rules and the
10-seed results (10/10 pass).

## Run

```sh
./run          # serves at http://localhost:8000
./build        # validate + syntax-check (no bundling needed)
```

No dependencies, no build step, no network access at runtime. Any static
server works (`python3 -m http.server` etc.) — `./run` is a small Node ESM
static server.

## URLs

| URL | what |
|-----|------|
| `/?seed=1` | reproducible run with PRNG seed 1 |
| `/?seed=1&speed=max` | run as fast as possible (for harnesses) |
| `/?film=1` | 60-second sound film: fixed seed, no UI, vignette, fade-out |

The film starts on its own with sound (no click needed) and shows the whole
story: the colony lifts the T, hauls it east through slit 1, gets stopped at
wall 2's face, turns the load ~90°, squeezes it through slit 2, and settles at
the nest.

## Controls (interactive mode)

Pause / Restart / New seed buttons, speed and ant-count sliders, sound toggle,
vector and scent-field overlays. Click adds an ant, shift/right-click removes
one, Space pauses, N new seed, R restart.

## Harness interface

`window.__ants` is updated every frame (never read by any ant):

```js
{ seed, time, through /* 0..2 */, done,
  load: { x, y, ang, v, w },
  ants: { total, pull, search, rest },
  contactDepth }
```

`through = 1` when the load is fully east of wall 1, `= 2` when fully north of
wall 2 (`done = true`).

## Layout

```
run, build          Node ESM static server / validator
index.html          page shell, UI, film mode styling
src/world.js        arena geometry, slit widths, scent field, PRNG
src/physics.js      rigid body (2 convex pieces) vs static walls
src/ants.js         ant rules (search / pull / rest) — local sensing only
src/sim.js          colony simulation, metrics
src/render.js       canvas renderer
src/audio.js        ambient sound, strain and chime cues
src/main.js         loop, UI, URL params, film mode
```

Determinism: same seed ⇒ identical run. Default 84 ants.
