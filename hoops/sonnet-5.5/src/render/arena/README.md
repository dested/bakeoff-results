# Arena module (`src/render/arena/`)

Procedural "1990s arcade night" arena for RIM RIOT: glossy parquet with planar reflections, two hoops (glass backboard,
bending rim, simulated net, shot clocks, shatterable glass), LED ribbon boards, jumbotron, trusses + spotlights + light
cones, tiered stands with ~5 700 instanced animated spectators, confetti, camera flashes, post-processing.
No assets, no network: every texture is drawn on a canvas, every model is generated.

```js
import { createArena } from './render/arena/index.js';
import { createPost } from './render/arena/post.js';

const arena = createArena({ renderer, scene, quality: 'high' });   // 'high' | 'medium' | 'low'
arena.setTeams(TEAMS[a].home, TEAMS[b].home, TEAMS[a], TEAMS[b]);  // (colorsA, colorsB, teamA, teamB)
const post = createPost(renderer, scene, camera, 'high');          // same quality string ('low' = plain renderer.render)
// per frame:
arena.update(dt, env);
post.render(dt);                                                   // or renderer.render(scene, camera) without post
```

`createArena` also configures the renderer (PCF shadow maps, ACES tone mapping, sRGB output) and the scene
(`scene.background`, `scene.fog`, `scene.environment` = procedural PMREM, `scene.environmentIntensity`). `dispose()` restores
background/fog/environment.

## API

| call | meaning |
|---|---|
| `arena.setTeams(colorsA, colorsB, teamA, teamB)` | recolours end-zone paint + keys + names, hoop pads/trim, ad boards, scoreboard, banners, crowd mix. **Team A = house at the -x end** (left half in the broadcast view), team B at +x. Can be called any time (repaints ~100 ms of canvas work, call between matches). |
| `arena.update(dt, env)` | `env = { time, excitement 0..1, scores:[a,b], clock, shotClock (number\|null), quarter, ballX, ballY, ballZ, focusX, focusZ, flash 0..1, teamNames:[abbrA, abbrB] }` (all optional except dt). Key light + shadow frustum follow focusX/Z (shadow map covers 21 x 19 m around the focus). `excitement` drives crowd bobbing/standing, camera-flash rate, ad scroll speed, sweeping party lights and the jumbotron hype text. `flash` = camera-flash burst strength (sparkles + brief bowl brightening). Shot clock 0 flashes the backboard LEDs red. |
| `arena.rimHit(hoop, strength=1)` | rim vibrates (25 Hz damped spring), backboard trembles, net nudged |
| `arena.board(hoop, strength=1)` | backboard thump |
| `arena.swish(hoop, strength=0.5)` | a virtual ball passes through the net (verlet cloth collides with a sphere); `>= 0.55` also yanks the net up/out. LED frame flashes; strength > 0.6 flashes the ribbon boards |
| `arena.dunkShake(hoop, strength=1)` | rim bends down ~10 deg and springs back, stanchion sways, net blasts up, boards strobe |
| `arena.hang(hoop, load 0..1)` | extra (not in the contract): hold the rim bent while a player hangs on it; `0` releases |
| `arena.shatter(hoop)` | glass explodes: 480 shards (tiny near the impact point, big near the frame) flying under analytic gravity + floor bounce in the vertex shader (about 2.5 s, then they shrink away), with bright edge lines, glints and a burst of glass dust; only a jagged rim of glass stays in the frame; board LED + ribbons flash |
| `arena.restore(hoop)` | new glass fades in over 0.7 s (ribbons flash blue) |
| `arena.crowd.react(kind, intensity=1)` | `'cheer' \| 'gasp' \| 'boo' \| 'wave' \| 'jump' \| 'sit'`. `cheer` with intensity > 0.8 also fires confetti (ceiling rain + four stand cannons) |
| `arena.fx.confetti(x,y,z,n=120,up=9,spread=7)`, `arena.fx.rain(n=220)` | confetti bursts (1200 piece ring buffer, GPU animated, 6 s life) |
| `arena.flashBoards(strength=1, colorHex?)` | strobe the LED ribbons |
| `arena.ticker(text, fgHex?, bgHex?, secs=2.2)` | extra: blinking message ('SLAM DUNK!') on all LED ribbons and the jumbotron's bottom bar, then the sponsors come back |
| `arena.rimPos(hoop, out?) -> Vector3` | rim centre (hoop 0 = +x, hoop 1 = -x) |
| `arena.warm(camera, opts?) -> Promise` | boot-time warm-up (textures, programs, shadow map, reflection target); see 'Warm-up'. `post.warm()` does the same for the post passes |
| `arena.castShadows(root)` | extra: sets `castShadow` on every mesh under `root` (call it for the player/ball models; receiving is already set on the court) |
| `arena.group`, `arena.key` (the shadow-casting DirectionalLight), `arena.hoops[i]`, `arena.court`, `arena.crowd` | handles for the lead |
| `arena.dispose()` | |

