# RIM RIOT

**Two-on-two basketball on Pier 09, home of the Sunset Circuit.** A local Three.js arcade game for desktop Chrome. Breakwater Surge, Sol Valley Flare, Copper Fen Fang and North Mist Ghost each bring two players with different builds, speed, shooting, dunk power and defense.

## Run

From this directory with Node.js, npm and Python 3 installed, run

```sh
./build
./run --port 8000
```

Open [the game](http://127.0.0.1:8000/). The build fetches the locked Three.js and esbuild packages. The server only serves `dist`. Play requires WebGL2 and no network services.

## Get a game going

Press **Enter** twice to start Surge against Flare. Choose **2 Players** for local head-to-head. Each side has one human and one CPU teammate. Choose a menu item with up/down and Enter, click it, or use the D-pad and A. On the team screen A/D changes the left team, left/right changes the right team, and up/down cycles Easy, Arcade and Pro in solo play. Each gamepad steers its own team selection. In solo mode, Y on the pad cycles the CPU team.

| Action | Player 1 | Player 2 | Standard gamepad |
| --- | --- | --- | --- |
| Move | WASD | Arrow keys | Left stick or D-pad |
| Shoot, tip, block, jump for rebound | F | K | A |
| Pass or switch defender | G | L | X |
| Steal | H | Semicolon | B |
| Turbo | Space | Right Shift | RT or RB |
| Dunk | Space + F | Right Shift + K | RT + A |
| Alley-oop | Space + G | Right Shift + L | RT + X |
| Shove | Space + H | Right Shift + Semicolon | RT + B |
| Pause | Esc or P | Esc or P | Start |
| Mute | M | M | Back / Select |

The first connected pad controls P1 and the second controls P2. Both keyboard layouts remain live. Press a button on each pad so Chrome detects it. Skip a replay with Enter or gamepad A. You can also disable replays in the pause menu.

## What to try first

- Jump when the tip reaches its peak. P1 attacks right, P2 attacks left. Follow the yellow arrow by the ball handler's name. Control transfers to the player who receives the ball.
- Hold shoot, then release when the white marker hits green, about 0.38 seconds in. The readout gives timing, defensive pressure or distance, and the make chance before a block. A perfect open jumper inside 7.64 court units is automatic. Get close without turbo for a layup.
- When **TURBO DUNK** appears, hold turbo and shoot. Watch for the tomahawk, windmill, double clutch, 360, rim hanger, through-the-legs and reverse. The game varies the finish. For a lob, draw the defense, wait for the **LOB** marker on your teammate and press turbo + pass.
- The bar beneath your team shows the controlled player's turbo. Rest it when it turns red. Score three consecutive baskets for your team with the same player to get 23 seconds of fire, with extra range, shooting and turbo. Opponent baskets do not break the streak.
- Swat the shot on the way up. Touching a descending shot awards the basket. Get underneath a miss and jump to grab it early. Ball handlers have brief protection on the catch. A shove can knock the ball free, but a failed lunge leaves you exposed.

Four two-minute quarters, a 14-second shot clock and one-minute overtime periods until someone wins. The clock stops on made baskets, replays, breaks and violations. A shot released before the buzzer can still count. No fouls or free throws. Loose balls bounce back in at the boundary.

## Watch and test

- [Film mode](http://127.0.0.1:8000/?film=1) starts a CPU game on seed 205. It uses live play, the normal broadcast graphics and instant replays from recent simulation states. No recording or external media is loaded.
- [Seeded demo](http://127.0.0.1:8000/?demo=205) takes a numeric or text seed and runs through the final screen.
- `window.__hoops` exposes live `quarter`, `clock` in seconds, `score`, `phase` and `done`. `window.__hoops.sim(seed)` runs the same fixed-step CPU rules without rendering or affecting the active match. It returns `{ score, quarters, dunks, seconds }`. Periods include overtime. Seconds count playing time.
- `npm test` exercises rules and moves, checks the seeded match against the simulation API, then plays 50 complete matches.

## Construction and limits

The players are articulated meshes with two-bone inverse kinematics. All models, signs, display lettering, court markings, crowd, textures, effects, music, PA calls and sound effects are generated in code. The PA uses a small formant synthesizer, so expect a robotic voice. The shot model samples timing, range, stats, heat and defensive pressure, then animates the arc and any carom. The net reaction and rim shake are visual effects.

The game requests sound immediately. A fresh Chrome profile can block audible autoplay. For unattended recording, enable sound autoplay for the origin or launch Chrome with `--autoplay-policy=no-user-gesture-required`. In an ordinary tab a click or keypress unlocks audio.

The game targets 60 Hz. I tested in Chromium with software WebGL and synthetic gamepad input. I could not measure frame rate on the target RTX 4090 or check physical controllers and keyboard rollover here.
