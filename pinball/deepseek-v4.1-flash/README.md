# Neon Arcade Pinball

A polished, fully playable neon-arcade pinball game built with **React 19 + TypeScript + Canvas 2D**, styled with Tailwind CSS and custom CSS. It ships with three handcrafted tables, a predictive AI demo player, procedurally synthesized music and sound effects, a JSON-based **Table Lab** for designing new tables (with a ready-to-paste AI prompt), and a deterministic scripting API exposed on `window.__pinball`.

---

## Quick start

```bash
./build                # installs deps if needed, type-checks and builds dist/
./run                  # serves dist/ at http://127.0.0.1:8080/
./run --port 8791      # or pick a port
```

- `./build` runs `npm install` (only when `node_modules` is missing) and `npm run build` (`tsc --noEmit && vite build`).
- `./run` serves the built `dist/` folder with `serve.mjs` (plain Node, no framework) and requires `./build` to have been run first.
- For development with hot reload: `npm run dev` (Vite).

### URLs

| URL | What you get |
| --- | --- |
| `/` | The game (Neon Nights by default) |
| `/?table=atlantis-deep` | Start on a specific built-in table (`neon-nights`, `atlantis-deep`, `solar-flare`) or a saved custom table id |
| `/?film=1` | Film mode: 1920×1080, self-starting, audio-enabled AI demo |
| `/?film=1&table=solar-flare&balls=3&seed=7` | Film mode with table / ball-count (1–9) / seed overrides |

---

## What's in the box

- **Three built-in tables** (each with its own art, palette, music, physics tuning and toys):
  - **Neon Nights** — synthwave sunset, wormhole saucer, split left/right drop banks, trident standups.
  - **Atlantis Deep** — deep-sea abyss, maelstrom saucer, A-T-L lanes, reef drop bank, tide spinners.
  - **Solar Flare** — four-bumper diamond, corona saucer, three-bumper ring, high-gravity layout.
- **Real-time Canvas 2D rendering** of a fixed logical 600×1000 playfield: glowing walls, animated bumpers/slingshots, lit lanes, dropping targets, spinning spinners, saucer holds, particles, floating score callouts, and per-table procedural background art.
- **Predictive AI player** (`SkilledAI`) that actually plays the same simulation through the flipper controls: it predicts ball trajectories to decide flips, times launches, and works with any custom table. Toggle it in normal mode, or let it run the show in film mode.
- **Procedural Web Audio** (`GameAudio`): synthesized SFX per event type (bumpers, slingshots, flippers, targets, spinners, saucers, jackpots, drains, combo, game over) and a generated background music loop whose tempo/key/mode follow each table's `theme.music`. No external audio assets.
- **Table Lab**: inspect/edit table JSON, validate, apply & play instantly, save custom tables to `localStorage`, import/export `.json`, and copy a complete AI prompt that turns any LLM into a table designer.
- **Film mode**: a 1920×1080 recording layout with live score/telemetry panels, a live event feed, table feature status, AI badges, a launch-safe auto-starting demo, and automatic restarts if a game ends early.
- **Deterministic API** (`window.__pinball`): `newGame(seed)`, `play(seed, balls)`, `getState()`, `getTable()`, `setTable(id)`, `listTables()`, `getAudioState()`.
- **Persistence**: custom tables and per-table high scores are stored in `localStorage`.
- **Responsive layout**: 3-column arcade layout on desktop; below 1180px the table drops to the top and side panels stack below with scrolling; narrow screens wrap the top bar cleanly.

---

## Controls

| Input | Action |
| --- | --- |
| `A` / `←` | Left flipper |
| `L` / `→` / `/` | Right flipper |
| `Space` | Launch ball / start next ball / play again at game over |
| `N` | New game |
| `M` | Mute / unmute |
| `P` | Toggle AI demo (normal mode) |
| `Esc` | Close Table Lab |
| `Ctrl`/`Cmd` + `Enter` | Apply JSON in Table Lab |
| Click / tap left half of table | Left flipper (tapping when the ball is ready also launches) |
| Click / tap right half of table | Right flipper |
| Top bar | Table tabs, AI toggle, Sound toggle, Table Lab, New Game |

