# Making a table

A table is one JSON file in `tables/`. Physics, rules, art, lights, sound and the machine around it all come from that file. The running game watches the folder: save the file and the table rebuilds in front of you.

The full format, with a comment on every field, is `src/sim/spec.ts`. This page is how to use it well. `tables/hadal.json` is the worked example.

## The loop

```bash
npm run table -- plan  tables/foo.json /tmp/foo.png   # blueprint with ids and a grid. Look at it.
npm run table -- shots tables/foo.json                # where every flipper shot goes
npm run table -- check tables/foo.json                # validate, 40 random games + 4 by a good player
npm run table -- stuck tables/foo.json                # if check reports rescued balls: where they got stuck
```

`check` takes a number of autopilot games as a last argument (default 4; 1 is quicker), `plan` takes `--art` to draw over the playfield art.

A finished table passes `check` with: no problems, `escaped 0`, `stuck balls rescued` 0–2, flapping ball time 15–45 s, and every target, ramp and lane hit by the autopilot at least now and then.

## Space

Real millimetres. `x` 0–520 left to right, `y` 0 at the back down to 1080 at the player (same as SVG). `z` is height. The ball is 27 wide. Walls are 30 high.

Angles are compass headings seen from above: 0 up-table, 90 right, 180 toward the player, 270 left.

| Zone | Where |
|---|---|
| Arch | corners of radius 225 at the top. Balls follow it round. |
| Plunger lane | x 484–520. Its divider ends at y 215, with a one-way gate. Playing area is x 0–476, centre x 238. |
| Your part | y 60–680 |
| Standard bottom | y 690–1000: slings, inlanes, outlanes, two flippers (pivots at 143 and 333, y 905). Comes for free; tune with `bottom`. Ids: `leftFlipper rightFlipper leftSling rightSling leftInlane rightInlane leftOutlane rightOutlane`. |
| Apron | y > 988 |

The default bottom also adds `deflectors`: bulges at y 500–670 on both side walls that send orbit returns to the flippers, not the outlanes.

## What the flippers can hit

From the left flipper, shots fan from straight up (x≈170) to the right wall; from the right flipper, the mirror image. Nothing hits its own side steeply. So:

- Put 5 to 7 things across y 380–480, left to right. Each needs an opening of at least 40 mm (ball 27 + room to miss).
- Side lanes (orbits) want 44–48 mm. The classic is a wall at x 48 and x 428 from y≈478 up to y 225, then an `arc` concentric with the arch.
- A shot that goes nowhere is a trap. Every pocket needs a way out: an opening ≥ 40 mm, a kicker, or fill it in with a closed wall.
- Nothing flat and horizontal above y 700, or balls rest on it. Slope tops by 10° or more.
- Leave y 500–690 mostly open. That is where the player gets to see the ball and think. Lights go here.
- Stop a full plunge from screaming around the arch and down the other side: a one-way `gate` across the arch at x≈160 (`heading` 90) drops it into top lanes.

**Older tables (1950s–70s)** work differently: an open middle, three to five bumpers up top under a row of rollover lanes, saucers, drop and standup targets along the sides, no ramps or orbits, a bonus ladder between the flippers. Scores in tens and hundreds. The `electromech` kit rings its chimes by the points scored, so rules don't add them. `bottom.outlane` 41–44 keeps it mean.

## Elements

`wall` (path with corner radii, or `arc`; `closed` makes a solid island with a plastic on top), `post`, `bumper`, `sling`, `flipper`, `target`, `drops`, `rollover`, `spinner`, `gate`, `kicker`, `ramp`, `magnet`, `light`, `flasher`, `prop`.

**Ramps** are `[x, y, z, cornerRadius]` points. Start at `z: 0`. Climb 35–65 mm over 130–170 mm of run. Corner radius ≥ 40 keeps the ball's speed. Past the climb, keep dropping 1–3 mm per 100 so it never stalls. End at z 32 or more above an inlane (x 60 or x 416, y≈700) and the ball drops in. `style: "wire"` looks lighter than `"plastic"`.
- A ball passes under a ramp where its floor is at z ≥ 31, and a ramp clears walls (30 high) from z 32.
- A ramp that climbs 35 mm needs the ball to arrive at about 1.2 m/s, 65 mm about 1.8 m/s. Full flipper shots reach the ramps with that to spare; a shot from a third flipper is often slower, so keep its ramp low.
- Two ramps can cross if their floors differ by 31 or more: 33 and 65 works. Nothing above 75 (glass).
- Bumpers are 50 tall: don't run ramps over them below z 62.

**Kickers** hold the ball, then throw it. Balls faster than `maxSpeed` (3200) fly over. Aim `eject` at a flipper: from the middle of the table that is heading 185–188 at 900 mm/s. `hold: -1` waits for a rule to `kick`.

**A third flipper** goes higher up by a side wall, `side` as on that wall, with `rest` 45–55 if it should shoot across the table rather than up it. Fill the pocket behind its pivot with a wall so balls can't settle there.

**Islands**: `closed: true, material: "rubber"` gives rubber bands on posts, with bulbs that light the playfield underneath. `"metal"` and `"wood"` are solid.

## Rules

