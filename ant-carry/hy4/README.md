# Ants carry a T through two slits

A browser simulation of a crowd of ants carrying a rigid, T-shaped load through
a room split by two walls, each with one narrow slit at a different height. The
T only fits if it is turned, backed up, and turned again. No ant knows the plan:
each one senses only its immediate surroundings and the pull/own movement it
feels through the load at its grip point. A weak scent toward the nest is the
only outside hint, and it passes straight through walls — so scent alone jams
the load. Getting through is entirely emergent from the local forces.

The load is a real rigid body (a planck.js/Box2D compound body) with mass and
exact wall collisions; it moves only because of the forces the ants apply.

## Build and run

```
./build                 # bundles everything into dist/ (needs npm registry once)
./run --port 8080       # serves it at http://127.0.0.1:8080/ and keeps running
```

`./build` runs `npm install` (only if needed) and bundles `src/main.js` with
esbuild into `dist/`. `./run` serves the static `dist/` folder; no CDN, remote
fonts, images, or network access are needed after the build. A prebuilt `dist/`
is also committed so `./run` works even without a prior `./build`.

## How to use it

Open `http://127.0.0.1:8080/`. It opens on a colony already at work: the amber
T, both slit walls, and ~160 ants. The warm glow to the right is the nest/scent.

- **Speed**: buttons `1× 5× 20× 60× MAX` (real speed up to the fastest the
  machine can step). `MAX` runs as fast as possible (roughly 20–25× here).
- **Ants**: drag the ANTS slider (20–320).
- **Drop / remove ants**: left-click anywhere to drop an ant; shift-click or
  right-click near an ant to remove it.
- **NEW SEED** restarts on a new random seed; **RESTART** replays the current
  seed; **PAUSE** (or Space) freezes; **INTENTIONS** toggles the per-ant arrows
  showing which way each ant wants to go; **SOUND** mutes.
- The left panel shows seed, simulated time, speed, pulling/searching counts and
  slits cleared. The legend explains the colours: green = pulling/gripping,
  blue = searching, red = frustrated (wants to turn), and the thin arrows show
  each ant's desired direction. This is the "look inside" view.
- Procedural sound (a low nest drone, soft ant chatter, a chime for each slit, a
  chord on success) starts by itself; no audio files are used.

### URL options
- `/?seed=<n>` — run a specific seed (deterministic).
- `/?seed=<n>&speed=max` — run that seed as fast as possible.
- `/?film=1` — self-running film mode (autoplays, shows intentions, loops onto
  new seeds when a run finishes). Used at 1920×1080 for the recorded film.

`window.__ants` is a live object: `{ seed, time, through, done }` where `time`
is simulated seconds, `through` is 0/1/2 slits cleared, and `done` becomes true
when both slits are cleared (or the 600 s cap is hit).

## What to try first
1. Watch a normal-speed run: notice the load march to the first wall, jam, the
   crowd churn and rotate it, then slide along the wall to the slit and push
   through — then repeat the whole act at the second, higher slit.
2. Toggle INTENTIONS to see the crowd's "opinions" (green arrows agreeing, red
   frustrated ants wanting to turn) during a jam.
3. Jump to `20×` or `MAX` and hit NEW SEED a few times to see different jams and
   recoveries.
4. Drag ANTS down to ~40 and watch runs start failing — the crowd size is doing
   the work. Click to drop a handful of ants back near a jam.

## What is unfinished / honest limitations
- The scent is a linear gradient in x (constant locally-sensed direction). Real
  ant scent fields are richer; this keeps the "one external thing" minimal.
- Ants are point agents, not rigid bodies themselves; they cannot physically
  push each other, and they sense walls rather than each other. Ant–ant
  collisions and pheromone deposition are not modelled.
- The visuals are 2D Canvas (crisp but flat); no WebGL/WebGPU is used despite
  being available, because the physics and readability don't need it.
- Sound is procedural Web Audio; if the browser's autoplay policy blocks audio
  without a user gesture, the ambient layer may stay silent until a click
  (desktop Chrome film recording is expected to allow autoplay).
- Very low ant counts or extreme slider values can make runs fail or look
  sparse; the tuned defaults (160 ants) are the intended experience.
- The 600 s simulated-time cap and the film's auto-restart are conveniences for
  unattended runs, not part of the emergence.

See `RULES.md` for the complete list of ant rules, inputs, and the ten-seed
results.
