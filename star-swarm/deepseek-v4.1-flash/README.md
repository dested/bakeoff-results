# Swarmsong

*A quiet real-time war of lights.* A handful of stars, one order: **send**. Be the last colour left.

Swarmsong is a browser RTS reduced to a single gesture. You never select a unit or click a build button. Stars make swarms on their own; a drag from a star you own toward another star decides **where** and **how much** to send. Units meet head-on in the dark, cancel one to one, and the last colour holding a star keeps it.

Everything is local: no network at runtime, no CDN, no image or audio assets. The visuals are procedural WebGL2 shaders, the sound is synthesised live with WebAudio, and the fonts are bundled (SIL Open Font License, licences in `src/fonts/`).

## Run it

```bash
./build
./run --port 8080
# open http://127.0.0.1:8080/
```

- `./build` checks every module with `node --check`, stages `src/` into `dist/`, and refuses to ship if a page or stylesheet references a remote URL. It needs only Node (no npm install, no `node_modules`).
- `./run --port <n>` serves `dist/` on `127.0.0.1:<n>` (host override with `--host`). If `dist/` is missing it builds first.
- Requirements: a browser with **WebGL2** (desktop Chrome, Edge, Firefox, Safari 15+, or a recent mobile browser) and JavaScript modules.

## What to try first

1. Open the page and press **Begin** with the defaults (3 sides, Hard, a fresh seeded constellation).
2. **Press and hold a star you own, then drag toward a neighbouring star.**
   - The direction picks the target; the target's dashed halo confirms it.
   - The arc around your source star shows how much of its garrison will leave. Drag a short way to feint with a few units; drag to the end to commit everything.
   - Release to send. Head-on swarms cancel one to one, so arriving with more than the defender (plus what it produces while you travel) takes the star.
3. Take the pale neutral stars first — they are cheap and they produce for whoever holds them. The bright central stars produce more.
4. Press **Space** or **Esc** to pause, **M** to mute, and the menu button to leave the match.

Try the **Watch a game** button to see the hard planner play all sides, or open `/?film=1` for the self-playing film.

## Modes

| URL / control | What it does |
| --- | --- |
| `/` | Menu over a live attract match. Pick sides (2–6), opponent strength (Easy / Medium / Hard), a seeded or handmade map, and a seed. |
| `/?film=1` | Self-playing 1920×1080 film: Hexad, six hard sides, seed `film-491`, camera following the action. It plays to a winner in about 58–60 seconds and shows the result card. Sound is synthesised live and resumes automatically when the browser permits autoplay. |
| **Watch a game** | Spectate an all-AI match using the current menu settings. |
| **Begin** | You are Lyra (teal, side 0); the other sides use the chosen difficulty. |

Small screens get a vertically scrolling menu, a compact roster, a larger touch target, and a longer one-thumb drag; mouse and touch use the same pointer code.

## The rules, briefly

- Each star produces units continuously up to its capacity. Bigger, brighter stars generally produce more.
- An order sends a chosen number of units from one owned star to another star (owned, enemy, or neutral). They travel along a curved lane; the animation is generated from the simulation's own lane maths.
- Two opposing swarms on the same lane meet head-on and cancel one for one in flight.
- At a star, arrivals of all colours resolve together once per tick: the largest group survives only if it is strictly larger than all others combined; otherwise the arrivals annihilate each other. The incumbent keeps a star with zero units if it is not outnumbered. A neutral star with no owner stays neutral if nobody can claim it alone.
- A side is eliminated when it owns no stars and has no swarms in flight. Otherwise the match ends at 300 seconds and the side with the highest `1000 × stars + units` wins.
- AI orders leave its stars just like yours do; there are no free units and no fog-of-war tricks.

## Maps

All maps are generated or authored in code and validated for fairness (sides equidistant from the centre, equal home-star size, no overlapping bodies, all stars inside the world).

