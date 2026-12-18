# Physarum — a living slime mold you can play with

A full-window Physarum (slime mold) simulation running entirely on the GPU with WebGPU.
Up to **8.4 million agents** (2²³) each follow only local rules: sense the trail map ahead,
left and right, turn toward the best smell, step forward, and drop a bit of trail.
The trail map blurs and fades every step. Veins, lace, foam-like cells and
travelling fronts emerge from that alone — nothing about the pattern is drawn by hand.

## Run

```
./build            # nothing to compile; checks the files are present
./run --port 8080  # serves ./public on http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/` in desktop Chrome / Edge (WebGPU required).
`?film=1` plays a 60-second hands-free demo (the autopilot uses every tool, with sound).
`?agents=2000000` forces a different agent count.

## What to look for on first open

The world opens already formed: each species holds a territory sown with spores and a few dense
colonies bursting outward. Within seconds the territories push into each other and each one grows
its own texture.

## The four species

Each species writes its own trail channel and reads all four with its own weights, so they
are told apart by *how they move* as much as by colour:

| colour | name | behaviour |
|---|---|---|
| amber | vein | classic Physarum: medium sensors, builds thick branching transport veins |
| cyan | lace | narrow, long-range sensors and fast — long straight filaments and webs |
| rose | cells | wide, short sensors and sharp turns — a foam of pulsing cells |
| lime | hunter | follows the *other* species' trails (and only loosely its own), so it streams along their veins; every other species avoids it |

The three "prey" species avoid each other's trails, so they carve territories with sharp borders.
Sensor distance breathes slowly (each species with its own phase) so the cells pulse, and
sensor angles drift over minutes so the network keeps reorganising.
A gentle population balance keeps all four alive: an over-represented species occasionally
loses an agent, which is reborn beside a living member of the rarest species — so colonies
*grow* where they already are; a species that has nearly died out re-nucleates as a new colony.

## What to do

Drag on the canvas (mouse, pen or touch). The pill at the bottom picks the tool; it fades
away when you stop moving the mouse.

- **Feed** (1) — scatter food. Every species is drawn to it within a second; they eat it as they cover it.
- **Cut** (2, or right-drag) — a blade: wipes the trail, throws agents out of its path and leaves a dark repellent scar that fades over a few seconds. Watch the network heal across it.
- **Swirl** (3) — a vortex that drags agents and stirs the trail field.
- **Seed** (4–7, or the coloured dots) — recruit agents into a new colony of that species, which bursts outward.
- Mouse wheel or `[` `]` — brush size. `M` sound, `R` new world, `H` hide the toolbar.

**Try first:** cut a line straight through a thick amber vein and watch it reconnect; seed a lime
hunter in the middle of a rose colony; draw a long line of food between two colonies.

If nobody touches it for ~20 s, small natural events happen by themselves (a spore burst of the
rarest species, a food drop, a gust), so it never sits still.

## Sound

Generative Web Audio: one drone voice per species whose loudness follows that species' population
and whose filter breathes in time with the simulation, sparse pentatonic "spore" notes, and a sound
for each tool (bells for food, a whoosh for cuts, plops for seeding, wind for swirling).
Browsers only allow sound after a click/key unless autoplay is permitted; in `?film=1` it tries to
start on its own and keeps retrying.

## Performance

The simulation steps at a fixed 60 Hz whatever the display refresh rate (a 144 Hz screen re-renders between steps).

Agents, trail diffusion, food and brush effects are all compute shaders; the CPU only writes one
small uniform block per frame. Per-species populations are reduced on the GPU (workgroup atomics)
and read back asynchronously every 20 frames for `window.__slime` and the audio.
If frames take longer than ~19.5 ms on average, the number of simulated agents is cut by 25%
(down to a floor of 262 144) until it holds 60 fps; brightness is normalised by agent density
so the picture looks the same.

`window.__slime` exposes `agents` (simulated right now), `species` (how many have a living
population), plus `counts`, `fps` and `tool`.

## Files

- `public/shaders.js` — WGSL for the agent, diffusion and render passes, and the species table
- `public/main.js` — WebGPU setup, input, frame loop, adaptive agent count
- `public/director.js` — the film autopilot and idle "nature" events
- `public/audio.js` — generative sound
- `server.py` — tiny static file server used by `./run`

## Unfinished / honest notes

- **WebGPU only.** There is no WebGL2 fallback; without WebGPU it shows a message.
- **Not run on a real GPU.** The sandbox I built this in has no GPU, and headless Chromium there
  exposes no WebGPU adapter. What I could check: all three WGSL shaders and their pipelines pass
  Dawn's (Tint) validation; a few steps ran on Dawn + SwiftShader with correct per-species counts
  before SwiftShader's threads crashed (a sandbox problem); the page's JS loads cleanly in Chromium;
  and the audio engine runs. The look was tuned with a CPU port of the same agent rules and render
  shading at 1080p scale on smaller crops. The frame rate on the RTX 4090 and the exact look at full
  1920x1080 are estimates, not measurements. The adaptive agent count is the safety net for frame rate.
- The brush tools (feed / cut / swirl / seed) have not been seen running; their shader code is
  validated, but radius and strength are tuned on paper only.
- Long-run behaviour (five minutes and more) is designed for, through slow sensor drift, breathing,
  population balance and idle events, but I have not watched it.
- Resizing the window restarts the world (the field is reallocated at the new size).
- Only one pointer drives the brush at a time (no multi-touch painting).
