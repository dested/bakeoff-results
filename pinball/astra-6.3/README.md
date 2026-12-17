# Night Drive Pinball

A two-table arcade game built with React, Tailwind CSS, TypeScript and Canvas 2D. The city, cars, lettering, hardware and light effects are drawn locally. Web Audio synthesizes the soundtrack, the rolling ball and the cabinet sounds.

## Run

From this directory, with Node 24, npm and Python 3 installed, run

```sh
./build
./run --port 8000
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/). The build installs locked packages and writes the client to `dist`. Only the build needs registry access. The server serves static files on loopback, including the fonts and table definitions. During development, `npm run dev` serves the source with Vite.

## First game

Hold **Space** for about half a second and release. Vary the strength to try to roll through the gold letter. Use **←** and **→** to flip. A held flipper can cradle a slow ball. Let it roll down the bat and flip near the end to aim across the board.

| Action | Controls |
| --- | --- |
| Pull and release the plunger | Space, ↓ or the launch button |
| Left and right flippers | ← and →, A and D, or the two Shift keys |
| Nudge up, left or right | ↑, X or C |
| Pause or resume | P or Escape |
| Restart | R, then confirm |
| Toggle sound | M |

You can also press the left and right halves of the playfield, including with two fingers. Hold the shooter lane on the right to launch. In a regular game sound starts on the first interaction. The sliders button opens **Table & sound**, including a separate music switch.

* The first launch rollover pays a skill shot if it crosses the gold lane within 3.5 seconds. An early drain triggers one automatic save on each stock ball.
* Finish RPM or all targets of a single color to raise the multiplier up to 5×. The multiplier resets after a drain. Incomplete banks and multiball progress carry over.
* Bumpers, rollovers, targets, the left scoop and the right ramp fill the multiball meter. Two more balls launch when it fills. During multiball, the scoop and ramp pay 25,000 each before multipliers.
* Nudge sparingly. Three rapid bumps can tilt the table and cut flipper power and scoring for the rest of that ball.
* Try [Redline](http://127.0.0.1:8000/?table=redline) from **Table & sound**. It has four bumpers, a higher ramp, shorter bats, a steeper playfield, V12 rollovers and a 50,000-point jackpot.

## Exhibition and test API

[Open the exhibition](http://127.0.0.1:8000/?film=1) for continuous play with sound. The first game uses seed 10 on Night Drive. The driver evaluates short physics projections and sends plunger, flipper and nudge inputs. It plays in real time, including drains and new games. A manual flipper input takes over. **Start autoplay** in settings also works on the selected table. Chrome must allow autoplay for audio to start without input.

In the browser console, after the cabinet has loaded, try

```js
window.__pinball.newGame(42)
window.__pinball.play(42, 3)
// Night Drive in Chrome
// { score: 300650, drained: 3, escaped: 0, seconds: 84.84583333333333 }
```

* `newGame(seed)` resets the visible game and stages the first ball for manual launch.
* `play(seed, balls)` is synchronous. It plays a separate complete game on the current layout without drawing, audio, waiting or changing your live score. Numeric seeds set the 32-bit generator directly. String seeds are hashed to 32 bits. Supply a positive integer ball count. With no count it uses the table's stock.
* The test player pulls to the same strength each time and flaps the two bats on independent fixed cycles. It never aims or nudges. Identical seeds, counts and layouts in the same engine give identical results.
* `drained` counts exhausted stock balls. A saved drain or losing one of the additional multiballs does not spend a life. `escaped` counts individual balls that leave the outside limits or pass the bottom away from the drain. `seconds` is elapsed simulation time, including launches and ball transitions.
* Run `npm test` after building for regression checks or `npm test -- 1000` for 1,000 three-ball games on each catalog table. The tests also exercise contacts, tilt, controls, deterministic replay and a minute of exhibition play.

## Build a table

For a quick change, open **Table & sound → Edit or import table**. Paste JSON or load a file, then **Apply & start**. **Export** saves the text as a file. The browser stores one custom layout, the last selected table, sound choices and high scores by table ID. Export a custom table before replacing it.

For a permanent addition, copy `public/tables/night-drive.json`, give the copy a new `name` and unique `id`, and add the filename to `public/tables/index.json`. Build again. The menu discovers it automatically. Open `/?table=<id>` to go straight to it. `?film=1` always defaults to the first catalog entry unless you also specify a table.

An example prompt for a future coding session is

> Make a third table called Coast Run from Night Drive. Keep the original. Give it five balls, add a gold bumper at (335, 545) with radius 32 and 1,500 points, and make the ramp worth 8,000. Register the JSON in the catalog and test 100 games for escapes or traps.

### Layout reference

The common cabinet is 720 × 1140 units, origin at the top left. Positive Y points toward the drain. The field centerline is x = 335.5. A ball has radius 13.5. Leave more than 27 units of clear travel between obstacle surfaces. See `src/table.ts` for the data types and physical rail radii, and `src/config.ts` for import bounds.

| Key | What it controls |
| --- | --- |
| `balls`, `multiballAt`, `rules` | Stock, meter threshold, save duration, skill shot, bank and jackpot values, slingshot points and extra multiballs |
| `physics` | Downfield acceleration, drag, launch speed, rubber bounce, flipper rise time and bumper kick |
| `flippers` | Left pivot, bat length, rest and raised angles in degrees. The right bat mirrors the left. |
| `rails` | Absolute paths using separate M, L, Q, C and Z commands with space-separated coordinates. Set `pair` to true for a mirrored copy. The first segment of a sling is powered. |
| `gate`, `posts` | Shooter check gate endpoints and round post centers |
| `bumpers`, `targets` | Round pop bumpers and target segments. Colors are pink, cyan or gold. A color forms a target bank. |
| `lanes`, `switches` | Labelled top rollovers and orbit or return switches |
| `scoops`, `ramps` | Catch and eject positions and velocities, and ordered raised track paths from entrance to return |

## Physics and limits

The same 480 Hz solver runs the cabinet, exhibition and test API. It uses a static spatial grid, iterative contacts, moving tapered flippers, tangential impulses with spin, ball-to-ball restitution and seeded variation in launches and powered contacts. A ball resting away from a held bat can trigger a ball-search pulse.

This is a planar arcade simulation. Ramps constrain a captured ball to a sampled path, scoops use a timed eject, and flippers follow a powered motion curve. There is no airborne ball or flexible-rubber simulation. Imported layouts share the illustrated Night Drive cabinet and its shooter, apron and drain geometry. Validation checks shapes and ranges, but it cannot prove a custom layout is playable. Test narrow clearances and unreachable targets. The fast simulator throws if a layout stalls for an excessive time.

Font, icon and runtime license notices are in `public/licenses`.
