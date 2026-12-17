# Ant rules and complete sensory specification

This document describes the implemented rules in `src/sim.js`. There is no other ant controller. In particular, there is no planner in the renderer, a hidden path in the physics engine, a yaw target, a scripted sequence for the colony, or a stuck-load impulse.

## 1. Arena and rigid body

Coordinates are in arena units; an ant is approximately 10 units long.

- Arena: **1200 × 700**, enclosed by static boundaries.
- Walls: vertical, centered at **x = 500** and **x = 800**, thickness **30**.
- Both slits: centered at **y = 350**, clear central height **140**. Wall ends have a 16-unit chamfer. These are passive, static collision bodies.
- Nest/scent source: **(1090, 350)**.
- Initial load construction anchor: x = 222 ± 6, y = 350 ± 17, with seed-dependent variation. The compound body's center of mass is computed from its two parts and is slightly offset from this anchor.
- Initial construction angle: stem generally toward +x, **−90° ± 35.8°**.
- Default colony: **44 ants**, distributed around the load perimeter with seeded irregularities. Every eighth initial ant starts searching; the others start pulling.

The T is one Matter.js compound rigid body made from two chamfered rectangles:

- Crossbar: **104 × 18**, centered at local y = −39.
- Stem: **20 × 100**, centered at local y = 20.
- Overall construction outline: 104 wide and 118 long.
- Density: 0.0012; resulting mass: **4.3912314** in engine units.
- Load friction: 0.055; static friction: 0.08; restitution: 0; air friction: 0.035.
- Wall friction: 0.08; wall restitution: 0.
- Gravity: zero (top view).

The world advances at fixed **1/120 s** steps with 12 position iterations and 10 velocity iterations. After initialization, code never sets the load's position, angle, linear velocity, or angular velocity. The only `Body.applyForce` call acting on the load is in the gripped-ant update. Passive collision impulses and air drag act normally.

A slit is counted cleared only when the load's complete axis-aligned bounding box is beyond that wall's far face, plus a 1-unit margin. The count is monotonic telemetry. A trial is `done` when both slits are clear or **180 simulated seconds** have elapsed. Success means `through === 2`.

## 2. Complete list of ant inputs

An ant's decision code can use only the following:

### Own state and memory

- Its own current position and previous grip position.
- Its own low-pass-filtered grip velocity, computed from successive grip positions.
- Its own age, current state, time in that state, state duration, and accumulated strain.
- Its current perimeter patch, crawl direction, side-pull handedness, and previous pull direction.
- Its individual strain threshold, phase, and seeded pseudorandom generator state.
- Its own applied force and desired direction.

### Local scent

The environment provides a scalar scent strength:

```text
scent(p) = 1 / (1 + distance(p, nest) / 230)
```

An ant samples this scalar four times, at **(x ± 1.5, y)** and **(x, y ± 1.5)** around itself. A normalized central difference is its smelled direction. Walls do not occlude or alter the field. The ant does not receive nest coordinates, a distance-to-exit variable, or a scent path; it receives only this local gradient.

### Local touch and whiskers

- Maximum wall sensing/ray distance: **52 units = 5.2 ant body lengths**.
- A closest-wall query returns nothing outside that radius. If a sensed point is pressed into a wall surface, the returned tactile normal points toward the nearest free side.
- Whiskers are short ray intersections against wall segments, truncated at the same 52-unit radius. Although the physics world owns all wall bodies, the sensory function returns only these local hits; ants cannot query wall identity, slit number, global wall position, or the map outside the radius.
- A free ant can detect the nearest load-surface patch only within **48 units**. It can grip when that patch is within **9 units**.

### Load contact

A surface ant knows only the patch under its feet:

- A point on the T's perimeter.
- That patch's outward tactile normal.
- Its own movement while holding that patch.

Transforming this local contact frame as the rigid body moves is analogous to feeling a surface underfoot. The ant decision code is not given the load's center, overall position, overall angle, angular velocity, moment arm, bounding box, velocity, slit progress, or another ant's state.

### Explicitly unavailable

No ant reads or receives: a route, waypoint, exit coordinate (apart from the local scent gradient), global load pose, yaw error, alignment error, target angle, collective jam flag, wall-crossing count, global timer, distance to a slit, path-search result, or instruction from the UI. Rendering and telemetry compute global quantities separately for the observer only.

## 3. Wall-touch steering rule

Let `s` be the normalized local scent gradient.

1. Cast directly along `s`. If that ray is clear for 52 units and the nearest wall is more than 9 units away, use `s`.
2. If the antenna point is embedded in a wall contact, use the normalized sum of the free-space tactile normal and `0.32 × s`. This produces a local back-out response.
3. Otherwise test 11 directions around `s`, at angles:

```text
0, ±0.25, ±0.50, ±0.82, ±1.15, ±1.57 radians
```

For each candidate direction `d(a)` with angle `a`, its score is:

```text
clearance(d(a))
  + 9 cos(a)
  - 0.8 |a|
  + close-contact normal repulsion
  + 0.08 sin(ownPhase + 2a)
```

The repulsion term applies only when the wall is within 12 units and favors motion along the sensed outward normal. The highest-scoring direction is selected. This is short-range obstacle avoidance, not a map search: every clearance is capped at 52 units and no history of arena geometry is stored.

