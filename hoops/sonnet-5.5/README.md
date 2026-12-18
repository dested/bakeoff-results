# RIM RIOT — 2 on 2, over the rim

An original 1990s-arcade-style two-on-two basketball game for the browser, written from scratch in three.js.
Everything you see and hear — the league, the clubs, the eight players, the arena, the bodies and their animation, the crowd,
the sound effects, the music and the announcer's voice — is generated in code at run time. No downloaded assets, no network at run time.

* League: **RIM RIOT STREET LEAGUE** · Clubs: Harbor Hammers, Mesa Scorpions, Cinder Foxes, Frostbite Yetis · 8 players with different bodies and ratings.
* Four 2-minute quarters, 24-second shot clock, goaltending, quarter breaks, overtime, final screen with box score.
* No fouls. Shove people. Dunk on them. Catch fire.

## Build and run

```
./build            # npm install (three + esbuild) and bundles the game into dist/
./run --port 8080  # serves dist/ at http://127.0.0.1:8080/
```

Needs Node 18+. After `./build` nothing is fetched from the network.

## URLs

| URL | What it does |
|---|---|
| `/` | Title screen over a live computer-vs-computer attract game, then the menus |
| `/?demo=<seed>` | Computer against computer, tip-off to the final buzzer, with full HUD, replays and sound. `&speed=4` fast-forwards. |
| `/?film=1` | Self-playing showcase (what the 60-second film records): flyover, tip-off, dunks, replay, fire, quarter buzzer |
| `/?q=low` | Lower quality preset (no heavy post-processing); `medium`/`high` also accepted |

`window.__hoops` exposes `quarter`, `clock`, `score` (two numbers), `phase`, `done`, and `sim(seed)`, which plays a whole
computer-vs-computer match without drawing and returns `{ score, quarters, dunks, seconds }`.
The simulation is deterministic per seed and takes about half a second per match.

## Controls

| | Player 1 | Player 2 |
|---|---|---|
| Move | `W A S D` | Arrow keys |
| Shoot / jump / block / rebound | `Space` | `K` |
| Pass / steal | `E` | `L` |
| Turbo (hold) | `Left Shift` | `J` |
| Shove | `Q` | `;` |
| Mute | `M` | |
| Gamepad | left stick or D-pad, `A` shoot, `X` pass/steal, `B` shove, any bumper/trigger/`Y` turbo | same on pad 2 |

`Esc` or `P` (keyboard) and `Start` (gamepad) pause; the gamepad `B` button is *shove*, never pause. Losing window focus pauses a running match.
In one-player mode both keyboard layouts and any gamepad drive your player.

### How to play

* **Jump shot.** Hold *Shoot* — you jump and the ball goes up. **Release at the top of the jump.** A thin arc over your head shows the
  green window around the apex; a PERFECT release (±70 ms) is almost always good. Let go early or late and the shot is
  worse and flat/long accordingly. A quick tap is a quick, low-percentage shot. The game tells you why a shot went in or missed
  (PERFECT RELEASE, TOO EARLY, TOO LATE, CONTESTED, OPEN …).
