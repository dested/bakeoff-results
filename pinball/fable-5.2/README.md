# Tilt Foundry

Pinball in the browser, where every machine is one JSON file. Three are in the arcade:

- **Hadal Zone**: dive to 10,935 m. The drain is an anglerfish's mouth. Ramps, locks, a kraken multiball.
- **Ramenageddon**: a giant lizard eats a noodle district. Third flipper, side ramp, belly to bash.
- **Eight Seconds**: a 1964-style electromechanical rodeo. Five bumpers, chimes, score reels, no ramps.

React, Tailwind, TypeScript and a three.js canvas. The physics engine, rules engine, sound and all artwork were made for this: there are no samples, stock images or physics libraries.

## Run it

```bash
./build               # once, needs the npm registry
./run --port 8080     # then http://127.0.0.1:8080/
```

Nothing is fetched from the internet while it runs.

| Key | |
|---|---|
| Space (hold, let go) | plunger |
| Z or ← / `/` or → | flippers (both Shift keys work too) |
| A W D | nudge; too much tilts |
| C, P, R | camera, pause, restart |

## Try first

1. Play Hadal Zone. Knock down the three hatch targets in the middle, then shoot the hole behind them. Twice wakes the kraken.
2. Press **Watch it play** on any table. The autopilot tries flips on the real physics a moment ahead and presses the same two buttons you have.
3. Make a table. Open this folder in Claude Code and say what you want:

   ```
   claude "Make me a pinball table about a haunted lighthouse"
   ```

   Leave the game open. The machine rolls into the arcade when the file is saved, and later edits show up the same way ("add a third flipper", "make the outlanes meaner"). Ramenageddon and Eight Seconds were made exactly like this: one sentence each to an agent with no other help than this repo.

You can also edit a table in the game: **Make a table → as JSON**. It checks as you type, plays 20 test games, and saves to `tables/`.

## Tables

`tables/<id>.json` holds the geometry, lights, rules, colours, music and toys; the art is SVG next to it. [docs/TABLES.md](docs/TABLES.md) is the design guide, `src/sim/spec.ts` documents every field, and `.claude/skills/new-table` is what Claude follows.

```bash
npm run table -- check tables/hadal.json   # validate, then play 44 games and report
npm run table -- plan  tables/hadal.json plan.png
npm run table -- shots tables/hadal.json   # where every flipper shot goes
npm test                                   # physics against theory, determinism, containment
```

## Testing hook

```js
__pinball.newGame(seed)               // a fresh game on screen
__pinball.play(seed, balls)           // a whole game at once, flippers flapping
// → { score, drained, escaped, seconds }
__pinball.play(seed, balls, 'kaiju')  // another table; __pinball.tables() lists them
```

- `seconds` is game time, not how long the call took (the call runs around two hundred times faster than that).
- `drained` counts balls used up, so it equals `balls` when the game finishes. Saved balls and multiball extras don't count.
- `escaped` is measured, not assumed: every millisecond each ball's centre is compared with the cabinet outline by code that knows nothing about the walls. An escaped ball is counted and served again.
- Same seed, same score, in any browser: the simulation uses its own trigonometry, because `Math.sin` may differ between engines.

## Physics

A solid steel ball with position, velocity and spin in 3D, 1000 steps a second, with each contact solved at its exact moment inside the step. Walls are exact lines and arcs. Flippers have mass: the ball pushes back on them. Ramps are real slopes. `npm test` compares it with the textbook: rolling at 5/7·g·sin θ, sliding into rolling, free fall, ramp height from rolling energy, no bounce that adds energy, and thousands of shots at up to 8.5 m/s without one leaving the table.

Simplified on purpose: friction on upright rubber lifts the ball less than theory says, ramps have invisible covers so a ball can't hop out, and a ball that stops dead gets a small kick after a few seconds, like a real machine's ball search.

## The film

`/?film=1` starts by itself. It runs the real game, live, with the autopilot's button presses recorded in advance (`src/app/film.json`) so it can start in the middle of a good ball. If you change a table, its recording no longer fits and the autopilot plays that one live.

## Unfinished

- The sound was measured (levels, spectra, timing), never listened to by a person. Expect to want changes to the mix.
- Frame rate was only measured on a heavily overloaded machine, so 60 fps at 1080p is expected, not proven. If frames are slow the game lowers its own quality; `?q=0`, `1` or `2` fixes it.
- The first seconds after opening the page go to drawing the art and compiling shaders.
- Touch controls exist but were never tried on a phone.
- No online scores. Best scores live in the browser.
- The autopilot is better at Eight Seconds than it should be and can keep a ball alive for many minutes.
