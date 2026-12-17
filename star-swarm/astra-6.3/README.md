# Vesper

A real-time strategy game about the space between stars. Your only order is to send part of one swarm to another star. A wave can win a battle and still arrive too late to save the place it came from.

## Run

```sh
./build
./run --port 8080
```

Open [the game](http://127.0.0.1:8080/) in Chrome. The build uses a POSIX shell and copies the self-contained browser modules and assets into `dist`. The server uses Node.js with no package dependencies. It binds to 127.0.0.1. No network access is needed beyond that local server.

[Film mode](http://127.0.0.1:8080/?film=1) starts a live four-way match on Crossfire with four Hard pilots and seed 3938. It uses the same Watch mode available in New game. It starts sound on load and starts another match after the finish. For unattended capture, Chrome must permit audio autoplay. The launch flag `--autoplay-policy=no-user-gesture-required` works for a fresh profile. In ordinary play the first interaction starts the audio.

## Try this first

You are cyan on First Light, facing Hard. The board waits for your first order. Leave the amount at 50% and drag from the large cyan star to the grey two-diamond star down and to the right. Then use your smaller star to take the nearby one-diamond star. Watch where Ember sends its first large wave before committing to the centre.

- Drag between stars, or tap the source and destination in sequence. Tap empty space or press Escape to cancel a selection.
- Tap **25%, 50%, 75% or 100%** for a preset. Slide across the percentages for any whole percent. Orders round up to a whole unit. The mouse wheel adjusts by five points, or one with Shift.
- The dotted preview shows units and seconds to first arrival. Point at a star to see its production and related routes. Hold Shift to reveal every route and arrival time.
- The top bar counts all units of each colour, including those in flight. The number beside a star counts its available defenders. The diamonds show how quickly it produces.
- Use **New game** to change map, opponent or seed, or to watch computer players. The speed button cycles between normal, double and half speed. Pause shows the map and difficulty, with restart and help.
- Keyboard shortcuts include **1–4** for amounts, **← / →** for fine adjustments, **Space** or **P** for pause, **F** for speed, **M** for mute and **?** for help.

## Rules

One, two and three diamonds produce 7, 11 and 16 units a second. Production rests once a star has two minutes of output in orbit. Reinforcements can take it above that threshold. Grey stars have a fixed defending swarm and produce nothing.

Orders commit the units immediately. They fly out in a stream, so the front can engage before the tail has left home. Opponents on the same route meet head-on and cancel one for one. Different routes can cross in projection without interacting. At the destination, friendly arrivals reinforce and each attacker cancels one defender. An exact tie leaves the star with its current owner at zero. The next surviving attacker takes it. A colour without stars can still win a new home with its last flight.

The simulation runs at 30 fixed ticks per second and resolves arrivals within each tick in time order. Units have individual identities, orbit parameters, departure times and arrival times. WebGL2 draws instanced quads, with motion evaluated between ticks. The shader renders the plasma around each sun. The results screen counts captures held for seven ticks, plus the deciding capture, so a split-second exchange under overlapping waves does not inflate the chart or repeatedly trigger a flash. Ownership itself changes immediately.

## Maps

| Map | Sides | What to watch |
| --- | ---: | --- |
| First Light | 2 | Two starting stars per side. Grab the small stars or race for the centre. |
| Undertow | 2 | Cheap outer stars make flanking attractive. |
| The Divide | 2 | Two rich banks with a long flight between them. |
| Crownfall | 3 | A central prize invites attacks from a third side. |
| Crossfire | 4 | Two starting wings and several contested approaches. |
| Afterglow | 6 | Close neighbours and quick reversals. |

Seeded maps support two to six sides. Each starting position has the same set of travel times to matched stars of the same size and strength. Duels use half-turn symmetry. Larger games use rotational symmetry on a disc projected onto the wide display. Flight time uses the original disc distance. The board turns to fit portrait screens.

## Computer players and tests

Easy chooses a large local force and expands toward nearby affordable stars. Medium estimates the result of visible waves and keeps reserves. Hard also evaluates future production, exposed flanks and threatened holdings. It can stage a second wave, send a diversion toward a weak star and then threaten the likely donor, or abandon a lost defence. Its arrival estimates use the midpoint of a wave, which leaves room to surprise it.

Every pilot uses the same integer percentage orders and production rules as the player. Hard and Random use the same 1.25–2.10 second decision interval, rounded to ticks, with a short reaction delay. Random picks a legal source, destination and amount without weighing their value.

Run a complete seeded game synchronously in the browser console.

```js
window.__swarm.play(42, ['hard', 'random'])
```

The result has a zero-based `winner` index into the sides array, simulated `seconds` and the total number of accepted `orders`. Use two to six entries drawn from `easy`, `medium`, `hard` and `random`. This runs the same match engine without drawing, sound or wall-clock waits. It leaves the visible match untouched.

```sh
node checks.mjs
node checks.mjs --duels
```

The first command checks combat, reinforcements, a comeback from exile, map symmetry, pilot cadence, identity conservation and replay determinism. The second also runs seeds 0–199 for each matchup. Hard won 200/200 against Random, 200/200 against Easy and 185/200 against Medium in the local runs. With Hard on both sides, the first seat won 92/200.

## Assets and limits

The nebula in `src/sky.webp` was generated with `art/sky.cpp`. The finished texture ships with the game. The score, reverberation and effects are synthesized locally through Web Audio. Outfit and Space Grotesk are bundled in `src/fonts` with their SIL Open Font Licenses.

The test display has no hardware GPU. I verified gameplay and WebGL frames using Chromium software rendering, and tested CPU preparation with more than 13,000 units. Full 60 fps on the target RTX 4090 is unverified. A simpler canvas renderer handles browsers without WebGL2 and omits the animated plasma. The most crowded six-side battles can still have overlapping flight tags on a small phone.
