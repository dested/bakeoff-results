# Deep Trench Defense

A deterministic browser tower defense game with a deep-sea trench theme. Build biotech trench defenses to stop waves of trench creatures from reaching the end of the path.

## Files

| File | Purpose |
|------|---------|
| `sim.js` | Deterministic simulation engine (Node + browser compatible) |
| `td.js` | Browser renderer, UI, Web Audio sound, film mode |
| `index.html` | Game shell |
| `win.json` | Winning order list for seed 1 |
| `lazy.json` | Losing zip-only order list |
| `build` | Build script (stub) |
| `run` | Serve via Python http.server |

## How to Run

```bash
./run [port]
```

Then open `http://localhost:<port>` in your browser.

## Gameplay

- **Goal**: Survive 30 waves of deep-sea creatures.
- **Build**: Press 1-6 to select a tower type, then click a highlighted spot to build.
- **Upgrade**: Click a tower (or press U) to upgrade.
- **Sell**: Click a tower and press S to sell for 75% refund.
- **Pause**: Press P.
- **Speed**: Press 1, 2, or 3 for 1x, 2x, 3x speed.
- **Reset**: Press R.

## Towers

| ID | Name | Cost | Description |
|----|------|------|-------------|
| zip | Squirt | 30 | Fast, cheap, targets closest-to-end |
| harpoon | Harpoon | 45 | Long-range, high dmg, targets highest-HP, reveals ghosts |
| depth | Depth Charge | 50 | AoE explosion, cluster + napalm upgrades |
| ink | Ink Cloud | 40 | Slows enemies in radius |
| eel | Eel Coil | 55 | Chain lightning to multiple targets |
| glow | Biolight | 50 | Boosts nearby towers' dmg and rate |

## Headless / Deterministic Mode

`window.__td.play(seed, orders)` runs the simulation headlessly and returns `{wave, lives, won}`.

- `seed`: RNG seed (use 1 for the standard game)
- `orders`: Array of `{wave, action, tower, x, y}` applied at the start of that wave
- Actions: `"build"`, `"upgrade"`, `"sell"`

Example:
```js
const result = window.__td.play(1, [
  {wave: 1, action: 'build', tower: 'zip', x: 2, y: 8},
  {wave: 1, action: 'build', tower: 'zip', x: 4, y: 8}
]);
// => {wave: 30, lives: 5, won: true}
```

`window.__td.towers` lists tower definitions. `window.__td.spots` lists buildable `{x, y}` spots.

## Film Mode

Add `?film=1` to the URL to watch the winning strategy play out automatically using `win.json`.

## Test Data

- `win.json`: Order list that wins seed 1 (wave 30, 5 lives remaining)
- `lazy.json`: Zip-only order list that loses (wave 12, 0 lives)

## Determinism

The simulation uses a seeded LCG RNG. Same seed + same orders = same result every time, in Node or browser.
