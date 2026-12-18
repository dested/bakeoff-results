# RIM RIOT — module contract

A 2-on-2 arcade basketball game (three.js, plain ES modules, bundled with esbuild). Original league, teams, players.
**Read `src/shared/consts.js`, `src/shared/teams.js`, `src/shared/dunks.js` first** — they are the shared truth.

## Hard rules (everyone)
- **No network at runtime**, no CDN, no remote fonts/images/models, **no downloaded assets**. Everything (textures, models,
  sounds, voices, fonts) is generated in code. `import * as THREE from 'three'` is fine (bundled). Only use `three` core and
  `three/examples/jsm/...` addons that are in `node_modules/three`.
- Only edit files **inside your own directory** (listed per module below) + your own test page under `src/dev/<yourname>*.js`.
  Shared files (`src/shared/*`, `docs/*`, `tools/*`, `package.json`) are read-only for you; if you need a change, tell the lead in
  your final report (or add the thing in your own module).
- Plain JavaScript (no TypeScript). Browser target: desktop Chrome, WebGL2. Must run at 60 fps on an RTX 4090 at 1920x1080 and
  not allocate garbage per frame in hot paths (reuse vectors/arrays).
- Our dev box has **no GPU: software WebGL (~5 fps at 720p)**. Use small viewports (e.g. 960x540) for screenshots, never leave browsers
  running, keep at most 1–2 browser sessions alive. Judge visuals with screenshots (you can Read PNGs). 
- Tools: `node tools/bundle.mjs <entry.js> <outdir>` bundles a test page (adds `index.html` with `<canvas id="gl">`),
  `node tools/serve.mjs --root <outdir> --port <n>` serves it (choose a port unique to you, see below),
  `node tools/shot.mjs --url http://127.0.0.1:<port>/ --out /tmp/<you>/x.png --w 960 --h 540 --wait 2500 [--eval "js"] [--logs] [--shots N --interval ms]`
  takes screenshots (headed Chromium on a virtual display with SwiftShader). Put scratch output in `/tmp/<yourname>/`.
- Ports: audio 8911, chars 8912, arena 8913, ui 8914.
- Code quality: readable, commented where non-obvious, no dead experiments left in your dir. Write a short `README.md` in your dir
  with the API and anything unfinished.
- Commit nothing yourself (no git). The lead saves the folder.

## World
- Metres, seconds, right-handed, y up. Court centre = origin. x = court length, z = court width. Baselines x=±12, sidelines z=±6.5.
  Rims: centre (±10.5, 3.05, 0) radius 0.27; backboard glass plane at |x|=11.12 (1.85 wide x 1.1 tall, bottom at y=2.95).
  Invisible walls at |x|=14, |z|=8 keep everything in play (no out-of-bounds in this game). See `COURT` in consts.js.
- Team 0 attacks the +x rim in the first half, team 1 the -x rim (they switch ends at half time; the sim tells you which rim is which, rims are always `HOOPS[0]` (+x) and `HOOPS[1]` (-x)).
- A character's forward for yaw θ is `(sin θ, 0, cos θ)`. In a character's local frame **+z forward, +y up, +x is the character's LEFT**.
- The main camera is a broadcast side camera on the **+z side**, ~9 m up, ~17 m from the court, looking down ~25° and following the ball in x
  (FOV 36–42°). Replay cameras go low and close (near the hoops, behind the backboard, on the baseline). Everything must look good from
  all of those, in front of a 16:9 1920x1080 frame, with players ~ 200–250 px tall in the main view.

