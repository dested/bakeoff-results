# RIM RIOT — build spec (internal)

An original 2-on-2 arcade basketball game (three.js). 90s arcade energy: no fouls, huge dunks, shoving,
a player who catches fire. EVERYTHING is original: league ("The Riot Circuit"), teams, players, names, lines.
Never reference a real league, team, player, sponsor or an existing game (no catchphrases from other games either).
No downloaded assets of any kind: geometry, textures, fonts, sounds are all generated in code.
Runs offline in desktop Chrome on an RTX 4090 at 60 fps (WebGL2, `THREE.WebGLRenderer`).

## Layout

```
index.html              page (import map -> vendor/three)
vendor/three/           three r170: three.module.js + addons/ (postprocessing, shaders, objects/Reflector, utils)
src/main.js             boot, game flow, loop                          (lead)
src/sim/                pure deterministic game logic, no DOM/three    (lead)
src/sim/constants.js    COURT dimensions, RULES  (READ THIS)
src/sim/teams.js        LEAGUE, TEAMS, player defs (READ THIS)
src/render/arena.js     court, hoops, stands, crowd, lights            (ARENA agent)
src/render/player.js    player rig + procedural animation              (RIG agent)
src/audio/audio.js      all sound, synthesized with WebAudio           (AUDIO agent)
src/ui/ui.js (+css in JS) HUD, callouts, menus                         (UI agent)
dev/<name>.html         each agent's own test page
```

Imports: `import * as THREE from 'three'` and `from 'three/addons/...'` (import map in dev, esbuild in prod).
Only plain ES modules, no TypeScript, no frameworks, no other npm packages. CSS must be injected from JS
(a `<style>` tag) — there is no CSS loader. Code must also bundle with esbuild (no top-level await, no
`import.meta.url` asset tricks, no web workers from separate files).

Each agent owns ONLY its files (its `src/<area>/` files and `dev/<name>.html`). Do not edit other files,
do not run `lab`, do not touch `build`/`run`/`package.json`. Extra helper modules inside your own folder are fine.

## Dev tooling

- Static server: `node scripts/serve.mjs --port <your port> --root /w/project` (run in background, kill it when done).
- Screenshot with the real GPU (headless Chromium on the RTX 4090):
  `node /tmp/hoops-tools/shot.mjs "http://127.0.0.1:<port>/dev/<name>.html?x=1" /tmp/<name>-1.png --w 1920 --h 1080 --wait 2000`
  options: `--eval "<js>"` (prints result), `--frames N --every ms` (sequence -> _00.png ...), `--fps` (measures rAF rate),
  `--keys "ArrowDown,Enter"`, `--log` (print all console output). Console errors are always printed.
  LOOK at your screenshots (Read tool) and iterate until it looks great — that is the job.
- Keep temp files in /tmp. Do not leave servers or browsers running.

## World conventions

- Units metres / seconds. Y up. Court in the XZ plane centred at the origin, long axis = X.
  Baselines x = ±12.5, sidelines z = ±6.75. Rim centres at (±11.0, 3.05, 0), rim radius 0.23.
  Backboard front face at x = ±11.42 (1.83 wide, 1.07 tall, bottom edge y = 2.9).
  Three-point arc radius 6.5 around the rim centre, straight corner segments at |z| = 5.9.
  All numbers live in `COURT` (src/sim/constants.js) — import them, never hard-code.
- Team 0 attacks the +X basket, team 1 attacks the −X basket. `hoops[0]` is the hoop at −X, `hoops[1]` at +X.
- The main broadcast camera sits on the +Z side looking toward −Z (so +X is screen-right), elevated ~7–10 m,
  roughly 20–26 m from the court centre line, FOV ~32°. It pans along X with the ball. Replay cameras go anywhere
  (low under the basket, orbiting), so the arena must look good from all inside angles.
- A facing angle θ means forward = (cos θ, 0, sin θ).
- Ball radius `COURT.ballR` (0.125).

## Module contracts

### ARENA — `src/render/arena.js`

