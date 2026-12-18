# Lasthearth — wire protocol and client contracts

Transport: one WebSocket at `ws://host:port/ws`. Every message is a JSON array `[type, ...args]`.
The server is authoritative for everything. Clients send *intent only*. Coordinates are world
units (1 unit = 1 tile); `x` grows east, `y` grows **south** (in 3D: world x → X, world y → Z, up = Y).
Angles are radians, `dir = atan2(dy, dx)`. Tick rate 20 Hz. Times from the server are milliseconds.

## Client → server

| message | meaning |
|---|---|
| `["hello", {name, cls, token, film?}]` | join. `cls` ∈ warden/kindler/nightjar. `token` = secret from localStorage that owns the name. |
| `["mv", seq, [x1,y1,x2,y2,...]]` | walk along this path (≤ 16 points). Replaces the current path. |
| `["stop", seq]` | stand still |
| `["sk", seq, skillId, tx, ty, targetId]` | use a skill aimed at world point (tx,ty). targetId = hovered entity or 0 |
| `["pick", lootId]` | pick up loot (must be within PICKUP_R) |
| `["use", "flask"]` | drink a flask |
| `["equip", invIndex]` / `["unequip", slot]` / `["dropi", invIndex]` / `["swap", a, b]` | inventory |
| `["sell", invIndex]` / `["buy", "flask", n]` / `["gamble", slot]` / `["reforge", invIndex]` | town NPCs (must be near them) |
| `["heal"]` / `["respec"]` | Hearthkeeper: free heal, paid respec |
| `["skillup", skillId]` / `["attr", key, n]` / `["talent", tier, choice]` | spend points |
| `["chat", ch, text, to?]` | ch: `say` (everyone), `party`, `w` (whisper to name `to`) |
| `["party", op, arg]` | op: `invite` id, `accept` id, `decline` id, `leave`, `kick` id |
| `["trade", op, arg]` | op: `req` id, `accept` id, `decline` id, `add` invIndex, `remove` offerIndex, `gold` n, `lock`, `unlock`, `confirm`, `cancel` |
| `["wp", waypointId]` | travel between woken waystones (must stand near one) |
| `["recall"]` | 3 s channel, then return to town (broken by damage/moving) |
| `["respawn"]` | when dead: wake at the Hearth |
| `["revive", playerId]` | raise a fallen ally (stand within 3 for 3 s) |
| `["inspect", playerId]` | ask for another player's gear |
| `["ping", clientMs]` | → `["pong", clientMs, serverMs]` |

## Server → client

| message | meaning |
|---|---|
| `["welcome", {id, time, realm, char, inv}]` | joined. `id` = your entity id |
| `["reject", reason]` | join refused (name taken etc.) |
| `["snap", t, self, adds, upds, rems, evs]` | world update, every tick (50 ms) |
| `["char", Char]` | character sheet changed |
| `["gx", xp, gold, flasks]` | frequent small updates |
| `["inv", {items, equip}]` | inventory changed (full) |
| `["cd", key, ms]` | cooldown started for skillId or `flask` |
| `["chat", {ch, from, fromId, text, cls}]` | chat line |
| `["sys", text, kind]` | system line / toast. kind: info, warn, loot, quest, boss, party |
| `["party", Party\|null]`, `["pinv", id, name]`, `["pm", [[id,x,y,hp,mhp,lvl,zone]...]]` | party state, invite, member positions (2 Hz) |
| `["trade", Trade\|null]`, `["treq", id, name]` | trade window state, trade request |
| `["dialog", npcKey, text]` | an NPC speaks |
| `["inspect", {id, name, cls, level, equip}]` | reply |
| `["pong", clientMs, serverMs]` | |

`snap.self = [x, y, hp, mp, st, ack, ageMs, speed, lockMs]` — `ack` = last input seq applied,
`ageMs` = time since it was applied, `speed` = current move speed, `lockMs` = remaining action lock.

`snap.upds = [[id, x, y, f, hp, st], ...]` only for entities whose state changed.

### Entities (`snap.adds`)