## RenderState (sim → renderers), 4 players + ball
One plain-object snapshot per simulation tick (60 Hz). Renderers interpolate between two snapshots. Player index = `team*2 + slot`.
```
state = {
  time,                       // seconds
  players: [ P, P, P, P ],
  ball: { x,y,z, sx,sy,sz,    // position, spin (rad/s about world axes)
          mode,               // 'held' | 'loose' | 'shot' | 'pass' | 'dunk' | 'dead'
          owner,              // player index or -1
          fire,               // ball is on fire (the shooter is on fire and has just shot)
          speed },
}
P = {
  team, slot, x, y, z,        // root = point between the feet at floor level; y is height of the feet above the floor
  yaw, vx, vy, vz, speed,     // speed = horizontal speed m/s (walk ~2, run ~6, sprint ~8)
  anim, animT, animDur, phase,// see anim table. phase = 0..1 progress for timed anims (sim already remaps to real physics)
  dunkId,                     // key of DUNKS when anim === 'dunk' (or 'hang' after one)
  relT,                       // seconds since the ball left the hands in a shot/pass, or -1 if not yet released
  stance,                     // 'offense' | 'defend' | 'neutral'  (defend = knees bent, arms out, side-shuffle)
  ballMode,                   // 0 no ball interaction, 1 both hands hold the ball, 2 right hand dribbles/carries, 3 left hand,
                              // 4 both hands REACH for the ball at (bx,by,bz) (rebound/catch/alley-oop), 5 one hand reaches/swats at (bx,by,bz) (block/steal)
  bx, by, bz,                 // WORLD position of the ball (the thing the hands go to) when ballMode != 0
  grip, gx, gy, gz,           // grip = 1: both hands hold the rim at world (gx,gy,gz) (hanging after a dunk)
  fallDir,                    // for anim 'fall': -1 falls backwards (shoved from the front) ... +1 falls forwards
  celeb,                      // for anim 'celebrate': variant 0..4
  dribble,                    // 0..1 dribble cycle; the ball is lowest (at the floor) at 0 and 1, highest at 0.5 
  turbo,                      // 0..1 meter
  usingTurbo,                 // bool: turbo is being burned right now (sprint trail)
  fire,                       // bool: this player is ON FIRE
  hit,                        // 0..1 impact flash, decays quickly (shoved / blocked / dunk landing)
  human,                      // -1 computer, 0 = player 1, 1 = player 2 (who is steering it)
  lean                        // -1..1 lean into acceleration (optional, may be 0)
}
```
### Animations (`P.anim`) — owned by the character module, driven by the sim
`phase` is progress in 0..1 over `animDur` seconds (for airborne anims it is progress over the real air time).
| anim | meaning | notes |
|---|---|---|
| `loco` | standing / walking / running / sprinting / dribbling / defending | loop. Blend idle→run→sprint by `speed`; strafe/backpedal from velocity vs yaw; `stance` picks the posture; `ballMode` 1 = holding the ball stationary (triple threat), 2/3 = one-hand dribble (ball bounces in `by`), 0 = no ball, arms pump. |
| `shootJump` | jump shot, phase 0 takeoff → 0.5 apex → 1 landing | ball overhead (ballMode 1 until release). When `relT >= 0` the ball has left: follow-through, wrist snap, arm held up ~0.3s. |
| `layup` | one-handed lay-up off one leg, drives toward the rim | ball in the near hand, rises to the glass, release around phase 0.55 (`relT`). |
| `dunk` | `dunkId` picks the style, phase = DUNK timeline (see dunks.js; slam key is `DUNKS[id].slam`) | body spins/legs/torso per style; arms follow the ball (ballMode 1/2/3/4 → IK to bx,by,bz). After the slam ballMode becomes 0 and the arms follow through / grab. |
| `hang` | hanging off the rim after a dunk, phase over hangTime then a drop | `grip = 1` hands on rim at (gx,gy,gz); body swings gently, legs dangle; last 20% = release & drop (phase→1). |
| `airUp` | airborne with hands up: block, rebound, tip-off, catching a lob | phase over the air time. ballMode 0 = arms straight up, 4/5 = reach toward ball. |
| `pass` | chest/overhead pass, ~0.28 s | ball leaves at phase ≈ 0.4 (`relT`). Torso steps/turns into it. |
| `swipe` | steal attempt, ~0.36 s | lunge with one arm sweeping across toward (bx,by,bz) (ballMode 5); recovery at the end. |
| `shove` | two-arm shove, ~0.4 s | arms thrust forward, contact at phase ≈ 0.4, torso lunge. |
| `fall` | knocked down, ~1.2 s | phase 0–0.25 stagger/fly, 0.25–0.4 hit floor (`hit` flash), 0.4–0.75 lying (face up if fallDir<0), 0.75–1 getting up. |
| `celebrate` | celebration loop (variant `celeb` 0..4: chest thump, arms wide, flex, point-to-crowd + shrug, “heating up” hand-wave) | loop |
| `tipoff` | crouched jump-ball stance facing the centre | loop |
Also `crouch` quickly at takeoff is part of the jump anims' first ~8% (root y is already physical, so the pose compresses the legs while y is small and extends them with height).

