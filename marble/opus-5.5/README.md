# Ting

A glass marble bounces by itself, on the beat, across fired pottery standing in a sea of wet glaze.
You only steer. The plate you just left shatters behind you on the off-beat, so there is no stopping.

Each place is a pottery tradition — celadon, Delft blue-and-white, Greek terracotta, Moroccan zellige,
Wedgwood jasperware, tenmoku, majolica, Jun, bisque with kintsugi, Tang sancai — with its own glazes,
its own light, its own sea of slip and its own key. Every sound is made in code, and every instrument
is fired clay: porcelain bowls ring when you land, an udu and a ghatam keep time, a jug plays the bass,
an ocarina joins in when you're on a roll. The breaking plates behind you are the hi-hat.

## Play

    ./build            # npm ci + bundle into dist/ (needs the npm registry once)
    ./run --port 8080  # serves dist/ at http://127.0.0.1:8080/ (also prints the LAN address for a phone)

* **Phone:** drag your thumb anywhere. The marble follows your thumb's movement, not its position, so you can start the drag anywhere on the screen.
* **Desktop:** the marble follows the mouse left and right. Click once to start, and to switch the sound on. Arrow keys or A/D also work. M mutes.
* On first load the marble bounces in place on a big platter; it sets off when you tap or click, or by itself after three bounces.
* After a fall, tap anywhere and you are bouncing again in under a second. Your best score is kept in the browser.

What to try first: land in the **middle** of plates. A centre landing runs a seam of gold through the plate
(kintsugi along the line it will break on), lights a dot under the score, scores more each time the streak grows,
and climbs the scale. Gold beads hang along the line of flight, gold hoops sit at the top of the big leaps,
and shaving past a jar or a bell scores a near miss.

### Scoring
1 per landing · centre landings 2–5 (grows with the streak) · rim landings 2 · bead 1 · hoop 5 · near miss 2.

## URLs and the bot

* `/?seed=<n>` plays world `n` (every restart replays the same world). Without it each run is a new world.
* `/?film=1` is the attract film: the house bot plays world 8 (Delft, then sancai, then majolica) by itself, with sound. `/?film=1&seed=<n>` films another world.
* `window.__marble.solve(seed, bounces)` plays world `seed` with the bot, headless and as fast as the CPU allows,
  and returns `{ survived, bounces, reason }` (a plain object, not a promise). 300 bounces take ~70 ms.

The bot (`src/bot.js`) steers through exactly the same `steer()` function a person does (`src/rules.js`: the
marble chases the target at most 12 units/s, with a 30 ms lag), looks six rows ahead like a person reading the
track, and plans with a small dynamic programme over sideways positions. It is never told the line the
generator intended.

`node test/worlds.mjs [seeds] [bounces] [firstSeed]` runs the bot through many worlds from the command line.
At the time of writing: 250/250 seeds survive 300 bounces, and 180/180 survive 1500 bounces (≈ 12 minutes of play).

## How the world is made

`src/gen.js` writes the world eight beats (one musical phrase) at a time from the seed. A **place** is 5–7
phrases with a shape of tension and rest: an entrance platter, the place's new idea played easy, something
familiar, a rest (often a big two-beat leap through gold hoops), the new idea played hard, then a mix.
New ideas arrive one per place in a seeded order — trays with bottles to slalom, sliding plates, pierced rings,
forks with a gold lane, lily-pond choices, jar gates, half-beat trills, swinging bells, carousels, crossing plates,
late risers, teacups, curtains of pouring glaze, rolling jars, half slabs, a swell — and from the tenth place on,
twists that recombine them (late rising, swells, drift, smaller plates, extra bells, pillars, piercing). The tempo
rises from 114 to about 150 BPM over the first ten minutes.

**Fairness** (`src/lanes.js`) is checked as the world is written, not hoped for. Each phrase is run through a
grid over sideways positions, backwards from its end: from *every* place you could safely land, there must be a
way on at 80% of the steering limit; and the intended line must be steerable at 56%. Bad phrases are rewritten
(about 3.5% are). Moving plates always arrive at their spot exactly on the beat, and nothing can be landed on
that has not been visible for at least ~2.7 beats.

## Code map

| file | what |
|---|---|
| `src/rules.js` | the physical rules: steering, flight, landing, obstacles |
| `src/gen.js` | the endless seeded world: places, phrases, patterns, twists |
| `src/lanes.js` | the fairness check (and the bot's look-ahead grid) |
| `src/sim.js` | the game with no pictures: fixed 240 Hz steps, events |
| `src/bot.js`, `src/solve.js` | the house player and `solve()` |
| `src/render.js`, `src/glsl.js`, `src/shapes.js`, `src/patterns.js` | three.js renderer with hand-written shaders: glaze, glass marble, glaze sea, sky; pottery built from shards that break along real seams; painted decoration drawn in canvas |
| `src/audio.js` | Web Audio: clay instruments synthesised at load, the music scheduled on the bounce beat |
| `src/main.js` | input, HUD, game loop, film mode |

No assets are downloaded at run time: no fonts, images or sounds; everything is generated.

## Unfinished / honest notes

* The look was tuned on a desktop GPU that was shared with other work, so frame-rate numbers measured here
  are unreliable. Phones get lighter geometry, a smaller texture and a dynamic resolution scaler, but I could
  not test on a real phone.
* Audio starts only after the first tap or click (browser rule). The film relies on autoplay being allowed by
  the recording browser.
* The music is generated per place (key, mode, chord loop) but it is simple: drums, jug bass, a hummed chord,
  an ocarina line when you play well, and your landings as the melody.
* There are no unlockable marbles or menus; the best score is the only thing remembered.
* The kiln-night light (every few places) is darker and flatter than the daytime places; it could use lanterns or glow.
* Only some of the ten places were checked visually in later stretches (celadon, zellige, Delft, sancai, majolica, Jun at night).
  The others use the same shaders with their own palettes and painted patterns, but I have not looked at each one closely.
