# Ants carry a T

A real-time simulation, in the browser, of an ant colony carrying a rigid T-shaped load through a room split by two walls, each with one narrow slit. The load only fits through a slit turned the right way; no ant knows that. Each ant follows a few local rules, a weak scent gradient toward the nest is the only outside signal, and the turning, backing up, jamming and getting through are all emergent. There is no planner, no waypoint list and no scripted turn anywhere in the code — see [RULES.md](./RULES.md) for every rule, every input, and the ten-seed results.

## Run it

```
./build
./run --port 8000
```

Then open <http://127.0.0.1:8000/>. Needs only Node (no dependencies, no network at runtime: the fonts in `src/fonts/` are local). `./build` copies `src/` to `dist/`, syntax-checks every module, and `./run --port <n>` serves `dist/` on `127.0.0.1` until stopped.

### URL parameters

| Parameter | Meaning |
|---|---|
| `?seed=<n>` | Run seed `n` (default and film seed: 24). |
| `?speed=1\|4\|20\|max` (or a number 0.25–200) | Starting speed. `max` runs the seed as fast as possible while keeping the page responsive and stops when the load is through. |
| `?film=1` | Film mode: 1920×1080, 60 seconds, starts by itself, sound on, HUD panels drawn on the canvas, mouse/keyboard ignored. |

While running, `window.__ants` is kept up to date:

```js
{ seed: 24, time: 37.21, through: 1, done: false, ants: 28 }
```

`time` is simulated seconds, `through` is 0, 1 or 2 slits cleared, `done` is true once the whole load is past both walls. `/?seed=4&speed=max` produces exactly the same `time` as the headless runner (42.6 s, `through: 2`, `done: true`).

## What you are looking at

- The **T load** (amber wood) hauled by a crowd of ants across a top-down room. Wall A is vertical with a slit near the middle; wall B is horizontal with a slit right of centre. The warm glow at the bottom right is the nest and the scent source.
- **Ant colours**: amber = pulling (gripping and heaving), cyan = searching (walking the rim to a new grip spot, or roaming the floor), coral = backing off (stalled, deliberately pulling the other way for a moment). Each ant has a small arrow showing the direction it currently wants the load to go.
- A dotted coral ring around the load means the sim considers the load jammed (barely moving for ~1 s). Slits flash and turn gold when cleared.
- **Inside the crowd / Telemetry**: live counts of pulling, searching and backing-off ants, sim time, load speed, net pull, number of wall contacts, slit progress and a state chip. **Moments** logs stalls, recoveries and slit crossings.

## Controls

| Control | Action |
|---|---|
| Speed 1× / 4× / 20× / MAX | Real time, fast-forward, or as-fast-as-possible (stops at done). |
| Pause / Resume | Freeze/unfreeze the simulation. |
| Ants slider (4–72) | Grow or shrink the colony; new ants appear on free rim spots, extra ones wander off. |
| Click the floor | Drop in a new ant at that point; it walks up the scent until it finds the load. |
| Right-click / Shift-click an ant | Remove it. |
| Seed box + Enter, Restart, New seed | Run a chosen seed, restart the current one, or pick a random new one. |
| Analyze | X-ray layer: each ant's sensing circle and free-path rays, load/wall contacts (red), net force (green), load velocity (blue dashed), centre of mass and body axis. |
| Scent | Show/hide the scent field visualisation (visual only — ants always sense scent). |
| Sound | Mute/unmute the procedural soundscape. |
| Keys | `Space` pause, `R` restart, `N` new seed, `X` analyze, `S` scent view, `M` sound, `1`–`4` = 1×, 4×, 20×, MAX. |

The URL is kept in sync with the seed and (non-1×) speed so a run can be shared or reloaded.

## Try this first

1. **Open the default page** (seed 24, 28 ants, 1×). The colony hauls the T straight at wall A, jams below the slit (~7 s in), backs off, slides all the way down to the bottom-left corner, stalls again, climbs back up the wall, turns and threads slit 1 (~35 s), carries the load across the room, lines it up with wall B's slit and pushes through at ~48 s. The whole arc takes under a minute; 4× gets you there faster, 1× is the best way to see the hesitation.
2. **Turn on Analyze** (`X`): you can watch each ant's short free-path rays and pull arrows pointing in different directions while the load is stuck — nobody is steering the turn.
3. **Fast-forward**: click `20×` or `MAX`, or open `/?seed=4&speed=max` (a 42.6 s run that jams for 8 s, backs out and recovers). Compare its `window.__ants.time` with `node tools/headless.mjs --seeds 4`.
4. **Change the crowd**: drag Ants to 48 (noisier, more releasing) or down to 8 (slow, deliberate, still gets through). Click the floor next to the load to drop in an ant: it searches the patch of floor where you dropped it, and grips the load as soon as it senses the rim. Drop one far from the load and it will keep searching its patch instead (an ant cannot see the load from across the room). Right-click an ant to remove it.
5. **Other seeds worth watching**: 4 (jam 8.8–16.6 s, through at 42.6 s), 12 (through at 40.0 s), 6 (36.3 s), 1 (long stand-off at wall A, through at 51.2 s), 9 (hard: repeated jams, through at 87.0 s), 33 (79.8 s), 10 (32.4 s), 5 (clean and quick, 18.5 s).

## The film: `/?film=1`

Opened at 1920×1080, `?film=1` starts on its own on seed 24 at real speed with the soundscape on. It is the same simulation and renderer, with the interactive UI hidden and a cinema HUD drawn on the canvas: title and what the colours mean on the left; seed, clock, crowd counts, a T orientation dial, load speed/state, collective-pull dial, net force, wall contacts and a "MOMENTS" event log on the right. There are no slides, captions or pre-rendered assets.