```jsonc
"rules": {
  "vars": { "locks": 0, "jackpot": 20000 },      // your numbers, reset every game
  "perBall": ["combo"],                          // ...and these every ball
  "sets": { "SUB": { "members": ["laneS","laneU","laneB"], "lights": ["l_s","l_u","l_b"], "laneChange": true } },
  "on": [
    { "on": "SUB.complete", "do": [ { "add": { "bonusX": 1 } }, { "say": "BONUS {bonusX}X" }, { "sound": "complete" } ] },
    { "on": "maw", "if": "lit.l_lock && !multiball", "do": [ { "add": { "locks": 1 } }, { "if": "locks >= 2", "do": [ { "multiball": 3 }, { "set": { "locks": 0 } } ] } ], "else": [ { "score": 2500 } ] }
  ],
  "goals": [ { "if": "multiball", "text": "Ramps for jackpots" }, { "text": "Spell SUB", "progress": "set.SUB / 3" } ],
  "bonus": "depth * 10", "ballSave": 10
}
```

**Events** are element ids, plus:
`<drops>.1` … `.n`, `<drops>.complete` · `<ramp>.enter`, `<ramp>` (made), `<ramp>.exit` · `<kicker>` (ball in), `<kicker>.out` · `<spinner>` (each half turn), `<spinner>.enter` · `<set>` (a new letter), `<set>.complete` · `<timer>.end` · `game.start` `ball.start` `ball.launch` `ball.drain` `ball.saved` `multiball.start` `multiball.end` `tilt` · anything you fire with `{ "event": "name" }`.

**Expressions** (`if`, numbers, and `{...}` inside `say`): `+ - * / %`, comparisons, `&& || !`, `a ? b : c`, `min max clamp floor round abs rand(a,b) chance(p)`. Names: your vars, `mult` (multiplies every score), `bonusX`, `bonus`, `score`, `ball`, `balls`, `multiball`, `time`, `value` (speed of the last hit), `lit.<light>`, `timer.<name>` (seconds left), `hits.<id>` (this game), `set.<name>` (letters lit), `down.<drops>`, `held.<kicker>`.

**Actions**: `score` `bonus` `set` `add` `light` (`to`: off on blink fast pulse toggle; `for` seconds; `color`) `say` (`sub`, `secs`, `big`) `sound` `music` `kick` `reset` (a drops bank or a set) `multiball` `ballsave` `timer`+`secs` `stop` `flash` (flasher ids or `"all"`) `show` (sweep strobe swirl rain pulse) `magnet`+`secs` `open`/`close` (a wall or gate) `prop` `shake` `event` `if`+`do`+`else`.

Elements with no rule score a small default. `flash: "all"` needs `flasher` elements to light. For "shoot again", use `{ "ballsave": 999 }`. `mult` and `bonusX` go back to 1 on every ball. Music switches to track `multiball` and back by itself.

What makes rules fun: one thing is always lit and the display says what; small goals feed a big one; the best shot pays much more than flailing; multiball within reach of an average player in a good ball. Big moments get `say` with `big`, a `sound`, a `flash: "all"`, a `show` and a `prop`, all at once.

Scores end in 0. Hundreds for bumpers, thousands for targets, tens of thousands for shots, hundreds of thousands for jackpots. (Older-style tables: tens and hundreds.)

## Lights

`light` elements are the glowing inserts in the playfield. Put an `arrow` (with `heading`) in front of every shot at y 500–560, a `circle` for each letter, and a few big ones in the middle that show progress. Rules switch them. Keep them 4 mm clear of each other and of walls. `caption` prints text under it, `label` inside it. A light with the id `shootAgain` follows the ball save by itself.

## Looks

`theme.colors`: `base` is the playfield paint. `primary` and `secondary` should contrast strongly; `accent` is for lines and small things. `gi` is the bulb colour; it decides the mood. Pick a palette that belongs to the theme.

`theme.art.playfield` is an SVG (file next to the table, or inline) with `viewBox="0 0 520 1080"`, so it lines up with the geometry: draw lane art in the lanes, a scene in the middle, something large around y 480–860. Flat bold shapes with outlines read best under lights and glass. No text in SVGs (fonts differ between computers): use `theme.art.text`, which has `size`, `rotate`, `arc`, `outline`, `spacing` and any bundled font.
`backglass` (700×560) is the big picture above the machine; leave the bottom 60 calm. `cabinet` (1300×420) is the side; the machine's front shows its x 54–678 strip with the coin door over the middle, so keep the important part right of x 700. Titles go in `backglassText` and `cabinetText` (same fields as `text`). `plastics` (same size as the playfield) is printed on the island tops.

Fonts: Bungee, Bungee Shade, Black Ops One, Rye, Monoton, Bangers, Orbitron, Righteous, Pirata One, Limelight, Press Start 2P, Pixelify Sans, Jersey 10, Silkscreen, Barlow Condensed, Bowlby One SC, Lobster, Rubik Mono One, Audiowide, Metal Mania, Cinzel Decorative, Faster One, Big Shoulders Display, IBM Plex Mono.

`prop` builds scenery from spheres, lathes, tubes (with `writhe` for tentacles), extrusions and printed cut-outs. A `plate` part is a cut-out: outline points are [x, height] and its `svg` is stretched to fit. `colors.base` is also the middle of every bumper cap, under white text. One large toy with a `react` beats ten small ones. Keep props out of the ball's way and don't hide shots from a player looking from the front: tall things go at the back (y < 250) or above islands.

`theme.display.style`: `"dmd"` (dot matrix) or `"reels"` (score reels, for old machines).

## Sound

`theme.sound.kit`: `modern`, `electromech` or `arcade`. `theme.sound.music` is composed in JSON: see `src/audio/README.md`. Rules can play `light complete lock modeStart modeEnd jackpot superJackpot multiball skillShot comboUp ballSaved knocker chime1`–`chime4`. The machine's own noises (flippers, bumpers, rolling…) play by themselves, and `jackpot`, `superJackpot` and `multiball` already include the knocker. Other names are silently ignored.
