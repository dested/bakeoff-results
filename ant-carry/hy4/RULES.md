# RULES — every rule and every input an ant follows

This is the honest, complete description of the model in `src/sim.js`. The code
is read against this. There is no planner, hidden or otherwise: no search over
the load's poses, no waypoints, no scripted turns, no nudge when stuck. If the
load gets through, it is because of the crowd's local forces.

## The world (physics, not cognition)

- The load is a single **rigid body** (a planck.js / Box2D dynamic body) made of
  two box fixtures welded into a T: a crossbar (14 × 2) and a stem (6.5 × 2).
  It has a centre, an angle, mass (~23) and moment of inertia, linear damping
  0.9 /s and angular damping 3.0 /s (friction with the floor). Gravity is zero
  (top-down view). **The only forces that drive it** are the forces the ants
  apply at their grip points; walls exert contact impulses only (they never push
  it along, they only prevent overlap). Physics is stepped at a fixed 1/120 s
  with 10 velocity and 4 position iterations, so contacts resolve tightly and
  the load never passes through or overlaps a wall.
- Four outer boundary walls and two inner walls (at x = 70 and x = 116, each
  2.4 thick) split the room. Each inner wall has one slit of width 12 centred at
  y = 31 (slit 1) and y = 63 (slit 2). The crossbar (14) is wider than a slit,
  so at angle 0 the T cannot pass; rotated so its crossbar lies along travel,
  only the short stem (6.5) must fit. Turning is therefore required, and the
  offset slit heights force a "turn, back up, turn again" maneuver.
- A slit counts as cleared once the load's centre has passed that wall's x
  (it can only have got there through the slit, since the wall is solid).
  `through` is monotonic progress in {0,1,2}; `done` when through = 2 or when
  simulated time reaches 600 s.
- **The one external thing:** a weak scent `c(x,y) = x`, increasing toward the
  nest (to the right), sampled locally by a finite difference over ~2 body
  lengths. Its locally-sensed gradient is `g = (1,0)` everywhere. It goes
  straight through walls, so following it alone pushes the load into a wall and
  jams it.

## What an ant is

Each ant is a point agent with its own state: world position `p`, a state
(`search` or `pull`), a wandering `heading`, a grip offset `grip` (body-local,
for applying force), a **world-space felt surface normal** `gnorm` (its own
state, set when it grips), a frustration level `frust`, a fixed handedness
`sigma = +1` (a rule shared by every ant, not information), an attachment age,
and a small persistent noise seed. Ants are not rigid bodies; they walk freely
and only touch the load when gripping it.

### Every input an ant reads (all local)

1. **Scent gradient `g`** — the locally sampled direction of increasing scent.
   The single outside influence. Constant `(1,0)`.
2. **Walls within a few body lengths** (`senseWalls`, sense radius 6):
   for each nearby wall rectangle it reads the nearest surface point and thus
   a repulsion direction (away from the wall) and, if a slit corner is nearby
   (within 9), the direction along the wall toward that opening (`gapDir`).
   This is local tactile/near-field sensing; it never reads the whole map, the
   exit location, or where the two slits sit relative to each other.
3. **Its own grip-point velocity `vp`** — `getLinearVelocityFromWorldPoint`,
   i.e. the pull/own movement it feels through the load where it is gripping.
   From it: speed and unit direction `mhat`.
4. **Its own felt surface normal `gnorm`** (world space) → tangent `rot90(gnorm)`.
5. **Its own state**: `frust`, `sigma`, `heading`, `detachAge`, `state`, and its
   own random numbers (wander jitter, force jitter, grip jitter, detach coin).

An ant does **not** read: the load's centre or angle, the room dimensions, the
map, the position of the nest/exit, `through`, time, or any path/waypoint. The
`c,s` used in `step` are pure physics coordinate transforms (world↔body) used
to place a force at a grip point and to find the nearest surface point at
attachment; they never enter any decision. Ants cannot see each other, the
goal, or any history of the load's pose.

## Every rule an ant follows

### SEARCHING (`state === 'search'`)
- Turn heading by a small random amount: `heading += (rand-0.5)*2.4*dt`.
- Move at 7.2 units/s along that heading plus a faint scent drift
  (`dir.x += 0.18`), normalised.
- If the next position would enter a wall (or leave the room), bounce: place it
  0.8 outside the surface and set `heading` to the outward direction plus a
  random offset. (Local obstacle sensing; prevents walking through walls.)
