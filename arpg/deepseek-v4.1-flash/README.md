# Brimholt: The Last Lantern

A browser-based isometric online action RPG for 2–40+ players, written from scratch with **zero runtime dependencies**: a Bun WebSocket server, a Canvas 2D client, shared rules/data modules and a real-network bot runner.

Lanternrest is the last hearth of a drowning vale. Take a warden, an embercaller or a nightblade out through the Mirefen and the Ashen Wolds into the Cinder Reach, and put down the Gloamroot in the Gloam Sanctum.

## Run it

Requirements: **Bun ≥ 1.1** (developed on 1.4.3) and a modern browser. Nothing to install — there is no `package.json`, no `node_modules`, no build step beyond the tiny client bundler script (the bundled output is committed under `dist/`).

```bash
./build                      # bundles client/src/main.js -> dist/client.js (optional if dist/ is fresh)
./run --port 3000            # http://localhost:3000
```

Options / environment:

| Where | Flag | Default | Meaning |
|---|---|---|---|
| `run` | `--port <n>` | `3000` | HTTP + WebSocket port |
| `run` | `--host <addr>` | `0.0.0.0` | bind address |
| `run` | `--data-dir <dir>` | `./data` | persistence directory (`world.json`) |
| env | `BRIMHOLT_DATA` | — | same as `--data-dir` |

`./run` rebuilds nothing; `./build` is required after editing anything under `client/`. The server reads `server/`, `shared/` and `bot/` directly.

### The film (auto-playing 60-second showcase)

Open **`http://localhost:<port>/?film=1`** in a 1920×1080 window (or any 16:9 size). No title screen, no clicks: the client joins as a level-12 embercaller troupe leader and a server-side director stages a ~60 second tour with music, combat, loot and boss fight:

1. Lanternrest title card → Mirefen → Ashen Wolds → Cinder Reach (each zone: arrival, fight, caption, camera moves).
2. Gloam Sanctum and The Gloamroot: all three phases (telegraphed slams, Blight Blooms + ward, Withering Crown + adds), the kill, loot, end card.
3. After the final card the film hands the viewer the controls in the Sanctum with the level-12 lead (`Esc` skips the film at any point).

Sound starts automatically when the browser allows it (Chrome flag `--autoplay-policy=no-user-gesture-required`, or any prior click/keypress on the page); otherwise click once on the page and audio resumes. WebAudio is fully procedural — no audio files are shipped.

## Playing

- **Move** `W A S D` / arrow keys — screen-aligned: `W` walks up-screen (into the world), `D` right, `S` down, `A` left. The server is authoritative for position; the client predicts and reconciles against 20 Hz snapshots.
- **Aim** with the mouse. **Skills** `1`–`6` (or left-click for the basic skill `1`, right-click also casts `1`). Aimed skills fire toward the cursor, dashes toward it, self/nova skills are instant.
- `Q` drink a Hearth Elixir (heals 48%, 3.5 s cooldown), `F` pick up the loot under the cursor, `E` talk/heal at an NPC, `M` mute.
- `C` character, `B`/`I` bag, `T` talents, `P` social (who/party/trade), `Enter` chat, `Esc` close panels / skip film.
- Click loot to pick it up (or walk near it to auto-collect your own drops + gold). Gear dropped for you is yours for 60 s, then public.
- `?film=1` — the showcase film described above.

### Character building

- Three classes, each with 6 skills unlocked along levels 1–12: `warden` (Valor: melee cleave, shield bash, whirlwind, iron skin, warhorn, dawnbreaker), `embercaller` (Aether: ember bolt, cinder lance, flame nova, blink, meteor, dawnfall), `nightblade` (Focus: quick cut, venom edge, fan of knives, shadowstep, smoke veil, nightfall).
- `LEVEL_CAP = 12`; every level-up grants a talent point spent on one of two rolled choices per level (offense / defense / utility branches — damage, crit, haste, vitality, regeneration, movement, cooldowns, skill-specific upgrades…). Talents are spent in the Talents panel (`T`).
- 12 monster families with distinct AI (melee chasers, orbiting ranged stalkers that kite, leaping hounds, teleporting wraiths, charging sentinels, slow golems, casters with ground telegraphs…), rotating camp spawns, **elites** (bigger, more hp, better loot), plus summoned adds.
- Loot: 5 rarities (common → legendary), ~7 slots, rolled stats and affixes, item level scaling, gold, potions. Loot drops per participant from kills; equip from the bag; sell for gold; Brann sells potions.
- Party (up to 4) shares XP and loot rights; trading is a two-sided, lock-then-accept flow with item + gold offers; global + zone + party chat with `/commands`-free simple targeting; NPCs heal, sell and hand out lore.

### World

