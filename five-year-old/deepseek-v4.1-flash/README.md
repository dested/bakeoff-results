# Puff's Bubble Party

A calm, word-free play world for little hands. Puff the unicorn lives in a sunny meadow, and every tap, drag and wish makes something gentle and delightful happen. As you play together, new magical lands open up — a bubbly lagoon, a cloud kingdom, a disco party and a moonlit castle — before Puff naturally winds down and falls asleep at the end of a long visit.

Everything you see and hear is made in code: no image files, no audio files, no network requests, no dependencies, no accounts, no ads, no purchases and no links.

## Run it

Requires Node.js 18+ and bash. Nothing to install.

```bash
./build                      # prepare a clean, offline dist/
./run --port 8124            # serve http://127.0.0.1:8124/ (also: --port=8124)
```

`./run` builds `dist/` automatically if it is missing, then serves it on `127.0.0.1`. Open the URL in a modern browser. Use any port you like.

Other entry points:

- `http://127.0.0.1:<port>/?film=1` — the 60-second self-playing film (see below).
- `dist/` is fully self-contained; any static file server can serve it.

## Playing with a child

The play area has **no words or numbers**. Just pictures, sound and Puff.

- **Tap Puff.** Her horn makes magic and stars, her belly and head make her giggle, and her rump makes a silly toot.
- **Tap the three big wish bubbles** at the bottom. Each land has its own set: bubbles, rainbows, toots, splashes, star showers, slides, dance parties, parades, dreams and more. Each wish always does something big and visible.
- **Make a surprise.** Tap all three wishes in one land to trigger a bonus celebration.
- **Pop bubbles.** They drift up all over the screen; tap one and it bursts into sparkles. Some are extra-special.
- **Drag anywhere** to paint a rainbow ribbon behind your finger. In the cloud kingdom, dragging upward lifts Puff onto a surfing cloud.
- **Tap the swirling portal** (top-right, once a second land is open) to see every land discovered so far, then tap a bubble to fly there.
- **Tap Puff's friends** in the disco.
- **Tap the moon** in the moonlit castle to start sleepy time yourself.
- **Nothing is missable.** There are no scores, timers, streaks, enemies or losing states. Every tap gets a reaction, and if nothing happens for a few seconds a soft pointing finger shows one nice thing to try.

### New lands

Lands open while you play, at about 2½, 6, 9 and 12 minutes of play:

1. **Flower Meadow** — from the start
2. **Bubble Lagoon**
3. **Cloud Kingdom**
4. **Disco Grove**
5. **Moonlit Castle**

When a land opens, a big announcement bubble appears beside the portal for a while (and stays available in the portal atlas forever after).

### Sleepy time

After about 18 minutes of play, Puff yawns, drifts to the moonlit castle, tucks into bed under a starry blanket and falls asleep with soft music. Tapping Puff or the smiling sunrise orb wakes the meadow for a fresh cycle. Grown-ups can also start sleepy time (or reset progress) from the grown-up screen.

## The grown-up screen

Hold the little **star hotspot in the top-left corner for about 3½ seconds** to open it. (It gives a tiny sparkle for little fingers, but a quick tap does nothing.) This is the only place with text or numbers.

- Play time this visit, lands discovered, bubbles popped, toots & giggles, trips to dreamland
- Which lands are unlocked
- **Back to play** (or the × button, or Escape)
- **Sound on/off** — saved on the device
- **Start sleepy time now**
- **Reset progress** — locks all lands but the meadow and clears the visit stats
- A short explanation of how the world works and its privacy stance

While the panel is open the game pauses and sound pauses. Everything is stored locally (`localStorage`: unlocked lands and the mute preference). Nothing is ever sent anywhere.

## The 60-second film (`?film=1`)

Open `/?film=1` at 1920×1080 to watch Puff play by herself for one minute, in real time. The film drives the **actual game with synthetic pointer events** (taps, multi-step drags, portal taps and atlas tile taps) — it is not a separate cutscene.

