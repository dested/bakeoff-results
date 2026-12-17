# Cellar Door

A tower defense game on an old cellar workbench. The Mother is a hundred-year-old culture in a crock, and everything in the cellar wants to eat her. Keep the pests off her for thirty nights with what is on the shelf: a pepper mill, honey, brine, a candle, ginger beer, koji, vinegar and a chili mortar.

One map, 30 nights, 8 jars with 32 upgrades, 13 kinds of pest. It runs in the browser and loads nothing from the internet.

## Run it

```
./build               # installs packages and bundles into dist/
./run --port 8080     # then open http://127.0.0.1:8080/
```

| Address | What it does |
|---|---|
| `/` | The game |
| `/?film=1` | A 60-second film that plays itself |
| `/?watch=1` | Replays the whole of `win.json` at the normal view |
| `/?q=low` | Lighter graphics for slower machines |

## What to try first

1. Start with a Pepper Mill on an inside corner of the flour trail. A jar there covers two stretches.
2. Read the panel at the top right before each night. It names what is coming, how it behaves and which way it comes in.
3. When something gets in, read the red note on the left. It says why, with a number, and what would have helped.
4. Put Honey where a Chili Mortar can reach, or Brine where a Vinegar Carboy can. Flavours that meet do more than either alone.
5. Night 12 opens a crack in the back wall, which skips half the trail. Have something on the last bends by then.

### Flavours that meet

| | |
|---|---|
| Salt + sour | **Pickled**: takes 50% more damage, and cannot heal, sprint, web or squeal |
| Honey + fire | **Caramel**: stops dead for a moment and loses a tenth of its health |
| Honey + fizz | **Froth**: bursts onto everything beside it |
| Brine + fire | Brine puts the fire out. Keep them apart |
| Any jar beside a candle | Works faster, but moths come for the candle |

### Keys

| Key | |
|---|---|
| `1`–`8` | Pick a jar (hold `Shift` to keep placing) |
| `Space` | Start the night, pause, carry on |
| `F` | Speed: 1×, 2×, 4× |
| `Q` / `E` | Upgrade the chosen jar, left or right branch |
| `T`, `X`, `Tab` | Change aim, sell, next jar |
| `Z` | Undo. Gives everything back until time moves again |
| `A`, `M`, `H`, `U` | Auto-start nights, sound, help, hide the interface |
| Mouse wheel | Look closer |

## Playing from a script

```js
window.__td.play(seed, orders)   // → { wave, lives, won }
window.__td.towers               // ids, costs, upgrades
window.__td.spots                // every place that can be built on
```

An order is `{ wave, action, tower, x, y }`.

- Orders run in list order. Each waits for its wave, then until there is enough sugar, and nothing overtakes it. Impossible orders (a taken spot, an unknown name) are skipped.
- For `upgrade`, `tower` can be the upgrade's id, such as `"balsamic"`. With just the tower id it takes the branch already chosen, or the first branch. `path: "a"` or `"b"` also works.
- `wave` in the result is the night it ended on.
- Two extras: `action: "aim"` with `tower` set to `first`, `strong` or `last`, and an optional `t`, the tick within the night (30 a second). The end screen's "Copy this run as a script" button uses both, so a game played by hand can be replayed exactly.
- `window.__td.trace(seed, orders)` runs the same game and adds what got in, why, and what each jar did.

The game you play and the game a script plays are the same code (`src/sim`), stepped 30 times a second with its own random numbers.

## Is it fair?

`bun dev/balance/check.ts` tests the balance in about a minute and a half. The last run:

| Claim | Measured |
|---|---|
| `win.json` wins seed 1, only just | Wins with 8 of 20 lives left. 89 orders, all carried out |
| `lazy.json` loses | Loses on night 11 with nothing but Pepper Mills |
| One kind of jar everywhere loses by night 15 | All 8 kinds, 36 ways of building and upgrading each, on 5 seeds. Pepper gets furthest: night 15 |
| A thoughtful first game ends around night 20 | Median night 21 over 60 simulated games. 3% were won |
| A good player can win | 42% of 60 simulated games, usually with 10 or 11 lives left |
| Flavours are better together than apart | Pickled 1.14 times the damage, Caramel 1.06 to 1.68, Froth 1.40. Brine with fire 0.90 |

The "players" are bots. The first-timer reads the preview and spreads upgrades around. The good one plans three nights ahead and stacks jars where the trail passes twice. No person has played it through.

Seven different styles have won so far: Storm Lantern and Burning Glass, Bloom, Vintage planted early, Chili Crisp with Honey, Atomiser mist, Salt Crust crystals, and Coarse Grind. No jar is mandatory: each of the eight has been left out of a winning run. The two hardest to do without, Brine and Vinegar, are in `dev/balance/builds`.

## How it is put together

| | |
|---|---|
| `src/sim` | The rules. No drawing, no browser |
| `src/render` | The table, jars, pests, effects and lens, in three.js. All models and textures are made in code |
| `src/audio` | Music and sound, synthesised in code |
| `src/ui`, `src/game.ts` | The interface, input and time |
| `src/film.ts` | The film. It runs the real game through `win.json` and cuts to moments it finds there |
| `dev` | Balance bots and the icon maker. Not part of the build |

## What is unfinished

- **The ceiling is higher than "only just".** A long automated search finds builds that take no damage at all, and 4 of the good bot's 25 wins were flawless.
- **Two styles have not won yet:** long-range Pepper on its own, and Pickle as the only plan.
- **Late nights are long.** The slowest take about 100 seconds at 1×, because slugs and queens walk the whole trail. Use 4×.
- **The sound was checked by measurement, not by ear:** loudness, clipping and harmony.
- **Sound may wait for a click.** Chrome blocks sound on a fresh page unless it is told to allow it. The game and the film start anyway, and the sound joins at the first click or key.
- **Made for a desktop screen and a mouse.** There is no touch layout.