Human inputs are ignored while the AI is playing, and keyboard shortcuts are ignored while typing in the Table Lab.

---

## How the game plays

- **Balls**: 3 per game in normal mode, 5 per game in film mode (`?film=1&balls=N` overrides 1–9). The ball launches from the shooter lane up the right side and loops over the top.
- **Combo & multiplier**: every scoring hit adds 1 to the combo and refreshes a 3.2 s combo timer. Multiplier = `1 + floor(combo / 4)`, capped at **×9**. When the timer expires (or a ball drains) the combo and multiplier reset.
- **Bonus pot**: starts at ×1, and increases by 1 for each drop-target bank completed and each "all lanes lit" completion. At the end of each ball the pot is paid as `bonus × 1,000` points (`END-OF-BALL BONUS` in the feed).
- **Drop target banks**: targets with the same `bank` form a bank. Dropping the whole bank pays **1,500 × multiplier**, adds +1 to the bonus pot, and the bank resets shortly after.
- **Rollover lanes**: crossing a lit-able lane lights it. Lighting all lanes pays **3,000 × multiplier**, adds +1 to the bonus pot, and resets the lanes after a short delay.
- **Saucers**: capture the ball, hold it for `hold` seconds, then eject it at `ejectAngle`/`ejectSpeed` and award `points` (plus `jackpot` every `jackpotEvery` captures).
- **Other toys**: pop bumpers (configurable `kick`/`points`), slingshots above the flippers, standup targets, spinners (points per pass, alternating), rubber posts, and extra polyline walls.
- **Stuck-ball protection**: if the ball somehow stops moving for `ballSearchDelay` seconds it is nudged / re-served so a ball can never hang forever.
- **Drain vs escape**: the cabinet is closed; every ball that leaves play resolves as a drain through the flipper gap. The engine counts `escaped` balls separately, and the built-in tables are tested to always report `escaped: 0`.

---

## Film mode (`?film=1`)

Film mode is a dedicated 1920×1080 demo layout made for recording a 60-second clip of the AI playing the real game:

- Starts immediately: the page picks the table (default `neon-nights`, or `?table=<id>`), starts a 5-ball game (or `?balls=1..9`) with seed `1` (or `?seed=<value>`), and hands control to the AI.
- Layout: left panel with title/tagline, large score, ball pips, multiplier and bonus pot, time/best combo/high score, and a "Table brief"; center 3:5 canvas with a "Live · AI demo" badge; right panel with a live scoring feed, table feature status (bumpers, lanes, drop banks, standups, spinners, saucer progress), and a "Real-time AI demo" card; a small watermark in the bottom-right corner.
- Sound is enabled on load and the music loop is started as soon as the browser's autoplay policy allows it, and again on the first pointer/key gesture if the tab is still locked. For unattended recording, launch Chrome with `--autoplay-policy=no-user-gesture-required` so the audio context can be `running` from the first frame.
- If the game ends before you finish recording, the overlay shows "Next game starting" for 2.8 s and a fresh game starts automatically with a derived seed (`<seed>-1`, `<seed>-2`, …). With the defaults (5 balls, seed 1) the AI typically plays well past 60 seconds on the first game, so no cut occurs mid-clip.
- The simulation is driven off wall-clock time (with bounded catch-up), so the score/state stay in real time even if the renderer drops frames on a slow or software-rendered machine. On software-rendered headless Chrome the film runs at ~35–45 fps; with a GPU it is 60 fps.
- `?film=1` also accepts the other URL params above; `?film=1` ignores keyboard/pointer flipper input from humans (the AI owns the flippers).

---

## Table format

