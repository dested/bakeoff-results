# WICKED FLUID

A GPU fluid solver that **solves a maze with water**.

Millions of droplets are poured from a header tank into a procedurally generated
maze. They splash, pool, dribble over ledges, run along the corridors and
finally spill out of the outfall grate at the bottom — the route is never
computed, it is *found* by the fluid.

Everything is generated at runtime: the maze, the textures, the water, the
sound. No assets are downloaded.

---

## Run it

```bash
./build            # npm install + vite build   (once)
./run --port 8080 # static server for dist/
```

Then open **http://127.0.0.1:8080/**.

| URL parameter | meaning |
| --- | --- |
| `?film=1` | 60 second self-playing film (camera, titles, end card) |
| `?particles=N` | droplet count (default 4194304 = 4.19M) |
| `?quality=low` | cheaper pressure solve + no DPR scaling (slow GPUs) |
| `?seed=N` | maze seed (default random) |
| `?turbo=N` | run N physics steps per frame (1..16) — dev only |

### Controls

* **click** anywhere in the maze — teleport tank water there as a burst
* **P** — reveal the solved route
* **R** — new random maze
* **C** — zoom in on the maze
* **Space** — pause

---

## How it works

### 1. The maze (`src/engine/maze.js`)

* 39 × 19 passage grid, 32 px passages on a 48 px pitch, carved by a
  weighted depth-first search that prefers to descend, then braided (16 %) so
  there are loops and alternate routes.
* The generator then searches for an entry column (the tank orifice) and an exit
  column (the outfall) whose connecting path **never climbs** — so the route is
  always downhill and the water can actually run it.
* The maze is rasterised into a solid mask (1 = wall) at 960 × 540 and an
  exact Euclidean distance transform (Felzenszwalb & Huttenlocher) produces a
  signed distance field with normals. The SDF is used for particle collision;
  a 480 × 270 downsample of the mask is used by the pressure solver.

### 2. The fluid (`src/engine/fluid.js`)

A staggered MAC grid incompressible solver plus Lagrangian droplets, entirely
on the GPU:

| pass | what it does |
| --- | --- |
| advect u/v | semi-Lagrangian advection of the velocity field, gravity added to v |
| curl + vorticity | vorticity confinement (additive blend) restores the small eddies |
| divergence | of the projected-in velocity field |
| pressure | 26 Jacobi iterations with solid-aware Neumann boundaries |
| project | subtract the pressure gradient |
| splat | 4.19M points splatted into a density texture |
| particles | FLIP blend (94 %), SDF wall collision, weak density push against overlaps |
| composite | density → normals, refraction, specular, foam, solved-route glow |

* **Grid**: 480 × 270 cells of 4 px, velocities in RGBA32F textures.
* **Particles**: 2048 × 2048 = 4 194 304 droplets in one RGBA32F texture
  (`x, y, vx, vy`). The update shader runs as a fragment shader over the
  particle texture (ping-pong), so no vertex buffers are needed.
* **FLIP**: particles carry their own velocity and add the grid delta
  (`v = mix(vGrid, vGrid + (vParticle - vGridPrev), 0.94)`), which keeps the
  small scale motion that a pure PIC solver smears away.
* **No-overlap push**: the splatted density is compared with a reference
  density `d0`; over-dense droplets are pushed down the density gradient.
  The push is deliberately weak (0.08, capped at 0.15 px/step) — a strong push
  squirts water out of the tank.
* **Mass loop**: droplets that leave the world are pumped back into the header
  tank through the return inlet, so the droplet count is constant and the
  header tank slowly empties. The film ends with the tank drained.

### 3. The film (`src/film.js`, `src/App.jsx`)

`?film=1` turns the app into a 60 second piece:

```
0.0s   title card fades up
1.0s   "WICKED FLUID / a million droplets solve the maze"
6.5s   title fades, the pour continues
19.0s  a droplet burst is triggered inside the maze
~28s   "ROUTE FOUND" when the water reaches the outfall
46.0s  a new maze is generated, the water starts over
57.0s  end card
60.0s  loop
```

The camera slowly pushes in and drifts downwards while the water front
descends. The solved route is drawn as a glowing poly-line over the maze.

### 4. The sound (`public/audio.html`)

A separate document with a Web Audio water engine: filtered noise for the
tank, a band-passed rushing layer whose gain follows the measured flow, splash
transients and a drain rumble. It is loaded in an iframe with
`allow="autoplay"` so it can start without a user gesture.

---

## Performance

The heavy work is one fragment shader pass over the 4.19M particle texture
plus the grid passes. On a mid-range GPU the default 4.19M droplets run at
60 fps; on a slow GPU use `?quality=low&particles=1048576`.

---

## Layout

```
build                 build script (npm install + vite build)
run                   run script (node server.mjs --port N)
server.mjs            tiny static file server
index.html
src/
  App.jsx             React HUD, main loop, probes, film wiring
  film.js             60 s timeline
  audio.js            bridge to the audio iframe
  engine/
    maze.js           maze generation, mask, SDF
    mazeart.js        2D artwork of the maze / tank / outfall
    fluid.js          the GPU fluid solver + renderer
    glutil.js         WebGL2 helpers
public/audio.html     procedural Web Audio engine
```