* **Dunk.** Run at the hoop holding **Turbo** and press *Shoot* when you are in range (range depends on the player's dunk rating).
  Eleven different dunks, chosen by rating, distance and approach; big ones slow time, shake the camera, rattle the rim, and
  sometimes shatter the backboard (then you get a replay).
* **Lay-up.** Shoot without turbo when you are close to the rim and moving at it.
* **Alley-oop.** Hold **Turbo** and press *Pass* when your team-mate is near the rim: they leap, catch the lob in the air and slam it.
* **Pass / steal.** *Pass* with the ball; without the ball it is a steal swipe (commits you — miss and you are out of position).
* **Shove.** Knocks people down, makes them drop the ball, and if they are in the air it flattens them. Costs a little turbo.
* **Block / rebound.** *Shoot* without the ball jumps with your hands up: time it to the ball for a block or a rebound.
  Touching a shot on its way down into the basket is **goaltending** (the basket counts).
* **Fire.** Four makes in a row without a miss and the shooter catches fire: unlimited turbo, a better touch, flames — until the
  other team scores.

### Modes and difficulty

1 PLAYER (you + a computer team-mate vs two computer players), 2 PLAYERS VERSUS (a person on each side, each with a computer team-mate),
2 PLAYERS CO-OP (two people against the computer). Difficulty: ROOKIE / PRO / LEGEND changes reaction time, shot timing,
steal/shove/block frequency, turbo use and shot selection.

## What to try first

1. Start a 1-player game, pick any team, and hold **Shift + D** towards the hoop, then tap **Space** when close: a dunk.
2. Watch `/?film=1` or `/?demo=7` to see the whole show.
3. Try the jump shot: hold Space, release when the arc's green window passes over your head.

## Numbers (computer vs computer, Pro level, 200 seeds)

Team scores 40–96 (mean about 65 each, 130 in total), average margin 13, about 3 % of matches go to overtime, about 27 dunks and
60 baskets per match, no match fails to finish. The four clubs win 45–55 % of their games against each other.
Difficulty ladder (Pro beats Rookie ~86 %, Legend beats Pro ~84 %); a bot that only sprints at the rim and dunks beats Rookie,
roughly splits with Pro and loses to Legend; a bot that stands at the arc and releases at the exact apex wins about 36 % of its threes against Pro.

## Layout of the code

* `src/shared` — constants, teams/players, dunk catalogue.
* `src/sim` — the game itself: ball physics, rules, player state machines, computer players. Pure JS, runs headless.
* `src/game` — game loop, camera director, replays, event → sound/UI/FX mapping.
* `src/render` — `arena/` (court, hoops, nets, crowd, lights, post-processing) and `characters/` (procedural bodies, animation, IK).
* `src/audio` — WebAudio synthesis: sound effects, crowd, music, formant-synthesis announcer.
* `src/ui` — bitmap-font HUD, call banners, menus (2D canvas overlay).
* `tools/` — production build, simulation harness (`node tools/simrun.mjs 50 1` plays 50 matches headless), film-seed finder
  (`node tools/filmscan.mjs`), and the browser drivers used for testing (`tools/drive.mjs`, `tools/shot.mjs`).
* `vendor/three` — a copy of three.js used only by the no-bundler fallback build if the package registry is unreachable.

## Unfinished / known limits

Honest list of what is not as good as it could be:

* **Audio was never listened to.** The machine this was built on has no audio output, so every sound, the music and the announcer
  voice were designed from acoustic knowledge and verified with levels, spectrograms, loudness measurements and a speech recogniser
  (the announcer's short lines are the least intelligible; they are deliberately robotic). Expect to want to adjust the mix.
  A 40 s recording of the live game measures -16.8 LUFS with a true peak of -1.5 dBFS (no clipping).
* **Frame rate was never measured on a GPU.** The build machine only has software WebGL (about 3-5 fps), so the 60 fps target
  rests on budgets, not measurements: about 300 draw calls and 0.5 M triangles per frame at `high`, ~1.5 ms of JavaScript per
  frame, instanced crowd, one planar reflection pass, half-resolution bloom. If frames run long for a few seconds the game lowers
  its render resolution on its own (`?fixedres=1` turns that off); `?q=medium` / `?q=low` trade looks for speed.
* **No remapping of keys**, no mouse/touch, no online play, no save of settings.
* Gamepad support (two pads, standard mapping) is tested with a mocked pad, not with real hardware.
* Players are chunky stylised figures: fixed cupped fingers, no cloth, no lip-sync; the crowd are boxes with heads.
* Framing is tuned for 16:9. At 4:3, square or portrait windows the whole game still works (HUD and menus scale) but the court is
  cropped and a dark strip shows below the near barrier.
* You cannot pause during an instant replay (about five seconds; Space/Enter skips it), and any key skips a quarter break.
* One arena. The four clubs share it (end zones and the crowd mix are painted in the colours of the two clubs playing).
* Overtime is one minute; after four overtimes the next basket wins, so a match always ends.
* Off-ball computer defense is simple man-to-man with a little help; on Legend it is hard to beat with a single trick but it
  does not run set plays.