## 4. Force law at a grip

For a force-producing state, the ant forms a desired velocity:

```text
v* = desiredDirection × stateTargetSpeed
error = v* − ownFilteredGripVelocity
m = clamp(|error| / max(12, stateTargetSpeed), 0, 1)
F = desiredDirection × stateForceLimit × m
```

`F` is applied to the rigid load at the ant's actual contact patch. Off-center forces therefore generate translation and torque through ordinary rigid-body mechanics. There is no separate torque controller.

- Normal pull target speed: **43 units/s**.
- Normal pull force limit: **0.00012** Matter force units.
- Side-pull target speed: **30 units/s**.
- Side-pull force limit: **0.00010**.
- Search and yield force: **zero**.

## 5. Complete state machine

### PULL — teal

1. Smell the local gradient and apply the short-range wall steering rule above.
2. Save this as the ant's previous pull direction and apply the normal force law.
3. After the first 0.3 s in this state, measure motion along the previous pull direction.
4. If that motion is below **2.2 units/s**, accumulate strain at `1 × dt`. Otherwise decay strain at `1.8 × dt`, to a minimum of zero.
5. Each ant has a seeded strain threshold of **0.55–1.45 s**. Crossing it enters YIELD. The threshold is redrawn after each SEARCH.
6. PULL continues indefinitely while the ant feels adequate movement. It does not know whether the whole load is progressing.

### YIELD — gray

1. Stop applying force for **0.22–0.64 s** (seeded per ant and transition).
2. Retain the previous pull direction for display and subsequent local response.
3. Then enter SIDLE.

### SIDLE — purple

1. Rotate the current patch's outward tactile normal by 90° to get a direction along the surface under this ant.
2. On entry, the ant's own PRNG selects the opposite surface direction with probability **0.25**; otherwise it uses its default handedness. There is no colony-wide turn command.
3. Combine that tangent with **−0.85 × previousPullDirection** and normalize. This is the individual back-off-and-pull-along-the-surface reflex.
4. Apply the side-pull force law for **0.70–1.85 s**.
5. Then enter SEARCH.

This rule can generate a moment, but it never computes a desired load rotation. The resulting rotation direction and amount emerge from patch locations, other ants, and wall contacts.

### SEARCH — amber, while on the load

1. Apply no force.
2. Crawl along the locally sensed perimeter at **7 perimeter indices/s** (approximately 35 units/s). Choose crawl direction with the ant's own PRNG on entry.
3. Continue for **0.8–2.6 s**, then redraw the strain threshold and enter PULL.

Every eighth initial ant also begins in SEARCH with a 0.5–2.0 s initial duration.

### SEARCH — free ant

This rule applies to user-added ants and other unattached ants:

1. If a load patch is sensed within 48 units, steer toward that local patch. Grip it and enter PULL when within 9 units.
2. If no load is sensed, combine `0.55 × localScent` with `0.45 ×` a slowly changing individual wander direction based on its own phase and clock.
3. Apply the same 52-unit wall steering, move at up to **32 units/s**, and apply no force to the load until attached.

## 6. Randomness and external interaction

- The requested seed is hashed with FNV-1a; a Mulberry32-style generator supplies initial conditions.
- Each ant receives a separate generator derived from the colony seed and its own ID. Timers, crawl decisions, and handedness therefore vary asynchronously.
- Physics uses no random input.
- The UI can add/remove ants or change their number. This is explicit observer interaction, not an autonomous rescue. Added ants use the free-ant rules above.
- Sound, intent arrows, load trails, contact particles, global progress, and state counts are read-only outputs.

## 7. Ten-seed results

Protocol: served production build in Chromium, default **44 ants**, `/?seed=<n>&speed=max`, 120 Hz fixed physics, 180 s cutoff. Timings below are simulated seconds from the browser's `window.__ants` object. A separate Node runner is included for reproduction; tiny floating-point/contact-order differences between JS engines can change chaotic jam durations slightly.

| Seed | Slits cleared | Total trial time (s) | Result |
|---:|---:|---:|---|
| 1 | 1 / 2 | 180.000 | **FAILED — cutoff at second slit** |
| 2 | 2 / 2 | 9.158 | Through |
| 3 | 2 / 2 | 12.283 | Through |
| 4 | 2 / 2 | 15.450 | Through |
| 5 | 2 / 2 | 9.067 | Through |
| 6 | 2 / 2 | 8.425 | Through |
| 7 | 2 / 2 | 23.233 | Through |
| 8 | 2 / 2 | 16.317 | Through |
| 9 | 2 / 2 | 46.050 | Through; long second-slit jam and recovery |
| 10 | 2 / 2 | 29.117 | Through |

**Total: 9 / 10 seeds through both slits.**

### Failed seed report

**Seed 1** clears the first wall, then forms a persistent force lock near the second wall's upper approach. Local yielding, side-pulling, and re-gripping continue, but the colony does not clear the second wall before 180 s. Its final state is `through = 1`, `done = true` because of the cutoff. No special case, external nudge, or hidden retry behavior is used. This is the known unfinished behavioral limitation.
