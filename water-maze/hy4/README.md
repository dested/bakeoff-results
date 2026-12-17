# HYDROLAB — a fluid-based maze solver

Pour water into the top of a labyrinth and watch **millions of water particles** solve it.
The maze has exactly one route from the inlet to the outlet. Water does not know the
route: it falls under gravity, presses into dead ends, backs up, and flows on down
the open corridor until it reaches the drain. A GPU particle fluid does the solving.

Open `http://127.0.0.1:<port>/` after `./run --port <port>`, or
`http://127.0.0.1:<port>/?film=1` for the self-running 60-second film (sound included,
starts by itself, no clicks needed).

## What it actually is

* **2,097,152 particles** simulated every frame on the GPU with WebGL2. No CPU particle
  loop, no spatial hash on the CPU, no CDN, no remote assets.
* Each frame:
  1. all particles are splatted (additive, `RGBA16F`) into a 512×288 **density /
     momentum / near-density grid**;
  2. a **transform-feedback** pass advances every particle using a double-density
     relaxation style pressure force (`-k∇ρ - k_near∇ρ_near`), surface cohesion,
     grid-averaged viscosity, gravity, a **signed-distance-field wall collision**, and
     recycling at the drain;
  3. the updated particles are splatted into a coverage buffer; the composite shader
     reconstructs a water surface (gradient normals, Beer–Lambert depth tint,
     refraction of the maze behind it, specular, Fresnel, foam, caustics);
  4. bloom, chromatic aberration, film grain, tone mapping.
* The maze is a perfect maze (a spanning tree over the room grid), generated as a
  **gravity maze**: every corridor from the inlet to the outlet is monotone downhill,
  with dead ends branching upward. That makes hydrostatic flooding a genuine solver
  rather than a scripted path. Walls are a CPU-computed signed distance field (two
  squared-distance transforms) uploaded as an `RGBA8` texture; a second texture holds
  the solution polyline's proximity and arc-length parameter so the found path can
  glow as the water front reaches it.
* A 1×1 GPU sensor reads a 28-checkpoint density profile back each third frame; it
  drives the progress bar, the path reveal, the "PATH FOUND" chime and the film's
  cut to a fresh maze.
* **Procedural WebAudio**: filtered noise ambience, drone, random droplets, splash and
  a five-note chime on solve. No audio files.
* **Adaptive quality**: allocated particle count ramps up/down from measured frame
  time, so weaker GPUs stay smooth. `?scale=0.25` runs the same continuum fluid with
  coarser blobs and lower-resolution buffers (useful on software WebGL).

## Controls

| | |
|---|---|
| Click / drag | pour water anywhere |
| `R` or NEW MAZE | regenerate the maze |
| RESET POUR | empty and start pouring again |
| `Space` / PAUSE | pause |
| `?film=1` | autoplay film; `?p=N` fixed particle count, `?rate=N` pour rate, `?seed=N`, `?scale=S` |

## Try this first

`?film=1`: the maze draws itself on, the inlet opens, water snakes down the one
open route, the path lights up gold when the front reaches the outlet, and a new maze
begins. In interactive mode, click near the top of the maze to add a second faucet
and watch the two flows meet.

## Unfinished / honest caveats

* The fluid is a **position/density-gradient particle approximation**, not a
  divergence-free Navier–Stokes or true SPH/PBF solver. Free surfaces are slightly
  compressible and can look foamy; hydrostatic head over very tall columns is weaker
  than real water. This is why the generated mazes are monotone-downhill.
* Water that leaves the drain is recirculated to the inlet (a closed pump loop), so
  the stream is continuous rather than a finite bucket being emptied.
* The film's gravity/inflow ramp rises over time to guarantee the flood reaches the
  outlet inside 60 seconds; it is a "turn up the tap" assist, not a change to the
  maze or a scripted path.
* Only WebGL2 is implemented; WebGPU is available on the target machine but unused.
* On software WebGL (no GPU) millions of particles are slow — use `?scale=0.25&p=131072`.
* No captions or overlays are added to the film; the on-screen HUD is part of the app.

## Build / run

```
./build                 # npm/bun install + vite build -> dist/
./run --port 8123       # static server, no internet needed afterwards
```
