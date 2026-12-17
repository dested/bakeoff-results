# RULES — what the ants may and may not do

This file is the contract the simulation holds itself to. It exists so the
result can be trusted: the cargo is moved by **local sensing only**, never by a
planner, a search, or a hidden nudge.

## The cargo

- A rigid T-piece (crossbar 110×14, stem 70×14), mass ≈ 50, exact AABB collision
  against the walls. It never overlaps or passes through a wall.
- It has no brain. It only integrates the forces the ants apply at their grip
  points plus friction/damping.

## What an ant may sense (only these)

1. **Its own state** — position, heading, speed, whether it is gripping, its
   carried strain.
2. **Neighbours** — other ants within a few body-lengths (for cohesion/avoidance
   and to know how many are pulling).
3. **The load's pull** — the direction and motion of the cargo at the grip point
   it holds (so it can tell if the load is stuck, slipping, or moving).
4. **A weak nest scent** — a scalar field that **penetrates walls**, giving a
   crude "toward the nest" bias. It is weak and diffuse on purpose.
5. **Wall proximity** — whether a wall is within sensing range, and (for the
   recovery behaviour) the **ends** of nearby interior walls, used only to detect
   "is there an opening just past this wall's end".

## What an ant may NOT do (hard constraints)

- No search over load positions; no lookahead over the world.
- No waypoints, no map of the slits, no knowledge of where the gaps are.
- No scripted turns, no "rotate to angle X" command.
- No stuck-nudge: nothing teleports or impulses the load when it is jammed.
- No hidden planner of any kind. A planner loses outright.

Every rotation, slip and recovery you see is the sum of these local rules.

## The stuck-recovery behaviour tree (still local)

When an ant detects the load is stalled (velocity below `stallSpeed` while it is
gripping and straining), it picks one of:

- **opening** — if it can sense an interior wall *end* within range and the
  point just past that end is not inside any wall, pull toward that opening.
  This is pure geometry from local sensing, not knowledge of the slits.
- **backoff** — release and reposition.
- **slide** — pull along the wall to slide the load.
- **angle** — pull off-centre to induce torque.
- **reverse / release** — fall back if none apply.

The choice is stochastic per ant (seeded), which is what produces the visible
hesitation and the crowd's conflicting pulls.

## Judging & honest score

10 seeds, 200 s sim time each (`node test/harness.mjs 10 --tmax 200`):

- **delivered (both slits): 0 / 10**
- **through the first slit: 3 / 10** (seeds 4, 7, 10)

The behaviour is convincing to watch — real jams, slips, recoveries and
re-orientations occur — but full delivery is not yet solved. The two open
problems:

1. **Slit-2 alignment:** the nest pull drags the load horizontally faster than
   vertically, so at wall 2 it slides past the gap while still moving (and so
   never triggers the recovery tree).
2. **Torque cancellation:** while wedged, the crowd's net torque oscillates
   around zero, so the load cannot reliably re-orient to the near-axis angles
   the 96-unit gap demands.

These are reported, not papered over.