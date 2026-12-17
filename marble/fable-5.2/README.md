# China Shop

A glass marble is loose in a china shop. It bounces by itself, once per beat, from plate to plate. You steer. Every landing rings the plate, the plate cracks, and everything behind you tips off its pole and smashes.

```
./build               # npm ci (three, esbuild, one font), then bundles into dist/
./run --port 8080     # serves dist/ on http://127.0.0.1:8080/ (and on your network, for a phone)
```

`./build` needs the npm registry once. After that nothing is fetched from anywhere.

## Play

- **Phone:** put a thumb anywhere and slide. Where you put it doesn't matter, only how far you move it.
- **Desktop:** the marble follows the mouse. Click to start. Arrow keys or A/D work too, `M` is mute.
- Tap or click again after a fall. You are bouncing again within half a second, in a new world.

The coloured spot on the next plate is where you will land if you stop steering.

**Points:** 1 for a landing. Landings near the middle of a plate add a growing bonus (up to 5), turn the cracks to gold and slowly gild the marble. Gold beads are 1. Squeezing past something, or saving yourself on the rim, is 3.

## What to try first

1. `http://127.0.0.1:8080/`: just play.
2. `/?film=1`: the game plays itself through eight places in about a minute.
3. `/?seed=0&bot=1`: the bot in an ordinary world. `/?seed=7` is world 7 for you.
4. In the console: `__marble.solve(7, 300)` → `{ survived, bounces, reason }`.

## What is in it

- **Twelve places**, each a kind of ceramics with its own painted wares, sky, sea floor, figures, key and main danger: blue-and-white, terracotta, celadon, majolica, rose, raku with gold seams, moonlit bone china, oxblood, bisque, the inside of the kiln, turquoise, memphis. After all twelve, the wares of one place turn up under the sky of another.
- **The track** is built from phrases of a few beats. Each phrase combines a path, a kind of plate and something in the air: forks, half plates, sliding plates, carousels, tiled floors (later with holes), cracked decoys, vases, gates, swinging bells and teacups, steam from kettles, and a bull. More of these may be combined as you get further. New ones keep unlocking until about ten minutes in: parades of figures that carry plates, see-saws, changing gusts, colonnades, whirling carousels, gilded rooms.
- **Fairness:** no phrase is used until a planner has found a way through it at less than half of the marble's top speed and with a margin on every plate, from the middle and both sides of the plate before it, and from every plate you could have chosen on the way.
- **Sound** is synthesised in the browser. The landings are the melody; the band follows the same beat clock.
- **Everything you see** is made in code: the glazes are painted on canvases at run time, the figures are signed distance functions turned into meshes (`./build --models` re-sculpts them; the result is checked in as `src/assets/models.bin`).

Last check of the finished generator: 300 of 300 seeds survived 300 bounces, 40 of 40 survived 2,200.

## Where things are

| | |
|---|---|
| `src/world.js`, `src/planner.js` | the generator and the proof that a phrase can be survived |
| `src/sim.js`, `src/rules.js` | the marble; one set of steering limits for thumb, mouse and bot |
| `src/bot.js`, `src/solve.js` | the bot: sets the same target a thumb sets, looks six plates ahead |
| `src/audio.js` | instruments, tunes, band |
| `src/render/` | painter, shaders, stage |
| `tools/test-solve.mjs`, `tools/test-people.mjs` | survival over many seeds (`node tools/test-solve.mjs 100 300`); how far shaky hands get |
| `tools/pick-film.mjs` | looks for a film world that shows the most different things |

## The film

`/?film=1` is the real game with the real bot. It differs from an ordinary run in these ways: a fixed seed and order of places, places that last about 8 seconds instead of 12 to 32, a fixed tempo, and a start at the difficulty of a run that is already well under way.

## Unfinished, or not checked

- **Never tried on a real phone.** The phone layout, touch steering and the lighter rendering path were tested in desktop Chromium's phone emulation only. On a slow phone the game lowers its resolution and then drops shadows; how well that works on real hardware is unknown.
- **Safari and Firefox are untested.** Neither could run WebGL2 on the machine this was made on.
- **Nobody has heard it.** The sound was checked by measurement (timing, loudness, spectra, the tunes as note names), not by ear.
- **No person has tuned the difficulty.** It was set with simulated players with shaky hands (`tools/test-people.mjs`): a first-timer lasts about half a minute, a very good player four or five.
- **Sound needs a click.** On desktop the game also starts if you only move the mouse for a couple of seconds; browsers then keep it silent until the first click or key.
- After about ten minutes (the 28th place) nothing new is unlocked. What stays new after that are the combinations: places, skies, paths, plates and dangers.
- **A rare stall at the start, not fixed.** On the machine this was made on (WSL2, headless Chromium through Mesa's D3D12 driver, load average around 150), about 1 start in 20 to 45 froze before the first picture. The GPU process was asleep on a lock with no CPU use, waiting on the first shaders: a deadlock in the driver, as far as I can tell. A trivial WebGL page did not do it in 50 starts, so this page does provoke it. It never happened once a run was going. If the browser restarts its GPU process the page reloads itself; otherwise reload by hand.
- The first load takes a few seconds on a busy machine, because the glazes are painted and the shaders compiled then.
