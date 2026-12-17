# LAST REEF

A 30-wave tower defense on one map, set on a dying coral reef. You are the reef. Eight animals hold the line against
**the Spill** — oil, plastic, invasive fish, ghost nets and a rogue trawler — and everything that gets through hurts the
**Coral Heart**.

Plain JavaScript (ES modules), Canvas 2D, WebAudio. No dependencies, no build step, no network at runtime. Everything you see and
hear is drawn or synthesized in the browser.

## Run it

```
./build            # (verifies win.json / lazy.json against the simulation; nothing to compile)
./run --port 8080  # then open http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/?film=1` for the hands-off film: the game plays itself the way a good player would (it replays
`win.json` through the real simulation, speeding through quiet moments and slowing for bosses). To fit the 60 s it joins the game at wave 16:
the first 15 waves of `win.json` are simulated instantly at load, then everything you see is live — builds, upgrades, leaks and all.
Other URL options: `?seed=7` picks the seed, `?film=1&startWave=18` starts the film at another wave.

## How to play (what to try first)

1. On the title screen press **Plan first** (stays paused) or **Start**. Pick a tower in the bottom bar (keys `1`–`8`) and click a sandy pad.
   Put 3–4 **Pistol Shrimp** and one **Sea Urchin** near the first bends, press `Space`. You have 18 s before wave 1.
2. **Read the "Next wave" panel** (right side) — it lists what is coming, with tags (`invisible`, `armor 7`, `surface`, `healer`…)
   and a one-line piece of advice. Every enemy breaks a lazy plan; the panel tells you which.
3. When something leaks, the **"Why it leaked"** panel tells you the cause ("Invisible: no Lanternfish light revealed it",
   "Armor 7 shrugged off hits (avg 10 dmg)", "Healed 96 HP by a Red Tide"…). That's your next purchase.
