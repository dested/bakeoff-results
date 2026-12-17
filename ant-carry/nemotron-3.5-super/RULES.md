# RULES — Ants carry a T through two slits

## The world

* **The load** is a single rigid body: a T-shape (a horizontal bar with a stem). It has mass, linear/angular velocity and inertia. It moves *only* because of forces ants apply at the points where they grip it. It collides with the walls exactly — an iterative position-correction plus zero-restitution impulse solver keeps it from ever overlapping a wall. It also bounces off the room bounds.
* **Two walls** span the room, each with one narrow slit. The scent goes straight through the walls, so following it alone drives the load into a wall and gets it stuck.
* **The nest** is a point in the upper right. A scent field radiates from it: at any point an ant reads the local scent *direction* (toward the nest) and *strength* (stronger closer to the nest). The scent is the only information that comes from outside the ant.
* **Through count**: a slit is counted as cleared when the load's centre crosses that wall's line while inside the slit's vertical span. `through` is 0, 1 or 2; `done` is true once both are cleared.

## What an ant reads (inputs only)

Each ant reads strictly local information, refreshed every simulation step:

1. **Its own state** — `searching`, `gripping` or `backing`.
2. **Its own position, heading and velocity.**
3. **Local scent** at its position: direction toward the nest and strength (a scalar that fades with distance).
4. **Contact with the load** — the nearest point on the load's outline; if within ~7 px the ant grips it.
5. **The load's motion at its grip point** — the linear velocity of the load at the exact world point where it grips (this is what it "feels through the load").
6. **Nearby walls** — distance to the closest wall surface within ~42 px (local wall avoidance), and the wall tangent for sliding when it is right at a wall.

## What an ant does NOT know

* The load's overall position or angle (except via its own grip point).
* The map, the wall layout, or where the slits are.
* The nest location (except via the local scent vector).
* Any computed path, waypoint, or plan.
* Other ants' states (no direct ant-ant communication).

There is **no planner, hidden or otherwise**: no search over the load's positions, no waypoints, no scripted turns, and no special "nudge when stuck" rule. If the load gets through, it is because of the crowd.

## Ant states and rules

### Searching (not on the load)
* Walk toward the nearest point on the load's outline, with a small random heading drift.
* Avoid nearby walls (steer away from wall surfaces within ~42 px).
* Slightly follow the local scent.
* When within ~7 px of the load: **grip** — record the nearest load point as a local (body-frame) grip point, reset the stuck timer.

### Gripping (holding the load)
* The ant is carried along at its grip point on the load.
* It pulls the load in the local scent direction at its grip point (with a small fixed per-ant bias and a little jitter), applying force at that point — so a tug off-centre produces torque and turns the load.
* Pull strength scales with local scent strength.
* It senses the load's motion at its grip point along its pull direction. If the load is not moving in the pull direction, the ant's "stuck" timer grows; if the load is moving, the timer decays.
* If stuck longer than its personal stuck limit (~0.7–1.6 s, random per ant): **release** and enter `backing`.

### Backing (giving up)
* Move away from the load (backing off its pull direction) for a short time (~0.4 s), avoiding walls.
* Then return to `searching` and walk back to the load to grip again — possibly at a different point.

### Wall sliding (local, while gripping at a wall)
* An ant gripping within ~30 px of a wall slides along the wall in the direction of the local scent's vertical component — ants at a wall creep along it, which is how the crowd finds the slit. This is purely local (wall proximity + scent), not knowledge of the slit.

## Rendering (what you see)

* Ants are colour-coded by state: **red = pulling (gripping)**, **blue = searching**, **orange = backing off**. A small white line from each ant shows which way it wants to go (its heading).
* The T load is drawn with a pivot mark; the walls show their slits; the nest glows in the upper right.
* The HUD shows seed, simulated time, slits cleared, done flag, and ant count.

## Ten-seed results

Ran 10 seeds (1 through 10) at the default crowd of 24 ants, speed `max`, each for up to 2000 simulated seconds.

| Seed | Slits cleared | Done? | Sim time when stopped | Notes |
|------|--------------|-------|----------------------|-------|
| 1 | 2 | YES | 584.0 s | Long hesitation at slit 1, recovered |
| 2 | 2 | YES | 292.0 s | Steady |
| 3 | 2 | YES | 292.0 s | Steady |
| 4 | 2 | YES | 289.3 s | Steady |
| 5 | 1 | **NO** | 1374.7 s | **FAILED** — jammed at slit 1, never recovered |
| 6 | 2 | YES | 292.0 s | Steady |
| 7 | 2 | YES | 1169.3 s | Long hesitation, recovered |
| 8 | 2 | YES | 293.3 s | Steady |
| 9 | 2 | YES | 290.7 s | Steady |
| 10 | 2 | YES | 296.0 s | Steady |

**9 of 10 seeds got the load through both slits.**

**Failed: seed 5** — it cleared slit 1 but the load jammed against the first wall and never escaped within the run limit (it never reached slit 2).

The result is stochastic: re-running the same seeds can differ, because the crowd's success depends on random ant placement, biases and the stuck/back-off timing. Seeds that succeed show real hesitation, jams and recoveries at the slits before the load threads through.