```
player  {id, k:'p', n:name, c:cls, l:level, x, y, f, hp, mhp, st, pid:partyId|0,
         look:[weaponVis, weaponTier, weaponRar, helmVis, helmRar, chestVis, chestTier, chestRar, offVis, offRar, trail]}
monster {id, k:'m', t:monsterKey, l:level, x, y, f, hp, mhp, st, el:0|1|2|3, n?:eliteName, af?:[affixKey]}
         el: 0 normal, 1 pack minion, 2 pack leader, 3 boss
npc     {id, k:'n', t:npcKey, x, y, f}
loot    {id, k:'l', x, y, g?:gold, fl?:1 (flask), it?:{name, rar, slot, base}}
object  {id, k:'o', t:'brazier', x, y, s:0|1}       (boss arena braziers: s=1 lit)
```
`st` is a bitmask of `ST` in shared/defs.js (DEAD, STUN, SLOW, BURN, PHASED, CHANNEL, MARKED, WARDED, TAUNT, BUFF, ROOT, ENRAGE, INVULN, SHIELD, DOWNED).
A player with `ST.DEAD` is lying on the ground waiting for revive/respawn. A dead monster keeps existing
for a few seconds as a corpse (st & DEAD) and is then removed.

### Events (`snap.evs`) — drive animation, effects and sound

```
["cast", id, skillId, dir, tx, ty, lock]        player starts a skill (lock seconds of animation)
["matk", id, key, dir, tx, ty, windup]          monster starts an attack that lands after `windup` s
        key: melee | leap | swoop | fuse | shoot | slam | raise | charge | nova | appear | fade |
             cleave | lance | eclipse | meteor | summon | roar
["hit", targetId, amount, flags, srcId]         damage / heal number. flags = HF bits (CRIT, DODGE, BLOCK, HEAL, DOT, FIRE, FROST, GLOAM)
["die", id, killerId]
["proj", pid, kind, x, y, vx, vy, ttl, ownerId, homingId]   kind: ember | arrow | thorn | hex | orb
["pend", pid, x, y, hit]                        projectile ended (hit = 1 if it struck something)
["aoe", kind, x, y, r, delay, dur, hostile]     circle on the ground. delay = seconds until it lands, dur = seconds it lingers.
        kind: quake | sunfall | hearth | snare | mark | barrage | stepburst | rally | whirl | heartnova |
              slam | blast | nova | molten | meteor | eclipse | safe | killburst
["cone", kind, x, y, dir, arc, range, delay, hostile]       kind: cleave | flare | bash | bosscleave
["line", kind, x1, y1, x2, y2, width, delay, hostile]       kind: charge | tumble | sunlance | bosslance
["tp", id, x1, y1, x2, y2]                      entity teleported: do not interpolate
["lvl", id, level]                              level up
["buff", id, key, dur]                          rally | mark | critnext | phoenix | enrage | ward | haste | recall
["say", id, text]                               chat bubble over a player
["drop", lootId, fromX, fromY]                  loot popped out of a corpse
["pick", lootId, playerId]
["rez", id]                                     player revived
["boss", key, a, b]                             phase (a = 1..3) | eclipse (a = seconds, b = lit brazier index) | eclipse_end | dead | reset
["way", waypointId, playerId]                   a waystone was woken
```
`hostile` = 1 when the shape will hurt players (draw it as a danger marker), 0 when it is friendly.

### Char

```
{ name, cls, level, xp, xpNext, gold, flasks, attrs:{str,dex,vit,wil}, attrPts, skillPts,
  skills:{skillId: rank}, talents:[c0,c1,c2] (-1 = not chosen), wps:[waypointId], quest:{i, n} | null,
  stats:{ hp, mp, dmg:[min,max], aps, crit, critDmg, armor, dr, dodge, block, move, regen, mpRegen,
          cdr, mf, gf, aoe, loh, thorns, ranks:{skillId: effectiveRank} } }
```
Items: see `shared/items.js` (`itemLines(item)` builds tooltip lines).

### Party / Trade

```
Party = { id, leader, members:[{id, name, cls, lvl}] }
Trade = { with:{id, name}, mine:{items:[item], gold, locked, ok}, theirs:{items:[item], gold, locked, ok} }
```
Trade flow: `req` → other side `accept` → both `add`/`gold` → both `lock` → both `confirm` → server swaps atomically.

## Client contracts (`client/src/state.js` → `G`)

`G` is the single shared state object. `net.js` owns it; renderer, UI and audio read it and subscribe with `G.on`.

Entity objects in `G.entities` have every field from the add message plus, maintained each frame by net.js:

