# Making a table

One file in `tables/` is one pinball machine. Save it and the running game loads it, no rebuild.

```
npm run check tables/my-table.json     # finds mistakes, plays 40 games, lists which shots are reachable
```

The exact format, with every field explained, is [`src/engine/types.ts`](../src/engine/types.ts). Read it first. Music is in [`MUSIC.md`](MUSIC.md). `tables/maelstrom.json` is a complete example: steal from it.

## The space

Millimetres, seen from above, like SVG: **x right (0-514), y down towards the player (0-1067)**, z up. The ball is 27 wide. Directions are degrees: **0 right, 90 down (to the player), 180 left, 270 up the table**. The artwork uses the same coordinates, so paint where the parts are.

`"base": "standard"` (the default) already gives you the lower third and the outer walls:

```
 outline     walls at x 12 and x 502, round top (radius 235, top at y 12)
 shooter lane x 465-502, its left wall is x 462 from y 250 down. Playable width is x 12-459, the middle is x 235
 laneGate    one-way gate at the top of the shooter lane, from [462, 250] to [500, 196]
 flippers    flipperL pivot [145, 885], flipperR pivot [326, 885], 70 long. Keep y > 850 clear
 slings      slingL / slingR, x 105-160 and 311-366, y 725-828
 lanes       outlaneL x 33, inlaneL x 80, inlaneR x 391, outlaneR x 438, all at y 777
 shoulders   bulges on both side walls, y 550-680, about 19 mm deep: they keep balls out of the outlanes
 drain       y > 1020. The apron covers y > 975
```

So **your design space is x 12-459, y 12-540**, plus the open middle (x 70-400, y 540-700) for lights and the odd post. Change a base part with `"baseEdits": {"slingL": {"power": 2000}, "shoulderL": null}`.

A plunged ball runs up the right, over the arch and down the left. Put a one-way gate near x 150 at the top (see `topGate`) if it should fall into top lanes instead.

## Where the flippers can shoot

The ball leaves a flipper anywhere from about 45 degrees across to straight up. The right flipper (x 326) covers the **left** side and the left flipper the **right** side. Good places for the mouth of a shot, all at y 420-460:

| shot | mouth x | from |
|---|---|---|
| left orbit | 12-58 | right flipper |
| left ramp | 88 | right flipper |
| left-centre | 150-190 | right flipper |
| centre | 235 | both |
| right-centre | 280-320 | left flipper |
| right ramp | 380 | left flipper |
| right orbit | 410-459 | left flipper |

A lane or a ramp mouth needs **42-50 mm** of width. 5 to 7 major shots are plenty. Vary it: side ramps, a centre ramp, an upper flipper (`"type": "flipper", "at": [x, y]`), a spinner in a lane, a hidden hole behind drop targets, bumpers in odd places, a magnet, a disc. Do not copy Maelstrom's layout.

## Rules of thumb that keep it playable

- **No gap between 20 and 32 mm, and no flat tops.** A ball must never be able to rest: every surface it can land on from above slopes. Give walls rounded or angled tops. `npm run check` tells you where balls come to rest.
- Corner radius is the third number of a point: `[58, 140, 189]` makes a true arc. Use it for every lane the ball runs along. Give side walls a few mm of thickness.
- Ramps: start at z 0, climb at 15-25 degrees (about +45 mm per 130 mm) to z 70-105, end at z 20-30 **above an inlane** (`[80, 705, 26]` or `[391, 705, 26]`). Corner radius 60+. `"wireFrom": 250` turns the rest into a wireform. Ramps may cross over anything. Below z 30 a ramp is an obstacle for balls on the playfield, so put it snug against a neighbour, or leave at least 36 mm beside it.
- Pop bumpers: 3, r 27, centres 100-120 apart.
- With `"to"`, a ball comes out of the other hole with that hole's own `kick`, and only the first one fires `hit`.
- A hole needs 20 mm clear all round, and `kick` must point somewhere open. Aim it at a flipper or an orbit, not at the drain between them (x 235, straight down).
- Toys have no collision. Put them behind walls, on plastics, or where the ball does not go. Anything tall at y > 600 hides the flippers.
- Aim for a median ball of 15-35 s with flapping flippers, 0 escaped, 0 given up, few stuck, and every part hit at least sometimes.

## Rules

`{"on": event, "if": condition, "do": [actions], "else": [actions]}`. Events and actions are listed in `types.ts`. Things worth knowing:

- Every part with an `id` has a light with the same id. Targets and lanes that share a `bank` light up when hit; `complete <bank>` fires when all are lit, and the bank resets a second later unless its parts have `"hold": true`.
- Expressions know your `vars`, plus `score ball balls multiball bonusX locked time mult`, `lit(id or bank)`, `count(bank)`, `down(id or bank)`, `min max floor rand(a, b)`.
- `mult` is the playfield multiplier: `{"set": {"mult": 2}}`. Text can contain expressions: `"show": "JACKPOT {50000 * mult}"`.
- A good rule set has: something to do in the first ten seconds, a visible path to multiball (usually lock 2 balls), jackpots in multiball on the ramps, a combo, one timed mode, and one rare big thing. Show progress with `light` parts (arrows at shots: `"shape": "arrow"`, angle 270). Give a light with id `shootAgain` at `[235, 958]` for the extra ball.
- Scores: 100s for bumpers, 1000s for shots, 10000s for completing things, 50000+ for jackpots.
- The first multiball should come easily: start the lock counter at 1 so that a new player sees it in the first minute or two.
- The autoplayer plays your rules by looking ahead at points, lights that turn on, vars that go up and balls that drain. If it farms something dull, that thing pays too well.
- `"show"` goes to a 192 x 48 dot display: 14 letters at most look best, `sub` up to 26.

## Look

A table needs a point of view: one subject, one palette (5-8 colours: a near-black, a mid, a paper, one hot colour, one or two accents) and one display face from: Shrikhand, Monoton, Limelight, Rye, Alfa Slab One, Righteous, Chango, Creepster, Audiowide, Bungee, Barlow Condensed. Think screen-printed poster: flat inks, strong shapes, halftone, big silhouettes. `"kind": "path"` takes any SVG path data, so draw real pictures with it (characters, buildings, plants, machines), large, with a dark `stroke` of 2-4 mm.

Paint in this order: `fill`, big `gradient`, pattern (`sunburst`, `spiral`, `rings`, `waves`), `halftone` for depth, the big pictures, then lettering, then a touch of `grain`. The area behind flippers and slings (y 700-1000) is the most visible on screen. `backglass` is a 600 x 400 poster with the name on it.

Targets and lanes that have a `bank` or `label` get their light for free, about 17-27 mm in front of them: keep lettering out of there. Lights, caps, drop targets and plastics take their colour from `color`; by default caps, targets and slings use the fifth colour of the palette, lights and ramps the sixth. The first is the ink of the apron, the second the cabinet, the third the stripes on the arch. Toys: use a built-in `model`, or build your own from `shapes` (lathe, extrude, tube, sphere...) with `finish` and `anim` (an `extrude` lies flat; `"rot": [104, 0, 0]` stands it up, facing the player and leaning back a little); `raise` makes one rise out of the playfield, `reactsTo` makes it jump.