```js
export function createArena({ renderer, teams /* [teamDef, teamDef] from teams.js */ })
// returns
{
  group,            // THREE.Group containing everything (floor, lines, hoops, stands, crowd, lights, boards)
  hoops,            // [hoopAtMinusX, hoopAtPlusX], each:
                    //   { rimCenter: Vector3, swish(strength01, vyDown), shake(strength01), setFire(bool), setLight(bool) }
                    //   swish = net flick when a ball drops through; shake = rim/backboard rattle (dunks, clanks);
                    //   setFire = net burning (when the scorer is on fire); setLight = red LED frame around the backboard (buzzer)
  update(dt, time, s), // every frame. s = { excitement:0..1, score:[a,b], clock, shotClock, quarter, phase, cheerTeam:-1|0|1 }
                    //   excitement drives crowd motion (0.15 calm murmur .. 1 everyone jumping)
  setTeams(t0, t1), // repaint team colours/logos (court paint, jumbotron, banners). t0 is the home team.
  flash(n),         // n camera flashes sparkle in the crowd over the next ~1 s
  sunLight,         // the main shadow-casting DirectionalLight (so the lead can tune it)
  dispose(),
}
```
Owns ALL static scenery and lighting: hardwood floor with painted lines (procedural canvas texture, glossy,
ideally with real-time planar reflections of players — `three/addons/objects/Reflector.js` or an equivalent
custom mirror pass blended into the wood), centre-court logo for RIM RIOT / The Riot Circuit, team-coloured keys,
hoops (stanchion with padding, glass backboard with white square, orange rim, an animated net, shot clock box
above each backboard showing `s.shotClock`), scorer's table + LED courtside boards with fictional sponsors,
tiered stands filled with thousands of instanced spectators that animate by `excitement` (vertex-shader
animation, per-instance colours, some in team colours), camera flashes, upper bowl fading into darkness, a centre-hung
jumbotron (canvas texture: team abbreviations, score, clock, quarter), light rigs / glowing fixtures, banners.
Lighting should make players pop: strong key light with soft shadow map covering the whole court
(shadow camera fitted to the court), fill, and coloured rim lights. Tone mapping is ACES, output sRGB, bloom
is applied by the lead in post (threshold ~0.9) — make LEDs/lights emissive >1 so they bloom.
Budget: < 250 draw calls, < 2 M triangles, steady 60 fps at 1920×1080 with the mirror pass on.
Players and the ball are added to the scene by the lead (they must appear in reflections automatically).

### RIG — `src/render/player.js`

```js
export function createPlayerRig(def /* player def from teams.js */, team /* team def */)
// returns
{
  group,              // THREE.Group, add to scene. The rig positions/rotates it itself from the view.
  update(view, dt),   // pose the body for this frame (see view below). dt can be tiny (slow-mo replays) or 0.
  ballPos,            // THREE.Vector3 (world): where the ball centre is while this player holds it (updated in update)
  headPos,            // THREE.Vector3 (world): top of head, for HUD labels
  chestPos,           // THREE.Vector3 (world)
  setFire(level01),   // body glows like hot coals (emissive); flames themselves are particles made by the lead
  snap(),             // drop any pose-blend state (called when the timeline jumps, e.g. replay start/end)
  height,             // def.height
}
```
Stylised chunky action-figure athletes built from primitives in code (capsules/spheres/boxes, smooth shaded,
slightly oversized heads and hands, big shoes): torso with jersey in team colours (number + name via canvas
texture, front and back), shorts, bare arms/legs in `def.skin`, shoes, face (eyes, brows, mouth) and the
`def.hair.style` / `def.extras` listed in teams.js. The 12 players must be recognisable at a glance from the
broadcast camera: height (1.73–2.27 m), `build`, hair silhouette, accessories all matter. Cast shadows.
Joint hierarchy with at least: hips, spine/chest, neck/head, shoulders, elbows, wrists(hands), thighs, knees, ankles.
Include 2-bone arm IK so hands can be driven to world targets.

