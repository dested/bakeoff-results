# Tilt Foundry

Pinball in the browser. Each table is one JSON file in `tables/`. React + Tailwind shell, three.js canvas, own physics.

- New table or a change to one: use the `new-table` skill. Design guide: `docs/TABLES.md`.
- `src/sim` is pure and deterministic: no DOM, no `Math.random`, no `Math.sin` (use `./math`), no dates. Same table + seed + inputs must give the same game. The browser, the worker and the CLI all run this code.
- `src/render` draws from the same `Layout` the physics uses. Never give it its own geometry.
- `src/audio` synthesises every sound. No samples.
- `npm run table -- check tables/<id>.json` after any change to a table or to `src/sim`.
- `npm run dev` for development, `./build` then `./run --port 8080` for the real thing. No network requests at run time: fonts and everything else are bundled.
