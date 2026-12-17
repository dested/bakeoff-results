# Midnight Market

A tower defense about feeding ghosts.

Tonight the hungry ghosts come down the market street. Your towers are food stalls. Nothing is killed: a ghost that
has eaten enough fades out content and leaves a coin. A ghost that reaches the town gate still hungry blows out some
of your 20 lanterns. Keep at least one lit through 30 waves and the sun comes up.

One map, 30 waves, 8 stalls with two recipes each, 11 kinds of ghost, three bosses.

## Run it

```
./build                 # copies the game into dist/ and checks win.json / lazy.json against the engine
./run --port 8080       # serves it at http://127.0.0.1:8080/
```

Needs only Node (no packages, no network). Everything is plain JavaScript, a canvas, and WebAudio; the one font
(Fredoka, OFL) is in `assets/`.

| URL | What you get |
|---|---|
| `/` | The game. Seed 1 by default. |
| `/?seed=7` | A different night (spawn timing and ghost jitter change, the waves do not). |
| `/?film=1` | The game plays `win.json` by itself, with sound. You watch the last purchases and the final wave, live, at the game's own 4× then 2× then 1× for the last bite, through to the dawn card. Waves 1–29 are not shown: `./build` plays them on the same engine and saves the market they end with (`dist/film.json`), so the page does not freeze for three seconds replaying them. `&from=N` starts at wave N instead (replayed in the browser), `&pre=S` joins that wave S seconds in. |

## How to play

- Press **1–8** (or click a stall in the panel) and click a plot marked `+`. Or click a plot first, then press the number.
  Shift-click keeps the stall armed for another plot; right-click or **Esc** cancels.
- Click a stall to see what it is doing and choose its **recipe**: **Q** for A, **E** for B. Each stall picks one recipe
  and can take it one tier further. Recipes change what the stall does.
- **Space** pauses. You can build, upgrade and sell while paused. **Z** undoes anything you did since time last moved,
  for a full refund (so the whole of a pause, or the whole gap between waves).
- **F** cycles 1× / 2× / 4× / 8×. **N** sends the next wave early. **X** sells (75% back). **T** changes who a stall serves
  first. Hold **R** to see every range. **M** mutes. **H** is the help card. **Esc** cancels.

### What the screen is telling you

- The strip along the bottom is the next six waves. Hover a ghost there to read what it punishes and what answers it.
  A banner announces each new kind before it arrives.
- Hover any ghost on the street to see how hungry it still is and everything affecting it.
- With a stall armed, hovering a plot shows its range and lights up exactly which stretch of street (white) and
  rooftop draft (teal) it would reach. Selecting a stall shows the same for that stall.
- The gold bar under each stall is its share of this wave's feeding. An empty bar means a stall in the wrong place.
  Slow stalls show a reload ring. Doused stalls go dark and say so. Dotted gold lines join a Festival lantern to
  the stalls it speeds up.
- A ghost with a **red ring and `!`** has passed the last stall that could reach it: it is going to leak. The lanterns
  it will blow out flicker in the top bar before it happens. An amber ring means it is on the last stretch.
- When something does get through, **Why it leaked** (right panel) says what went wrong for that ghost: never lit,
  waved away 70% of every bite, healed by a Mourner, rode the rooftops past nothing, hatched at the gate, and so on.
  The game-over card turns the worst three into what to change.
- Costs you cannot afford are red, and every stall button has a bar showing how close you are. Hovering a plot with a
  stall you cannot afford says how many coins you are short.

### What to try first

1. Two or three Dumpling Carts where the street doubles back on the left, so each cart sees every ghost twice.
2. Add a Wok before wave 3's Sprites. Give it Chili Oil.
3. Picky Eaters arrive on wave 7 and shrug off dumplings. That is the first real question the game asks you.
4. Then lose, read the card, and argue with it.

## The stalls

