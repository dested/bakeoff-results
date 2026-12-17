# RIMSHOCK '96 — Two on Two, Over the Rim

**RIMSHOCK '96** is a 100% original 1990s-inspired 2-on-2 arcade basketball game built in **Three.js**, **TypeScript**, and the **Web Audio API**. All teams, players, courts, portraits, 3D rigs, animations, particles, sound effects, music, and stadium PA announcer voice lines are created completely in code with zero downloaded assets or external runtime dependencies.

## Build & Run

```bash
./build
./run --port 3000
```

Then open `http://127.0.0.1:3000/` in desktop Chrome.

### Automated Modes & Scripting API

- **`http://127.0.0.1:<n>/?film=1`** — Auto-starts a curated deterministic real-engine match immediately at tip-off with procedural audio, dynamic camera, slow-mo instant replays, dunks, alley-oops, 3-pointers, and ON FIRE mode running live.
- **`http://127.0.0.1:<n>/?demo=<seed>`** — Plays a deterministic CPU-vs-CPU match from tip-off through regulation (and overtime if tied) to the final buzzer.
- **`window.__hoops`** — Exposes live match state (`quarter`, `clock`, `score`, `phase`, `done`) plus `window.__hoops.sim(seed)` which synchronously runs a full headless match without rendering and returns `{ score, quarters, dunks, seconds }`.

## Controls

Gamepads (Xbox / PlayStation / standard Gamepad API) are hot-plug ready for 1 or 2 players.

| Action | Player 1 (Keyboard) | Player 2 (Shared Keyboard) | Gamepad |
|---|---|---|---|
| Move | `W A S D` *(Arrows also work in 1P)* | `Arrow Keys` | Left Stick / D-Pad |
| Shoot / Dunk / Layup / Block / Rebound | `F` *(or `Space` / `V`)* | `,` *(or `Numpad 1` / `J`)* | `A` or `X` |
| Pass / Steal | `G` *(or `B`)* | `.` *(or `Numpad 2` / `K`)* | `B` |
| Alley-Oop (Offense) / Shove (Defense) | `H` *(or `N`)* | `/` *(or `Numpad 3` / `L`)* | `Y` |
| Turbo | `Left Shift` *(or `E`)* | `Right Shift` *(or `Numpad 0` / `O`)* | `LB` / `RB` / `LT` / `RT` |
| Pause / Mute | `Esc` or `P` / `M` | `Esc` or `P` / `M` | `Start` |

### Tips on the Mechanics
- **Jump Shot Release:** Hold Shoot to rise into your jumper and release inside the green zone on the floating meter for a **PERFECT** release. A quick tap (`< 125ms`) executes a **Pump Fake**. Every shot displays a feedback pill explaining timing, defender contest, and percentage so you always know why it went in or missed.
- **8 Distinct Dunks & Layups:** Drive into the lane with Turbo or momentum and press Shoot to launch one of 8 animated dunks (*Sky Tomahawk*, *Thunder Two-Hand*, *Double-Clutch Reverse*, *360 Windmill*, *Eastbay Between-the-Legs*, *Free-Throw Meteor*, *720 Vortex Spin*, and *Rimbreaker Slam*). Heavy traffic with low turbo or low dunk rating transitions into a glass layup.
- **Alley-Oop:** When your teammate cuts toward the paint, press `H` / `/` / `Y` to throw a high lob above the rim for a mid-air catch-and-slam. You can also call for an alley-oop while off-ball near the rim!
- **No Fouls — Shove:** Press `H` / `/` / `Y` on defense to body-check opponents across the hardwood and jar the ball loose (scaled by **PWR** vs **PWR**).
- **Goaltending & Shot Clock:** Blocking a rising shot triggers a clean rejection; swatting a shot on its downward arc toward the rim calls **Goaltending** and awards the points. Every possession has a live 24-second shot clock displayed on the HUD and on 3D clocks above both backboards.
- **Catching Fire:** Make 2 straight baskets to start **HEATING UP**, and 3 straight to ignite **ON FIRE!!** — unlocking blazing flaming basketball visuals, flaming shoes, infinite turbo, and boosted shooting/dunking until the opponent scores.

