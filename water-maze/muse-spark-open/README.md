# Aqua Labyrinth — Fluid Maze Solver

GPU stable-fluids maze. Water is a real incompressible Navier-Stokes solve on a 512² grid + 600k GPU-advected particles (up to 1M). Pour at the top entrance, pressure drives flow through the correct path to exit. Dead ends fill and stagnate — the live stream *is* the solution.

## How to use
- **Pour / Pause** — toggle source at entrance
- **Click / drag** — splash extra dye/impulse anywhere
- **New Maze** — random perfect maze (DFS)
- Stats: particle count + fps

## What to try first
1. Watch the top pour fill the corridors — blue dye marks visited water.
2. Click inside a dead end to see it swirl and get flushed.
3. Hit New Maze a few times — narrow vs wide mazes show different flow regimes.

## Tech
- WebGL2 ping-pong fluids: advect → divergence → Jacobi pressure (18 iters) → project
- Walls as obstacle texture with Neumann BC
- Particles stored in 1024×~600 texture, updated by fragment shader sampling velocity field, rendered as GL_POINTS blended additive
- No CDN, no remote assets. Works offline.

## Unfinished
- WebGPU compute path not wired (WebGL2 only, still 60fps on RTX 4090)
- No explicit shortest-path overlay — the water *is* the solver
- Sound is simple filtered saw drone

## Build/Run
`./build` then `./run --port 3000`

Film: `/?film=1` auto-pours, auto-rotates mazes every 14s, auto sound.

