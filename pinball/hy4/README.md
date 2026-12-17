# NEON PINBALL LAB

A 2D pinball machine built with **React + Tailwind CSS + Canvas 2D + TypeScript**, driven entirely by **JSON table configs** and a **deterministic, fixed-step physics engine**. No external assets: all graphics are drawn on the canvas and all sound is synthesized live with WebAudio. Works fully offline after `./build`.

Three tables ship in `src/tables/`: **NEON VOID** (classic 3-bumper layout), **GRAVITY WELL** (radial force wells / orbits), **CIRCUIT LATTICE** (post forest, teleports, kicker). You can add more by asking me for one — a new table is one JSON file plus one line in `src/engine/catalog.ts` — or by editing JSON in the app.

## Build / run

```sh
./build                 # npm install (if needed) + tsc --noEmit + vite build -> dist/
./run --port 8123       # serves http://127.0.0.1:8123/ and stays running
```

`build` needs internet only for npm registries. `run` is a small dependency-free Node static server over `dist/`; no CDNs, fonts, images or network calls at runtime.

Open:

- `http://127.0.0.1:<port>/` — play it
- `http://127.0.0.1:<port>/?film=1` — the film: full 1920x1080 cabinet, self-starting sound, a predictive "good player" AI plays real games, cycling through the tables when a game ends
- `?table=gravity_well&seed=777` — choose a table and seed directly

## What to try first