| Zone | Level | Notes |
|---|---|---|
| Lanternrest (town) | — | Safe hub: Brann (quartermaster), Sister Elowen (healer), Keeper Mira (lore). Gate to Mirefen. |
| Mirefen | 1–4 | Bog skitters, sporelings, mire thralls, fen stalkers. |
| Ashen Wolds | 4–7 | Ashen hounds, carrion rooks, wickermen, hollow reavers. |
| Cinder Reach | 7–10 | Cinder wraiths, pyre acolytes, obsidian sentinels, magma golems. |
| Gloam Sanctum | 10+ | The Gloamroot, a three-phase boss (slam / volley / pools / beams / adds; Blight Blooms ward it at 66 %; Withering Crown enrages it at 33 %). Respawns 75 s after a kill. |

Zones are connected by portal gates; travel takes 0.35 s and grants brief arrival grace so you are not instantly swarmed. Dying shows a countdown overlay and respawns you in Lanternrest at 70 % health after ~4 s. All character state is persisted to `data/world.json` (debounced on changes and on shutdown) and restored by reconnect token in `localStorage`.

## Bot runner

```bash
./bots --port 3000 --count 20 --seconds 30
# -> {"joined":20,"kills":..,"loot":..,"deaths":..,"errors":0}
```

Bots (`bot/brain.js`, `bot/cli.js`) connect over the real WebSocket endpoint like any client: `join`, `in` sequences, `cast` (basic skills at real targets), `pickup`, `equip`, gates to the next zone at the right level, potions, respawn — and print one JSON line with totals. `--host` and `--verbose` are also accepted. 40 bots on a laptop is easy; the server is tick-based and O(players + monsters).

## Architecture

```
build, run, bots        wrapper scripts (bash)
shared/                 data + rules shared by server, client and bots
  zones.js              zone geometry, obstacles, gates, collision helpers
  classes.js            3 classes × 6 skills, talents, rollTalentChoice
  monsters.js           12 monster defs + Gloamroot + Blight Bloom
  items.js              rarities, slots, item generation, naming
server/
  main.js               Bun.serve HTTP + WebSocket upgrade, static files in dist/
  game.js               Game: connections, protocol, social (party/trade/chat),
                        snapshots, persistence glue, tick loop (20 Hz)
  combat.js             movement/combat/boss AI/loot/skills (authoritative)
  film.js               createFilmDirector(game): server-side film director
  persistence.js        JSON store with debounced save
  util.js               small helpers
client/
  index.html, style.css UI shell, overlays (title, HUD, panels, film)
  src/main.js           net, prediction/reconcile, input, view assembly, film hooks
  src/render.js         Canvas 2D isometric renderer: baked terrain per zone,
                        entities, telegraphs, VFX, lighting, minimap
  src/ui.js             DOM HUD, panels, chat, toasts, film overlays
  src/audio.js          procedural WebAudio: music per zone, ambience, SFX
  src/film.js           client-side presentation of film cues (titles/captions/skip)
  src/icons.js          inline SVG/item icons
bot/
  brain.js, cli.js      real-WebSocket bot agent + CLI
dist/                   built client (client.js, style.css, index.html)
```

### Netcode

- Transport: one WebSocket at `/ws`, JSON messages. Protocol version is checked on join.
- Server tick: 20 Hz. Each tick: input integration (speed from stats/buffs, collision + zone obstacles + gates), movement of projectiles, monster AI, telegraphs, DoTs/pools, boss script, loot auto-pickup, regen; every tick sends a snapshot per zone to its players: `{t:'s', tm, zn, oc, hum, you:{x,y,hp,...,cds,alive,xp,lv,rsp,stun,k,d,inv}, ents, pr, tel, pl, lt, boss, bn, pt?}` (only players with `?film=1` receive the film metadata).
- Client: 60 FPS render loop, local kinematic prediction from the same speed function, input sequence numbers, and time-based reconciliation toward the authoritative position when the error exceeds a dead-zone (`snapGap`-scaled lerp), so 40 players moving at once stay smooth while the server owns truth (anti-cheat: clamped input, server-side cooldowns/resources/targets/range, rate limits, name/chat filtering, server-defined damage).
- Interest/bandwidth: snapshots contain the zone only; dropped connections can resume mid-fight with the same token (`#disconnect-overlay` → auto-reconnect ≈ 1 s, position/zone preserved).
- FX are broadcast as separate `fx` messages (`emitFx`) with source/zone filtering; bots don't receive cosmetic FX.

### Persistence

`data/world.json` stores characters (name, class, level, xp, stats, talents, inventory, gold, potions, zone/position, flags), accounts by token, and the world clock. Writes are debounced and atomic-ish; `data/` is created on demand and can be deleted between runs (`RESET`-style clean slate).

## Verification notes

The repository has been exercised end to end during development with headless Chromium + Playwright and raw WebSocket probes: join/move/cast, 40-bot runs (`joined:40 … errors:0`), elites/boss phases and loot, death/respawn overlay, reconnect overlay, WASD screen alignment, arrival grace, full 1080p film run (title → zones → three boss phases → victory → end card → hand-back to HUD, zero page errors) and the bot CLI. Bots + Playwright are dev-time tools only; nothing outside the repo is needed to run the game.
