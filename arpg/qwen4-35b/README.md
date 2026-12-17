# Cinderreach

A browser-based **isometric action RPG** in the spirit of Diablo II / Torchlight, with a real
**authoritative multiplayer server**, three classes, several areas, monsters, a boss, randomised
loot, parties, trading, chat, and persistence. Everything — art, animation, and sound — is
generated in code at runtime. There are no downloaded assets and no network access is required
after the build step.

---

## Quick start

```bash
./build      # installs deps (first run) and bundles server + client + bots into dist/
./run        # serves the game at http://127.0.0.1:8080/   (add --port N to choose)
```

Open the printed URL in a browser to play. The server and the WebSocket live on the same port.

### Bots

```bash
./bots --count 4            # 4 AI players join over the real websocket and play for 60s
./bots --count 40           # 40 AI players
./bots --port 8080 --seconds 30 --verbose
```

Bots connect with the same protocol a human client uses (hello → move → portal → fight → loot →
sell). They print a JSON summary: `{joined, kills, loot, deaths, errors}`.

### Film mode

```
http://127.0.0.1:8080/?film=1
```

The game plays **itself**: a character wakes in Emberhold, walks out the North Gate, fights in the
Ashen Fields, loots, levels up, and returns to town. Useful for recording a hands-off demo.

---

## What to try first

1. `./build && ./run`, open the URL, pick a class, and press **Enter** to name yourself.
2. Walk north to the **North Gate** and click it (or walk onto it) to enter the Ashen Fields.
3. Click a monster to target it, **Space** to attack, **1–6** for skills, **P** to drink a potion.
4. Pick up glowing drops, open **I** (inventory) to equip, **C** for your character sheet.
5. Talk to vendors in town to **buy/sell**; form a **party** and **trade** with other players.
6. Push deeper toward the **Sunken Hollow** and the **Hollow King** once you are strong enough.

### Controls

| Input | Action |
|---|---|
| `WASD` / click ground | move |
| click monster / `Space` | attack (target or facing) |
| `1`–`6` / click skill bar | use skill |
| `P` | drink potion |
| `I` / `C` | inventory / character |
| `Enter` | chat (`/p`, `/trade <name>`, `/accept`, …) |
| `Esc` | close panels |

---

## Classes

- **Warden** — the Bulwark of Emberhold. Sword + shield, defensive, crowd control.
- **Emberwright** — keeper of the last flame. Staff, fire and frost damage over time.
- **Nightblade** — the quiet between heartbeats. Dagger, shadows, poison, burst.

Each class has its own skill tree (unlocked by level) and a choice of **boons** on level-up.

## Areas

`Emberhold` (town) → `Ashen Fields` → `Sunken Hollow` → `Cinder Wastes` → the `Hollow King`'s
throne. Portals connect them; deeper areas gate on level.

---

## How it works

- **Server (`src/server/`)** is authoritative: a 20 Hz simulation tick, 15 Hz snapshots, server-side
  combat, loot, XP, and persistence to `data/save.json` (atomic writes, saved on a timer, on
  disconnect, and on shutdown). Clients predict their own movement and reconcile against snapshots.
- **Client (`src/client/`)** is a hand-rolled WebGL2 isometric renderer plus a DOM HUD. Character
  sprites, world art, ground textures, item icons, and all sound are **procedurally generated** in
  `art.ts`, `chars.ts`, and `audio.ts` — no image or audio files are shipped.
- **Shared (`src/shared/`)** holds the config (classes, skills, monsters, areas, loot tables), the
  message protocol, and deterministic prop/collision layout used by both server and client.
- **Bots (`src/bots/`)** are a headless client over the same WebSocket protocol, used to smoke-test
  the server under load.

Build tooling is esbuild (`build.mjs`); the project is TypeScript, bundled to `dist/`.

---

## Honest notes / known limits

- **Bot kill rate is modest.** Bots reliably join, path, portal, survive, pick up loot, and sell
  without errors or crashes (including 40 at once), but they spend much of their time walking and
  play conservatively, so absolute kill counts in a short run are low. They are a load/protocol
  smoke test more than a tuned AI.
- **Film audio** relies on the browser allowing autoplay; the recording harness should permit it.
  The sound engine itself is verified.
- **Multiplayer features** (party, trade, chat, persistence, reconnect-by-token) are implemented and
  exercised by the server, but not exhaustively stress-tested beyond the bot runs.
- Some balance values (drop rates, monster damage vs. early players) are first-pass and may feel
  rough; the boss "remembers" players who have killed it, which is intentional but easy to miss.
- No account system: characters persist by a per-browser token in `data/save.json`.

---

## Layout

```
build            install deps + bundle          run            serve the game
bots             run AI players against a server
build.mjs        esbuild bundling
src/shared/      config, protocol, props, util  (server + client + bots)
src/server/      authoritative game + http/ws entrypoint + persistence
src/client/      WebGL2 renderer, HUD, procedural art/audio, film autopilot
src/bots/        headless protocol client
data/save.json   persisted characters + boss memory (created at runtime)
```