## Match config & HUD data (UI module)
```
MatchConfig = {
  mode: '1p' | 'versus' | 'coop' | 'cpu',   // 1p: P1 + CPU mate vs 2 CPU; versus: P1 vs P2 each with a CPU mate; coop: P1+P2 vs CPU; cpu: demo
  difficulty: 0 | 1 | 2,                    // ROOKIE, PRO, LEGEND
  teams: [teamIdx, teamIdx],                // indexes into TEAMS (side 0 and side 1). Same team twice is allowed (second one wears 'away')
  humans: [ { team: 0|1, slot: 0|1, pad: 0|1 } ],   // slot = index into TEAMS[t].players, pad = which human (0 = P1, 1 = P2)
  seed, quarterSeconds: 120, overtimeSeconds: 60
}
```
Controls (the lead implements the real input layer in `src/input.js`; UI just displays these):
- P1 keyboard: **WASD** move, **Space** shoot/jump/block, **E** pass/steal, **Shift** (left) turbo, **Q** shove.  Gamepad 1: left stick/D-pad, **A** shoot, **X** pass/steal, **B** shove, **RT/RB/LT/LB** turbo.
- P2 keyboard: **Arrows** move, **K** shoot, **L** pass/steal, **J** turbo, **;** shove. Gamepad 2 same as gamepad 1.
- In 1-player mode the single human may use *either* keyboard layout (and any gamepad).
- Menus: arrows/WASD + Enter/Space = confirm, Esc/Backspace = back, gamepad D-pad/stick + A/B, Start = pause.

