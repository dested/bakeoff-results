# Developer tools

Run these against a running server (`./run --port N`; most also work with `CANDLEWICK_DEBUG=1` for the developer `dbg` message).

* `soak.mjs <port> <seconds> <class>` — one Brain-driven hero, prints level/kill progress every 20 s.
* `persist.mjs` — starts its own server on :8130, checks hero persistence across disconnect, `kill -9`, graceful restart and wrong-key rejection.
* `skilltest.mjs` — in-process: casts every skill × mod × rank on the real server code and fails on any exception.
* `montest.mjs` — in-process: runs every monster kind's AI and prints the abilities it used.
* `equip.mjs`, `chest.mjs` — protocol-level checks of equipping two-handers and opening a Lantern Cache.
* `bossrun.mjs <port> <heroes> <seconds>` — a group of boosted bots fight Orvane (`GOD=1` for invulnerable bots).
* `cheat/` — the adversarial test scripts used to harden the server (speed hacks, gold exploits, trade dupes, malformed input, path traversal…). `node tools/cheat/<name>.mjs <port>` prints PASS/FAIL lines.
