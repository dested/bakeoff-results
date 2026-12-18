# Wickhollow

*The sun has not risen in a generation. The last town huddles around the Great Wick, a lantern-tower whose flame keeps
the Gloam at bay. Beyond the gate: ash fields, a drowned mire, ember vaults — and the Moth Cathedral, where the Pale
Matriarch is eating the light.*

Wickhollow is an online action RPG for the browser in the spirit of the isometric ARPGs of around 2000. Type a name,
pick a class, and walk into a town where everyone else who is online is standing around too. Go out through the gate,
fight, find better things, come back and show them off.

Everything — models, props, effects, icons, music and sound — is generated in code. There are no downloaded assets,
and nothing is fetched from the internet at runtime.

## Running it

```
./build                 # npm install + bundle the client (needs the npm registry once)
./run --port 8080       # serves http://127.0.0.1:8080/ and the game server (WebSocket at /ws)
./bots --port 8080 --count 4 --seconds 60
```

`./bots` joins that many headless players over the real WebSocket protocol (the same messages the browser sends).
Each one leaves town, fights, picks up loot, recalls home when its trip is done or its pack is full, sells, and goes back
out. When the time is up it prints `{ "joined": n, "kills": n, "loot": n, "deaths": n, "errors": n }`.

`http://127.0.0.1:<port>/?film=1` plays a 60-second film: a party of four real network clients (the page itself plus
three companions it connects) meets in the square, takes the waypoint to the Cinder Vaults, fights through a few packs,
recalls and takes on the Pale Matriarch. It is the actual game running.

Characters are saved in `data/chars/*.json` (override with `WICK_DATA=/some/dir`). Saves are written within about a
second of any change and on shutdown, so characters survive disconnects and restarts. If the connection drops or the
server restarts, the page reconnects by itself and puts you back in town with everything you had.

## What to try first

1. Make a **Lampwright** and a friend a **Warden**. Click the friend's name (or the friend) → *Invite to party*.
2. Walk out of the south gate into **the Ashen Furrows**. Click monsters to attack; right-click and **Q W E R** use
   skills aimed at the cursor. Level up, then press **K** to spend skill points and, at levels 4, 8 and 12, choose an
   Oath that changes how your class plays.
3. Watch the ground: **red shapes fill up** before big attacks land. Step out.
4. Press **T** to go home, sell loot to Bettany, gamble at Veiled Ysolde's, reforge at Harrow's, put treasures in your
   stash. Shift-click an item to show it off in chat; click someone to inspect or trade.
5. Use the waypoint's *Return* button to go back where you were. Push on through the Mire and the Vaults to the
   **Moth Cathedral**. When the Matriarch drinks the light, the braziers die — stand by them together to rekindle them,
   or the dark eats you.

## Controls

| | |
|---|---|
| Left click | move / attack / talk / pick up (hold to keep moving); Shift+click attacks in place |
| Right click, Q, W, E, R | skills, aimed at the cursor |
| 1 / 2 | healing draught / wick oil |
| T | return to town (1.6s) |
| I, K, C, H, L, O | inventory, skills & oaths, character, help, the Roll of Lamplighters (who is online + hall of fame), settings (volume, mute, graphics) |
| Enter | chat (`/p ` for party chat); click a name in chat to invite / trade / inspect |
| Mouse wheel | zoom · Alt toggles item labels · G cheers |

## The game

**Classes** (6 skills each, ranks 1-10, plus three two-way Oath choices at levels 4/8/12):
- **Warden** — melee shield-bearer. Cleaving Strike, Shield Bash (stun, interrupts charges), Ironfall Leap, Rallying
  Cry (party buff + taunt), Iron Whirl, Earthsplitter. Resolve regenerates by hitting things.
- **Stalker** — ranged hunter. Quick Shot, Fan of Arrows, Tumble (invulnerable roll, guaranteed crit after),
  Snare Trap (root), Gloam Bolt (pierces shields), Arrow Storm.
- **Lampwright** — fire and light. Ember Bolt, Flare (stun nova, double damage to Gloam creatures), Kindle Life (party
  heal), Wick Step (blink), Sunpillar, Lantern Sentinel (turret that also keeps the dark away in the boss fight).

**World** — town (safe), then three wild zones that get harder (levels 1-4, 4-8, 8-12), then the boss arena.
Waypoints attune when you enter a zone. Packs respawn when nobody is near.

**Monsters** (13 kinds + boss), each asking for a different answer: shambling Husks, erratic Carrion Crows,
Strawmen that stand still until they leap (step out of the circle), Harvesters with a slow wide scythe sweep,
Bloaters that burst into poison when killed, Wisps that blink away and throw slow homing orbs, Mire Hags that heal their
pack (kill first), Lurkers that tunnel under you, Cinder Imps that kite, Kiln Golems that telegraph a line charge (and
stagger if they hit a wall), Ember Knights whose tower shield blocks frontal damage (flank, pierce, or stun them),
Cocoons that keep birthing Ash Moths. **Pack leaders** are named, bigger, with modifiers (Fire-Touched, Frostbound,
Swift, Stoneskin, Bloodthirsty, Rallying) and better loot. Each wild zone ends with a named **guardian** in front of
the way onward — Old Gristle, the Last Reaper; Mother Sallow of the Drowned; the Kiln-King — with an escort, extra
modifiers, guaranteed Rare-or-better drops and a server-wide announcement when they fall.

