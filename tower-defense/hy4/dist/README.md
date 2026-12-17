# Hothouse: Night Bloom

A deterministic, single-map, 30-wave tower defense game about the last garden on earth.
It lives inside a glass ark at night; the Blight is eating its way in. Seven kinds of
gardener, eleven kinds of pest, and a difficulty curve that punishes a lazy plan.

Everything is drawn with Canvas 2D and synthesized with WebAudio. There are no external
assets, fonts, CDNs or network calls at runtime.

## Build and run

```
./build                # produces dist/ from a clean checkout (needs Node only)
./run --port 8123      # serves http://127.0.0.1:8123/ until stopped
```

Open `http://127.0.0.1:8123/` to play. `http://127.0.0.1:8123/?film=1` starts the
film: a fresh 1920x1080 window plays the winning script by itself, at ~28x, and reaches
the wave-30 victory at about 55 seconds with sound. Audio autoplay depends on Chrome's
autoplay policy; the game creates the AudioContext immediately and keeps trying to
resume it, and unlocks on any pointer/key input.

`./build` also recomputes the film's pacing from `win.json`, so the film always finishes
inside the 60-second recording.

## What to try first

Press Enter, then **1** and click a pad near the path. The game starts paused: place a
few gardeners, press Space to let wave 1 run. When a wave clears it pauses again; build,
undo with Ctrl+Z, then press N (or Space) for the next wave.

Then read the **Codex** (H or `? CODEX`): it lists every tower's two upgrades, every
pest's counter, and the combos that win arguments. The right-hand desk shows the wave
composition, what you can afford, a LEAK WATCH with ETAs to the gate, and FIELD NOTES
that say *why* the last pest leaked ("shrouded in darkness", "plating soaked the hit",
"nothing ever hit it").

First interesting decisions:
* Wave 2 brings **Plated Scarabs** — flat plating soaks every small hit. Wave 4 brings
  **Iron Beetles** with 45% resistance. Wave 6 brings **Shade Moths**, which lose 80% of
  incoming damage until a **Storm Lantern** lights them.
* A **Scarecrow** does no damage at all, but panics pests into taking +35% damage and
  quartered armour. A **Mycelium Net** does no damage either; it links nearby towers
  for fire rate, and with Light Relay conducts lantern light to the whole network.
* The map's serpentine path doubles back on itself. Pads near (13,7) and (14,7) cover
  several lanes at once — those are the pads worth arguing about.

Controls: `Space` pause/resume, `1`-`7` pick a tower, `U` upgrade selected, `S` sell,
`Ctrl+Z` undo (only within the same pause), `N` next wave, `[` / `]` or the HUD buttons
for 1x/2x/4x, `M` mute, `H` codex, `Esc` cancel, `R` restart. Clicking shop rows and
upgrade rows works too; right-click sells.

## The script interface

`window.__td.play(seed, orders)` runs a whole game headlessly, as fast as possible, and
returns `{ wave, lives, won }`. `wave` is the last wave started (30 on a win). The
simulation is a fixed 1/60-second step with a seeded PRNG and no wall-clock dependence,
so the same seed and orders always give the same result.

`orders` is a list of `{ wave, action: "build" | "upgrade" | "sell", tower, x, y }`.
Orders for a wave are applied in list order at that wave's start, after the wave stipend
is paid. Invalid orders (bad spot, occupied pad, not enough credits) are skipped and
recorded; they never crash the run.

* `window.__td.towers` — array of `{ id, cost, role, damage, rate, range, blurb, upgrades }`.
  Also `towersById` and `costs` for convenience, and `upgrades` for all 14 upgrade ids.
* `window.__td.spots` — array of `{ x, y }`, the 307 buildable pads in grid coordinates
  (25 columns x 15 rows, cell 48px). `x` is the column, `y` the row.
* `__td.upgrades` lists `{ id, tower, name, cost, desc }`. An `upgrade` order's `tower`
  may be an upgrade id (e.g. `"relay"`) or the tower's id (buys its next unowned
  upgrade in order).
* `__td.state()` is the live game's state; `__td.lastRun()` returns the headless run's
  leak log, wave-by-wave credits, order log and damage stats — useful for writing a
  better script. `__td.debug()` exposes timing/audio state.

`win.json` (135 orders) wins seed 1 with 5 of 22 bloom integrity left.
`lazy.json` (74 orders) builds only the 55c Mister as often as it can afford it, on the
best-coverage pads, and loses on wave 14.

## Balance, honestly measured on seed 1

| Script / plan | Result |
|---|---|
| Only cheapest tower (`lazy.json`) | loses wave 14 |
| Any *single* tower type spammed everywhere, no upgrades | loses wave 3 (support towers) to wave 15 (beehive / compost / lantern) — nothing gets past 15 |
| Mixed towers, no upgrades | loses wave 15-17 |
| Mixed towers, six upgrades | loses wave 15 |
| A good mixed line with all 14 upgrades | wins wave 30 with 1-8 lives |
| `win.json` | wins wave 30 with 5 lives |

So: mono-tower spamming is dead by 15, a first reasonable mixed plan falls around
15-20 and the FIELD NOTES tell you what to change, and a tuned combination wins but only
just. The two winning lines we found (different tower orders, same 45 pads) finish with
1 and 5 lives, which is the argument the game is built around.

The seed matters: the PRNG drives wasp dodges and effigy fear, and that changes income,
which changes what a script can afford. Seeds 1, 2, 4 win with `win.json`; seeds 3 and 5
do not. That is intentional — `play(seed, orders)` is a reproducible *experiment*, not
a promise that one script wins every seed.

## What is unfinished

* There is one map only (by design). No save games, no campaign, no difficulty settings.
* Sound is synthesized and deliberately spare; audio autoplay is at the mercy of Chrome's
  policy (it works with `--autoplay-policy=no-user-gesture-required`).
* The film plays `win.json` on seed 1 only; it is the real game running at speed, with no
  camera cuts, slides or overlaid captions.
* No WebGL/WebGPU is used; Canvas 2D was enough and keeps the simulation and the picture
  in sync. High-DPI scaling is capped at 2x.
* `tools/` contains the Node balance harness used to tune the waves (`tools/balance.mjs`,
  `tools/claims.mjs`, `tools/makejson.mjs`). It is not needed to build or play.
