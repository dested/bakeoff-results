# Bellwake

Veyr swallowed the sun. The last town keeps its lanterns burning. Take the east road, hunt the crowned keepers and ring the bells again.

Bellwake is a drop-in, cooperative browser ARPG. There is one continuous, shared world on each server. The meshes, character rigs, scenery, light textures, effects, interface art, music and sound effects are made in code here. Three.js supplies the 3D engine and ws supplies WebSockets. No art, fonts or audio files are fetched.

## Start

Use Node 24 and npm on Linux. Run the following in this folder.

```sh
./build
./run --port 8000
```

Open **http://127.0.0.1:8000/** in desktop Chrome with WebGL2. Everyone using that server joins the same world. The server listens on all interfaces for LAN play. Only the build needs internet. Choose a class and type a name to create a hero. The Continue button returns to your last hero. Additional saved heroes appear in a selector.

**Film** — Open **http://127.0.0.1:8000/?film=1**. It plays automatically. Rook, Yarrow and Mira are three fresh clients in the same world, starting at level one. They form a company, follow the road, spend points, equip drops, fight Veyr and try to return together. Combat, loot, timing and the outcome depend on the live world. For unattended sound, Chrome must allow autoplay with audio. The game starts its Web Audio context immediately in film mode. In a browser that blocks autoplay, clicking the speaker or interacting with the game enables sound.

## First expedition

- **Vanguard** is forgiving up close. Use Breakwater to close the gap, Sunwheel to clear a pack and Oath of Iron when your friends need cover.
- **Wayfarer** can keep shooting on the move. Catch a group in Briar Trap, then follow with Starfall.
- **Oracle** chains damage between foes. Call Tempest over a crowd and use Vespers to heal the company.
- Hold **D** to reach the gate. Hold **E** near the first pack and try **1** and **4**. Step away from orange circles before they fill. Blue rings mark shields, haste, evasion or stun. Death returns you to Lantern Rest after four seconds with your gear.
- Walk over loot. It is personal. Gold and experience arrive on kill credit. Select an item under **I** to compare and equip it. Salvage in the field or sell for full value in town. In town you can forge a packed item five times, commission level-matched rare gear at the striped stall or click a hero to inspect their kit. The bulk sale button sells all unmodified white and green items in your pack.
- Each level through 25 grants a skill point. Each crowned keeper also unlocks a choice of blessing and a town travel destination. Use **K** to spend points and choose blessings. You can change blessings freely in town or pay 45 gold to reset ranks.
- Watch for gold rings north and south of the main road. Light a lantern with **F**, defeat three waves within 47 seconds and stand inside its circle for the reward. Anyone nearby can join in. First clears at the abbey lanterns grant relics.
- In the Choir of Ash, move out for the shattering wave and back **inside** the safe eye of the eclipse. Veyr calls reinforcements as his health falls. Defeating him brings daylight to everyone for a while. Clear all four hunts on a toll to unlock the next. Change tolls in town under **J**. Higher tolls reduce your damage and increase damage taken, gear levels, experience and gold. Friends can choose different tolls and still hunt together.

## Controls

| Input | Action |
| --- | --- |
| WASD or click ground | Move |
| Click enemy | Pursue and attack |
| Hold E | Attack the nearest enemy in reach |
| 1, 2, 3, 4 | Use class skills toward the cursor |
| Right mouse | First special skill |
| Space | Dodge in your movement direction or toward the cursor |
| Q | Drink your refillable flask |
| F | Collect nearby loot or light a lantern |
| T | Channel a return to town. Movement cancels it |
| I, K, J | Pack and forge, skills, journal and travel |
| P | Inspect heroes, invite to a company, leave or propose a trade |
| Enter | Chat. Prefix a message with `/p ` for company chat |
| Mouse wheel | Zoom |
| H, Esc | Field guide and character selection, close panel |

Companies of up to six share nearby kills and get a 25% experience bonus. Both traders need to be in town. Select one packed item and/or enter gold, press **Offer selection**, check both offers and confirm. Any change clears both confirmations.

## Bots

Start the server first. In another terminal run either command.

```sh
./bots --port 8000 --count 4 --seconds 30
./bots --port 8000 --count 40 --seconds 60
```

These are ordinary WebSocket clients. Each bot creates a hero, steers through the gate, hunts, collects drops, uses recall and repeats while time remains. Allow time for the trip. Standard output is one JSON object with `joined`, `kills`, `loot`, `deaths` and `errors`. Kills count server-awarded credits across players, including shared kills. Loot counts actual gear pickups. Errors count rejected joins and unexpected connection closures.

## How it works

- The Node server owns movement, bounds, monsters, timers, stats, inventory, trade and rewards. Its simulation runs at 30 Hz with 15 snapshots per second, interest filtering and short input expiry. Movement packets express direction. The browser predicts local motion, smooths corrections and interpolates remote entities. The bot and film controllers share the public command protocol.
- Heroes are stored in SQLite beneath `saves/`. A random bearer key for each hero stays in that browser's local storage for the exact origin. Reconnects start in town. The server checkpoints every two seconds, on disconnect and on normal shutdown. Trades check both packs and balances, require matching offer revisions and persist together.
- `public/shared.js` contains class and world definitions. `mesh.js`, `land.js`, `actors.js` and `view.js` build the world. `effects.js`, `icons.js`, `sound.js` and `hud.js` handle feedback. `game.js` is the browser client. `pilot.js` drives both automation modes.

## Limits

This is a compact world with repeatable hunts. There is no account service, password recovery, cross-device login, PvP or private instancing. Losing browser storage loses the key. Use a trusted network. The included HTTP server does not terminate TLS. Chat, parties, dropped gear, active encounters and world time are transient. A hard crash can lose changes since the last checkpoint. The gate and world bounds constrain movement, but scenery such as trees and buildings is decorative and can be walked through. Click movement steers through the gate without full terrain pathfinding. In a crowd, nameplates and combat effects can overlap.
