# PINBALL FORGE

A 2D pinball machine built with **React + TypeScript + Canvas 2D + Tailwind**, with a
deterministic fixed-timestep physics engine and fully JSON-configurable tables.
No external assets: every sound is synthesized with WebAudio, every pixel is drawn on canvas.

## Quick start

```bash
./build              # npm install + vite build  (needs internet once)
./run --port 8080    # serves the built app at http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/` for the menu, or `?film=1` for the self-playing,
self-sounding attract mode (starts by itself, no input needed).

## Playing

| Input | Action |
|---|---|
| `←` / `Z` | left flipper |
| `→` / `/` | right flipper |
| `Space` / `Enter` | plunger (hold to charge, release-style auto-launch at full charge) |
| sound button (bottom right) | mute / unmute |

Hold the plunger to charge the launch; the ball rides the right lane through a
one-way gate into the top arch. Bumpers, slings, posts, roll-over lanes (N-E-O)
and drop targets all score; chaining hits raises a multiplier (x1-x6, +1 more on
completing all lanes or all targets). One ball-save per ball for 6 seconds.
Three balls per game.

## The engine

- **Fixed timestep** (`1/240 s`) with an accumulator; no `Date.now()` or
  `Math.random()` anywhere in the simulation - all randomness comes from a seeded
  mulberry32 PRNG, so **same seed = same game, always**.
- Circle-vs-capsule / circle-vs-circle collisions with impulse resolution,
  Coulomb friction (tangential impulse capped by `fric * normal impulse`),
  restitution, a rest threshold for settling contacts, and minimum-ejection
  "kick" for bumpers/slings.
- Flippers are kinematic capsules: their sweep contributes contact-point velocity
  (`v = omega x r`), which is what actually launches the ball.
- One-way gates (plunger lane exit), sensors (lanes), streak/multiplier logic,
  ball save, and an anti-stuck nudge keep balls moving.
- `escaped` counts balls that leave the table bounds; the geometry is built so it
  is always 0 (verified across seeds by the test suite).

## Configurable tables

A table is plain JSON/TS data (`src/engine/tables/*.ts`): walls (polylines with
thickness), bumpers, posts, slings, flippers (pivot/angles/length), roll-over
lanes, drop targets, plunger, decor, theme colors and physics constants
(gravity, drag, restitution, friction, launch power...). Add a file to
`src/engine/tables/` and register it in `index.ts` to get a new machine.

## Test / grading API

`window.__pinball`:

```js
__pinball.newGame(seed, tableId?)   // start a fresh deterministic game on screen
__pinball.play(seed, balls, tableId?) // headless: play exactly `balls` balls with
                                      // auto-flipping flippers, as fast as possible
// -> { score, drained, escaped, seconds }   (same seed => same score, escaped === 0)
__pinball.state()                   // live game snapshot (score, balls, audio state...)
__pinball.tables()                  // available table ids
```

Headless regression suite:

```bash
npx tsx scripts/test-physics.ts     # determinism + escaped/unfinished checks
npx tsx scripts/trace-ball.ts 42    # ball position trace (debugging)
```

## What's in the box

- `src/engine/` - physics, table builder, game rules, deterministic auto-player
- `src/render/renderer.ts` - canvas renderer (glow, particles, popups, shake, trails)
- `src/audio/audio.ts` - synthesized SFX + procedural synthwave music loop
- `src/App.tsx` - menu, HUD, input, film mode (`?film=1`)
- `scripts/` - headless physics tests and debug tracers

## Unfinished / known limits (honest list)

- **One table** ("Neon Nights"). The config system supports more, but only one is authored.
- The auto-player is a simple predictive flipper ("flapping"); it is good, not great.
  It deliberately whiffs ~16% of the time so games actually end.
- Audio needs a user gesture or an autoplay-permissive browser; the app retries
  every second and on any input, but a locked-down fresh window may stay silent
  until clicked.
- Canvas 2D only (no WebGL/WebGPU); glow is `shadowBlur`, which is fine at 60 fps
  on a 4090 but would not scale to many more glows.
- No high-score persistence, no multiball, no extra-ball awards.
- The 120 s per-ball safety drain exists purely to guarantee the headless
  `play()` API terminates; it never triggers in normal play.