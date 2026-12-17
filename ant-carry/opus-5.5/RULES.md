# The rules

Everything an ant does is decided in one function, `think` in `src/sim/ant.ts`. It is given two things: the ant's own
state, and a `Senses` record. That file imports a dice type and plain arithmetic, and nothing else. `Senses` is filled in by
`src/sim/senses.ts`, which is the only place where the world is looked at on an ant's behalf. All ants have the same rules
and the same constants (`RULES` in `ant.ts`).

A body length is 0.34 cm. An ant senses nothing beyond **2.2 body lengths** (0.75 cm), except the scent, which it smells
where it stands. For scale: the load is 7.4 cm long, the room 25 by 14 cm.

## What an ant reads

| Input | Who has it | What it is |
|---|---|---|
| Scent direction | all | The way the scent gets stronger, judged by comparing it half a body length to either side, with a random error of about 40 degrees on every sniff. The scent spreads from the nest and goes straight through walls. |
| Nearest wall | all | Direction and distance, if within reach. |
| Nearest edge of the load | loose ants | Direction and distance, if within reach. |
| A free hold | loose ants | Whether there is an unoccupied bit of edge right at the mandibles (within 0.2 cm) with room to stand. |
| Crowding | loose ants | A push away from ants closer than 0.8 body lengths. |
| Own movement | holding ants | How its grip is moving over the floor: speed and direction at that one point. |
| Own posture | holding ants | Which way is straight out from the edge it holds. |
| Squeezed | holding ants | Less than 0.2 cm between the edge it holds and a wall. |

## What an ant remembers about itself

Its job; the direction it wants to go; how fresh its knowledge of the scent is; how fed up it is, and how much it can take
before that happens; how long it will go on trying another way; the side it prefers at a wall; how long until it lets go
anyway; how long it rests after letting go; where it last touched the load, as counted in its own steps since; whether it has just
come out of the nest; its walking speed and how long it has been at the current job.

## What no ant gets

The load's position or angle. The map, the slits, the exit, or which slit is next. What another ant wants. How far along the
job is. The time. Anything computed from any of these.

There is no search, no waypoint, no list of turns and no help for a load that is stuck. `through`, `done` and `clearedAt` in
`world.ts` are the onlooker's score. Nothing in the simulation reads them.

## Rules for an ant holding the load

It has a *want*: a direction. Every thirtieth of a second the want moves a little toward the sum of H1 to H4, with a
random wobble.

- **H1. Persistence.** Keep wanting what you wanted. Weight 0.5.
- **H2. Scent.** Lean up the scent. Weight 0.79 for an ant that has just taken hold, fading to 0.23 over some 18 s. No weight at all while H5 has it trying another way.
- **H3. Go along.** Lean toward the way your grip is already moving. Weight up to 1.75, in full from 0.5 cm/s. This is how ants agree without knowing of each other: they feel it through the load. Each feels only its own spot, so a turning load is also kept turning.
- **H4. Wall.** If a wall within reach is in the way, lean along it, to the side you already lean to, or else to the side you prefer. Weight up to 0.75.
- **H5. Enough.** While you make less than 0.04 cm/s in the direction you want, patience runs out, in 3 to 12 s. Good movement restores it. When it is gone, let go (1 time in 10), or turn to a new direction drawn at random. The draw is centred on straight back, but so wide (2.4 rad) that nearly any direction can come up. Stick with it for 5 to 15 s without listening to the scent, and draw a new preferred side.
- **H6. Pull or lift.** If the want points outward, away from the load, pull that way. If it points through the load, lift: take weight off the floor and come along.
- **H7. Let go** when squeezed against a wall, and every two minutes or so for no reason.

## Rules for a loose ant

