# Neon Pinball

A deterministic, fully offline pinball game for desktop Chrome. React + TypeScript + Tailwind UI around a fixed-timestep Canvas physics engine. Three data-driven tables, a scripted auto-player, procedural Web Audio, and a headless test API.

## Quick start

```bash
./build            # npm ci + tsc + vite build -> dist/
./run --port 8080  # tiny zero-dependency static server
# open http://127.0.0.1:8080/
```

`build` needs network access for `npm ci` (first time / clean checkout). The built game itself never touches the network — no CDN fonts, images, or scripts.

`run` accepts `--port <n>` / `--host <addr>` and serves `dist/` only.

## Controls

| Key | Action |
| --- | --- |
| `A` / `←` / `Shift` | Left flipper |
| `D` / `→` / `Ctrl` | Right flipper |
| `Space` | Hold to charge the plunger, release to launch (also restarts after game over) |
| `N` | New game (random seed) |
| `M` | Mute / unmute |
| `T` | Toggle auto-play (scripted pilot takes over) |
| `F` | Open film mode (`?film=1`) in a new tab |
| `?` | Toggle help overlay |

## Film mode

`?film=1` starts a self-playing, full-viewport (1920x1080-capable, scales to the window) 60-second reel with sound:

- Fixed seed `20261217`, 5 balls per game, table from `?table=<id>` (default `neon-classic`).
- The scripted pilot plays for you; after game over it chains into the next seeded game so the 60s never goes static.
- Audio: Web Audio is initialized on load and retried on any gesture and every 900 ms (browser autoplay policies). For unattended headless capture use Chromium's `--autoplay-policy=no-user-gesture-required`.

## Test / embedding API

Available on `window.__pinball` after load:

```js
window.__pinball.newGame(seed, tableId?)          // start a visible game, returns a state snapshot
window.__pinball.play(seed, balls, tableId?)      // run a whole game headless (auto-player)
//  -> { score, drained, escaped, seconds }
window.__pinball.getState()                       // live snapshot: ball, flippers, score, ...
window.__pinball.setTable(id)                     // switch table, new random game
window.__pinball.trace(seed, seconds, tableId?)   // sample ball/score state over a simulated span
window.__pinball.audioState()                     // { state, ready, muted } — autoplay diagnostics
window.__pinball.tables                           // ['cosmic-rift', 'neon-classic', 'zen-garden']
window.__pinball.version
```

`play()` guarantees, for the same `seed`, `balls`, and table:

- **identical `score`, `drained`, `escaped`** — physics is a fixed 1/480 s timestep with a seeded `mulberry32` PRNG; nothing else (time, `Math.random`, GPU) feeds the simulation.
- `drained === balls` and `escaped === 0` for every seed on the shipped tables (the outlane/drain geometry is closed; a stuck ball is rescued by a "ball search" nudge after 3.2 s, and any ball running over 300 simulated seconds is force-drained).
- `seconds` is **wall-clock compute time** of the headless run (performance diagnostic). It is *not* deterministic — do not assert on it; a healthy run is well under 1 s.

Typical harness:

```js
const a = window.__pinball.play(12345, 3, 'neon-classic');
const b = window.__pinball.play(12345, 3, 'neon-classic');
console.assert(a.score === b.score && a.escaped === 0 && a.drained === 3);
```

## Tables (JSON)

Tables live in `src/tables/*.json` and are loaded verbatim by `src/tables/index.ts` (Vite `import.meta.glob`). **Adding a table is adding one JSON file** matching the schema in `src/engine/types.ts` (`TableDef`). No code changes needed; it appears in `window.__pinball.tables` and the in-game table picker.

### Schema (summary)

| Field | Meaning |
| --- | --- |
| `id`, `name`, `description` | Identity / UI |
| `width`, `height` | Playfield size in px (coordinate space of everything below) |
| `gravity` | Downward acceleration, px/s² |
| `ballRadius`, `airDrag` | Ball size and velocity damping per second |
| `drainY`, `drainX` | `y > drainY` = ball drained; `drainX` is the visible drain opening (informational) |
| `walls[]` | Polylines → capsule colliders. `kind` is one of `wall` / `sling` / `target` / `lane` / `gate` / `rubber`. Optional `radius`, `restitution`, `friction`, `points` (score when hit), `kick` (outgoing normal speed floor, self-ejecting = immune to wedges), `oneWay: "up"` (collide only when the ball moves downward — shooter-lane gate), `color`, `dash` |
| `bumpers[]` | Circles: `x`, `y`, `r`, `points`, `restitution`, `kick`, `color`, `ring`. Bumpers with `kick: 0` are passive posts |
| `flippers[]` | `x`, `y` = pivot; `length`, `radius`; `side`; `restAngle`, `upAngle` (rad, 0 = +x, clockwise on screen); `upSpeed`, `downSpeed` (rad/s) |
| `plunger` | `x`, `y` = ball rest position, `minPower`/`maxPower` launch speed px/s |
| `score` | Display map of scoring labels (bumpers score from their own `points`) |
| `theme` | Background / playfield gradients, wall glow, flipper, ball, bumper, accent, text, trail colors |

### Geometry notes (learned the hard way)

The ball is a circle; a **wedge seat** forms whenever two convex surfaces have a surface-to-surface gap in `(0, ball diameter)` — the ball jams and jiggles (and used to score-farm). When authoring colliders, make sure every such gap is either:

- **≤ 0** — surfaces merged/overlapping (a joint), or
- **> ball diameter** — the ball passes through freely, or
- a `kick > 0` bumper/sling face (it ejects the ball on contact).

Bank targets that share an axis should **overlap by ~12 px** end-to-end (a gap of even 8 px between two target caps is a seat). Stand-up banks mounted beside an outer wall should start *on* the wall (short shallow cap merged into it) so the ball is deflected into play instead of wedging in the wall gap — see `src/tables/neon-classic.json` (`x: 47` caps). Scoring has a minimum impact gate (`power > 80`) and per-collider cooldowns so resting/sliding contact never farms points.

## Engine

- `src/engine/rng.ts` — `mulberry32` seeded PRNG (the only randomness the sim uses).
- `src/engine/physics.ts` — capsule/circle collisions, one-way gates, flipper surface velocity, `MAX_SPEED` clamp.
- `src/engine/game.ts` — fixed timestep `FIXED_DT = 1/480`, scoring + combos (max x8, reset after 2.2 s), plunger, drain/escape, stuck rescue ("ball search").
- `src/engine/autopilot.ts` — deterministic scripted player used by `play()` and film mode.
- `src/engine/audio.ts` — procedural Web Audio (bumper/sling/wall/flipper/launch), no audio files.
- `src/render/renderer.ts` — Canvas renderer with glow/trails; film variant renders edge-to-edge.

## Unfinished / known limitations

- `play().seconds` is wall-clock and therefore not reproducible (documented above).
- The ball cannot pass between the flipper tips at rest (gap 15.4 px < ball diameter on all three tables). Drains happen around the flipper bases/outlanes; a ball can momentarily bridge the tips but flipper motion or ball-search frees it. Widening the tips would make center drains trivial for the auto-player.
- Flipper feel is tuned for the scripted pilot (launch delay 0.9 s in film, 1.15 s otherwise), not for human competitive scoring; the tables differ mostly in gravity, ball size, and bumper layout, not in balance-pass difficulty tuning.
- Sound requires a user gesture in browsers with strict autoplay policies; `audioState()` reports `state: 'suspended'` when blocked (works out of the box under `--autoplay-policy=no-user-gesture-required`).
- No pause, high-score persistence, or mobile layout — desktop Chrome was the target.
