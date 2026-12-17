# Ants carry a T — rules

Colony of ants collectively carries a rigid T-shaped load through two narrow
slits into a nest. No planner: every decision is made by an individual ant from
information it can physically sense. The load's path through the arena is an
emergent consequence of local rules only.

## Arena and load

* Room 1600×900 (y grows downward), walls 24 thick.
* **Wall 1** is vertical at x=520 with a slit (gap) at y ∈ [450, 576] — 126 wide.
* **Wall 2** is horizontal at y=300 with a slit at x ∈ [760, 865] — 105 wide.
* **Nest** at (1000, 180), a glowing target in the region north of wall 2.
* **Load**: rigid T = bar 180×20 + stem 20×60 (extents 180×80), mass 46,
  two convex pieces (bar, stem) for collision. Starts at (300, 629), ~7° tilt.

**Why the load must turn.** The slice of the T that has to fit through a wall
slab is 80 wide when the bar is parallel to the slit, 127 wide at 45°, and 180
when perpendicular. Slit 1 (vertical) is crossed heading east, so the load must
be within ±42° of horizontal to fit the 126 gap. Slit 2 (horizontal) is crossed
heading north, so the load must be within 61°–119° of vertical to fit the 105
gap. The two pass-bands are disjoint and the 45° diagonal (127) fits neither:
the load arrives at wall 2 near horizontal, is stopped at the wall face, and
the ants' collective torque rotates it until it fits. That ~90° turn between
the slits is the experiment.

## What each ant may sense

1. **Own state**: heading, position, timers, a slowly drifting personal bias.
2. **Neighbours** within `senseR` = 44 (~3.5 body lengths): their headings and
   positions (for alignment and separation only).