Tables are plain JSON. The playfield is a fixed **600 × 1000** logical space with a fixed cabinet (outer shell, shooter lane on the right at x≈522–576, flippers with pivots at (164, 878) and (372, 878), drain below y≈972). Table JSON only adds *elements* inside the playfield; the cabinet, flippers and launch are always present.

Top-level shape:

```jsonc
{
  "schema": 1,
  "id": "my-table",                 // unique kebab-case id; must not collide with built-ins
  "name": "My Table",
  "tagline": "One punchy line",
  "description": "What makes this table special.",
  "theme": {
    "art": "synthwave",             // "synthwave" | "abyss" | "solar" | "custom"
    "emblem": "star",
    "music": { "bpm": 108, "root": 33, "mode": "minor" },   // optional
    "colors": {                      // 16 palette colors; hex/rgb/hsl accepted
      "bgTop": "#090516", "bgBottom": "#1a0a2e", "surface": "#150b2e", "surfaceAlt": "#24104a",
      "primary": "#ff2bd6", "secondary": "#21e6ff", "accent": "#ffe45c", "danger": "#ff4d6d",
      "wall": "#7cf7ff", "wallGlow": "#38c8ff", "text": "#f7f1ff", "muted": "#a695c9",
      "panel": "#0d0820", "panelBorder": "#3b2268", "ball": "#e9eefb"
    }
  },
  "physics": {                      // optional partial overrides of DEFAULT_PHYSICS
    "gravity": 1500, "drag": 0.16, "maxSpeed": 3000, "launchSpeed": 2740, "launchJitter": 38
    // ... plus ballRadius, wallBounce, bumperBounce, slingBounce, flipperBounce,
    // flipperUpSpeed, flipperDownSpeed, nextBallDelay, ballSearchDelay
  },
  "elements": [ /* see element types below */ ]
}
```

Element types (all coordinates in the 600×1000 playfield; `color` is one of `primary`, `secondary`, `accent`, `danger`, `white`, `wall`):

| Type | Key fields | Notes |
| --- | --- | --- |
| `bumper` | `x, y, r(14–42), label, color, points, kick(100–1400)` | Pop bumper. |
| `post` | `x, y, r(4–16), color, bounce(0–1.2)` | Small rubber post. |
| `slingshot` | `face: [[x,y],[x,y]], back: [x,y], kick, points, color` | Kicker above a flipper; copy the template shapes. |
| `dropTarget` | `x, y, angle, length, thickness, bank, label, points, color` | Drops when hit; same `bank` completes for 1,500. |
| `standup` | `x, y, angle, length, thickness, label, points, color` | Always-on target. |
| `spinner` | `x, y, angle, width, label, points, color` | Pays when the ball crosses its gate. |
| `lane` | `x, y, r, label, color, points` | Rollover lane; three at x=206/268/330, y=142 light all lanes. |
| `saucer` | `id, x, y, r, hold, points, ejectAngle, ejectSpeed, jackpotEvery, jackpot, label, color` | Captures, holds, then ejects. Set `jackpotEvery` (e.g. 2–4) to pay `jackpot` every Nth capture; omit it (or 0) for no jackpot. |
| `wall` | `id, points: [[x,y],...], color, style("neon"|"rubber"|"metal"), thickness, bounce` | Extra polyline wall/rubber (2–8 points recommended, up to 64 accepted). |

`src/game/normalize.ts` is forgiving: missing fields fall back to safe defaults (clamped numeric ranges, default physics, theme colors validated as hex/rgb/hsl), unknown element types are dropped, per-type element counts are capped, a table without any bumper/dropTarget/standup is rejected, element ids are slugified and the table id is normalized, and `physics` overrides are clamped to sane ranges. For the full, opinionated authoring guide (safe zones, recommended ranges, classic layouts), open **Table Lab → Copy AI prompt**: the prompt embeds the entire schema, element reference, safety zones, scoring guidance and the current table JSON as a template.

