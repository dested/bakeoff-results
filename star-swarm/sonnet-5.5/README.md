# STARS — and the swarms that take them

A real-time strategy game made of almost nothing. The map is a handful of stars. A star you own makes small
bright units by itself. You have **one order**: send units from one star to another. Units of different colours
meet and cancel out one for one. Enough of them take an empty star, take one away from somebody, or make your
own star stronger. The last colour left wins.

Plain JavaScript, no dependencies, no assets: the picture is WebGL2, the sound is synthesized live with Web Audio,
the maps are generated or hand-built, the opponents are code. Everything works offline.

## Run it

```
./build            # checks the checkout and runs a quick self-test (nothing to download or compile)
./run --port 8080  # then open http://127.0.0.1:8080/
```

Desktop Chrome (WebGL2) is the target. It also works with touch (one thumb) and on phones.

## What to try first

1. Open the page. The menu floats over a live match. Press **Play** (defaults: generated 2-player map, medium opponent).
2. **Drag from one of your stars (the cyan one) to a grey star** — a drag chooses *where from* and *where to*.
   The line shows how many units will go. Take the empty stars near you first: the early game is a land grab.
3. **How many?** `1 2 3 4` (or the mouse wheel, or the ¼ ½ ¾ All buttons at the bottom) choose ¼, ½, ¾ or all of the
   star's garrison. Neutral stars show what they cost to take; yours show their garrison.
4. **Sweep**: start a drag on one of your stars and pass over more of your stars on the way — all of them send.
   (`A` selects all of your stars; click/tap a star, then click/tap a target works too, so one finger is enough.)
5. Try **Hard**. Then try the hand-made maps — each has one idea (see below).
6. `?film=1` plays a self-running match for the film (see below).

Keys: `1–4` amount · `A` select all · `Esc` clear / pause menu · `Space` pause · `S` speed (1×/2×/4×) · `M` mute · `F` fullscreen.
Hover a star for its level, production, capacity and what it costs to take (the grey numbers on empty stars are that cost, with one to spare).

## Where the depth comes from (one verb, no menu)

* **Distance is delay.** A stream takes seconds to arrive; the star you attack keeps producing meanwhile, and the star you sent from is thin while it's away.
  The ETA shows next to the number while you drag.
* **Timing.** Streams from two stars land together only if you launch the far one first. Arrive in a trickle and the defenders (and their production) eat you piece by piece.
* **Where you are thin.** Every number is visible: an enemy that just launched half its garrison at someone else has just told you where to strike.
* **What the others do to each other.** Units cancel everywhere, so two enemies' streams crossing destroy each other; the last unit to land takes the star, so
  letting two rivals weaken each other and arriving at the end is a real play.
* **Full stars waste.** A star at capacity stops producing. Spend the surplus on attacks, or send it to another full star to level it up.
* **Don't strip your home.** The AIs keep reserves; so should you.

## The rules (all of them)

* A **star** has an owner (or none), a **level 1–4**, a **garrison** (the units orbiting it) and **integrity** (the ring).
  Owned stars make units (faster at higher levels) until the garrison reaches the star's capacity.
* **Units that meet an enemy unit both vanish.** That happens anywhere: mid-flight, at a star, in orbit.
  There are no hit points, no second unit type, nothing else.
* Your units arriving at a **star that isn't yours** fight its defenders in orbit. When no defenders are left they
  land and wear its integrity down; at zero it changes hands (the last unit to land owns it). Empty stars just have
  a capture cost, some are guarded by grey units.
* Units arriving at **your own** star join its garrison; when it is already **full** they are absorbed instead and
  feed its core — fill the core and the star levels up (bigger, faster, holds more).
* Everything takes time: units fly at a fixed speed, so distance is delay. An order launches in a stream.
  What you send is not coming back, and your star is thinner while it's away.
* A colour is out when it has no stars and no units. Last colour left wins (a match that drags on 14 minutes
  is decided by strength).

## The opponents