**Gloam Surges** — every few minutes, in a wild zone with players in it, the Gloam surges at a nearby lantern
shrine. Waves of monsters march on it for 45 seconds and drain it when they reach it. Hold it and it bursts into a
shower of loot (and XP) for everyone who helped; lose it and the dark keeps the ground. It is announced to the whole
zone and marked on the minimap — a reason to run over and help strangers.

**The Pale Matriarch** has three phases: claws, wing buffets (cone + knockback), dust novas (stand close or far) and
dives across the arena; at 66% she eats the light — braziers go out, the darkness burns everyone who isn't near a lit
brazier or a Lantern Sentinel, and players have to rekindle them while she hunts; at 33% she frenzies and fills the
room with spiralling dust. Her health scales with the number of fighters. Her kill is announced to the whole server.

**Loot** — Common, Charmed, Rare, Fabled and Wickforged (unique) items with rolled affixes (life, damage, crit, attack
speed, movement, resistances, life steal, +skill ranks, cooldowns, light radius, better loot, …) and *powers* that change
how you play (projectiles chain, kills explode, attacks burn or slow, skills echo, cheat death, …). Weapons, off-hands,
helms, body armour, gloves and boots change your character's silhouette; higher rarities glow. Item level gates tiers
and level requirements. Keep it, sell it, gamble for more, reforge it, stash it, trade it, link it in chat.

**Together** — parties (up to 6) share XP with a group bonus, see each other on the minimap and in party frames, and
can pull a fallen friend back by standing over them. Chat is server-wide with speech bubbles; trading is a two-sided
window where any change un-accepts both sides; inspect shows another player's gear. The Roll of Lamplighters (L)
lists everyone online and the greatest characters ever saved; Matriarch slayers wear a ☾ on their nameplate, and when
she falls the Great Wick in town flares for everyone. Lamplighters walk the square tending the lamps.

## How it's built

- `server/` — Node. One authoritative world at 20 Hz: zones, monsters and their AI (`ai.js`), skills (`skills.js`),
  loot (`loot.js`), sessions, inventory, trade, party, persistence (`world.js`). Clients only send intents (move to a
  point, use skill X at a point, pick up item N, …). Movement is client-predicted and server-validated: the server keeps
  a movement budget from the character's real speed and the map, and corrects anyone who moves too fast, through walls,
  while stunned or while casting. Cooldowns, resources, ranges, damage, drops, gold and item ownership are all
  server-side; messages are size- and rate-limited. Interest management sends only what's within view.
- `client/` — Three.js renderer (instanced props, dynamic light pool, shadows, bloom, prop fading around the player),
  procedural models with procedural animation (`render/models`), particle/telegraph system (`render/fx`), props and
  ground textures (`render/props.js`, `render/ground.js`), Web Audio synthesis for every sound and the generative music
  (`audio.js`), DOM UI (`ui.js`). Remote entities are interpolated ~110 ms behind the server.
- `shared/` — data (classes, skills, monsters, items), stats, the tile grid with collision/LOS/A*, and the bot brain
  used both by `./bots` and by the film.

## What is unfinished / honest notes

- One world instance: everyone shares the same zones, monsters and boss (her health scales with the number of fighters;
  pack respawns speed up when a zone is crowded). There are no private game instances.
- One boss, three guardians, thirteen monster kinds. No crafting beyond reforging, no item sets, no inventory tetris
  (the pack is a 40-slot grid), no stash tabs.
- Balance was tuned with headless bots and short scripted sessions, not with long human playtests. Expect rough edges
  in the numbers, especially for parties larger than four and for levels past ~15.
- Everything here was developed and checked with software WebGL (SwiftShader) at a few frames per second; it has not
  been watched running at full frame rate on a real GPU by me. The film's timing was rehearsed headless at real speed.
- Near the end of development the sandbox lost WebGL entirely, so the last few client changes (the settings panel, the
  help text, a deeper interpolation buffer, frame-time clamping) were checked by building and reading the code, not by
  running them in a browser. Server-side changes after that point were exercised with the bots.
- Film mode spawns temporary showcase characters (level 14, good gear, a damage bonus so the fight fits in a minute).
  They are never saved, can't trade, sell, drop, stash or party with normal characters, and anything they cause to drop
  can only be picked up by other film characters.
- Sound needs the browser to allow audio; if autoplay is blocked it starts on the first click or key press.
- Desktop Chrome with mouse and keyboard only; no touch controls.
