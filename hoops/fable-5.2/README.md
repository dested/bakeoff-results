# RIM RIOT

Two on two, over the rim. An original arcade basketball game in three.js: no fouls, shoving allowed,
eight kinds of dunk, alley-oops, and players who catch fire. The league (**The Riot Circuit**), its six
teams, twelve players, the arena, the sponsors on the boards, the music and the announcer's lines are all
invented for this game. Every model, texture, animation, font and sound is generated in code — there are
no downloaded assets.

## Run it

```
./build                # bundles src/ into dist/ (esbuild from npm; three.js r170 is vendored in vendor/)
./run --port 8080      # serves dist/ at http://127.0.0.1:8080/ until stopped
```

No network is needed after the build. Desktop Chrome, WebGL2.

| URL | What it does |
|---|---|
| `/` | Title → menu. An attract match plays behind the menus. |
| `/?demo=<seed>` | Computer against computer, tip-off to the final buzzer. The seed picks the teams and the whole game. |
| `/?film=1` | The 60-second film: title card, versus splash, then a real match played by the "showtime" computer players. Starts by itself, with sound. |
| `/?demo=<seed>&speed=8` | Same demo, fast-forwarded (debug aid, sound effects muted). `&qlen=20` shortens the quarters. |

`window.__hoops` exposes `quarter`, `clock`, `score` (two numbers), `phase`, `done`, and
`window.__hoops.sim(seed)` plays a whole match with no drawing and returns
`{ score, quarters, dunks, seconds }` (plus a box score). `node tools/simbatch.mjs 50` runs fifty of them
from the command line and prints averages (about 64 points a team in eight minutes, 52% shooting, 16 dunks a
game); `node tools/fuzz.mjs` plays matches with random button-mashing "humans" and checks they all finish.
An in-page `?demo=3` match ends 58–63, the same as `__hoops.sim(3)`.

## What to try first

1. **1 PLAYER**, pick the Ember Heights Furnace (Rico "Updraft" Vantoro has DUNK 10), difficulty PRO.
2. Hold **turbo** and run at the rim, then press **shoot** from around the free-throw line: he takes off.
   From further out with a 9–10 dunker you get the big ones (360, tweener, front flip, rocket).
3. Stand outside the arc, **hold shoot to jump and let go at the top**. The meter next to your player shows
   the sweet spot, and a tag tells you what you did and what the chance was: `PERFECT 51%`, `LATE`,
   `SMOTHERED 14%`. A miss says why: `EARLY RELEASE`, `SMOTHERED`, `TOO DEEP`, `OFF THE IRON`.
4. Hit three shots in a row with one player without the other team scoring: **ABLAZE** — unlimited turbo and
   a hot hand until the other team scores (or after four more makes).
5. With your team-mate near the rim, **turbo + pass** throws the alley-oop. Off the ball, **turbo + shoot**
   near the rim calls for the lob yourself.
6. On defence: **pass = steal**, **shove** knocks people over (the ball comes loose), **shoot = jump** to
   block or rebound. Touch a shot on its way down over the rim and it is goaltending: the basket counts.

## Controls

| | Move | Shoot / jump / block | Pass / steal | Shove | Turbo |
|---|---|---|---|---|---|
| One player | WASD or arrows | J (or F, `,`) | K (or G, `.`) | L (or H, `/`) | Space / Shift |
| Two players — P1 | WASD | F | G | H | Space or Left Shift |
| Two players — P2 | Arrows | `,` (Numpad 1) | `.` (Numpad 2) | `/` (Numpad 3) | M, Right Shift (Numpad 0) |
| Gamepad | Stick / d-pad | X or B | A | Y | Any shoulder / trigger |

Enter / Esc / P / Start pauses. With one gamepad in a two-player game the pad is player 2 and player 1 keeps
the keyboard; with two pads each player gets one. Menus work with either layout, a pad, or the mouse.

Moves: turbo + shoot near the rim = dunk, shoot near the rim without turbo = lay-up, shoot anywhere else =
jump shot (release at the apex), pass in mid-air = jump pass, turbo + pass on defence = shove.
Off the ball with a computer team-mate holding it: pass = "give it to me", shoot = "shoot it".

## What is in it

- **A full match.** Four two-minute quarters, jump ball, 24-second shot clock, goaltending, quarter and
  half-time cards with a line score and box score, one-minute overtimes for as long as it stays level
  (the fourth overtime is next-basket-wins), and a final screen with MVP and rematch.
- **Modes.** 1 player with a computer team-mate against the computer (Rookie / Pro / Legend), 2 players
  versus (each with a computer team-mate), 2 players co-op on the same team, and watch.
