# LUMENFALL

*stars, and the swarms that take them*

A real-time strategy game with exactly one verb: **send**. You own stars. Stars make
small bright units. You drag from one star to another and a swarm flows across the
dark, orbits, swarms, cancels out one-for-one against whatever meets it, and takes
the star if there are enough of them left. Last colour left wins.

No build menu, no second unit, no resources. The depth is all in timing, distance,
where you are thin, and what the others are doing to each other.

## Run it

```
./build          # once, from a clean checkout (syntax + module + smoke check)
./run --port 8080
```

Then open `http://127.0.0.1:8080/`. `./run` keeps serving until stopped.
The game is plain ES modules + WebGL2 (Canvas2D fallback if WebGL2 is missing);
after `./build` nothing is fetched from the network — no CDNs, no fonts, no images.

## Play it

- **Drag from one of your stars to any other star.** The longer the drag, the larger
  the fraction of the garrison that goes (8%…100%, shown on the ring around the
  source star and next to the cursor). Release to send. Works with mouse or one thumb;
  multi-touch drags from several stars at once are supported.
- Drag onto your own star to reinforce it. Units in flight to a star that changes
  hands still attack whatever it became.
- Fleets that pass close to each other in the dark fight and cancel one for one,
  so lanes can be intercepted and defended mid-flight.
- `Esc` or the Ⅱ button pauses. ♪ toggles sound.

## Watch it

- Menu → **watch the machines play**: a self-played match with a slow cinematic camera.
- `http://127.0.0.1:<n>/?film=1` — the film: a curated playlist of self-played matches
  (hard/medium AIs only, no human), each 45–60 s, looping forever, with the camera
  drifting toward the action. It starts by itself. Sound is synthesised in WebAudio;
  browsers block audio before a user gesture, so if the window opens without one the
  ambience fades in at the first click/keypress (the film retries automatically).
- Handy URLs: `?auto=1&seed=5&sides=4` jumps straight into a match; add `&pvp=1` to
  watch four AIs, `&map=The%20Ring` for a handmade map.

## The script

```js
window.__swarm.play(seed, sides)   // sides: ["hard","random",...] , 2+ entries
// -> { winner, seconds, orders }  winner = index into sides; runs headless, as fast as it can
```

`"random"` issues random legal orders at the same pace as `hard`. Measured over 200
matches per pairing (generated maps):

| matchup | hard wins |
|---|---|
| hard vs random | 100% |
| hard vs easy | 79–83% |
| hard vs medium | 54–60% |
| medium vs easy | 70% |

## Maps

Six designed by hand, each with an idea (menu dropdown):

- **Crossroads** — four corners, one rich middle; whoever holds the ring feeds four fronts.
- **Two Rivers** — three lanes between two homes; the middle column is richest and most watched.
- **The Ring** — six homes around a fat middle; neighbours are also your first enemies.
- **Anvil** — a triangle of homes around one big prize; two gates in, one way out.
- **Shoals** — five scattered homes, a rich archipelago between; long lanes get intercepted.
- **Gauntlet** — a narrow S through the middle and two wide flanks around it.

Plus seeded generation for 2–6 sides: start positions and neutral stars are placed with
rotational symmetry, so every side gets the same opportunities; the seed input (or ⚄)
picks the map.

## The machines

Three thinking levels, same economy, human-paced orders (~0.4–1.2 orders/s):

- **easy** — greedy: strongest star sends 70% at the nearest thing it can take. No defence.
- **medium** — scores every (source, target) pair against garrison + incoming
  reinforcements + production-in-transit, defends threatened stars, commits to waves.
- **hard** — everything medium does, plus: synchronised multi-star assaults on one
  target, a persistent campaign against the juiciest enemy star, loot-seeking on
  thin-held stars, punishment of overextended enemies, occasional feints, and
  per-star commitment cooldowns so it masss before it strikes instead of dribbling.

All levels see and do only what the player can (the game has no fog), and are
rate-limited like a fast human.

## What's unfinished / honest notes

- The film's soundtrack depends on the browser's autoplay policy; see above.
- The WebGL2 renderer is the primary path but was developed against a Canvas2D
  fallback in a GPU-less test environment; both paths were exercised headlessly,
  the GL path by review only.
- Field interception is discrete-ish (continuous cancellation inside a small radius);
  fleets do not actively steer to intercept — they only fight if their paths cross.
- No alliances/negotiations (the game has one verb), no spectator UI beyond the film,
  no settings beyond sound/pause.
- AI "feints" are occasional and cheap on purpose; they read as improvisation, not plan.

## Layout

```
index.html      shell, menus, HUD
css/style.css   the quiet look
js/rng.js       seeded randomness
js/maps.js      constants, seeded generation, six handmade maps
js/sim.js       the whole game rules (deterministic, fixed 60 Hz step)
js/ai.js        the three levels + random
js/particles.js visual swarms (orbiting garrisons, flowing fleets)
js/render.js    WebGL2 renderer (nebula, stars, units)
js/render2d.js  Canvas2D fallback renderer
js/fx.js        overlay: drag line, fraction ring, garrison numbers, capture rings
js/audio.js     synthesised ambience + event sounds (WebAudio, no assets)
js/game.js      controller: loop, input, camera, HUD, fleet/particle sync
js/main.js      boot, menus, film playlist, window.__swarm
server.js       static server (node, no deps)
tools/          simtest / sweep / check / filmsearch harnesses
build, run      the two executables
```