## Audio module — `src/audio/` (owner: audio agent)
Everything is synthesised with WebAudio (no files). Entry: `src/audio/index.js` exports `createAudio()`:
```
const audio = createAudio();
audio.unlock()            // call on any user gesture AND keep retrying on a timer: resumes the AudioContext (must be harmless if already running).
                          // Returns a promise<boolean>. `audio.running` is true when the context is running.
audio.update(dt)          // per frame housekeeping (crowd envelope smoothing, music scheduling lookahead…)
audio.sfx(name, opts?)    // opts: { vol=1, pitch=1, pan=0 (-1 left..+1 right), rate… }  fire and forget
audio.say(key, opts?)     // announcer line (see list); never overlaps itself: new line interrupts lower priority or queues max 1
audio.crowd.setLevel(0..1)    // baseline excitement murmur → roar (smooth)
audio.crowd.react(kind, intensity=1)  // 'cheer' | 'roar' | 'gasp' | 'groan' | 'boo' | 'oooh' | 'clap' | 'chant' (short one-shots layered on the bed)
audio.music.start(track)  // 'menu' | 'game' | 'break' | 'fire' | 'final' ; crossfades. audio.music.stop(fadeSecs)
audio.music.setIntensity(0..1)   // 'game' track layers/tempo (e.g. more percussion/leads when high)
audio.setVolumes({ master, music, sfx, crowd, voice })  // 0..1
audio.duck(amount, secs)  // briefly lower music+crowd (for announcer lines); say() does this itself
audio.loop(name, on, opts) // sustained effects: 'fireLoop' (crackling flames), 'tick' etc: returns nothing, idempotent
audio.master — the output GainNode, `audio.ctx` — the AudioContext (for tests/recording)
```
SFX names (all required; give each a distinct, punchy, 1990s-arcade character; some may be layered random variants): 
`bounce` (ball on floor, opts.vol = impact strength; pitch varies), `dribble` (a softer thud), `swish` (clean net), `net` (ball through net after rim touches), `rim` (iron clank, vol scales; random pitch), `board` (glass/board thud), `dunk` (huge: low boom + metal rim shudder + net rip), `dunkBig` (even bigger for super dunks: adds crowd-like sub boom + glass rattle), `shatter` (glass backboard explodes), `squeak` (shoe), `jump` (shoe thump + breath), `land`, `pass` (whoosh+slap), `catch` (hand slap), `lob` (rising whistle-whoosh), `swipe` (arm whoosh), `steal` (sharp smack), `shove` (thud + grunt), `body` (body hits floor), `block` (hard hand slap on ball), `rebound`, `buzzer` (long game/quarter buzzer ~1.5 s), `shotclock` (short harsh shot-clock horn ~0.7 s), `beep` (countdown/last seconds tick), `tip` (jump ball toss/tap), `whistle`, `ui` (menu blip), `uiok` (menu confirm), `uiback`, `turboOn` (little boost swell), `turboEmpty` (sputter), `fireOn` (whoosh-ignition, big), `fireOut` (sizzle), `swishFire` (net on fire), `cheerStab` (arcade stinger for a big play), `buzzerBeater` (stinger), `coin` (score tick), `tick` (shot-meter tick), `perfect` (shot release at the perfect moment: bright ding).
Announcer lines (`say(key)`) — a synthetic stylised arcade announcer voice (see below), original phrases:
`tipoff`:"LET'S RIOT!"  `dunk1`:"SLAMMED!" `dunk2`:"RIM ROCKER!" `dunk3`:"HAMMERED HOME!" `dunk4`:"HANG TIME!" `dunk5`:"DOWN IT GOES!"
`oop`:"LOB CITY!" `three1`:"FROM DOWNTOWN!" `three2`:"THREE BELLS!" `swish`:"NOTHING BUT NET!" `block1`:"REJECTED!" `block2`:"DENIED!"
`steal1`:"PICKED CLEAN!" `steal2`:"STOLEN!" `shove`:"SHOVED!" `fire1`:"HE'S HEATING UP!" `fire2`:"TORCHED!" `fire3`:"ON FIRE!" `fireOut`:"COOLED OFF!"
`goaltend`:"GOALTENDING!" `shotclock`:"SHOT CLOCK!" `brick`:"BRICK!" `buzzerbeater`:"AT THE BUZZER!" `overtime`:"OVERTIME!" `final`:"THAT'S THE GAME!"
`q1end`:"END OF THE FIRST!" `q2end`:"HALF TIME!" `q3end`:"END OF THREE!" `lastminute`:"ONE MINUTE LEFT!" `comeback`:"WHAT A COMEBACK!" `crowd`:"MAKE SOME NOISE!"
`team0`..`team3`: the four team names (HARBOR HAMMERS, MESA SCORPIONS, CINDER FOXES, FROSTBITE YETIS) for the intro; `wins`:"WINS!" `ready`:"GET READY!" `fight`:"RIOT TIME!" `nice`:"NICE ONE!" `smoke`:"SMOKED HIM!" `again`:"GOOD ONE!"
Voice: implement a small **formant speech synthesiser** (glottal pulse source → cascaded formant resonators with per-phoneme targets and
transitions, fricative noise, plosive bursts, pitch contour + stress) with a phoneme table you author by hand (no G2P library). Render each
line once into an AudioBuffer (offline, at startup or lazily in the first idle moments; whole set must prepare in < 1.5 s of main-thread time or be chunked)
then stylise: bit-crush/low sample-rate (≈ 14 kHz), mild distortion, bandpass + a short slapback echo (arena PA). Aim for robotic-but-intelligible gritty arcade announcer, deep and excited. Verify intelligibility as best you can (spectrograms / formant tracks;
if you can `pip install pocketsphinx` (or similar *package*, no model downloads) into a venv under /tmp to run recognition on the rendered wavs, great).
Music: original procedural tracks (drum machine + bass + chord stabs + lead in a funky/hip-hop/synthwave 1990s-arcade vein, 100–112 BPM,
different keys), generated live with look-ahead scheduling. `game` track must sit well under SFX/voice, with an intensity control.
Provide a dev page `src/dev/audio.js` with buttons to audition every sfx/line/track, and a headless render-to-WAV tool (OfflineAudioContext in the browser via
tools/shot.mjs --eval is fine) so you can analyse spectrograms/levels. Mix levels so nothing clips (master limiter/compressor).

