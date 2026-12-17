# Ants Carry a T Through Two Slits

An interactive browser simulation of the Weizmann Institute cooperative transport experiment (*Paratrechina longicornis* carrying a rigid T-shaped load through a three-chamber room split by two walls, each with a single narrow slit).

No ant knows the layout, the slit locations, or the load's position and angle. Each ant relies only on its own internal state, short-range local sensing ($\le 4$ body lengths), mechanical motion felt through its mandibles on the rigid load, and a single weak nest scent that passes straight through the walls. Through mechanical conformism and local wall/stall responses, the crowd hesitates, jams, backs up, rotates, and threads both narrow slits without any planner.

---

## Build & Run

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in Chrome.

- `./build` bundles the zero-dependency TypeScript application into `dist/` using Bun (no external runtime dependencies, no CDNs, no remote fonts or images).
- `./run --port <n>` serves `dist/` at `http://127.0.0.1:<n>/` completely offline until stopped.
- Headless CLI benchmark (reproduces the table in `RULES.md`):
  ```bash
  bun scripts/bench.ts 240 96 10
  ```

### URL Modes & Telemetry

| URL | Behavior |
|---|---|
| `/` | Opens on Seed 21 with a 96-ant colony already at work at `1×` real speed. |
| `/?seed=<n>` | Starts deterministically on integer seed `<n>`. |
| `/?seed=<n>&speed=max` | Runs seed `<n>` as fast as possible until both slits are cleared. |
| `/?film=1` | Autonomous 60-second showcase (starts automatically with procedural Web Audio, toggles Inside View during the jam/backup/Slit-1 sequence, drops extra searching ants in Chamber II, and finishes with Slit 2 cleared). |
| `/?ants=<n>&inside=1` | Optional initial ant count (`10–260`) and Inside View enabled on load. |

`window.__ants` exposes live telemetry as `{ seed, time, through, done }`, where `time` is simulated seconds, `through` is `0`, `1`, or `2` slits fully cleared, and `done` becomes `true` once all vertices of the T-load have passed Wall 2.

---

## How to Use It

- **Play / Pause (`Space`):** Pause or resume the simulation.
- **Speed (`1`–`5` keys or bottom pills):** Switch between `1×`, `2×`, `5×`, `20×`, and `MAX`.
- **Ants Slider (`20–220`):** Change the colony size live.
- **Mouse Interaction on the Arena:**
  - In **`+ Drop`** mode, left-click or drag anywhere in open space to drop new searching ants.
  - In **`− Remove`** mode (or **right-click / right-drag** anytime), remove ants under the cursor.
- **Inside View (`I`):** Reveals each ant's role and desired pulling/walking vector:
  - **Teal arrows:** Conformist pullers mechanically aligning with their own grip point's velocity.
  - **Amber-gold arrows:** Freshly attached or freshly un-stalled leader bursts.
  - **Sky-blue arrows:** Free searching ants scouting and looking for an open grip spot.
  - **Coral arcs:** Local mechanical stall/frustration accumulating on blocked carriers.
  - **Black/white arrow & gold arc on load:** Resultant crowd force and rotational torque.
  - **Trail (`T`):** Shows the T-load's center-of-mass path (coral segments highlight backups).
- **Restart (`R`) / New Seed (`N`):** Replay the current seed or advance to a fresh seed.
- **Audio (`M`):** Toggle the procedural Web Audio soundscape (ant leg pattering, wood-on-plaster slide, rigid-body wall knocks, acrylic edge scrape, and slit-clearance chimes).

---

## What to Try First

1. **Watch Seed 21 at `1×` and press `I` (Inside View) as soon as the T hits Wall 1.** Watch coral stall arcs flare along the blocked crossbar, watch individual ants flip into gold leader bursts, and watch the teal conformist crowd lock onto a coordinated rotation into Chamber II — followed by a dramatic multi-centimeter backup arc across Chamber II before threading Slit 2.
2. **Test the colony-size threshold.** Drag the **Ants** slider down to **20** and hit `Restart` (`R`) at `20×` speed — a tiny group lacks the collective persistence and force margin to clear the maze (`0/10` seeds). Then drop ants around the jammed T with left-click drag (or slide back up to `60–100`) and watch the crowd suddenly unlock and solve it.
3. **Intervene mid-jam with the mouse.** Right-click drag to remove ants pulling on one side of a jammed T-arm, or drop a cluster of fresh ants on the opposite arm, and watch how a tiny local asymmetry gets mechanically amplified through the rigid body into a full crowd-wide rotation.
4. **Explore new seeds at `20×` (`N`, then `4`).** Some seeds thread Slit 1 quickly and struggle dramatically in Chamber II; others (like Seed 4 or Seed 7) execute multiple full-room backups before finding the winning angle.

---

## What Is Unfinished / Limitations

- **2D planar rigid-body physics:** The real Weizmann experiment involves slight 3D lifting of the foam/plastic T-load by ants gripping underneath to reduce floor friction; here, lifting is approximated via a 2D puller-vs-pusher force ratio and viscous/Coulomb floor drag.
- **No persistent spatial pheromone grid:** Real *P. longicornis* scouts can blaze short-lived surface pheromone marks around obstacles. To keep every rule transparent and avoid any risk of an implicit pheromone pathfinder, free ants here use only short-range recruitment odor ($\le 4$ body lengths, blocked by walls), local antennae wall-following, and per-ant step-counting dead reckoning.
- **Soft ant-ant spacing rather than rigid ant hulls:** Free ants repel neighbors softly within $1.25$ body lengths and cannot overlap walls or the T-load, while attached ants enforce a minimum perimeter spacing ($0.67$ body lengths); full rigid-body collisions between individual ants are not simulated.
- **Cross-engine floating-point sensitivity:** Within Chromium (V8), every seed is bit-for-bit reproducible, and within Bun (JavaScriptCore) every seed is bit-for-bit reproducible; however, 1-ULP differences in `Math.sin`/`Math.cos`/`Math.exp` between V8 and JavaScriptCore cause chaotic trajectories to diverge in exact solve time across engines (both achieve 10/10 on seeds 1–10; see [`RULES.md`](RULES.md)).
- **Hardware audio autoplay in regular interactive browsing:** Chrome allows immediate autoplay in automated film recording (`?film=1`), whereas standard interactive tabs require one pointer click or keypress before the browser unlocks the Web Audio context.
