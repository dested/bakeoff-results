# Tobiko · The Porcelain Pond

A red lacquer marble, a path of blue-and-white porcelain, and a koi pond that changes with the seasons. Each jump takes 600 ms. You only steer.

## Play

With Node.js, npm and Python 3 installed, run these commands from this folder.

```sh
./build
./run --port 8080
```

Open [the pond](http://127.0.0.1:8080/). The build uses the npm registry. The server binds to 127.0.0.1 and serves only the files in `dist/`. The game needs WebGL2. All graphics, sound and music are made locally in code. The build includes Three.js and the Nunito numeral font, with their licenses.

**Try [seed 36](http://127.0.0.1:8080/?seed=36) first.** Drag left or right with one thumb anywhere on the water. On desktop, move the mouse across the marble or click to start. Hover steering follows the horizontal position of the mouse. Hold and drag for relative movement. You can also steer with the arrow keys or A and D.

The marble bounces on the first plate until you move. Follow the coins through the first turn. A little later, try the other plate at a fork, watch for the spines, and look for the gap between the rolling wheels. The disks sink behind you.

- A landing gives one point. Catch a rim or narrowly dodge a thorn for two extra points.
- Collect eight coins in a row for eight extra points. Watch the ring around the coin counter and the trail behind the marble. A missed coin breaks the streak.
- Tap the water or the arrow to retry immediately. A retry keeps your seed. Reload the unseeded URL for a fresh course.
- P or Escape toggles pause. Space or Enter starts, resumes or retries. The trophy shows your best score. The game remembers it and the sound setting in local storage.

## Film and seeds

[Film mode](http://127.0.0.1:8080/?film=1) launches directly into play with the pilot driving. It uses seed 36 by default. Add `&seed=123` to change it. The pilot plays continuously, including after the first minute, and leaves your record alone. The same rendering, physics, scoring and audio run in human play.

The course uses a 32-bit integer seed. `window.__marble.seed` shows the current one. In the browser console, run the simulation without rendering.

```js
window.__marble.solve(36, 300)
// { survived: true, bounces: 300, reason: null }
```

It returns synchronously and leaves the active run alone. A failed run reports completed landings and the reason, either `water` or `thorn`.

## How the pond works

The generator builds eight-beat phrases around a reachable coin path. Every 24 beats there is a wider, quieter stretch. New shapes, paired hazards and moving platforms enter over time. At 1,000 bounces two more plate shapes and a spiral pattern enter the pool. The gold pond appears at the next gate.

Lateral movement uses 72 steps per bounce. Adjacent coins are at most 2.44 units apart. The steering limit is 8.2 units per second with acceleration capped at 77 units per second squared. Sliders cross their intended positions on the landing beat. The wheels close in on that same beat. All the plate outlines share the same normalized left and right rim at the contact line. The collision test there gives 0.09 units of grace.

The pilot drags a target along a smooth curve and sometimes aims for a rim. It uses the same `steer` and `contact` functions as human play. Run `npm test` for 100 seeds at 300 bounces plus a delayed steering test, repeatability checks and collision checks. Use `node test.mjs 5000 1600` for a longer sweep.

Web Audio synthesizes the plucked melody, drums, impacts, splashes, stereo room and echoes. The melody advances with landings at 100 BPM. A coin adds higher notes and a completed streak adds an arpeggio.

## Limits and testing

I tested in Chromium with software WebGL, desktop and emulated phone viewports, mouse events and touch events. I did not measure frame rate on a physical phone or the target RTX 4090. Small screens and touch devices use simpler scenery meshes. The simulation caps very long frames to keep a stall from costing several landings.

Film mode requests sound automatically. I verified hands-free sound in the installed headless Chromium. A browser profile that blocks audio autoplay will require a click or permission to play sound. Storage restrictions can also prevent the best score from persisting.