## Character module — `src/render/characters/` (owner: chars agent)
Entry `src/render/characters/index.js`:
```
createPlayerModel({ look, colors, number, name })  → model      // look = PLAYERS[id].look, colors = TEAMS[i].home|away, number = jersey number
model.root          // THREE.Group — add to the scene. The sim root point (between the feet at floor level) is root's origin.
model.update(P, dt, now)   // apply state P (a RenderState player; already interpolated by the caller). Sets root.position/rotation too
                           // (position = P.x,P.y,P.z; yaw = P.yaw). `dt` real seconds (for blending / secondary motion).
model.setVisible(b), model.dispose()
model.height            // metres (from look.height)
model.headPos(out)      // world position of the top of the head (for HUD arrows / name tags)
model.shadowBlob        // optional contact-shadow mesh (the model manages it)
createBallModel()  → { mesh, update(ballState, dt), setFire(bool) }   // basketball: procedural canvas texture (orange, black seams, subtle logo "RR"), spin from ballState.sx..sz; flame trail when ball.fire
```
Requirements:
- Procedural humanoid built from primitives (capsules/spheres/boxes/lathe/extrude), **smooth shaded, stylised, slightly chunky arcade proportions** (big hands & shoes, readable silhouettes), ~20–30 meshes per player or merged. A proper joint hierarchy (pelvis, spine/chest, neck/head, shoulders, elbows, wrists, hips, knees, ankles) driven by pose functions + **IK for arms** (reach the ball/rim) and **feet planted/IK optional**.
- **Bodies must be distinguishable at a glance** at 200 px tall: height (look.height scales everything), build (0 = lean, 1 = wide/stocky: shoulder width, torso depth, limb thickness), skin tone, hair styles (bald, fade, afro, braids, mohawk, flattop, ponytail, bun), hair colour, beard, headband, sleeve (compression sleeve on one arm), wristbands, jersey colour/trim/number (number drawn on the back **and** front via canvas texture, readable from the camera at +z), shorts, long socks in team colours, shoes in `colors.shoe` with contrasting soles. Simple face (eyes/brows, mouth that opens when jumping/shouting; sunglasses optional). The camera sees them mostly from the side/back-3/4.
- All anims in the table above, with believable weight: anticipation/follow-through, squash & stretch lite, leaning into runs, arm swing, ball-handling hand tracking the dribble, a real run cycle whose stride rate follows `speed` (feet shouldn't slide: phase accumulates with distance), settle poses. Blend between anims with a short (~80–120 ms) cross-fade so nothing pops. **All 11 dunks in dunks.js must look distinct** (see `desc` fields and ball keys) and read clearly at a glance; the hang after the dunk too; the shove and the fall must look funny and painful (cartoon-physics welcome).
- `fire`: flames licking off the player's shoulders/feet + warm emissive rim, trailing flame sprites when `speed` is high (additive billboards with procedural textures, cheap). `usingTurbo`: small speed lines / afterimage hint. `hit`: brief white flash.
- A test page `src/dev/chars.js` that shows all 8 players side by side (idle/run), and a way (query params or UI buttons) to play any anim/dunk with a looping phase, and to render a **contact sheet** of poses (e.g. 12 frames across a dunk timeline using `?sheet=windmill`) so you can check them with screenshots. Use the sim-like helpers you need (a fake ball position derived from `sampleDunkBall`, body spin from `dunkSpinAt`, root height from a parabola).
- Performance: 4 players + ball must cost < 1 ms CPU per frame in `update`; no per-frame allocation.

## Arena module — `src/render/arena/` (owner: arena agent)
Entry `src/render/arena/index.js`:
```
const arena = createArena({ renderer, scene, quality })   // quality: 'high' | 'medium' | 'low'
arena.setTeams(colorsA, colorsB, teamA, teamB)   // team colour sets (TEAMS[i].home/away) and team objects: recolours end-zone paint, logos, banners, crowd mix (side 0 mostly team A fans on the left half…)
arena.update(dt, env)    // env = { time, excitement 0..1, scores:[a,b], clock (seconds), shotClock (seconds|null), quarter (1..), 
                         //         ballX, ballY, ballZ, focusX, focusZ (shadow/lighting follow), flash (0..1 camera-flash bursts), teamNames:[abbrA,abbrB] }
arena.rimHit(hoopIdx, strength 0..1)   // rim vibrates (damped spring), backboard trembles
arena.board(hoopIdx, strength)         // backboard thump
arena.swish(hoopIdx, strength 0..1)    // net pulled/flung by a ball passing through: strength 1 = hard dunk
arena.dunkShake(hoopIdx, strength)     // rim bends down & springs back, stanchion wobbles, net blasts
arena.shatter(hoopIdx)                 // glass backboard EXPLODES: shards fly (instanced, ~2 s of physics, then gone), board shows only frame + cracks; 
arena.restore(hoopIdx)                 // new glass fades in (after replay/next possession)
arena.crowd.react(kind, intensity)     // 'cheer' | 'gasp' | 'boo' | 'wave' | 'jump' | 'sit' : the stands stand up, wave arms, jump, throw confetti/flashes; excitement env drives the baseline energy
arena.fx — optional: confetti(x,y,z), etc.
arena.rimPos(hoopIdx, out) → world position of rim centre
arena.dispose()
```
- The **court**: parquet with planking and grain generated on canvas (several textures: albedo + roughness), glossy with reflections/clearcoat or env-map reflections (a cheap fake like a blurred mirrored floor or env map is fine), paint lanes in team colours (end-zone paint uses each side's team colours; lane painted + big team name/abbr text in the end zones, a centre-court logo "RIM RIOT" with a ball/flame emblem, 3pt arcs/free-throw circles/lane lines per COURT, sideline text, subtle floor wear/shine).
- **Hoops** (2): glass backboard with white border + shooter's square (semi-transparent, nice sheen, LED strip light around frame that flashes red when the shot clock expires/ball is in play optional), orange rim (torus radius RIM_R at RIM_Y) with bracket arm, **net** (physically-flavoured cloth: ~12 strands × 5 rings, verlet or spring, swishes/flies when `swish`/`dunkShake`), pole + padded stanchion on the baseline, a shot-clock LED box on top of each backboard (shows `env.shotClock`).
- **Surroundings**: courtside barrier/ad boards ringing the court at |z|=8 and |x|=14 (LED ribbon boards that scroll text in code: "RIM RIOT", team names, fake sponsors that are original e.g. "VOLTCOLA", "TURBO TIRES", "ZAP BURGER", "MEGAPHONE" — invented), **tiered stands on all four sides** filled with a **crowd of thousands of instanced low-poly spectators** (seated; shirts coloured by the two teams' colours + neutral colours, varied skin/hair, they bob/stand/wave/jump driven by `excitement` + `crowd.react` using a vertex-shader or instance-matrix trick — must be cheap), camera flash sparkles in the stands, a hanging 4-sided scoreboard/jumbotron over centre court (text drawn to canvas: team abbrs, scores, clock, quarter), steel truss ceiling with spotlight rigs, volumetric-looking light cones (additive cones), banners with team names/championships, tunnels/doorways, the dim "arcade night" look: warm court lights, magenta/cyan neon accents, dark stands with spotlights. 
- **Lighting & shadows**: soft shadow-casting key light that follows `focusX/focusZ` (shadow map 2048, tight frustum) so players/ball get real shadows on the court; hemisphere + env-map for fill; `scene.environment` from a tiny procedural PMREM. Tone mapping ACES, sRGB. Also a `createPost(renderer, scene, camera, quality)` in `src/render/arena/post.js` → `{ render(dt), setSize(w,h), setBloom(s), setFlash(v), setVignette(v), setAberration(v) }` (EffectComposer: render + modest bloom for neon/fire + vignette/film grain + subtle chromatic aberration pulse; must cost < 3 ms on a 4090 and have a `low` bypass).
- Test page `src/dev/arena.js`: orbiting/preset cameras (main broadcast, low hoop cam, behind-backboard cam, baseline cam, overview), buttons/keys to fire rimHit/swish/dunkShake/shatter/crowd reactions, plus placeholder capsules for 4 players/ball so you can judge scale. Screenshots from each camera are your evidence.
- Performance budget: < 250 draw calls, < 1.5 M triangles on screen, crowd instanced, textures ≤ 2048², total creation time < 1.5 s on the dev box.

## UI module — `src/ui/` (owner: ui agent)
All 2D UI is drawn on a **2D canvas overlay** (`<canvas id="ui">` provided by the lead, full window, drawn at devicePixelRatio) using a **pixel/arcade look built in code**
— there are no web fonts available: write your own chunky bitmap font (5x7-style glyph table for A–Z, 0–9 and punctuation `! ? . , : ; - + / ' " % # & ( ) < > *` and a heavier “display” variant made by scaling/outlining) and draw text with it (crisp nearest-neighbour scaling, outlines, drop shadows, gradient fills: yellow→orange, team colours). For small readable text use the same font at 2–3×.
Entry `src/ui/index.js`:
```
const ui = createUI({ canvas, audio, teams: TEAMS, players: PLAYERS })
ui.resize(w, h, dpr)
ui.showMenu(initialScreen?, opts) → starts the menu flow: title → mode → (difficulty) → team select (+ player pick) → controls card → `onStart(matchConfig)`
ui.onStart = (config) => {}          // called when the menu flow completes
ui.menuInput(ev)                      // {type:'nav'|'confirm'|'back'|'start', dir:'up'|'down'|'left'|'right', pad:0|1|null} fed by the lead's input layer; the UI also draws its own selection cursor
ui.hideMenu()
ui.drawHUD(h, dt)                    // per-frame in-game HUD (see below) — draws into the overlay each frame (clears the canvas first)
ui.call(key, data)                   // big on-screen call banners (see below); queued/stacked sensibly, never covering the action's centre for more than ~1.2s
ui.feedback(screenX, screenY, text, tone)   // small floating text near a player: tone 'good'|'bad'|'info' (shot feedback "PERFECT RELEASE", "CONTESTED", "BLOCKED", “+3” …)
ui.showBreak(info)                   // quarter-break / halftime panel (scores by quarter, leaders, “press any button / next quarter in N”) 
ui.showFinal(info)                   // final screen: winner banner, score by quarter, box score for the 4 players (PTS, DNK, REB, STL, BLK, SHV, 3PM), buttons REMATCH / NEW GAME
ui.showPause(opts) / hidePause()      // Resume / Restart / Quit, + control reference
ui.pauseInput(ev)                     // same ev format as menuInput
ui.setOverlayFlash(color, alpha)      // full-screen flash (e.g. fire ignition, buzzer)
ui.showIntro(info)                    // pre-tip-off matchup card: team logos/colours, the 4 players with portraits drawn from simple shapes, “PRESS ANY BUTTON”
```
- `h` (HUD state) each frame: `{ phase, quarter, quarterLabel ('Q1'..'Q4','OT','2OT'), clock, shotClock|null, score:[a,b], teams:[teamObj,teamObj], colors:[c0,c1] (hex ints for the sides),
  possession:0|1|-1, players:[{ idx, team, slot, name, short, number, turbo 0..1, fire:bool, hasBall, human:-1|0|1, head:{x,y,visible} (screen px of the top of the head, CSS px), stats:{pts,dunks,reb,stl,blk,shv,threes} } ×4],
  shotMeters:[{ idx, head:{x,y}, t (0..1 progress through the jump), good0, good1 (the green window in t), released:bool, quality ('PERFECT'|'GOOD'|'EARLY'|'LATE'|null) }], 
  timeout? none, bigScoreFlash?, momentum? none, replay:bool (draw REPLAY styling: letterbox bars, scan lines, "REPLAY" badge), film:bool (true in film mode: hide control hints) }`
  HUD layout: arcade-style scoreboard at top centre (team abbr + colours + big score for each side, quarter + game clock, shot clock with last-5-seconds red pulse), **turbo bars** for each human player at the bottom corners (and small bars/arrows over every player's head: human arrows “P1”/“P2” coloured per human, CPU players get a name tag), a **FIRE** indicator when a player is on fire (name tag turns flaming with animated text), shot-meter arc (a thin arc above the shooter's head that sweeps while jumping with a bright green window around the apex; flashes on release with the quality text).
  Must be readable at 1920x1080 on a video recording: big, high contrast, no tiny text during play.
- `ui.call(key, data)` keys (each has its own colour/animation style; data = `{ team, player, text? }`):
  `slam` (+data.text = dunk name e.g. 'WINDMILL'), `oop`, `three`, `swish`, `block`, `steal`, `shove`, `fire` ("HEATING UP" / data.text), `fireOut`, `goaltend`, `shotclock`, `buzzerBeater`, `overtime`, `tipoff`, `quarterStart` (data.text = 'QUARTER 2'), `quarterEnd`, `final`, `streak` ('3 IN A ROW'), `comeback`, `brick`, `reb`, `perfect`, `bigshove` ('FLATTENED!'), `shatter` ('BACKBOARD DOWN!'), `lastMinute`, `readygo` ('3','2','1','GO!' with data.text). Banners slide/bounce/shake in with 1990s arcade flair (scale pop, shake, colour flashing, sparkles/stars built from pixels), hold ~1 s, whoosh out.
- Menus must be fully operable with keyboard and gamepads, show **the controls** clearly, and be quick: a first-time player should reach a match in ≤ 4 key presses (title → "1 PLAYER" → team (default selected, confirm) → "play"). Show each player's stats as bars (speed, dunk, shoot, three, pass, steal, block, strength) and a little drawn character badge in team colours with their look (skin/hair colour). Team select shows 4 teams, picks 2 sides (1P picks theirs then CPU gets a random other; versus: both pick), and which of the two players you control. Difficulty: ROOKIE / PRO / LEGEND with one-line descriptions.
- Dev page `src/dev/ui.js` with a fake HUD feed (animated clock, scores, turbo, fire) and keys to trigger every call/screen so you can screenshot each.
- Performance: cache pre-rendered text (offscreen canvases) so drawing the HUD costs < 1 ms; no per-frame allocations beyond trivial.

## Events (sim → presentation), for reference
The lead wires events to audio/ui/fx. Event objects are `{ type, ...}`: tipoff, jump, land, dribble, pass, lob, catch, shot, rim, board, swish, score, dunk, block, steal, swipe, shove, fall, goaltend, shotclock, buzzer, fire, fireOut, periodStart, periodEnd, final, rebound, loose, turnover …

Everyone: when you finish, reply with (1) what exists and the exact public API as implemented, (2) screenshots/evidence you checked, (3) known gaps. Work in order of importance: get a working, integrated, good-looking core first (API complete with decent visuals/sound), then polish. Keep going until it looks/sounds genuinely good — you have a few hours — but report back in time (aim < 2.5 h) with a stable API.
