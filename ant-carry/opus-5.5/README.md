# Ants carry a T through two slits

A crowd of ants hauls a T-shaped load through a room split by two walls, each with one slit. There is one way
through: crossbar first at the first slit, half a turn in the corridor, stem first at the second. Every run
starts the wrong way round. No ant knows any of this, and nothing in the program does either. They get it
through by pulling, getting stuck, losing patience and trying again.

```
./build                # npm ci, then bundles into dist/
./run --port 8080      # http://127.0.0.1:8080/
```

It needs Node, and the npm registry for `./build` only. The two scripts in `tools/` that run the simulation need Node 22.18 or newer. At run time nothing is fetched from anywhere.

## Try this first

1. Open the page and watch for a minute at real speed. The load usually goes stem first into the dead end.
2. Press **4×**, then **20×**. Most runs take two to ten simulated minutes.
3. Switch on **Wants** while the load is stuck. Red arrows are ants pulling, blue ones are ants lifting. You can
   see them all strain one way, then lose patience one by one, until enough of them agree on something else.
4. Zoom in with the wheel and click an ant. The panel shows its job, where it wants to go, how much patience it has
   left and how sure it is of the scent.
5. Drag the ants slider down to 40, or wipe ants off one side with **Remove**, and see what that does.

## Controls

| | |
|---|---|
| Pause, 1×, 4×, 20×, Max | `space`, `1`, `2`, `3`, `4`. Max runs as fast as the machine allows and stops when the load is through. |
| Ants | 10 to 400. Newcomers walk out of the nest. |
| Mouse: Look, Add, Remove | `L`, `A`, `R`. Look: drag to move, wheel to zoom, click an ant to follow it. Add and Remove: click or drag. |
| Show: Wants, Jobs, Scent, Trace | `W`, `J`, `S`, `T`. Jobs are the paint dots on the ants: red pulls, blue lifts, violet is on top of the load, no dot is searching. |
| Seed | Type a number and press Start, or **New seed** (`N`). |
| Whole tray | `0` |

## Addresses

- `/?seed=7` one particular run. A seed gives the same run in every browser and in Node, down to the last digit, as long
  as nobody adds or removes ants.
- `/?seed=7&speed=max` as fast as possible, then stops at the end. `speed` also takes a number, up to 60. `ants` sets how many.
- `window.__ants` has `seed`, `time` (simulated seconds), `through` (0, 1 or 2), `done` and `ants`.
- `&debug` puts the running app on `window.app`, for looking inside from the console.
- `/?film=1` a minute of seed 98 with a moving camera and sound. It is the ordinary simulation. The cue sheet in
  `src/view/film.ts` decides only where to look and how fast to run, and the clock in the corner shows both.

## What is where

| | |
|---|---|
| `src/sim/ant.ts` | The mind of an ant: all its rules and every constant in them. |
| `src/sim/senses.ts` | The only bridge from the world to an ant. |
| `src/sim/load.ts` | The rigid body: mass, floor friction, wall contact. |
| `src/sim/world.ts` | One step of the world, and the bodies of the ants. |
| `src/sim/arena.ts` | Sizes of the room and the load. |
| `src/view/`, `src/ui/` | Pictures, sound, panel. They read the simulation and never write to the load or to an ant's mind. |
| `tools/seeds.mjs` | Runs seeds without a browser: `node tools/seeds.mjs 1 10`. |
| `tools/check.mjs` | Checks with its own geometry that the load never overlaps a wall, and that nothing but ants moves it. |

[RULES.md](RULES.md) lists every rule, every input and the results.

## Honest notes

- The sizes of the T and the room are mine, not the paper's. I chose them with a throwaway script that checked the
  geometry: that there is a way through, and that going stem first at the first slit is a dead end. That script is not part of this folder, and no result of it other than the sizes is.
- The constants in the ants' rules were tuned by running many seeds (not the ten in RULES.md) and keeping
  what got through sooner. What was tuned are the numbers in `RULES` in `ant.ts`, the same for all ants.
- The slits line up with the nest, so the scent also draws the load toward the middle of the room. That makes a slit
  easier to find than it would be with the slits off centre.

## Unfinished

- I have not seen the film play straight through, live, on a graphics card. The driver in the sandbox I worked in locks up
  at random on any WebGL page, even one that draws a single triangle. What I checked instead: stills from the whole minute,
  stepped frame by frame, and the full minute of sound in real time with drawing switched off.
- Ants give way to each other but are not solid, so in a crush they overlap.
- Ants that let go near the nest do not go in. The nest only gives out newcomers.
- The load is not taken into the nest. After the second slit it is carried to the nest and stays about there.
- On a phone the page works, but the panel takes half the screen.
- Without a graphics card the page draws at half resolution with plainer shadows, and slowly.
- If the browser has no WebGL2, there is no picture. The simulation and the panel still run.
- A browser may hold back the sound in `/?film=1` until the first click or key, if it does not allow pages to start sound by themselves.