- 0–9s Flower Meadow: magic, toot, giggle, horn, all three wishes, a rainbow drag
- 9–20s Bubble Lagoon: toot, horn, giggle, wave drag, splash, toot symphony and the giant bubble
- 20–32s Cloud Kingdom: star shower, cloud surf drag, slide
- 32–44s Disco Grove: friends, dance party, rainbow drags, parade
- 44–56s Moonlit Castle: stars, dreams, a final toot, then the moon at 51.75s starts sleepy time
- 56–60s Puff is asleep in bed under the blanket in the moonlit castle; calm ending

It runs 91 scheduled actions. Hints, the parent screen and saved progress are disabled in film mode, the cursor is hidden, and the whole page is the 1920×1080 stage. Status is exposed as `window.__film.summary()` and `window.__film.log`.

**Sound in the film:** all audio is synthesized live with the Web Audio API. Browsers normally require a gesture before audio may start. The film tries to start audio immediately and keeps retrying gently; to hear it with no gesture, launch Chromium/Chrome with `--autoplay-policy=no-user-gesture-required` (or grant the page sound permission). Without that, the film still plays silently and starts making sound as soon as any click or key press reaches the page.

## Monkey test hook

`window.__kid.monkey(seed, seconds)` runs a seeded random player against the same game core (`src/core.js`) using its real pointer-event pipeline (taps, double taps, drags, portal/atlas, wishes, Puff zones, friends, moon, wake, and the occasional accidental grown-up panel which is politely closed). It runs synchronously and returns:

```js
{ actions, reactions, longestQuiet, stuck }
```

- `actions` — pointer gestures finished
- `reactions` — gestures that visibly did something (Puff moved, a wish fired, a bubble popped, an atlas opened, a trip started, a tap sparkled — every tap is designed to react)
- `longestQuiet` — longest simulated gap in seconds between meaningful reactions (idle hint time counts as quiet; an automatic happy surprise fires before the gap gets long)
- `stuck` — `true` if there were no actions, no reactions, or a quiet stretch longer than 8 seconds

It uses the current viewport size, or 1180×820 if no page is attached. Example:

```js
window.__kid.monkey(1, 3600); // => { actions: ~5600, reactions: ~5600, longestQuiet: ~3.3, stuck: false }
```

Verified on seeds 1, 2, 3, 42 and 1337 for 3600 simulated seconds each: 5583–5728 actions, reactions equal to actions, longest quiet stretch 3.17–3.37s, `stuck: false`.

Also available for inspection: `window.__game` (live game, `inspect()` returns state/layout summary), `window.__fx`, `window.__audio`.

## Verification

Checked in real headless Chromium (Playwright) against the built `dist/`:

- **Film at 1920×1080:** runs to 60.03s wall-clock, all five lands visited, 91/91 actions, moon winddown and sleep reached, 0 film errors, 0 console/page errors; audio context `running`, music scheduler advancing through every land's track; frames reviewed visually across all five lands, the giant bubble, sleepy face, tuck-in and asleep.
- **Interactive flows:** 92 automated checks covering taps on Puff zones, wishes, bubbles, drags, portal/atlas open-travel-close, grown-up panel (stats, sound toggle, sleepy now, reset, Back, Escape), wake, persistence across reload, and console/page errors — all passing at 1180×820 desktop, 390×844 touch/portrait (including real two-finger multi-touch via CDP) and 844×390 compact landscape.
- **Responsive layouts:** 1180×820, 1920×1080, 1024×768, 768×1024, 390×844 and 844×390 were reviewed from screenshots for Puff, wishes, friends, atlas tiles, hints, bed/blanket, and the grown-up panel. All interactive elements stay on screen and the grown-up panel scrolls where needed.

## How it is built

```
index.html            stage skeleton, favicon, meta; loads src/main.js
src/core.js           DOM-free game: state, layout, pointer routing, wishes, unlocks, winddown, hints
src/main.js           app shell: DOM rendering, pointer input, parent panel, bed/blanket art, frame loop
src/scenes.js         procedural SVG scenes and icons for the five lands and UI glyphs
src/puff.js           procedural Puff SVG (expressions, accessories, palettes for friends)
src/fx.js             Canvas 2D effects: bubbles, sparkles, trails, confetti, toots, rainbows, fireworks
src/audio.js          Web Audio engine: synthesized sound effects and five generative music tracks
src/film.js           60-second real-time autopilot driven through real pointer events
src/monkey.js         seeded monkey test and window.__kid API
src/style.css         layers, UI, hints, atlas, parent panel, scene ambience animations, responsive rules
build                 copies index.html, src/ and assets/ into a fresh dist/
run                   builds if needed, then runs server.mjs
server.mjs            tiny zero-dependency static server for dist/ on 127.0.0.1
assets/               empty (all art and sound are generated in code)
dev/puff-preview.html scratch preview of Puff's SVG (not shipped in dist/)
```

