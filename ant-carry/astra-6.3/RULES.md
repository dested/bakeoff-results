# What a worker can do

The controller lives in [ant.mjs](ant.mjs). Its arguments are the worker's private state, a random draw function, the duration of an update and the local signals below. The environment in [sim.mjs](sim.mjs) owns the physical ants, grips, scent field, walls and rigid body. It converts world geometry into those signals and applies the returned effort at the bite point.

## Inputs

One ant is about 17 length units long. All vectors use the same two coordinate axes, with positive y down the screen. Angles are in radians.

| Signal | Available information |
| --- | --- |
| Scent | A two-component local gradient, available even through solid walls |
| Grip motion | Only while attached, the velocity of that bite point, including any motion due to rotation |
| Grip contact | The local surface normal at release and whether a wall comes within 5.2 units of the ant's center |
| Load edge | While searching, relative vector and distance to the nearest detectable bite site and the nearest detectable vacant site, both strictly within 51 units |
| Other ants | While searching, a summed repulsion vector from centers within 15 units |
| Nearby walls | While searching, a summed repulsion vector from surfaces within 15 units, including the tray boundary |
| Internal state | Attached or free, preferred or walking direction, walking speed, strength, bout timer, release cooldown, turn noise, orbit side, filtered motion response and current effort |

The environment evaluates the scent at each worker's own center. If `D` denotes the displacement from that point to the nest, the worker receives only `s = D / sqrt(1 + D·D)`. This is the gradient of `-sqrt(1 + D·D)`. The source is at (1151, 255). Walls have no effect on it. There are no other fields.

The grip velocity is the ordinary rigid-body point velocity. The controller never receives the lever arm, center of mass, rotation, wall coordinates, nest location, seed, elapsed run time, number of workers, crossing count or any route. No rule tests for lack of progress. A worker never inspects another worker's intended force.

## Initial conditions and randomness

The 1200 × 510 tray has wall slabs from x = 407 to 435 and x = 783 to 811. Each has a 176-unit opening centered on y = 255. The T starts at rest, center of mass (211, 255), angle −0.24 relative to a T with its crossbar on the right. The crossbar spans 246, total length is 202, and stock thickness is 46. A straight horizontal slide from the starting pose will hit a wall.

1. A seeded 32-bit Mulberry32 stream in the environment supplies the random draws in worker order. Each draw is uniform in [0, 1). Playback speed, camera, artwork and sound never advance that stream. The worker's visual gait phase is initialized at creation. It has no behavioral effect. [math.mjs](math.mjs) keeps the controller and body trigonometry reproducible across Node and Chrome.
2. Each worker draws a uniform bearing around the circle, walking speed in [83, 119), strength in [0.7, 1.3), remaining bout time in [0, 1.25) seconds and a fair left or right preference. Other accumulators start at zero.
3. There are 88 grip sites. Each perimeter edge is divided into approximately 10-unit intervals with a site at each midpoint. Sites too close to the two inside corners are omitted. At most one ant holds a given site. An attached center rides 8 units outward from its site.
4. The environment deals out random sites without replacement. The first 78% of workers, rounded up and limited by available sites, start attached. At the default 72 ants that gives 57 holders and 15 searchers. The others start 18 to 106 units out from the edge, with collision correction. Extra ants beyond the site count use perimeter sites cyclically for initial placement.
5. A mouse drop creates a searcher at that location. The plus button creates one 25 units outside a random site. Mouse removal picks the nearest center within 25 units. Minus removes the last worker. Removal immediately frees its grip.

## Attached workers

Every physics step lasts 1/90 second. The following rules apply at every step.

1. A fresh bite chooses an independent uniform unit bearing `u` and clears the filtered response `a`. The first displayed effort is `42 × strength × u`. A new bite starts exerting force on the next tick. A worker keeps its remaining bout time across releases.
2. If squeezed within 5.2 units of a wall, release immediately. Otherwise decrement the bout timer. At expiry choose a fresh independent uniform bearing and a new duration uniform in [0.625, 1.875) seconds.
3. Let `v` be the velocity felt through this grip. Update the two components of the response with the same formula.

   ```
   target = 0.18 × v / sqrt(18² + v·v)
   a = a + 6 × dt × (target − a)
   force = 42 × strength × (u + a + 0.09 × s)
   ```

4. With probability `0.21 × dt` release instead of applying this effort. Otherwise transmit the force at the bite point. A holder can brace with its feet and exert inward, outward or sideways effort. The Forces view calls all holders “pulling” and draws their force in teal.
5. On release face along the outward surface normal, set a cooldown uniform in [0.20, 0.67) seconds and choose a new side by fair coin toss. The worker is now free.