`view` (one per player per frame, produced by the sim):
```js
{
  x, y, z,      // feet position in world; y = height of feet above the floor (jumps come from the sim)
  facing,       // yaw θ: forward = (cos θ, 0, sin θ)
  vx, vz,       // ground velocity m/s (top speeds ~5.5–7.5, turbo ~+35%)
  anim,         // state id, table below
  t,            // seconds since this anim state started
  dur,          // nominal length of the state in seconds (0 = open ended)
  variant,      // integer, meaning per anim
  hasBall,      // this player holds the ball
  hand,         // +1 right-handed, -1 left: dribble / shoot / swipe hand
  turbo,        // sprinting flag
  relT,         // shoot/layup/pass: seconds since the ball left the hands, -1 while still holding it
  slamT,        // dunk/oop: anim time at which the ball goes through the rim
  hangT,        // dunk/oop: seconds the player hangs on the rim after slamT
  target,       // {x,y,z} world point or null: rim centre (shoot, layup, dunk, oop), the ball (jump, steal), receiver (pass)
  fire,         // on fire
  defending,    // the other team has the ball: use a defensive stance
  speed01,      // current speed / this player's top speed
}
```
Animations (`anim`):

| id | driven by | notes |
|---|---|---|
| `move` | vx,vz,hasBall,defending,turbo | all ground locomotion. Blend idle ↔ jog ↔ sprint by speed. With `hasBall`: dribble with `hand` (the rig animates the bounce itself: ballPos goes hand→floor→hand, faster when running; stationary = slow pound dribble). `defending`: low wide guard stance, arms out, shuffle steps relative to facing. Idle has breathing/weight shift. |
| `shoot` | t, relT | jump shot. 0–0.10 s gather/crouch on the ground, then the sim lifts `y` (apex ≈ 0.44 s, lands ≈ 0.78 s). Ball goes up above the forehead, shooting hand under, guide hand on the side; when `relT>=0` flick the wrist and hold the follow-through. Face `target`. |
| `layup` | t, relT | dur≈0.75. One knee up, ball carried up in `hand` and rolled off the fingertips at relT=0 (≈0.40 s), high one-hand finish. |
| `dunk` | t, slamT, hangT, variant, target | airborne choreography over u=t/slamT (0→1), then the slam: hand(s) drive the ball down THROUGH the rim at `target` exactly at t=slamT (use IK so the hand is on the rim), then hang on the rim for hangT (hands on rim, legs swinging), then let go and land (the sim drops `y`). Variants: 0 one-hand tomahawk, 1 two-hand power jam, 2 windmill (straight arm circles a full revolution), 3 reverse (body turns back to the basket, dunk backwards over the head), 4 360° spin, 5 between-the-legs (ball passes under a raised leg), 6 front-flip somersault (full forward rotation of the body, then slam), 7 rocket: tight tuck, ball cocked way behind the head with both hands, ferocious. Extra body yaw/pitch for 3,4,6 is applied by the rig on top of `facing`. slamT is 0.55–1.3 s. |
| `oop` | t, slamT, hangT, hasBall | alley-oop: leaps with both arms reaching up/back for the lob (no ball yet); once `hasBall` flips true, cradle and slam at slamT like a dunk, hang, land. |
| `pass` | t, relT, variant, target | dur 0.30, ball leaves at ≈0.10 s. 0 two-hand chest pass, 1 overhead two-hand, 2 no-look behind-the-back, 3 one-hand lob upward. |
| `steal` | t | dur 0.30. Lunging low swipe with `hand` across the body. |
| `shove` | t | dur 0.38. Both forearms thrust forward hard, body lunges. |
| `jump` | t, variant | vertical leap (sim drives y, ≈0.65 s in the air). 0 block: one arm fully extended swatting, 1 rebound: both arms up, grabs and chins the ball if hasBall, 2 tip-off reach with one hand. |
| `fall` | t, dur, variant | dur≈1.25. 0 knocked onto the back, 1 knocked forward onto the chest. 0–0.35 falling, lies on the floor, last 0.4 s gets up. |
| `stumble` | t | dur 0.45. Off-balance stagger, arms flailing. |
| `celebrate` | t, variant | loops. 0 fist pump, 1 double biceps flex, 2 arms out wide strut, 3 points to the sky hopping, 4 dejected (hands on head/knees). |
| `hold` | t | standing with the ball held overhead in both hands (inbound pass). |

Requirements: smooth cross-fades between states (~0.08–0.12 s, pose blending on joint quaternions), no pops,
feet on the floor when y=0 (pelvis drops when knees bend), believable weight: lean into runs, squash on landings,
arms pump. Everything a pure function of the view plus small blend state, so a recorded list of views can be replayed
at any speed (slow-motion replays feed recorded views with tiny dt). Cost: ≤ 40 draw calls per player.

### AUDIO — `src/audio/audio.js`

