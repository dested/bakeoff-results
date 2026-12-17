# ABYSSAL — a 3D pinball machine in the browser

A deep-sea pinball table with its own physics engine, a second table (NEON OVERDRIVE), a
machine that can play itself, synthesised sound and music, and tables that are plain JSON, so
a new one can be made by asking an AI assistant.

React + TypeScript + Tailwind + Canvas (three.js / WebGL2). No network needed once built.

```
./build              # npm ci, vite build
./run --port 8000    # http://127.0.0.1:8000/
```

## Try first

1. Press **Enter** to play. Hold **Space** and release to launch: the lit top lane is the skill shot.
2. Shoot the **Kraken** (the ringed hole in the middle) to lock a ball. Shoot it again for **multiball**;
   then ramps are jackpots and the Kraken is the super jackpot.
3. Press **Esc**, then **Watch the machine play**, to see the autoplayer and the cinematic camera.
4. Press **C** during a game to change camera.
5. **Table lab** on the menu: edit the table's JSON, stress-test it, play it.
6. `http://127.0.0.1:8000/?film=1` is the hands-off showcase.

| Key | Does |
|---|---|
| Z, ←, left Shift | left flipper(s) |
| /, →, right Shift | right flipper(s) |
| Space, ↓, Enter | hold and release to plunge |
| X, ↑, . | nudge the ball left, up, right (the fourth quick nudge tilts) |
| C / P / M / Esc | camera / pause / mute / menu |

There is gamepad support (shoulder buttons flip, A plunges), not tried with a real pad.

### The five-part descent (ABYSSAL)

| Lamp | Earned by |
|---|---|
| Coral | knocking down all three orange drop targets (also relights the lock and the left kickback) |
| Pearl | hitting all three gold targets (kickback + a short ball save) |
| Tentacle | the pink ramp twice |
| Current | the blue ramp twice |
| Orbit | a full loop round the top, either way |

All five start **THE TRENCH**: a four-ball, forty-second wizard mode. Elsewhere: light S-E-A to raise the
bonus multiplier (flippers rotate the lit lanes), 25 jellyfish hits start **Jelly Bloom**, and shots made
in quick succession chain into combos.

### NEON OVERDRIVE (the second table)

A different layout with a third flipper on the upper right, a Skyway ramp that crosses over the top, a
short Express ramp that feeds that upper flipper, four bumpers, a firewall of drop targets and a subway
saucer. The lock starts lit and the firewall relights it; two locks start **Blackout** multiball. Clear all five
districts for **Outrun the Sunrise**. Pick it under *Tables* on the menu, or open `/?table=neon`.

## Making tables

A table is one file in `tables/`: geometry in millimetres, art, lamps, toys and scoring rules.
Ask an AI coding assistant in this folder for one ("make me a haunted-mansion table");
`CLAUDE.md` and `docs/TABLES.md` tell it how. Then:

```
node scripts/check-table.ts <id>     # schema, then hundreds of simulated games
```

and reload the page. The server reads `tables/` on every request, so no rebuild is needed.
You can also drop a `.json` file onto the Table lab.

The **Settings** panel changes incline, flipper power, bumper kick, camera, volumes and graphics
without touching the file.

## The physics

`src/engine/` is plain TypeScript with no DOM, so the same code runs in the page, in a worker and in Node.

- Balls are solid spheres with full angular velocity: they slide, then roll (5/7 g·sin θ falls out of
  the friction, it is not a constant), and spin changes how they come off rubber.
- 1 ms ticks, subdivided so nothing moves more than about 1.1 mm relative to anything else per
  sub-step; contacts are rewound to the moment of touching.
- Flippers are tapered capsules with inertia, coil torque and end stops, so cradles, live catches and
  aimed shots come out of the simulation.
- Ramps and wireforms are 3D rails: too slow a shot rolls back out.
- Restitution falls with impact speed; bumpers and slingshots add their own kick.
- Everything random comes from one seeded generator, and the engine carries its own trigonometry (`dmath.ts`):
  Node and Chrome disagree in the last bit of `Math.sin`, which pinball turns into a different game.
  With that, a seed plays identically in Node and in Chromium.

`node scripts/physics-test.ts` checks cradling, shot spread by flip timing, rolling and energy, fires
4000 balls at up to 6.5 m/s (none leaves the table), and plays 200 whole games watching every ball
against every wall: about six hours of play with no centre ever crossing one and at most 0.01 mm of
overlap. `node scripts/sim.ts abyss 300 --svg heat.svg` plays hundreds of games and draws where the
balls went.

## For testing: `window.__pinball`

```js
__pinball.newGame(seed)          // start a game on screen with this seed (you play it)
__pinball.play(seed, balls = 3)  // play a whole game headlessly, flippers flapping at random
// -> { score, drained, escaped, seconds }
__pinball.state()                // score, ball, phase, escaped... of the on-screen game
```

- Same seed, same result (on the selected table; `play` ignores the Settings panel).
- `seconds` is simulated game time, not how long the call took.
- `drained` counts every trip down the drain, including balls that ball-save or multiball handed
  back, so it is usually larger than `balls`.
- `escaped` counts balls that were ever outside the table. It is checked every millisecond, not clamped
  away, and has been 0 in every run so far.

## The film (`?film=1`)

It is the real game: the autoplayer plays seed 41 from the start, with the cinematic camera. In that
minute it makes the skill shot, locks a ball, starts multiball and reaches the wizard mode.

The autoplayer runs in a Web Worker a few seconds ahead of the screen. When a ball heads for a flipper
it tries dozens of flip timings on copies of the game, keeps the best (with a few milliseconds of
deliberate sloppiness) and sends back the button presses; the deterministic simulation on screen replays
them exactly. That is more foresight than any person has, so read it as a demonstration, not as a
fair opponent. The seed was chosen with `scripts/film-seeds.ts` for a lively first minute.
`?film=1&seed=123` shows a different one. Sound starts by itself if the browser allows autoplay;
otherwise the first key or click turns it on.

## What is unfinished or worth knowing

- **Not measured on real hardware.** It was built and checked with software rendering, so the frame rate
  on an RTX 4090 in Windows Chrome is untested. Settings has switches for reflections and full
  resolution if it struggles.
- **Nobody has played it by hand or listened to it.** Flipper feel was checked with scripted tests
  (cradle, aim by timing, reaching the top), sound by loudness measurements. Expect to want tuning:
  `physics` in the table JSON and the Settings sliders are the knobs.
- The autoplayer needs a spare CPU core. If it cannot keep ahead, the game on screen waits for it.
- Ramp shots are narrow (only a small window of flip timings makes one), on both tables.
- One playfield level plus ramps: no upper playfields, magnets or moving toys that affect the ball.
- Ramps are one-way rails: a ball on a ramp does not collide with other balls until it comes off.
- Table art is procedural from a few built-in "motifs" plus the shapes in the JSON.
- Touch screens are not supported.