3. **Local scent gradient** sampled at its own position (the field is the
   nest's attraction, sensed through walls; noisy, finite-difference).
4. **Load surface within reach**: the nearest point and outward normal of the
   load outline when within `inspectR` = 48 (`gripReach` = 16 to grip).
5. **While gripping**: the pull force it applies and the load surface velocity
   at its grip point (felt through its feet).

Nothing else. No map, no knowledge of the load's pose, the slit positions, the
nest coordinates, or the goal state. The metrics below are read by the harness
only and are never inputs to any ant.

## Ant rules

An ant is one of three states: `search`, `pull`, `rest`.

### Searching (walking)
Steering direction = weighted sum of (then normalised, heading steers toward
it at up to 6.5 rad/s with wander noise 3.2 rad/s, speed 27·(0.85–1.15)):

* scent gradient direction × `scentBias` 0.12 (weak homing),
* personal bias direction × 0.72 (slow random walk in `biasTheta`),
* neighbour heading alignment × 0.55,
* separation from ants closer than 11 × 1.6.

**Milling** (when within 48 of the load): walks tangentially along the surface
at a stand-off of 12 (`gripReach·0.75`), corrects radially to hold that
stand-off, and rides the load's local surface velocity — so released ants walk
*with* the load instead of being left behind, and grip points cover the whole
perimeter. Ants also flip their tangential direction at ~0.04/s.

**Grip**: when within 16 of the surface, the cooldown is over, and the surface
walk is over, the ant grips — storing the contact point and outward normal in
the load's body frame. It becomes a puller.

### Pulling
The pull is a bounded motor aiming the grip point at `vWalk` 34 in a desired
direction:

```
F = clamp( kv · (34·dir − gripPointVelocity), |F| ≤ Fmax 26 )   kv = 1.6
```

applied at the grip point (so off-centre grips produce torque). The desired
direction is the same local blend as searching but weighted for pulling:
scent gradient × 1.0 + personal bias × 0.55 + neighbour pull alignment × 0.15
+ noise 0.9. The ant feels only the resulting pull and the grip point's motion.

**Fatigue and release.** The ant is *stuck* when the grip point's surface speed
< 2.6 and its tension > 0.45·Fmax. Fatigue grows 1.6/s while stuck and decays
0.9/s otherwise. Release happens with probability per second:

```
rate = 0.02 + (stuck ? 0.8·stress + (fatigue > 1.1 ? 0.35 : 0) : 0)
       + fatigue·0.12
```

so ants let go spontaneously at low rate, and quickly when a jam makes pulling
hopeless. `stress` = how close the tension is to Fmax.

### Resting and returning
After releasing, an ant rests 0.4–2.2 s (still riding the load at its grip
point), then searches again with a re-grip cooldown of 0.3–2.6 s and a surface
walk of 6–14 s (2–5 s if it released while stuck) before it may grip again.
The surface walk reshuffles grip points around the perimeter.

### Steering summary (local only)
There is no leader, no global plan, no state shared between ants beyond what
neighbours can see. The turn at wall 2 emerges because: grip points are
distributed around the perimeter, pulls are aimed roughly at the nest, and
contacts with the wall face convert those local pulls into a net torque. Jams
and recoveries come from the stress/fatigue release rules: a stuck load makes
ants let go and reshuffle their grip points, which changes the torque and
eventually unjams it.

## Physics (the load)

Rigid body, sequential impulses against the static walls, 8 substeps per frame,
friction 0.22, restitution 0.01, linear damping 0.62, angular damping 1.2.
Wall contacts resolve along the wall's surface normal whenever the body spans
the wall slab (prevents sliding through walls), otherwise along the
minimum-penetration axis. Positional de-penetration keeps overlaps invisible.

## Scent field

A smooth scalar field that grows toward the nest (sensed through walls). Only
its local gradient, sampled with finite differences at the ant's position, is
used — ants never know the field's shape.

## Metrics (`window.__ants`, harness only)

* `through = 1` when the load is fully east of wall 1; `through = 2` when the
  load is fully north of wall 2 (`done`).
* `load` (x, y, ang, v, w), `ants` (total/pull/search/rest), `contactDepth`,
  `seed`, `time`. Never read by any ant.

## Input

The only input is the PRNG seed: `?seed=<integer>`. Same seed ⇒ identical
run (deterministic). `?speed=max` runs as fast as possible; `?film=1` starts
the 60 s sound film (fixed seed 3). Default ants: 84.

## 10-seed results

Configuration: 84 ants, seed 1–10, hard cap 320 s. Measured with
`new Sim(seed, {ants: 84})` headlessly (identical to the browser).

| seed | result | wall-1 cleared | wall-2 cleared (done) | final angle |
|-----:|:------:|---------------:|----------------------:|------------:|
| 1 | PASS | 17 s | 126 s | 129° |
| 2 | PASS | 17 s | 103 s | 131° |
| 3 | PASS | 18 s | 85 s | 128° |
| 4 | PASS | 17 s | 48 s | 126° |
| 5 | PASS | 17 s | 59 s | 131° |
| 6 | PASS | 17 s | 61 s | 135° |
| 7 | PASS | 17 s | 34 s | 18° |
| 8 | PASS | 17 s | 83 s | 129° |
| 9 | PASS | 18 s | 67 s | 132° |
| 10 | PASS | 17 s | 113 s | 131° |

**10/10 pass.** All loads clear slit 1 in 17–18 s at a shallow angle (2–7°,
the slit-1 pass band), then get stopped at wall 2's face and rotated ~90° by
the colony before crossing. Times vary 34–126 s because the jam/release
reshuffling is stochastic: some seeds rotate quickly and slide through, others
shuttle at the gap while grip points reshuffle. No seed failed; the honest
caveat is that the endgame is the slowest phase (the load at the nest has a
weak scent gradient and the crowd partially disperses), and the 126 s seed is
noticeably slower than the 34 s seed. Behaviour seen in traces and visible in
the film:

* stall and recovery at wall 2 (stress release + grip reshuffle unjams it),
* the forced turn (horizontal → vertical) at wall 2's mouth,
* one-sided jams where the load rides one gap edge and slides along it,
* a stalemate near the nest where the pull direction loses coherence and the
  load creeps the last body lengths before the metric fires.
