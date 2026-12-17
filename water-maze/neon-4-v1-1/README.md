# AQUA LABYRINTH — Million-Particle Fluid Maze Solver

A real-time **React + JavaScript + WebGPU** (with WebGL2 fallback) hydraulic fluid maze solver simulating **up to 4,194,304 live water particles** (2,621,440 default on hardware WebGPU) using a hybrid **MAC-grid FLIP + 3-Level Geometric Multigrid Poisson solver** and optical Beer-Lambert screen-space liquid rendering.

No BFS, A*, or pathfinding cheat guides the water: fluid explores every chamber, cascades down vertical shafts, fills dead ends, climbs multi-story inverted U-bends strictly via **Pascal's law & hydrostatic pressure**, and naturally isolates the true solution channel as a roaring high-velocity river while stagnant dead-end branches calm into deep sapphire pools.

---

## Build & Run

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in desktop Chrome (or `http://127.0.0.1:8080/?film=1` for the autonomous 60-second audiovisual showcase). Everything runs 100% offline with zero remote fonts, images, or CDN dependencies.

---

## What to Try First

1. **Watch Pascal's Law Solve the Default Hydro-Labyrinth**: Water pours from the top spillway, cascades down shafts, fills dead ends, builds hydrostatic pressure, climbs vertical U-bend siphons, and bursts out the bottom exit spillway with a harmonic water-bowl chime.
2. **Launch a Fluorescein Tracer Pulse (`T` or "Tracer Pulse")**: After breakthrough, inject a wave of luminous emerald-cyan tracer dye into the inlet. Watch the dye ride the live Navier-Stokes velocity field exclusively along the solved path from top to bottom, bypassing every calm stagnant dead end.
3. **Carve a Live Shortcut (`3` or Right-Click Drag)**: Slice through a maze wall separating two distant corridors. Millions of water particles instantly re-solve the new hydraulic topology in real time—draining the old detour and surging straight through your breach.
4. **Build a Dam (`4`)**: Block the current solution path and watch pressure back up, climb alternate U-bends, and find another way out.
5. **Inspect the Physics (`V` cycles view modes)**:
   - **Crystal Water**: Refractive Beer-Lambert depth absorption, Fresnel specular glints, animated underwater caustics, and aerated whitewater foam.
   - **Bioluminescent Dye**: High-contrast dark-tank fluorescein visualization emphasizing active currents vs. stagnant dead-end pools.
   - **Hydrostatic Pressure**: Real-time Multigrid Poisson pressure heatmap with animated velocity-aligned streamlines showing hydrostatic head driving U-bends.
   - **Raw Particle Cloud**: Unsmoothed multi-million particle velocity inspector showing every discrete simulated droplet.
6. **Try Other Architectures & Modes**:
   - Switch to **Braided Aqueduct (25 × 13)** to watch water split and race competing parallel routes (the shortest, lowest-resistance path wins first).
   - Switch to **Cathedral Siphon (15 × 8)** to see water plunge 7 stories and climb an inverted 7-story siphon.
   - Switch to **Micro-Megamaze (41 × 21, 861 rooms)** and bump the particle tier to **4.0M** on an RTX 4090.
   - Toggle **0G Pressurized** (or drag the **Gravity Tilt** slider `-45°..+45°`), or toggle **Verify BFS (`B`)** to confirm pure fluid physics matches the graph-theoretic shortest path.

---

## Controls & Shortcuts

| Control | Action |
|---|---|
| **Left-Click Drag** | Active tool (`Pour Jet`, `Dye Jet`, `Carve Wall`, `Build Dam`) |
| **Right-Click Drag** | Quick-carve wall (available from any tool) |
| **`1` / `2` / `3` / `4`** | Switch interactive brush tool |
| **`Space`** | Open / close top inlet spillway spout |
| **`T`** | Inject Fluorescein Tracer Dye pulse into inlet |
| **`V`** | Cycle optical render modes |
| **`N`** | Generate a new seeded maze of the current preset |
| **`R`** | Drain tank and restart fluid |
| **`P`** | Pause / resume simulation (views & wall tools remain live) |
| **`B`** | Toggle optional BFS shortest-path verification overlay |
| **`M`** | Mute / unmute procedural hydro-acoustic Web Audio |
| **`H`** | Hide / show bottom control dock |

