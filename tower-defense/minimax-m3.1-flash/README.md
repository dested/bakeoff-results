# HADAL BREACH

A tower defence game about holding a deep-sea hatchery against the things that
live in the trench above it.

One map. Thirty waves. Eight towers, thirteen creatures, and a defence that
only works if you think about what the swarm is made of.

The theme is **abyssal**: you are the last warden of a geothermal vent colony
at the bottom of a trench. The hatchery sits at the far end of the route.
Everything that lives in the dark is swimming up the trench towards it.

---

## Run it

```sh
./build          # validates the sources and runs the headless self-test
./run --port 8080
# then open http://127.0.0.1:8080/
```

There is no dependency to install and nothing is fetched from the network at
runtime: the game is plain ES modules, canvas 2D and the Web Audio API.
`./build` needs only Node.

Add `?seed=12345` for a repeatable run, or `?film=1` for the attract mode
described below.

---

## What is in the game

### Eight towers, each with a job

| # | Tower | Cost | What it does | What its upgrades do |
|---|-------|------|--------------|----------------------|
| 1 | **Polyp Spitter** | 60 | Cheap single-target coral lance. Hates armour. | *Barbed Spines* punches through 5 armour; *Split Bloom* fires at two targets at once. |
| 2 | **Salt Snare** | 70 | No damage at all - it grinds armour off and holds bodies still. | *Brine Bloom* slows harder and strips 45% armour; *Deadweight* roots targets and bleeds them. |
| 3 | **Frost Polyp** | 90 | Chilling darts. | *Rime Glands* adds brittle (chilled things take more damage); *Deep Chill* turns it into an aura. |
| 4 | **Pearl Vault** | 100 | Pays out gold on a timer. | *Bigger Lode* pays more and adds interest on your gold; *Tithe* pays a bounty on every kill near it. |
| 5 | **Static Anemone** | 110 | Arcs between bodies. Useless against iron. | *Long Reach* chains further; *Conduct* adds damage and makes shocked bodies conduct. |
| 6 | **Vent Scalder** | 120 | Taps the black smoker: a slow, wide burst. | *Smoke Ring* leaves a scalding pool; *Boiling Sea* makes the pool last, spread and slow. |
| 7 | **Resonant Censer** | 130 | Support. Nearby towers fire faster. | *Harmonic* also adds damage; *Harmonic Apex* adds critical chance. |
| 8 | **Nacre Harpoon** | 150 | Slow, heavy, ignores armour entirely. | *Twin Load* fires two harpoons at two targets; *Line Lance* skewers a line of bodies. |

### Thirteen creatures, each one breaking a different plan

Brinworm (numbers), Jet Medusa (speed), Hadal Crab (armour), Siphon Squid
(regenerating shield), Anglerling (heals its neighbours - kill it first),
Spore Drifter (splits when killed), Thermal Crawler (immune to heat),
Iron Gulper (immune to shock), Ghost Ray (phases in and out of reach),
Broodmother (broadcasts reinforcements while alive), Barnacle Hulk (a walking
armoured reef), Brinling (the spawn), and the **Leviathan** on waves 10, 20
and 30.

### The three rules that make it a game

1. **Armour subtracts.** Flat damage reduction, so a 9-armour crab eats most of
   a Polyp Spitter's hit. Pierce ignores it (Nacre Harpoon), heat is halved by
   it, shock barely scratches it, and Salt Snare corrodes it away.
2. **Immunities are specific.** Heat does nothing to a Thermal Crawler, shock
   does nothing to an Iron Gulper. You cannot have one answer.
3. **Speed and bulk scale separately.** Nothing slows a Ghost Ray and nothing
   out-ranges a Broodmother's spawns.

---

## Controls

| Key | Action |
|-----|--------|
| `1` - `8` | pick a tower card (click a card, then a glowing site on the trench) |
| click a tower | inspect it: damage, rate, range, kills, what it dealt |
| `U` | upgrade the selected tower |
| `X` | sell the selected tower (60% back) |
| `T` | cycle its target priority (First / Last / Strong / Close) |
| `Space` | pause - you can still build, upgrade, sell and **undo** |
| `Z` | undo the last build/upgrade/sell (only inside the current pause) |
| `F` | cycle speed 1x / 2x / 3x |
| `Enter` | call the next wave early |
| `M` | mute |
| right click / `Esc` | cancel |