---

## Table Lab

Open **Table Lab** from the top bar. The modal has two panes:

- **Left — Editor**: JSON textarea for the selected table (starts with the current table), plus a **Library** selector listing built-in and custom tables.
- **Right — Actions & reference**:
  - **Copy AI prompt** — copies a complete, self-contained prompt (schema + element reference + safe zones + design rules + current table as a template) to the clipboard, ready to paste into an LLM. Ask the model for a new table JSON, paste it back, validate and play.
  - **Format** — pretty-print and clean the JSON.
  - **Reset** — restore the library version of the loaded table.
  - **Import** — load a `.json` file into the editor.
  - **Download** — save the current editor JSON as `<id>.json` (works for built-ins too).
  - **Validate** — run the same normalizer the game uses, showing errors (invalid JSON, built-in id collision, no scoring elements) or notes about defaults/dropped elements.
  - **Apply & Play** — validate, switch to the table, and start a game immediately (custom tables are added as a new tab; built-ins are not overwritten, so give new tables a new id).
  - **Save to My Tables** — store a custom table in `localStorage` (persists across reloads, appears as a top-bar tab).
  - **Delete custom table** — two-click confirm; built-ins cannot be deleted. Deleting the active custom table falls back to Neon Nights.

Built-in ids (`neon-nights`, `atlantis-deep`, `solar-flare`) are reserved: JSON with one of those ids is rejected with a clear message, so built-ins stay pristine.

Custom tables are stored under `localStorage["neon-arcade:custom-tables:v1"]`; high scores live under `localStorage["neon-arcade:high-scores:v1"]`.

---

## `window.__pinball` API

Once the app has mounted (`window.__pinball.ready === true`):

```ts
interface PinballAPI {
  version: string;                                 // "1.0.0"
  ready: boolean;
  newGame(seed?: Seed): NewGameResult;             // start/reset the visible game with a deterministic seed
  play(seed?: Seed, balls?: number): PlayResult;   // fast-forward a full game on an isolated engine
  getState(): GameSnapshot | null;                 // snapshot of the visible game
  getTable(): TableConfig;                         // deep copy of the active table
  setTable(id: string): boolean;                   // switch active table by id (built-in or saved custom)
  listTables(): Array<{ id: string; name: string; builtIn: boolean }>;
  getAudioState(): { context: string; playing: boolean; enabled: boolean };
}
```

`Seed` is a `number` or `string`. `PlayResult` is `{ score, drained, escaped, balls, seed, tableId, maxCombo, gameSeconds, seconds }`, where `seconds` is the wall-clock time the headless simulation took, `gameSeconds` is the simulated table time and `drained` equals the number of balls played (`balls`, clamped to 1–12; `escaped` is always `0`). `play()` drives the flippers with a simple deterministic seeded flap policy (not the real-time `SkilledAI`), stepping the real engine at its fixed 1/360 s step with events disabled, so it is fast and repeatable. `newGame(seed)` returns `{ tableId, seed, balls, ball, score, phase }`.

Examples (from DevTools or Playwright):

```js
await page.waitForFunction(() => window.__pinball?.ready);

// Deterministic visible game
__pinball.newGame(1234);

// Fast deterministic simulation: same seed + table + balls -> same result
const a = __pinball.play(7, 3);
const b = __pinball.play(7, 3);        // a.score === b.score, a.drained === b.drained === 3

// Switch tables (same tick as the next call is fine)
__pinball.setTable('atlantis-deep');
__pinball.play('hello', 5);

// Inspect state / table / audio
__pinball.getState();      // { score, ballNumber, ballsTotal, drained, escaped, phase, gameOver, time, seed, tableId, ... }
__pinball.getTable();      // full TableConfig copy
__pinball.listTables();
__pinball.getAudioState(); // { context: 'running' | 'suspended' | ..., playing, enabled }
```

Determinism notes:

