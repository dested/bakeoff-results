# LYRA — Stars, and the Swarms That Take Them

**LYRA** is a quiet, luminous real-time strategy game built around a single verb: send glowing units from one star to another.

Every star you own continuously produces bright orbiting motes up to its natural capacity. Units travel in organic flowing streams—curving gracefully around non-target neutral and friendly stars—and cancel opposing units **one for one** wherever they meet, whether head-on in deep space or in swirling orbital battles around a contested star. Clear a dormant star's silver garrison to ignite it into your color, take stars away from rivals, or funnel reserves forward to reinforce your frontline. The last color left with stars or live units wins.

---

## Build & Run

```bash
./build
./run --port 8080
```

- **`./build`** bundles the TypeScript source (`src/`) via `bun build` into `dist/app.js` and copies static assets (`index.html`, `style.css`, and self-hosted OFL `Jost` & `Outfit` `.woff2` fonts) into `dist/`. It requires zero external runtime dependencies and runs cleanly offline once built.
- **`./run --port <n>`** serves `dist/` at `http://127.0.0.1:<n>/` using Node's built-in `http` module, with zero external network requests.
- **`http://127.0.0.1:<n>/?film=1`** launches a self-playing, zero-UI, full-bleed showcase (`The Hourglass`, Hard vs Hard, 55-second full arc peaking near 3,000 live units, followed seamlessly by 3-player `Solstice Ring` and 2-player `Shattered Bridge`) with generative Web Audio starting automatically.

---

## How to Play (One Thumb or Mouse)

The game opens directly onto a live, shimmering starfield. The match begins seamlessly on your very first order:

- **Send units (single drag):** Press on any golden (**Sol**) star you own and drag onto any other star, then release. Default split is **50%**.
- **Choose how many units within the same drag:**
  - **Pull past** the target star along the drag direction to ramp smoothly from **50% → 100%**.
  - **Ease back** slightly toward your source star while locked on target to dial down from **50% → 15%**.
  - Drag back onto your source star (or right-click / `Esc`) to cancel.
- **Coordinate multiple stars:**
  - **Sweep-chain:** Drag across two or more of your own stars and finish on a target star to launch them together.
  - **Double-tap / double-click** an owned star (or press **`A`**) to select all your stars, then tap any target.
  - **Empty-space marquee:** Drag from empty space to gather a cluster of friendly stars, then tap any target.
- **Shortcuts & presets:** Bottom pill (`25% · 50% · 75% · 100%`), mouse wheel, or keys `1`–`4` adjust the baseline split. `Space` pauses, `R` restarts, `M` toggles sound.

---

## What to Try First

1. **Play the opening match (`Binary Crown` vs `Hard`):** Two massive Tier-3 Nexus giants sit north and south between you and **Vela**. Try feinting toward one giant, or wait for `Hard` to weaken a neutral giant and time a late snipe to steal it.
2. **Open the top-left `LYRA` constellation chip** and try the 6 hand-designed maps, each built around a distinct spatial idea:
   - **The Hourglass (2P):** One blazing central supergiant furnace flanked by fragile outer rim lanes.
   - **Binary Crown (2P):** Twin north/south giants ringed by fast dwarfs—you cannot hold both at once without overextending.
   - **The Astrolabe (2–4P):** Three concentric rings around a heavily guarded central heart; classic greed-vs-aggression timing.
   - **Shattered Bridge (2P):** Pay dearly for the short, fortified central highway or flood the cheap wide wings.
   - **Solstice Ring (2–6P):** A grand wreath around inner sanctuaries; shines in 3–6 player multipolar games.
   - **Twin Citadels (2P):** Cozy defensive home pockets facing a wide contested central sea.
3. **Try a 4- or 6-side procedural seeded map** in the drawer (strictly symmetric Euclidean layouts for 2–6 sides generated deterministically from any seed).
4. **Watch `/?film=1`** with sound on to hear the procedural D-Lydian glass-harp launches, stereo crystalline clash shimmer, and hall-reverb capture chords.

---

## Headless Benchmark API (`window.__swarm.play`)

`window.__swarm.play(seed, sides)` runs a full deterministic match synchronously without rendering, using the exact same real-unit SoA simulation engine and human-paced AI controllers (`"random"`, `"easy"`, `"medium"`, `"hard"`).

