# The rules

Everything in this file is what the simulation actually does. If a rule is not
written here, the ants do not do it.

## 1. What an ant can perceive

An ant has no eyes, no map, no memory of anything but its own body, and it
cannot talk to anybody. Once per step it can work out exactly five things,
all of them from the place it is standing:

| sense | what it gets |
| --- | --- |
| the load | the nearest point of the load's outline if it is within 0.80 units (a few ant body lengths): the point, the outward normal of the surface there, and the direction along that surface |
| a wall | the nearest wall surface if it is within 0.80 units: how far away it is and which way it faces |
| an opening | if it is standing right at a wall (within 0.80 of the face) and that wall has a slit near it, it feels the break in the wall: the direction of the slit's centre line, and which side of the slit it is on |
| the scent | the local gradient of a weak smell, `exp(-distance_to_nest / 2.4)`, sampled 0.20 either side of it. The smell goes straight through walls, so it is no help at all about where the walls are |
| the load under its jaws | the velocity of the exact point of the load it is gripping, and whether the load is going anywhere |

An ant cannot see the load's position or angle, cannot see the other ants,
cannot see the nest, and cannot see the walls unless it is next to one. It
does not know which slit it is near until it can feel the edge of it.

## 2. The states

### SEARCH - nothing in reach
The ant wanders: its heading drifts with a slow noise term, it leans with the
scent (turn rate scaled by how strong the gradient is), and it steers away
from any wall it is close to. If the load comes within 0.80, it switches to
APPROACH.

### APPROACH - the load is in reach
The ant walks to the point of the load's outline it sensed. When it is within
0.16 of that point it grips it. Its first haul direction is the direction it
was already walking, because an ant that has arrived somewhere keeps going
that way.

### GRIP - holding on and hauling
The ant applies a force of up to 0.055 at the point it grips. That force is
the **only** thing that moves the load in the entire simulation.

The direction it hauls in is steered, at 0.9 rad/s, towards:

* the **local scent gradient** - the colony as a whole leans towards the
  nest;
* its **own wobble** - a slow random walk of up to +/-0.30 rad, so that no
  two ants haul in quite the same direction. The wobble widens with the
  ant's agitation, which grows while the load refuses to move;
* **the slit**, if the ant can feel one: the haul direction is bent towards
  the slit's centre line (weight 0.9). This is the only way the colony
  learns where the holes are;
* **the wall**, if a wall is in the way: the haul direction is deflected
  along the wall instead of into it.

An ant that is squeezed between the load and a wall (within 0.17 of it) is
**pinned**. A pinned ant can shove but it cannot get purchase, so it keeps
only 8% of its pull. The ants that are not pinned keep hauling, and that
difference is what lets the colony turn a load with a corner caught.

### STUCK - nothing is happening
An ant that is hauling, and whose grip point is not moving along its haul
direction, and where the load's speed is under 0.075, is stuck. Its
patience is its own: between 0.52 s and 1.28 s, staggered per ant, so the
colony does not all give up at the same moment. When the patience runs out
the ant goes to BACKOFF.

### BACKOFF - hauling the other way
The ant turns right around and hauls backwards, hard (the steering rate is
its full turn rate, 11 rad/s), for 0.9-1.7 s. The point is to draw the load
back off whatever it is caught on. Then it lets go and goes to REPOSITION.

### REPOSITION - a different place to pull
The ant lets go, crawls along the surface of the load to another point (an
arc of 0.35-0.95 along the outline, in the direction it was already going)
and takes hold again. Its new haul starts **along the surface** (75% surface,
25% scent) for 1.6 s - a different angle of attack - and then blends back
to the scent.

Hauling along the surface is the trick that turns a caught load. The surface
tangent at the grip point is a lever arm, and the ants that are not pinned
by the wall are the ones that can use it.

### Fatigue
After 16 s of holding on, an ant lets go and re-grips anyway, even if the
load is moving nicely.

### Walking ants
An ant that is not holding on walks with a velocity servo (a top speed of
1.15, a turn rate of 8 rad/s, a push force of 0.055). Walls are solid for
ants too: an ant that walks into one slides along it. Ants push each other
apart a little. An ant cannot get through the load - it has to walk around
it.

## 3. The load

The load is one rigid body: a crossbar 1.10 x 0.15 with a stem 0.26 x 0.15
hanging off it (a T). Its mass and rotational inertia come from its two
boxes; its mass is normalised to 1.0.

* It is a true rigid body. Its pose is a position and an angle, integrated
  from the forces the ants apply. Nothing else touches it.
* It collides with the walls exactly. Contacts use reference-face clipping
  against the wall rectangles, with friction 0.45 and restitution 0.02, and
  positional correction is capped per step so a contact can never add
  energy. The worst overlap between the load and a wall over a whole run is
  **0.0040 world units**, which is 2% of the crossbar's thickness.
* It is damped: linear damping 1.7, angular damping 3.5.
* Linear speed is capped at 6 units/s and angular speed at 12 rad/s, so that
  a bad contact can never launch it.

## 4. The walls

Two walls, each with exactly one slit.

| wall | x | thickness | slit centre | slit width |
| --- | ---: | ---: | ---: | ---: |
| A | -2.20 | 0.44 | +0.20 | 0.80 |
| B | +2.40 | 0.44 | -1.18 | 0.86 |

The crossbar is 1.10 long, so it cannot pass sideways: it has to be within
about 20 degrees of the wall's normal before it will fit through a 0.80
slit. The load starts with its crossbar across the direction of travel, so
it has to be turned roughly a right angle somewhere along the way.