- **Six teams, twelve players.** Speed, three-point, dunk, steal, block and power stats change top speed,
  shot percentages, which dunks a player can do and from how far, steal and block odds, who wins a shove
  and who gets up for the tip. Heights run from 1.73 m to 2.27 m with different builds, hair and gear.
- **Eight dunks** — tomahawk, two-hand jam, windmill, reverse, 360, tweener, front flip, rocket — plus the
  alley-oop. Dunks through traffic can be bricked or stuffed, and a defender who jumps under one can end up
  on the poster.
- **The show.** Thousands of instanced spectators who get louder and jump with the game, camera flashes,
  a hanging scoreboard, reflective hardwood, a broadcast camera that pushes in on big dunks, hit-stop and
  slow motion, slow-motion replays of the best dunks from three angles, a synthesized crowd, music,
  effects and a formant-synth announcer whose lines also slam onto the screen.
- **The computer** uses the same stick-and-three-buttons input a person does. It drives, kicks out, takes
  open threes, throws lobs, helps at the rim, swipes, shoves now and then, mistimes releases and gets
  beaten. The simulation is deterministic at 120 Hz, separate from drawing, so a seed always plays the same
  match and input is read in the frame it is used.

## Layout

```
src/sim/      rules, physics, moves, AI — no DOM or three.js (game.js, ai.js, teams.js, constants.js)
src/render/   arena, player rigs + animation, effects, cameras, post-processing
src/audio/    WebAudio synthesis: effects, crowd, music sequencer, announcer voice
src/ui/       HUD, menus, the display typeface
src/main.js   game flow and frame loop;  src/director.js  turns game events into the show
tools/   simbatch.mjs (batch simulator), fuzz.mjs (random-input matches), filmseed.mjs (picked the film's seed)
dev/     test pages for each module (serve the project root: node scripts/serve.mjs --port 8090 --root . ,
         then e.g. /dev/rig.html?lineup=1 or /dev/ui.html?screen=final);  docs/SPEC.md  internal module contracts
```

## What is unfinished or rough — honestly

- **Never run on the target GPU.** The work machine's headless browser could only render this reliably with
  a software rasteriser, so the frame rate on a real GPU was not measured. What was measured: about 360 draw
  calls and 1.2 million triangles per frame across all passes (main view, floor reflection, shadow map), 39
  shader programs. That should hold 60 fps on an RTX 4090 with a lot of room, but it is an expectation, not
  a measurement. As a safety net the game lowers its render resolution in steps (to about 60%) if the frame
  rate stays under 50 for two seconds, and puts it back for good if a step did not help (for instance on a
  30 Hz display); `?noadapt=1` turns that off. The first frame compiles all shaders and
  may hitch for a moment.
- **Everything was checked through slow software-rendered captures** stepped by a virtual clock (contact
  sheets of frames), never as live motion at 60 fps. Flow, rules, calls, replays, menus and a scripted
  one-player session were verified that way; the smoothness of animation in motion was not.
- **Not play-tested by people.** The game was balanced with batch simulations and scripted input, not hands
  on a keyboard. Difficulty levels, steal/block odds and the feel of the shot timing are tuned by reasoning
  and numbers. Gamepad support follows the standard mapping but was not tried on real hardware.
- **Sound was verified numerically, not by ear** (levels, spectra, envelopes). The announcer is a formant
  synthesiser: robotic by nature, and some lines are easier to understand than others — that is why every
  call is also printed on screen.
- Work was cut short by an outage in the middle of the session, so several polish passes did not happen:
  animation blending in some transitions (catching a pass on the run, getting up from a fall), the look of
  some dunk variants, inbound passes that occasionally look stiff, and AI spacing that can bunch up near
  the rim.
- There is no out of bounds: invisible walls keep the ball in play (deliberate, arcade style), and no
  backcourt or travelling rules. Team-mate switching is not available; in one-player you control one
  player for the whole game.
- Replays show only dunks, are skipped when they would collide with the clock running, and can be skipped
  with any button.
- `?film=1` is one real match, not a staged sequence: Furnace v Comets with the "showtime" computer players
  and seed 871, chosen with `tools/filmseed.mjs` because its first minute has the most going on (two poster
  dunks, a block, an alley-oop that sets a player ablaze, a shove, a dunk on fire). In the film only the
  biggest dunks get a replay so more of the match fits. If the machine loads slowly the last dunk may fall
  just outside the minute.
- Sound starts by itself only if the browser allows audio without a click. The game creates its audio
  context at load and keeps retrying; in a normal Chrome window the first key press or click starts it.
