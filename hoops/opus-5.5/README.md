# RIMSHAKERS — 2 on 2 Overdrive

An arcade two-on-two basketball game in three.js, in the spirit of the 1990s cabinets: no fouls, giant dunks, shoving,
turbo, and a player who catches fire. Everything is original and made in code: the **Overdrive Basketball League**,
its six clubs and twelve players, the arena and crowd, every model and animation, every sound effect, the music and the
announcer's synthesized voice. There are no downloaded assets of any kind.

## Build and run

```
./build            # npm ci + vite build -> dist/
./run --port 8080  # serves dist/ on http://127.0.0.1:8080/ until stopped
```

Open `http://127.0.0.1:8080/` in desktop Chrome. Sound starts after your first key press or click (browser autoplay
rules), unless the browser allows autoplay.

### URLs

| URL | What it does |
|---|---|
| `/` | Title screen (a CPU game plays behind it) → mode → team select → match |
| `/?demo=<seed>` | Computer against computer: a short team intro, then tip-off to the final buzzer and the box score. Same seed, same match. Add `&speed=4` to watch it faster. |
| `/?film=1` | The self-running showcase used for the film: intro, tip-off, real play, replays, sound |
| `/?q=low` | Low-quality rendering (no shadows/bloom, half resolution) for weak machines |

`window.__hoops` exposes `quarter`, `clock` (seconds left in the period), `score` (`[home, away]`), `phase`
(`pregame`, `tipoff`, `live`, `scored`, `inbound`, `periodEnd`, `break`, `final`, or `menu` before a match starts)
and `done`. `window.__hoops.sim(seed)` plays a whole match headless (the same simulation `?demo=<seed>` renders,
tick for tick) and returns `{ score, quarters, dunks, seconds, ... }`:

- `score` — `[home, away]` final score
- `quarters` — number of periods played (4, or more with overtime)
- `dunks` — dunks made in the match
- `seconds` — game-clock seconds played: 480 in regulation (4 × 2:00), plus 60 per overtime period
- extras: `periodScores`, `teams`, `winner`, `simSeconds` (simulated time including the intro, dead balls and breaks), `stats` (box score per player)

A headless match takes roughly 0.1 s.

## Controls

| | Player 1 | Player 2 |
|---|---|---|
| Move | W A S D | Arrow keys |
| Turbo (hold) | C or Left Shift | J or Right Shift |
| Shoot / jump / block | V or Space | K or Enter |
| Pass / steal | B | L |
| Gamepad | stick or d-pad · A shoot · X or B pass · any trigger/bumper turbo · Start pause |

In 1-player mode both key sets drive player 1. Esc or P pauses. Any button skips the pre-game intro, quarter breaks
and instant replays in your own matches. Your CPU team-mate always plays at least at MEDIUM; the CPU skill you pick
applies to the opponents.

- **Jump shot:** hold shoot to rise, **release at the top of the jump**. A meter beside your player shows the sweet spot.
  Every shot pops a tag with the release grade (PERFECT / GOOD / EARLY / LATE), how contested it was, and the
  resulting make chance, so you always know why it went in or didn't. Early releases fall short, late ones go long,
  contested ones go off line; makes and misses are then played out by real ball/rim/backboard physics.
- **Dunk:** turbo + shoot when close enough to the rim. Range depends on the player's dunk rating (and grows on fire).
  Ten dunk types: two-hand hammer, tomahawk, windmill, 360, reverse, double pump, between the legs, somersault,
  rocket launch from way out, and the alley-oop. Close without turbo you lay it up.
- **Alley-oop:** cut to the rim at speed and press shoot while your CPU team-mate has the ball; or pass to a
  team-mate who is sprinting to the rim.
- **Pass** to your team-mate; press pass while your team-mate has the ball to call for it.
- **Defence:** pass = swipe for a steal, turbo + pass = **shove** (no fouls in this league), shoot = jump to block.
  Touch a shot on its way down near the rim and it's goaltending.
- **Catch fire:** score three in a row without the other team scoring. On fire: unlimited turbo, better shooting,
  longer dunks, a flaming ball — until the other team scores or you hit four more.

## What to try first

1. `/?film=1` for the show (it plays a real CPU-vs-CPU match from tip-off), then `/` → **1 PLAYER** → pick the
   Glacier Bay Yetis (Sky Pemberton is a 10 dunker) on MEDIUM.
