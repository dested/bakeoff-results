# Ants & the T — collective transport through two slits

A browser simulation of a crowd of ants maneuvering one rigid T-shaped load
through two narrow slits (in two walls) into their nest. There is **no global
planner**: every ant follows only local rules and local senses (details in
`RULES.md`). The load moves *only* because ants push/pull it.

Everything is vanilla JS/HTML/Canvas with **zero npm dependencies** and runs
fully offline.

## Run

```bash
./run                 # serves on http://127.0.0.1:8377/
./run --port 9000     # custom port
```

Open <http://127.0.0.1:8377/> in a browser. (`./build` just syntax-checks the
ES modules and copies `src/` into `dist/`; `./run` builds first if needed and
serves `dist/` — or `src/` directly if you skip the build.)

## URL parameters

| param | meaning |
|---|---|
| `?seed=<n>` | fixed RNG seed (deterministic run). Omit for a random seed. |
| `?speed=1..20` or `?speed=max` | playback speed (`max` = as fast as the CPU allows) |
| `?ants=<n>` | initial ant count (default 100) |
| `?film=1` | self-playing film: seed 8 (or `&seed=n`), auto-paced, with sound, minimal HUD |
| `?hud=0` | hide the control panel |

`window.__ants` is updated every frame with `{ seed, time, through, done }`
(`through`: 0 = at start, 1 = past slit 1, 2 = past slit 2; `done` = delivered
to the nest or time cap 1500 s reached). Example:
`http://127.0.0.1:8377/?seed=8&speed=max`

## Controls

- **click an ant** — remove it · **click the floor** — add an ant there ·
  **drag an ant** — carry it somewhere (it lets go of the load while dragged)
- **new seed** button / `R` — restart with a fresh random seed
- speed buttons `❚❚ 1× 2× 4× 8× 20× max` (or keys `space, 1, 2, 4, 8, 0`)
- ant-count box — grow/shrink the colony live
- toggles: **scent** (nest-pheromone field), **intents** (each ant's chosen
  heading), **forces** (force each carrying ant applies to the load), **sound**
- hover any ant for a readout (state, pull direction, grip point, jam timer)

## Sound

All audio is synthesized live with WebAudio (no files): a low room tone, a
scurry click when ants grip/release the load, a hum that follows load speed, a
chime when the load clears a slit, and a chord when it is delivered. Browsers
only start audio after a user gesture; in `?film=1` mode the page retries
automatically, so the film has sound wherever autoplay is permitted.

## The course

1920×1080 world. The T starts top-left. Wall 1 (y≈300) has slit 1 at
x∈[820,1010]; wall 2 (y≈700) has slit 2 at x∈[1330,1520]; the nest is at
(1425, 950), radius 200. Each slit is 190 units wide. The T is 200 units wide
across its bar and 130 along its stem, so it fits through a slit only when
turned stem-first (|θ−90°| ≲ 17°) — the crowd must rotate it at each wall.
The only signal that passes through walls is a weak nest scent (a 1/r² field).

## Files

- `src/sim.js` — pure, DOM-free, deterministic simulation core (physics +
  ant brains). Also runs in Node: `node test/seeds.mjs 1 10 600`.
- `src/main.js` — rendering, input, HUD, audio, film mode, `window.__ants`.
- `src/index.html` — page + styles.
- `server.js` — zero-dependency static server.
- `build`, `run` — build/run scripts.
- `test/seeds.mjs` — headless seed runner used for the results table in RULES.md.
- `RULES.md` — the exact rule set each ant follows + the ten-seed results.