- **Seeded** (`Grown from seed`): a new fair constellation for 2–6 sides, deterministic from the seed string. Two sides use 180° rotational pairs, four use rectangular symmetry, and three/five/six use true rotational symmetry. The same seed always grows the same map for a given side count.
- **Hourglass** (2 sides): two gardens joined by a narrow waist.
- **Crownfall** (3 sides): three outer houses around one rich crown.
- **Crossroads** (4 sides): four corner estates and four cardinal roads meeting at a bright prize.
- **Wreath** (5 sides): a five-petalled ring around a tight inner circle.
- **Hexad** (6 sides): a honeycomb of stepping stones around a hot core.

## AI

Four personalities share the same legal order interface and fixed per-type order pace:

- **Random** — legal random orders at the hard cadence. The baseline.
- **Easy** — slow, greedy, near-sighted, ignores defence, and often miscounts what a target needs.
- **Medium** — uses the planner but with a large home reserve, heavy noise, conservative thresholds, and no multi-source campaigns.
- **Hard** — every 0.36–0.5s it re-projects all in-flight swarms, saves threatened stars, searches for the cheapest winning capture (including joining swarms already in the air), sets up timed multi-source campaigns, shifts rear garrisons forward, keeps a counter-rush guard early, and probes secondary enemies with feints when comfortably ahead. The guard decays late so a game cannot stall forever.

Measured headlessly with the scripts in the repo's development history (Node, deterministic seeds, 2 sides unless noted):

| Match-up | Result |
| --- | --- |
| Hard vs Random | 200 / 200 wins (100%), median ~14 s, no timeouts |
| Hard vs Easy | 80 / 80 wins (100%), median ~19 s |
| Hard vs Medium | 53 / 80 wins (~66%) |
| Medium vs Random | 60 / 60 wins (100%) |
| Medium vs Easy | 60 / 60 wins (100%) |
| Easy vs Random | 56 / 60 wins (~93%) |
| Maps validated | 300 seeded (60 per side count) + 5 handmade, 0 invalid |

The hard planner is deterministic for a given seed and tracks projections, not hidden state. It is strong against passive or random play, but a human who defends well, baits head-on cancels, and times multi-star pressure can beat it.

## Headless API

Open the page (any mode) and call from the console:

```js
window.__swarm.play('first-light', ['hard', 'random'])
// => { winner: 0, seconds: 24.85, orders: 46 }
```

- `play(seed, sides)` runs a complete seeded match synchronously with no rendering and returns **exactly** `{ winner, seconds, orders }`. `winner` is the 0-based index of the winning side; `seconds` is match time; `orders` is the total number of orders issued by all sides.
- `sides` is an array of `'easy' | 'medium' | 'hard' | 'random'` (2–6 entries; one entry is padded with `'random'`; unknown names fall back to `'medium'`). `seed` may be a string or number.
- `playDetailed(seed, sides, opts)` additionally returns per-side orders, the map name, end reason, and final star owners; `opts` accepts `{ mapId, maxSeconds, events, onTick }`.
- `window.__swarm.maps` lists the seeded and handmade maps as `{ id, name, sides, idea }` objects.
- `window.__swarm.debug()` is a convenience for inspection during development: current mode, time, camera, audio state, star screen positions and units, and drag state.

The simulation (`src/game/`) has no DOM dependencies and can also be imported directly in Node:

```js
import { playMatch } from './src/game/headless.js';
console.log(playMatch({ seed: 'first-light', sides: ['hard', 'random'] }));
```

## Project layout

```
build                 syntax-check, stage src/ -> dist/, reject remote URLs
run                   start the zero-dependency static server on dist/
tools/serve.mjs       tiny Node static file server
src/index.html        DOM shell
src/style.css         visual language, overlays, responsive layout
src/main.js           menu, attract/film/game modes, input, HUD, headless API
src/audio.js          live WebAudio synthesis (pads, wind, plucks, bells, SFX)
src/render/renderer.js WebGL2 HDR/fallback renderer, bloom, particles
src/game/constants.js world, timing, colours, names, AI cadence
src/game/rng.js       seeded PRNG and string hashing
src/game/maps.js      seeded symmetry generators, handmade maps, validation
src/game/engine.js    stars, swarms, lanes, collisions, capture resolution
src/game/planner.js   projection maths and the shared Medium/Hard planner
src/game/ai.js        Random, Easy, Medium and Hard personalities
src/game/headless.js  synchronous match runner
src/fonts/            bundled Cormorant Garamond + Manrope woff2 + OFL licences
```

