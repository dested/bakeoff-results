# NEON VOID Pinball

2D canvas pinball built with React + Tailwind + TypeScript + Vite. Deterministic physics, configurable JSON table.

## Quick start
```
./build
./run --port 8000
# open http://127.0.0.1:8000/
# film mode: http://127.0.0.1:8000/?film=1  (autoplays with AI, for recording)
```

## Controls
- **SPACE** launch plunger
- **A / ←** left flipper
- **D / →** right flipper
- Mouse/touch: tap left/right half of table to flip
- **M** mute
- **LAUNCH** button, **NEW GAME**, **FILM AI** toggle

## Configurable
Right panel shows the current table JSON (`PinballConfig`). Edit it and click **APPLY CONFIG** to instantly reload a new table. You can:
- add/move bumpers (`{pos:{x,y}, r, score, color}`)
- add walls (`{a:{x,y}, b:{x,y}}`)
- change `gravity`, `ballRadius`, `flipper.length`, `drainY`, `plungerLaneX`
- add `targets` and `lanes`

Example prompt to assistant: “make a new table with 3 extra bumpers in a triangle and lower gravity to 900” — the assistant can generate the JSON and you paste-apply.

No remote assets — all offline after build.

## window.__pinball (for tests)
```js
window.__pinball.newGame(seed)        // reset table deterministically
window.__pinball.play(seed, balls)    // fast headless sim, flippers flapping
// => {score, drained, escaped, seconds}  same seed => same score, escaped is 0
window.__pinball.getConfig()          // current config
window.__pinball.setConfig(jsonStr)   // live update
```

`play` runs at 240Hz, no rendering, deterministic RNG (xorshift). `escaped` counts balls that left the bounding box — table walls keep it at 0.

## What to try first
- Hold a flipper to trap the ball, then release to aim.
- Try moon gravity: set `gravity` to 700 and apply.
- Film mode: open `?film=1` — AI tracks the ball and shows score overlay.

## Unfinished / known limits
- No multiball, no ramps/3D, no nudge/tilt.
- Targets are simple boxes, no drop-targets.
- Sound is synthesized WebAudio (no samples) — may be blocked until first gesture in some browsers, but film mode attempts autoplay.
- Physics is custom impulse-based, not a full engine (no spin/friction model). Good but not tournament-perfect.
