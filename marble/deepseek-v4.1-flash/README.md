# Zellige — An Endless Marble

A small, finished endless runner played as a glazed ceramic marble hopping down a causeway of
hand-painted zellige tile, laid over a moving sea of caustic light. Steer with one pointer, your
mouse, or the arrow keys. Every world is generated from a seed, every sound is synthesised in the
browser, and the whole thing builds to a single static folder.

## Run it

```bash
./run --port 8080
# open http://127.0.0.1:8080/
```

The prebuilt site in `dist/` is what gets served. To rebuild from source:

```bash
./build          # bundles src/ with esbuild, copies HTML/CSS/fonts into dist/
```

`./build` runs `npm install` automatically if `node_modules/` is missing (needs network once);
Node 18+ is required. No network is needed at runtime.

## How to play

- **Mouse**: move left/right over the playfield. The marble eases toward your pointer.
- **Touch**: press and drag anywhere. Your finger position maps to a lane with a small edge margin.
- **Keyboard**: `←`/`→` or `A`/`D`. `Space` / `Enter` restarts when caught.
- **M**: mute/unmute.
- The first run opens with a short title card. The simulation waits for it to finish, or for your
  first tap/key, so you never lose a marble before you can see it.
- **Bounces** is your score: one per row reached. Golden **pearls** sit along the route and add to
  your pearl count. Your best score survives reloads in `localStorage` (`zellige.best.v1`).

### URL parameters

| Parameter | Meaning |
| --- | --- |
| `?seed=12345` | Pin the world. Retries replay the same causeway. A numeric seed is used as-is; any other string is hashed into a seed. |
| `?film=1` | Attract mode. The built-in bot plays the fixed film seed (`20260617`) hands-off, with the hint and best-score UI hidden. Autoplay audio is attempted; the run restarts on death. `?seed=` in film mode overrides the film seed. |
| `?quality=high` / `?quality=low` | Force a render profile. With no parameter, software renderers (SwiftShader, llvmpipe, softpipe) select **low**; hardware GPUs select **high**. |

Without `?seed=`, each new start gets a fresh random world and each retry gets another one.

## The world

- **Eight material themes**, each with its own sky, fog, lights, water palette, tile glaze, hazard
  trim, ambient particle mode and low-poly scenery kit: The Courtyard, The Bazaar, The Cistern, The
  Orchard, The Moonlit Souk, The Jade Lagoon, Rose Granite, Saffron Storm.
- The first five always arrive in order. From act five onward the order is a seeded shuffle.
- An **act** is 36 rows — 18 seconds at 120 BPM (one bounce per beat, 0.5 s). Themes cross-fade over
  the three rows around each boundary.
- Tile tops and marble skins are drawn procedurally to canvases at load time; there are no image
  assets in the project.
- Scenery islands, arches, domes, palms, lanterns, stalls, ruins and drifting boats are generated
  along the route and re-cycled as you travel.

### Fairness and the bot

The generator (`src/sim.js`, `WorldGen`) lays down a guaranteed **route spine** with at most a
one-lane lateral step between adjacent rows. Lanes the route leaves are either open, a gap, or a
hazard. Three hazard kinds exist: **thorn urchins** (static), **sweepers** (oscillate side to
side in their lane), and **lanterns** (a swaying variant that appears from act three onward),
alongside plain gaps in the causeway. Pearls are placed on reachable tiles along or beside the
route.

`Bot` plans over the next 14 rows with a small dynamic program and sends steering through the same
analog `controlSteer`/acceleration/velocity limits a human uses (`MAX_X`, `VMAX`, `ACCEL`); it gets
no teleporting or knowledge the player does not have. `solve(seed, bounces)` runs the real
`Simulation` + `Bot` at fixed `DT = 1/120`, completely synchronously and without any DOM or WebGL.

### Fair-play solver API

```js
// in the page console or any automation
window.__marble.solve(seed, bounces)
// -> { survived: true, bounces: 300, reason: '' }
```

- `seed` may be a number or string; it is normalised exactly like the UI seed.
- `bounces` defaults to `300`. The bot runs until it reaches that many bounces or dies.
- `reason` is `''` on success, otherwise `'gap'` (fell through), `'hazard'` (hit an urchin,
  sweeper or lantern), or `'timeout'` if the step guard were ever reached.
