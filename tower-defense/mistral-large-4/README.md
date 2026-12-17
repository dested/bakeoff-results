# REEFKEEP — a tower defense worth losing to

You are the keeper of the last coral garden. Thirty waves of invasive swimmers
(minnows, sardine swarms, enraging crabs, armored turtles, slow-immune jellyfish,
regenerating stingrays, splitting octopi, tower-stunning puffers, healing starfish,
and shark bosses) swim a winding channel past your reef. Plant reef creatures on
the sand patches beside the channel and stop them at the gate. 20 lives, 30 waves.

Everything is vanilla JS + Canvas2D + WebAudio. No dependencies, no network at
runtime, fully deterministic simulation (seeded fixed-step engine).

## Run it

```sh
./build                 # assembles src/ into dist/
./run --port 8080       # serves http://127.0.0.1:8080/ until stopped
```

Open `http://127.0.0.1:8080/`. For the self-playing showcase (starts by itself,
sound on where the browser allows autoplay):

```
http://127.0.0.1:8080/?film=1
```

## How to play

- Pick a creature with keys **1–7** (or click the shop), then click a glowing sand patch to build.
- **Space** pauses (works mid-wave too) — while paused you can build/upgrade/sell and **Z** undoes
  each action within that same pause. **F** cycles speed 1×/2×/4×. **Enter** / ▶ starts the next wave early.
- Select a placed tower to see its DPS, range, damage dealt, status, **U** upgrade, **X** sell,
  **T** target mode (first / last / strong / close). **M** mute, **Esc** deselect, **H** help.
- The right panel shows gold/lives/wave, the next wave's composition, and a reef log. Invaders near
  the gate flash red — that is a leak about to happen; the log says exactly what leaked and what it cost.

## The seven towers (each tier-3 upgrade changes behavior, not just numbers)

| # | Tower | Job | Tier 3 changes it to |
|---|-------|-----|---------------------|
| 1 | Bubble Spitter (50g) | cheap rapid single target | fires a 3-bubble spread at up to 3 targets |
| 2 | Anemone (70g) | aura slow (jellies ignore it) | much stronger slow + burning poison aura |
| 3 | Clam Mortar (120g) | lobbed splash damage | burst also stuns (0.7s) |
| 4 | Kelp Snare (100g) | periodically roots a few invaders | roots a crowd and drags them 70px back down the channel |
| 5 | Electric Eel (150g) | chain lightning | arcs through 6 invaders |
| 6 | Coral Spire (180g) | huge-range sniper shot | piercing Lance of Light beam with 25% ×3 crits |
| 7 | Puffer Battery (200g) | slow heavy armor-piercing shot | 5-spike piercing volley |

Synergies are the game: anemone/kelp slow+root so clams, eels and spires hit far harder
(killboxes at the channel's inner corners); eels love rooted crowds; spires punish anything
that survives your slows; puffers crack turtles and sharks that shrug off bubbles.

## The ten invaders

Minnow (fast), Sardine (swarm), Crab (enrages at 30% hp), Turtle (flat armor 4), Jellyfish
(immune to slows), Stingray (regenerates), Octopus (splits into 4 minnows on death), Invader
Puffer (death explosion stuns your towers), Starfish (heals nearby invaders), Shark (armored
boss, waves 5/10/18/20/25/28/30, costs 5 lives if it leaks).

## Scripting API (deterministic)

```js
window.__td.towers   // [{id, name, cost, desc, hotkey}]
window.__td.spots    // [{x, y}]  — tile coords of every buildable patch
window.__td.play(seed, orders)
// orders: [{wave, action: 'build'|'upgrade'|'sell', tower, x, y}]
//   applied at the start of the given wave; returns {wave, lives, won}
```

Example: `__td.play(1, JSON.parse(await (await fetch('win.json')).text()))` → `{wave:31, lives:3, won:true}`.

## Turned-in scripts

- **`win.json`** — a full winning build for seed 1: wins with 3 of 20 lives left
  (`{wave:31, lives:3, won:true}` on seed 1; also wins seeds 2, 42, 99 with 5 lives each).
- **`lazy.json`** — builds only the cheapest tower (Bubble Spitter, 50g) wherever it can
  afford it, 33 of them: loses on wave 14 on every seed tried (`{wave:14, lives:0, won:false}`).

Balance: same-tower-everywhere dies by wave 15 (armored turtles at wave 8 and sharks at
wave 10 are what kill it); mixed-but-unfocused play typically dies in the low 20s; a
synergy-aware build wins with single-digit lives. Tuning was done by sweeping HP-scaling
and economy parameters against scripted players (see notes below) — lazy dies at wave 14,
a mediocre mixed strategy dies around wave 21, the winning strategy ends with 1–8 lives
depending on seed.

## What to try first

1. Play waves 1–5 with 2 bubble spitters + an anemone at the first corner; notice the wave-5 shark.
2. Add a clam + kelp at a corner and watch the killbox work; then a spire for the shark.
3. Pause mid-wave (Space), plan, undo with Z, resume.
4. Run `?film=1` to watch the winning script play itself.
5. In devtools: `__td.play(1, [...])` with your own orders — same result every time.

## Unfinished / honest notes

- Sound starts only if the browser's autoplay policy allows it (or after the first click/keypress);
  in `?film=1` we attempt autoplay and also resume on any gesture.
- The film plays a dedicated showcase script (`film.json`, fetched at load with `win.json`
  as fallback) at 8× and restarts with a new seed after a win/loss, so a 60s recording shows
  roughly waves 1–12 of a real game, no leaks until the wave-25 shark finale.
- Enemy art is procedural canvas shapes (no image assets), by design.
- `win.json` is a strong scripted player, not a proof of optimal play — different tower mixes
  (e.g. more eels + kelp instead of spires) also win, which is the point.
