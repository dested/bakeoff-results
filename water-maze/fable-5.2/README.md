# Labyrinth, poured

A maze carved into a slab of white ceramic. Pour water in at the top and it finds the way out by itself: it falls,
splashes, fills the dead ends, spills over edges and finally runs out at the bottom. The moment it does, the tap
switches to dyed water. Dead ends are nearly stagnant and the real route is not, so the dye runs down the corridors that
carry the flow and the solution draws itself (pockets right beside the route pick up some colour too). No path-finding
code is involved in any of that.

It is a real incompressible fluid simulation with millions of particles, running entirely on the GPU (WebGPU compute)
and drawn to one canvas. The shell is React and plain JavaScript.

    ./build                 # npm ci + vite build, needs the npm registry once
    ./run --port 8080       # serves http://127.0.0.1:8080/, no network needed afterwards

Needs a browser with WebGPU (desktop Chrome or Edge) and a proper graphics card. It was designed for an RTX 4090.

## What to try first

1. Press and hold anywhere in the cup at the top. Or press **Space** to open the tap and watch.
2. Keep it going until the water gets out, then watch the dye trace the route.
3. Press **D** to drop every wall at once. Press it again (or *Drain*) to open the floor and raise a new maze.
4. Choose **Walls** and click walls to open or close them while the water is running.

`/?film=1` plays the whole thing by itself, with sound: pour, solve, dye, collapse.

| Control | |
|---|---|
| Pour / Walls / Stir | `1` `2` `3`. Pour works inside the maze too. Stir drags the water with the pointer |
| Tap | `Space` |
| New maze | `N` |
| Drop walls, then drain | `D` |
| Clear water, pause, mute | `C`, `P`, `M` |
| Play itself | `A`, or in the settings panel |
| Settings panel | corridor width, particles per cell (4, 9, 16), speed, frame rate |

If you do nothing for five seconds the tap opens on its own. The sound starts with your first click, because browsers
do not allow it earlier.

## How it works

Everything is in `src/gpu`. One frame is up to three substeps of:

1. **Particles to grid** (`particles.wgsl`). APIC transfer with fixed-point atomics onto a staggered 1536 x 864 grid.
2. **Pressure** (`grid.wgsl`, `pcg.wgsl`, `coarse.wgsl`). An incompressible projection, solved globally every substep by
   conjugate gradients with a multigrid preconditioner. The trick that makes it fast here: corridors are a whole number
   of cells wide and walls sit on the borders of the multigrid blocks, so two corridors separated by a wall never get
   mixed, and the coarsest level has exactly one unknown per maze cell. At that level the pressure equation *is* the
   maze's graph. It is solved exactly with a sparse LDL^T factorisation that `coarse.js` compiles when a maze is made.
   A maze is a tree, so it takes about ten parallel rounds in a single workgroup. Four iterations per substep are enough.
3. **Grid to particles**. An APIC/FLIP blend, RK2 advection, and a walk along the path so nothing tunnels through walls.
   A density term in the pressure solve and a small local spreading step keep the volume honest.

Every few substeps the particles are counting-sorted, which keeps memory access coherent and removes drained ones.

The picture (`Renderer.js`, `splat.wgsl`, `shade.wgsl`) is made from the particles themselves. Each one lands on a pixel,
smeared along its velocity like motion blur. The result is smoothed into a water field, and a short ray march per pixel
goes through the carved relief and the water to the back plate, with shadows, refraction, caustics and foam. Colour shows
when a bit of water was poured. The sound (`src/audio/WaterAudio.js`) is synthesised live from measurements of the water.
Each maze cell plays a note when water first reaches it.

## Measured

On an RTX 4090 that other jobs were also using, at 1920 x 1080:

| GPU timestamps, 2.25 million particles, 1536 x 864 grid, 3 substeps per frame | ms |
|---|---|
| Particles to grid | 1.8 |
| Grid work (forces, operators, projection) | 1.0 |
| Pressure solve, three times four iterations | 4.3 |
| Grid to particles, collisions | 0.9 |
| Splatting, blurring and shading with 4 samples per pixel | 0.8 |
| **Whole frame** | **9.1 best tenth, 10 median** |

The pressure solver cuts the residual to 3 to 7 % per substep in typical flow (up to about 10 % in violent moments),
and settled water keeps its density: mean 1.00, standard deviation about 0.1. Solving a medium maze took 18 to 34 simulated
seconds and 2.3 to 3.2 million particles on the three mazes I timed. Narrow corridors take longer.

## Limits, honestly

- The simulation is two-dimensional. The depth you see is in the rendering.
- Air is empty space, not a second fluid: it never gets trapped, so no pocket can hold the water back with an air lock.
- There is no surface tension or viscosity. At this scale the water behaves like water in a panel a metre or so tall.
- Water that splashes out of the open top of the cup is gone.
- `WaterAudio.js` was levelled with loudness measurements and spectrograms. Nobody has judged it by ear yet.
- I could not watch it in an ordinary desktop Chrome. It was developed in a Chromium test rig on the same GPU that presents
  slowly (10 to 16 fps), so GPU times are measured but an uninterrupted 60 fps on screen is not. When frames come slowly, it
  first takes more substeps per frame to stay in real time, then gives up a solver iteration, then some resolution. If that
  is still not enough, the water runs slower than real time rather than misbehaving.
- There is no WebGL fallback. Without WebGPU the page says so.
