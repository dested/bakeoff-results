# MURMUR — stars, and the swarms that take them

A real-time strategy game with one verb. The map is a handful of stars. A star you own breathes out small bright motes. You can do exactly one thing: **send motes from one star to another**. Motes that meet cancel one for one. Enough of them claim an empty star, break and take somebody else's, or feed your own so it grows. The last colour left wins.

Everything on screen is simulated: every mote has a position, a velocity and a target and is drawn individually (several thousand in a normal match, close to ten thousand in six-side games).

## Run it

```
./build              # checks every module parses and plays one headless smoke match (no dependencies to install)
./run --port 8080    # serves http://127.0.0.1:8080/
```

Needs only Node (any recent version). No packages, no bundler, no network at run time: the browser loads the ES modules in `web/` as they are.

- `http://127.0.0.1:8080/` — the game.
- `http://127.0.0.1:8080/?film=1` — the film: one whole match between four `hard` players on *Crossroads*, playing itself with sound and no input. The opening passes as a time-lapse, the four-sided war is watched in real time, a second time-lapse carries it to the last quarter minute, and it ends when one colour is left. Amber's orders are drawn as the same drag a player makes. (`?film=1&seed=<n>` or `&map=<id>` plays any other match straight through.)

## How to play

You are **amber**.

- **Drag** from one of your stars to any other star. Motes leave when you let go.
- **How many** is decided by where you let go on the target: the **centre** sends all, the **inner ring** half, the **outer ring** a quarter. The label shows the count and, for a star that is not yours, what it would take right now.
- **Sweep** across several of your stars on the way and they all send.
- **Tap** one of your own stars to **feed** it: motes sink into it, first healing it, then growing it (three levels; each level makes motes faster and has more hit points).
- `Esc` / `P` or the `II` button pauses and opens the menu. `M` or `♪` mutes.

Works with a mouse or one thumb. On a portrait phone the sky turns on its side.

Reading the board: the number under a star is its owner's motes in orbit (for an empty star, what is left to claim it). The dashed arc is hit points, the thin rings are its level, the faint inner arc is growth. A number above a star is attackers already there. Spinning arcs around one of your stars mean something is on its way to it. The hairline along the top edge is the balance of power.

### The rules, all of them

- Stars come in three sizes. Bigger ones make motes faster, cost more to claim and are tougher.
- An owned star makes motes until its owner reaches their supply (each star you hold adds to it).
- Motes of different colours within touching distance cancel one for one, in flight or in orbit. A swarm that flies past an enemy star loses motes to it.
- Motes that reach an **empty** star add to their colour's claim (or first wear down someone else's claim). Claim full: the star is yours, at half hit points.
- Motes that reach an **enemy** star's core take off one hit point each. At zero the star goes empty and loses a level; whoever landed the last blow starts with its claim half full, and the old garrison tries to take it back.
- Hit points creep back after a few quiet seconds. A siege that falls short is wasted.
- Motes in flight cannot be recalled or redirected. Distance is commitment.

## What to try first

1. Open the page and press **Play**: *Generated*, 2 sides, `hard`. Take the two stars next to your home, then look at what the other side left thin.
2. Try `easy` once to learn the dial, then *The Narrows* or *Two Rivers* on `hard`.
3. *The Wheel* (six sides) or *Crossroads* (four) to see what the others do to each other — and how many motes fit on a screen.
4. `?film=1` with the sound on.

## The computer players

All of them read only what is on the screen (star states, how many motes are in orbit, how many are flying toward which star and how far away they are) and all of them have the same hands: at most one order every 0.5 s, a 0.28 s delay between deciding and the order landing, and only the three amounts a player has (quarter, half, all). Nobody gets free motes, extra speed or hidden information. They differ in how they think:

- **easy** looks at one of its stars at a time, hesitates, counts only what is there right now and forgets most of what a siege costs. It never defends.
- **medium** weighs every star but only the present moment: no travel time, no arrivals, one source per attack, generous margins, slow to react to a raid.
- **hard** plays the arrivals forward: for every star it forecasts who will own it when its own motes would land, counting production, everybody's swarms already in flight and their order of arrival. It times several stars to land together, keeps a guard where enemy stacks are close, reinforces in time or lets a lost star go, hits a star whose garrison just left, shows a small force at one star before the real strike lands on another, and in games with more than two sides picks on whoever is already busy.
- **random** gives any legal order at the same pace.

## Maps

Generated maps (`Generated`, 2–6 sides, any seed) are built from one side's stars copied by symmetry (half-turn for 2, both mirrors for 4, rotation for 3, 5 and 6), so every side has exactly the same sky.

Seven hand-made maps, each with an idea:

| Map | Sides | Idea |
|---|---|---|
| The Narrows | 2 | One road with a rich star in the middle, and one quiet star each, far off the road. |
| Two Rivers | 2 | Two lanes far apart: you cannot be strong in both. |
| The Long Dark | 2 | Rich homes, a wide empty gap; every strike is seen coming. |
| The Crown | 3 | Three jewels in the middle; reaching for them turns your back on two neighbours. |
| Crossroads | 4 | Safe corners, four gates, one star in the middle everybody can hit. |
| Pinwheel | 5 | Arms that curl toward the next side's back: your prey is not your predator. |
| The Wheel | 6 | A rim of six with a hub; watch who is fighting whom. |