| Stall | Job | Recipe A | Recipe B |
|---|---|---|---|
| Dumpling Cart | cheap, fast single bites | Soup Dumplings → Scalding Broth: bites splash, then slow | Twin Steamers → Lucky Coin: 2 then 3 targets, every 4th bite a 5× hit that ignores pickiness |
| Lantern Post | reveals Shy ghosts; lit ghosts take more | Festival Lights → Grand Festival: nearby stalls serve faster and cannot be doused | Spirit → Moon Lantern: bigger light, bigger mark, moonlight feeds |
| Tea House | slows everything in range | Bubble Tea → Brown Sugar Boba: pearls root ghosts in place | Jasmine Calm → Sleepy Chamomile: strips pickiness, then blocks Mourner healing |
| Offering Shrine | pays coins every wave | Incense → Temple Bell: extra coins for ghosts fed nearby (wants your best plot) | Fortune Teller → Lucky Cat: interest on coins you hold back (only the best one pays) |
| Candy Floss | sticky stacks: damage over time, ignores pickiness | Caramel → Molasses: more stacks, stacks slow | Pop Candy → Chain Pop: fed ghosts pop and pass stacks on |
| Wok Station | area damage | Chili Oil → Ghost Pepper: burning ground, then burning blocks healing | Wok Hei → Dragon's Breath: becomes a constant flame cone |
| Skewer Grill | long straight line, big bites, pierces 3 | Long Skewers → Kebab Line: pierce everything, then pin | Honey Glaze → Char Siu: one target, + a share of its full hunger |
| Firecracker Stand | chains through crowds | Dragon Dance → Long Dragon: longer chains that lose nothing | Thunderclap → Rolling Thunder: periodic area startle that reveals Shy ghosts |

Things that are better together than apart: Jasmine tea beside dumpling carts (small bites stop bouncing off Picky
Eaters); a Spirit Lantern over a kill zone (everything lit takes more from everything); tea or pearls holding ghosts
in burning oil; Pop Candy under a Wok or a firecracker chain (one pop starts the next); a Skewer Grill sighted down a
straight lane; Festival Lights over a cluster that Wailers would otherwise shut down; an Incense shrine in the busiest
corner, which costs you the plot a stall wanted.

### What two good players would argue about

- **Greed.** Shrines pay back in about eight waves and Lucky Cats pay interest on coins you sit on. The winning
  script opens with three. Every one is a plot and 100 coins that are not feeding anybody on wave 5.
- **One kill zone or three.** Stacking tea, a Spirit Lantern and your best stalls around the middle loop multiplies
  everything, until Wailers douse the lot at once and Wisps fly round the outside. Spreading out is safer and weaker.
- **Which skewer.** Long Skewers down a straight lane hits a whole crowd; Honey Glaze is the only thing that scales
  with a Glutton or the King. You cannot afford both everywhere.
- **What the lanterns are for.** Light on the route (Shy ghosts), Festival Lights among the stalls (speed, and immunity
  to Wailers), or a Moon Lantern over the kill zone (+40% to everything). Each wants a different plot.
- **Floss.** Caramel is a second tea house that also feeds; Pop Candy turns a sticky crowd into a chain reaction but
  does nothing to a lone Glutton.
- **When to sell.** A stall is worth 75% back. Before a boss wave the market you built for swarms is the wrong one.

## The ghosts

| Ghost | First wave | The lazy plan it breaks |
|---|---|---|
| Wanderer | 1 | none |
| Sprite | 3 | one-target-at-a-time stalls |
| Glutton | 5 | area damage only |
| Picky Eater | 7 | lots of small bites (the cheapest stall) |
| Wisp | 8 | everything packed in the middle: it flies the rooftop edge |
| Shy Ghost | 9 | no lantern light: stalls cannot see it |
| Starving King | 10, 20, 30 | no sustained single-target or percent damage |
| Nesting Ghost | 11 | killing things at the gate: it spills Sprites where it is fed |
| Gust | 12 | relying on slows |
| Mourner | 13 | slow attrition: it heals the ghosts around it |
| Wailer | 14 | one tight cluster of stalls: its wail douses them |

(If the table and the game ever disagree, the wave strip in the game is right.)

