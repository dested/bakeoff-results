# ABYSSAL — Fluid Maze

A real-time GPU fluid maze solver and a 60-second short film, built with React, WebGL2 and the Web Audio API. Water is poured into the top of a procedurally generated maze; a shallow-water solver carries it through the corridors until it finds the exit. No runtime network access, no external assets.

## Quick start

```bash
./build                 # installs deps if needed, builds dist/ with Vite
./run --port 8123       # serves dist/ on http://127.0.0.1:8123/
```

Open:

- `http://127.0.0.1:8123/` — interactive maze
- `http://127.0.0.1:8123/?film=1` — the auto-playing 60-second film

Both default to the full-quality mode on a hardware GPU (800 × 450 solver grid, 2.6 M tracers, HDR render up to 2560 × 1600). Software renderers are detected and automatically drop to a reduced mode.

## Modes

### Interactive

A freshly generated maze starts pouring after a short stand-by. The left panel shows live progress, flow time and solver statistics; the right panel shows grid/tracer/render details.

| Input | Action |
| --- | --- |
| `Space` / **Pause pour** | Pause or resume the source |
| `R` / **Reset** | Empty the maze and restart the same level |
| `N` / **New maze** | Generate the next maze and palette |
| `M` or speaker buttons | Enable / mute the procedural soundscape |
| Click + drag on the maze | Pour a second, hand-aimed stream |
| **Next maze** (on completion) | Advance immediately; otherwise the maze auto-advances |

### Film (`?film=1`)

With `?film=1` the app runs as a deterministic, hands-off short film at 1920 × 1080:

- **0–4 s** — animated title intro (`TIDAL`)
- **4–23 s** — Level 01 · Tidal (seed 1171, 42 path cells)
- **25.7–27 s** — intermission card (`ABYSSAL` · *Pressure and electric blue*)
- **27–46 s** — Level 02 · Abyssal (seed 4093, 45 path cells)
- **50.8–59.6 s** — closing run cards, credits and fade to black

The film director watches live sensor progress and raises the source's flow boost when the current falls behind schedule, so both levels solve reliably inside the 60-second envelope. All UI chrome is hidden; only the film overlays, HUD and soundscape remain. Sound starts automatically when the browser permits autoplay; otherwise the first click/key press enables it.

## URL parameters

| Parameter | Default | Purpose |
| --- | --- | --- |
| `film=1` | off | Enable the 60-second film director and film UI |
| `quality=high\|low` | auto | Override GPU quality tier (software detectors force low unless `high` is given) |
| `test=1` | off | Small fast configuration for automated checks (0.3 solver scale, 256 × 160 particles, 0.32 render scale) |
| `simscale` | `1.0` / `0.5` / `0.3` | Solver resolution relative to 800 × 450 |
| `subr` | `1000` | Solver substeps per simulated second |
| `cw`, `ch`, `gap` | `44`, `42`, `1.0` | Maze cell width/height and corridor gap fraction |
| `g` | `6000` | Gravity |
| `dragq`, `dragl` | `0.008`, `0.02` | Quadratic / linear drag |
| `speed` | `400` | Velocity clamp |
| `srcrate`, `srcmax` | `400`, `50` | Source inflow rate and head limit |
| `drain` | `2.6` | Exit-basin drain rate |
| `wet`, `basinwin` | `0.30`, `0.18` | Path-wetting and basin completion thresholds |

## How it works

**Solver.** A 2D shallow-water system on a staggered grid, running entirely in WebGL2 fragment shaders with 32-bit float render targets (`RGBA32F`):

1. Second-order midpoint advection of face velocities, clamped for stability.
2. Semi-implicit gravity + drag forces with upwind dry-cell gating.
3. Conservative upwind flux update of water depth, plus source injection, manual pour, exit-basin drain and a global safety clamp.
4. Cell-centred velocity reconstruction for particles and visuals.

A 3 × 3 neighborhood SDF of the maze walls drives dry-cell masking; the grid is sized so the physical CFL number stays below 1 with `subr = 1000` across the full range of head heights. Substeps adapt to frame time (up to 34 per frame) so the flow stays stable even when the frame rate dips.

**Maze.** Each level is a 10 × 6 recursive-backtracker maze rasterized into a virtual 800 × 450 world, with an inlet chute at the top, an exit gap and a heated basin at the bottom. The generator stores the solution path as ordered grid coordinates; a tiny sensor pass samples water height and speed at each path cell and at the basin to compute progress and detect completion.

**Tracers.** Up to 2,621,440 particles (2048 × 1280 texture) live in GPU float textures. They are advected by the centred velocity field with a drag term, respawned when they leave the wet region and rendered as additive HDR points whose brightness and size respond to local water depth and speed. They give the flow its filament, caustic-like texture without any CPU readback.

**Rendering.** The scene pass draws the background wash, SDF-lit walls and floor, an analytic translucent water composite (depth-tinted body, caustic webs, flow lace, meniscus rims, warm exit melt) and win shock rings, all in HDR. Additive tracers are layered on top, followed by a two-stage bloom blur and an ACES-style tone-map composite with vignette and grain. The render surface is resolution-adaptive and caps at 2560 × 1600.

**Sound.** `SoundEngine` synthesises everything with Web Audio: three palette-keyed ambient pads (detuned oscillators, slow LFOs, generated convolution reverb), a filtered-noise water bed with pour on/off and pour hum, scheduled bubbles, progress chimes, a win arpeggio + sub boom + noise swell, and film cues with a master fade at the end of the film. Nothing is loaded from the network.

**Film director.** Film timing and seeds are constants (`FILM_TIMING`, `FILM_LEVELS`). The director sequences intro → flow 1 → hold → intermission → flow 2 → hold → outro → fade, and adjusts `boost` from measured progress so both solves land in their windows. The current calibration solves Level 01 in ~18.7 s and Level 02 in ~19.1 s at 60 fps-equivalent simulation time, with the outro at 50.8 s and blackout completed by ~59.6 s.

## Project layout

```
build, run, server.mjs        build script, launcher, tiny static file server
index.html, vite.config.js
src/main.jsx                  React entry
src/App.jsx                   interactive HUD, film overlays, audio/event wiring
src/styles.css                all layout, themes and film animations
src/engine/FluidEngine.js     WebGL2 solver, rendering pipeline, sensors, film logic
src/engine/shaders.js         all GLSL: solver passes, particles, scene, bloom, composite
src/engine/maze.js            maze generation, rasterization, SDF, level specs
src/engine/glUtil.js          Program / RenderTarget helpers
src/audio/SoundEngine.js      procedural Web Audio soundscape and cues
```

## Requirements

- A desktop browser with WebGL2 and `EXT_color_buffer_float` (recent Chrome, Edge, Firefox or Safari with hardware acceleration). `OES_texture_float_linear` and `EXT_float_blend` are used when present and have nearest-filter / non-blended fallbacks.
- A GPU for the intended experience. On software WebGL (llvmpipe/SwiftShader) the app still runs and is functional, but slowly; it automatically selects the reduced quality mode.
- Fonts are bundled locally via `@fontsource-variable` packages during `./build`; the built `dist/` is fully self-contained.
