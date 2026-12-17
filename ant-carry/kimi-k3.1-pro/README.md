# FORMIC — Two slits, one collective

A self-contained browser simulation of 44 ants carrying a rigid, wooden T through two narrow slits. The load is a compound rigid body. Every force on it comes from an ant grip; wall impulses and passive air drag are the only other physical interactions. There is no route planner, yaw controller, waypoint, rescue impulse, or scripted colony maneuver.

The interesting part is the recovery: an ant that feels its own grip stall yields, pulls along the patch of load under its feet, backs off, crawls to another patch, and tries again. The colony's rotations and reversals come from those asynchronous local decisions and ordinary rigid-body contact.

## Run

```sh
./build
./run --port 8080
```

Open **http://127.0.0.1:8080/** in desktop Chrome.

`build` installs the locked npm packages and bundles the application into `dist/`. `run` uses only Node's standard library. After building, the server needs no package registry, CDN, font service, image host, or other internet access.

## What to try first

- **Watch seed 9 at 1×.** It clears the first slit in about 9 seconds, then spends a substantial interval searching and side-pulling at the second before getting free at about 46 seconds. This is also the film seed.
- Leave **INTENT** enabled. The short arrows show each ant's own desired direction, not a path or a shared target.
- Watch the colony composition change during a jam: teal = pulling, purple = side-pulling, amber = searching, gray = yielding.
- Try **20×**, then open `/?seed=1&speed=max`. Seed 1 is the honest failure: it clears one slit and remains stuck at the second until the 180-second trial cutoff.
- Click an empty arena location to add an ant. Click an existing ant to remove it. **Shift-click** adds five. The colony-size slider works too.
- Use **NEW SEED**, or restart the current seed to compare its repeated behavior.

## Controls

| Control | Action |
|---|---|
| `1×`, `4×`, `20×`, `MAX` | Real speed, fast-forward, or compute as fast as possible |
| Pause / Space | Pause or resume the fixed-step simulation |
| Colony size | Set 12–90 ants |
| Click / Shift-click | Add one / five ants at the pointer |
| Click an ant | Remove it |
| INTENT / V | Show or hide local desired-direction vectors |
| SOUND | Enable or mute the generative ambience and clearance chimes |
| RESTART / R | Restart the same seed |
| NEW SEED | Start a different seed |

## URLs and automation

- `/?film=1` — auto-starting 1920×1080-friendly film view, seed 9 at real speed, sound requested automatically.
- `/?seed=9` — a specific seed.
- `/?seed=9&speed=20` — a specific seed at 20×.
- `/?seed=9&speed=max` — run that seed as fast as the fixed-step physics can be computed.
- `/?film=1&seed=4&speed=4` — film presentation with another seed/speed.

The page maintains:

```js
window.__ants = {
  seed,    // requested seed
  time,    // simulated seconds
  through, // 0, 1, or 2 slits completely cleared
  done     // both slits cleared, or the 180 s trial cutoff reached
}
```

Success is `through === 2`, not merely `done`. At `MAX`, stepping stops when `done` becomes true. At ordinary speeds, a successful colony keeps carrying the load toward the nest.

## Implementation

- `src/sim.js` — seeded simulation, local ant rules, Matter.js rigid-body world. It has no DOM dependency and can run in Node.
- `src/main.js` — Canvas 2D renderer, interface, input, fixed-step clock, film mode, and Web Audio sound.
- `src/style.css`, `index.html` — local interface and inline vector/favicon assets.
- `scripts/test-seeds.mjs` — headless Node seed runner (`npm test`, after packages are installed).
- `server.mjs` — dependency-free static server.

The physics runs at a fixed **120 Hz** with 12 position and 10 velocity iterations. The T is a compound of two chamfered rectangles with mass **4.391** in the model's units. Rendering, trails, clearance particles, UI telemetry, and sound are outputs only; none feeds back into the simulation.

## Results and unfinished work

**9 of the 10 documented seeds clear both slits.** Seed 1 does not. Full inputs, rules, geometry, and browser timings are in [RULES.md](./RULES.md).

Known limits:

- Seed 1's second-slit force lock is not reliably solved by these local rules. There is deliberately no fallback nudge or global recovery.
- Ant bodies are lightweight steering agents with local wall avoidance, not mutually colliding rigid bodies. The carried load is the full rigid body.
- The two walls are fixed and coaxial; there is no arena editor or general maze solver.
- Collision detection is discrete at 120 Hz, as in most real-time rigid-body engines, not a mathematical continuous-collision proof. Extreme user-added colonies may produce visible solver artifacts.
- Film mode requests sound on startup. A browser with an unusually strict autoplay policy can still require one click on SOUND; the simulation itself never requires interaction.