## Playing it from a script

The page exposes:

```js
window.__td.play(seed, orders)  // -> { wave, lives, won }   runs a whole game headlessly, same result every time
window.__td.towers              // [{ id, cost, name, role, upgrades: [{ id, path, tier, name, cost }] }]
window.__td.spots               // [{ x, y }]  every plot that can be built on (tile coordinates)
```

`orders` is a list of `{ wave, action, tower, x, y }`:

- `wave` (1–30): the order is carried out just before that wave is sent. Orders for the same wave run in list order.
  Coins earned during a wave are available to the next wave's orders.
- `action: "build"`: `tower` is a tower id, `(x, y)` must be a free plot.
- `action: "upgrade"`: upgrades the stall at `(x, y)` one tier. `tower` chooses the recipe the first time:
  `"A"` or `"B"` (either case; an upgrade id such as `"wok.B1"` also works). Anything else, including the stall's
  own id, means A.
  The second upgrade continues whichever recipe the stall already has.
- `action: "sell"`: removes the stall at `(x, y)` for 75% of what was spent on it.
- An order that cannot be carried out (not enough coins, plot taken, nothing there, already maxed) is skipped silently.
  That is what makes "build X as often as you can afford it" easy to write: ask every wave, and the ones you cannot
  pay for do nothing.

The returned `wave` is the wave on which the last lantern went out, or 30 on a win.

The same engine runs in Node: `node -e "console.log(require('./src/sim.js').play(1, require('./win.json')))"`.

Determinism: the simulation is a fixed 60 Hz step with its own seeded generator; it never reads the clock or
`Math.random`. (Across different JavaScript engines the only soft spot is `Math.atan2`, used to aim the Wok Hei
flame cone, which can differ in the last bit; Node 24 and Chromium give identical results for both scripts.)
Rendering, particles and sound are separate and cannot affect it. Playing by hand uses the same `order()` and
`tick()` calls as `play()`. A full winning game takes a few seconds to run headlessly, a losing one much less.

### The two scripts

Both are in the folder and both are checked by `./build`, using the same engine the page runs.

| Script | What it does | Seed 1 |
|---|---|---|
| `win.json` | 93 orders. Opens greedy (floss, two dumpling carts, three shrines turned into Lucky Cats), makes Skewer Grills its backbone in both recipes, adds lanterns ahead of the Shy waves, then woks, tea, floss and five Thunderclap firecracker stands under Festival Lights before the Wailers. Ends with 50 stalls and uses every stall type. | **wins with 7 of 20 lanterns** |
| `lazy.json` | 29 orders, all `build dumpling` (the cheapest stall, 60 coins), buying one every time it can afford one, best plots first. | **loses on wave 12** |

