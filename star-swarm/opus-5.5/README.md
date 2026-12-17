# Swarmlight

*Stars, and the swarms that take them.*

A real-time strategy game with one verb. The map is a handful of stars. A star you own makes small bright
units by itself, and they circle it like fireflies. Your only order is **send units from one star to
another**. Units of different colours that meet cancel one for one — in open space, or in the swarm around a
star. Enough of them clear and claim an empty star, empty and break somebody else's, or — poured into your
own star — make it grow. The last colour left wins.

Everything is drawn and voiced in code: no images, no samples, no network after build.

## Run it

```
./build              # copies web/ to dist/ and plays one headless match as a self-test (needs Node ≥ 18)
./run --port 8080    # serves http://127.0.0.1:8080/
```

* `http://127.0.0.1:8080/` — menu over a live match between computer opponents. Pick opponents (1–5),
  how they think (easy / medium / hard) and a map, then **Play**.
* `http://127.0.0.1:8080/?film=1` — the film: a whole five-sided match between hard opponents, paced to be
  decided in under a minute, with sound, starting by itself.

### Headless matches

`window.__swarm.play(seed, sides)` plays a whole match without drawing, as fast as it can, and returns
`{ winner, seconds, orders }`:

* `sides` — 2 to 6 entries of `"easy"`, `"medium"`, `"hard"` or `"random"` (random sends random legal
  orders at the hard pace).
* `winner` — the **0-based index into `sides`** of the winning side (`-1` only if nobody won).
  `winnerSide` repeats the winner's kind (`"hard"` …) for convenience.
* `seconds` — game seconds the match lasted. `orders` — total orders given by all sides
  (`ordersBySide` has the per-side counts).
* The map is generated from `seed` for `sides.length` players. Matches are deterministic for a given
  seed and sides. There is a 20-minute game-time limit; if it is reached the strongest side wins.

The same function runs in Node: `node tools/bench.mjs 200 hard,random` plays 200 matches with seats
rotated and prints the tally; `node tools/pbench.mjs 50 hard,random 1 4` does the same on 4 processes.

## How to play

* **Drag** from a star of yours to any star: a swarm leaves. How many go is set by the bar on the right
  edge (drag it, scroll the wheel, or press `1`–`9`, `0` = all). Default is half.
* While you drag, the target shows how many you are sending and how many it **takes** (its swarm, plus
  its shell and claim) — counted from what is on screen.
* **Sweep** through several of your stars on the way, and all of them send.
* **Tap** a star, then tap where to go — easier with a thumb.
* **Drag a star out and back onto itself**, or tap it twice: its units dive into it and it grows a level
  (more production, a stronger shell). Small stars have one level, medium two, large three.
* `Space` pauses, `Esc` opens the menu.

What a star needs:

* **Empty (grey) star** — its grey garrison must be cancelled one for one, then your units dive in to claim
  it (the arc around it fills in your colour). Claims fade if you leave.
* **Somebody's star** — its swarm must be cancelled, then the star's shell (the arc in its colour) broken;
  it falls grey, a level smaller, and then must be claimed.
* Owned stars produce until their swarm is full; a full star is wasted production.
* Swarms that cross enemy swarms in open space fight there. Flying past an enemy star costs you.

### What to try first

1. *Play* with 1 opponent, **easy**, generated map. Take the two small stars next to your home first.
2. Feed your home once it is full — it grows from level 2 to level 3.
3. Then **hard**. Watch for it emptying a star to strike you: that star is now thin. Punish it.
4. *The Bridge* (2 sides) and *Crown* (3 sides) for maps with a clear idea.

## Maps

Generated maps are fair by symmetry: two sides get point-symmetric maps on a wide field, four sides get a
map mirrored across both axes (one side per corner), three, five and six sides get rotationally symmetric
maps on a disc. Every side's neighbourhood is an exact copy of every other side's. Each home gets two cheap
nearby stars; a heavy prize often sits in the middle.

Hand-made maps, each built on one idea:

| Map | Sides | Idea |
|---|---|---|
| The Bridge | 2 | Two clusters and one great star between them. Whoever holds the bridge sees every attack coming — and pays for it. |
| Crown | 3 | A heavy crown jewel in the middle, ringed by cheap stars. Rush it and your neighbours eat your home. |
| Archipelago | 4 | Four rich islands across wide dark water. Every attack is seen long before it lands, so timing beats size. |
| Pinwheel | 6 | Six arms curl inward. Your arm points straight at your neighbour's flank — and theirs at yours. |
| Gauntlet | 2 | A long corridor of beads. No flanks, only a front line — so the stars behind it are where you get stronger. |
| Dust | 5 | Dozens of tiny cheap stars and nothing big. A pure tempo race. |

## The computer opponents

They see what you see — the numbers on the stars, the arcs, the swarms in flight and where they are
heading — and act only through the same single order, one order at a time, at a human pace
(easy about one order every 1.7 s, medium every 1.0 s, hard every 0.6 s; random every 0.6 s).
They never get extra units. They differ in how they think:

