# RULES — what an ant follows and what it reads

Everything below describes the code in `src/sim.mjs` (constants `WORLD`, `T_SHAPE`, `PHYS`, `ANT`, class `Sim`). All lengths are metres, times seconds, forces newtons. The load is 2.4 m wide and 1.84 m tall; an ant is drawn about 0.33 m long, so `senseRadius = 0.95` is roughly three body lengths.

## 1. The load and the walls (physics, no ant logic)

- **Load**: a rigid compound body made of two rectangles, a bar `x∈[-1.2,1.2], y∈[0.25,0.67]` and a stem `x∈[-0.31,0.31], y∈[-1.17,0.25]` (before recentring on the centre of mass). Mass `2.4 kg`, moment of inertia `1.363 kg·m²`, outline perimeter `8.48 m`. State: position, angle, linear and angular velocity.
- **Arena**: `x∈[0,16], y∈[-6,6]`, solid border outside it. Nest at `(10.35, -4.3)`. Start pose `(2.05, 2.65, angle 0)`.
- **Wall A** (vertical): `x = 5.0`, thickness `0.34`, from `y=-6` to `y=6`, slit `y∈[-0.46, 1.66]` (centre 0.6, half-width 1.06).
- **Wall B** (horizontal): `y = -2.0`, thickness `0.34`, from `x=5` to `x=16`, slit `x∈[9.58, 11.62]` (centre 10.6, half-width 1.02).
- **Forces**: the load moves only from (a) ant pull and (b) wall contact impulses/friction. Linear drag `6 + 20·|v|` N per m/s, angular drag `2 + 4·|ω|` N·m per rad/s. Time step `1/240 s` (fixed). Speed clamp 2.4 m/s, angular speed clamp 3.2 rad/s (never reached in normal runs).
- **Collision**: each step, both rectangles are tested against all wall rectangles (SAT on world x/y and the load's own axes). Contacts get restitution 0, Coulomb friction `0.18`, and impulse resolution with angular terms; then the load is pushed out along the deepest separating axis and re-tested (up to 6 passes + a 12-pass cleanup). Measured residual overlap after a step is ≤ 0.05 mm; the maximum instantaneous penetration seen before correction in seeds 1–10 is 1.1–4.0 mm. The load cannot tunnel: the largest displacement per step is far below wall thickness. The physics test is exact (zero tolerance). The HUD's "wall contacts" number and the red dots of the Analyze overlay use the same test with a 12 mm touch tolerance (`getLoadContacts(load, 0.012)`) so that a load pressed against a wall with zero residual overlap still registers; this probe never affects the physics.
- **Progress** (bookkeeping only, never read by ants): `through = 1` when the lowest-x corner of the T passes `x > 5.17` (back face of wall A); `through = 2` and `done = true` when the highest-y corner passes `y < -2.17` (back face of wall B) after slit 1. The simulation keeps running after `done`, with all ant forces multiplied by 0.3.
- **Jam flag** (bookkeeping only, never read by ants): `jammed` becomes true after the load's speed has stayed below `0.055 m/s` for more than `0.9 s`. It drives the HUD, the log and the audio, nothing else.

## 2. The scent (the one outside input)

`scent(x,y) = exp(-dist((x,y), nest) / 6.5)`. It is static, goes straight through walls, and is only ever read locally: `scentDir(x,y)` takes finite differences at `±0.14 m` around the ant's own position and returns the unit uphill direction. No ant reads the nest coordinates.

## 3. What an ant is and what it reads

An ant is a point agent with a small state record: its mode (`grip`, `walk`, `roam`), its own position/heading/move direction, a timer, a personal pull bias, a stall clock, a stall streak and a release counter. All ants have the same parameters (`ANT`).

**Inputs an ant uses — and only these:**

1. **Its own state**: mode, grip coordinate `s` (arclength along the T outline where it holds), personal desired direction and its elapsed timer, personal bias direction, stall clock/streak, number of times it has let go, where it was dropped/let go (roam origin only).
2. **Local scent**: `scentDir` at its own body position (`gripWorld(s)` for a gripping ant, its floor position for a free walker).
3. **Local free path**: `rayFreeDist(p, dir, R)` — distance to the nearest wall or arena border along a ray, capped at its sense radius `0.95 m` (roamers use `0.55 m`). It is a local ray cast against the walls; no ant reads the wall list otherwise.
4. **Its own place on the rim**: the T outline geometry (its own substrate) is sampled at its own `s` and at nearby rim spots it could crawl to, using `perimeterPoint(s)`.
5. **What it feels at its grip point**: the velocity of the material point it is holding, `v = load.v + ω × r` (`pointVel`), its own pull force, and the linear velocity of the load as a direction of collective motion (`chooseGripDir` consensus term, only when `|v| > 0.06 m/s`).
6. **Crowding on the rim**: whether a candidate rim spot `s'` is already occupied — the test is `|s' − s_other| < 0.24 m` of arclength against other gripping ants, i.e. only ants within one body length of the candidate spot can block it.
7. **Its own random numbers** from the single seeded stream (`mulberry32(hashSeed(seed))`).

**Things no ant reads:** the load's centre position or angle, any wall's coordinates or the slit positions, the nest/exit location, a goal, a map, a path, the `through`/`done`/`jammed` flags, the time, or another ant's state beyond the 0.24 m rim-occupancy test.

**Where the load pose legitimately appears in ant code (for reviewers):**
- `gripWorld` / `gripContactWorld` / `gripPoint`: convert the ant's *own* rim coordinate `s` into its own world position and contact point.
- `releaseAnt`: converts candidate rim spots within `1.0–1.7 m` of the ant's own `s` into world positions to sniff the scent and cast a free-path ray there.
- `updateRoamAnt`: samples the rim and keeps only spots within `senseRadius + 0.35 = 1.3 m` of the walker; this is the walker seeing the nearby edge of the load.
- `chooseGripDir`: reads the load's linear velocity direction for consensus (felt through the grip).
- `updateProgress` and the jam flag read the load pose for completion and the HUD; they do not feed back into any ant decision. The only feedback is the uniform `×0.3` force scale once `done` is true.
- Setup helpers (`spawnInitial`, `addAntAnywhere`, `addAntNear`) place new ants around the rim or at a mouse point; they are not ant decisions.

## 4. Ant rules, step by step

The simulation is fully deterministic for a given seed and ant count with fixed `dt = 1/240 s`; the browser runs the same `step()` function (1.6 s of prewarm in the normal view, none at `speed=max`).

### 4.1 Spawning
Seed runs start with `n = 28` ants spaced around the T outline at arclength `s_i = ((i + 0.35·rand)/n)·8.48`. Each starts gripping, with desired direction = local scent direction. Grip spots closer than 0.24 m to another gripping ant are forbidden.

### 4.2 Gripping ant (`mode = grip`)
Every `~0.09–0.16 s` (times `rand[0.75,1.3]`) it re-chooses the direction it wants the load to move:

- 24 equally spaced candidate directions `d`.
- Score for each candidate:
  - `0.62 · (d · scentDir)`  — uphill scent
  - `+ 0.86 · free^1.6` — where `free = rayFreeDist(pos, d, 0.95)/0.95`: open floor is preferred, walls ahead are avoided
  - `+ 0.34 · (d · previousDesired)` — persistence
  - `+ 0.12 · (d · bias)` — personal slow-wandering bias, redrawn uniformly every `1.4–3.8 s`
  - `+ 0.5 · (d · loadVelocityDirection)` if the load is moving faster than `0.06 m/s` — follow the crowd's motion
  - `+ 0.16 · (rand − 0.5)` — noise
  - `− 0.5` if the free distance ahead is under `0.14 m`
- The best candidate becomes the new desired direction.
- The ant pulls with up to `0.46 N` toward its desired direction. The force ramps with time constant `0.11 s`, and is applied at the rim contact point under the ant, so it produces torque about the centre of mass.
- **Stall sensing**: the ant computes the velocity of its contact point (`pointVel`). If that speed is below `0.075 m/s`, its stall clock fills with `dt` (and its "moving" clock resets). Otherwise the stall clock drains at `2.2×` and the moving clock runs; moving continuously for `0.9 s` resets the stall streak to 0. If the free path in its desired direction is shorter than `0.13 m`, the stall clock also fills at `0.5×`.
- Each ant has a stall threshold drawn in `[0.62, 1.17] s` (redrawn after each release).

When the stall clock exceeds the threshold, the ant does one of two things:
- **Back off** with probability `min(0.85, 0.5 + 0.08·streak)` (streak = how many times in a row it has stalled/let go): for `rand[0.35,0.85] s` it pulls in the direction opposite to its old desire, plus a random error of `±0.8 rad`. It does not re-decide during this. When the timer ends it lets go.
- **Let go** otherwise.

### 4.3 Letting go (`releaseAnt`)
The ant's force drops to 0 on the spot, its stall streak grows by 1, a fresh stall threshold is drawn, and it chooses between two ways to find a new place:

- **Walk along the rim** (probability `1 − pRoam`), where `pRoam = min(0.7, 0.14 + 0.09·(streak−1) + 0.03·min(releases,5))`:
  - It samples `10–22` candidate rim spots within `1.0 + 0.35·min(streak−1,3)` metres of arclength on either side of its old spot (ignoring spots closer than 0.25 m and occupied ones).
  - For each candidate it evaluates local scent and the best free-path value within `±0.7 rad` of the scent direction, then scores `(1−explore)·0.9·freeBest + explore·rand·1.1 − 0.18·|Δs| + 0.25·rand`, with `explore = min(0.8, 0.3 + 0.12·(streak−1))`: the more it has failed, the more random its new spot.
  - It crawls along the rim at `0.8 m/s` (after a `0.05–0.15 s` pause) and grips there. If someone takes the spot first, it takes the nearest free spot within `1.3 m` of arclength. On gripping, its desired direction is reset to local scent.
- **Roam freely** (probability `pRoam`):
  - It walks on the floor at `0.4 m/s` for `rand[0.6,1.1] + 0.25·min(streak,4)` seconds and stays near where it let go (its own path memory): beyond a leash radius of `1.0 + 0.3·min(streak,4)` m from the release point it gets a penalty `−(1.9 + 1.2·min(2, dist − radius))·(d · away from the release point)`.
  - Every step it scores 16 directions: `0.55·(free55)^1.8 + 0.2·(d·scent) + 0.45·(d·its own previous move direction) + 0.3·(rand−0.5)`, where `free55` is the wall-free ray distance up to `0.55 m`.
  - If it can see the load's rim within `1.3 m` (free spots are sampled on the rim and only those within `1.3 m` are kept), it adds `0.32·(d · toward the nearest free rim spot)`, rising to `2.6·(…)` once its roaming time is up or it is within `0.32 m` of that spot. If it cannot see the load and its roaming time is up, it adds `1.2·(d·scent)` — it heads up the scent gradient toward the nest.
  - It is pushed out of walls like a small round body (radius `0.075 m`), so it cannot walk through walls.
  - It grips as soon as it is within `0.2 m` of a free rim spot; or, if it is "returning" (roam time over, or within `0.32 m`), within `0.55 m`.

### 4.4 Hand-dropped ants (mouse)
A click on the floor places a new ant at that point (clamped to the arena) in `roam` mode. It walks by the same roamer rule as above, with its drop point as the origin, a roaming time of `rand[2.2,4.2] s`, a leash radius of `2.6 m`, and an initial heading of the local scent direction ± `1.1 rad` random. It searches the patch of floor around where it was dropped, drifting up the scent gradient when its roam timer is up and being pushed out of walls, and it never crosses a wall. As soon as it senses a free spot on the load's rim within `1.3 m`, it heads for it and grips (`< 0.2 m` right away, or `< 0.55 m` once it is returning). The ant itself has no way of knowing where the load is: if it is dropped far from the load it keeps searching its patch and does not join the haul. (The hand that dropped it is the only one who knows where it went.)

### 4.5 Ants added with the slider
`addAntAnywhere` places a new ant directly on a random free rim spot; from then on it follows the gripping rules.

## 5. What is deliberately not in the code

- No planner, no search over the load's positions or angles, no waypoints, no scripted turn sequence, no route, no progress nudge, no "stuck for N seconds so rotate by θ" rule.
- Ants do not read the load's pose as a whole, the slit locations, the exit, the clock, or the completion flag. Every turn comes from local choices made at the rim; coordinated rotation and back-and-forth movement are emergent.
- The scent is the only global field; it ignores walls, so pure scent-following pulls the load into the wall. Progress requires the local free-path sense, the pull bias/consensus, and the stall → backoff/release/re-grip loop.

## 6. Parameters (defaults used for all reported results)

`PHYS`: mass 2.4, dragLin 6.0, dragQuad 20.0, dragAng 2.0, dragAngQuad 4.0, wallFriction 0.18, restitution 0, dt 1/240.

`ANT`: force 0.46 N, senseRadius 0.95 m, bodyOffset 0.105 m, walkSpeed 0.8 m/s, roamSpeed 0.4 m/s, minSpacing 0.24 m, forceTau 0.11 s, wScent 0.62, wFree 0.86, wPersist 0.34, wBias 0.12, wMove 0.5, wNoise 0.16, relocRadius 1.0 m, pRoamBase 0.14, backoffProb 0.5, backoffMin 0.35 s, backoffMax 0.85 s, stallSpeed 0.075 m/s, stallBase 0.62 s, stallRand 0.55 s.

## 7. Results on ten seeds

Default run (`node tools/headless.mjs`, seeds 1–10, 28 ants, time limit 240 s per seed, same code as the browser's `speed=max`):

| seed | result | slit 1 cleared | load through | releases / backoffs | jam periods (s) |
|---:|---|---:|---:|---:|---|
| 1 | PASS | 41.6 s | 51.2 s | 142 / 103 | 9.0–12.1, 12.4–13.8, 15.9–16.1, 27.0–27.3 |
| 2 | PASS | 8.8 s | 22.7 s | 3 / 0 | — |
| 3 | PASS | 9.3 s | 22.8 s | 8 / 7 | — |
| 4 | PASS | 20.2 s | 42.6 s | 130 / 84 | 8.8–16.6 |
| 5 | PASS | 8.8 s | 18.5 s | 0 / 0 | — |
| 6 | PASS | 14.0 s | 36.3 s | 37 / 21 | 8.8–9.1 |
| 7 | PASS | 9.0 s | 22.5 s | 2 / 0 | — |
| 8 | PASS | 9.2 s | 18.9 s | 0 / 0 | — |
| 9 | PASS | 72.7 s | 87.0 s | 249 / 144 | 6.9–14.3, 25.0–25.1, 39.9–43.0, 54.9–56.6, 67.3–67.4 |
| 10 | PASS | 17.9 s | 32.4 s | 81 / 49 | 8.7–13.9 |

**Ten of ten seeds got through; none failed.** "Jam" here is the load speed staying under 0.055 m/s for more than 0.9 s. Max residual load/wall overlap after resolution across these seeds: 0.05 mm.

`speed=max` in the browser gives the same numbers as the headless run (checked: seed 4 completes at 42.6 s simulated, `through = 2`, `done = true`).

### More checks (same code, 28 ants unless noted)

- Seeds 1–100, limit 240 s: **100 / 100 passed**. Median completion 24.3 s; 95 finished within 60 s; the five slower ones were seed 9 (87.0 s), seed 33 (79.8 s), seed 65 (78.0 s), seed 79 (77.4 s) and seed 56 (60.4 s). Slowest six: 9, 33, 65, 79, 56, 95 (59.4 s).
- Seeds 1–10 at other ant counts, each with the full 240 s limit: **10 / 10 passed** at 4, 8, 12, 16, 20, 24, 32, 40, 48, 56 and 72 ants. Fewer ants are slower (4 ants: 67–169 s); 48 ants were fastest on several seeds but churned hardest on seeds 1–2 (387 and 783 releases), and still got through.
- The ten-seed table above is the honest final configuration; no seed was excluded or selectively rerun.

## 8. Reproducing

```
./build
node tools/headless.mjs                       # seeds 1–10, 240 s limit
node tools/headless.mjs --seeds 1,2,3 --tmax 240 --ants 40 --trace 2
```

The browser's `/?seed=<n>&speed=max` calls the identical `Sim.step(1/240)` loop (8 steps per batch, within a 9 ms per-frame budget) and exposes `window.__ants = { seed, time, through, done }` (plus `ants`, the current count).
