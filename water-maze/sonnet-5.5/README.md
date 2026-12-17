# Deluge: a maze solved by pouring water into it

A GPU water simulation (WebGPU). Pour water in at the top of a maze: it floods
dead ends, climbs where the pressure lets it, and finds the way out at the
bottom. Then the route it is using lights up. No path-finding code tells the
water where to go.

React + JavaScript, drawn to a canvas. The only runtime dependency is React.

```
./build              # npm ci, then vite build
./run --port 8080    # http://127.0.0.1:8080/
```

Needs desktop Chrome or Edge with WebGPU. Film mode: `/?film=1`.

## Try this first

1. Open the page. The tap is already on. Watch the water work its way down,
   back up, and along (half a minute or so).
2. When water gets out of the exit, the route turns gold.
3. Drag anywhere to pour more water. Right-drag (or shift-drag) to stir it.
4. Press **F** to melt the walls and drop the whole lot at once.
5. Press **N** for a new maze, or pick a bigger one in the panel.

Sound starts on the first click (browsers require one).

## Controls

| Input | Action |
|---|---|
| Drag | Pour water at the pointer |
| Right-drag / Shift-drag | Stir |
| Wheel, `0` | Zoom, reset view |
| `P` | Tap on / off |
| `N` / `R` | New maze / empty this one |
| `F` | Break the walls |
| `G` | Route glow on / off |
| `Space` | Pause |
| `M` / `H` | Mute / hide controls |

URL options: `size=classic|large|huge`, `ppc=<particles per cell>`, `seed=<n>`,
`scale=0.5` (half-resolution grid for slower GPUs), `mute`.

## How it works

Everything per particle and per grid cell runs in WebGPU compute shaders.

- **APIC fluid** (affine particle-in-cell) on a 1280×720 staggered grid, two
  steps per frame. Particles carry velocity and its local gradient; the grid
  makes the flow incompressible.
- **Multigrid pressure solve whose coarsest level is the maze itself.** Walls sit
  on coarse-cell boundaries, so after coarsening there is one unknown per maze
  cell, connected exactly where passages are open. A perfect maze is a tree, so
  that level is solved exactly by eliminating leaves toward the root, in a single
  shader invocation. Pressure crosses the whole maze in one pass, which plain
  iterative solvers are very slow at in long winding corridors.
- **Keeping the volume.** Crowded cells are asked to expand in the pressure
  solve, and particles are nudged from crowded to sparse neighbourhoods.
- **Counting sort** every few steps keeps particles that are close in the maze
  close in memory, and reclaims drained ones.
- **Rendering.** Particles are accumulated into a texture, smoothed, and shaded
  as one liquid surface (depth, speed, foam, highlights, refraction). Recently
  poured water is brighter than water that has been sitting.
- **The gold route** is a long exposure of the water's own velocity. Sloshing in
  dead ends averages towards zero; the through-flow does not.
- **Sound** is synthesised live from the simulation: flow speed, wall impacts and
  where they happen.

At startup a short benchmark with about two million particles picks the particle
density for your GPU. At 7 per cell, that is about 2 million water particles when
a maze is solved and over 4 million if one fills completely. If the frame rate
still drops, the tap stops adding particles. `?ppc=9` forces more.

Mazes are chosen from many candidates so that the route is long and climbs
several times, but the water does not have to rise much above half the maze's
height to get through.

## Film mode

`/?film=1` runs a 60 second demonstration on its own: pour, follow the water
down, watch it find the way out, trace the gold route, break the walls, stir.
It only does things a player can do (tap, camera, break walls, stir).

## What is unfinished or unverified

- **It has never run on a real GPU.** All testing was on software WebGPU
  (lavapipe and SwiftShader), mostly at one third or half resolution with about
  100,000 to 250,000 particles. Frame rate on an RTX 4090, the particle counts
  quoted above and the benchmark thresholds are design estimates, not
  measurements.
- **Film timing was tuned in software at one-third resolution.** The film adjusts
  the tap to hit its beats and has fallbacks if the water is late, but the moment
  the maze is solved may differ by several seconds on real hardware.
- **The water is not perfectly incompressible.** Under a tall column it ends up
  compressed by a few percent, up to roughly 10 percent.
- It is a 2D simulation with no air and no surface tension: no trapped air
  pockets, and thin streams cling to walls more than real water would.
- The maze walls cannot be edited by hand.
- A browser with the default autoplay policy stays silent until clicked, film
  mode included.
