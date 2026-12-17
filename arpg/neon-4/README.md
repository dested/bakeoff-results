# VESPERMARK — An Online Isometric Action RPG

> *"The Lantern still burns in Sanctuary's square. Beyond the Iron Gate, the old kingdom rots under the Blood Eclipse."*

**Vespermark** is an original online gothic isometric Action RPG built in the spirit of ~2000 classics (Diablo II, Nox, Sacred). Everything runs 100% offline in desktop Chrome with WebGL2 and Web Audio — zero downloaded assets, zero external CDNs, zero remote fonts or textures. Every cobblestone normal map, gothic cottage, articulated 3D hero/weapon/armor mesh, monster silhouette, spell shader, harp arpeggio, war drum, and cathedral loot chime is generated in code.

---

## Quick Start

```bash
# 1. Build server, client bundle, and bot runner from a clean checkout
./build

# 2. Start the authoritative multiplayer server
./run --port 3000

# 3. Open in Chrome
#    Play live:         http://127.0.0.1:3000/
#    60s Showcase Film: http://127.0.0.1:3000/?film=1

# 4. Run real-protocol multiplayer bots
./bots --port 3000 --count 4 --seconds 20
./bots --port 3000 --count 40 --seconds 30
```

`./bots` connects through the exact same `/ws` WebSocket protocol as a browser client, has each bot leave Lanternhold Sanctuary through the Northern Gate, hunt monsters, pick up loot, equip upgrades, return to town, and prints strict JSON to stdout: `{ "joined", "kills", "loot", "deaths", "errors" }`.

---

## What to Try First

1. **Drop into Lanternhold Sanctuary:** Type any hero name (returning names automatically show their saved level and resume from SQLite!), pick **Ironbound**, **Ashen Weaver**, or **Nightstalker**, and enter the torchlit cobblestone square where other online players are gathered.
2. **Test your skills & talk to townsfolk:** Swing at the **Training Dummy** by the eastern wall, click **Garrick the Forgemaster** (sell, mystery gamble, temper gear up to `+5`), **Mirella the Apothecary** (Crimson Flasks, Aether Vials, 5-minute Combat Elixirs), or the **Sanctuary Vault** stash chest.
3. **Form a Party & walk out the Northern Iron Gate:** Press **`P`** (or click any player in town) to **Inspect Gear**, **Invite to Party** (`+20%` XP & `+15%` Magic Find per party member, shared buffs & Warp to Party), or **Request Trade**. Then stride North through the flaming Iron Gate into **The Weeping Barrow**.
4. **Push through all three zones & unlock Waystones:**
   - **Zone 1 — The Weeping Barrow (Lv 1–4):** Moonlit moorland with *Risen Thralls*, kiting *Bone Archers*, flanking *Blight Hounds*, and telegraphed slamming *Barrow Brutes*, plus gold-crown **Pack Leaders** with combat affixes (*Vampiric, Molten, Arcane, Swift, Frostborn, Berserker, Shielding*).
   - **Zone 2 — The Sunken Ossuary (Lv 4–7):** Spectral emerald ruins with directional-shielded *Gravewarden Knights* (flank or stun them!), teleporting *Hollow Wraiths*, volatile *Plague Bloaters* (dodge the post-death toxic nova!), and healing/summoning *Ossuary Necrolytes*.
   - **Zone 3 — The Cinder Bastion (Lv 7–10):** Volcanic basalt ramparts over lava chasms guarded by dashing *Cinderblade Zealots*, meteor-calling *Pyre Acolytes*, and 3-wave *Obsidian Colossi*.
5. **Challenge Malakor, the Eclipse Sovereign (The Obsidian Sanctum):** Far North lies the circular boss dais. Malakor scales smoothly with nearby raiders and fights across **three phases**:
   - *Phase 1 (100%–65%):* Sweeping Eclipse Cleaves, Leap Slams, and 5-way Cinder Waves.
   - *Phase 2 (65%–30%):* Eclipse Shield immunity — scatter to shatter the **3 glowing Eclipse Pylons** while dodging rotating crimson Eclipse Beams and summoned adds.
   - *Phase 3 (30%–0%):* Fiery spectral wings unfurl — rush into glowing **Golden Safe Runes** to survive *Cataclysm Nova* and claim guaranteed **Legendary** drops!
6. **Return to Lanternhold & show off:** Press **`T`** to open a swirling **Town Portal** back to Sanctuary, equip your blazing weapon/helm/armor (every slot visibly changes your 3D hero), and **Shift+Click** an item in your pack (`I`) to link its exact rolled tooltip in Global chat.

---

## Controls