- **One game, three drivers.** `Game` emits semantic events (`rump`, `wish`, `pop`, `travel`, `windDown`, `asleep`, `wake`, `unlock`, `surprise`, …). `main.js` feeds them to `FX`, `AudioEngine` and the DOM; the film and monkey drive the same `Game` through the same `pointerDown/Move/Up` API.
- **Layered stage.** Crossfading SVG scene layers → Canvas FX → Puff/friends/bed DOM SVG → Canvas overlay FX → UI layer (wishes, portal, new-land bubble, atlas, hint) → parent gate → parent panel.
- **Layout.** Computed for three shapes: regular landscape, portrait, and compact landscape phones. Puff, wishes, friends, moon, portal, atlas tiles and hints are all positioned from that layout, and hit areas are deliberately generous.
- **Hints.** A gentle pulsing ring and pointing finger (or a dotted drag path with a moving finger) appears after 3.8s of no input, choosing an unvisited portal, a new land, an unhit wish, a Puff zone, a drag, a friend, the moon, or wake, and cycles targets every few seconds. It never covers the screen with text and disappears on the next touch.
- **Toots have a band.** Every land has its own synthesized style (brass in the meadow, wet/bubbly in the lagoon, rocket in the sky, funk in the disco, sparkly in the castle) plus a bigger third-tap "mega" version.
- **Music.** Five generative Web Audio tracks (bpm 104 / 98 / 112 / 122 / 76 waltz) with land-specific leads, bass patterns and percussion, plus separate sleepy music. A guarded scheduler keeps playing even if a single step fails.
- **Robust real time.** The frame loop clamps long frames and substeps simulation in 0.05s slices so the film stays aligned to the wall clock even when rendering is slow or headless.
- **No dead ends.** Any tap produces feedback; Puff can never be lost; the portal atlas only lists unlocked lands; reset returns cleanly to the meadow; resetting/waking properly clears animations, hints, counts and scene while keeping the game coherent.
- **Persistence.** `puff.unlocked.v1` (unlocked lands) and `puff.muted.v1` (sound preference) only; stats and trips are per visit. Wrapped in try/catch for locked-down browsers.
- **Reduced motion.** `prefers-reduced-motion` turns off ambient scene animations and slows the hint finger.

## Known limitations and notes

- **Audio autoplay:** browsers block sound until a user gesture unless launched with autoplay permission. Interactive play starts audio on the very first touch/click (a window-level capture listener unlocks Web Audio before the game's own handler runs). The film attempts it on load, but on a stock browser without the autoplay flag it may begin silently until the first click or key press.
- **Hardware:** verified in Chromium with desktop, touch-phone (390×844, real multi-touch via DevTools) and compact-landscape (844×390) emulation, and reviewed at several tablet/desktop resolutions. It has not been run on physical iOS/Android hardware; it uses standard ES modules, inline SVG, Canvas 2D and Web Audio, and avoids exotic APIs (needs Safari 15.4+ for dynamic viewport units in the parent card).
- **Film timing:** 60 seconds is intentionally calm at the end — Puff falls asleep at about 56.3s and the final ~3.7s holds the moonlit bedroom with soft sleepy music. The film's actions begin at page load time; if the tab is throttled in the background, wall-clock timing is preserved by the substep loop once frames resume.
- **Puff-tap priority:** where a drifting bubble overlaps Puff, a tap goes to Puff (toot/giggle/magic). Bubbles rise and drift clear quickly, and popping still works everywhere else.
- **Grown-up panel on tiny screens:** the panel scrolls internally in portrait and compact layouts; the Back button and all controls are reachable without horizontal scrolling.
- **Test tooling is not shipped:** Playwright and the test scripts used for verification live outside the project folder; the project itself has no dev dependencies and `dist/` is 9 source files plus `index.html`.
