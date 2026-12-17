# Pinball: browser pinball with JSON tables

React + TypeScript + three.js. The owner creates new tables by asking an AI assistant, then plays them.
A table is pure data: `tables/<id>.json`.

## Making or changing a table

Read `docs/TABLES.md` first (schema, rules, proven coordinates, pitfalls, a starter table).

1. Write `tables/<id>.json`. `id` equals the file name. No engine or UI code is needed for a new table.
2. `node scripts/check-table.ts <id> 0` for a fast structural and physics check.
3. `node scripts/check-table.ts <id> 200 --png /tmp/<id>.png`, then look at the image (layout, ids,
   heat map, stuck spots). Fix and repeat until PASS with no warnings you cannot justify. Finish with
   600+ games.
4. Tell the user how to play it: `npm run dev`, open `/?table=<id>` (a reload picks up edits), and
   report the numbers: average game length, multiball rate, how often the main shots are made.

"Perfect physics" for a table means: no escaped balls, no stuck balls, every element reachable and
every ramp makeable from a flipper. check-table tests all of that; do not claim it without a PASS.

If a table needs something the schema cannot express, say so and ask before changing `src/`.

## Commands

| command | what |
|---|---|
| `npm run dev` | dev server |
| `./build` then `./run --port 8000` | production build and static server |
| `npm run typecheck` | TypeScript, includes `scripts/` |
| `node scripts/check-table.ts <id>` | validate a table (PASS / FAIL, exit code) |
| `node scripts/sim.ts <id> 300 --svg out.svg` | stress test and heat map |
| `node scripts/bot.ts <id> 1 2` | watch the look-ahead autoplayer headlessly |
| `node scripts/physics-test.ts` | physics regression tests |

Scripts run with plain `node` (type stripping): import with `.ts` extensions; no enums, namespaces
or constructor parameter properties.

## Layout of the code

- `src/engine/` deterministic physics and rules, no DOM. `types.ts` is the table schema, `table.ts`
  compiles it, `physics.ts` simulates, `game.ts` scores and runs rules, `bot.ts` plays.
- `src/render/` three.js drawing, `src/audio/` synthesised sound, `src/ui/` React, `src/app/` glue.
- `server.mjs` serves `dist/` and reads `tables/` on every request.
