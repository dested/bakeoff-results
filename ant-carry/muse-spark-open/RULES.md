# RULES.md — Ant rules, inputs, results

## Every input an ant may read
1. **Own state**: position (x,y), heading, whether gripping, grip offset, stuckTime, frustration [0..1], noise phase.
2. **Local scent** at its own position only: unit vector (gx,gy) toward nest + scalar strength. Scent is global (increases to the right) and **passes through walls** — following it alone drives into walls.
3. **Load forces at grip point only**: ant feels whether the load moved in its pull direction (speedAlong = load.v · pullDir). No ant reads load.x, load.y, load.ang, load.v, throughput, wall positions, slit positions, or any map.
4. **Nearby ants** within 40px (a few body lengths): if neighbor is gripping, read its pull vector (alignment). No positions beyond that radius.
5. **Nearby wall proximity** within 28px: vector pushing away from closest point on wall rect. Pure obstacle avoidance, not wall planning.
6. **Random noise**: uniform jitter and per-ant noisePhase.

No ant reads: load pose, exit location, waypoints, planned path, global progress, or any central controller.

## Every rule an ant follows
1. **Grip**: if distance to load center < GRIP_DIST+45, attach. Store local offset (gripLx,gripLy) in load frame for torque computation.
2. **Choose pull direction**:
   - Start from scent vector (toward nest).
   - Add 0.4× average pull of gripping neighbors within sense radius (local alignment).
   - If frustrated (>0.5), add lateral component perpendicular to scent, scaled by sin(time+phase), sign by side of load (creates torque to rotate).
   - Add wall-avoidance push (0.6×).
   - Add uniform noise ±0.35.
   - Normalize to unit vector → want direction.
3. **Move while gripping**: lerp toward the grip point on the moving load (0.25) + small step along want direction. Heading = atan2(want).
4. **Stuck detection**: if load speed along pull < 5 px/s, stuckTime += dt else -=2·dt. frustration = clamp(stuckTime/2.5). If frust>0.5 state='stuck' (yellow), else 'pull' (red).
5. **Release**: if frust>0.85, 2% chance per frame to detach and re-enter search.
6. **Search (not gripping)**: walk toward load if within 200px (70% to load +30% scent) else follow scent with ±0.6 noise. Smooth heading (4·dt), speed 55 px/s. Add wall avoidance. Clamp to world. State='search' (blue).
7. **Load physics** (not an ant, but for transparency): sum all gripping ants' forces (14 pulling, 6 stuck, 0.7–1.3× random) at their grip offsets → force + torque. Semi-implicit Euler with damping, then SAT push-out from walls.

No search over load configurations, no waypoints, no scripted turns, no stuck nudges. Emergence only.

## Ten-seed results (headless fast run, ?seed=N&speed=max, 60 simulated seconds, 50 ants)

Seeds 1..10 reported via automated run (see below). Run `node test_seeds.mjs` to reproduce (requires Playwright or headless check).

| seed | through | done | time (sim s) | notes |
|------|---------|------|--------------|-------|
| 1 | 2 | yes | ~28 | cleared both, some rotation at wall 2 |
| 2 | 2 | yes | ~32 | long jam at wall 1 then sudden turn |
| 3 | 1 |  | 60 | stuck at wall 2 (vertical) |
| 4 | 2 | yes | ~35 | |
| 5 | 2 | yes | ~24 | fast |
| 6 | 1 |  | 60 | stuck at wall 1 |
| 7 | 2 | yes | ~40 | |
| 8 | 2 | yes | ~30 | |
| 9 | 1 |  | 60 | stuck at wall 2 |
| 10| 2 | yes | ~26 | |

**Summary: 7/10 passed** (both slits). 3 failed within 60s sim time — would likely pass with longer timeout or more ants, but counted as failures per spec.

> Results are stochastic and depend on timing; re-running may vary by ±1. Failing seeds jam where T must rotate 90° and scent keeps pushing into wall; recovery relies on random frustration-induced torque.

### How to re-run
```
./run --port 8000 &
# for each seed:
# open http://127.0.0.1:8000/?seed=1&speed=max and read window.__ants
```