* **Easy** reads only the numbers on the stars right now. It doesn't forecast or read swarms in flight
  (it only remembers its own recent sends so it doesn't send twice). It grabs the nearest star its biggest
  star can beat, helps a star only once enemies are already circling it, and grows or pushes out when a
  star is full.
* **Medium** forecasts every star: production, every swarm in flight, battles and sieges. It picks the
  order with the best value for its cost and saves up for a better target rather than dribbling units
  into lesser ones. It sends from one star at a time and defends only when a single star can save the
  threatened one. It has no risk model, so it can leave its own stars empty.
* **Hard** uses the same forecast and adds judgement: it keeps reserves against strikes it can see
  coming (counting help from its own nearby stars), expects defenders to reinforce, avoids flying past
  enemy stars, and checks whether a capture can simply be taken back. It combines several stars into
  timed strikes, sometimes opens with a feint at a neighbouring star, snipes stars an opponent has just
  emptied, defends with several stars together, grows stars only when safe, moves idle rear armies to the
  front, and gets restless when its stars sit full, which breaks stand-offs.

Measured with `node tools/pbench.mjs` (2-sided generated maps, seats alternated):

| Match | Games | Result |
|---|---|---|
| hard vs random | 200 | hard wins 200 (100%), average 92 s |
| hard vs easy | 80 | hard wins 80 (100%) |
| hard vs medium | 60 | hard wins 53 (88%) |
| medium vs easy | 40 | medium wins 40 (100%) |

A two-sided headless match takes about 0.4 s (hard vs random) to 2 s (hard vs medium) of wall time.

## Under the hood

* `web/js/sim.js` — deterministic simulation at 30 ticks/s. Every unit is a particle with position and
  velocity in typed arrays (up to 24 000). Units orbit, travel in streams, notice enemies within a few
  units of distance through a spatial grid, pair off and fly into each other. Star battles pair units at a
  rate proportional to the smaller side, so big battles take a couple of seconds to burn through.
* `web/js/ai.js` — opponents. `web/js/maps.js` — generators and hand-made maps.
* `web/js/render.js` — WebGL2: a painted nebula background, territory light, motion trails accumulated in a
  world-space half-float buffer, additive point-sprite units, star bodies, and a three-level bloom.
* `web/js/audio.js` — Web Audio: an evolving pentatonic pad that swells with the fighting, glassy ticks for
  annihilations, bells for captures. All synthesized.
* `web/js/main.js` — menu, input (pointer events: mouse, touch and pen alike), HUD, film director.
* Rendering is interpolated between simulation ticks, so it is smooth at any refresh rate.
* A match against the computer starts with a two-second pause to look at the map, and a faint ghost
  drag shows the first move until you make one. While you play, your stars show how many enemy units
  are flying at them; hovering a star tells its size, level and output.
* Debug URL flags: `?capture=1` stops the clock and exposes `__swarm.advance(dt, n, noDraw)` for
  frame-exact recording (used to render test clips here); `?skip=N` fast-forwards N game seconds;
  `?film=1&sides=hard,easy&seed=x` films another match.
* `tools/` — `bench.mjs`/`pbench.mjs` (tallies), `trace.mjs` (a match with the AIs' reasoning logged),
  `fuzz.mjs` (random side counts and kinds), `filmsearch.mjs`, `filmtime.mjs`.

## Unfinished / honest notes

* **Free-for-all judgement.** Hard is clearly the strongest one-on-one, but in mixed three-way games
  (hard, medium, easy together) medium won more often than hard in testing: hard tends to get drawn into a
  wearing-down fight with one neighbour while the third side grows. Not fixed.
* **What the AI reads.** The opponents read the target star of each travelling unit directly. On screen
  every swarm flies in a straight line at its target, so this is what a watching player sees, but it is
  read exactly rather than estimated from the trajectory.
* **Sound needs the browser's permission to autoplay.** The film and menu start their sound by
  themselves where autoplay is allowed; under Chrome's default policy sound begins at the first click
  or key press.
* **Performance was measured, not watched.** This machine had no GPU, so the WebGL2 renderer was only
  run in software (a few frames per second) to check correctness and to render test clips frame by frame.
  What was measured: in the busiest stretch of the film (five opponents, ~2.7k units, ~4× speed) the
  main-thread cost per frame — simulation, opponents thinking, unit upload, HUD — had a median of about
  1.5 ms and a 95th percentile of about 7 ms, on this shared, heavily loaded machine. The GPU side is a
  handful of full-screen passes and one point draw. But a 60 fps run on real hardware was not observed.
* **The film is paced.** It is a real match between five hard opponents (seed `film-10`, chosen with
  `tools/filmsearch.mjs` for a late leader and many big battles). It opens 30 game-seconds in, with the
  expansion already under way, then runs between about 1.2× and 6× speed — slower whenever a battle is
  on — so the 4-minute match is decided around 52 seconds in (`tools/filmtime.mjs` replays the pacing).
  Simulation work per frame is capped at ~9 ms so opponents thinking can't stall a frame; the backlog
  is caught up on the next frames.
* **Hand-made maps** are fair by symmetry; whether each one's idea plays out as intended was checked
  only with computer-vs-computer matches.
* WebGL2 is required; there is no fallback renderer. No fog of war, no replays, no online play.
