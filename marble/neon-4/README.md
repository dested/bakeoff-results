# Cadence

An endless beat-locked bouncing marble game for desktop and mobile browsers, set across handcrafted architectural sky-viaducts of travertine stone, hinoki cedar, celadon ceramic, golden-hour sandstone, basalt & brass, rose alabaster, and kintsugi porcelain.

A lapis-and-gold marble bounces by itself on a steady 124 BPM beat. You only steer—with the mouse, one thumb on a phone, or the arrow/A–D keys—while the viaduct continuously rises out of the horizon mist ahead and falls away into the clouds behind you.

## Build & Run

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in Chrome (desktop or mobile viewport). Everything is bundled locally into `dist/` by `./build` (using `bun build`) and served offline by `./run` (Node's built-in `http` server)—no CDNs, remote fonts, or external assets.

### URL Parameters & Automation API

- `/?seed=<n>` — Plays the exact deterministic world generated from seed `<n>` (restarting replays the same seed).
- `/?film=1` — Autonomous 60-second showcase mode: starts immediately with sound and plays itself using the honest lookahead bot (uses showcase seed `7071` unless `&seed=<n>` is also passed).
- `window.__marble.solve(seed, bounces)` — Synchronously runs the headless simulation with the lookahead bot (using the exact same lateral speed and acceleration limits as a human player) and returns `{ survived, bounces, reason }`.

## Controls

- **Desktop:** Move the mouse left/right across the window (no clicking required; click anywhere or press a key to unlock browser audio if needed). `A`/`D` or `ArrowLeft`/`ArrowRight` also steer.
- **Phone / Touch:** Slide one thumb horizontally anywhere on screen (relative drag so your thumb never blocks the marble).
- **Restart:** Tap anywhere, click the replay button, or press `Space` / `Enter` / `R` (< 100 ms instant restart). Best score is saved locally in `localStorage`.

## What to Try First

1. **Just steer on the first bounce:** Open `/`—there is no menu or tutorial. Follow the inlaid Gold Resonance Medallions to build your streak; watch the marble's gold kintsugi bands glow brighter and listen as the Web Audio acoustic groove layers in kalimba echoes, wood-rim percussion, and warm sunlit chord pads.
2. **Watch `/?film=1` for 60 seconds with sound:** Journeys continuously across four sunlit architectural places—Travertine Viaduct (morning), Cedar & Bamboo Joinery (high noon), Celadon Kiln (afternoon), and Ochre Canyon Aqueduct (golden hour)—featuring crumbling terracotta slabs, Brass Resonator 2-beat sky-vaults over relief walls, sliding brass-rail bridges, glaze drift plates, sculpted archways, and swinging brass pendulums.
3. **Try a specific seed and chase a deep run:** Open `/?seed=42` on desktop or a narrow mobile portrait screen. Past the first four places, later sanctuaries continue introducing Basalt & Brass Observatory pistons and rotating turnstiles, Rose Alabaster cantilevered see-saw beams, Kintsugi blooming lotus tiles, scissor twin-bridges, tri-split citadels, and compound wind-pendulum gauntlets past 1,200+ bounces (10+ minutes).
4. **Test the bot solver:** In DevTools console, run `window.__marble.solve(42, 300)` or `bun scripts/verify_bot.ts` (verifies 200 seeds × 300 bounces and 10 seeds × 1,500 bounces).

## Architecture

- **`src/core/`** — Pure TypeScript deterministic physics (`FIXED_DT = BEAT_DURATION / 60`, exact integer sub-steps per beat with zero rhythm drift), constructive Golden-Spine endless generator (`generator.ts`) with full 3D parabolic flight-tube obstacle clearance checks, and an honest receding-horizon lookahead bot (`bot.ts`) reading only visible geometry and constrained by identical `STEER_MAX_SPEED` / `STEER_MAX_ACCEL` limits.
- **`src/render/`** — Zero-dependency WebGL2 linear-space PBR renderer with 10 procedural architectural material shaders, real-time 3×3 PCF directional shadow mapping, analytical contact shadow & beat-contracting brass aim ring, expanding surface impact ripples, curved-world horizon bend, biome-specific background monuments, and particle bursts.
- **`src/audio/synth.ts`** — Pure Web Audio procedural foley (material-specific stone, wood, ceramic, terracotta shatter, bronze singing-bowl, temple wind-chimes) and beat-synced generative music with algorithmic courtyard stereo reverb and dotted-eighth stereo delay.
- **`src/ui/hud.ts`** — Wordless ceramic-and-brass minimal HUD with score, streak pips, persisted best crown, audio toggle, and instant restart.

## What Is Unfinished

- **WebGPU backend:** The renderer targets WebGL2 (which runs reliably on both RTX 4090 desktop Chrome and mobile devices); a dedicated WebGPU compute/instancing backend was not built.
- **Instanced GPU batching:** Slabs, columns, and particles currently issue individual draw calls per visible object rather than hardware instanced buffers (`drawElementsInstanced`). On desktop GPUs this runs effortlessly at 120+ FPS, and on modern phones comfortably at 60 FPS, though instancing would further reduce CPU draw overhead on low-end mobile devices and software SwiftShader.
- **No haptic vibration or seed-sharing UI:** Mobile `navigator.vibrate` micro-pulses on bounce/medallion and an in-game seed picker UI were intentionally kept out to stay minimal and wordless (`/?seed=<n>` works via URL).
- **Audio verification on live hardware speakers:** All synthesis, mixing, and autoplay startup were verified programmatically in Chromium, but the music mix has not been auditioned on physical studio speakers or tuned with a human playtester in the loop.
- **Curved-world interaction with very late-game elevation:** Very long continuous elevation drops followed by high jumps stay strictly fair and readable, but a deeper camera lookahead tilt specifically for steep staircases could make elevation transitions feel even more dramatic.
