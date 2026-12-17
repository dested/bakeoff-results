# HYPERBALL — Configurable 3D Pinball Engine

**HYPERBALL** is a deterministic, JSON-configurable 3D pinball machine built with **React 19, TypeScript, Tailwind CSS v4, Three.js (WebGL2), HTML5 2D Canvas, and procedural Web Audio**. Every playfield, rule set, 3D ramp spline, bumper cluster, lighting palette, and procedural playfield illustration is generated live from a single validated JSON table schema.

## Features

- **Zero-Escape Deterministic Physics Engine (`src/engine/`)**:
  - Fixed-timestep `240 Hz` simulation with velocity-adaptive micro-substeps (max displacement `< 0.24 × ballRadius`), capsule-based watertight cabinet perimeter, tapered moving flipper kinematics with realistic cradling & aiming control, one-way shooter lane gate, and curvilinear 3D elevated ramp physics (weak shots roll realistically back down the incline; strong shots crest the apex and feed the inlanes).
  - Seeded Mulberry32 PRNG — identical seeds produce identical physics trajectories and exact identical scores (`0` escapes across 360+ stress-tested balls across all 3 tables).
- **Real Pinball Mechanics**:
  - Skill Shot plunge, Pop Bumper jet combos, active-face Slingshots, retracting 3D Drop Target Banks, Standup Target sequences, Top Rollover Lanes with **Flipper Lane Change**, Multiplier Ladder (`2X–10X`), high-speed Rotary Spinners, Kickout Lock Saucers, **3-Ball Multiball Overdrive** with Jackpots & Super Jackpots, Left Outlane Kickback, Ball Save, 2X Frenzy, and physical Table Nudge + Tilt Warnings.
- **3D WebGL2 PBR Cabinet + Procedural 2D Canvas Art (`src/render/`)**:
  - Procedural studio arcade environment map for glossy chrome steel ball reflections, `2×` high-resolution procedural 2D Canvas illustrated playfield artwork, live dynamic emissive insert lightmap feeding selective `UnrealBloomPass`, 3D translucent crossing ramps with chrome support stanchions, animated helical plunger spring, dynamic hit lights, sparks, shockwave rings, 4 camera modes (`Dynamic`, `Classic`, `Action`, `Overhead`), and an authentic `160×44` LED Dot-Matrix Display (`DmdCanvas`).
  - Automatic Canvas 2D fallback if WebGL2 is unavailable in headless environments.
- **100% Offline Procedural Web Audio (`src/audio/SoundEngine.ts`)**:
  - Zero external audio files — real-time synthesized flipper solenoid clacks, pop bumper thumps, rubber slingshots, spinner metallic ticks, coiled plunger spring twang, velocity-modulated rolling & ramp-resonance sound bed, arcade fanfares, and an adaptive theme-matched synth music loop that shifts into Overdrive during Multiball & Frenzy.
- **Configurable JSON Tables & Live Table Studio (`src/components/TableStudio.tsx`)**:
  - Ships with **3 completely distinct JSON tables**:
    1. **NEON OVERDRIVE** (`neon-overdrive.json`) — Cyber-Arcade synthwave table with criss-crossing 3D cyan/magenta ramps, triple jet bumpers, left lock scoop, and turbo orbit spinner.
    2. **CLOCKWORK CITADEL** (`clockwork-citadel.json`) — Art-Deco brushed brass & mahogany table with an **upper-left 3rd mini-flipper**, central Vault Lock saucer, twin drop banks, and gilded wireform ramps.
    3. **SOLAR ECLIPSE** (`solar-eclipse.json`) — Deep-space table with a **4-bumper diamond nebula**, twin opposing orbit spinners, center Eclipse Super-Ramp, and `S-O-L-A-R` standup targets.
  - Open **Table Studio (`E`)** to switch presets, click directly on the interactive 2D physics blueprint to drop new bumpers/posts/saucers live, edit/import/export table JSON with instant Zod validation, or click **Copy AI Prompt Template** to prompt new custom tables (see [TABLE_SCHEMA.md](TABLE_SCHEMA.md)).