```js
export function createAudio()
// returns
{
  init(),                 // create the AudioContext right away and call resume(); keep retrying (timer + any user gesture)
                          // until ctx.state === 'running'. Must be safe to call more than once. Nothing may throw if audio is blocked.
  ready,                  // getter: ctx is running
  setVolumes({ master, sfx, music, crowd, voice }),   // 0..1 each
  sfx(name, { vol = 1, x = 0, pitch = 1 } = {}),      // one-shots; x = court x in metres (−12.5..12.5) for stereo pan
  crowd(level01),         // continuous crowd bed: 0.1 quiet murmur … 1 deafening. Smooth it internally.
  cheer(strength01),      // one-shot roar swell on top of the bed
  groan(strength01),      // "ooooh" on misses / big blocks
  chant(kind),            // optional rhythmic crowd figure: 'stomp' | 'clap' | null
  music(name),            // 'title' | 'menu' | 'game' | 'tense' | 'victory' | null, cross-faded
  say(key, { priority = 1 } = {}),  // announcer voice line, see below
  setFire(on),            // looping fire crackle/roar bed while someone is on fire
  pause(bool),            // duck/suspend for the pause menu
}
```
All sound is synthesized (oscillators, noise buffers, filters, envelopes, waveshapers, convolution with a generated
impulse for arena reverb). No audio files. Mix: master through a compressor/limiter; never clip; arena reverb send.
`sfx` names: `bounce` (ball on hardwood, vol = impact), `dribble`, `swish`, `swishFire`, `rim` (clank), `rimRattle`
(in-and-out), `board` (backboard thud), `dunk` (rim slam + boom), `dunkBig` (earth-shaking, with sub drop and crowd-hit),
`whoosh` (pass), `lob`, `catch`, `steal` (slap/pop), `shove` (body hit + grunt-like thud), `fall` (body on floor),
`squeak` (sneaker chirp), `jump`, `land`, `block` (hard slap), `buzzer` (period horn, ~1.2 s), `shotclock` (violation horn),
`whistle`, `tick` (clock/shot-clock warning), `fireOn` (ignite whoosh), `sparkle`, `glass` (shatter), `replayIn`, `replayOut`,
`stinger` (short brassy hit for on-screen calls), `uiMove`, `uiOk`, `uiBack`, `uiStart`.
Music: original, punchy, sample-free 90s arcade flavour (funky synth bass, drum machine, stabs, organ riffs) from a small
step sequencer scheduled with the WebAudio clock (look-ahead scheduling, no drift). `title` = big and catchy,
`game` = a tighter groove that sits under play (quieter), `tense` = final-minute variation, `victory` = short fanfare loop.
Crowd: layered filtered-noise bed with slow random swells; `cheer` adds a roar with many detuned band-passed noise voices
and a few pitched "whoo" glides; claps for `chant`.
Announcer: a synthetic arcade announcer voice built in code (formant synthesis: glottal pulse/saw source through
parallel formant band-passes, noise for consonants, a phoneme table, pitch contours with hype). Pre-render lines to
AudioBuffers lazily. Lines (`say` keys → text) live in `src/audio/lines.js` exported as `LINES` so the HUD can print the
same words; keep the keys below and add 2–3 alternates per key where it makes sense (pick randomly):
`tipoff` "Let's riot!", `dunk` "Slammed home!", `dunkBig` "He bent the rim!"/"Sky high!", `oop` "Special delivery!",
`three` "From way out!", `threeDeep` "From the parking lot!", `swish` "Nothing but string!", `block` "Denied!"/"Not in here!",
`steal` "Picked clean!", `shove` "Flattened!", `spark` "He's sparking!", `fire` "He's ablaze!"/"Full blaze!",
`fireOut` "Doused!", `buzzer` "At the horn!", `goaltend` "Goaltending!", `shotclock` "Shot clock!", `lead` "Lead change!",
`tie` "All square!", `overtime` "Overtime!", `final` "That's the game!", `miss` "Off the iron!", `poster` "On his head!",
`q2`,`q3`,`q4` "Second quarter" etc, `halftime` "Halftime!", team names (`team_<id>`: e.g. "Volt City Surge").
(Use "they/it" style wording where needed — two players are women; avoid gendered lines or provide neutral alternates
and expose `say(key, {female})` if you keep any.)
You cannot listen, so verify by rendering to buffers (OfflineAudioContext in the page) and checking levels,
envelopes and spectra numerically / as plotted images.

