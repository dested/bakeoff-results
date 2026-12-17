# Rules: what an ant knows and does

Everything an ant decides is in `src/sim/brain.js`. That file imports only arithmetic
(`dmath.js`), and `./build` fails if it ever imports anything else. What it is given is
built in `src/sim/senses.js`. Everything it can do about it is applied in
`src/sim/world.js`.

Lengths are in ant body lengths, times in seconds, forces in "one ant's pull". The world
steps 60 times a second, and every ant senses and decides on every step.

## Inputs: everything an ant reads

All directions are bearings from the ant's own body (0 is straight ahead). An ant is never
given a position, a compass heading, the load's angle or centre, a map, a slit, a wall
beyond its reach, or the nest.

- **Time since it last thought** (`dt`).
- **How far its own body turned** since then (`turned`). This is its own movement, and it
  includes being swung round by the load it holds.
- **Scent** at four points on its body, 0.6 out: front, back, left, right. Each reading has
  1.4% noise, which is about the size of the real difference between them.
- **The nearest wall** within 3 body lengths: bearing and distance. Nothing if none.
- **Walking only, a free place to take hold** within 6: bearing and distance. Not seen
  through walls or round the far side of the load.
- **Holding only, `square`:** which way points straight out from the surface in its jaws.
- **Holding only, `moved`:** which way, and how fast, the spot it holds is moving. This is
  its own movement felt through the load, with a little noise.

The brief also allows feeling the pull through the load. No rule reads any force. An ant
judges resistance only by trying and seeing whether its spot moves.

## Memory: everything an ant carries over

- `want`: the direction it would like the load to go, as a bearing from its own body. It
  subtracts its own turning each step, so the intention stays put while the body swings.
- `fresh`: how much longer it trusts its own nose over the crowd.
- `stall` and `patience`: how long it has got nowhere, and how long it will put up with that.
- `hand`: left or right, which way it tends to turn at a wall.
- `pulling`, `doubt`, `reaction`: its current role, and its hesitation before changing it.
- `rest`: how long after letting go before it will take hold again.
- `lastSpot`, `lostFor`: where it last saw the load, and how long ago.

## Rules for a walking ant

- **W1 Meander.** Random turning (1.4 rad per root second). Speed 4.5.
- **W2 Smell.** Turn a little (gain 0.25) towards the side where the scent is stronger.
- **W3 Take hold.** If it sees a free place and has rested, head for it, slow down within
  1.5, and grab within 0.75. A place another ant is just stepping into (within 1.6 of it)
  looks taken.
- **W4 Go back.** If it lost sight of the load less than 8 s ago, turn towards where it
  remembers it.
- **W5 Walls.** A wall under 1.1 away and ahead: turn away from it.

## Rules for a holding ant

- **G0 On taking hold.** Start "fresh" for 2 to 7 s, wanting to go up the scent.
- **G1 Keep the intention.** Subtract own turning from `want`.
- **G2 Fresh ants follow the nose.** While fresh, swing `want` towards stronger scent.
- **G3 Go with the flow.** If its spot moves faster than 0.25, lean `want` towards that
  movement, more strongly the faster it is (gain 3, a quarter of that while fresh).
- **G4 Imprecision.** `want` wanders randomly (0.5 rad per root second).
- **G5 Do not pull into a wall.** A wall under 1.8 away in the direction it wants: swing
  `want` round to run along the wall, on the side it was already leaning (its `hand` if
  head on).
- **G6 Patience.** While its spot moves slower than 0.35, `stall` grows. Past `patience`
  (1.5 to 5 s, drawn afresh each time) it stops trusting its nose and either lets go (30%),
  to try another place, or swings `want` by 75 to 180 degrees.
- **G7 Pull or lift.** If `want` is within 86 degrees of straight out from where it holds,
  pull, with its body swung up to 57 degrees towards `want`. Otherwise lift. A change of
  role waits for a reaction time of 0.1 to 0.6 s.
- **G8 Turnover.** On average once in 25 s it just lets go.
- **G9 Home.** Where the scent on its body is overpowering (about 5 from the nest), it stops
  pulling and only holds. This is what lets the load come to rest at the nest.

## What the body and the room allow

These are physics, not decisions. They are applied in `world.js`.

- A holder's body swings at most 57 degrees from square, at most 5 rad/s.
- A pull is 1 (each ant differs by up to 20%), along its body, at the place it holds.
- A lifter adds no push. It takes 0.25 off the floor friction (7 down to a floor of 2.5).
- An ant cannot take hold where its body would be inside a wall, and is squeezed off if a
  wall leaves no room for it.
