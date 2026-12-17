# VERDIGRIS — The Glasshouse Conservatory

A Victorian Art Nouveau botanical tower defense game in the browser. Defend the luminous **Nocturne Orchid** (20 Petals) across **30 handcrafted waves** of invasive blight insects marching down a sunken limestone irrigation canal.

Zero external runtime dependencies, zero remote fonts, zero remote assets, and 100% deterministic fixed-timestep simulation (`60 Hz`).

---

## How to Build & Run

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in desktop Chrome.

- **Autonomous 60-Second Showcase Film:** open `http://127.0.0.1:8080/?film=1` (starts immediately with procedural Web Audio enabled; plays a real game showcasing all 6 towers, transformative upgrades, synergies, and the Wave 20 mini-boss).
- **Custom Seed:** append `?seed=42` to play a different deterministic seed.
- **Automated Verification Suite:** `bun tools/verify-all.ts` verifies `win.json`, `lazy.json`, 96 mono-tower scripts (all 6 towers × 4 spot orders × 4 upgrade policies), edge cases, and film stability.

---

## Controls & Hotkeys

| Input | Action |
|---|---|
| `1` – `6` | Select tower to build (hover pedestals to see range & live synergy tethers) |
| `Click` / `Shift+Click` | Place tower (hold `Shift` to keep placing) or select existing tower |
| `Right-Click` / `Esc` | Cancel build tool / deselect |
| `Space` | Pause / Resume (full building, upgrading, selling & targeting while paused) |
| `Z` or `Ctrl+Z` | Undo last build/upgrade/sell/target change **within the same pause** (clears on resume) |
| `Q` / `E` | Upgrade selected tower along Branch A (`Q`) or Branch B (`E`), or Apex Tier 3 |
| `T` | Cycle targeting priority (`First` → `Strong` → `Last` → `Marked`) |
| `X` / `Backspace` | Sell selected tower (72% Dew refund) |
| `W` / `Enter` | Send next wave (or call early once spawning finishes for bonus Dew) |
| `F` | Cycle speed (`1×` / `2×` / `3×`) |
| `M` | Mute / Unmute procedural Web Audio |
| `?` | Toggle Field Guide & Restart option |

---

## What to Try First

1. **Line up the North Sluice:** Place a **Glass Needle (`5`)** on the elevated **Sluice Overlook Sun-Plinth** (top-right `+15%` range pedestal) so every crystal needle skewers straight down the 985px entrance canal.
2. **Test the 4 Cross-Tower Reactions:**
   - **Amber Ignite:** Pair a **Sundew (`1`) → Pitch Lobber** with a **Lantern Kiln (`6`)** (or **Solar Flare Lens**) at a bend to detonate Resin stacks in fiery bursts.
   - **Galvanic Surge:** Pair a **Mist Atomizer (`2`)** with a **Voltaic Coil (`4`)** at the Hairpin Cistern — drenched enemies conduct lightning to +3 extra targets for +55% damage and shred Mirror Cicada shields.
   - **Frost Shatter:** Upgrade Mist to **Frost-Dew Still** (`Q`) and combine with **Glass Needle** or **Bramble Briar Cluster** for +65% burst + % Max-HP shatter explosions.
   - **Armor Shred & Venom-Bloom:** Upgrade **Bramble Mortar (`3`) → Burrow-Root Trap** (`Q`) to strip 100% of Ironback Scarab armor and unearth burrowing Mole-Grubs, then pair with **Needle → Hollow Syringe** (`Q`) to turn Brood-Matriarchs into corrosive bombs.
3. **Argue Over the Best Winning Build:**
   - *Economy & Galvanic Control:* Early **Mist → Nectar Lure** (`E`, +35% Dew) → **Sovereign Perfume** (anti-heal + shield dissolve + 50% Dew), **Storm Belljar**, **Fulminator**, and **Crown Spectrum** prisms.
   - *Pyromancer Hearth:* **Pitch Lobber → Amber Mire** puddles, **Greenhouse Hearth → Sun-Forge** buffing 3–4 neighbors in the Central Cloister, **Zenith Crucible**, and **Helios Beams**.
   - *Sell & Repurpose Late:* Early Hairpin Sundews can be sold around Wave 22 to put Tier-3 **Fulminators** on the Elevated Sun-Plinths for the Wave 30 **Gilded Goliath Stag**.
4. **Watch the Leak Autopsy:** If an enemy breaches the Nocturne Orchid, check the top-right toast or right-drawer Leak Autopsy — it tells you the exact trait (unshredded armor, intact Prism Shield, phased cloak, burrowed) and how to counter it.

---

## Headless Scripting API (`window.__td`)

The exact same fixed-timestep simulation engine powers live play, `?film=1`, and headless scripting:

- `window.__td.towers` — Array of all 6 tower definitions (`{ id, name, cost, upgrades }`).
- `window.__td.spots` — Array of all 24 buildable pedestals (`{ id, x, y, zone, elevated }`).
- `window.__td.play(seed, orders)` — Runs a complete deterministic game synchronously and returns `{ wave, lives, won }`.
  - Each order uses `{ wave, action: "build" | "upgrade" | "sell", tower, x, y }`.
  - For branching upgrades, pass `"sundew:pitch"` / `"sundew:a"` or `"sundew:lens"` / `"sundew:b"` in `tower` (plain base ids like `"sundew"` deterministically advance along Branch A).
- Included scripts:
  - `win.json` — Verified winning run on seed 1 (`{ wave: 30, lives: 2, won: true }`), showcasing all 6 towers, transformative upgrades, and a mid-game Sun-Plinth sell-and-rebuild.
  - `lazy.json` — Builds only the cheapest tower (`sundew`, 65 Dew) as often as affordable and loses (`{ wave: 5, lives: 0, won: false }`).

---

## What Is Unfinished / Known Limitations

Being candid about current rough edges and scope boundaries:

- **Single map & fixed difficulty tier:** There is one handcrafted map (as specified) and one balanced standard difficulty curve; there is no Endless mode past Wave 30 or difficulty selector (Hard/Ascension).
- **Audio synthesis only (no sampled orchestral music):** All tower foley, elemental reaction chimes, metallic armor clinks, shield shatters, and gentle glass-harp ambience are procedurally generated via Web Audio API. While crisp and informative, there is no multi-track composed soundtrack.
- **No mid-run localStorage save/resume or replay scrubber:** Runs reset on page reload; pausing and undoing work within the active pause session, and deterministic replay is exposed via `window.__td.play(seed, orders)` rather than an in-UI replay viewer.
- **Desktop-first viewport:** Designed for desktop Chrome (`1280×720` up to `1920×1080+`); touch/mobile gestures and narrow portrait screens are not optimized.
- **Canvas 2D renderer (not WebGL2/WebGPU shaders):** Uses pre-baked offscreen procedural art plus Canvas 2D additive lighting/glow passes for consistent 60 FPS across both GPU and software renderers, rather than custom WebGPU/WebGL2 post-processing bloom shaders.
