# Headwater

A maze solver made of water. You pour, and millions of simulated water particles fall, splash, pool in the dead ends, climb back out of them under pressure and find the one way out. Nothing in the water knows the route. React for the interface, WebGPU for everything wet.

```
./build
./run --port 8080      # http://127.0.0.1:8080/
```

Needs a browser with WebGPU (current desktop Chrome or Edge). It makes no network requests once built.

## Try this first

1. Press **Space** (or *Open the tap*) and watch. The medium maze usually takes 25 to 40 seconds to solve, with 3 to 4 million particles in it by then.
2. When water reaches the exit, the tap switches to **red ink**. Ink only travels where water is moving, so it skips the flooded dead ends and runs down the route to the exit. It also colours any side halls that are still filling.
3. **Scroll** to zoom in until you can see single drops. Right-drag to move around.
4. Take the **Chisel** and cut a shortcut through a wall while the water is standing behind it.
5. Turn the sound on. The bubbles follow the water, and each newly flooded hall plays a note: its height is the pitch, its side is the speaker.

| Control | What it does |
|---|---|
| Hold left mouse | use the current tool |
| `1` `2` `3` `4` | pour, ink, stir, chisel |
| `Space` | tap on or off |
| `N` / `E` | new maze / empty this one |
| `P` `M` `H` | pause, mute, hide the interface |
| Scroll, right-drag, `0` | zoom, move, whole maze |

`?size=small|medium|large|huge&seed=42` opens a particular maze. `?film=1` plays the 60 second film: the tap opens itself and a camera follows the water. The water is the same simulation, only the camera and the tap are automated. The sound starts with it if the browser allows autoplay; otherwise it starts at your first click.

## How the water works

It is a hybrid particle and grid solver (FLIP/APIC), the method used for film water, in two dimensions and entirely in compute shaders. Each displayed frame runs three steps of 1/180 s:

1. **Sort** the particles by cell (counting sort, once per frame), so neighbours in space are neighbours in memory.
2. **Particles to grid** on a staggered grid, with fixed-point atomics.
3. **Pressure.** Find the pressure that makes the flow incompressible, with the free surface at zero pressure and the walls closed. Cells holding too many particles ask for a little expansion, which keeps the volume right over time.
4. **Grid to particles**, then move them along a second-order path and off the walls.

The pressure solve is the part that makes a maze hard. Pressure has to travel the full length of a winding corridor in every step, and ordinary iterative solvers move it one cell per sweep. Here the grid is laid out so that one maze cell is exactly 32 by 32 grid cells. Halving the grid five times therefore gives one unknown per maze cell without ever merging water across a wall, and at that level the maze is a tree, which is solved exactly by eliminating it from the leaves to the root. That multigrid cycle drives a conjugate gradient solver. Three iterations per step are enough.

The picture is drawn from the particles: every one of them lands in a pixel, and the light, shadow, foam and caustics are computed from the result.

| Maze | Halls | Grid | Particles when full |
|---|---|---|---|
| Small | 22 x 11 | 768 x 448 | 3.6 million |
| Medium | 30 x 15 | 1024 x 576 | 6.7 million |
| Large | 38 x 20 | 1280 x 736 | 8.4 million |
| Huge | 62 x 33 | 2048 x 1152 | 11.2 million |

A maze is normally solved before it is full, so expect about half of that at the moment the exit is found.

## Checks made

- **Volume.** Small maze, tap open for 4 seconds: 742 of 607,456 particles splash over the rim of the basin, which is open. From then on the count stays at exactly 606,714 for the ten seconds I watched, and the settled water fills 98% of the space it should.
- **Pressure.** Medium maze, 2.7 million particles, from a cold start: the remaining divergence falls from 0.039 to 0.0066 after the three iterations used, to 0.0002 after eight and to rounding error after about twelve.
- **Solving.** The first full run took 50 seconds in a maze picked to take 25, because bends slow the water and push it into side halls. Mazes are now picked with a small hydraulic model fitted to that run. Three medium mazes it put at 25 or 26 seconds took 25, 32 and 38. A small one it put at 16 was still unsolved at 24, where I stopped it. I have not run a large or huge maze to the end.
- **Cost.** GPU timers on an RTX 4090 that other jobs were using at the same time, for three fluid steps plus drawing. Medium maze with 4.4 to 4.5 million particles: about 5 ms per frame in the quietest readings, about 17 ms with the card fully loaded by the others. Huge maze, only measured on the loaded card: 12 to 20 ms, nearly all of it the pressure solve.
- **Controls.** All four tools, all four sizes, zoom, pan, pause, double speed, emptying, new mazes and resizing were run in the real page with no errors in the console. Half speed and the keys `1` to `3` were not.

## Unfinished, and limits

- **Frame rate in an ordinary desktop Chrome is untested.** The development machine only offered the graphics card through a translation layer that adds tens of milliseconds per frame, so the GPU timings above are real but the 60 frames per second are an expectation, not a measurement. If the card cannot keep up, one solver iteration is dropped, and after that the water runs in slow motion.
- The sound was checked with loudness meters and spectrograms, not by ear.
- Only water is simulated, not air. A closed pocket of air does not push back, so water can fill a dead end that a real sealed panel would keep dry. There is no surface tension.
- The simulation is two-dimensional. The depth you see is lighting.
- Walls cut with the chisel follow the grid, so slanted cuts are slightly stepped.
- There is no WebGL fallback: without WebGPU you get a message, not a maze.

## Layout

| Path | What it is |
|---|---|
| `src/engine/simShaders.ts` | all WGSL for the water |
| `src/engine/sim.ts` | buffers, passes, order of work |
| `src/engine/maze.ts` | maze generation, geometry, the coarse tree |
| `src/engine/renderShaders.ts`, `render.ts` | the picture |
| `src/engine/game.ts` | time, camera, tools, solving, the film |
| `src/audio/WaterAudio.ts` | all sound, synthesised at run time |
| `src/ui/` | React interface |
| `server.mjs` | the static server behind `./run` |
