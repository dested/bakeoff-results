# NEON PINBALL

A 2D pinball game in the browser: **React + Tailwind + Canvas 2D + TypeScript**, with a
custom deterministic fixed-timestep physics engine (no physics library — circle vs
capsule/arc/circle colliders, swept flippers, restitution + friction, seeded RNG).

## Build & run

```bash
./build                 # npm ci + vite build -> dist/  (needs internet for npm only)
./run --port 8080       # serves http://127.0.0.1:8080/ until stopped (no internet needed)
```

Open `http://127.0.0.1:8080/` in desktop Chrome.

## Play

- Menu lists all tables. Click one to play, or **GENERATE RANDOM TABLE** for a seeded random layout.
- **← / →** or **Z / M** — left/right flipper · **↓ / SPACE** hold to charge, release to launch
- **P** pause · **R** restart · **ESC** menu · on touch: tap left/right half of screen for flippers, PLUNGER button bottom-right
- Scoring: pop bumpers, slingshots, drop targets (they drop and respawn), rollover lanes.

## Film mode

`http://127.0.0.1:8080/?film=1` — starts by itself, sound on (WebAudio-synthesized SFX, no files),
a bot plays well (predictive flipper timing), rotating through all tables every 20 s.
Optional params: `?table=solar&seed=42`.

## Configurable tables (JSON)

Tables are plain JSON objects — see `src/tables/neon.json` for a full annotated example.
Drop a new `.json` into `src/tables/` and register it in `src/tables/index.ts`, or add one at
runtime from the console:

```js
__pinball.generate(123)                 // seeded random table, returns the JSON
__pinball.addTable({ ...myJson })       // validate + register, returns {id, errors}
__pinball.tables()                     // list [{id, name}]
__pinball.getTable('neon')              // raw JSON of a table
```

Table JSON schema (units = table pixels, y down, origin top-left, `w`×`h` playfield):

```jsonc
{
  "id": "my-table", "name": "MY TABLE", "w": 420, "h": 800,
  "gravity": 2000, "ballRadius": 9, "drainY": 762, "balls": 3,
  "walls":   [{ "points": [[10,60],[10,788]], "r": 3, "e": 0.32 }],   // polyline capsules
  "arcs":    [{ "c": [60,60], "r": 50, "a0": 3.14, "a1": 4.71, "side": "inner" }], // inner=ball stays inside ring
  "circles": [{ "c": [210,158], "r": 22, "kind": "bumper", "kick": 720, "score": 100 },
              { "c": [160,470], "r": 5, "kind": "post", "e": 0.6 }],
  "flippers":[{ "pivot": [160,712], "length": 56, "r": 8, "rest": 0.52, "active": -0.55, "speed": 14, "side": "left" }],
  "slings":  [{ "points": [[62,606],[162,562],[162,644]], "kick": 620, "score": 10 }], // first edge is the kick face
  "targets": [{ "a": [155,350], "b": [185,350], "score": 500, "hp": 300, "respawn": 8 }],
  "sensors": [{ "id": "laneA", "a": [80,110], "b": [120,110], "score": 250, "repeat": true }],
  "gates":   [{ "a": [360,152], "b": [407,152], "allow": [0,-1] }],   // one-way: ball may pass along `allow`
  "plunger": { "x": 383, "y": 758, "max": 17, "minLaunch": 1000, "maxLaunch": 2350 },
  "theme":   { "bg0": "#04050e", "bg1": "#0a1030", "frame": "#1a2350", "wall": "#6ef3ff",
               "accent": "#ff2ea6", "accent2": "#ffe14d", "ball": "#fff", "flipper": "#cdd6ff", "text": "#aef4ff" }
}
```

Rules the engine assumes: the outer boundary must be closed (walls + `inner` corner arcs);
a plunger lane on the right separated by a wall, open at the top so a launched ball loops
around into the playfield; everything below `drainY` (left of the lane) drains; balls that
leave the bounding box are counted as `escaped` (should always be 0 — the sim clamps and counts
them instead of losing them).

## Test API (`window.__pinball`)

```js
__pinball.newGame(seed)            // start an interactive game with this seed -> {seed, tableId}
__pinball.newGame(seed, 'solar')  // ...on a specific table
__pinball.play(seed, balls)        // headless: plays a whole game as fast as possible,
                                   // flippers just flapping. Returns a Promise-free sync result:
// { score: 4230, drained: 3, escaped: 0, seconds: 11.044 }
```

- **Same seed ⇒ same result.** The sim uses a fixed 360 Hz timestep and a seeded mulberry32
  RNG; no `Math.random()`/`Date.now()` anywhere in the simulation path.
- `escaped` counts balls that ever left the table bounds — it is always 0 on shipped tables.
- `seconds` is simulated game time. Anti-stuck measures (deterministic): a motionless ball
  drains after 3 s; a ball that never comes low for 8 s gets a seeded nudge.

## What's unfinished / known limits

- Single ball in play at a time (no multiball), sequential balls.
- No ball-ball collision (only ever one ball), no ball spin physics (visual spin only).
- The film bot is heuristic, not ML — it drains eventually, like a real player.
- Sound starts on first user gesture if the browser blocks autoplay; in `?film=1` it retries
  automatically every 400 ms.
- Generated tables reuse the same outer frame/flippers — only obstacles, targets, lanes and
  theme vary.