## `window.__swarm`

```js
window.__swarm.play(seed, sides)
// e.g. window.__swarm.play(7, ["hard", "random"])
// → { winner, seconds, orders, ordersBySide, timedOut, map, units, kills }
```

Plays a whole match on the generated map for that seed and that many sides, without drawing, synchronously. `winner` is the index into `sides`, `seconds` is match time in game seconds, `orders` is the total number of orders given (`ordersBySide` splits it). A match still undecided after 900 game seconds is called for the side that is ahead (`timedOut: true`). An optional third argument `{ map: "wheel" }` uses a hand-made map instead. The same code runs under Node: `node tools/eval.mjs hard,random 200`.

## Measured

All with `node tools/eval.mjs` (the same `play` the page exposes; seats are rotated so nobody benefits from a seat). Head-to-head on generated two-side maps:

| Match | Result | Average length |
|---|---|---|
| `hard` v `random` | **200 / 200** | 87 s |
| `hard` v `easy` | **93 / 100** | 160 s |
| `hard` v `medium` | 46 / 60 | 224 s (one game undecided at the 900 s limit) |
| `medium` v `easy` | 46 / 60 | 225 s |
| `medium` v `random`, `easy` v `random` | 40 / 40 each | 105 s |
| `hard` v `hard` | 13 : 17 by seat-rotated label | 237 s (one of 30 undecided at 900 s) |

More than two sides:

| Match | Wins |
|---|---|
| `hard, medium, easy, random` | 28 / 1 / 11 / 0 of 40 |
| `hard, easy, easy` | 15 / 4 / 5 of 24 |
| `hard, medium, medium` | 6 / 11 / 13 of 30 — **hard is not the best here**, see below |
| six `hard` | all finish but one of 8 (average 481 s) |

Two identical `hard` players win from seat 0 in 122 of 240 games (it was 140 of 240 before a handedness asymmetry in the orbits was found and fixed).

Speed: one simulation step costs 0.3–0.7 ms with 5,000–9,000 motes (Node, one thread); a `hard` v `random` match plays in about 0.3 s, a six-`hard` match in a few seconds. Results are identical in Node and in Chromium for the same seed.


## What is in the folder

| Path | What |
|---|---|
| `web/js/sim.js` | The simulation: motes, stars, combat grid, the one order. Deterministic, fixed 30 Hz step. |
| `web/js/ai.js` | The four kinds of computer player. |
| `web/js/maps.js` | Seeded symmetric generator and the hand-made maps. |
| `web/js/match.js` | A sim plus its players; headless `play`. |
| `web/js/render.js` | WebGL2 renderer: instanced motes, trails, bloom, star instruments, sparks. |
| `web/js/audio.js` | All sound, synthesised with Web Audio: a slow drone, bells for stars, rain for battles. |
| `web/js/main.js` | Loop, input, HUD, menu, film. |
| `tools/` | Node scripts used for tuning: `eval.mjs` (win rates), `perf.mjs` (step cost), `narrate.mjs` / `trace.mjs` / `why.mjs` (reading what the players do), `film.mjs` / `film2.mjs` (choosing the film's match). |
| `web/dev/` | Stand-alone harness pages for the renderer and the sound. |

## What is unfinished, and what I could not check

- **Nobody has played it.** There was no person in the loop: the opponents were tuned by playing each other, the input was tested with scripted pointer events (mouse and touch emulation, landscape and portrait), and "is `hard` fun to play against" is untested. It may well be too fast for a first game; `medium` is there for that.
- **Nobody has heard it.** The sound was built and levelled by measurement only (peak about -9 dBFS, mean about -23 dBFS in a recording of the film page, spectrogram checked for harshness). The timbre is as designed, not as auditioned.
- **Never seen on a GPU.** The renderer was developed on a software rasteriser at 2–15 frames a second. The CPU side is measured (above), the shaders are simple, and there is an automatic fall-back to a cheaper mode on slow devices (not used in the film), but real 60 fps on real hardware is unverified, as is the exact pacing of the film's two time-lapses (they are budgeted per frame and should take about 3 and 5 s). The film was checked frame by frame on a fixed clock, where the last colour is left at about 48 s; with time-lapses of the expected length that becomes about 51 s, and a much slower machine would push the ending past the minute.
- **Film sound depends on the browser letting a page make sound without a click.** The page creates its audio context at load and keeps trying to resume it; if the browser's autoplay policy forbids it, the film is silent until the first input.
- **`hard` in games with more than two sides** wins a mixed table and beats two `easy`, but between two `medium` players it wins only about one game in five: it wins wars and the bystander grows. Its two-side play is where the work went.
- **Stalemates:** about one two-side `hard` mirror match in thirty is still undecided after 15 minutes of game time.
- **Feints** exist (a small force shown at one star just before a timed strike on another) and fire a few times a match, but I never measured whether they pay.
- Five- and six-side maps are built on a circle so they are fair, which leaves the edges of a wide screen empty.
- No colour-blind palette, no saved games or replays, no settings beyond mute, no online play.