The right-hand panel always shows the trench log, and every leak is explained:
*Hadal Crab leaked (212 hp left, armour 9). Last hit by Polyp Spitter 4.2s ago.*
Anything close to the hatchery pulses red. Enemy health, armour pips and
status rings are drawn on the enemies themselves, so you can see what is
slowed, burning, phased or shielded while you watch.

---

## The script API

The game is the same code in the browser and in the script player, so a JSON
order file means exactly the same thing in both.

```js
// runs a whole game as fast as possible
window.__td.play(seed, orders)  // -> { wave, lives, won, gold, stats }

// what you can build and where
window.__td.towers   // [{ id, name, cost, hotkey, role, blurb, upgrades: [...] }]
window.__td.spots    // [{ id, x, y }, ...]  every buildable cell
window.__td.towerCosts
```

An order is `{ wave, action: "build" | "upgrade" | "sell", tower, x, y }`.
Orders become active when their wave starts and then wait in a build queue
until they are affordable, so a script states intent rather than timing.
`x`/`y` are the grid coordinates from `window.__td.spots`.

Two scripts ship with the game:

* **`win.json`** - the good run. Wins seed 1 with **one life left**.
* **`lazy.json`** - buys the cheapest tower (Polyp Spitter) with everything it
  can afford, spread along the trench, and never upgrades anything. It dies on
  **wave 11**.

### Measured difficulty curve

Numbers from `node tools/selftest.mjs` and `node tools/tune.mjs` (seed 1):

| Player | Result |
|--------|--------|
| Cheapest tower only, no upgrades (`lazy.json`) | dies on wave 11 |
| Mixed towers, few upgrades (a thoughtful first-timer) | dies around wave 13-16 |
| Full composition with upgrades (`win.json`) | wins on wave 30 with 1 life left |

`win.json` is written for seed 1 and also wins seeds 1, 2, 3, 5, 7, 8, 10 and
11; it loses on seeds 4, 6 and 9 (it dies on wave 16). The build order is
hand-tuned per wave, so a different seed shuffles the income around and the
same order can run out of gold at a different moment. Regenerate it for any
seed with `node tools/gen.mjs`.

---

## The film

`http://127.0.0.1:<port>/?film=1` is the attract mode. It fast-forwards the
real simulation to wave 19, then plays on live at 2x with the scripted player
continuing to build and upgrade, sound on. Nothing is faked: the same `Sim`
object, the same renderer, the same audio code as a normal game.

---

## Layout of the source

```
index.html          the shell: header, canvas, side panel
styles.css
src/data.js         map, path, eight towers, thirteen creatures, thirty waves
src/sim.js          the deterministic simulation - no DOM, no timers
src/ai.js           the scripted player used by win.json and by the film
src/render.js       every pixel is drawn procedurally
src/audio.js        Web Audio synthesis, no sample files
src/main.js         loop, input, HUD, film mode, window.__td
src/rng.js          seeded PRNG
tools/serve.mjs     the server ./run uses
tools/selftest.mjs  the checks ./build runs
tools/gen.mjs       regenerates win.json and lazy.json
tools/strategies.mjs  the three archetypes used for balance
tools/tune.mjs      reports where each archetype dies
tools/sweep.mjs     sweeps the difficulty knobs
```

`src/sim.js` is pure: it takes a seed and a list of orders and produces the
same result every time, in Node or in the browser. That is what makes the
script player trustworthy - `win.json` is not a recording of a lucky game, it
is a set of instructions.

---

## What is unfinished

* **Balance is one map deep.** The curve was tuned against three scripted
  archetypes on one seed; a human who finds a strategy the scripts do not know
  about will beat these numbers. The knobs live in `TUNING` in `src/data.js`
  and `tools/sweep.mjs` will re-derive the curve.
* **`win.json` is seed-specific.** It wins seven seeds out of ten. Making it
  seed-proof means making the orders adaptive, which the format does not allow.
* **No sound on autoplay in every browser.** Chrome blocks audible autoplay
  until the page has been interacted with unless it is launched with
  `--autoplay-policy=no-user-gesture-required`. The game creates its audio
  context at load and retries, so it makes sound as soon as the browser allows
  it; one click also unlocks it.
* **Enemies have no pathing.** They walk the trench on rails. There is no
  way to block or body-block a route.
* **One tower upgrade tier of playstyle per tower.** Upgrades change how the
  tower works, but there is no branching choice - you cannot, for example,
  take Frost Polyp in two different directions at level 3.
* **No meta-progression, no saves, no leaderboard.** The game starts from
  scratch every time.
