# Ants carry a T through two slits

A browser simulation of the Weizmann Institute ant experiment: a crowd of ants must cooperatively manoeuvre a rigid T-shaped load through two walls, each with a single narrow slit. The load only fits if it is turned the right way, backed up, and turned again — and no single ant knows the plan.

Open it, watch the crowd. You will see hesitation, jams, and recoveries as the ants figure it out collectively.

## Files

| Path | Purpose |
|------|---------|
| `build` | Executable. Validates the static site (no compile step; vanilla HTML/JS/CSS, zero dependencies). |
| `run` | Executable. `./run --port <n>` serves the app on `http://127.0.0.1:<n>/` using Python's HTTP server. |
| `index.html` | The page: canvas simulation, controls, HUD. |
| `sim.js` | The simulation: rigid-body load, local-rule ants, scent field, walls with slits. |
| `README.md` | This file. |
| `RULES.md` | Every ant rule and input, plus ten-seed results. |

No CDNs, no remote fonts, no remote images, no external dependencies. Everything is self-contained.

## How to use

```
./build          # once, from a clean checkout
./run --port 8765
# open http://127.0.0.1:8765/
```

The simulation starts on its own with a colony already at work, the load, both walls, and the crowd visible.

## What to try first

1. **Watch it run.** The ants pull the T toward the scent (strongest toward the nest, upper right). See the load jam against the first wall, ants back off and re-grip, the load pivot, and eventually slip through the slit — then head for the second, higher slit.
2. **Change the ant count.** Drag the "Ants" slider (live) or click `+ drop ant` / `- remove ant`. More ants pull harder; fewer ants hesitate and jam more.
3. **Drop/remove ants with the mouse.** Click on the canvas to drop a new ant at the cursor; click on an ant to remove it.
4. **Change speed.** 1× (real time), 5×, 20×, or `max` (run as fast as possible).
5. **New seed.** Click "new seed" to reseed and restart with a fresh crowd and load. Some seeds get through both slits quickly; others hesitate for a long time; a few never make it.
6. **Query parameters.** `/?seed=7&speed=max` runs seed 7 as fast as possible. `/?film=1` starts a 1920×1080 film-mode demo that runs by itself (with auto-reseeding between attempts).
7. **Inspect the state.** Open the browser console and read `window.__ants` — `{ seed, time, through, done }` (simulated seconds, slits cleared 0/1/2, done when both slits are cleared).

## What the ants see

Each ant reads only local information: the local scent direction/strength, contact with the load at its grip point, the load's motion at that point, and nearby walls within a few body lengths. No ant knows the load's overall position or angle, the map, the exit location, or any computed path. There is no planner, no waypoints, no scripted turn, and no unsticking nudge. See `RULES.md` for the full rule set and ten-seed results.

## What is unfinished

* Audio: a soft ambient drone and contact/slit tones are generated with the Web Audio API. Browsers may block audio autoplay until the user interacts (normal mode); in film mode audio starts on load but can still be suppressed by the browser's autoplay policy. The simulation runs fine either way.
* The simulation is stochastic: with the default crowd, roughly most seeds get both slits through, but some seeds jam permanently at the first slit. That is the point — there is no planner guaranteeing success.

## Requirements

Desktop Chrome, WebGL2 or WebGPU available (the renderer is Canvas 2D, so it runs anywhere). No network needed after `./build`.