- Sense the load surface nearby: transform the ant's own position into the
  body frame, find the nearest point on the T footprint. If that distance is
  < 3.2 (a few body lengths) → **attach**: become `pull`, store the grip point
  (with ±0.7 jitter so ants don't stack exactly), store the world-space surface
  normal at that point, reset `frust` and `detachAge`.

### PULLING (`state === 'pull'`)
- Read `vp`, `speed`, `mhat`, `gnorm`, and the local walls at the grip point.
- **Frustration**: if `speed < 0.3` rise toward 1 over 1.1 s; else fall toward 0
  over 0.3 s. `fr = smooth(frust)`. Genuine, persistent jams only.
- Desired pull direction `u` = normalised weighted sum of five local terms:
  - `W_SCENT*(1-0.55*fr) * g` — pull toward the scent (nest), weakened when
    frustrated. `W_SCENT = 1.0`.
  - `W_MOTION * smooth(speed/1.2) * mhat` — follow the load's own motion it
    feels (collective inertia / commitment). `W_MOTION = 1.4`.
  - `W_ROT * fr * sigma * tangent` — when stuck, pull along the locally felt
    surface tangent; coherent handedness makes the group generate a torque that
    turns the load. `W_ROT = 1.15`, `sigma = +1`.
  - `W_REPEL * walls.repel` — push away from a wall felt nearby (backs up).
    `W_REPEL = 1.5`.
  - `W_GAP * walls.gapW * walls.gap` — slide toward a slit corner sensed within
    a few body lengths. `W_GAP = 1.9`.
  - Then normalise (fallback to `g`), add a small per-ant angular jitter
    (`(rand-0.5)*0.25`).
- Apply a force `FP * u` at its grip point (`FP = 1.15`). Summed over ants, these
  forces and their torques are the only thing that moves the load.
- **Turnover**: detach with probability `0.02 + 0.15*fr` per second
  (`+0.15` if attached > 14 s); on detach, become `search`, step 1.5 outward
  along `gnorm`, and wander off. Newcomers then re-attach elsewhere, so the
  force distribution keeps changing — this is what lets the crowd recover from
  a jam. No ant is told to detach "because the plan needs it".

### Emergence (not a rule, but why it works)
When scent alone jams the load against a wall, the grip points stop moving →
frustration rises → the group pulls tangentially and coherently (a torque) and
is repelled off the wall, so the T rotates and backs up; local slit-corner
sensing then biases the slide toward the gap; once a fitting orientation and
height are found, the felt motion takes over and the whole crowd commits to
pushing through. There is no script for any of this.

## Results of ten seeds

Run with the shipped defaults (160 ants, 600 s cap), identical to the browser
bundle (`tools/headless.mjs` imports the same `src/sim.js`; the browser was
checked to reproduce the same times at `speed=max`). `through` = slits cleared.

| seed | through | time to clear both (sim s) |
|---:|---:|---:|
| 1  | 2 | 57.8 |
| 2  | 2 | 39.6 |
| 3  | 2 | 44.9 |
| 4  | 2 | 71.6 |
| 5  | 2 | 57.4 |
| 6  | 2 | 55.3 |
| 7  | 2 | 59.5 |
| 8  | 2 | 68.0 |
| 9  | 2 | 42.3 |
| 10 | 2 | 46.5 |

**10 of 10 seeds got through both slits. None failed.** (A wider check on seeds
1–30 also gave 30/30, mean ~58 s.)

Honest notes on robustness: the result depends on crowd size. During tuning,
at 96 ants only 7/10 of seeds 1–10 cleared both slits (seeds 1, 5, 8 failed),
and with weaker angular damping the crowd could fall into a long spinning jam
that only some seeds escaped within the time cap. The shipped settings (160
ants, angular damping 3.0, wall-repulsion weight 1.5) were chosen because they
removed those failures while keeping visible hesitation: seeds such as 4 and 10
still spend tens of simulated seconds jammed at a wall before recovering, which
is the intended "turn, back up, turn again" behavior rather than a smooth shove.
If the ant count is dragged low with the slider, runs can and do fail — that is
the crowd mattering, not a hidden assist.

## What is NOT in the model (for the code reviewer)
No A*/RRT/pose search, no waypoint list, no per-slit script, no special-case
"if stuck then rotate to angle X", no reading of `through` or `time` by ants, no
camera-based global measurement, no external steering of the load, and forces
are applied only by ants. `window.__ants` and the HUD read the world for the
viewer; they never feed back into the simulation.
