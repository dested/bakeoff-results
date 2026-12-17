# Ant Cargo — two slits

A dependency-free browser simulation. A crowd of ~200 ants must carry a rigid
T-shaped cargo piece through **two walls, each with a single narrow slit**, to a
nest. No ant knows the route: every ant senses only its own body, its
neighbours within a few body-lengths, the pull of the cargo at its grip point,
and a weak nest scent that penetrates walls. All coordinated behaviour emerges
from those local rules plus a stuck-recovery behaviour tree.

Built with plain ES modules + Canvas2D + WebAudio. No frameworks, no build step,
no `node_modules`.

## Run it

```sh
./build              # syntax-checks every module, verifies files & size
./run --port 8123    # serves the project (or: node server.mjs --port 8123)
```

Then open:

| URL | what |
|---|---|
| `http://localhost:8123/` | interactive sandbox |
| `http://localhost:8123/?film=1` | self-playing cinematic film (1920×1080, sound) |
| `http://localhost:8123/?seed=7&speed=max` | deterministic seed at max speed |

`?seed=<n>` fixes the RNG (load start, ant scatter, behaviour jitter).
`?speed=` accepts `1`, `5`, `20`, `60`, `max`.

## Controls (interactive mode)

- **click** on the canvas: add an ant at that point
- **right-click**: remove the nearest ant
- **space**: pause / resume
- **i**: toggle internals overlay (forces, velocity, torque arcs)
- **m**: mute / unmute
- **r**: new random seed
- panel: seed box, New seed / Restart / Pause, ant-count slider (10–500),
  speed buttons (1× … max), Internals, Mute

`window.__ants` exposes `{ seed, time, through, done, delivered }` for
inspection/automation.

## Film mode

`?film=1` hides the UI, renders at a fixed 1920×1080 backing store (letterboxed
to the viewport), runs the sim hands-off, plays an ambient WebAudio drone with
jam thuds and delivery chimes, shows a title card with seed/status, and
auto-restarts with a fresh seed after a delivery (or 150 s). Nobody touches it.

> Audio autoplay is blocked until a user gesture in most browsers; the film
> starts the `AudioContext` on load and resumes it on the first click/keypress,
> so sound may be silent until you interact once. This is a browser limitation,
> not a simulation one.

## Layout

```
index.html          page shell (canvas, HUD, control panel, film overlay)
css/style.css       dark theme + film letterbox
js/rng.js           mulberry32 seeded RNG
js/world.js         geometry: room, two walls w/ slits, nest, T-load shape, scent field
js/load.js          rigid-body cargo: integrate + exact AABB collision vs walls
js/ants.js          local sensing, haul/stuck behaviour tree, the "opening" finder
js/sim.js           the world step: ants, load, collisions, events, snapshot
js/render.js        Canvas2D renderer (walls, nest, load, ants, scent, internals)
js/audio.js         WebAudio drone / thud / chime
js/main.js          app loop (fixed-dt accumulator), UI, film mode, window.__ants
server.mjs          zero-dependency static server
build               syntax-check + file/size verification
run                 start the server (--port N)
test/harness.mjs    headless 10-seed runner used for the honest numbers below
```

## Honest results (10 seeds, 200 s sim time each)

```
node test/harness.mjs 10 --tmax 200
```

| seed | delivered | slits passed | where it ends |
|---|---|---|---|
| 1 | no | 0 | pressed to wall 1, ~18° |
| 2 | no | 0 | pressed to wall 1, ~-7° |
| 3 | no | 0 | wedged past slit 1, ~239° |
| 4 | no | **1** (t≈90s) | at slit-2 gap, misaligned |
| 5 | no | 0 | wedged, ~274° |
| 6 | no | 0 | pressed to wall 1, ~20° |
| 7 | no | **1** (t≈52s) | at slit-2 gap, ~34° |
| 8 | no | 0 | pressed to wall 1, ~21° |
| 9 | no | 0 | mid-room, ~210° |
| 10 | no | **1** (t≈38s) | at slit-2 gap, ~218° |

**0 / 10 seeds deliver; 3 / 10 get through the first slit.** The behaviour is
genuinely emergent — you can watch real hesitation, jams, slips and recoveries —
but full delivery is not yet achieved. See `RULES.md` for the sensing contract
and the diagnosis.

## Known limitation (diagnosis, not a bug to hide)

The load reaches the second wall's slit gap but is *misaligned*: the nest pull
drags it horizontally faster than vertically, so it slides along wall 2 past the
gap instead of entering it, and because it is still moving it never triggers the
stuck-recovery behaviours that would re-orient it. A second blocker is that the
crowd's torque cancels out while the load is wedged (net torque oscillates around
zero), so it cannot reliably re-orient to the ~0°/180° that the 96-unit gap
requires. Both are open problems; the sim reports them honestly rather than
faking a delivery.