`createPost(renderer, scene, camera, quality, opts?)` returns `{ render(dt), setSize(w,h), setBloom(s), setFlash(v),
setVignette(v), setAberration(v), setCamera(cam), dispose(), bypass }`. Pipeline: RenderPass (half-float, 4x MSAA on high) ->
UnrealBloom -> OutputPass (ACES + sRGB) -> final pass (vignette, film grain, chromatic aberration, white flash).
`setFlash` is a full-screen white flash (fire ignition, buzzer), `setAberration` a pulse (use on dunks/shatter).
Call `post.setSize(w, h)` on resize (CSS pixels; the renderer's pixel ratio is read from the renderer).

## Integration notes

* Characters must have `castShadow = true` to get real shadows (`arena.castShadows(model.root)` does it).
* The floor does a **planar reflection pass** (high 0.5x, medium 0.33x resolution, none on low): the scene is rendered a second
  time from the mirrored camera with the crowd/confetti/sparkles/banners/truss hidden. Everything else in the scene (players, ball,
  your fx sprites) shows up in the reflection automatically.
* Because of the nested render, `renderer.info.render.calls` is only meaningful with `renderer.info.autoReset = false` and a
  manual `reset()` per frame (the dev page does this).
* Physical footprint of the goals (matches the sim's solid): pad `x in [12.5, 13.5], |z| < 0.78, height 1.5 m` (top slab 2 cm wider), pole `0.2 x 0.24 m` at
  `x = 13` up to 3.9 m, boom at y 3.55-3.9. Hoop 0 is at +x, hoop 1 at -x (mirror). Tunnel mouths in the lower bowl are decorative.
* The Arena owns `renderer.shadowMap`, tone mapping and `scene.fog/background/environment`.
* Light cones live only in the air (they fade out below ~5.5 m and close to the camera) so the court and players stay clean; the sweeping coloured beams travel over the stands, not the court. The big yellow sunburst rays seen at 'TIP OFF' belong to the UI call banner.
* Quality tiers: `high` 2048 shadow map, 4x MSAA, full crowd (about 5 700: 2 975 in the lower bowl + 2 684 in the upper bowl), reflection 0.5x; `medium` 1024 shadow, 75 % crowd,
  reflection 0.33x, bloom without MSAA; `low` 1024 shadow, 50 % lower-bowl crowd only, no reflection, no post (plain `renderer.render`).
* Draw calls (arena only): about 40 in the main pass (+ about 30 in the reflection pass); about 400 k triangles (mostly the crowd).
  `arena.update` costs about 0.15 ms CPU (measured on the dev box) and allocates nothing per frame. Creation: about 0.3 s of CPU (canvas painting) + the one-off PMREM bake; on the software-GL dev box the PMREM shader compile adds 0.5-3 s (machine-load dependent), on a real GPU about 50 ms.

## Replay cameras

Findings from rendering the real game (windmill dunk at the +x hoop, `side = +1`, rim at x = 10.5; the glass plane is at x = 11.12, the
pad at x 12.5..13.5 / |z| < 0.78, the pole at x = 13, the boom at y 3.55-3.9, the shot-clock box up to y 4.55, the end ad boards at
|x| = 14 (0.95 m tall), the near/far ad boards at |z| = 8, the stands start at |x| = 15.2 / |z| = 9.2):

| kind (src/game/camera.js) | verdict |
|---|---|
| `low` (rimX-5, 1.35, 4.8, fov 38) | works: dunker readable against the stands, pad + tunnel mouth at the right edge add clutter but do not block. Slightly flat (the view is almost parallel to the court). |
| `base` (HL+3, 2.7, 2.6, fov 40) | camera sits behind the end ad board; it looks through the back of the backboard, so the steel H-frame + boom cover about 40 % of the frame, the dunker hangs underneath it. Usable but cluttered. |
| `side` (rimX-4.2, 3.3, 9.2, fov 27) | good: tracks the dunker, crowd backdrop; the pad/pole sit on the right edge. |
| `rim` (rimX+2.6, 5.6, 1.6, fov 46) | **blocked**: the camera is right behind the board, the backboard back frame, boom and shot-clock box fill the centre of the frame and hide the dunk. Replace it. |

Recommended replacement presets (all tested in the real game with `forceDunk`; numbers are for `side = +1`, for `side = -1` negate every
x of `pos`/`look`; `t` = seconds into the clip). None of them intersects arena geometry and none looks through the board or the pad:

```js
// 1) low rim-level front: 3/4 from the court, hero angle from below. optional push-in: x += 0.45 * t
{ pos: [side * 4.4,  0.95, 2.8], look: [side * 10.2, 3.1, 0],  fov: 42 }
// 2) under the rim / baseline worm's-eye: camera inside the baseline, beside the board (sight line crosses the glass plane at |z| ~ 2),
//    looks up through the dunker into the truss, scoreboard and spotlights
{ pos: [side * 11.9, 0.75, 3.6], look: [side * 10.3, 3.2, 0], fov: 60 }
// 3) high telephoto from the near stands (above the heads of row 6): compressed, crowd backdrop. Track the dunker:
//    look = (fx, fy + 0.2, fz * 0.5) like the current 'side'.  fov 16-20 (16 = tight hero shot, 20 = safe)
{ pos: [side * 2.0, 6.0, 15.0], look: [fx, fy + 0.2, fz * 0.5], fov: 18 }
// 4) behind-the-board corner: above and beside the pad (|z| 5.2 is clear of the board, the boom and the pad), sees the slam and the
//    dunker's face over the rim. optional drift: z -= 0.25 * t
{ pos: [side * 13.2, 4.6, 5.2], look: [side * 10.2, 3.0, 0], fov: 40 }
```

Tips: presets 1 and 2 are on the court / baseline strip, so in rare replays a player can walk through the lens; prefer them for dunk
clips (the dunker never gets there). Note the character fx (fire / turbo sprites) show as large pink-orange glows when the camera is
close above the player (preset 4); that comes from the character module.

## Cost review (RTX 4090, 1080p, estimate - not measured)

| item | cost on 'high' | notes |
|---|---|---|
| key-light shadow map | 2048², about 0.3-0.5 ms | casters = 4 players + ball + about 10 hoop parts; crowd does not cast |
| planar reflection pass | 0.5x resolution (960x540 half-float) + mip chain, about 0.6-1.0 ms | about 30 arena draws + the players again; crowd/confetti/banners/truss hidden |
| main scene | about 1.5 ms | about 40 arena draws, about 400 k triangles; floor shader (wood+paint+reflection+5 lights) about 0.3 ms |
| crowd vertex work | about 1.15 M vertices (2 975 x 318 + 2 684 x 78) x ~250 ALU, about 0.25 ms | purely vertex-bound, no overdraw problem; the per-instance hash/colour work could be baked into attributes (saves about 30 % of that) but is not worth the complexity |
| MSAA | 4x on the scene buffer only | fixed: previously both ping-pong buffers were 4x, now only `composer.renderTarget2` (where the scene is drawn) is multisampled |
| bloom | 5 mips from half resolution, about 0.3-0.4 ms | 'medium' runs it from quarter resolution |
| output + final pass | about 0.1 ms | |
| **arena total** | **about 3-4 ms GPU, about 0.3 ms CPU** | leaves > 10 ms for characters/UI; at 4K (pixel ratio 2 in the game) expect ~3x the pixel-bound part, use `medium` or cap the pixel ratio |

Knobs (`QUALITY` in `index.js`, any of them can be overridden per call: `createArena({ ..., overrides: { reflection: 0.4, shadow: 1024 } })`):

| knob | high | medium | low |
|---|---|---|---|
| `shadow` (map size) | 2048 | 1024 | 1024 |
| `reflection` (scale of the planar reflection, 0 = off) | 0.5 | 0.33 | 0 |
| `reflFull` (scoreboard also in the reflection) | yes | no | - |
| `crowd` (fraction of seats filled) | 1.0 | 0.75 | 0.5 |
| `upper` (upper bowl crowd) | yes | yes | no |
| `confetti` / `sparkles` (pool sizes) | 1200 / 360 | 600 / 200 | 250 / 80 |
| `paintRes` / `woodRes` (floor textures) | 2048 / 1024 | 2048 / 1024 | 1024 / 512 |
| post (`createPost`) | 4x MSAA, bloom half-res | no MSAA, bloom quarter-res | bypass |

## Warm-up

`await arena.warm(camera)` then `post.warm()` during boot (see the API table). It uploads every arena texture (and any texture of any
other object already in the scene), compiles every program for the render path in use (HalfFloat target when `quality !== 'low'`;
`opts.post` overrides) using `renderer.compileAsync` when the browser has `KHR_parallel_shader_compile`, compiles the hidden shatter
shards / glass dust from a throw-away scene (they never flash on screen), then draws one 16x9 dummy frame that allocates the shadow
map and the reflection target and compiles the shadow-depth programs. Call it after the players and ball are in the scene so their
programs are included.

## Files

`index.js` (createArena, API) · `post.js` · `court.js` (floor shader, planar reflection) · `textures.js` (parquet, court paint, logo,
backboard, 7-seg) · `hoop.js` (stanchion, glass, rim, shot clock, shards) · `net.js` (verlet net) · `shell.js` (stands, concourse, tunnels,
walls) · `layout.js` (bowl dimensions) · `crowd.js` (instanced spectators, sparkles, confetti) · `stdlight.js` (shared analytic arena
lighting) · `ads.js` (LED ribbon boards) · `scoreboard.js` (jumbotron) · `lights.js` (trusses, fixtures, light cones that fade out below 5 m, banners) ·
`envmap.js` (procedural PMREM) · `font.js` (5x7 pixel font) · `geo.js` (merged-geometry builder).
Dev page: `src/dev/arena.js` (keys listed at the top of the file).

## Known gaps / ideas

* Court wear (scuff marks) is only a roughness noise; no decals.
* Crowd are boxes + low-poly heads (by design); no faces, no individual head turning.
* The key light shadow only covers 21 x 19 m around the focus (clamped to |x| <= 3.5 so the whole court is covered at the extremes).
* The glass is a single transparent plane (no refraction); shard glitter is faked with analytic highlights.
* No hoop collision reaction in the net from the *real* ball; `swish` simulates a virtual ball passing through.