4. Click a tower to inspect it: what it is doing right now (firing / idle / **BLIND** / **can't reach** / **entangled**), its DPS,
   damage dealt, kills, targeting mode, and its upgrades. At tier 2 every tower **forks** into branch A or B — the branches change
   *how the tower works*, not just its numbers. The panel also lists which towers it pairs well with.
5. Try the pair **Moon Jelly + Electric Eel**: drenched enemies take +80% from zaps. Then try **Whirlpool** (jelly) clumping a swarm
   into an **Urchin** ring. Then try **Cone Snail** marks feeding everything else. There are many more.

### Controls

| key | action | key | action |
|---|---|---|---|
| `Space` | pause / resume (build, upgrade, sell freely while paused) | `1`–`8` | arm a tower, click a pad (shift-click: keep placing) |
| `Z` / `Ctrl+Z` | undo (while paused: full refund, same pause only) | `U` | upgrade selected (`A` / `B` at the fork) |
| `S` / `Del` | sell (70%) | `T` | cycle targeting (first / last / strong / weak / close) |
| `F` `.` `,` `[` `]` | speed 1× 2× 3× 5× | `N` | call the next wave early |
| `R` | show all ranges | `Tab` | cycle towers |
| `M` | mute | `H` `?` | help |

Pausing does not stop you building, upgrading, selling or undoing; undo is cleared as soon as time moves.

## The reef

**Towers** (cost): Pistol Shrimp (55) rapid single target · Sea Urchin (75) close-range ring, seabed only · Moon Jelly (95) slow, drench,
reveal · Cone Snail (130) long-range armor-piercing sniper · Electric Eel (140) chain lightning · Archerfish (85) anti-surface ·
Lanternfish (110) support light · Giant Clam (100) economy.

**Enemies**: Oil Slick, Microbead Swarm (fast swarm), Drift Bag (rides the *surface* lane), Lionfish (fast, resists slows),
Thorn Starfish (armor 7, regrows), Red Tide (heals others), Ghost Net (entangles towers), Glass Shrimp (invisible),
Sludge Mother (splits), Rogue Trawler and Leviathan Dredger (bosses: armor, entangle, bycatch swarms).

## Headless API (for scripts)

`window.__td.play(seed, orders)` runs a whole game as fast as possible and returns `{ wave, lives, won }`.
`orders` is a list of `{ wave, action: "build"|"upgrade"|"sell", tower, x, y }` (`x,y` of one of `__td.spots`; for the tier-2 fork
add `path: "a"|"b"`, default `"a"`). Orders for wave *w* are applied right before wave *w* spawns (orders for wave ≤ 1 before the
clock starts). Orders that are illegal or unaffordable are ignored. `__td.towers` = `[{id, name, cost}]`, `__td.spots` = `[{id, x, y}]`.
The result is deterministic for a given seed (`wave` is the wave in progress when the last life went).

`win.json` wins seed 1; `lazy.json` builds only the cheapest tower (Pistol Shrimp) as often as gold allows and loses.

## Balance (measured, see `tools/`)

All numbers below come from the simulation itself (`node tools/report.mjs`, `tools/monoseeds.mjs`, `tools/search.mjs`; `wave` is the
wave in progress when the last life went — enemies need ~50 s to cross the reef, so the wave that actually broke you is usually 2 earlier,
and the "Why it leaked" panel names it).

| script | result |
|---|---|
| `win.json` (seed 1) | **wins**, 14/25 lives left. Tuned to the edge: make waves 25+ 2% tougher, or waves 15–24 6% tougher, and the same orders lose to the Leviathan. It is a fixed order list, so on other seeds (different spawn jitter) it usually loses (wave 20–30). |
| `lazy.json` (Pistol Shrimp only, as many as gold allows) | loses at wave 10 (Glass Shrimp are invisible to a shrimp-only reef) |
| one tower type everywhere (best of 5 habits x 5 seeds: build-only, upgrade-first, upgrade-after, branch a/b) | Shrimp 14, Urchin 12, Cone 13, Eel 14, Jelly / Archerfish / Lanternfish / Clam 4 (no damage or can't hit the seabed) |
| "thoughtful first-timer" bot: reads the wave preview, builds one counter per threat, takes the first upgrade path, learns from leaks | loses at wave 20–21, mostly to armor (Thorn Starfish / Trawler) and healers |
| fixed-rotation scripts ("1–3 towers per wave in pad order, a few upgrades", no reading of the preview) | wave 13–20, median ~15; ones with no way to see Glass Shrimp die at 13 |
| casual random mixes of towers (12 games) | wave 4–20, median ~10 |
| parallel stochastic search over build plans (about an hour of 7-thread search; the "good player") | wins; the final boss is a cliff: a plan that kills the Leviathan before the Heart wins, otherwise the -25 leak ends the game |

The walls that make "build the same thing everywhere" fail: **invisible** Glass Shrimp (wave 9, 12, 16...), **surface** Drift Bags
(urchins and mines can't touch them), **armor 7–11** (weak hits do nothing), **healers**, **net/trawler entanglement**, **swarms** (single-target
towers drown), **fast** Lionfish (slows only 40% effective). Ablations with the same search: without Cone Snails the best plan found tops out
around wave 24 (armor wants an armor-piercer or Man-o'-War shred); without Urchins or without (the original) Eels plans still reached 29–30, so those are choices rather than requirements; the winning plan uses
Cones, Urchin mines, Archerfish, Moon Jellies, Lanterns, a lot of Clams and a few Shrimp — there are other lines (eel + jelly clumps,
shrimp crack-shot) that go far, but none that we found beat the final waves as reliably.

## Code map

`web/data.js` towers / enemies / waves / map · `web/sim.js` the deterministic simulation (60 Hz fixed step, seeded PRNG; same module runs the
headless `__td.play` and the live game) · `web/render.js` + `sprites.js` `fx.js` `bg.js` `gfx.js` canvas renderer (all art is procedural) ·
`web/ui*.js` + `style.css` DOM HUD and input · `web/audio.js` synthesized music and effects · `web/film.js` the film director ·
`web/main.js` glue, loop and `window.__td` · `server.js` static server used by `./run`.

## Tools (how the balance was found)

`tools/` holds the Node scripts used to tune the game against the exact same simulation the browser runs: `bots.mjs` (mono-tower, casual
and "thoughtful" players), `plan.mjs` + `search.mjs` (parallel stochastic search over build plans, the stand-in for a good player),
`report.mjs` / `monoseeds.mjs` / `naive.mjs` (the numbers above), `mkwin.mjs` / `mklazy.mjs` (write `win.json` / `lazy.json`),
`check.mjs` (what `./build` runs), `filmsim.mjs` (what the 60 s film covers). `tools/winplan.json` is the genome behind `win.json`.
`LATE=<x>` / `MID=<x>` environment variables scale enemy HP for waves 25+ / 15–24 in those scripts (the shipped values are 0.92 / 1).

## What is unfinished

- One map, 30 fixed waves; no endless mode, no saved games, no leaderboard.
- The winning script is tuned for seed 1; other seeds change spawn jitter and the endgame is a knife-edge (by design: "only just").
- Audio is fully synthesized and only measured numerically here (levels, no clipping, context state); I could not listen to it.
  Chrome blocks audio until the first click/key: in `?film=1` the page keeps trying to resume the audio context every 500 ms, so if the
  recorder launches Chrome with autoplay allowed the film has sound from the first frame, otherwise it starts at the first input.
- Frame rate was only measured as JS time / canvas call counts in headless Chrome (no GPU here); expected to be fine on the RTX 4090,
  and the renderer drops effects automatically if the frame time climbs (`?lod=0` disables that).
- Balance has been checked by scripts and bots, not by a room full of humans. The mid-game (waves 12–20) is the least certain part.
- No touch controls.
