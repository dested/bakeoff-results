# TRENCH

Deep-sea tower defense. One trench, thirty waves, seven towers that do different
jobs, ten things in the dark that all punish a lazy plan.

You are the night shift at the Vespera Trench Station. Something in the hadal
zone is coming up the access channel. Build on the pads, choose your upgrades
carefully, and do not let anything reach the outflow.

---

## Run it

```bash
./build          # once — validates sources, checks the scripts, stages dist/
./run --port 8080
```

Open `http://127.0.0.1:8080/` in Chrome.

The film: `http://127.0.0.1:8080/?film=1` — the game plays itself, with sound,
from a fresh window. It is the real simulation running, not a video.

No network after `./build`. No CDNs, no remote fonts, no remote images.

---

## What to try first

1. **Open the game, press `1`, click three pads near the first corner.** Vents
   burn through the opening waves. Then put an Anemone (key `2`) on the next bend.
2. **Around wave 12 you will see dark fish that your towers ignore.** That is the
   Angler. Buy a Sonar (key `3`) and put it where it can see the trench.
3. **Read the upgrade names.** They are verbs, not numbers. *Glacial* makes
   Harpoons hit harder. *Harvest* executes. *Cascade* shares damage. Find a pair
   that does more together than apart — that is the whole game.
4. **Press `Space` and take your time.** Build while paused. Undo with `Z` if you
   mis-click. Speed up with `]` when the trench is quiet.

If you want to see it without playing: `http://127.0.0.1:<port>/?film=1`.

---

## How to play

You have **20 lives** and a starting float of **460 credits**. Enemies walk the
trench. If one reaches the outflow you lose lives. Lose all lives and the dive
is over.

### Towers

| Key | Tower | Cost | Job |
|-----|-------|------|-----|
| 1 | **Vent** | 80 | Cheap hydrothermal jet. Applies stacking burn that ignores armor. |
| 2 | **Anemone** | 120 | Stinging curtain. Slows everything in range. |
| 3 | **Sonar** | 150 | Marks targets (+25% damage) and reveals stealth. |
| 4 | **Jelly** | 180 | Arcs between targets. Answers swarms. |
| 5 | **Harpoon** | 220 | Long-range single shot. Heavy vs armor. |
| 6 | **Lure** | 240 | Drags prey back down the trench. |
| 7 | **Kelp** | 110 | No attacks. Boosts nearby towers and pays out. |

Each tower has **two upgrade paths**, and each path has a second stage that
changes what the tower *does*, not just how hard it hits:

- Vent → **Superheated / Inferno** (burn stacks, spreads) or **Geyser / Eruption** (splash, then a passive AoE pulse)
- Anemone → **Nematocyst / Colony** (stun, then stun everything) or **Hypothermia / Glacial** (deep slow, then chill that amplifies Harpoon and Jelly)
- Sonar → **Resonance / Cascade** (bigger mark, then shared damage) or **Disruption / Null Field** (kills abilities and shields, permanent reveal)
- Jelly → **Storm / Tempest** (longer chains) or **Stasis / Absolute Zero** (freeze, then frozen foes take +45%)
- Harpoon → **Barbed / Harvest** (bleed, then execute) or **Rail / Gauss** (pierce the line, then +60% at long range)
- Lure → **Whirlpool / Maelstrom** (AoE drag) or **Terror / Abyss** (fear, then feared foes take +55%)
- Kelp → **Canopy / Grove** (bigger buffs) or **Spore / Bloom** (poison, slow, more credits)

Combinations that are better together than apart:

- Sonar *mark* + Harpoon *execute* deletes bosses.
- Anemone *chill* + Harpoon/Jelly = 35% more damage on demand.
- Jelly *chain* + Kelp *canopy* clears swarms you cannot otherwise stop.
- Lure *pull* + Vent *geyser/eruption* keeps packs inside the splash zone.
- Sonar *disruption* is the only clean answer to shields and speed bursts.

### Enemies

| Enemy | What it breaks |
|-------|----------------|
| Drifter | Basic. Nothing. |
| Swarmling | Pure single-target fire. |
| Crawler | Flat armor — small fast hits lose value. |
| Medusa | Regenerates, immune to slow and stun. |
| Angler | **Stealth.** Invisible without Sonar coverage. |
| Runner | Periodic speed bursts. Lazy slows are not enough. |
| Boiler | Splits on death. Focus fire or get buried. |
| Guardian | Energy shield that regenerates if you stop hitting it. |
| Manta | Flies the short lane over the trench. |
| Leviathan | Boss. Armor, regeneration, periodic shield pulse, and it does not care about your fear. |

### Difficulty, honestly

- Building the same tower everywhere (see `lazy.json`) loses around **wave 15–16**.
  The Angler wall at 12–15 is where it dies: vents cannot see stealth.
- A thoughtful first-timer who learns the counter table loses around **wave 20**,
  usually to the first Leviathan or the Guardian wave at 16.
- A good player can win seed 1 and most seeds, but not all, and not comfortably.
  The tuned bot wins seed 1 with **11 lives left** and has lost on other seeds.

What is unfinished / known limits:

- Only one map and one difficulty. No meta-progression (by design — a script has
  to reproduce a run).
- Undo is one-step and only covers your last placement/upgrade (press `Z`).
- Audio uses WebAudio synthesis. If the browser blocks autoplay before any
  gesture, the film will be silent until a click/keypress; we try hard to start
  it anyway.
- Film mode plays at 2x from wave 1. A 60s recording covers roughly the opening
  through the first mid-game wall.

---

## Controls

| Input | Action |
|-------|--------|
| `1`–`7` | Select a tower to place |
| Click | Place / select tower / select enemy |
| `Space` / `P` | Pause (you can still build and undo) |
| `[` / `]` | Slow down / speed up (pause, 1x, 2x, 3x) |
| `0` | Pause |
| `U` | Upgrade the selected tower |
| `S` | Sell the selected tower |
| `Z` | Undo the last placement/upgrade |
| `M` | Mute |
| `R` | Restart |
| `Esc` | Deselect |

While paused you can build, upgrade, sell, and undo. The pause is the game's
thinking mode.

---

## Scripted play

The game runs without a person:

```js
window.__td.play(seed, orders)  // -> { wave, lives, won, status, credits, kills, leaks, time }
window.__td.towers               // every purchasable id with cost
window.__td.spots                // every buildable pad
```

`orders` is a list of `{ wave, action, tower, x, y }`:

- `action`: `"build"` | `"upgrade"` | `"sell"`
- `tower`: type id (`"vent"`) for build/sell, upgrade id (`"vent.superheated"`) for upgrade
- `x`, `y`: the pad

Orders are released at the start of their `wave` and retried until affordable.
Optional fields `at` (absolute sim time) or `delay` (seconds after wave start)
give exact timing when needed. Same seed + same orders = same result, every time.

Turned-in scripts:

- `win.json` — wins seed 1.
- `lazy.json` — only the cheapest tower (Vent), as often as it can afford it. Loses.

The build script re-checks both of those claims on every `./build`.

---

## Theme

Not medieval, not space. **Vespera Trench** — bioluminescent hadal research.
Hydrothermal vents, stinging anemones, sonar arrays, jellies, harpoons, lures,
kelp canopies. Everything glows because down here nothing else does.
