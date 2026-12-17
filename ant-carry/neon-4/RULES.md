# Ant Behavioral Rules, Local Inputs, and 10-Seed Results

This document lists **every input an ant reads**, **every behavioral rule an ant follows**, the **rigid-body geometry and collision invariants**, and the **complete results across ten seeds** (plus extended 30-seed, colony-size, and ablation tests).

## Architectural Isolation Against Rule Violations

All ant decision logic lives in [`src/antBrain.ts`](src/antBrain.ts), which imports **only** [`src/types.ts`](src/types.ts) and [`src/rng.ts`](src/rng.ts). It has no reference to `LoadState`, `ArenaConfig`, `walls`, `slits`, `simulation.ts`, `geometry.ts`, or `physics.ts`. An ant cannot read the load's center of mass, orientation, wall coordinates, slit positions, chamber index, or any planned path.

---

## 1. Every Input an Ant Reads

One ant body length is **$L_{\text{ant}} = 0.36\text{ cm}$** (matching *Paratrechina longicornis*, ~3.6 mm). Every spatial sensor is strictly limited to $\le 4.0\,L_{\text{ant}}$ ($1.44\text{ cm}$) and is blocked by solid partition walls — except the single weak nest scent (Rule 3).

### A. External / Local Environmental Inputs (`AntLocalSensors`)

| Field | Range / Scope | Physical Meaning |
|---|---|---|
| `scentX, scentY` | Local (Rule 3) | Weak nest scent gradient pointing toward `+x` (straight through walls), corrupted by local Gaussian angular noise ($\sigma = 0.14\text{ rad}$). |
| `wallDist` | $\le 1.15\text{ cm}$ ($3.2\,L_{\text{ant}}$) | Distance from ant to nearest solid wall surface (`Infinity` if none within antennae reach). |
| `wallAwayX, wallAwayY` | $\le 1.15\text{ cm}$ ($3.2\,L_{\text{ant}}$) | Unit vector pointing directly away from the nearest sensed wall surface (`0, 0` if out of range). |
| `gripVelX, gripVelY` | At mandibles (attached only) | Actual world velocity $\mathbf{v}_{\text{grip}} = \mathbf{v}_{\text{cm}} + \boldsymbol{\omega} \times \mathbf{r}_i$ of **this ant's own grip point** felt through its legs and jaws. |
| `gripNormalX, gripNormalY` | At mandibles (attached only) | Outward unit normal of the load surface right where this ant's mandibles are clamped. |
| `loadDist` | $\le 1.44\text{ cm}$ ($4.0\,L_{\text{ant}}$, free only) | Distance to nearest point on load perimeter (`Infinity` if out of range or separated by a partition wall). |
| `loadDirX, loadDirY` | $\le 1.44\text{ cm}$ ($4.0\,L_{\text{ant}}$, free only) | Unit vector toward that nearest perimeter point. |
| `loadEdgeNx, loadEdgeNy` | $\le 1.44\text{ cm}$ ($4.0\,L_{\text{ant}}$, free only) | Outward surface normal at that nearest perimeter point. |
| `loadSpotCrowded` | $\le 0.24\text{ cm}$ ($0.67\,L_{\text{ant}}$, free only) | Boolean: whether another attached ant already occupies the candidate grip spot. |
| `loadSpotPinched` | $\le 0.24\text{ cm}$ ($0.67\,L_{\text{ant}}$, free only) | Boolean: whether the candidate grip spot is pressed too close to a wall for an ant to fit. |
| `crowdRepelX, crowdRepelY` | $\le 0.45\text{ cm}$ ($1.25\,L_{\text{ant}}$, free only) | Sum of local spacing repulsion vectors from immediately neighboring ants. |
| `colonyScentX, colonyScentY, colonyScentStrength` | $\le 1.44\text{ cm}$ ($4.0\,L_{\text{ant}}$, free only) | Short-range local recruitment odor summed only from attached carriers within $4.0\,L_{\text{ant}}$ on the **same side** of partition walls. |

### B. Per-Ant Internal State (`AntState`)

Each ant maintains only its own private state:
- `role`: `'searching'` (free scout), `'pulling'` (attached conformist carrier), or `'leader'` (freshly attached or freshly re-oriented attached carrier).
- `heading`: body orientation (rad).
- `pullAngle`, `pullEffort`: desired pulling direction (rad) and effort $[0, 1]$.
- `attached`: whether mandibles are clamped to the load edge.
- `attachTime`, `patience`: time spent gripping and individual attachment patience ($11$–$24\text{ s}$).
- `stall`, `stallThreshold`: local mechanical frustration accumulator $[0, 1.5]$ and individual flip threshold ($0.55$–$1.05$).
- `leaderTime`: remaining duration of an active leader burst ($1.1$–$2.2\text{ s}$).
- `reattachCooldown`: brief refractory time after detaching ($0.9$–$2.2\text{ s}$).
- `wallSide`: individual wall-following handedness ($+1$ or $-1$).
- `odomX, odomY`, `searchTime`: internal step-counting dead reckoning accumulated purely from the ant's own walking steps `(walkVx * dt, walkVy * dt)` since it last detached.
- `scoutDirX, scoutDirY`, `scoutConfidence`: short-term memory of its own recent unobstructed walking direction.

