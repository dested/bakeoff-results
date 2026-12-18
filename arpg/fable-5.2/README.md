# Lasthearth

*The sun was eaten. One fire still burns.*

Lasthearth is an online action RPG that runs in the browser. Type a name, pick a class, and you are standing in
the last lit town in the world next to everyone else who is online. Go out through the Cinder Gate, fight what the
Gloam sends, find better things, come back and show them off.

Everything is original and made in code: the world is generated, the models are built from primitives in three.js,
every sound and all the music are synthesised with the Web Audio API. There are no downloaded assets and nothing is
fetched from the internet at run time.

## Running it

```
./build                 # npm install (ws, three, esbuild) + bundle client, server and bots into dist/
./run --port 8080       # serves http://127.0.0.1:8080/ until stopped   (optional: --data <dir>)
./bots --port 8080 --count 4 --seconds 60     # prints { joined, kills, loot, deaths, errors }
```

`http://127.0.0.1:8080/?film=1` plays a 60 second self-running film (see below). `http://127.0.0.1:8080/status`
shows player count and server tick time. Characters are saved as JSON in `data/chars/`.

A prebuilt `dist/` is committed too, so `./run` works even if the package registry cannot be reached.

## What to try first

1. Pick a class, type a name, **Enter the Gate**. The name is yours: a secret token kept in the browser's
   localStorage owns it, and the character is on the server (level, gear, quest, gold, waystones).
2. Walk north (hold the left mouse button) through the gate into **the Ashen Fields**. Left click attacks, right click
   and `1`–`4` are your other skills, `Q` drinks a flask, `T` recalls to town, `Shift` attacks in place, the mouse
   wheel zooms. `H` shows all controls.
3. The quest tracker under the minimap always says which way to go (and the minimap shows a gold marker).
   Kill eight Husks for the first quest, then look for a **named pack leader** (bigger, glowing, with an affix under
   its name). Red shapes on the ground are about to hurt: walk out of them.
4. Loot drops for you personally. Blue, yellow and orange beams are worth walking to. `I` opens the bag; right click
   equips, and the tooltip compares against what you are wearing. Sell the rest to Marrow, gamble with Old Sable,
   reforge a good base with Brannoch, heal (free) or forget your build (paid) with Ione.
