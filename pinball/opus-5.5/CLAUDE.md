# Pinball Foundry

A pinball game where every table is one JSON file in `tables/`. When the user asks for a new table, or a change to one, edit JSON, not code.

1. Read `docs/TABLES.md`, then `src/engine/types.ts` (the format). For music, `docs/MUSIC.md`.
2. New table: write `tables/<id>.json` with its own layout, palette, artwork, rules and music. Change: edit the file in place, keep everything the user did not mention.
3. Run `npm run check tables/<id>.json` and fix every ERROR, every place balls get stuck, and parts that are never hit. Look at the SVG map it writes if you can.
4. If `./run` is going, the open browser reloads the table by itself. Tell the user what is new and what to shoot for.

If a request needs something the format cannot do, add it to the engine: types in `src/engine/types.ts`, collision in `src/engine/world.ts`, rules in `src/engine/game.ts`, model in `src/render/parts.ts`, checks in `src/engine/validate.ts`, and document it in `docs/TABLES.md`. Physics must stay deterministic: no `Math.random`, no `Date`, no wall clock in `src/engine`. After touching `src/`, run `npx tsc --noEmit` and `./build`.

`?film=1` is a hands-off showreel (`src/app/film.ts`). `window.__pinball` has `newGame(seed)`, `play(seed, balls)`, `state()`.