```
x, y, f          interpolated position / facing (own player: predicted)
vx, vy, moving   velocity estimate (units/s) and whether it is walking
act              latest action: {type:'cast'|'matk', key, t0 (G.now seconds), dur, dir, tx, ty} | null
hitT             G.now when it last took damage (for flashes), hitDir
dead, deadT      st & DEAD, and when it died
born             G.now when it entered view
```

Events on `G` (`G.on(name, fn)`):

```
join                      after welcome
add(ent) / remove(ent)    entity entered / left view
ev(evArray)               every server event from snap.evs, unchanged (see Events)
localcast(skillId, dir, tx, ty, lock)   the local player started a skill (predicted; the echoed server "cast" for yourself is still delivered through ev)
char / inv / cd(key) / party / trade / zone(zoneId) / dead / alive
chat(msg) / sys(text, kind) / pinv(id,name) / treq(id,name) / dialog(npcKey,text) / inspect(data)
levelup(level)            the local player levelled
```

Module entry points (all called by `client/src/main.js`):

```
render/index.js  initRender(canvas, G)  renderFrame(dt)  resize()
                 screenToWorld(sx, sy) -> {x, y}        ground point under a screen pixel
                 worldToScreen(x, y, h) -> {x, y, on}    for UI anchoring
                 pickEntity(sx, sy) -> id | 0            entity under the cursor (generous)
ui/index.js      initUI(G)  updateUI(dt)  uiHit(ev) -> bool (pointer is over a UI panel)
audio/index.js   initAudio(G)  sfx(name, opts)
```

Actions the UI calls (`G.act`): `join(name, cls)`, `equip(i)`, `unequip(slot)`, `drop(i)`, `swap(a,b)`, `sell(i)`,
`buyFlask(n)`, `gamble(slot)`, `reforge(i)`, `heal()`, `respec()`, `skillUp(id)`, `attr(key,n)`, `talent(tier,choice)`,
`chat(ch,text,to)`, `party(op,arg)`, `trade(op,arg)`, `waypoint(id)`, `recall()`, `respawn()`, `flask()`, `inspect(id)`,
`castSlot(slot)` (use the skill in input slot 0–5 at the cursor).

## Shared timing rules (prediction)

- Basic attacks (`SKILLS[id].basic`): lock = `basicLock(aps)`, effect at `basicCast(aps)` (see shared/defs.js). Other skills use `cast` / `lock` from the table.
- While locked a player does not walk. A `mv` received during a lock is kept and followed when the lock ends.
- Dash skills (`charge`, `tumble`) move the caster with `dashStep` (shared/util.js) starting at `cast`; blink (`step`) lands at `blinkDest(...)`.
- `whirl` lets the caster keep walking at `moveMul` speed for its duration.
- Walking uses `followPath(world, e, speed, dt, PLAYER_R)` every 50 ms tick on the server; `speed` comes from `snap.self[7]`.

## Film realms

`["hello", {name, cls, token, film:{id, role}}]` joins a private, throw-away realm `id` (role `hero` or `extra`) with a
pre-levelled, pre-geared character that is never saved and can never meet real players.
In a film realm the hero may send `["film", "scene", n]`; the server stages scene `n` for the whole realm and
broadcasts `["film", n]`. Scenes: 0 town, 1 Ashen Fields outside the gate, 2 Drownwood elite pack, 3 Abbey, 4 the Eclipse Altar.

## Server CLI

`node server/main.js --port <n> [--data <dir>]` — serves `dist/` over HTTP and the game on `/ws`. Characters are stored in `<dir>` (default `./data`).

## Addenda (as built)

- Client → server `["talk", npcKey]`: ask an NPC for a line (must be near) → `["dialog", npcKey, text]`.
- Event `["look", id, lookArray]`: that player's visible gear changed (entities are never re-added for it).
- Event `["pty", playerId, partyId]`: a player's party changed.
- Event `["buff", id, key, dur]` also carries `whirl`, `flask`, `revive`.
- The local player is a normal player entity in `snap.adds`; its position comes from `snap.self` plus prediction.
- After a skill lock the remaining path is resumed; `whirl` does not lock; dash length is the aimed distance (min 3 for
  `tumble`, 4 for `charge`).
- A player standing inside the town walls deals no damage and takes none.
- `GET /status` → `{players, monsters, film, tickMs, uptime}`.
