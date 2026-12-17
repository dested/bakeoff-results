# Reef Rush

A single-player tower defense game about keeping a tropical lighthouse lit. Protect 20 lives through 30 waves on one winding channel. There are 21 wooden platforms, six towers, twelve upgrade paths and ten enemy forms, including the fry that hatch from defeated Puffs.

## Run

Use Node.js 22 or newer and Python 3. From this folder run

```sh
./build
./run --port 8080
```

Open **http://127.0.0.1:8080/** in desktop Chrome. Everything is served locally. This is a static build. The executable checks the modules and assets, tests both scripts against the live simulation, verifies affordability, and plays six single-tower strategies. No dependencies need downloading.

For the automatic 60-second showcase open **http://127.0.0.1:8080/?film=1**. The game plays the prefix of `win.json` instantly, joins wave 29 nine simulation seconds in, and plays out the last two waves at 2×. The last Sonar and its upgrade are bought during the break. The score and effects start automatically where audible autoplay is allowed. For unattended recording in a fresh Chrome profile use `--autoplay-policy=no-user-gesture-required`. If the browser suspends audio, a click or keypress unlocks it. In ordinary play the score starts on first input.

## First defense

Try Powder on the narrow center strip that can reach both channels, plus Rivet on the left hook. Hover over the platforms with a tower selected. The yellow marks show exactly how much of the route it covers. Place on a + platform, or choose the platform first. Press Space to send the wave.

Inspect your towers before wave 4. Armor stops most small hits. The first flying rays arrive on wave 6, and blasts pass right under them. Save some money for enemies that slip past your best bend. Every kill except fry earns gold, with an extra bounty on Captain Chomp and a bonus for surviving the wave.

Try another approach with Tesla, Venom and Frost. Brittle makes other attacks hit harder. Chilling a pack before an Arc Fork lets lightning hit more targets for extra damage. A poison cloud blocks healing, but leaves the nurses for someone else. Sonar reveals divers and marks targets. Overclock speeds up nearby towers, and the dashed links show which ones are in range.

## Controls

| Input | Effect |
| --- | --- |
| Space | Send the next wave, pause or resume |
| 1 – 6 | Pick Rivet, Powder, Frost, Tesla, Venom or Sonar |
| Click a tower | See range, target, kills, damage and upgrades |
| Q / E | Choose path A / B. A second upgrade completes the chosen path |
| T | Cycle aim. Air and Nurse prefer that type, then target the leader. Auto uses the tower's own behavior |
| S | Sell the selected tower for 72% of its total cost, rounded |
| Z | Undo one edit. Repeat within the same pause or between waves |
| D | Cycle 1×, 2× and 4× |
| A | Toggle automatic launches with a three-second break |
| G | Scout waves, inspect enemies, compare both upgrade paths, or read the controls |
| M | Mute or unmute. The menu also has a music switch |
| Esc / right-click | Deselect. Esc with nothing selected opens the menu |

The simulation stops while the field guide or menu is open. During a wave, pause with Space to build and undo. Resuming commits your edits. Purchases made during live combat take effect immediately. The sidebar prices turn red if you are short.

Hover a swimmer to see its remaining HP and active effects. Pink rings indicate Sonar marks, snowflakes indicate chill and green bubbles indicate poison. Submerged squids become translucent. Enemies near the light get red outlines on their health bars. The warning counts the lives at risk. The menu records the last three leaks, including remaining health, armor damage blocked, healing or time spent hidden where applicable. After losing, use **Review map** to inspect individual towers before restarting.

## Deterministic orders

In the browser console run

```js
window.__td.towers.map(({id, cost}) => [id, cost])
window.__td.spots
const orders = await (await fetch('/win.json')).json()
window.__td.play(1, orders)
```

The function runs synchronously in an independent game. Both modes use the same fixed 30 ticks per simulation second. The seed controls speed variation and dive and healing timing. Visual motion, frame rate and sound never affect the result. Scripted orders run before each wave in list order. Waves start at 1. Use the exact x and y from a spot.

```js
[
  { wave: 1, action: "build", tower: "rivet", x: 255, y: 312 },
  { wave: 2, action: "upgrade", tower: "rivet", x: 255, y: 312 },
  { wave: 3, action: "sell", tower: "rivet", x: 255, y: 312 }
]
```

An upgrade chooses path A by default. Optionally include `path: 1` on the first upgrade to choose B. The second upgrade stays on that path. An optional `focus` on build or upgrade selects 0 Auto, 1 First, 2 Strong, 3 Weak, 4 Last, 5 Air or 6 Nurse. Sonar always pulses in all directions. Invalid or unaffordable orders are skipped. The returned wave is the last wave reached.

| Seed 1 | Wave | Lives | Won |
| --- | --- | --- | --- |
| `win.json` | 30 | 1 | yes |
| `lazy.json` | 5 | 0 | no |

The winning script uses only the five required fields. It leans on crossfire and damage amplification. The losing script buys as many copies of the cheapest tower, Rivet, as it can before each wave.

## Scope and limitations

The full campaign is implemented. Runs are held in memory and reloading starts over. Play is designed for a desktop mouse and keyboard. Damage and range are resolved along the center of the channel. Swimmers fan out visually for readability, so the edge of a sprite can extend beyond a range circle. The difficulty curve was tested with scripted strategies, including other winning builds. The typical first-time player's loss wave remains an estimate.

Artwork is drawn in Canvas 2D. The instruments and sound effects are synthesized with Web Audio. Local font files for Lilita One and Nunito are from Fontsource and include their SIL Open Font License texts in `fonts/`.