5. Spend points: `C` for attributes, `K` for skill ranks and the either/or talents at levels 3, 6 and 9.
6. Click another player: invite to party, trade, inspect. Parties share experience with a bonus, see each other on
   the map, can raise each other when someone falls (click the fallen ally), and several skills only make sense
   with friends (the Warden's taunting Rallying Cry, the Kindler's Hearthfire, the Nightjar's Deathmark).
7. Follow the road: the Weeping Bridge waystone, **the Drownwood**, the Abbey doors, **the Sunless Abbey**, the
   Nave, and at the end **Oruun, the Sun-Eater**. When the light dies, run to the brazier that still burns.

## What is in it

**Classes** (six skills each, ranks to 10, three talent choices, four attributes)

| | plays like | skills |
|---|---|---|
| **Warden** | stands in the pack, builds spirit by hitting | Cleave, Shield Bash (stun + knockback), Bulwark Charge, Rallying Cry (taunt + party damage reduction), Hearthquake, Cinderwhirl |
| **Kindler** | fragile, burns areas, heals the party | Ember Bolt, Flare, Cinder Step (blink), Hearthfire (heal zone), Sunfall (delayed meteor), Sunlance (piercing beam) |
| **Nightjar** | fast, long range, never where the claws land | Loose, Volley, Tumble (invulnerable roll, next shot crits), Snare, Deathmark (everyone deals +25%), Nightfall |

**World** – one continuous map, no loading: Lasthearth → the Ashen Fields (levels 1–4) → the Drownwood (5–8) →
the Sunless Abbey (9–12) → the Eclipse Altar. Four waystones to wake and travel between.

**Monsters** – thirteen kinds that want different answers: Husks (numbers), Cinder Hounds (telegraphed leap),
Ashwings (hit and run), Cinderbloats (burst when they reach you *or* die, and hurt their friends), Thornspitters
(kite you), Mire Witches (raise the dead, mend the living – kill first), Rootlings (swarm), Bog Brutes (huge slam you
must walk out of), Vigil Knights (block from the front), Gloam Wraiths (untouchable while faded, appear behind you),
Bell Chanters (ward everything near them), Gloam Eyes (slow homing orbs). Packs have a named leader with one of five
affixes (Molten, Swift, Warding, Vampiric, Gloamtouched).

**The boss** – Oruun has three phases: cleaves, lances and meteors with ground telegraphs, summoned adds, and at 66%
and 33% **the Eclipse**: the arena goes dark, three of the four braziers die, and anyone not standing by the one still
burning when the light returns takes most of their life. His life scales with the number of people in the arena.

**Loot** – four rarities (Common, Kindled, Blazing, Sunforged), ~25 kinds of rolled affix, 14 Sunforged items with
rule-changing powers (extra arrows, forking bolts, a trail of fire, returned blocks…). Weapons, shields, helms and
armor show on your character. Item level follows monster level, so the next area always has better bases.

**Server authority** – the server simulates everything at 20 Hz; the client only sends intent (a path, a skill and an
aim point, "pick up that", "sell slot 3"). Movement speed, cooldowns, spirit, ranges, damage, drops, gold, trades and
vendor distance are all decided and checked on the server; trades are validated and swapped atomically; chat is
rate-limited and rendered as text. The client predicts its own movement with the same code the server runs and
reconciles, and other entities are interpolated, so it stays smooth with 100 ms of lag.

**Persistence** – characters are written to disk on change (every 15 s), on disconnect and on shutdown, so they
survive a dropped connection and a server restart. Reconnecting with the same name and token resumes the character.

## The film

`/?film=1` joins a private, throw-away copy of the world with a pre-levelled Kindler and four companions (extra
connections opened by the same page, each played by the same bot brain the `./bots` program uses). The server stages
four scenes for them — the town, the Ashen Fields, a named pack in the Drownwood, and Oruun with one Eclipse — and it
all runs through the real server, protocol, renderer and audio. Film characters are never saved and cannot meet real
players. In the film realm the party takes reduced damage and the boss's life and timing are fixed so the fight fits.

## The bots

`./bots` opens real WebSocket connections and plays through the same protocol as the browser (`client/src/net.js` +
`shared/brain.js`): leave town, fight, pick up loot, equip upgrades, spend points, go home to sell and buy flasks.

## Layout

```
shared/   game data, world generator, movement / pathfinding (used by server, client and bots)
server/   main.js (http + ws + persistence), realm.js (simulation, replication), player.js (skills, inventory),
          monsters.js (AI, affixes, boss), social.js (chat, party, trade), items.js (loot), film.js (film director)
client/   src/net.js (prediction, interpolation), input.js, render/ (three.js), ui/ (DOM), audio/ (Web Audio), film.js
PROTOCOL.md   the wire protocol
```

## How it was checked

There was no way to play it by hand on a real GPU in the build environment (software GL only, a fraction of a frame
per second), so everything was verified by scripts against the real server:

- `./bots` with 4 and with 40: all join, fight, loot, return to town, 0 errors; server tick 4–10 ms of its 50 ms budget.
- A cheat suite (19 checks: forged gold/level/skill/talent messages, speed, teleport, name theft, trade dupes,
  out-of-range selling and waystones, floods, malformed input): all rejected. It found one real dupe (reconnecting
  restored gold that had just been traded away), which was fixed.
- Kill -9 of the server mid-session: characters come back with their level, gold, quest and gear.
- A headless three-player fight against Oruun: both Eclipses, all phases, the kill and the loot, no server errors.
- Movement prediction through a delay proxy: with 100 ms added each way (±20 ms jitter) the mean prediction error was
  0.11 world units with no hard corrections.
- Party, trade, vendor, gambling, reforging, waystones, respec: driven through the real page UI against a second client.
- Screenshots of the real client in every zone and of the film at intervals.

## What is unfinished — honestly

This was built in one sitting that lost about five and a half of its eight hours to an outage, so the last pass of
polish and play-testing is much thinner than planned:

- **Nobody has played it with a mouse on a real GPU.** Input, camera feel, frame rate and sound were checked by
  scripted events, draw-call counts and signal measurements, not by a person playing at 60 fps. Expect rough edges
  there that a ten-minute play session would have caught.
- **Balance is first-pass.** Numbers were reasoned and bot-tested, not tuned by people over hours. Bots almost never
  die in the first two zones, so they are probably on the easy side for a careful player; the Abbey and the boss
  were tested far less.
- **Models are simple.** Characters and monsters are built from primitives with procedural animation; they read as
  distinct silhouettes but are not detailed. Gloves, boots, rings and amulets do not show on the character.
- **Skill effects** differ in colour, shape and sound, but they are modest: rings, arcs, beams and particle bursts.
- **Monsters mostly steer straight at you** and only path-find around an obstacle after getting stuck for a moment.
- **No player-versus-player**, no guilds, no shared stash, one character per name, no account system beyond the
  browser-held token (clear localStorage and that name is lost to you).
- **The sound has never been heard by a human**: it was checked by measurement (levels, spectra), not by ear.
- **Film sound** depends on the browser allowing audio without a click; the page starts audio immediately and keeps
  retrying, but a browser with a strict autoplay policy will stay silent until the first input.
- Kick, decline, inspect and whisper exist but were not exercised end to end. Bots do not use waystones, trade or party.