## Running & Building

```bash
# Clean build (installs deps and bundles dist/ with all fonts local — zero runtime network calls)
./build

# Serve offline on any port
./run --port 3000
```

Open `http://127.0.0.1:3000/` to play, or `http://127.0.0.1:3000/?film=1` for the unattended 60-second skilled-AI showcase with sound.

## Controls

| Input | Action |
|---|---|
| `A` / `Left Shift` / `←` | Left Flipper(s) + Left Lane Change |
| `D` / `Right Shift` / `→` | Right Flipper(s) + Right Lane Change |
| `Space` / `↓` / `Enter` (hold & release) | Pull & Release Spring Plunger |
| `Z` / `X` / `W` (or `↑`) | Table Nudge (3 nudges = Tilt!) |
| `C` | Cycle Camera (`Dynamic` / `Classic` / `Action` / `Overhead`) |
| `E` | Open / Close **Table Studio** (JSON Editor + 2D Blueprint) |
| `P` | Toggle Skilled AI Auto-Play |
| `M` | Mute / Unmute Audio |
| `R` | Start New Game |

## What to Try First

1. **Launch a Skill Shot**: Hold `Space` until ~80–90% tension on the shooter gauge and release to send the chrome ball around the top arch into the flashing `A / B / C` lane.
2. **Trigger 3-Ball Multiball**: Shoot the glowing **LOCK** scoop twice to erupt into 3-ball Multiball with flashing cabinet lights, Overdrive synth music, and lit Ramp Jackpots!
3. **Switch Tables & Edit JSON Live**: Press `E` to open **Table Studio**, try **Clockwork Citadel**'s upper-left 3rd mini-flipper or **Solar Eclipse**'s 4-bumper nebula, click **Place Bumper** on the 2D blueprint to add a bumper mid-session, or edit the JSON directly and click **Apply JSON & Rebuild 3D Table**.

## Testing API (`window.__pinball`)

Exposed globally on `window.__pinball`:

- `window.__pinball.newGame(seed)` — Resets the live game deterministically with `seed` and returns `{ seed, score, ball, ballsRemaining, tableId }`.
- `window.__pinball.play(seed, balls)` — Runs a complete deterministic headless game as fast as possible with flapping flippers and returns `{ score, drained, escaped, seconds }`. Same seed always produces the exact same score, and `escaped` is `0`.
- Additional helpers: `getState()`, `getTables()`, `getTableConfig()`, `loadTable(idOrConfig)`, `setFlipper(side, pressed)`, `launch(power)`, `nudge(dir)`, `setAI(enabled)`, `step(seconds)`.

Run the CLI physics stress suite (120 games / 360 balls across all 3 tables):

```bash
bun run test:physics
```

## What Is Unfinished / Known Limitations

- **Visual Table Editor Scope**: Clicking the 2D blueprint currently supports placing bumpers, posts, and saucers directly; dragging existing splines/walls or editing 3D ramp control points is done via the live JSON editor tab rather than mouse drag handles.
- **Persistent High Score Table**: High scores track per-session (and custom tables save to `localStorage`), but there is no multi-slot arcade 3-initial leaderboard persisted across reloads.
- **Hardware Graphics vs. Software WebGL**: The Three.js PBR + `UnrealBloomPass` pipeline is tuned for hardware WebGL2 (60–120 FPS on desktop GPUs such as RTX 4090); in software-rendered headless environments (SwiftShader), frame rate is lower (though headless `window.__pinball.play()` runs at ~500× real-time regardless of GPU).
- **Audio Synthesis Depth**: All mechanical foley, chimes, and adaptive background tracks are synthesized procedurally via Web Audio without recorded voice callouts or sampled studio recordings.