Timeline (wall-clock seconds after opening; simulated time is 1.6 s ahead because of the prewarm):

| time | what happens |
|---|---|
| 0–7 s | Colony is already hauling the T toward wall A; 28 ants around the rim, arrows converge. |
| 7.3–9.1 s | **Jam** against wall A below the slit; loads stalls, coral backing-off arrows appear. |
| 9–19 s | Backs out, pivots and slides down along wall A toward the bottom-left corner. |
| 19.3–20.9 s | Re-groups in the corner (two short stalls). |
| 21–35 s | Returns up along wall A, pivots at the slit. |
| 35.0 s | **Slit 1 cleared** — chime, slit icon turns gold, load crosses into the second room. |
| 35–47 s | Hauls across the room and lines the T up with wall B's horizontal slit. |
| 48.4 s | **Through** — second chime and D-major bloom, "THE LOAD IS THROUGH", the load settles onto the nest. |
| 48.4–60 s | Colony keeps milling on the load at the nest; celebration holds to the end. |

Sound is synthesised with WebAudio (no audio files): an ambient D-minor pad, room air, foot-rustle that follows load motion, a low tension drone while jammed, chimes at each slit, step ticks, and the final chord.

**Autoplay note:** in a fresh Chromium profile with the default autoplay policy, sound is blocked until a user gesture, and no page can override that. The app tries `AudioContext.resume()` immediately and on early timers; with autoplay permitted (e.g. Chrome launched with `--autoplay-policy=no-user-gesture-required`, as recording setups do) the film starts with sound on its own — verified in headless Chromium with that flag (`AudioContext.state === "running"`). Without it the film is silent but otherwise identical; the interactive view shows a "click anywhere" hint when sound is blocked.

## How it works

- `src/sim.mjs` — the whole simulation: T geometry, walls, local scent, ray casts, the rigid-body integrator with exact rectangle-vs-wall collision (impulse + friction + positional separation), and the ant rules. Deterministic per seed; fixed step 1/240 s. Documented rule-by-rule in [RULES.md](./RULES.md).
- `src/render.mjs` — Canvas 2D renderer: cached background, floor, walls with slit trims, nest, scent wash/contours/motes, textured load with shadow and rim light, procedural ants (legs in tripod gait, antennae, mandibles), arrows, trails, jam ring, Analyze overlay, film HUD.
- `src/app.mjs` — boot, URL params, fixed-step loop with 1×/4×/20×/max pacing, UI wiring, mouse/keyboard, telemetry DOM, `window.__ants`.
- `src/audio.mjs` — procedural WebAudio engine.
- `src/index.html`, `src/style.css`, `src/fonts/` — interactive UI and bundled Ubuntu / Ubuntu Mono fonts.
- `tools/headless.mjs` — runs the same `Sim` in Node over seeds (`--seeds`, `--tmax`, `--ants`, `--trace`, `--set`).
- `build`, `run`, `server.mjs` — build script, launcher, tiny static file server (loopback only).

## What is unfinished / known limits

- **Sound autoplay** (above): on its own the film has sound only if the browser allows autoplay; a fresh default Chrome profile requires a click. Visuals and timing do not depend on it.
- **Seed long tail**: all 100 seeds tested at 28 ants get through within 240 s, but 5 of them need longer than 60 s (seed 9 at 87.0 s, seed 33 at 79.8 s, seed 65 at 78.0 s, seed 79 at 77.4 s, seed 56 at 60.4 s). A 60 s film cannot show those endings, so the film seed (24, done at 48.4 s) was chosen from a scan for a complete jam → back-off → recovery → both slits arc. See RULES.md for the full ten-seed table and the wider checks.
- **Hand-dropped ants**: they can only sense the load within ~1.3 m and wander a 2.6 m patch around the drop point, so an ant dropped far from the load (or on the other side of a wall) will not join the haul; drop it near the load. Ants added with the slider appear on the rim directly.
- **Ants and walls**: the load never penetrates a wall (residual overlap ≤ 0.05 mm in 30 seeds measured). Ants themselves are stylised: gripping and rim-walking ants sit on the load outline and are not collision-resolved against wall edges, so in a tight slit an ant body can slightly overlap a wall visually. Free-roaming ants are pushed out of wall rectangles, so they do not walk through walls.
- **Interactive layout** is designed for 1280×800 and up (1920×1080 is the showcase, and what the film uses). At 1100×760 nothing overlaps or scrolls, but the room gets small and a few control rows wrap; it is not a phone/touch layout, and there are no touch gestures.
- **Browser coverage**: developed and verified in Playwright's bundled Chromium (headless, software rendering). Headed Chrome/Firefox/Safari were not tested here (no X server was available in this environment). The sim kept real time even at ~10–16 fps software rendering after the frame-delta handling was fixed; on a normal GPU at 60 fps it is comfortably real time.
- **Simulation depth**: 2D top-down; ants are point agents with no ant–ant collision; they never stop pulling entirely (hesitation comes from opposing pull biases, backing off and letting go); the scent is a static exponential field centred on the nest, not deposited by ants.
- **No persistence or export**: the URL stores only seed and speed; there is no saved state, replay file or video export.
- The `Scent` toggle only shows/hides the scent visualisation; it does not turn the scent off for the ants.

## Reproducing the checks

```
./build
node tools/headless.mjs                              # seeds 1–10, 28 ants, 240 s limit
node tools/headless.mjs --seeds 1,2,3 --tmax 240 --trace 2
node tools/headless.mjs --seeds 1,2,3 --ants 48
```
