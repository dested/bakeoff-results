# Ants carry a T through two slits

A colony of ants carries a rigid T-shaped load across a room split by two walls, each with one slit narrower than the load. No ant knows the plan: each ant follows a few local rules (`RULES.md`) and reads only what is within a few body lengths, what it feels through the load where it grips, and a weak scent that gets stronger toward the nest. Between them they jam, hesitate, back up, turn the load and get it through both slits. Open on a colony already at work; the crowd is what solves it.

Plain HTML + JavaScript (ES modules, Canvas 2D, Web Audio). No dependencies, no build step, nothing fetched from the network.

## Use

```
./build            # checks the sources, re-runs the ten seeds headless, smoke-tests the page
./run --port 8080  # serves http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/`. Useful URLs:

| URL | |
|---|---|
| `/?seed=7` | a given seed at real speed |
| `/?seed=7&speed=max` | that seed as fast as the page can compute |
| `/?speed=20` | fast-forward (1, 2, 5, 10, 20, max) |
| `/?ants=60` | start with a different number of ants (default 160) |
| `/?film=1` | the self-running film: fixed seed, real speed, intent arrows on, sound on, no controls |
| `/?arrows=0`, `/?trail=0`, `/?scent=1` | overlays |

`window.__ants` is `{ seed, time, through, done, ... }` — `time` in simulated seconds, `through` 0, 1 or 2 slits cleared, `done` true once both are cleared. It also carries `arrived` (load reached the nest pocket), `x`, `y`, `angle`, `slitTimes` and `counts` per mode.

## What to try first

1. Open `/?seed=7` and watch the load reach the first wall: the stem goes into the slit, the crossbar jams, the ants on the front are squeezed out, the rest jitter and re-grip until the T turns and goes through. The faint line is the load's trail; the coloured arrows show which way each gripping ant wants to pull (amber: toward the scent, cyan: following the motion, pink: trying a direction, grey dot: holding on; faint ants with no mark are searching).
2. Press `5` for 5× speed, or `6` for max, and watch the second slit — same problem, slightly tighter.
3. Drag the ant slider down to 40 and restart (Shift+R): with a thin crowd the jams get long. Drag it up to 400 and the load goes through almost without hesitating.
4. Left-click anywhere to drop ants, right-click to remove them near the pointer. Drop a dozen on the far side of a wall and see what happens when they find the load.
5. `Z` zooms on the load; `T` toggles the trail; `S` shows the scent field; `M` sound; `R` a new seed.

## What is unfinished / honest notes

- The jam usually resolves by the load pivoting on the stem that is already in the slit, backing off only a little; a full "back right out, then turn" happens in some seeds but is not forced by the geometry.
- Some seeds spend a minute or more at the second wall (seeds 9 and 10 in my ten). All ten got through (`RULES.md`); the run is chaotic, so a different JavaScript engine gives a different timeline for the same seed.
- Sound is procedural (room tone, scuttling that follows the colony, a thump on wall knocks, a chime per slit) and was only checked for absence of errors — nobody has listened to it. Browsers may keep it silent until the first click unless autoplay is allowed.
- Drawing is Canvas 2D at 1080p; there is no WebGL/GPU path, and the ants are stylised (three body parts, six animated legs) rather than anatomically detailed.
- The film mode uses a fixed seed (7) chosen because its two slits are cleared in about 20 s and 43 s at real speed, so a 60-second recording usually shows the whole journey. If the recording machine's browser computes the run differently, it will show whatever that run does.