- The simulation is fully seeded (a small PRNG drives launch jitter, ball search and AI decisions) and runs at a fixed 1/360 s step, so `play(seed, balls)` is reproducible: identical seed + table + ball count yields identical scores and drain counts.
- `play()` runs on its own private engine and never touches the visible game, the high-score table, audio, or the feed.
- `newGame(seed)` seeds the visible game the same way, so AI/demo runs can be replayed deterministically.
- Determinism holds across runs on the same JavaScript engine. Across *different* JS engines (e.g. Chrome V8 vs Bun/JavaScriptCore) tiny differences in `Math.sin`/`Math.cos` rounding can slowly diverge a chaotic pinball trajectory over tens of seconds; that is a property of floating-point math, not of the game rules. Cross-engine the API contract still holds: finite score, `drained === balls`, `escaped === 0`.

---

## Architecture

```
index.html               HTML shell, meta, inline SVG favicon
src/
  main.tsx               Fonts + global CSS imports, React root
  App.tsx                Layout, game loop, input, film mode, AI, API, lab wiring
  index.css              Design system, layout, panels, film layout, responsive rules
  components/
    ScorePanel.tsx       Left panel: title, score, ball pips, stats, controls/brief
    FeaturePanel.tsx     Right panel: game feed + feature status (+ FeedItem type)
    TableLab.tsx         Table Lab modal + AI prompt builder + JSON tools
  game/
    types.ts             TableConfig, ThemeConfig, PhysicsConfig, element types, defaults
    rng.ts               Seeded PRNG helpers
    normalize.ts         Forgiving table validation/defaults/cleanup
    tables.ts            Built-in table loading, localStorage helpers, serialization
    engine.ts            Fixed-step physics + rules + scoring + events + snapshots
    simulate.ts          simulateGame(): isolated deterministic AI playthrough
    ai.ts                SkilledAI: predictive flipper controller
    renderer.ts          Canvas 2D renderer, procedural backgrounds, particles, low-FX mode
    art.ts               Procedural table background art (synthwave/abyss/solar/custom)
    color.ts             Color parsing/mixing helpers
    audio.ts             GameAudio: synthesized SFX + procedural music loop
    api.ts               PinballAPI / AudioState types + window.__pinball declaration
    format.ts            Score/time/compact formatting helpers
  tables/
    neon-nights.json     Built-in tables
    atlantis-deep.json
    solar-flare.json
build                    npm install (if needed) + type-check + vite build
run                      serve dist/ via serve.mjs (--port)
serve.mjs                Tiny static file server with sane MIME types and headers
```

Key implementation details:

- **Simulation**: `PinballEngine` advances with a fixed `STEP_DT = 1/360 s`. Collisions are resolved analytically against circles (bumpers, posts, flippers as capsules with rotational motion, ball) and segments (walls, slingshot faces, drop targets, standups, spinner gates, lane triggers). It produces ordered `GameEvent`s with `id`, `type`, `text`, `points`, `color`, coordinates and optional data; the app consumes them for feed entries, renderer effects and audio.
- **Game loop**: a single `requestAnimationFrame` loop in `App.tsx`. Elapsed time is capped at 0.25 s and simulated in at most 100 fixed steps per frame, so the simulation stays real-time even when rendering is slow. React state is updated at most every ~62 ms (snapshots) and per batch of events; rendering is driven directly from the engine each frame.
- **Adaptive low-FX**: if the first frames after warm-up are consistently slow (>31 ms while the game is running), the renderer disables canvas shadow blur (`enableLowFx()`) — a large win on software-rendered or low-power machines — without changing any physics or scoring.
- **Rendering**: everything is drawn on one canvas: soft shadow glows, neon strokes, pre-rendered background art (`art.ts`), flippers, ball trail, particles, popups and score callouts. CSS avoids expensive compositing (no `backdrop-filter`, static gradients instead of animated blurs) so the UI stays smooth.
- **Audio**: `GameAudio` builds a small Web Audio graph lazily. SFX are synthesized per event; the music loop is a simple step sequencer using per-table `bpm`, `root` and `mode`. Browsers suspend audio contexts until allowed; the app retries unlock on load/timers and on the first pointer/key input, and the top-bar **Sound** button reflects the state.
- **AI**: `SkilledAI` watches the ball in real time, predicts where a descending ball will cross the strike line (with a human-like lead time and a little seeded noise), fires the matching flipper, briefly cradles slow balls resting on the flipper before snapping them away, and launches after a short seeded delay. It sends inputs through `engine.setFlipper(side, up)`, the same path as a human player, so it plays by exactly the same rules and physics on any table.

