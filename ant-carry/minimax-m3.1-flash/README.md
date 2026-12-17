# Ants vs. Walls

A browser simulation of a colony of ants carrying a rigid **T-shaped load**
across a floor and through **two walls, each with one narrow slit**.

The load is a real rigid body: it has mass, it rotates, it collides with the
walls, and it never overlaps them. The ants are the only thing that moves it.

The point of the puzzle is the **T**. It is longer than any slit, so it
cannot go through sideways. The colony has to haul it to a wall, get it
caught, back it off, turn it, and line it up with the slit before it will
fit. No ant knows any of that in advance.

![the puzzle](docs/frame.png)

## Run it

```sh
./build                 # writes dist/ (module build + one self-contained file)
./run                   # serves it on http://localhost:8080/
./run --port 9000       # ...or on another port
```

`dist/index.html` is the app served as ES modules. `dist/ants.html` is the
same app as a single file with no dependencies - open it straight from disk.

There is no build dependency and no `node_modules`: the simulation is plain
ES modules and `tools/bundle.mjs` concatenates them.

## The page

| URL | what it does |
| --- | --- |
| `/` | the app, with a random seed |
| `/?seed=<n>` | start from that seed (the same seed always gives the same run) |
| `/?speed=max` | run as fast as the machine allows |
| `/?speed=4` | run at 4x, 8x, 2x, 1x, 0.5x, 0.25x also work |
| `/?ants=<n>` | colony size (default 26) |
| `/?film=1` | movie mode: 1920x1080, captions, sound, camera follows the load |
| `/?film=1&record=60` | movie mode that also records itself to a `.webm` |

### Grading interface

The page always exposes

```js
window.__ants = { seed, time, through, done }
```

* `seed` - the seed this run started from
* `time` - simulated seconds since the start
* `through` - how many slits the load has been carried through (0, 1 or 2)
* `done` - true once the load is through both slits (or has reached the nest)

With `?seed=<n>&speed=max` a whole run finishes in about a second, so a
harness can read `window.__ants` a moment after load and get the result.

### Controls

| input | effect |
| --- | --- |
| left click on the floor | add an ant there |
| right click (or shift+click) | take the nearest ant away |
| `space` | pause / resume |
| `n` | new random seed |
| `i` | introspection overlay |
| `s` | mute / unmute |

The panel has buttons for all of these, plus a speed cycle and a
**record 60s** button: the page captures its own canvas *and* its own sound
engine into a single `.webm` file (it is left on `window.__movie`).

## The movie

`docs/movie.webm` is a 60 second, 1920x1080 recording of seed 9 with sound -
the colony hauls the T to the first wall, gets it caught, backs it off,
turns it, pushes it through, and does the same again at the second wall.

To record your own from the page: press **record 60s** (or open
`/?film=1&record=60`). The page captures its own canvas and its own sound
engine into one file and leaves it on `window.__movie`.

## What the ants are allowed to know

Every ant runs the same small rule set, and it may only use

* its own state - where it is, which way it is facing, how long it has been
  holding on, how hard it is pulling;
* what it can sense within about half an ant body length to a few body
  lengths: the surface of the load, a wall right next to it, the edge of a
  hole in that wall, and the local gradient of the scent;
* what it feels through the load where it grips - the motion of that point,
  and whether the load is moving.

It never sees the load's pose, the walls' layout, the nest's position, a
map, or a plan. The full rule list is in [RULES.md](RULES.md).

## The model

* **The load** is two boxes (crossbar + stem) with a real mass and rotational
  inertia, solved against the walls with an OBB contact solver. Contacts
  use reference-face clipping with friction and near-zero restitution, and
  positional correction is capped so a collision can never inject energy.
* **The ants** are point agents with a heading and a velocity. An ant that
  is holding on applies a force at the point it grips; that force is the
  only thing that moves the load. An ant that is not holding on walks with
  a velocity servo.
* **The scent** is a weak field, `exp(-distance / 2.4)` from the nest. It is
  the only guidance in the world and it passes straight through walls, so on
  its own it would drive the load into the wall and leave it there.
* **Walls** are solid except for one slit each. The ants can feel a slit
  only when they are right next to it, and then they haul towards it.

## Layout

```
build              build into dist/
run                serve dist/
src/sim/           the simulation (no DOM, no dependencies)
  config.js        every tunable number
  rng.js           seeded random numbers
  shapes.js        the T, its outline, the walls
  body.js          rigid body + OBB contact solver
  ants.js          the ant, its states, its colours
  world.js         the world and the rules the ants run
src/web/           the browser app
  index.html       the page
  app.js           the loop, the controls, window.__ants
  render.js        the canvas renderer
  audio.js         the synthesised sound
tools/
  bundle.mjs       makes dist/ants.html (one self-contained file)
  serve.mjs        a small static server
  run-seeds.mjs    runs seeds headlessly and prints the table in RULES.md
  run-headless.mjs runs one seed and prints the state
docs/
  movie.webm       the 60 s recording (1920x1080, with sound)
  frame.png        a still from it
```

## Headless

```sh
node tools/run-headless.mjs 9 60 26   # seed 9, 60 s of simulated time, 26 ants
node tools/run-seeds.mjs 1 10 26      # the table in RULES.md
```

The simulation is pure and deterministic: the same seed, the same ant count
and the same number of steps always give the same run.
