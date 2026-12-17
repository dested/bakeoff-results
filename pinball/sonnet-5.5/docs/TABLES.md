# Making tables

A table is one JSON file, `tables/<id>.json`. No code. The file holds the geometry, ramps, lamps,
art, 3D toys, game settings and scoring rules. `src/engine/types.ts` is the authoritative schema;
this page adds the defaults, the behaviour and the layout knowledge that the types do not show.

Contents: [workflow](#workflow) · [coordinates](#coordinates-and-units) · [schema](#schema) ·
[rules](#rules) · [cookbook](#layout-cookbook) · [pitfalls](#pitfalls) · [check-table](#check-table) ·
[starter](#starter-table)

## Workflow

For a request like "make me a haunted mansion table":

1. Decide the theme and two or three signature ideas (a ramp that means something, a lock and
   multiball, a mode, a wizard goal). Then pick a layout that differs from the existing tables in the
   upper two thirds. Keep the proven lower third (flippers, slings, inlanes, shooter lane).
2. Write `tables/<id>.json` (`id` must equal the file name). Start from the
   [starter](#starter-table), `tables/abyss.json` or `tables/neon.json`.
3. Fast loop, well under a minute: `node scripts/check-table.ts <id> 0`
   (schema, references, traps, ramp climb, plunger, what each flipper can shoot).
4. Full loop: `node scripts/check-table.ts <id> 200 --png /tmp/<id>.png`, then **open the PNG and look
   at it**. It shows every collider, id and lamp, the ramps, and a heat map of where balls went.
   Dark areas are never visited; red crosses are stuck spots.
5. Fix every error, then the warnings. Repeat. Finish with 600 games or more.
6. Play it: `npm run dev` (or `./build` once, then `./run --port 8000`) and open
   `/?table=<id>`. The server reads `tables/` on every request, so a page reload picks up changes.

The simulated player flaps at random. It finds traps, escapes and dead elements well. It does not
tell you whether a skilled player enjoys the table. For that, `node scripts/bot.ts <id> 1 2` runs the
look-ahead autoplayer and prints what it did (it is slow: allow a minute or more per seed).

## Coordinates and units

- Millimetres. Origin at the top left, `x` to the right, `y` **toward the player** (down the screen).
  The drain is at large `y`.
- Angles in degrees: `0` = right, `90` = down the table, `-90` (or `270`) = up the table.
- Heights (`z`, ramp path third value) are millimetres above the playfield.
- Speeds are mm/s.
- The ball has radius 13.5 (**diameter 27**).
- Proven cabinet: `"size": {"width": 520, "height": 1100}`, playfield `x` 0..478, shooter lane
  478..520, `drainY` 1062.

## Schema

### Top level

| field | required | meaning |
|---|---|---|
| `id` | yes | same as the file name |
| `name` | yes | shown on the menu, apron and backbox |
| `tagline`, `description` | | menu and backbox text |
| `theme` | yes | colours and procedural art |
| `size` | yes | `{width, height}` |
| `outline` | yes | list of `[x,y]`, closed automatically, always solid |
| `drainY` | yes | a ball below this line has drained |
| `plunger` | yes | `{"at": [x,y]}` where a new ball waits |
| `flippers` | yes | at least one per button |
| `elements` | yes | walls, bumpers, targets... |
| `ramps`, `lamps`, `art`, `toys`, `rules`, `game`, `physics` | | see below |

### theme

`motif`: `abyss` `neon` `space` `foundry` `blank` (procedural background).
`bg`, `bg2`, `primary`, `secondary`, `accent` (required hex colours), `text` (title colour),
`music`: `abyss` `neon` `none` (default `abyss`), `seed` (procedural art).

### flippers

`{id, side: "left"|"right", pivot: [x,y], length, rest, up, r1, r2, button, color}`

Defaults: `length` 74, `r1` 11.5 (radius at pivot), `r2` 6.8 (tip), `rest`/`up` left `30`/`-26`,
right `150`/`206`, `button` = `side`. A third flipper is just another entry with
`"button": "left"` or `"right"`.

### elements

Every element has a `type`. `id` must be unique across elements, ramps and flippers.
All accept `color`.

| type | fields (defaults) | behaviour |
|---|---|---|
| `wall` | `points`, `smooth`, `closed`, `thickness` (3), `material`, `style`, `height` | a polyline. `thickness` is the **radius**, so 3 means 6 mm wide. `smooth` = spline through the points. `height` is accepted but not drawn |
| `arc` | `center`, `r`, `from`, `to`, `thickness` (3), `material`, `style` | circular wall; sweeps from `from` to `to` (may go backwards) |
| `post` | `at`, `r` (7), `material` (rubber) | a round peg |
| `bumper` | `id`, `at`, `r` (28), `kick` (1350), `score` (1000) | pop bumper |
| `sling` | `id`, `points` (3), `kick` (1150), `score` (250) | triangle; only the edge from point 0 to point 1 kicks (hits of 140 mm/s or more) |
| `target` | `id`, `at`, `angle`, `width` (28), `bank`, `score` (2500) | standup. `angle` is the direction of its face line (90 = vertical face) |
| `drop` | `id`, `bank`, `at`, `angle`, `width` (28), `score` (3000) | drop target; solid until hit |
| `rollover` | `id`, `at`, `r` (14), `group`, `score` (2000) | lane switch, no collision |
| `spinner` | `id`, `at`, `angle`, `width` (40), `score` (500 per turn) | `angle` is the axle direction (0 = horizontal, for balls moving up or down) |
| `saucer` | `id`, `at`, `r` (17), `eject: {angle, speed}`, `hold` (1 s), `score` (5000) | hole that holds a ball, then throws it. Catches balls slower than about 1500 mm/s |
| `gate` | `id`, `a`, `b`, `allow: [dx,dy]` | one-way wire: a ball moving along `allow` passes; coming back it is solid |
| `sensor` | `id`, `a`, `b`, `score` (0) | invisible trip line, used for orbits |
| `kickback` | `id`, `at`, `r` (16), `angle`, `speed` | only active when a rule lit it; used up once; a drain unlights it |

`material`: `metal` (default), `rubber`, `wood`, `plastic`; bounciness rubber > metal > plastic > wood.
`style`: `rail`, `rubber`, `guide`, `hidden`, `plastic` (looks only, except that `style: "rubber"`
also selects the rubber material).

### ramps

`{id, name, path: [[x,y,z], ...], width, wireFrom, score (15000), color}`

A one-way 3D rail. The **first point is the mouth** on the playfield (`z` 0) and the direction of
the first segment is the direction a ball must travel to get on. The last point is where it drops
off, normally an inlane at `z` about 2. `width` defaults to 46 (use 48-52). `wireFrom` (0.5) is the
fraction where the plastic ramp becomes a wireform. Too slow a ball rolls back out. The exit speed
is three quarters of the rail speed, between 150 and 1500.

For the first 90 mm (while `z` < 28) the engine adds **side walls**, `width/2 + 3` either side. They
are solid for every ball, so treat them as part of the layout.

### lamps

`{id, at, shape, size (14), angle, color, label}`, shapes `circle` `arrow` `triangle` `diamond`
`rect` `star`. An arrow points along `angle`. A `rect` is about 3.2 x `size` wide.

A lamp is dark unless a rule touches it, except these ids, which light themselves:
`x2` `x3` `x4` `x5` `x6` (bonus multiplier), `shootAgain` (ball save or extra ball), `kickLamp`
(kickback armed).

### art (painted on the playfield, no collision)

- `{type:"circle", at, r, fill, stroke, width, glow, alpha}`
- `{type:"path", d, fill, stroke, width, glow, alpha}` (SVG path data in table millimetres)
- `{type:"line", points, stroke, width, glow, alpha, smooth}`
- `{type:"text", at, text, size, angle, fill, glow, font: "display"|"ui"|"script", spacing, alpha}`
  (centred on `at`)

### toys (3D models, no collision)

`{kind, at, z, scale, color, color2, spin, bob, linkedTo}`, kinds `jellyfish` `kraken` `orb` `ring`
`crystal` `planet` `rocket` `tower` `coral`. `linkedTo` is an element or ramp id; the toy reacts when
it is hit. A jellyfish linked to a bumper replaces its cap. `at` may lie behind the playfield
(negative `y`) for backdrop pieces. Keep tall solid toys off the ball's paths.

### game

| field | default | meaning |
|---|---|---|
| `balls` | 3 | |
| `ballSave` | 8 | seconds of ball save after the first launch of a ball |
| `bonusPerSwitch` | 500 | end-of-ball bonus per switch, times the multiplier |
| `multiplierGroup` | | rollover group that raises the bonus multiplier (max 6) |
| `skillShot` | | `{group, score}`: one lane of the group is lit for 6 s after launch |
| `orbits` | | `[{id, a, b, score (8000)}]`: sensor `a` then `b`, either order, within 2.5 s |
| `extraBallAt` | | score that awards one extra ball |
| `goals` | | `[{label, var, target}]` progress shown on screen |

### physics

`incline` (6.5 degrees), `flipperStrength`, `bumperStrength`, `slingStrength` (1),
`plungerMin` (900), `plungerMax` (2300). **Always set `plungerMin` to about 1220** with the standard
shooter lane; the default is too weak to clear it.

## Rules

```json
{ "on": "saucer:hole", "if": [{ "multiball": false }, { "lit": "lockLamp" }], "every": 1,
  "do": [{ "multiball": 3 }, { "ballSave": 12 }] }
```

### Events (`on`)

| event | when |
|---|---|
| `bumper`, `sling`, `target`, `drop`, `rollover`, `spinner`, `saucer`, `sensor` | element hit; add `:<id>` for one element |
| `bank:<bank>` | every standup of the bank has been hit, or every drop target is down |
| `group:<group>` | every rollover of the group is lit |
| `ramp`, `ramp:<id>` | ramp **completed** |
| `orbit`, `orbit:<id>` | orbit from `game.orbits` completed |
| `var:<name>` | after `{"add": "<name>"}` (not after `set`) |
| `kickback` | the kickback fired |
| `launch`, `ballStart`, `drain` | first launch of a ball; new ball ready; ball over (saved balls do not count) |
| `multiballStart`, `multiballEnd`, `modeEnd:<mode>` | |

A rule without `:<id>` matches every element of that kind.

### Conditions (`if`: one object, or a list that must all hold)

`{"var": "n", "gte": 2, "lte": 5, "eq": 3}` · `{"lit": "lampId"}` · `{"unlit": "lampId"}` ·
`{"mode": "name"}` · `{"noMode": "name"}` · `{"multiball": true|false}`

`every: N` fires on every Nth time the event passes its conditions.

### Actions (`do`, in order)

| action | effect |
|---|---|
| `{"score": n, "noMultiplier": true}` | points (doubled during multiball unless `noMultiplier`) |
| `{"add": "v", "by": 1}` / `{"set": "v", "to": 0}` | variables; they last the whole game |
| `{"light": id}` `{"off": id}` `{"blink": id}` | lamps |
| `{"msg": "TEXT", "sub": "smaller"}` | display message |
| `{"show": "flash"\|"sweep"\|"storm"\|"jackpot"}` | light show |
| `{"sound": name}` | `lock` `mode` `jackpot` `multiball` `extra` `combo` `skill` `multiplier` `save` `warn`... ; an unknown name rings a bell |
| `{"lock": true}` | saucer events only, not in multiball: keep that ball and serve a new one |
| `{"multiball": 3}` | bring the number of balls in play to 3 (max 6); posts its own MULTIBALL banner |
| `{"jackpot": n, "grow": m}` | award the jackpot, then raise it by `m`. One shared value; the first `jackpot` to run sets the start |
| `{"ballSave": seconds}` | at least this much ball save |
| `{"extraBall": true}` · `{"multiplier": 1}` | extra ball; raise bonus multiplier |
| `{"resetBank": "bank", "delay": 1.2}` | raise drop targets (they also reset 1.6 s after completion) |
| `{"kickback": true}` | arm every kickback |
| `{"mode": "name", "seconds": 20, "msg": "TEXT"}` / `{"endMode": "name"}` | timed mode; `endMode` does not fire `modeEnd` |

### Behaviour that bites

- **Conditions see the state from before the event's actions.** `{"on": "ramp", "do": [{"add": "r"}]}`
  plus `{"on": "ramp", "if": {"var": "r", "gte": 2}}` fires on the third ramp. Put the check on
  `var:r` to fire on the second.
- **A drain cancels modes without firing `modeEnd`** and disarms the kickback. Switch mode lamps and
  `kickLamp` off on `drain` too.
- Flipper presses rotate the lit lanes of every rollover group.
- Ramps and orbits within 4.5 s of each other score combos automatically.
- During multiball balls smash targets constantly. Guard anything that relights a lock with
  `{"multiball": false}`, or the next multiball is instant.
- A tilt stops all rules.

## Layout cookbook

These coordinates are proven in `abyss.json` and `neon.json` for the 520 x 1100 cabinet.

### Lower third (copy it)

```
shooter lane    wall [478,1100]-[478,318] · floor [478,1047]-[520,1047] (hidden)
                gate a [478,318] b [520,270] allow [-0.75,-0.66] · plunger at [499.5,1030]
flippers        left pivot [152,955] · right pivot [326,955]   (length 74)
slings          [[93,790],[137,884],[93,858]]  and  [[385,790],[341,884],[385,858]]
inlane walls    [[44,778],[44,868],[55,889],[141,937]]  and  [[434,778],[434,868],[423,889],[337,937]]
                posts r 6 at [44,776] and [434,776]
kickback        left outlane at [22,962], r 20, angle -90, speed 1900
deflectors      rubber [[0,588],[36,656],[36,682],[0,736]]   (thickness 4)
                rubber [[478,640],[444,700],[444,718],[478,764]]
inlane centres  x 69 (left), x 409 (right)
```

### Upper playfield parts

- **Loop rails** (side lanes and top arch): left `[[50,525],[50,262],[58,205],[80,155],[106,120],[134,97]]`,
  right `[[428,525],[428,312],[420,236],[396,170],[364,128],[338,108]]`; posts r 6 at the low ends
  `[50,528]` `[428,528]`, r 5 at the top ends. Sensors across the lanes for an orbit:
  `[2,482]-[48,482]` and `[430,482]-[476,482]`.
- **Three top lanes**: plastic dividers (thickness 4) from y 126-130 to 184 at x 165, 215, 265, 315;
  wall `[315,130]-[338,108]`; rollovers at `[190,158]` `[240,156]` `[290,158]`.
- **Four top lanes**: dividers at x 156, 200, 244, 288, 332; wall `[332,130]-[350,112]`; right rail
  ends at `[350,112]`; rollovers at x 178, 222, 266, 310.
- **Top gate**: `{"type":"gate","a":[232,4],"b":[232,40],"allow":[1,0]}`. The plunged ball (moving
  left along the arch) bounces down into the lanes and bumpers instead of running round to the left
  lane; loop shots going right still pass. In neon it raised lane hits from about 1 to 8 per game
  and the average game by 20 s.
- **Bumpers**: triangle `[172,262]` `[304,256]` `[240,345]` (r 28), or diamond `[300,250]` `[236,306]`
  `[364,306]` `[300,362]` (r 26).
- **Saucer**: central `[260,452]` with a guard arc above it (`r` 27, 215 to 325), eject angle 112,
  speed 820; or on the left below the loop rail `[80,562]`, eject angle 24, speed 800 (lands on a
  flipper).
- **Drop bank**: left, sloping: `[101,546]` `[117,520]` `[133,494]`, angle -58, width 30. Central,
  guarding the bumpers: `[228,468]` `[258,459.5]` `[288,451]`, angle -16, width 27.
- **Standups**: slanted bank `[388,582]` `[404,605]` `[420,628]`, angle 55; or flat against a
  vertical rail: rail x + 7 (left) or rail x - 7 (right), angle 90, spaced 31.
- **Upper flipper**: `{"side":"right","button":"right","pivot":[446,590],"length":64,"rest":126,"up":182}`
  with feed wall `[[478,552],[452,582]]`, the right loop rail ending at y 500, and the right
  deflector moved down to y 660..772. It shoots up and left at about -120 degrees.

### Ramps

| ramp | mouth, direction | path | shot from |
|---|---|---|---|
| abyss left | (183,566), up-left | `[[183,566,0],[163,500,16],[138,425,40],[108,345,62],[78,302,70],[44,312,70],[28,372,68],[24,480,60],[26,620,48],[40,735,34],[64,808,18],[69,856,2]]` | right flipper, returns left inlane |
| abyss right | (333,566), up-right | `[[333,566,0],[353,500,16],[372,425,40],[390,345,62],[414,304,70],[446,312,70],[461,372,68],[462,480,60],[456,620,48],[440,735,34],[414,808,18],[409,856,2]]` | left flipper, returns right inlane |
| neon skyway | (196,582), up-left | crosses over the top, see `neon.json` | both, returns right inlane |
| neon express | (292,612), up-right | short, drops into the right lane at `[456,550,10]` onto the upper flipper | both |

- Climb of 60-70 mm needs about 1300 mm/s at the mouth; 40 mm about 1050. Flippers give 1000-2000.
- **Shape the height so it never goes flat.** A ball on a ramp that stops on a level stretch stays
  there for ever (the engine applies friction to rail balls and never ball-searches them). Climb to
  one sharp crest, with a path point just before and after it, then keep dropping: a few mm of
  height per 50 mm, or running down the table. See `skyway` in `neon.json`.
- Put mouths around y 560-620, on a line from a flipper: right flipper shots go left of centre
  (direction -100 to -110), left flipper shots go right of centre (-70 to -80).
- Two mouths need about 90 mm between their centre points, or their side walls make a trap.

### Where the ball goes

Read the FLIPPER SHOTS table that check-table prints. In general: the lower flippers mostly shoot up
the middle (x 150-330) and diagonally to the far upper side, so ramps, saucers and banks that matter
belong there. Loop entrances are hard shots. Things near a side wall are fed by bounces and bumpers,
so they are rare rewards. A saucer a flipper cannot shoot directly is visited seldom.

## Pitfalls

1. **V pockets and slots.** Between any two solids the clear gap (centre-line distance minus both
   radii) must be 0 (sealed) or at least 30 mm. A lane divider 26 mm from a rail end trapped balls.
2. **Shelves.** A surface close to horizontal holds a ball. Slope drop banks and walls by 15 degrees
   or more.
3. **Banks sloping into a wall.** A slanted bank attached to a side rail makes a V that opens up the
   table: a guaranteed trap. Mount it flat on the rail, or slope it away.
4. **Loop lanes that feed an outlane.** A lane along the side drops straight into the outlane unless
   a rubber deflector below it throws the ball back into play.
5. **Weak plunger.** `plungerMin` under about 1100 leaves balls in the shooter lane.
6. **Dead upper playfield.** If the heat map shows a dark top, the plunged ball is bypassing it:
   lower `plungerMax`, or add the top gate.
7. **Guarding a saucer.** A saucer behind a drop bank that resets by itself is almost never reached.
8. **Ramp side walls** are invisible in the element list but real; check the PNG.
9. **Art, toys and lamps have no collision.** Do not expect them to guide a ball, and check that
   lamp labels do not overlap each other.
10. **Level ramp tops.** See [ramps](#ramps-1): a slow ball parks there and the game never ends.

## check-table

`node scripts/check-table.ts <id | path.json> [games=200] [--png out.png] [--threads N]`

Exit code 0 = PASS. `games` 0 skips the games. Threads default to at most 3; 600 games take one to
two minutes.

| output | meaning, and what to do |
|---|---|
| unknown field / id / event | typo; the message suggests the nearest name |
| trap at (x, y) | balls come to rest there. The message names what they touch; close the gap or widen it |
| ramp needs N mm/s | above about 1400 it is a hard shot; lower the path or lengthen the climb |
| a slow ball stays on it for ever | a level stretch on the ramp; make it drop (see [ramps](#ramps-1)) |
| ramp never completed by any flipper shot | move the mouth onto a shot line, or turn it |
| X was never hit | unreachable or out of the way: move it where the heat map is bright |
| escaped balls | a hole in the outline, or an engine bug: report it, do not patch a table round it |
| ball searches | stuck balls during play; more than 1 per 100 games fails |
| games never ended | the message says where the ball was: a ramp stall, or a ball save, kickback or saucer loop |
| average game | aim for 60-150 s (abyss about 120 s). Short: more `ballSave`, kickback, fewer outlane feeds. Long: less ball save, harder multiball |
| multiball never / rarely | loosen the lock conditions; check the saucer is shot often enough |
| rule never fired | its condition is too hard or can never be true |
| N% of the balls it releases drain | change the saucer eject angle or ramp exit |

A wizard mode that fires in only a few games is fine.

## Starter table

A small complete table that passes. Save it as `tables/starter.json`, rename it, and grow it.

```json
{
  "id": "starter",
  "name": "STARTER",
  "tagline": "Copy me",
  "theme": { "motif": "blank", "bg": "#101018", "bg2": "#24243a", "primary": "#4ad6ff", "secondary": "#ff5fa2", "accent": "#ffd24a", "music": "none", "seed": 1 },
  "size": { "width": 520, "height": 1100 },
  "outline": [
    [0, 1100], [0, 260], [9, 193], [35, 130], [76, 76], [130, 35], [193, 9], [260, 0],
    [327, 9], [390, 35], [444, 76], [485, 130], [511, 193], [520, 260], [520, 1100]
  ],
  "drainY": 1062,
  "plunger": { "at": [499.5, 1030] },
  "physics": { "plungerMin": 1220, "plungerMax": 1900 },
  "flippers": [
    { "id": "left", "side": "left", "pivot": [152, 955] },
    { "id": "right", "side": "right", "pivot": [326, 955] }
  ],
  "elements": [
    { "type": "wall", "points": [[478, 1100], [478, 318]] },
    { "type": "wall", "points": [[478, 1047], [520, 1047]], "style": "hidden" },
    { "type": "gate", "id": "shooterGate", "a": [478, 318], "b": [520, 270], "allow": [-0.75, -0.66] },

    { "type": "sling", "id": "slingL", "points": [[93, 790], [137, 884], [93, 858]] },
    { "type": "sling", "id": "slingR", "points": [[385, 790], [341, 884], [385, 858]] },
    { "type": "wall", "points": [[44, 778], [44, 868], [55, 889], [141, 937]] },
    { "type": "wall", "points": [[434, 778], [434, 868], [423, 889], [337, 937]] },
    { "type": "post", "at": [44, 776], "r": 6 },
    { "type": "post", "at": [434, 776], "r": 6 },
    { "type": "kickback", "id": "kickL", "at": [22, 962], "r": 20, "angle": -90, "speed": 1900 },

    { "type": "wall", "points": [[50, 525], [50, 262], [58, 205], [80, 155], [106, 120], [134, 97]] },
    { "type": "wall", "points": [[428, 525], [428, 312], [420, 236], [396, 170], [364, 128], [338, 108]] },
    { "type": "post", "at": [50, 528], "r": 6 },
    { "type": "post", "at": [428, 528], "r": 6 },
    { "type": "post", "at": [134, 97], "r": 5 },
    { "type": "post", "at": [338, 108], "r": 5 },
    { "type": "wall", "points": [[0, 588], [36, 656], [36, 682], [0, 736]], "thickness": 4, "style": "rubber" },
    { "type": "wall", "points": [[478, 640], [444, 700], [444, 718], [478, 764]], "thickness": 4, "style": "rubber" },

    { "type": "wall", "points": [[165, 130], [165, 184]], "thickness": 4, "style": "plastic" },
    { "type": "wall", "points": [[215, 126], [215, 184]], "thickness": 4, "style": "plastic" },
    { "type": "wall", "points": [[265, 126], [265, 184]], "thickness": 4, "style": "plastic" },
    { "type": "wall", "points": [[315, 130], [315, 184]], "thickness": 4, "style": "plastic" },
    { "type": "wall", "points": [[315, 130], [338, 108]], "thickness": 4, "style": "plastic" },
    { "type": "rollover", "id": "lane1", "at": [190, 158], "group": "top" },
    { "type": "rollover", "id": "lane2", "at": [240, 156], "group": "top" },
    { "type": "rollover", "id": "lane3", "at": [290, 158], "group": "top" },

    { "type": "bumper", "id": "pop1", "at": [172, 262] },
    { "type": "bumper", "id": "pop2", "at": [304, 256] },
    { "type": "bumper", "id": "pop3", "at": [240, 345] },

    { "type": "saucer", "id": "hole", "at": [260, 452], "r": 18, "eject": { "angle": 112, "speed": 820 }, "hold": 1.2 },
    { "type": "arc", "center": [260, 452], "r": 27, "from": 215, "to": 325, "style": "guide" },

    { "type": "drop", "id": "d1", "bank": "three", "at": [101, 546], "angle": -58, "width": 30 },
    { "type": "drop", "id": "d2", "bank": "three", "at": [117, 520], "angle": -58, "width": 30 },
    { "type": "drop", "id": "d3", "bank": "three", "at": [133, 494], "angle": -58, "width": 30 },
    { "type": "target", "id": "t1", "bank": "side", "at": [388, 582], "angle": 55, "width": 26 },
    { "type": "target", "id": "t2", "bank": "side", "at": [404, 605], "angle": 55, "width": 26 },
    { "type": "target", "id": "t3", "bank": "side", "at": [420, 628], "angle": 55, "width": 26 },

    { "type": "spinner", "id": "spin", "at": [26, 420], "angle": 0 },
    { "type": "sensor", "id": "orbitL", "a": [2, 482], "b": [48, 482] },
    { "type": "sensor", "id": "orbitR", "a": [430, 482], "b": [476, 482] }
  ],
  "ramps": [
    {
      "id": "ramp",
      "width": 48,
      "path": [
        [183, 566, 0], [163, 500, 16], [138, 425, 40], [108, 345, 62], [78, 302, 70], [44, 312, 70],
        [28, 372, 68], [24, 480, 60], [26, 620, 48], [40, 735, 34], [64, 808, 18], [69, 856, 2]
      ]
    }
  ],
  "lamps": [
    { "id": "arrowRamp", "at": [203, 628], "shape": "arrow", "size": 24, "angle": -108, "label": "RAMP" },
    { "id": "lockLamp", "at": [260, 505], "shape": "rect", "size": 16, "label": "LOCK" },
    { "id": "shootAgain", "at": [239, 1030], "shape": "circle", "size": 13, "label": "SAVE" },
    { "id": "kickLamp", "at": [22, 1010], "shape": "triangle", "size": 13, "angle": -90 }
  ],
  "art": [{ "type": "text", "at": [239, 912], "text": "STARTER", "size": 36, "font": "display" }],
  "game": {
    "balls": 3,
    "ballSave": 12,
    "multiplierGroup": "top",
    "skillShot": { "group": "top", "score": 50000 },
    "orbits": [{ "id": "orbit", "a": "orbitL", "b": "orbitR", "score": 12000 }],
    "goals": [{ "label": "Ramps", "var": "ramps", "target": 3 }]
  },
  "rules": [
    { "on": "ballStart", "do": [{ "blink": "arrowRamp" }] },
    { "on": "drain", "do": [{ "off": "kickLamp" }] },
    { "on": "kickback", "do": [{ "off": "kickLamp" }] },
    { "on": "bank:three", "do": [{ "light": "lockLamp" }, { "kickback": true }, { "light": "kickLamp" }, { "msg": "LOCK IS LIT" }] },
    { "on": "bank:side", "do": [{ "score": 20000 }, { "ballSave": 8 }] },
    { "on": "saucer:hole", "if": [{ "multiball": false }, { "lit": "lockLamp" }], "do": [{ "off": "lockLamp" }, { "multiball": 3 }, { "ballSave": 12 }] },
    { "on": "saucer:hole", "if": { "multiball": true }, "do": [{ "jackpot": 100000, "grow": 25000 }] },
    { "on": "ramp:ramp", "do": [{ "add": "ramps" }, { "light": "lockLamp" }] },
    { "on": "var:ramps", "if": { "var": "ramps", "gte": 3 }, "do": [{ "set": "ramps", "to": 0 }, { "mode": "frenzy", "seconds": 20, "msg": "FRENZY" }] },
    { "on": "bumper", "if": { "mode": "frenzy" }, "do": [{ "score": 5000 }] }
  ]
}
```