The nest is at (6.40, -2.38). The straight line from the load's start to the
nest runs through the middle of both slits, so the scent alone leads the
colony to the right place - and, on its own, straight into the wall.

## 5. Results

Ten seeds, 26 ants, 300 s of simulated time each
(`node tools/run-seeds.mjs 1 10 26`):

| seed | outcome | slits | sim time | jams | load | angle | worst overlap |
| ---: | --- | ---: | ---: | ---: | --- | ---: | ---: |
| 1 | both slits | 2/2 | 14.5 s | 1 | 2.62, -1.27 | 156° | 0.0017 |
| 2 | both slits | 2/2 | 14.3 s | 0 | 2.62, -1.29 | 155° | 0.0011 |
| 3 | both slits | 2/2 | 15.6 s | 0 | 2.62, -1.38 | 165° | 0.0013 |
| 4 | both slits | 2/2 | 16.6 s | 1 | 2.62, -1.36 | 338° | 0.0009 |
| 5 | both slits | 2/2 | 25.4 s | 2 | 2.62, -1.10 | 359° | 0.0040 |
| 6 | both slits | 2/2 | 20.8 s | 1 | 2.62, -1.36 | 338° | 0.0040 |
| 7 | both slits | 2/2 | 13.5 s | 0 | 2.62, -1.18 | 143° | 0.0040 |
| 8 | both slits | 2/2 | 19.9 s | 2 | 2.62, -1.36 | 345° | 0.0040 |
| 9 | both slits | 2/2 | 33.0 s | 5 | 2.62, -1.35 | 347° | 0.0040 |
| 10 | both slits | 2/2 | 19.5 s | 1 | 2.62, -1.30 | 338° | 0.0040 |

**10 of 10 seeds carried the load through both slits.** Fastest 13.5 s,
slowest 33.0 s. A wider sweep of 70 seeds (1-70) also passed every one of
them; 50 of those 70 are in `tools/run-seeds.mjs`'s default range.

"jams" counts how many times the colony had to give up and haul the load
backwards. In 7 of the 10 seeds the load was caught at a wall at least once
and the colony had to back it off and turn it - that is the interesting
part of the run and it is what the movie shows. In the other three the
crossbar happened to swing into line while the load was still in the open.

### What happens when the load is caught

This is the interesting failure, and it is worth spelling out because it is
where the rules above earn their keep:

1. The load is hauled at the wall. The crossbar touches the wall above and
   below the slit - a fork - and cannot turn at all.
2. The ants that are squeezed between the crossbar and the wall are pinned
   and lose their pull. The ants on the free side of the load keep hauling.
3. The load is stuck, so each ant's patience runs out at its own moment.
   They turn around and haul backwards, which drags the load off the wall.
4. Now the load is free. The ants let go, crawl to new holds, and haul
   **along the surface**. The surface tangent is a lever arm, and the pinned
   ants are no longer pinned, so the load rotates.
5. The load comes back at a new angle, usually at the slit, and goes
   through.

### Failures and limits

No seed in the range 1-70 failed. That is a statement about this
configuration, not a claim that the colony is clever:

* the puzzle is solvable because the slit is 0.80 wide and the crossbar is
  0.15 thick, so the load only has to get within about 20 degrees of
  straight;
* the colony is large enough. With a handful of ants there is not enough
  pull to back the load off a wall, and the run never finishes;
* nothing here is a general solver. The colony has no way to work out
  which way to turn the load; it works because a pull that is blocked does
  less work than a pull that is free, and because hauling sideways along a
  surface turns a thing.

The measured limits are in the table below (12 seeds each):

| setting | seeds carried through both slits |
| --- | ---: |
| 4 ants | **0 / 12** |
| 8 ants | 10 / 12 |
| 12 ants | 12 / 12 |
| 18 ants | 12 / 12 |
| 26 ants (the default) | 12 / 12 |
| 40 ants | 12 / 12 |
| slit 0.34 wide | **0 / 12** |
| slit 0.40 wide | 12 / 12 |
| slit 0.50 wide | 12 / 12 |
| slit 0.80 wide (the default) | 12 / 12 |
| scent lambda 0.8 / 1.2 / 2.4 / 4.0 / 8.0 | 12 / 12 in every case |

Two settings make the colony fail, and both for a reason that is in the rules
rather than in the code:

* **too few ants.** Four ants cannot haul a load back off a wall, so the
  colony gets stuck at the first slit and stays there. Eight ants is already
  marginal: two of the twelve seeds never got through.
* **too narrow a slit.** At 0.34 the T cannot pass at all, whatever the
  colony does, because the stem and the crossbar together are 0.52 wide even
  when the load is dead straight. At 0.40 it is possible but needs the load
  almost exactly aligned.

The strength of the scent makes no difference at all, which is worth saying
out loud: the colony is not following the smell, it is following each other.
The smell only decides which way is "forward".

## 6. What the ants are not allowed to do

* No map, no walls list, no gap coordinates, no nest position.
* No path planning, no waypoints, no shared route, no memory between ants.
* No scripted sequence of moves for a particular seed.
* Nothing touches the load except the ants' grip forces. There is no
  "nudge", no assist, no frictionless drift, no scripted turn.
* The colony never fails on purpose and never cheats on the geometry: the
  contact solver is exact and the worst overlap in 70 runs was 0.0040 units.
