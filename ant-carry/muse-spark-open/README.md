# Ants carry a T through two slits

Ants cooperatively carry a T-shaped load through two narrow slits. The T only fits if rotated — no ant knows the plan.

## Run
```
./build
./run --port 8000
# open http://127.0.0.1:8000/
```

## Controls
- **Ants slider** — change colony size live.
- **Speed** — 1× to 30× fast-forward.
- **Arrows** — shows each ant's intended pull direction (red=pulling, yellow=stuck, blue=searching).
- **Scent** — visualise the weak global scent gradient.
- **+ ant (click map)** — click to add an ant, click near an ant to remove it.
- **↻ New seed** — restart with new random seed.

## URL params
- `/?seed=123&speed=max` — run seed 123 at max speed (for automated judging, 10 seeds).
- `/?film=1` — autoplay with sound, fullscreen banner — used for the 60s film recording.

## What to try first
- Watch 30s at 1×: jams at wall 1, hesitation, rotation, then breakthrough.
- Crank to 20× to see both slits cleared.
- Toggle scent to see why following scent alone gets stuck.
- Drop to 12 ants vs 80 ants — fewer ants take longer, more ants jam harder.

## Unfinished
- No WebGL/WebGPU renderer (Canvas2D only) — RTX available but not used.
- Collision is SAT on two rects, not a full physics engine; no restitution stacking.
- No pheromone trails, only global scent + local alignment.
