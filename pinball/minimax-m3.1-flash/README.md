# NEON REQUIEM — a configurable pinball simulator

A browser pinball cabinet with a real impulse-based physics engine, a self-playing
"demo mode" (film), and a **table format that is just JSON** — every wall, bumper,
ramp, light and rule is data, so a new table is a new file, not new code.

Built with **React 19 + TypeScript + Vite 8 + Tailwind v4** on top of a hand-written
Canvas2D renderer and a hand-written WebAudio synth. No game engine, no physics
library, no sprite/audio assets, no network calls.

```
./build                 # install deps, typecheck, regenerate tables, bundle
./run --port 8080       # serve the built game on http://127.0.0.1:8080
```

Then open <http://127.0.0.1:8080/>.

---

## What's in the box

| | |
|---|---|
| **4 built-in tables** | `NEON REQUIEM`, `IRON ORCHARD`, `VESPER BELL`, `STATIC CATHEDRAL` — different layouts, themes and rules |
| **Real physics** | impulse solver, restitution/friction per material, drag, gravity, flippers with momentum transfer, ramps with one-way mouths and local slope gravity |
| **Deterministic** | fixed 1/240 s timestep, seeded PRNG (mulberry32), no `Math.random`/`Date.now` inside the simulation — the same seed always replays the same game |
| **Scoring depth** | bumpers, slingshots, drop-target banks, rollover lanes, spinners, ramps, combos with a time window, bonus tiers, extra balls, ball save, multipliers |
| **Table Forge** | paste a table JSON in the browser, it is validated and playable immediately (saved to `localStorage`) |
| **Auto-player** | a deterministic AI plays the table; used by the film and by the headless `play()` API |
| **Synthesised audio** | all sound effects and the generative soundtrack are synthesised with WebAudio — no audio files |

---

## Controls

| key | action |
|---|---|
| `←` / `Z` / left `Shift` | left flipper |
| `→` / `/` / right `Shift` | right flipper |
| `Space` (hold) | charge the plunger, release to launch |
| `N` | new ball (new seed) |
| `P` | pause |
| `M` | mute |

Touch and mouse also work: press and hold the left or right half of the screen to
work that flipper.

---

## The film (`?film=1`)

```
./run --port 8080
# then open http://127.0.0.1:8080/?film=1
```

Film mode hides all UI chrome, starts the table immediately and lets the auto-player
play a full 60-second game at 1920×1080: the score climbs, modes light up, the ball
never leaves the table. It is the same deterministic simulation the API exposes, just
rendered full-screen with sound.

**Audio note:** browsers block autoplay until the user interacts with the page. If
the context is still blocked a small `CLICK FOR SOUND` hint pulses in the cabinet's
right-hand panel; one click (anywhere) starts the music and the hint disappears. If
your browser already allows autoplay, nothing is ever shown.

---

## Public API

The game installs itself on `window.__pinball`:

```js
// start an interactive game with a given seed
await window.__pinball.newGame(4242);

// play N balls headlessly (no rendering) and get the result
const result = await window.__pinball.play(4242, 3);
// { score: 2159460, drained: 4, escaped: 0, seconds: 69.408 }

// pick a table
window.__pinball.selectTable('vesper');

// list the available tables
window.__pinball.tables(); // ['orchard','requiem','static','vesper']

// live state of the running game
window.__pinball.state;
// { score, ball, phase, time, drained, escaped, seed, table }
```

`play(seed, balls)` is **deterministic**: the same seed always returns exactly the
same score, drain count and duration. `escaped` is always `0` — the ball can never
leave the table. `seconds` is the simulated time of the game, not wall-clock time.

---

## Tables are JSON

Every table is one file in `src/tables/*.json` (or one JSON blob pasted into the
Table Forge). The schema:

```jsonc
{
  "id": "requiem",
  "name": "NEON REQUIEM",
  "subtitle": "A requiem for the last arcade",
  "blurb": "Cold chrome, violet haze and three pop bumpers that never stop singing.",
  "width": 920, "height": 1120,
  "theme": {
    "bg": "#0b0716", "bg2": "#1d1040",
    "accent": "#ff3d9a", "accent2": "#39e6ff", "accent3": "#ffd447",
    "metal": "#dfe7f2", "rail": "#a9bdd4"
  },
  "gravity": 940,
  "drain":  { "x": 40, "y": 1068, "w": 750, "h": 52 },
  "plunger": { "x": 830, "y": 1030, "len": 78, "power": 1950, "min": 420, "max": 1950 },
  "flippers": {
    "left":  { "x": 320, "y": 995, "len": 84, "rest": 30,  "active": -30, "rad": 9, "kick": 17 },
    "right": { "x": 600, "y": 995, "len": 84, "rest": 150, "active": 210, "rad": 9, "kick": 17 }
  },
  "walls":  [{ "pts": [[55,430],[55,900]], "style": "rail", "e": 0.26, "mu": 0.05, "closed": false }],
  "bumpers":[{ "x": 460, "y": 600, "r": 40, "power": 880, "points": 520, "color": "#ff3d9a" }],
  "slings": [{ "x": 295, "y": 855, "angle": -58, "len": 94, "thick": 26, "power": 620, "points": 120 }],
  "targets":[{ "x": 400, "y": 500, "w": 36, "h": 16, "points": 2500, "drop": true, "bank": "main", "label": "X" }],
  "lanes":  [{ "x": 772, "y": 210, "angle": 55, "len": 74, "width": 46, "points": 1200, "group": "orbit" }],
  "posts":  [{ "x": 268, "y": 604, "r": 13 }],
  "ramps":  [{ "id": "left", "pts": [[214,820],[196,650],[320,430]], "width": 58,
               "points": 15000, "label": "LEFT",
               "exit": { "x": 320, "y": 430, "angle": 46, "power": 900 }, "oneWay": true }],
  "spinners":[{ "x": 460, "y": 47, "angle": 0, "len": 120, "points": 900 }],
  "rules": {
    "ballSaver": 6,
    "bonusTiers": [1, 2, 3, 5, 8, 13, 21],
    "extraBalls": [1500000],
    "comboWindow": 2.2,
    "startMult": 1,
    "maxMult": 12
  },
  "art": { "style": "neon", "caption": "REQUIEM // 1994" }
}
```

Notes on the format:

* coordinates are **table space** (920 × 1120 units, y down);
* `walls[].pts` is an open polyline by default — set `"closed": true` for a solid
  polygon (that is how the slingshot rubbers are built);
* `e` is restitution (bounciness), `mu` is friction;
* `style` picks the rail look: `rail` (metal), `wall` (plain), `rubber` (bouncy);
* `ramps[].exit` is where the ball is spat out, `oneWay` blocks re-entering the mouth;
* `targets[].drop` makes a target drop (and can be grouped into a `bank`);
* `lanes[].group` groups rollovers (the `orbit` group lights ORBIT mode).

The four bundled tables are generated by `scripts/gen-tables.mjs` (the geometry source
of truth) into `src/tables/*.json`. Edit the generator and re-run
`node scripts/gen-tables.mjs`, or hand-write a JSON file, or paste JSON into the
Table Forge in the game.

---

## Layout of the source

```
src/engine/     the simulation — no DOM, no React, fully deterministic
  math.ts       vector helpers, seeded PRNG, value noise
  physics.ts    collision detection + impulse solver, the World/collider model
  table.ts      table JSON schema, validation (throws TableError with a message)
  tablebuild.ts table JSON  ->  colliders, flippers, ramps, spinners, features
  sim.ts        game state machine: scoring, combos, bonus, ball save, drain
  ai.ts         the deterministic auto-player (used by the film and by play())
  headless.ts   playGame(table, seed, balls) -> { score, drained, escaped, seconds }
  render.ts     Canvas2D renderer: cached playfield art, glow pass, cabinet panels
  audio.ts      WebAudio synth: sound effects + generative soundtrack
src/ui/         React shell
  App.tsx       menu, table picker, Table Forge, HUD, installs window.__pinball
  GameCanvas.tsx  the rAF loop, input handling, event -> sound/particle mapping
  preview.ts    small table thumbnails for the menu cards
src/tables/     the four built-in tables (JSON)
scripts/        table generator, static server, smoke test, screenshot tool
```

The simulation never touches the DOM: `src/engine/*` can be imported in Node and
run at full speed, which is what `scripts/test-determinism.ts` and the `play()` API
do.

---

## Development

```bash
npm install
npm run dev        # vite dev server
npm run build      # typecheck + production bundle into dist/
npm test           # determinism / no-escape / termination checks for all tables
node_modules/.bin/jiti scripts/simtest.ts   # headless score report per table
node scripts/smoke.mjs                      # Playwright end-to-end check (needs a server on :8099)
node scripts/shots.mjs                      # screenshots into /tmp/opencode/shots
```

`./build` is the "from a clean checkout" entry point: it installs dependencies,
typechecks with `tsc --noEmit`, regenerates the table JSON and produces `dist/`.
`./run --port <n>` serves `dist/` with a small static file server (SPA fallback,
no dependencies) and prints the URL.

---

## Known limitations / rough edges

* **Audio needs one click in most browsers** — see the film note above. The hint is
  drawn inside the cabinet panel, not as a floating overlay, and disappears as soon
  as the context is running.
* The auto-player is decent but not superhuman: it aims for the bumpers and the
  orbit, so the scores it collects are far below what a human player can do.
* Tables are 2D. There is no 3D, no camera work, no replays, no online features.
* The renderer draws the whole playfield on a 2D canvas; there is no lighting pass
  beyond an additive glow layer.
* Custom tables are stored in `localStorage` only — there is no server, no
  accounts and no cloud saves.

## What would come next

Replay/export of a seed, a proper "table of the week" file format with a validator
CLI, 3D cabinet rendering, split-screen versus play, and an editor that manipulates
the playfield visually instead of via JSON.