## What to Try First

1. **Launch a 1P Arcade match** as **Metro Volts** (`#7 Dante "Spark" Cole` + `#55 Braxton "Titan" Thorne`) against **Neon Phantoms** on **All-Star** difficulty.
2. **Drive with Turbo from the free-throw line** (`Shift + F`) with Dante or Jules to trigger a *Free-Throw Meteor* or *360 Windmill* and watch the slow-mo low-angle **Instant Replay**.
3. **Throw an Alley-Oop** (`H`) as your big man cuts into the key, then body-check the ball-handler (`H` on defense) with **Braxton** or **Vex "Sledge" Korin** (`PWR 10`) to send smaller guards flying.
4. **Hit 3 buckets in a row** with **Zeke "Laser" Mercer** or **Sora "Glitch" Takahashi** (`3PT 10`) to ignite **ON FIRE** and launch deep flaming threes.
5. **Grab a friend for 2P Versus** on one keyboard (or two gamepads) and hit **Instant Rematch** at the final buzzer.

## Original League & Rosters (4 Teams, 12 Players)

Pick any franchise and swap any 2 of its 3 players in **Team & Duo Select**:

- **Metro Volts** (Electric Cyan / Navy): `#7 Dante "Spark" Cole` (6'3" high-flyer), `#55 Braxton "Titan" Thorne` (6'11" rim fortress), `#14 Zeke "Laser" Mercer` (6'1" deep sniper).
- **Solar Flares** (Blazing Orange / Crimson): `#9 Rico "Inferno" Vega` (6'6" scoring wing), `#18 Kendra "Nova" Blaze` (6'2" blitz playmaker), `#88 Goliath "Magma" Cruz` (6'10" paint bulldozer).
- **Iron Jackals** (Acid Lime / Gunmetal): `#42 Vex "Sledge" Korin` (6'9" wrecking ball), `#5 Tasha "Viper" Sterling` (6'0" ball hawk), `#77 Omar "Anvil" Briggs` (6'11" sky blocker).
- **Neon Phantoms** (Hyper Magenta / Violet): `#19 Jules "Mirage" Fontaine` (6'7" air acrobat), `#3 Sora "Glitch" Takahashi` (5'11" turbo wizard), `#64 Hector "Specter" Reyes` (6'8" stretch bruiser).

## What Is Unfinished / Known Limitations

- **Voice Synthesis Clarity:** The PA announcer calls (*"BOOM!"*, *"ON FIRE!"*, *"REJECTED!"*, *"ALLEY-OOP!"*, etc.) are synthesized at runtime via a lightweight multi-formant Web Audio vocal-tract synthesizer with zero pre-recorded audio samples. They deliver punchy retro arcade character, though they sound distinctly synthesized rather than studio-recorded human speech.
- **Court Boundaries:** To keep 2-on-2 arcade flow brisk and prevent dead-ball stalls, loose balls bounce off soft sideline/baseline walls rather than triggering out-of-bounds throw-in whistles (shot clock violations, made baskets, and quarter starts use baseline inbounds).
- **No Tournament Ladder / Save Persistence:** Matches are standalone single-game showdowns with instant rematches; there is no persistent multi-round championship bracket or localStorage career record tracker.
- **2P Shared Keyboard Ghosting:** On some inexpensive laptop keyboards, simultaneous 4-key chords across both sides can hit hardware key-rollover limits; plugging in one or two USB/Bluetooth gamepads completely eliminates rollover limits.
- **No Rim-Shatter Glass Physics:** The *Rimbreaker Slam* violently bends the breakaway rim and erupts with sparks and shockwaves, but the tempered glass backboard stays intact rather than shattering into physics shards.