The bearings mostly cancel across the group. Motion feedback can reinforce a small imbalance, including a rotation because different parts of a turning T move in different directions. When a wall stops a grip its motion feedback decays. Independent changes of bearing and grip continue, so the resultant can point back out of a jam.

## Searching workers

Free workers walk every physics step and update their steering every third step, at 30 Hz. They transmit zero force.

1. The sensor considers sites within 51 units that face the worker and whose straight segment to it is clear of the partitions. It reports the nearest site and nearest free site separately. The controller gets their offsets and distances only. Occupancy is updated in worker order.
2. Decrement the cooldown by steering interval `h = 1/30`. Update the turn variable with a fresh uniform draw `U`.

   ```
   turn = turn − 4 × turn × h + (U − 0.5) × 24 × sqrt(h)
   ```

3. If a vacant site is sensed and the cooldown has expired, aim toward its offset. Otherwise, when an edge is sensed, use `k × edge + side × perpendicular(edge)` where `perpendicular(x, y) = (−y, x)` and `side` is +1 or −1. Use `k = −0.8` within 21 units during cooldown and `0.75` otherwise. Add `0.045 × turn` radians to the bearing in either edge-sensing case.
4. With no detectable edge, change the walking angle by `h × (turn + 0.72 × cross(heading, s))`, using the current unit heading and the scalar 2D cross product.
5. For each wall and neighbor at nonzero distance `d < 15`, add a unit vector away from it scaled by `1 − d / 15`. Add 1.6 times the combined vector to the desired unit heading and take the resulting direction. The red arrows show this walking direction.
6. If the closest vacant site is less than 11.5 units away and cooldown has expired, bite there. Otherwise walk in the chosen direction at the worker's own speed. The environment projects the free center out of the T with a 6-unit margin and out of walls with a 5-unit margin. This changes the worker only. Personal space between workers is soft.

## Rigid body and scoring

[physics.mjs](physics.mjs) uses two non-overlapping rectangles rigidly joined into one uniform body of unit mass. The moment of inertia sums the two rectangles' centroidal and parallel-axis terms. Every holder contributes its force and moment `rx × Fy − ry × Fx`. The engine integrates velocity with linear and rotational drag at rate 8 per second. No force acts directly toward the nest.

A separating-axis test compares both rectangles with every nearby wall and boundary. The strongest separating plane supplies unilateral frictionless contact constraints. Depending on which box owns the plane, the solver constrains the T's corners against a fixed face or the wall's corners against a rotating face. It projects the proposed velocity with up to 12 sequential impulse passes, using a 0.025-unit contact margin.

A separate sweep bound guards the entire step. For linear closing motion it uses the point velocity along the separating normal. The rotational remainder is bounded by `0.5 × radius × (ω dt)²` with an additional `speed × |ω| × dt²` for a moving plane. The solver shortens the proposed displacement if necessary to preserve separation with a small numerical reserve. There is no positional shove or collision-triggered steering.

After integrating, the scorer checks the smallest x of all eight outline vertices against the far face of the next wall. It records the first full clearance of each slit. The second ends the timed trial. The viewer continues the physics for 1.4 seconds at real speed, with the score fixed. Film mode operates only the same viewer controls a person can use.

## Ten seeds

I used consecutive seeds 1–10 with 72 ants from rest, no interventions and a 600-second simulated limit per trial. **10 of 10 cleared both slits. No seeds failed.** Times below are cumulative simulated seconds, rounded to the nearest millisecond.

| Seed | First slit | Second slit |
| ---: | ---: | ---: |
| 1 | 35.189 | 56.989 |
| 2 | 177.211 | 187.378 |
| 3 | 33.378 | 68.811 |
| 4 | 6.544 | 29.500 |
| 5 | 13.078 | 29.800 |
| 6 | 89.122 | 99.700 |
| 7 | 14.211 | 38.200 |
| 8 | 37.189 | 117.856 |
| 9 | 10.544 | 33.689 |
| 10 | 44.744 | 80.989 |

I checked the finish times in Chromium via `/?seed=<n>&speed=max` against the same model in Node. All ten matched. To repeat the offline run and audit, use `node tests/check.mjs 1 10 600 3`. Arguments are the first seed, number of seeds, time limit and samples per step. The independent test projects explicit polygons onto edge normals at one third, two thirds and the end of each step. The smallest sampled separation was about 0.0000001 arena units. It also verifies that the T stays at rest with zero workers.

These are observed outcomes for one choice of geometry and parameters. I tuned the model through trial runs, including some of these seeds. Success is not guaranteed for other seeds or colony sizes.