- **Move:** Click / Hold **Left Mouse Button** on ground (classic ARPG style) or **Arrow Keys**
- **Attack / Skills:** **LMB** (click monster or hold **Shift+LMB** to attack in place), **RMB**, **Q**, **W**, **E**, **R**
- **Flasks:** **1** (Crimson Flask), **2** (Aether Vial)
- **Loot:** Click any glowing ground nameplate or press **G** to quick-loot nearby drops
- **Panels:** **I** (Gear & Pack), **K** (Stats & Talents), **P** (Party & Online Roster), **M** (World Map & Waystones), **T** (Town Portal), **Enter** (Chat — supports `/wave`, `/cheer`, `/taunt`, `/boss`, `/p <msg>`, `/invite <name>`), **Mouse Wheel** (Zoom)

---

## Classes, Skills & Build Choices

Each class starts with 3 skills and unlocks all 6 by Level 3, earning **+2 Stat Points** (*Might, Vitality, Arcana, Agility*) and **+1 Talent Point** every level across two distinct mastery paths:

- **Ironbound (Resolve):** *Cleave Strike*, *Shield Bash* (stun + sunder + breaks shields), *Whirlwind*, *Earthshatter Leap*, *Warlord's Banner* (party Attack Speed/Armor/Heal aura), *Aegis of Embers* (absorb shield + burning pulses). Paths: **Juggernaut** vs **Executioner**.
- **Ashen Weaver (Aether):** *Aether Bolt*, *Cinder Orb* (detonation + burning ground), *Frost Nova* (freezes + Brittle `+25%` team damage), *Chain Lightning* (`+35%` vs Frozen/Chilled), *Phase Blink* (teleport + decoy blast), *Eclipse Singularity* (gravity pull vortex). Paths: **Pyromancer** vs **Cryo-Void**.
- **Nightstalker (Focus):** *Silver Shot*, *Fan of Daggers* (7-blade piercing poison volley), *Shadowstep* (aggro-shedding Shadow Cloak + guaranteed next Crit), *Blight Snare* (slowing venom cloud), *Mark of the Prey* (`+25%` damage from ALL players + death heal burst), *Phantom Barrage* (moving spectral arrow storm). Paths: **Shadow Executioner** vs **Venom Warden**.

---

## Architecture, Anti-Cheat & Persistence

- **Single Authoritative Server (`Bun.serve` + 20 Hz simulation loop):** All combat math, skill cooldowns, resource costs, loot generation, gold balances, vendor actions, waystone unlocks, and movement collisions run strictly on the server.
- **Smooth Under 100 ms Lag:** Shared deterministic movement physics (`src/shared/physics.ts`) powers immediate client-side prediction + server reconciliation with exponential error blending, plus smooth buffered interpolation for remote players and monsters (verified at `0.0115` world units max error under a 105 ms RTT jitter proxy).
- **Anti-Cheat:** Strict JSON schema & finite-number validation (`src/server/security.ts`), per-connection token-bucket rate limiting, server wall-clock movement time-budgeting (blocking speedhacks and `dt` flooding), safe-zone combat wards, owner-protected loot pickups, anti-scam dual-lock atomic trades (any edit immediately unlocks both sides; swaps commit inside one SQLite transaction), and full isolation of `?film=1` showcase characters from normal player trading/persistence.
- **Persistence (`bun:sqlite` WAL):** Characters, stats, talents, equipped gear, pack, Sanctuary Vault stash, gold, potions, and discovered Waystones survive disconnects and full server restarts (`data/vespermark.db`, auto-saved periodically and immediately on trades, level-ups, legendary pickups, disconnects, and `SIGTERM`/`SIGINT`).

---

## What Is Unfinished / Known Limitations

- **Character Account Passwords:** Characters resume smoothly by hero name + browser reconnect token (`localStorage`), preventing hijacking an *actively online* session, but there is no full password/account registration flow for offline character names (intentionally kept drop-in simple per the prompt).
- **Dungeon Procedural Randomization:** The world map is a handcrafted seamless multi-zone overworld rather than procedurally regenerated instanced dungeon layouts; monster packs, Pack Leader affixes, and all item rolls are randomized.
- **Audio Autoplay in Strict Browsers:** `?film=1` initializes and resumes the Web Audio synthesizer automatically (which plays immediately when Chromium is launched with autoplay permitted); in strict interactive browsers without autoplay permission, audio begins seamlessly on the first click or keypress.
- **Procedural 3D Models:** Characters and monsters are articulated procedural Three.js geometry rather than rigged skeletal meshes with vertex skinning, which keeps the build tiny and 100% original while remaining readable in isometric view.