## Design notes

- **Rendering:** one WebGL2 scene pass (instanced procedural star bodies/halos/rings, additive points for every orbital unit, flight unit, comet tail, tether chevron and battle spark) into an HDR framebuffer when float colour buffers are available, then a threshold bright-pass, four ping-pong blur draws and a tone-mapped composite with vignette and film grain. Without float render targets it falls back to RGBA8. The background nebula, starfield and dust are generated in one fragment shader with parallax.
- **Film:** `film-491` on Hexad (six hard sides) was selected by searching seeds for a long, close six-player match; at 1× simulation speed it ends at 57.9 seconds with all five eliminations, then holds the result card. Because simulation stepping catches up in fixed `1/60 s` steps, the film stays on wall-clock time even when frames are slow.
- **Attract mode:** a live all-hard match on a handmade map runs behind the menu and cycles maps after each result, so the front page is never static.
- **Sound:** soft D-minor-ish pad chords, filtered wind, a generated convolution reverb, occasional glassy plucks at low intensity, plus distinct send, battle, capture, neutralise, eliminate and victory cues. Mute is instant and persisted only for the session.

## Known limits and unfinished things

- **WebGL2 is required.** There is no Canvas2D fallback; a browser without WebGL2 shows an explanatory message rather than the game. Rendering was verified in Chromium under software WebGL (SwiftShader) at 1920×1080; fill-rate-heavy 60 fps performance on mid-range integrated GPUs has not been benchmarked on real hardware, though the unit draw cost is a single batched point draw (tens of thousands of points fit the buffer) and the scene is only 25–30 large sprites plus bloom passes.
- **Audio autoplay:** browsers block WebAudio until a user gesture unless autoplay is allowed. Normal play unlocks sound on the first click. `?film=1` creates the audio graph immediately and retries `resume()` every 700 ms; in Chromium launched with `--autoplay-policy=no-user-gesture-required` it runs (`running`) for the whole film, but in a stock browser with strict autoplay blocking the film image runs silently until any click/key/touch. The synthesis graph itself was verified for runtime errors and active state, not judged by ear in this environment.
- **Gameplay scope:** single human vs. AI only (or all-AI spectating); no online play, saves, replays, difficulty mixing per side (all opponents share the menu difficulty), or settings persistence. There is no zoom/pan in play; the camera fits the map and only eases slightly while a match starts. The film does not export an MP4 itself — it is a live 1920×1080 self-playing page intended to be captured by the viewer/recorder.
- **AI:** Hard is not perfect. It wins ~2/3 of even games against Medium on 2-side seeded maps and can be outplayed by a human who understands head-on cancels and multi-front pressure. Against a completely passive human on a two-side map it first expands across the neutral stars and then closes out; in testing that took roughly 85–90 seconds rather than an immediate rush. On 3–6 sides it can occasionally take a while to break a full-cap garrison because campaigns are limited to three sources arriving within 1.15 s of one another.
- **Balancing:** side colours are assigned by seat order (Lyra is always the human). Symmetry was tested for geometry and equal home-star starts, and seeded 2-side games were benchmarked extensively, but full win-rate balance across every side count and every handmade map has not been exhaustively measured.
- **Fonts:** only the variable woff2 files for the weights actually used are bundled; old browsers without woff2 fall back to system serif/sans stacks. `:has()` in the menu is cosmetic and ignored by older browsers without breaking layout.
- **Dev conveniences:** `window.__swarm.debug()` and the verbose `playDetailed` options stay in the shipped bundle; they are read-only helpers and do not affect matches.
