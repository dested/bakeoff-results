# Maze//Flow

Millions of GPU water particles pour into a perfect maze and naturally find the
single path out. React + WebGL2, no runtime dependencies, no network at runtime.

## What it is

Water is simulated on the GPU in two coupled layers:

1. **Stable-fluids solver** on a ~480x270 grid (semi-Lagrangian advection of
   velocity + water amount, pressure projection with Jacobi iterations, no-flux
   wall boundaries). The maze walls are rasterized into a collision mask, so the
   flow is incompressible, pools in dead ends, and is pressure-driven through
   the unique corridor of the maze to the drain.
2. **3,000,000 particles** advected through that velocity field every substep via
   transform feedback, colliding with the walls axis-separately, and respawning
   at the top spout when they drain out the bottom. They are rendered as
   screen-space fluid splats (thickness buffer -> normals -> refraction,
   lighting, fresnel, foam), so the particle cloud *is* the visible water.

A solve is detected on the GPU by accumulating (additive blend into a 1x1
buffer) how many particles are currently in the drain strip; when enough water
is visibly pouring out, the maze counts as solved (flash + chime + next maze).

## Run

```sh
./build          # npm install (if needed) + bundle src/ -> dist/ with esbuild
./run --port 8000
# open http://127.0.0.1:8000/
```

## Use

- Water pours automatically from the top spout. Click / drag anywhere to pour
  a jet there instead.
- NEW MAZE: new random perfect maze. PAUSE: freeze the sim.
- Particle count (1M-4M) and render quality selectors in the top right.
- URL params: `?film=1` self-playing film mode (used for the recording),
  `?particles=N`, `?maze=COLSxROWS`, `?seed=N`, `?quality=1|0.5|0.35`,
  `?debug=1` (flow/solve readout), `?warp=N` / `?norender=1` (test helpers).

## Film mode

`http://127.0.0.1:<n>/?film=1` starts by itself: title card, then it pours and
solves a sequence of mazes (SOLVED flash + chime), cycling automatically.
Sound is 100% procedural WebAudio (filtered brown-noise water whose gain and
cutoff follow the drain flow, a soft pad, a chime on solve). If the browser's
autoplay policy blocks the AudioContext, it keeps retrying and also unlocks on
first input.

## Performance notes

Everything heavy is on the GPU: the grid passes are tiny fullscreen draws, the
particle advection is a single transform-feedback draw per substep, and the
splat is a single gl.POINTS draw of 3M vertices into a half-resolution float
buffer. Sim textures use RGBA16F because half-float is always linearly
filterable (RGBA32F needs OES_texture_float_linear). Velocity is clamped
(150 cells/s) so a particle can never tunnel through a wall in one substep.

## Unfinished / known limits

- Particles are tracers of the grid velocity field (hybrid grid + particles),
  not a full SPH particle-particle sim; at this scale that is what keeps it both
  stable and fast, but individual particle-particle splashing is approximated by
  the grid + jitter + foam.
- Solve detection reads back a 1x1 counter every 12 frames (a small sync stall,
  invisible at this scale).
- On machines without WebGL2 the page shows an error instead of falling back.