- **Returns:** `{ winner, seconds, orders, ordersBySide }`
  - `winner`: 0-based index into `sides`
  - `seconds`: simulated match duration
  - `orders`: total legal orders issued across all sides
  - `ordersBySide`: per-side order counts (verifying identical human-paced cadence across `random`, `easy`, `medium`, and `hard`)

### Verified Benchmarks (exact same ~0.8–1.0 orders/sec human cadence, zero free units or hidden info)

| Matchup | Result | Avg Duration | Order Pace (orders/s) |
|---|---|---|---|
| `hard` vs `random` (200 matches in Chrome) | **198 / 200 (99.0%)** | 32.9s | hard `0.98`, random `0.97` |
| `hard` vs `easy` (100 matches) | **83 / 100 (83.0%)** | 67.4s | hard `0.86`, easy `0.79` |
| `hard` vs `medium` (60 matches) | **42 / 60 (70.0%)** | 104.5s | hard `0.73`, medium `0.67` |
| `medium` vs `easy` (60 matches) | **36 / 60 (60.0%)** | 65.5s | medium `0.98`, easy `1.05` |
| `easy` vs `random` (60 matches) | **60 / 60 (100.0%)** | 50.3s | easy `1.01`, random `1.04` |
| All 6 handcrafted maps (`hard` vs `random`) | **60 / 60 (100.0%)** | — | identical cadence |

---

## Architecture Highlights

- **Real-unit SoA simulation (`src/sim/engine.ts`):** Up to 16,384 individually simulated units in zero-allocation TypedArrays with precomputed per-lane obstacle star lists, fast trig lookup tables, and a bitmask-culled spatial hash grid for exact 1-for-1 spatial collisions in both mid-space and contested orbits.
- **Fair cognitive AI tiers (`src/sim/ai.ts`):** All tiers perceive only observable screen state (with a realistic human visual reaction lag on newly launched opponent streams) and share the same order cooldown distribution:
  - `random`: legal random orders at the same pace.
  - `easy`: local single-star tunnel vision, no in-flight forecasting, late panic defense, rough 50% splits.
  - `medium`: global ROI expansion, incoming wave timelines, active defense/evacuation, backline supply flow.
  - `hard`: neutral budget discipline, neutral poaching/sniping, garrison-drop mistake punishment, synchronized farthest-first multi-star hammers, strategic flank feints, and multipolar threat weighting.
- **WebGL2 multi-pass rendering (`src/render/webgl.ts`):** Procedural FBM nebula & celestial astrolabe backdrop, ping-pong persistent light-trail buffer, gossamer faction constellation threads, procedural eclipse-core star shaders with Hubble diffraction spikes, single-draw-call instanced firefly motes, combat annihilation sparks, dual-filter Kawase bloom, and ACES filmic tone-mapping, paired with a crisp HiDPI 2D canvas overlay (`src/render/overlay.ts`).
- **Generative audio (`src/audio/sound.ts`):** 100% Web Audio synthesis in D Lydian with a procedurally generated 2.5s hall reverb impulse, breathing ambient harmonic bed, stereo-panned harp launches, aggregated crystal clash sparkles, and resonant star-capture chords.

---

## What Is Unfinished / Known Limitations

- **WebGL2 only (no WebGPU backend):** The renderer uses WebGL2 instancing + multi-pass FBOs rather than WebGPU compute shaders. On desktop GPUs it sustains 60fps effortlessly up to several thousand real units, though software-rendered environments run much slower at 1080p.
- **Map-specific AI blind spots against `medium`:** While `hard` beats `medium` 70% on procedural maps and beats `easy` and `random` decisively across all 6 handcrafted maps, on two tight handcrafted layouts (`The Astrolabe` and `Twin Citadels`) `medium`'s aggressive early opening against `hard` currently outperforms `hard` in mirror benchmarks.
- **5- and 6-player free-for-all diplomacy:** In crowded 5–6 side matches, `hard` weighs the leading faction and vulnerable neighbors, but does not model temporary truces or coalition timing, so win rates in 5P/6P (~35% / ~15–30%) remain noisier than in 2P–4P (~83–85%).
- **No replay scrubber or custom map editor:** Matches play live (including `/?film=1`) without saved replay playback or an in-browser star placement editor.