*(Note: `gripLocalX/Y` and `gripLocalNx/Ny` represent the physical wood contact pin maintained by the world physics engine in `simulation.ts` to move the ant's jaws with the rigid body; they are never read by `antBrain.ts`.)*

---

## 2. Every Rule an Ant Follows

### A. Attached Ants (`role === 'pulling'` or `'leader'`)

1. **Pinch Escape:** If a wall approaches within $0.20\text{ cm}$ ($0.55\,L_{\text{ant}}$) of the ant's grip point, the ant immediately detaches and steps clear so it is not crushed between load and wall.
2. **Leader Decay:** If `leaderTime > 0`, it counts down; when it reaches `0`, the ant transitions from `'leader'` to conformist `'pulling'`.
3. **Mechanical Velocity Conformism (Rigid-Body Coupling):** The ant reads its own grip point's velocity $\mathbf{v}_{\text{grip}}$ and rotates its desired pull angle `pullAngle` smoothly toward $\text{atan2}(v_y, v_x)$ at gain
   $$w_{\text{vel}} = k_{\text{align}} \cdot m_{\text{role}} \cdot \frac{\|\mathbf{v}_{\text{grip}}\|}{\|\mathbf{v}_{\text{grip}}\| + 0.24}$$
   where $k_{\text{align}} = 5.4\text{ rad/s}$ and $m_{\text{role}} = 1.0$ for `'pulling'` (`0.58` for `'leader'`). Because every grip point moves with $\mathbf{v}_{\text{cm}} + \boldsymbol{\omega} \times \mathbf{r}_i$, aligning with local grip motion automatically amplifies **both coherent translation (including collective backups) and rigid-body rotation** without any ant knowing the load's pose.
4. **Weak Nest Scent Bias (Rule 3):** `pullAngle` receives a weak steer toward `(scentX, scentY)` ($k_{\text{scent}} = 0.36\text{ rad/s}$ for pullers, $0.28\text{ rad/s}$ for leaders), attenuated when antennae sense a wall blocking the scent direction or when local `stall` is elevated. While moving freely or reversing, conformism ($5.4$) dominates over weak scent ($0.36$), giving the crowd multi-second collective persistence.
5. **Local Antennae Wall Deflection:** When `wallDist < 1.15 cm`, proximity $u = (1 - d/1.15)^{1.6}$ steers `pullAngle` away from the wall (`wallAway`) plus a tangential wall-sliding component (`wallSide`), at gain $5.8\,u\text{ rad/s}$.
6. **Thermal Sensory Noise:** Gaussian angular noise $\sigma\sqrt{dt}\,\mathcal{N}(0, 1)$ with $\sigma = 0.58\,(1 + 1.1\min(1, \text{stall}))\text{ rad}/\sqrt{\text{s}}$ breaks deadlocked symmetries when motion stalls.
7. **Local Mechanical Stall & Re-orientation / Detachment:** The ant computes its forward grip progress $v_{\text{prog}} = \mathbf{v}_{\text{grip}} \cdot (\cos\phi, \sin\phi)$.
   - If $v_{\text{prog}} < 0.26\text{ cm/s}$, `stall` rises at rate $0.44\,(1 - \max(0, v_{\text{prog}})/0.26)\text{ s}^{-1}$ (accelerated up to $2.8\times$ if pushing into a sensed wall).
   - Otherwise `stall` decays at $1.6\text{ s}^{-1}$.
   - When `stall >= stallThreshold`: with probability `0.32` the ant detaches to search; otherwise (`0.68`) it decisively rotates `pullAngle` by $\pm[100^\circ, 169^\circ]$ away from the blocked direction (biased into the open half-space away from any sensed wall), resets `stall = 0`, and enters a brief `'leader'` burst ($1.1$–$2.2\text{ s}$).
8. **Stochastic Turnover:** When `attachTime` exceeds `patience` (shortened up to $55\%$ when pressed near a wall), the ant detaches and becomes a searching scout.
9. **Physical Force Exerted on Load:** The ant applies $\mathbf{F}_i = F_{\text{base}} \cdot \text{effort} \cdot (\cos\phi, \sin\phi)$ at its grip point (`F_base = 0.64`). Pulling outward along `gripNormal` yields `1.0x` force; pushing/lifting inward scales down to `0.78x` (matching *P. longicornis* puller/lifter mechanics). Active `'leader'` ants exert `1.28x` force; pushing directly into a wall within `0.65 cm` scales down toward `0.15x`.

### B. Free Searching Ants (`role === 'searching'`)

1. **Correlated Random Walk:** Walks at $3.4\text{ cm/s}$ ($0.85\times$ when near a wall) with Brownian heading noise ($1.45\text{ rad}/\sqrt{\text{s}}$).
2. **Thigmotaxis (Wall-Following):** Within $1.15\text{ cm}$ of a wall, steers away from the wall and glides parallel to it in its `wallSide` direction (occasionally flipping `wallSide` at $0.08\text{ s}^{-1}$).
3. **Neighbor Spacing:** Repels gently from other ants within $0.45\text{ cm}$.
4. **Local Load Attachment:** Once `reattachCooldown === 0`, if the load edge is sensed within $1.44\text{ cm}$ and is not pinched against a wall:
   - If the nearest perimeter spot is open (`!loadSpotCrowded`), the ant steers directly to it and clamps on when `loadDist < 0.28 cm`, initializing `pullAngle` from weak local nest scent plus its recent clear `scoutDir` (deflected away from any wall within antennae reach) and entering a `'leader'` burst.
   - If the spot is occupied, the ant walks tangentially around the load perimeter to find an open spot.
5. **Local Recruitment & Dead-Reckoning Return Loop:** Outside load sensor range, a free ant follows any short-range `colonyScent` from attached carriers within $1.44\text{ cm}$. After $2.2\text{ s}$ of searching and traveling $> 1.8\text{ cm}$ by its own step counter `(odomX, odomY)`, it curves gently back toward its own step-counted departure point `(-odomX, -odomY)`; before then it drifts weakly with local nest scent while updating its unobstructed `scoutDir` memory.

---

## 3. Rigid-Body Geometry & Physics Verification (Rule 1)

- **Arena interior:** $24.0\text{ cm} \times 12.0\text{ cm}$, split by two walls of thickness $0.40\text{ cm}$ at $x = -2.30\text{ cm}$ and $x = +2.30\text{ cm}$ (clear middle chamber width $4.20\text{ cm}$).
- **Both narrow slits:** centered at $y = 0$, width $w = 3.75\text{ cm}$.
- **T-shaped rigid body:** crossbar length $L_c = 6.00\text{ cm}$, total height $H_T = 4.85\text{ cm}$, bar thickness $t = 0.72\text{ cm}$, uniform area density ($\text{mass} = 7.2936$, exact parallel-axis moment of inertia $I = 24.477$ about the true center of mass).
- **Geometric non-triviality (verified offline via continuous configuration-space BFS):**
  - Crossbar ($6.00\text{ cm}$) $>$ slit ($3.75\text{ cm}$) and total height ($4.85\text{ cm}$) $>$ slit ($3.75\text{ cm}$).
  - **No fixed orientation** can translate through either slit (minimum continuous fixed-angle slit width is $4.2\text{ cm} > 3.75\text{ cm}$).
  - Middle chamber clear width ($4.20\text{ cm}$) $<$ crossbar length ($6.00\text{ cm}$), so the T cannot spin freely inside Chamber II.
- **Exact zero-overlap collision solver ([`src/physics.ts`](src/physics.ts)):**
  - $4$ physics substeps per $1/60\text{ s}$ tick ($\Delta t_{\text{sub}} = 1/240\text{ s}$).
  - Exact Separating Axis Theorem (SAT) + Sutherland-Hodgman clipped contact manifolds between both T rectangles (crossbar + stem) and all 8 wall AABBs.
  - 10-iteration sequential impulse solver (inelastic restitution $e = 0.04$, smooth acrylic wall friction $\mu = 0.10$) followed by up to 20 iterations of non-linear Gauss-Seidel positional projection and an exact bisection fallback ensuring wall penetration never exceeds $10^{-6}\text{ cm}$.

---

## 4. Ten-Seed Results (Seeds 1–10, Default 96 Ants)

A slit counts as cleared (`through = 1`, then `through = 2, done = true`) only when **all 8 vertices** of the rigid T-load are strictly to the right of that partition wall.

### A. Browser Evaluation (`/?seed=<n>&speed=max` in Desktop Chromium / V8)

**Result: 10 / 10 seeds cleared both slits (0 failures).**

| Seed | `through` | `done` | Simulated Time (`window.__ants.time`) | Wall Time (`speed=max`) |
|---:|---:|:---:|---:|---:|
| 1 | 2 | `true` | `33.90s` | `2.45s` |
| 2 | 2 | `true` | `39.68s` | `1.41s` |
| 3 | 2 | `true` | `40.67s` | `1.49s` |
| 4 | 2 | `true` | `71.77s` | `1.77s` |
| 5 | 2 | `true` | `101.32s` | `2.37s` |
| 6 | 2 | `true` | `100.82s` | `2.01s` |
| 7 | 2 | `true` | `123.17s` | `2.37s` |
| 8 | 2 | `true` | `72.02s` | `1.31s` |
| 9 | 2 | `true` | `32.50s` | `1.00s` |
| 10 | 2 | `true` | `42.78s` | `1.82s` |

*(Failed seeds in Chromium V8: **none**.)*

### B. Detailed Trajectory & Overlap Telemetry (`bun scripts/bench.ts`, Seeds 1–10, 240s limit)

**Result: 10 / 10 seeds cleared both slits (0 failures). Extended run of seeds 1–30: 30 / 30 cleared both slits.**

*(Note: V8 in Chromium and JavaScriptCore in Bun differ by 1 ULP in transcendental `Math.sin/cos/exp` implementations, causing chaotic many-body branches to diverge in exact solve time while preserving identical 10/10 solve rates.)*

| Seed | Slit 1 Cleared | Slit 2 Cleared | Max Pullback (`-x`) | Cumulative Rotation | Max Wall Overlap | Outcome |
|---:|---:|---:|---:|---:|---:|:---:|
| 1 | `19.4s` | `33.9s` | `0.87 cm` (1 backup) | `221°` | `2.5e-8 cm` | Cleared both |
| 2 | `25.7s` | `39.6s` | `0.93 cm` (1 backup) | `281°` | `3.8e-8 cm` | Cleared both |
| 3 | `25.8s` | `40.7s` | `1.05 cm` (1 backup) | `251°` | `4.2e-8 cm` | Cleared both |
| 4 | `56.1s` | `128.4s` | `7.14 cm` (4 backups) | `918°` | `5.0e-8 cm` | Cleared both |
| 5 | `72.4s` | `90.5s` | `7.48 cm` (3 backups) | `628°` | `4.9e-8 cm` | Cleared both |
| 6 | `83.1s` | `98.4s` | `5.76 cm` (3 backups) | `964°` | `4.5e-8 cm` | Cleared both |
| 7 | `94.2s` | `108.2s` | `6.86 cm` (2 backups) | `1027°` | `7.0e-8 cm` | Cleared both |
| 8 | `43.4s` | `74.9s` | `3.98 cm` (2 backups) | `612°` | `4.7e-8 cm` | Cleared both |
| 9 | `18.0s` | `32.5s` | `0.87 cm` (1 backup) | `235°` | `2.5e-8 cm` | Cleared both |
| 10 | `27.8s` | `42.8s` | `0.98 cm` (1 backup) | `300°` | `4.4e-8 cm` | Cleared both |

*(Failed seeds in default 96-ant run: **none**. Maximum wall overlap observed across all 30 seeds: $2.80 \times 10^{-7}\text{ cm}$.)*

---

## 5. Ablations & Colony-Size Failure Modes (Seeds 1–10, 240s limit)

To verify that passage emerges genuinely from collective mechanics (and to report where it **fails**):

| Condition | Cleared Slit 1 | Cleared Both Slits | Median Solve Time | Failed Seeds |
|---|---:|---:|---:|---|
| **Default crowd (96 ants)** | `10 / 10` | `10 / 10` | `74.9s` | None |
| **Extended check (96 ants, seeds 1–30)** | `30 / 30` | `30 / 30` | `41.8s` | None |
| **Small colony (20 ants)** | `0 / 10` | `0 / 10` | — | **1, 2, 3, 4, 5, 6, 7, 8, 9, 10** (too few carriers to sustain collective backup/torque against floor drag) |
| **Small-medium colony (35 ants)** | `10 / 10` | `10 / 10` | `91.0s` | None |
| **Medium colony (55 ants)** | `10 / 10` | `10 / 10` | `49.3s` | None |
| **Large colony (160 ants)** | `10 / 10` | `10 / 10` | `60.7s` | None |
| **Ablation: scent-only** (`alignRate=0, wallDeflectRate=0, stallUpRate=0`) | `0 / 10` | `0 / 10` | — | **1, 2, 3, 4, 5, 6, 7, 8, 9, 10** (confirms Rule 3: following nest scent alone permanently jams against Wall 1) |
| **Ablation: no mechanical conformism** (`alignRate=0`) | `7 / 10` | `0 / 10` | — | **1, 2, 3, 4, 5, 6, 7, 8, 9, 10** (without rigid-body velocity coupling, crowds lack persistent backup/rotation memory and never clear Slit 2) |
| **Ablation: no stall flip** (`stallUpRate=0`) | `10 / 10` | `10 / 10` | `43.5s` | None (wall deflection + conformism alone still break jams, though stall flips produce stronger hesitation/breakaway dynamics during deadlocks) |