---

## Verification

The build was exercised with Playwright (headless Chromium, software rendering) across these scenarios; scripts and screenshots live outside the repo in `/tmp/pwtest` and `/tmp/*.png`:

- **API determinism**: `play()` repeatability for numeric and string seeds, defaults, and ball counts; `drained === balls`; `escaped === 0` on all three built-in tables; `play()` leaves the visible game untouched; `newGame(seed)` deterministic and returns the documented shape; `setTable()` true/false, `getTable()`/`play()`/`newGame()` follow the new table in the same tick; `getAudioState()` live values.
- **Film mode**: 68-second real-time run of `/?film=1` (fps ~34–53 after low-FX, simulation tracking wall clock, scores rising past 230k, audio `running/playing`, zero console errors, 1920×1080 screenshots at multiple timestamps); a full 60-second 1920×1080 video capture (`/tmp/film_60s.webm`, 44 MB) was recorded and checked at 10 s marks — score 229,475 at 60.5 s with audio `running/playing`, 7 feed lines and zero errors; film on `atlantis-deep` and `solar-flare`; auto-restart path with `/?film=1&balls=1&seed=1` (game over → "Next game starting" badge → new game with seed `1-1`, then `1-2`, `1-3`, score reset, zero errors).
- **Human controls**: keyboard flippers (`A`/`←`, `L`/`→`), `Space` launch, `N` new game, `M` mute/unmute, `P` AI toggle (human flipper input ignored while AI plays), sound button toggle, table tab switching, AI playing on other tables.
- **Table Lab**: open with current JSON, copy AI prompt (clipboard content verified), invalid JSON rejected, built-in id collision rejected, no-scoring-element rejected, Format/Reset/Import/Download, Save to My Tables persistence, Apply & Play adding a custom tab and starting play, full 3-ball no-flipper game to GAME OVER, NEW HIGH SCORE banner and persistence across reload, Play Again reset, two-click Delete with fallback to Neon Nights.
- **Layout**: 1920×1080, 1280×720, 1100×800, 1000×900, 820×1180 and 430×900 viewports checked for overflow/clipping (zero horizontal scroll at every size; below 1180 px the table moves to the top and panels stack below; top bar wraps without overlapping content).
- **Console**: zero errors and zero warnings during all runs; favicon and meta tags are inline in `index.html`.

---

## Known limitations & notes

- Audio cannot start without a user gesture unless the browser's autoplay policy is relaxed (e.g. Chrome launched with `--autoplay-policy=no-user-gesture-required`); the UI and `getAudioState()` reflect the real context state and the first interaction unlocks sound.
- Determinism is guaranteed per JS engine/runtime; trajectories can differ across browsers/engines over long simulations (floating-point transcendental differences), while totals always remain valid (`drained === balls`, `escaped === 0`).
- The Orbitron display font draws the digit zero with a slash/box; scores are correct, just stylized.
- Custom tables are browser-local (`localStorage`); export them as JSON to share. Built-in tables cannot be overwritten — duplicate the JSON under a new id.
- Touch controls are basic (tap left/right half of the table for flippers, tap to launch); there is no dedicated mobile gamepad UI.
- Single-player, no backend, no network calls; the high score table is per-browser.
