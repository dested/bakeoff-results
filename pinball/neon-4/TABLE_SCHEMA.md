# HYPERBALL JSON Table Schema

Every pinball table in **HYPERBALL** is 100% data-driven from a single JSON configuration validated with Zod (`src/schema/tableSchema.ts`). Loading a JSON table rebuilds:

- All physics colliders (outer cabinet shell, interior walls, posts, tapered moving flippers, pop bumpers, slingshots, drop/standup targets, rollovers, spinners, saucers, and elevated 3D spline ramps)
- Procedural 2× illustrated 2D Canvas playfield artwork + live glowing emissive insert lightmap
- Full 3D WebGL2 PBR cabinet, brushed rails, backbox marquee, 3D ramps with support stanchions, animated mechanical parts, and lighting
- Theme-matched procedural Web Audio synth groove and DMD color palette

You can edit tables live inside **Table Studio** (`E` key → **JSON Config & AI Prompt** tab), click **Copy AI Prompt Template** to generate a brand-new table with an LLM prompt, import/export `.json` files, or drop new presets into `src/tables/`.

## Coordinate System

- `width`: `560`, `height`: `1080`, `ballRadius`: `13.5` (diameter `27`)
- Main playfield spans `x ∈ [16, 498]`, centered at `x = 257`
- Shooter lane sits at `x = 525` (`shooterWallX = 502`)
- `y = 0` is the top back arch; `y = 1080` is the bottom apron/drain
- `z = 0` is playfield level; positive `z` (e.g., `z = 0..85`) is elevation above the playfield for 3D ramps

## Top-Level Fields

| Field | Description |
|---|---|
| `id`, `name`, `subtitle`, `description` | Table metadata and backbox/HUD labels |
| `dimensions` | `{ width, height, ballRadius, slopeDeg, shooterWallX }` |
| `theme` | Cabinet/playfield palette, `railMetal` (`chrome` \| `brass` \| `obsidian`), `dmdColor` (`cyan` \| `amber` \| `magenta` \| `emerald`), `artStyle` (`cybergrid` \| `artdeco` \| `cosmic`), `musicStyle` (`synthwave` \| `clockwork` \| `cosmic`), `artworkTitle` |
| `physics` | `{ gravity, rollingDrag, ballRestitution, flipperSpeed, flipperReturnSpeed, plungerMaxSpeed, maxBallSpeed }` |
| `rules` | `{ ballsPerGame, ballSaveSeconds, multiballLockCount, multiballBallCount, jackpotBase, frenzyDuration }` |
| `plunger` | `{ x, restY, laneTopY, gateTop: [x,y], gateBottom: [x,y] }` |
| `walls` | Polylines `[[x,y], ...]` with `radius`, `restitution`, `height`, `material` (`metal`\|`rubber`\|`acrylic`\|`neon`\|`wood`), `color` |
| `posts` | Circular rubber/lit posts `{ id, x, y, radius, restitution, color, lightColor }` |
| `flippers` | Arbitrary flippers (`side: "left" \| "right"`), including upper mini-flippers (`x, y, length, baseRadius, tipRadius, restAngleDeg, activeAngleDeg`) |
| `bumpers` | Pop bumpers `{ id, x, y, radius, kickSpeed, points, color, accentColor, label }` |
| `slingshots` | 3-vertex triangles `points: [[x0,y0],[x1,y1],[x2,y2]]` where edge `0 → 1` is the active kicker face |
| `targets` | `drop` or `standup` targets grouped by `bankId`, awarding `reward` (`lock`\|`multiplier`\|`frenzy`\|`kickback`\|`jackpot`) on bank completion |
| `rollovers` | Lane sensors grouped by `groupId` (`laneChange: true` enables flipper lane cycling; `skillShot: true` marks launch targets) |
| `spinners` | Rotary spinner gates `{ id, x, y, angleDeg, width, pointsPerSpin, color }` |
| `saucers` | Kickout scoops / VUK locks `{ id, x, y, radius, ejectAngleDeg, ejectSpeed, holdSeconds, points, role: "lock"\|"mystery"\|"vuk" }` |
| `ramps` | Elevated 3D Catmull-Rom spline tracks `points: [{ x, y, z, width }, ...]` with real 3D climb gravity & wireform return |
| `inserts` | Glowing under-playfield acrylic lamps (`circle`\|`diamond`\|`arrow`\|`pill`\|`star`) bound dynamically to game states (`ballSave`, `lock1`, `lock2`, `multiball`, `jackpot`, `frenzy`, `mult2x..8x`, `combo`, `kickback`) |

## Table Geometry Guidelines (Zero Traps / Zero Escapes)

1. Keep lane and post clearances **≥ 36 units** (`> 1.33 × ballDiameter`).
2. Place `drop` and `standup` target banks flush against a backing wall (`≤ 10` units gap) so a ball cannot squeeze behind targets.
3. Standard lower flippers sit at `(158, 932)` (`rest: 27°`, `active: -29°`) and `(356, 932)` (`rest: 153°`, `active: 209°`) with `length: 77`.
4. Ramp exits should terminate at `z = 0` inside an open lane (e.g., left inlane `(82, 738)` or right inlane `(432, 738)`).