`win.json` only just wins: the same orders lose on wave 29 or 30 on seeds 2–7, and it drops 13 lanterns in the last
four waves. (It does finish with unspent coins, so a sharper finish than this script's exists.)

`node tools/check.js` (about a minute) re-runs the balance claims with plain `play(seed, orders)` calls:

| Claim | What the bots found |
|---|---|
| The same stall everywhere loses by wave 15 | For each stall: 16 scripted variants (plot order, best-coverage placement, recipe A or B upgrades interleaved, capped counts) × 5 seeds. Dumpling, floss, wok, skewer and firecracker all die **on wave 15 at the latest**; lantern, tea and shrine on wave 2 (they serve no food). The hard stop is the Shy ghosts that arrive alone on waves 12 and 15: nothing but light or a Thunderclap can see them. |
| Lazy two-stall mixes do not win | The best (`skewer + lantern` alternated everywhere) reaches wave 20. |
| A thoughtful first-timer loses around wave 20 | A bot that builds a sensible mix, answers each new ghost one wave late, upgrades sometimes and never sells loses on **wave 19** on seeds 1–5. |
| A good player wins, only just | `win.json`, above. |

How the naive bot loses matters as much as when. On seed 1 its lanterns go 4 on wave 8 (the first Wisps), 3 on
wave 9 (the first Shy ghosts), 3 on wave 11 (Nesting Ghosts), 5 on wave 14 (the first Wailers), 2 on wave 18 and the
last 3 on wave 19: each new ghost takes a bite and the panel says why, rather than one wave ending the night. The
cheapest-stall script bleeds the same way from wave 7, when the Picky Eaters arrive (2, 5, 4, 5, 4).

`node tools/value.js` (a few minutes) asks a different question: with the winning game stripped of its newest stalls
so that the next two waves hurt, what does each stall-and-recipe save per 100 coins? The answer moves around, which
is the point. Before wave 9 a Firecracker Stand, a plain Dumpling Cart and Chili Oil lead. Before 14 it is a Lantern
Post, Candy Floss, and Festival Lights. Before 19 Pop Candy and Sleepy Chamomile are worth two or three times a
skewer. Before 24 it is upgraded lanterns and upgraded skewers, and a plain anything is worth almost nothing.

The night is long: at 1× the 30 waves take about 40 minutes of walking and eating (waves run 20–160 seconds). Most
people will play at 2×; 4× and 8× are there for the lulls.

## What is unfinished

Said plainly:

- **Balance was tuned by bots, not by people.** The claims above were checked with scripted players (single-stall
  spam for every stall and recipe, a "sensible but naive" mixed builder, and a search for a winning script). Nobody
  human has played 30 waves of the final numbers end to end, so "a thoughtful first-timer loses around wave 20" is
  what the naive bot does, not a measured fact about people.
- **The Skewer Grill is too central.** It does about 60% of the feeding in `win.json`, and the winning script never
  buys Chili Oil, Dragon Dance or Incense. `tools/value.js` says those are good buys at the right moment (see above),
  but I have not shown that a win exists that leans on them instead of skewers, and lazily alternating skewers and
  lanterns on every plot gets to wave 20, which is as far as the naive mixed bot gets. Tea Houses look weak on the
  same measure unless they sit in a kill zone.
- **The last three waves were eased** (ghost hunger ×0.7 from wave 28) because my search could not get through them
  otherwise. The search is not a perfect player, so the end may be softer than "only just" for a very good human.
- **It is long.** About 40 minutes at 1×, 5 at 8×. Waves cannot be skipped or overlapped.
- **Scripts act only between waves.** By hand you can also pause mid-wave and build, which is a little stronger than
  anything `play()` can express. The engine is the same; the script format is just coarser.
- **One map, one difficulty, no save.** Closing the tab loses the night. There is no endless mode and no map editor.
- **Mouse and keyboard only.** No touch layout. The page is designed at 1920×1080 and scales to fit the window; below
  about 1280 wide the side-panel text gets small.
- **Sound needs the browser to allow autoplay.** In the film (`?film=1`) the audio context is started immediately and
  retried; if the browser blocks it, sound begins on the first click or key.
- **Ghost kinds are told apart by colour plus shape and face.** There is no colour-blind palette option.
- **Rendering is Canvas 2D.** It does not use WebGL or WebGPU; it did not need them.
- **I have never seen it on a real GPU or heard it through speakers.** It was built on a software-rendered virtual
  screen, where the late waves run at a few frames a second; the frame rate on real hardware is inferred, not
  measured. The sound was checked by recording the page's audio output and looking at levels and a spectrogram
  (about −20 dB mean, −5 dB peak, no clipping), not by ear.
- Targeting priority (First / Hungriest / Nearly fed / Last) can only be changed by hand, not from a script
  (a `mode` field on a build order is accepted but undocumented beyond this line).

## Files

- `src/data.js` – the map, every stall, ghost and wave as data.
- `src/sim.js` – the deterministic engine (also runs in Node).
- `src/render.js` – canvas drawing. `src/game.js` – interface and input. `src/audio.js` – synthesized sound and music.
- `src/film.js` – the self-playing film mode.
- `tools/` – build, static server, the balance bots (`node tools/check.js`) and the purchase-value table
  (`node tools/value.js`). The other scripts in there are the searches that produced `win.json` and `lazy.json`.