`easy`, `medium`, `hard` — and `random` (random legal orders at the same pace; the baseline). They **see and do only what a
player can**: star owners, levels, the garrison numbers on the stars (misjudged by a level-dependent error), and the
streams of units in flight (noticed after a reaction delay, sometimes missed). They give **one order at a time**, one of the
four amounts, with a minimum gap between orders (≈ 2.2 s easy, 1.7 s medium, 0.85 s hard, a drag through several stars
costs a bit more). No extra units, no faster production, no peeking. (When a person is playing, the computer colours wait three seconds
before their first order so you can read the board; headless matches and the film don't wait.)

What differs is how they think:

| | easy | medium | hard |
|---|---|---|---|
| model of the future | none — looks at right-now numbers | projects production and arriving fleets | projects production, arrivals, regrowth |
| targets | nearest feasible, one source | value ÷ cost ÷ time, 2 sources | same plus punishing a star that just emptied itself, up to 4 stars synchronised to land together |
| defence | slow to notice, small reserve | reacts to fleets it noticed | predicts a loss at a star and reinforces in time, keeps reserves against nearby enemies |
| logistics | none | feeds full stars, reinforces the front | same, faster |
| mistakes | often misjudges and wastes units | sometimes; holds a grudge (over-values retaking a lost star) | rarely: misjudged amounts, missed fleets, over-extension, a grudge too |
| tricks | — | — | now and then sends a small decoy stream at a neighbouring star a couple of seconds before the real blow |

`tools/arena.mjs` plays them off against each other headlessly (`node tools/arena.mjs 100 hard random`).
Measured headless (seats alternated, different seeds each run): **hard beats random 200/200** (and 60/60 against two randoms at once),
hard beats easy 100/100, hard beats medium 55/60, medium beats easy (60/60 in the last run), easy beats random only 47/60 (it is meant to be beatable).
A 4-hard free-for-all is split evenly by seat.
(`node tools/arena.mjs 200 hard random` reproduces the first line in about a minute.)

## Maps

Generated maps (`seed`, 2–6 sides) are built from a symmetry group (rotations / reflections), so **every colour starts with
exactly the same surroundings** — tools/selftest.mjs verifies that for every generated and hand-made map it builds.
Hand-made maps, each with one idea:

* **Twin Suns** (2) — two huge guarded suns above and below the middle. Whoever takes both snowballs.
* **The Long Road** (2) — a causeway of small stars end to end plus side pockets: a war of lanes.
* **Three Rivers** (3) — each home's richest neighbour star sits beside the next player. Hit your neighbour and the third profits.
* **Four Corners** (4) — homes in the corners, bridge stars between neighbours, a guarded jewel in the middle. Nobody faces anybody.
* **Pinwheel** (5) — spiral arms curl toward the centre and into the next player's arm. Rich ground is always near someone else.
* **The Hive** (6) — six homes around a wheel; the hub is worth four stars and costs a hundred units to open.
* **Hourglass** (2) — rich pockets around each home, one narrow neck between them: turtle or rush.

## The film

`/?film=1` starts a self-playing match: four `hard` colours on a generated map (seed 38, picked with `tools/filmscan.mjs` for a four-way
fight that turns into one colour's swarm sweeping the board), the first 80 s silently fast-forwarded, then played as a time-lapse that eases from
2.6× to 2.2× with a very slow camera drift and a fade-in. It is the real game running — same sim, same renderer, same AI, same sound; the only
chrome is the scoreboard the game always has (the orders you see fading across the board are the AIs' own orders). The audio tries to start on
its own and retries until the browser allows it (Chrome's `--autoplay-policy=no-user-gesture-required` makes that immediate). If the match
ends before the recording does, it restarts with the next film seed. Everything is deterministic: the same seed is the same film.

## Headless: `window.__swarm.play(seed, sides)`

```js
window.__swarm.play(7, ['hard', 'random'])   // → { winner: 0, seconds: 84.7, orders: 163, ordersBySide: [90, 73], stars: [16,0], units: [...] , timedOut: false }
```

Plays a whole match without drawing, as fast as it can (≈ 0.2 s for a 2-side match). `sides` is a list of `"easy" | "medium" | "hard" | "random"`;
`winner` is the index into that list (−1 = nobody). The map is generated from the seed for that number of sides. Fully deterministic.

## Dev tools (`tools/`)

`selftest.mjs` (run by `./build`: map fairness, determinism), `arena.mjs` (AI vs AI win rates), `filmscan.mjs` (rank seeds by drama),
`mapcheck.mjs` (star spacing of the hand-made maps), `fuzz.mjs` (invariants over random matches), `bench.mjs` (cost per tick),
`render/`, `audio/` (headless Chrome test rigs; they expect `playwright-core` in `/tmp`).

## Under the hood

* `public/js/sim.js` — the simulation: 30 ticks/s, struct-of-arrays, spatial-hash collisions, up to 24,000 units. Each unit is a real particle:
  it orbits, flies in a streaming flow (own speed, lateral weave), annihilates its first enemy contact. About 0.3 ms per tick at 3,000 units.
* `public/js/ai.js` — opponents. `public/js/maps.js` — generator and hand-made maps. `public/js/match.js` — `createMatch`, `play`.
* `public/js/render.js` — WebGL2: instanced glow sprites for every unit, bloom, procedural background. `public/js/audio.js` — procedural ambient engine.
* `public/js/main.js` — game loop, input, menu, film. `server.mjs` — the static server behind `./run`.

## Unfinished / honest notes

* Hard is hard *for the tuning I could do in one sitting*: it has no model of one particular human's habits, and its feint is a
  simple decoy, not a bluff it adapts to how you respond. It never plans more than one target ahead.
* Multi-colour games (4–6 sides, all hard) can settle into long mutual attrition; they are cut off at 14 minutes and decided on strength.
* Touch: one finger is enough (drag, or tap-tap). On a portrait screen the board is turned a quarter so it fills the tall screen; rotating the device mid-match doesn't re-lay it out.
* Audio was tuned by measurement (loudness/peak/spectrum), not by ear. The browser may refuse to start sound without a click; the film
  retries until it is allowed.
* The renderer was developed and checked on software GL only; per-frame JS cost is measured (≈1 ms), GPU time is not. If the frame rate
  collapses the page lowers the effects quality by itself (never in film mode).