2. Hold turbo and drive at the rim, press shoot inside the paint: watch the dunk and its replay.
3. Pull up from the wing and try to release exactly at the top. Watch the tag above your player.
4. On defence, hold turbo and tap pass next to the ball handler.
5. Two players on one keyboard: **2 PLAYERS · HEAD TO HEAD**.

## The league

| Club | Players |
|---|---|
| Neon City Voltage | Jett Calloway (G, speed/steals), Duke Voltaire (C, 2.16 m, power/blocks) |
| Port Calypso Riptide | Marisol Duarte (G, best shooter), Keoni Kahale (F, dunks/power) |
| Ironvale Smelters | Cinder Reyes (G, shooter), Hank Brannigan (F, bruiser) |
| Mesa Rojo Scorpions | Santi Vega (G, all-round), Tank Whitlow (F, dunks) |
| Glacier Bay Yetis | Sky Pemberton (F, 10 dunk), Lars Thorvald (C, 2.20 m, 10 block) |
| Velvet Heights Monarchs | Royce DuPree (F, scorer), Ada Okafor (G, 10 passer) |

Ratings (speed, 3 pts, dunks, pass, power, steal, block) drive movement speed, make chances, dunk range and style,
steal and block odds, who wins shoves and who gets pushed around in the paint.

## How it is built

- `src/sim/` — deterministic 60 Hz simulation (seeded PRNG): rules, ball physics (rim torus, backboard, floor),
  actions, AI (`ai.ts`), headless runner (`sim.ts`). No rendering dependencies.
- `src/render/` — three.js view: procedural arena and crowd (`arena*`), procedural player models and animation
  (`playerModel.ts`, `player/`), camera director, particles, snapshots for interpolation and instant replays.
- `src/audio/` — Web Audio: synthesized sound effects, crowd and music (`audio.ts`, `sfx/`) and a from-scratch
  formant speech synthesizer for the announcer (`voice.ts`, `voice/`).
- `src/ui/` — HUD, calls, menus. `src/input/` — keyboard and gamepads.

## Unfinished / known issues

Honest list, as of turn-in:

- **Performance was never measured on a real GPU.** The build machine only had software rendering (SwiftShader), so the
  60 fps target on an RTX 4090 is by design (instanced crowd, one draw call per player, ~150 draw calls, a half-res floor
  reflection, bloom) rather than measured. As a safety net the game steps its quality down automatically (floor
  reflection, then bloom, then resolution) if it averages under ~48 fps. `?perf=1` shows frame time and draw calls.
- **Nothing was listened to by ear.** All audio (effects, crowd, music, announcer) was checked by rendering to WAV and
  inspecting spectrograms and loudness, not by listening. Levels may want tuning.
- **The announcer is a from-scratch formant (Klatt-style) synthesizer** with hand-written phonemes. It has a deliberate
  retro, robotic quality; some longer lines are less intelligible than the short calls.
- **Sound in the film depends on the browser allowing autoplay.** The page creates and resumes its AudioContext at load
  and keeps retrying; if Chrome blocks autoplay, sound starts on the first key press or click.
- **Gamepads** use the standard mapping and were not tested with physical controllers.
- **Close-ups:** the crowd is made of blocky instanced figures, and player knees/elbows show small creases at sharp
  bends; neither reads at the broadcast camera distance, but the replay cameras get closer.
- The CPU's difficulty levels and the comeback logic (trailing teams shoot, steal and block slightly better) were tuned
  with simulated matches, not with human playtesting.
- Fonts: the UI asks for Impact / Arial Black and falls back to the system's condensed sans, so lettering differs
  slightly between operating systems.
- No options menu (volume, key rebinding) and no online play; everything is local.

## Process note (for transparency)

To measure how intelligible the synthesized announcer is, the voice was tested during development with offline speech
recognizers run from `/tmp`: pocketsphinx (from PyPI) and faster-whisper, whose model weights were fetched from the
Hugging Face hub rather than a package registry. They were used only as a measuring stick; nothing from them is in
this repository or the build, and the voice itself is generated entirely by code in `src/audio/voice/`.

## Testing aids

`?demo=<seed>&speed=8` (fast CPU match, replays off), `?demo=<seed>&skip=<seconds>&freeze=1` (jump to a moment and
hold it), `?manual=1` with `__hoops._advance(dt)` (frame-by-frame rendering for capture), `?q=low`, `?perf=1`.
`dev/` holds headless balance scripts (run with `bun run dev/simtest.ts 50`) and the film seed scanner.