---

## Architecture Highlights

- **Wicked-Efficient Million-Particle GPU FLIP (`src/sim/shaders/simShaders.js`, `src/sim/webgpuEngine.js`)**:
  - Structure-of-Arrays (SoA) particle layout using only **24 bytes/particle** (`vec4<f32>` pos/vel + `vec2<u32>` packed `f16×4` dye/foam/age/smoothSpeed = 62.9 MB VRAM for 2.62M particles, 100.6 MB for 4.19M particles).
  - Interleaved fixed-point atomic P2G velocity & weight accumulators on a staggered **512 × 288** square-cell MAC grid (single cache line per face).
  - **Warm-Started 3-Level Geometric Multigrid Poisson Solver** (`512×288 → 256×144 → 128×72`) with conservative solid coarsening (zero cross-wall pressure bleeding on all 4-cell-aligned maze walls), zero-divergence checkerboard Red-Black Gauss-Seidel/SOR with pre-baked immutable uniform bind groups, single-cell vacuum pinhole closure, and volume-preserving drift stabilization.
  - **Exact 2D Euclidean Wall SDF (`src/sim/maze.js`)**: Computed via linear-time Felzenszwalb-Huttenlocher distance transform for swept sub-stepped wall collision (zero wall tunneling at 320 cells/s) and 3D chamfered architectural slate rendering with soft cast drop shadows.
- **Screen-Space Optical Water Renderer (`src/sim/shaders/renderShaders.js`)**:
  - Hardware-rasterized additive splatting of all active particles into `rgba16float` (`1280×720`), separable curvature smoothing, and native-resolution Beer-Lambert refraction, dual-light Blinn-Phong + Fresnel reflections, underwater caustics, whitewater foam, and micro-droplet glints.
- **Procedural Hydro-Acoustic Web Audio (`src/audio/hydroAudio.js`)**:
  - Real-time synthesis driven by async GPU telemetry (live particle count, average velocity, splash aeration, exit discharge rate): submerged conduit rumble, modulated waterfall hiss, stochastic **Minnaert resonant water-bubble chirps**, synthesized stone-tank convolution reverb, and harmonic breakthrough chimes.
- **WebGL2 Fallback (`src/sim/webgl2Engine.js`)**:
  - Automatic ping-pong float-texture FLIP fallback (262K particles) if WebGPU is unavailable.

---

## Known Limitations & What Is Unfinished

- **Air Pockets Are Venting (Single-Phase Free-Surface Liquid)**: Like standard FLIP/APIC free-surface simulations, empty cells represent vented atmospheric pressure (`p = 0`) rather than compressible trapped air bubbles. In a real completely sealed airtight acrylic slab, dead-end upward chambers would trap compressed air pockets; here the front/back face is modeled as vented so water can flood dead ends cleanly.
- **41 × 21 Micro-Megamaze Multigrid Wall Limit**: All built-in maze walls are 4-cell aligned and 100% resolved on Level 2 (`128×72`), and user-drawn brush walls are conservatively coarsened so pressure never leaks across them; however, very thin user-drawn corridors (< 4 cells wide) rely primarily on fine-level smoothing rather than coarse-level acceleration, which can slightly soften incompressibility inside tiny hand-drawn pinholes.
- **WebGL2 Fallback Feature Parity**: The automatic WebGL2 fallback uses a 256 × 144 grid with 262K particles and Jacobi pressure iterations rather than 3-level Multigrid, and does not read back exact exit breakthrough telemetry per frame (intended strictly as a graceful fallback when WebGPU is absent; desktop Chrome on RTX 4090 always runs the full WebGPU compute engine).
- **Local Testing Environment Note**: Local automated tests ran on software SwiftShader Vulkan (`WebGPU·SW`) for shader validation and visual capture, paired with an exact 1:1 C mirror of the `512 × 288` WGSL compute solver to validate full 20-second multi-maze breakthrough dynamics at full frame rates; real RTX 4090 hardware frame times (~4–6 ms at 2.62M–4.19M particles) are analytically derived from memory bandwidth and dispatch counts rather than benchmarked directly on the RTX 4090 hardware.