### UI — `src/ui/ui.js`

DOM/CSS/canvas overlay above the WebGL canvas (pointer-events only where needed). No web fonts: build an original chunky
arcade display face in code (e.g. a bitmap/segment font drawn to canvas or SVG with gradient fill, dark outline, hard
shadow, italic skew) for scores, calls and titles; system sans-serif stack only for small body text.
Look: loud 90s arcade cabinet — thick outlines, hot gradients, team colours, slam-in animations, screen-fitting at
any size (scale everything from a 1920×1080 design size; must also work at 1280×720).

```js
export function createUI(root /* HTMLElement covering the window */, { teams, league })
// returns
{
  // --- menus (one at a time; each call replaces the previous screen) ---
  showTitle({ onStart }),                       // logo + "PRESS ANY BUTTON" (3D attract demo runs behind, keep it see-through)
  showMainMenu({ onChoose }),                   // onChoose('1p' | '2p' | 'coop' | 'demo' | 'controls')
  showSetup({ mode, onDone, onBack, onHover }), // difficulty (rookie/pro/legend, not for 2p) + each side picks a team; shows both
                                                // players of the highlighted team with stat bars. onDone({ teams:[iHome,iAway], difficulty })
                                                // In '1p' the human picks their team then the opponent (or random). In '2p' P1 and P2
                                                // pick simultaneously with their own controls and ready up. 'coop': shared team then opponent.
  showControls({ onBack }),                     // keyboard + gamepad layouts and the move list
  showPause({ onResume, onRestart, onQuit, onControls }),
  showBreak({ title, sub, teams, score, quarterScores, playerStats, seconds, onDone }), // quarter / half-time stats card; auto-continues
  showFinal({ teams, score, quarterScores, playerStats, mvp, winner, onRematch, onMenu }),
  showIntro({ teams, seconds, onDone }),        // versus splash over the 3D scene before tip-off: team names, colours, the 4 players
  hideScreen(),
  screen,                                       // getter: current screen name or null
  nav(action, slot),                            // menu input from the lead: action = 'up'|'down'|'left'|'right'|'ok'|'back'; slot = 0|1 (which human)
                                                // (the lead translates keys/gamepads; UI must not add its own key listeners, mouse clicks are welcome too)
  // --- in-game HUD ---
  hud: {
    show(bool),
    setMatch({ teams:[t0,t1], players:[{ def, team, label:'P1'|'P2'|'CPU', human:bool }] x4 }),
    update(s),      // every frame; must be cheap (only touch the DOM when a value changes).
                    // s = { score:[a,b], quarter, overtime:n, clock, shotClock, phase, possession:-1|0|1,
                    //       players:[{ turbo:0..1, fire, streak, hasBall, sx, sy, onScreen, y }] x4 }  (sx,sy = head position in CSS px)
                    // Draw: score bug (team colours, abbreviations, scores, quarter, game clock with tenths under 10 s,
                    // shot clock turning red under 5), a panel per human player (name, number, turbo meter, fire state),
                    // a marker above every player (P1/P2 arrows in player colour, small CPU tags, ball-handler highlight),
                    // off-screen arrows for humans.
    shotMeter(slot, v), // v=null hide; otherwise { sx, sy, fill:0..1, sweet:[a,b] } release-timing meter next to the shooter
  },
  callout(text, { tier = 1, color, sub } = {}), // big on-screen call. tier 1 small ("STEAL!"), 2 big ("SLAMMED HOME!"), 3 screen-filling ("ABLAZE!")
  tag({ sx, sy, text, sub, tone }),             // small floating label at a screen position: tone 'perfect'|'good'|'bad'|'info' (e.g. "PERFECT 64%", "LATE · CONTESTED 18%")
  banner(text),                                 // persistent corner banner, e.g. 'REPLAY' with a blinking dot; null hides
  ticker(text),                                 // one-line lower-third message ("SHOT CLOCK VIOLATION", "END OF Q1")
  flash(color),                                 // quick full-screen colour flash
  setScale(), dispose(),
}
```
Player stat line: `{ name, team, pts, fgm, fga, tpm, tpa, dunks, reb, ast, stl, blk, shoves }`.