1. Hit **`AUTOPLAY ON`** (or `P`) and watch the ball get aimed with timed flipper hits; the multipliers and combo counter climb on the left, live telemetry on the right shows `escaped: 0`.
2. Use **← / A** and **→ / D** to flip, **SPACE / R** for a new game from the seed box, **M** to mute.
3. Switch tables in the left panel — the whole theme, geometry and physics change.
4. On the right, **OPEN EDITOR** → change a bumper's `boost`, a wall's `points`, the `gravity`, add a `zones` entry → **APPLY & SAVE AS CUSTOM TABLE**. It saves to `localStorage`, appears in the table list immediately and is playable/testable. (RESET restores the current table's JSON.)
5. In the console: `window.__pinball.play(42, 3)` twice, then `window.__pinball.newGame(42)`.

## Configurable table format

`src/engine/types.ts` is the schema; `src/engine/catalog.ts` normalizes partial configs with defaults. Minimum table:

```json
{
  "id": "my_table",
  "name": "MY TABLE",
  "launch": { "x": 564, "y": 950, "angle": -90, "minPower": 1700, "maxPower": 1950 },
  "flippers": [
    { "side": "left",  "x": 185, "y": 890, "length": 100, "restAngle": 28,  "activeAngle": -28, "speed": 1150 },
    { "side": "right", "x": 415, "y": 890, "length": 100, "restAngle": 152, "activeAngle": 208, "speed": 1150 }
  ]
}
```

Everything else is optional and defaults are filled in. Fields:

| group | fields |
|---|---|
| root | `width` `height` (600x1000 default), `gravity`, `ballRadius`, `drag`, `maxSpeed`, `balls`, `subtitle`, `notes`, `author`, `drainY`, `launch`, `theme` |
| `theme` | `bg`, `bg2`, `wall`, `accent`, `accent2`, `hot`, `text`, `glow`, `pattern` (`grid`/`stars`/`rings`/`hex`) |
| `walls[]` | `points: [[x,y],...]` polyline, `radius` (capsule thickness), `restitution`, `friction`, `kind` (`wall`/`sling`/`oneway`/`guide`/`bumper`), `boost`, `score`, `color`, `glow` |
| `bumpers[]` | `x`, `y`, `r`, `kind` (`bumper`/`post`/`target`), `boost`, `score`, `restitution`, `color`, `label` |
| `wells[]` | `x`, `y`, `radius`, `strength`, `core`, `color`, `score` — radial attraction with a solid core |
| `flippers[]` | `side`, pivot `x`/`y`, `length`, `radius`, `restAngle`/`activeAngle` (degrees), `speed` (deg/s), `color` |
| `zones[]` | `x`, `y`, `r`, `score`, `kind` (`rollover`/`spinner`/`kicker`/`teleport`), `color`, `label`, `cooldown`, `to` (teleport target), `power` (kicker) |

Angles are degrees in a y-down coordinate system; the shooter lane and outer hull are just more walls. Scoring uses a combo → multiplier (x1..x9) that resets on drain, so every value in the JSON affects both physics and score.

## Physics

`src/engine/sim.ts` is a headless simulation with **no rendering, no audio, no wall-clock input**:

- Fixed `DT = 1/360 s` semi-implicit Euler; gravity, air drag, speed cap.
- Colliders: capsules (polyline walls), circles (bumpers/posts/targets), rotating capsule flippers with proper surface-velocity transfer (`ω × r`) so flipper angular velocity is what launches the ball, ball-ball elastic impulses.
- Per-collider restitution, tangential friction, impulse boosts (slingshots, pop bumpers, kickers), one-way gates (normal-direction test), radial force wells, teleports and scoring zones.
- Outer hull is a hard positional constraint (continuous containment) — balls cannot tunnel through the walls, hence `escaped` is 0. Discrete collisions run at 360 Hz with a max speed of ~3200 px/s, i.e. under 9 px/step against colliders at least 18 px thick.
- Deterministic xorshift/mulberry PRNG seeded from the seed (numbers or strings) drives launch power/angle, flap phase and anti-stall nudges; no `Math.random()` inside the sim.
- Anti-stall nudge after 0.9 s of near-zero speed, and a 100 s per-ball lifetime cap (ball-search timeout) guarantee termination even for pathological custom tables.

Rendering (`src/render/renderer.ts`) is a separate layer fed by an event queue: trails, sparks, shockwave rings, score floaters, shake, flash, glow and an ambient synth/sound-effect engine (`src/audio/audio.ts`) — none of it participates in the simulation, so visuals never affect the score.

## Test API

`window.__pinball` is installed on load:

- `newGame(seed)` — starts a fresh visible game on the current table; returns the live `Sim` object (inspect `score`, `drained`, `escaped`, `time`, `balls`, …).
- `play(seed, balls, tableId?)` — runs a **whole game headlessly as fast as it can**, with the flippers just flapping (deterministic 0.46 s alternating cycle), and returns `{ score, drained, escaped, seconds }`. `seconds` is simulated seconds. Optional third arg picks a table id.
- `tables()`, `setTable(id)`, `audioState()`, `host`, `game` (always the current live sim), `builtin`, `DT`.

Same seed → same score, always: the seed initializes every source of randomness and the integrator is fixed-step. Verified over 360 runs across all three tables, 1/3/5 balls and 40 seeds: identical results on repeat, `escaped === 0`, `drained === balls`. `play(42,3)` on NEON VOID returns `{score: 2150, drained: 3, escaped: 0, seconds: 22.1}` (values change if the shipped tables are edited).

## Film mode

`?film=1` starts a `GameHost` with the `ai` controller, which predicts where descending balls will reach each flipper and flips ~0.19 s before contact (plus panic saves), rather than random flapping. It launches automatically, plays real games with real sound, and moves to the next table after each game-over so a 60 s recording shows all three tables. Audio is created at load and `resume()` is retried until Chrome permits autoplay; the film harness needs Chrome's autoplay-with-sound allowed (no user gesture is available in a self-running film).

## Unfinished / honest caveats

- 2D only: no ramps/layers, no 3D, no rigid-body rotation of the ball itself (spin is visual only). Physics is a well-tuned arcade-style engine, not a general-purpose constrained rigid-body solver.
- No missions, multiball, jackpots, ball-save logic, high-score persistence or tilt/nudge input. Goals are "score as much as possible".
- No touch controls (desktop keyboard/autoplay only); side panels hide below the `md`/`lg` breakpoints.
- The JSON editor saves custom tables to browser `localStorage` rather than adding a file to the repo; to ship a new table permanently, add the JSON file and register it in `catalog.ts`.
- `escaped` is 0 by construction thanks to the hull constraint; it is still tracked and reported as an independent counter and would expose a containment regression.