- The call is deterministic for a given `(seed, bounces)` and does not touch the renderer. It is
  exposed as soon as the script boots — even if WebGL2 cannot be created — so it still works in a
  browser with 3D disabled.
- `solve` is verified by `tools/test-solver.mjs`: 100/100 seeds survive 300 bounces, and a 1000-bounce
  check also passes.

Other read-only `window.__marble` fields used by the QA scripts: `seed`, `state`, `bounces`, `best`,
`audioState`, `quality`, `gpu`, `fps`, `frames`, `simTime`, `skyDbg`, `renderInfo`, `dbg`, `renderer`.

## Rendering and performance

- Three.js (WebGL2), custom GLSL for the sky gradient/sun/clouds/stars and for the water (layered
  noise caustics, shimmer streaks, distance and view-angle fade, compressed specular highlights).
- **High** profile: antialiasing, shadow map, `MeshPhysicalMaterial` marble and tiles, full scenery
  density, device pixel ratio up to 2×.
- **Low** profile (automatic on software GL): no MSAA/shadows, `MeshStandardMaterial`, lower marble
  tessellation, pixel ratio `min(dpr, 1) × 0.74`, sparser scenery and far islands, fewer generated
  rows ahead. The HUD, title and death flows are identical.
- Static world geometry is baked with `mergeGeometries` per material (`bakeGroup`), taking draw
  calls from roughly 1,470 to ~530 in high quality and ~330 in low.
- The game loop uses a fixed 120 Hz simulation with catch-up (up to 60 steps per frame), so a slow
  first frame or a 10 fps software rasteriser still keeps game time real-time. `visibilitychange`
  resets the clock so a backgrounded tab does not fast-forward.
- The camera adapts between a low tracking shot in landscape and a higher, wider portrait view for
  phones. The title screen, hint, act card and death card reflow down to a 390 × 844 viewport.

## Audio

Everything is synthesised with WebAudio in `src/audio.js`: a small generative score rotating through
modal scales (dorian, mixolydian, aeolian, lydian) and chord progressions per theme, with kick,
bass, arpeggio, clap and strum events tied to the 0.5 s bounce beat, plus tile-landing plips, pearl
chimes, near-miss swishes, hazard buzzes and a death sigh. Audio starts on the first gesture (or is attempted in film mode with an autoplay policy that
allows it). No sample files are included.

## Source map

```
index.html            page shell and HUD/death DOM
style.css             layout, title/death/act animations, responsive rules
src/sim.js            deterministic simulation, world generator, DP bot, solve()
src/themes.js         eight theme palettes/env kits and seeded act ordering
src/textures.js       procedural canvas atlases: tile tops, marble skins, particles, env
src/renderer.js       Three.js scene, shaders, geometry bake, scenery, camera, quality profiles
src/audio.js          WebAudio score + SFX
src/main.js           boot, intro hold, input, game state machine, film mode, HUD glue
scripts/build.mjs     esbuild bundle + static copy into dist/
scripts/serve.mjs     static server used by ./run (supports --port / -p / N)
build, run            executable wrappers
tools/                solver/probe/playtest/filmtest/perf/screenshot scripts
```

## QA scripts

These are development tools, not part of the served site. They expect `playwright-core` and the
local Chromium build used during development, plus an X display for llvmpipe (`Xvfb :61`); skip them
if that setup is not present.

```bash
node tools/test-solver.mjs                 # pure Node solver checks
node tools/playtest.mjs                    # real pointer input, death, fixed/non-fixed retry, in-page solver
node tools/filmtest.mjs                    # 60 s attract-mode run at 1920×1080, screenshots + log
GLMODE=llvm node tools/shot.mjs 'http://127.0.0.1:8123/?film=1' 5000 /tmp/shot.png 1920 1080
```

## Notes and constraints

- WebGL2 is required to play. If context creation fails, the page shows a short notice and
  `window.__marble.solve` is still available.
- The project ships no `node_modules/`: `dist/` is self-contained. All visuals are procedural; the
  only binary assets are the three bundled OFL variable fonts (Fraunces and Outfit via
  `@fontsource-variable`).
- Built with Three.js (MIT), Fraunces and Outfit (SIL Open Font License).
