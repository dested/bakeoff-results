# RULES.md — what every ant may know and do

Everything below is the complete list. The code is `src/sim.js` (no DOM, no drawing, no planner); `src/render.js` only draws, `src/audio.js` only makes sound. Nothing in the sim reads the load's position or angle to decide anything for an ant, no ant reads the map, no waypoint or path exists anywhere, and nothing nudges a stuck load.

## The world (fixed, seed-independent)

| Thing | Value |
|---|---|
| Room | 48 × 27 cm, closed rim; the nest is a pocket (5.4 × 4.6 cm) in the right-hand rim at y = 13.5 cm |
| Walls | two 1.0 cm thick walls at x = 16 and x = 32, each with one slit at y = 13.5: 3.0 cm wide (first) and 2.8 cm wide (second) |
| Load | rigid T: crossbar 4.0 × 0.6 cm, stem 0.6 cm thick, protruding 1.2 cm. Mass 0.3, moment of inertia 0.38 (from its shape). It starts at (6, 13.5) with the stem pointing at the nest. |
| Ant | 0.45 cm long. Default colony: 160 ants (20–400 with the slider). 28 grip points spaced 0.36 cm along the T's real perimeter. |
| Scent | `exp(-distance to nest / 22 cm)`. Passes straight through walls. Nothing else enters the sim from outside. |
| Time step | 240 Hz physics, ants think at 60 Hz. Same seed + same number of steps = same run. |

The T fits a slit only when its crossbar is within about 34–37° of the wall normal, so the stem-first way in jams; the stem is short enough (1.5 cm from the bar's centre) to pass sideways inside a 2.8–3.0 cm slit. That is the whole puzzle.

## Every input an ant reads

1. **Its own state**: position, heading, pull direction, mode, frustration timer, patience, a "walk-away" timer, and one remembered point — where it last touched the load, which it keeps up to date by subtracting its own steps.
2. **The load, only within reach**: the nearest grip point (position and outward direction in the world), whether it is free, and — only where it is gripping — the **velocity of that grip point** (`v + ω × r`), i.e. the motion it feels through the load where it holds it.
3. **The scent at its feet**: three samples inside a 0.3 cm span (here, 0.3 cm in x, 0.3 cm in y), turned into a bearing with Gaussian noise (σ = 14°).
4. **Walls as obstacles for its own body**: whether its body is inside a wall.
5. **Other ants within 0.6 cm** — walking ants only, and only to avoid stepping on them.

Not read, by anything, on an ant's behalf: the load's position, angle, velocity or spin as a whole; the map; the slit or nest location; any direction computed anywhere. The slit-cleared check at the end of `substep()` (which only counts) and the drawing code read the load's state, but no ant's decision does.

## Rules of a searching ant (not gripping)

- **W1** Walk at 1.8–2.6 cm/s. Steering is rate-limited (2–9 rad/s) with Gaussian heading noise.
- **W2** If a grip point is within **2.6 cm** (≈ 6 body lengths): remember it. If it is free and the walk-away timer has expired, walk to its approach point and **grip** when within 0.2 cm. If it is taken, follow the load's edge (each ant has its own fixed circling direction) until it meets a free one.
- **W3** If no part of the load is within 2.6 cm: go back towards the remembered point, using only its own step bookkeeping, and search about there. It never walks towards the nest or the exit.
- **W4** Keep 0.28 cm from other walkers; never stand inside a wall; never under the load.
- **W5** After letting go, wait 0.35–1.1 s (0.6 s or more if it was squeezed out) before gripping again.

## Rules of a gripping ant

Pull direction is always clamped into a cone around the outward direction of the grip (±72°, ±84° when following motion): an ant can only pull from where it stands. The force is constant (1 unit) and applied at the grip point; ants never push.

- **G1 Fresh grip → "toward the scent"**: pull toward the scent bearing as closely as the grip allows.
- **G2 Progress**: `progress = (velocity of my grip point) · (my pull direction)`. If progress > 0.25 cm/s the frustration decays to zero; otherwise it grows. An ant that is only holding (no force) accumulates frustration 2.5× faster.
- **G3 Patience**: when frustration exceeds patience (2.0–5.5 s × a personal factor 0.7–1.3) the ant re-decides: **let go and search** (40%, or 70% if it was only holding), otherwise 50/50 between *toward the scent* (fresh bearing) and *trying a direction* (a random direction inside its cone).
- **G4 Toward the scent**: re-estimate the bearing every 0.7–1.6 s. If the bearing is more than 104° away from the grip's outward direction the ant cannot pull that way from here: it **holds on** with no force, and rule G3 runs 2.5× faster.
- **G5 Trying a direction**: if the load starts moving (> 0.25 cm/s) and is not moving into the ant's own side of the load, switch to *following the motion*.
- **G6 Following the motion**: pull along the load's velocity at the grip, as closely as the grip allows. If the load stops, or moves into the ant's side, hold on (G3 then applies).
- **G7 Squeezed out**: if the ant's body (0.22 cm outside the grip point) ends up inside a wall, it lets go at once and steps aside.

That is all. "Backing up", turning, and going through come from these rules and nothing else.

## How the load moves

Rigid body, semi-implicit Euler at 240 Hz. Forces come only from gripping ants at their grip points (force + torque). Drag stands for the load being dragged over sand (linear and angular). Walls are exact: OBB-vs-box SAT with a clipped contact manifold, sequential impulses (zero restitution, wall friction μ = 0.08), and a position correction that removes overlap every step to 0.1 mm. Over the ten runs below the deepest overlap of load and wall was **under 0.06 mm** (the load is 6 mm thick); nothing passes through a wall.

## What actually happens (watched in the runs)

The colony carries the T stem-first. At a wall the stem enters the slit, the crossbar jams, the ants on the front are squeezed out and the rest press and jitter. Frustrated ants let go and re-grip or pull in random directions; the load hesitates, usually backs off a little, and turns — mostly pivoting on the stem that is already in the slit — until the crossbar lines up, then the informed ants pull it through and everyone else follows the motion. Between the walls the informed pulls turn the T back toward stem-first, so the second slit poses the same problem again. Typical jam: 3–12 s; some seeds take a minute or more of sliding along a wall before the crossbar finds the slit.

## Results: ten seeds, `/?seed=<n>&speed=max`

Run in headless Chromium (Playwright's Chromium 1255) with the default 160 ants. Times are simulated seconds until the whole load is past the wall.

| Seed | Slit 1 cleared | Slit 2 cleared | Both |
|---|---|---|---|
| 1 | 16.8 s | 39.3 s | yes |
| 2 | 13.5 s | 35.8 s | yes |
| 3 | 16.7 s | 58.2 s | yes |
| 4 | 17.0 s | 56.3 s | yes |
| 5 | 16.1 s | 34.8 s | yes |
| 6 | 16.4 s | 60.0 s | yes |
| 7 | 20.5 s | 42.6 s | yes |
| 8 | 18.1 s | 63.2 s | yes |
| 9 | 19.8 s | 95.7 s | yes |
| 10 | 19.5 s | 97.4 s | yes |

**10 of 10 seeds got through both slits.** None failed within the 600 s limit. The slowest (9 and 10) spent about a minute at the second wall, sliding along it before the crossbar found the slit. `results.txt` is regenerated by `./build`.

Two honest caveats. The run is chaotic, so a different JavaScript engine can give a different timeline for the same seed (Node's V8 produced 10/10 as well, with times of 15–21 s and 37–43 s); the table above is from Chromium, the engine the piece is judged in. And with far fewer ants the jams last much longer — the crowd is what solves it.
