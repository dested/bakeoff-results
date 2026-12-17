# Marble — an endless bounce

A one-page endless runner in which a glass marble never stops bouncing. You do not
control the bounce; the bounce is the beat. You only control *where it lands*.
Steer with the mouse (desktop), a finger (phone), or ←/→ / A/D. Every landing is a
landing you chose, and every death was a landing you didn't.

## Run it

    ./build            # sanity-checks the tree: 24 seeded worlds, 300 bounces each
    ./run --port 8123  # serves the game at http://localhost:8123

No dependencies, no build step, no network access at runtime. Open the URL and play;
sound starts on your first click or keypress (browser autoplay rules).

## What to try first

- Watch it bounce for five seconds without touching anything. The marble drifts, the
  floor behind it crumbles, and you'll see why steering matters.
- `?seed=42` — a fixed world. Seeds are integers (or any number); the same seed always
  builds exactly the same track.
- Hold the mouse hard left or hard right: the marble leans into the steer and the whole
  arc bends. Release and it coasts.
- Chase the amber beads. They sit on the ideal arc, so collecting one means you took the
  perfect line. Beads are +2; grazing a spike or saving an edge landing is +1.
- `?film=1` — the built-in self-playing film. The bot plays seed 4711 forever at
  1920x1080 with sound. Useful for recording, or just for watching it play itself.
- In the console: `__marble.solve(7, 300)` plays a seed headlessly for 300 bounces and
  reports `{ survived, bounces, reason }`. This is how the worlds were checked for
  fairness; run it on any seed you doubt.

## How it is put together

- `src/core.js` — physics constants (gravity, bounce beat, jump impulse) and shared math.
- `src/world.js` — the seeded track generator. Every transition is checked against a
  survivability bound (given the marble's speed and the flight time, can it actually
  reach the next slab?) and repaired if not, so no seed is unfair by construction.
- `src/game.js` — the simulation: the bounce beat, landings, side scrapes, spikes, beads,
  the crumbling floor that chases you, scoring, and deaths.
- `src/bot.js` — a steering model with human-limited acceleration (proportional control,
  no instant direction changes), plus `solve()`. The bot is what `?film=1` plays with.
- `src/render.js` — everything drawn in code: a fired-clay world, terracotta slabs,
  dunes, grain and vignette. No images, no fonts loaded from anywhere.
- `src/audio.js` — WebAudio, fully synthesized: a thock on every bounce, a pentatonic
  line that follows the bounce beat, reverb, and an ambient pad.
- `server.mjs` — the zero-dependency static server that `./run` uses.

## Honest, unfinished work

- Portrait phones are cramped: the marble is small and you see roughly two slabs ahead.
  Landscape is the intended phone orientation.
- Sound needs one browser gesture before it starts (autoplay policy). `?film=1` assumes
  the recording environment permits autoplay; otherwise the film plays silently.
- The difficulty ramp plateaus around 260 bounces. Past that worlds stay hard but stop
  getting harder.
- No pause menu, no settings, no online leaderboard — just a local best score
  (`localStorage`, key `marble.best.v1`).