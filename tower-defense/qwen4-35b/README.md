# SPORELIGHT

A self-contained browser tower defense. Defend the Heartwood through 30 waves of
the blight with eight garden towers whose upgrades change *how* they fight,
against eleven enemy types with armor, flight, burrowing, phasing, splitting and
a Blightlord that enrages.

No dependencies, no network at runtime, no build step beyond bundling plain
files. Everything is vanilla ES modules + canvas + WebAudio.

## Run it

```bash
./build            # syntax-check + assemble dist/ (html, css, js, win.json, lazy.json)
./run --port 8080  # serve dist/ at http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/?film=1` for an autoplaying demo reel that replays
the verified winning plan from wave 10 onward.

## Controls

| Input | Action |
|---|---|
| Click / `1`–`8` | Arm a tower, then click a glowing spot to build |
| Click a tower | Open its panel (stats, upgrades, sell) |
| `Space` | Pause |
| `U` | Undo last build / upgrade / sell (during prep or pause) |
| `Enter` | Start the wave early for bonus gold (`+2/s` of remaining prep) |
| `F` | Cycle game speed 1× / 2× / 3× (buttons too) |
| `H` | Help / field guide |
| `M` | Mute |
| `Esc` / right-click | Cancel placement or selection |

## The garden (towers)

| Tower | Cost | Role | What upgrades change |
|---|---|---|---|
| Thornvine | 50 | single target | pierce → poison DoT → rate/volley |
| Frost Fern | 70 | slow field | chance-to-root → wider slow → whiteout aura |
| Acid Cap | 90 | armor melt | bigger pools → corrosive shred → hits air (sky) |
| Storm Bulb | 110 | chain lightning | extra jumps → overcharge targets → static aura |
| Wasp Nest | 120 | rapid air/ground | twin stingers → venom (damage amp) → jelly swarm |
| Mycelial Snare | 60 | web zone | root pulses → buried mines → leech drain |
| Lantern Cap | 80 | reveal + buff | warding (+14% dmg) → haste (+20% rate) → sunwell pulses |
| Bloom Mortar | 140 | splash lob | cluster shells → shrapnel → siege (ignores armor) |

## The blight (enemies)

Blight Crawler and Skitterling are the baseline. Husk Beetle is armored (flat
damage per hit — acid shreds it, siege shells ignore it). Gloom Moth flies over
webs, pools and ground-only towers. Blood Leech heals everything around it.
Dune Burrower is untouchable underground unless a Lantern Cap reveals it.
Mitosis Slime splits into Spites on death. Sporeling detonates, stunning nearby
towers. Ash Wraith phases out of reality on a cycle. The Blightlord (waves 10,
20, 30) enrages below 35% health: +40% speed, +2 armor.

## Determinism and the test API

`js/sim.js` is a pure simulation: seeded PRNG (mulberry32), fixed 1/60 s steps,
no DOM, no `Math.random`, no clocks. The page exposes:

```js
window.__td = {
  towers,               // { id: { id, name, cost, role } }
  spots,                // [{ x, y }, ...] every buildable spot
  play(seed, orders),   // -> { wave, lives, won, skips }
  game,                 // live game object (debug)
}
```

`orders` are `{ wave, action: "build"|"upgrade"|"sell", tower?, x, y, upgrade? }`
applied before wave `wave` starts. Invalid or unaffordable orders are skipped
and counted in `skips`.

## Verified balance

Run `node tools/trace.mjs tools/goodplan.mjs <seed>` for per-wave diagnostics
and `node tools/harness.mjs <strategy>` for the strategy matrix.

- **Good plan** (`tools/goodplan.mjs`, shipped as `win.json`): wins seed 1 with
  **11/20 lives**, zero skipped orders. Seeds 3, 4, 5 also win (11/4/7 lives).
  Seed 2 loses at wave 29 — the plan is tuned to seed 1 and is not universal.
- **Cheapest tower only** (`lazy.json`, Thornvine everywhere): loses at waves
  **13 / 15 / 13** on seeds 1/2/3.
- **First-timer plan** (`tools/casualplan.mjs`): survives the opening and kills
  the first Blightlord, then loses at waves **20 / 21 / 21** on seeds 1/2/3 —
  a real curve, not a tutorial.
- Single-tower sanity: thorn-only reaches wave 13–15, arc-only 15–18, mortar
  and acid ~11, frost/snare/lantern-only die early. No single tower carries
  the game.

Browser verification (headless Chromium): title → start → build/upgrade/undo/
sell through the real DOM, wave runs at 3×, help overlay, and `__td.play(1,
win.json.orders)` returning `{ wave: 30, lives: 11, won: true, skips: 0 }`
inside the page. Film mode reaches wave 10 with 14 towers and 17 lives and
clears the first Blightlord.

## Honest caveats

- **Audio**: WebAudio is created on the first user gesture (browser autoplay
  policy). In `?film=1` with no interaction the context may stay suspended and
  the film plays silent; any click resumes it.
- Seed 2 is the plan's known weak spot (see above); balance was tuned against
  seed 1 and spot-checked on 3–5.
- The film fast-forwards waves 1–9 headlessly in ~2 s before going live, so the
  reel opens on the first boss fight rather than ten quiet waves.

## Layout

```
index.html          DOM HUD (topbar, palette, panel, overlays)
css/style.css       HUD styling + film-mode rules
js/data.js          world, path, spots, towers, enemies, 30-wave script, curves
js/sim.js           deterministic simulation + commands + play()
js/render.js        canvas renderer (world, art, effects, icons)
js/ui.js            HUD wiring (palette, panel, chips, toasts, leaks, help)
js/audio.js         WebAudio synth SFX
js/main.js          loop, input, film mode, window.__td
tools/              server, trace, harness, goodplan, casualplan
win.json / lazy.json  verified order sets for play()
```