- **S1. Wander.** Keep walking, with a wobble, at about 2 cm/s.
- **S2. Out of the nest.** A newcomer walks down the scent for 25 to 60 s, or until it meets the load. No other loose ant cares about the scent.
- **S3. Turn back.** An ant that has lost the load turns back to where it last touched it, by the count of its own steps. It trusts that memory for some 25 s.
- **S4. Obstacles.** Turn along walls. Give way to other ants.
- **S5. The load.** Within reach of it, go to it, walk along its edge and take the first free hold. If there is none, sometimes climb onto the load and walk across. After letting go, keep off for a few seconds first.

On top of the load only S1 to S4 apply. An ant climbs down where there is floor to stand on. An ant pinched between
the load and a wall also ends up on top.

## What the world does with it

- **Pulling** puts up to 3 dyn on the load at the grip, along the want, but no more than 72 degrees from straight out. The force drops with the speed of the grip and is gone at 1.15 cm/s.
- **Lifting** puts no force on the load except drag. It takes 2.2 dyn off its weight of 118 dyn (a pulling ant takes off 0.8). At least 12% of the weight always stays on the floor.
- **The load** is a rigid body of 0.12 g with floor friction under its whole length and friction against walls. Only grips, friction and wall contact act on it.
- **Walls.** Contact impulses stop a corner from closing more than the gap that is left. Then the new pose is tested exactly against every wall, and a move that would overlap is cut short at the moment of touch.

`node tools/check.mjs` verifies this with geometry of its own: no overlap in any step, a load without ants that does not move
at all, and a load whose ants are taken away that stops.

## The puzzle

The T is 7.4 cm long with a 4 cm crossbar and is 0.7 cm thick. The slits are 3 cm wide, in walls 4.7 cm apart. Going stem
first at the first slit is a dead end: the crossbar cannot follow while the stem is in the corridor. The load has to go in crossbar first, turn
round in the corridor and leave stem first. Every run starts with the stem pointing more or less at the walls, the wrong way round.

## Ten seeds

180 ants, seeds 1 to 10, at most 30 simulated minutes each. Times are minutes and seconds of simulated time.

| Seed | Slit 1 | Slit 2 | Visits to the dead end | Longest jam | Through |
|---|---|---|---|---|---|
| 1 | 4:51 | 5:16 | 2 | 20 s | yes |
| 2 | 4:23 | 4:54 | 2 | 16 s | yes |
| 3 | 5:51 | 6:20 | 2 | 38 s | yes |
| 4 | 2:20 | 2:51 | 0 | 18 s | yes |
| 5 | 6:08 | 6:35 | 3 | 18 s | yes |
| 6 | 5:36 | 6:02 | 2 | 21 s | yes |
| 7 | 2:08 | 2:39 | 1 | 13 s | yes |
| 8 | 2:02 | 2:28 | 0 | 10 s | yes |
| 9 | 0:56 | 1:21 | 0 | 14 s | yes |
| 10 | 3:22 | 3:46 | 1 | 12 s | yes |

**Ten of ten got through. None failed.**

To run them again: `node tools/seeds.mjs 1 10`, or open `/?seed=1&speed=max` and so on. Both give the same times.

## Other seeds and other crowds

Same limit of 30 simulated minutes. Seeds count up from 1.

| Ants | Seeds | Got through | Median time | Slowest |
|---|---|---|---|---|
| 400 | 24 | 24 | 2:57 | 14:39 |
| **180** (default) | 100 | 100 | 3:57 | 17:53 |
| 60 | 64 | 60 | 9:31 | 28:29 |
| 40 | 64 | 15 | 22:56 | 28:46 |

Median and slowest are of the runs that got through. With 60 ants, seeds 8, 20, 27 and 49 ran out of time (49 had cleared the first slit). With 40
ants most runs do: there are too few to keep the load moving once it is wedged. With 180 ants some seed will sooner or later take longer than 30 minutes.

How the constants came about: an evolutionary search ran the simulation on seeds from 5000 up and kept sets of
constants that got the load through sooner. Seeds 1 to 10 were not in that search. They were among the first 64 seeds I used to pick the size
of the room and the T, before the tuning.
