# Ants and the T

A crowd of ants carries a T-shaped wafer to its nest, through two walls with one narrow slit
each. The slits (8.2) are much narrower than the crossbar (12), so the load has to be turned,
threaded, backed off and tried again. No ant knows the way. It is modelled on the
cooperative-transport puzzle run at the Weizmann Institute. It is not a calibrated model of
their ants.

```
./build              # checks the code and lays out dist/ (needs Node; no packages to install)
./run --port 8000    # serves http://127.0.0.1:8000/
```

## What to try first

1. Open the page and watch at real speed. Then press `3×` or `8×`.
2. Press **Look inside** (`I`). Red ants pull, blue ants lift, grey ants search. Each arrow
   is the way that ant wants to go. The white arrow is all the pulls added up, and it has to
   reach outside the white ring (friction) for the load to move.
3. Pick **Inspect an ant** and click one. The panel lists everything it senses and remembers
   at that moment, which is the whole of its knowledge.
4. Drag the **colony** slider down to about 15 and watch them fail to get anywhere. Then
   put it back to 100.
5. Right-drag across the ants on one side of the load to pluck them off.

## Controls

- Speed: `space` pause, `1` real time, `2` 3×, `3` 8×, `4` 24×, `5` as fast as possible.
- Mouse: click or drag to drop ants (or remove or inspect, per the selected tool).
  Right-drag always removes.
- `I` look inside, `F` follow the load, `M` sound, `N` new seed, `R` replay this seed.

## Addresses

- `/?seed=7` runs seed 7. The same seed replays identically, in any browser and in Node.
- `/?seed=7&speed=max` runs it as fast as possible. `window.__ants` is
  `{ seed, time, through, done }`. `done` turns true when the whole load is beyond the second
  wall, or after 30 minutes of ant time, and `time` stops there.
- `/?film=1` plays the 60-second film: seed 94, picked from a few hundred for its struggle,
  with the camera and playback speed directed by `src/view/director.js`. It is the live
  simulation. The director is told in advance when this seed clears each wall, and changes
  nothing in the world.
- Also `&ants=<n>` for the colony size and `&inside=1`.

Changing the colony, or dropping and removing ants, changes what happens next, so a run you
have touched no longer matches its seed.

## Layout

- `src/sim/brain.js`: the ant. Every rule is here, and it imports only arithmetic.
- `src/sim/senses.js`: what an ant is told. `world.js`: what its actions do.
- `src/sim/physics.js`, `geometry.js`: the rigid load and the walls.
- `src/view/`: drawing (WebGL2), sound (made on the spot), camera and controls.
- `tools/run-seeds.mjs`: runs any seeds headless, e.g. `node tools/run-seeds.mjs 1 10`.
- [RULES.md](RULES.md): every rule and input, and the results.

## Unfinished, and things to know

- Ants are not solid to one another in any full sense. Walkers are nudged apart, but legs and
  bodies can still overlap in a crowd.
- Once through both walls they carry the load over the nest and settle there, shifting it
  about. It never goes in.
- Sound starts by itself only where the browser allows autoplay. Otherwise click once.
- Drawing was checked in Chromium on Linux (software rendering, and stills on an RTX 4090
  through WSL). I could not watch it play in desktop Chrome on a real screen, or hear it:
  the sound was only measured.
- The slits are near the limit: at 7.9 none of 64 seeds got through.
- The room's dimensions and the ants' numbers were chosen by running many headless seeds.
  Early on I also used a throwaway search over the load's positions, to learn which sorts of
  room can be passed at all. It is not part of the project and nothing from it reaches the
  simulation. It is too coarse to find the way through at the final 8.2; that the way is
  real is shown by the runs, which never overlap a wall (`tools/sweep-check.mjs`).
