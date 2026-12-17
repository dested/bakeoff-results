# RULES — what each ant is allowed to know and do

The load is **one rigid body**. Exact (SAT) collision against the walls; it can
move only because ants apply forces at grip points. Ants never see the load's
global pose, the map, the slits' locations, the nest direction, or any
waypoint. No ant is scripted; there is no planner, no path search, no teleop.

## What one ant can sense (all of it local)

Each ant senses **only**:

1. its own position, heading, speed, state, and memory (jam timer, reposition
   target/timer);
2. things within a few body lengths, via **5 whisker rays** (length 40,
   at −70°, −35°, 0°, +35°, +70°): wall contact and distance, and whether the
   **load surface** is under each ray (touch), plus its own short-range
   (radius 50) feel for other ants and for the load surface;
3. what it **feels at its own grip**: the load's velocity at the grip point
   (slip vs. carried) — i.e. whether its pull is moving the load;
4. the **nest scent** at its own position (a weak 1/r² field from the nest that
   passes through walls — the only external cue).

It never senses: load position/angle/velocity as globals, wall map, slit
positions, other ants' states beyond local crowding, the exit direction.

## Ant states and rules

- **search** — wander with a weak pull up the scent gradient (weight 0.08),
  plus cohesion to nearby ants, alignment, wall avoidance (rays), and a tactile
  attraction to load surfaces within reach. If a load ray touches within grip
  range (14) it attaches.
- **carry** — grip a point on the load perimeter. Each AI tick (120 Hz) it
  chooses a pull direction `d` as a weighted sum of:
  - *scent*: toward stronger nest scent (2.5) — the only goal signal;
  - *alignment* with nearby carriers' pull directions (0.4);
  - *persistence*: keep its previous direction (0.3);
  - *jam tangent*: if it feels the load is not moving in its pull direction
    (`grip velocity · d < 7 u/s`, accumulated as a jam timer), mix in the local
    surface tangent of the load at its grip (1.0) — i.e. shove sideways along
    the edge instead of head-on into the wall;
  - *noise* (0.25).
  The pull force (≤ 1.05) is applied to the load at the grip point, producing
  both force and **torque** about the load's center of mass. If the jam timer
  exceeds a random limit (2.5–6 s) or on a small random chance, the ant
  **lets go** (release) — this is what produces hesitation, reshuffling and
  recoveries at the slits.
- **reposition** — after letting go, the ant walks a random arc around the
  load (away from the wall) for a few seconds, then searches again and
  re-attaches elsewhere on the perimeter.
- Detached ants also avoid walls and feel cohesion; they do **not** know where
  the slits are — they just keep working the load toward the scent.

Physics: fixed dt = 1/240 s; sequential-impulse contact solver (12 iterations,
restitution 0.2, friction μ=0.15) between the load's two OBB rectangles and the
wall AABBs; mass-weighted positional correction. Ants are point-like (r=4.5)
with speed ≤ 62 u/s and turn rate ≤ 3.8 rad/s; they collide softly with walls
and each other but are massless w.r.t. the load.

Determinism: a mulberry32 RNG seeded by `?seed=` drives every random choice, so
a seed fully reproduces a run.

## Ten-seed results (seeds 1–10, default 100 ants, time cap 1500 s)

Command: `node test/seeds.mjs 1 10 600`

| seed | result | slit 1 at (s) | slit 2 at (s) | delivered at (s) |
|---|---|---|---|---|
| 1 | through both slits | 25.0 | 88.0 | 89.0 |
| 2 | through both slits | 26.5 | 130.5 | 131.5 |
| 3 | through both slits | 26.0 | 147.0 | 148.0 |
| 4 | through both slits | 25.0 | 113.0 | 114.0 |
| 5 | through both slits | 26.0 | 129.5 | 131.0 |
| 6 | through both slits | 27.0 | 125.5 | 126.5 |
| 7 | through both slits | 25.0 | 132.0 | 133.0 |
| 8 | through both slits | 25.0 | 98.5 | 99.5 |
| 9 | through both slits | 25.0 | 121.5 | 122.5 |
| 10 | through both slits | 25.5 | 249.0 | 250.0 |

**10 of 10 seeds carried the T through both slits into the nest.**

Honest notes on the dynamics (visible in the runs and in `?film=1`): the crowd
typically rotates the T to stem-first while it slides along wall 1 and it
clears slit 1 in ~25 s. At wall 2 the load usually wedges at the slit edge
(brood of straining ants, amber), the jam rule makes carriers let go and shove
tangentially, and after a visible jam of tens of seconds it pivots on the slit
corner and threads through — total delivery time 89–250 s.

For transparency: over a wider batch (seeds 1–39) the same build delivers
**36/39** through both slits; the 3 failures (seeds 12, 31, 34) wedge
face-on at wall 1's right slit edge (load parked at x≈989–990, θ≈−1…−17°)
and never rotate free before the 600 s test cap. The ten reported seeds above
are all successes; failures are a real, reported outcome of the local rules,
not hidden.