- Walkers cannot pass through walls, go round the load, and are nudged apart when bodies
  overlap.
- There is one ant to a place. There are about as many places as fit round the edge.

## The load

A rigid T: crossbar 12, stem 10, both 2.2 thick, with mass and moment of inertia
(`physics.js`). Its velocity changes in only three ways: ants' pulls, floor friction
(which can only slow it) and wall contact (which can only stop it going further in). A
step that would end inside a wall is cut short. Overlap is tested exactly (separating
axes), and `./build` checks that 40 s of ant time never overlaps. `tools/sweep-check.mjs`
also checks between the steps, with separate code: over 960,000 poses from 11 whole runs,
nothing went deeper into a wall than 0.0000001.

## The scent

`scent.js` is the only code that knows where the nest is. It returns a strength, falling
off with straight-line distance, at any point asked. It ignores walls. An ant turns four
such readings into "which way smells stronger".

## No planner

There is no search over poses, no waypoint, no scripted turn and no rescue for a stuck
load. Nothing in the simulation watches for the load being stuck. An ant that gives up
does so from its own `stall`, on its own random timer. The only code that asks where the
load is in the room, beyond physics and drawing, is the scoreboard that counts walls passed
(`wallsPassed`), and no ant sees it.

The film camera (`director.js`) is told when this one seed clears each wall, so it can
choose playback speed and framing. It reads the world and changes nothing in it.

## Results

The room: walls 2 thick, one slit 8.2 wide in each, the first set high and the second low,
against a crossbar of 12 and a stem of 12.2 end to end. The nest is in the middle of the
last room. Colony of 100. A run fails if the load is not through after 30 minutes of ant
time.

### Seeds 1 to 10: all ten got through both slits, none failed

Run in Chromium at `/?seed=n&speed=max`. The headless runner gives the same times. Times
are ant time.

| seed | slits | first slit | both slits |
|---:|:---:|---:|---:|
| 1 | 2 | 0:12 | 3:58 |
| 2 | 2 | 2:17 | 2:32 |
| 3 | 2 | 0:15 | 0:29 |
| 4 | 2 | 0:12 | 0:25 |
| 5 | 2 | 0:20 | 0:48 |
| 6 | 2 | 0:29 | 1:01 |
| 7 | 2 | 0:11 | 0:25 |
| 8 | 2 | 0:28 | 0:50 |
| 9 | 2 | 0:22 | 0:44 |
| 10 | 2 | 0:11 | 0:25 |

These ten happen to be quick (median 0:48). I looked at them while tuning, so take the
larger sets as the fairer measure.

### More seeds

- Seeds 100 to 299: 200 of 200 got through, median 1:38.
- Seeds 5000 to 5099, run once after everything was fixed and never used for tuning: 100 of
  100 got through, median 1:40.

### Colony size (seeds 100 to 139)

| ants | got through | median |
|---:|---:|---:|
| 15 | 0 of 40 | |
| 30 | 13 of 40 | 10:55 |
| 60 | 40 of 40 | 2:17 |
| 100 | 40 of 40 | 1:33 |
| 200 | 40 of 40 | 1:58 |

There are 44 places to hold, so in a large colony most ants are walking at any moment.

### With one thing taken away (seeds 100 to 139, 100 ants)

| what was changed | got through | median |
|---|---:|---:|
| nothing | 40 of 40 | 1:33 |
| scent only: trust the nose for ever, and no G3, G4, G5, G6 or G8 | 7 of 40 | 0:50 |
| no scent (no W2 or G2 steering) | 40 of 40 | 3:39 |
| no going with the flow (G3) | 13 of 40 | 3:02 |
| no feeling for walls (G5) | 40 of 40 | 1:50 |
| never gives up (G6) | 40 of 40 | 2:15 |

What this says:

- **Going with the flow is what matters most.** Without it two runs in three never finish.
- **Scent alone mostly jams.** 33 of 40 never pass the first slit. The 7 that pass both do
  so quickly, so their starting angle probably happened to suit.
- **The scent is a help, not the solution.** The crowd gets through without that steering, at
  less than half the speed. (G0 still takes one sniff as an ant takes hold, and G9 still
  works.)
- **G5 and G6 matter little here.** The load gets through without either, somewhat more
  slowly.

`tools/experiments.sh` reruns all of this.
