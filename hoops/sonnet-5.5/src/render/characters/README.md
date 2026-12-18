# Characters module (`src/render/characters/`)

Procedural stylised arcade humanoids + basketball, no assets. Entry: `index.js`.

```js
import { createPlayerModel, createBallModel } from './render/characters/index.js';
const m = createPlayerModel({ look: PLAYERS[id].look, colors: TEAMS[i].home /* or .away */, number: 55, name: 'ANVIL' });
scene.add(m.root);
m.update(P, dt, now);          // P = interpolated RenderState player; sets root.position (P.x,P.y,P.z) and root.rotation.y = P.yaw
m.setVisible(b); m.dispose();
m.height; m.shadowBlob;        // metres; blob-shadow mesh (child of root, ~0.6*H wide, fades with height) - hide it if the arena shadows are enough
m.headPos(out);                // world pos just above the top of the head incl. hair, in WORLD up (so a lying player's tag sits above the lying head)
m.handPos(side, out);          // side 0 = left, 1 = right: world position of the palm centre (debug / optional)
const b = createBallModel();   // b.mesh is a THREE.Group (sphere child has castShadow); scene.add(b.mesh)
b.update(ballState, dt);       // position + world-axis spin (sx,sy,sz), flame trail while ball.fire
b.setFire(bool);               // optional override; ball.fire in the state also drives it
```

Everything is built in "H units" (player height = 1) under `root -> scaleG(H)`. Skeleton: tilt (whole-body pivot at the feet) ->
pelvis -> spine -> neck/head, shoulders -> elbows -> wrists, hips -> knees -> ankles. ~17 merged vertex-coloured meshes per
player (+1 blob, +1 FX draw call), one jersey canvas texture each (number front/back, name on the back).
`model.update` costs ~0.03 ms/player (4 players ~0.13 ms measured in `__chars.bench()`), no per-frame allocation.

## What the model reads from `P`
`x,y,z,yaw,vx,vz,speed,anim,animT,phase,dunkId,relT,stance,ballMode,bx,by,bz,grip,gx,gy,gz,fallDir,celeb,dribble,usingTurbo,fire,hit,lean`
(missing fields are tolerated). Anim handling:

| anim | notes |
|---|---|
| `loco` | idle/walk/run/sprint, strafe/backpedal from velocity vs yaw, offense/defend/neutral stance, foot-locked cycle (stride follows distance). ballMode 1 = both hands hold, 2/3 = one-hand dribble (hand rides the ball, never below waist), 4 = both reach, 5 = one hand swats. |
| `shootJump` | phase 0..1; crouch, legs tuck, release follow-through (gooseneck) driven by `relT`. |
| `layup` | right hand for ballMode 2, mirrored for 3; knee drive on the ball-hand side. |
| `pass` | chest pass, or overhead pass if the ball starts above the shoulders; ball hands IK until `relT >= 0`. |
| `swipe` | lunge + arm sweep; IK to (bx,by,bz) only around the middle of the sweep (ballMode 5). |
| `shove`, `fall` (fallDir<0 back / >0 forward), `celebrate` (0..4, uses `animT`), `tipoff` | as in the contract. `fall` shows dizzy stars while lying. |
| `airUp` | block / rebound / tip-off: arms up, or IK to the ball (ballMode 4 both, 5 one hand, 1/2/3 holding). |
| `dunk` | 11 styles (see `dunk.js`), body = keyframe tracks over the dunk timeline, arms IK to the ball for ballMode 1/2/3/4; after the slam hang-dunks reach for the nearest hoop's rim. ballMode 3 mirrors a one-hand dunk. |
| `hang` | hands IK to (gx,gy,gz) while `grip`>0.5, drop in the last 20% of phase. Style per `dunkId`: bend (slam2/oopSlam), pedal (doublepump), arch (backscratch), one-hand swing with scissor legs (windmill/oopWind), one-hand + bicep flex (tomahawk), one-hand rock with crossed ankles (cradle). |

* Ball world position comes from the sim; hands follow it by 2-bone IK. If it is beyond arm reach while airborne, the whole body is
  lifted/shifted by the *minimal* amount (iterative projection, <= 0.4 H, smoothed) so the hands stay on the ball. With the sim's
  dunk `lift` the dunks need almost none (mean 0.01-0.06 H); jump shots / lay-ups (ball up to 1.46-1.5 H) still need ~0.17 H.
* `yaw` spin (dunks) is read from `P.yaw`; the chest lags / head leads automatically with the spin rate.
* Celebrations turn chest/head towards +z (the main camera side) so they read from the broadcast view. Eyes blink every 2-5 s (lids are a hidden mesh).
* `look.sleeveArm` ('L'|'R', default 'R') picks the sleeved arm.
* `fire`: flames off head/back/shoulders/hands/feet + warm glow; `usingTurbo`: speed streaks + dust; `hit`: soft white flash.
* Anim changes cross-fade in 50-140 ms (final pose snapshot -> new pose), IK weights are smoothed separately.

## Files
`build.js` meshes/rig · `geom.js` loft/ellipsoid/merge kit · `textures.js` jersey/ball/blob canvases · `pose.js` channels + tracks ·
`ik.js` two-bone solver · `apply.js` pose -> joints (+leg/arm IK) · `loco.js` · `moves.js` · `dunk.js` · `fx.js` particles (one instanced
batch per player / ball) · `ball.js` · `model.js` per-player state machine · `util.js` helpers (grip presets, mirror).

## Dev pages
* `src/dev/chars.js` (+ `chars_sim.js` fake sim, `chars_stage.js` shared stage). Bundle: `node tools/bundle.mjs src/dev/chars.js /tmp/chars/site/h` and open `?mode=lineup`,
  `?mode=anim&player=sting&anim=dunk:windmill&cam=side`, `?mode=sheet&anim=dunk:windmill&player=sting&n=12&cols=4&cam=rimzoom` (contact sheet),
  `&t=1.2` freezes at a time, `&cam=side|side34|front|back|closeup|main|track|rimside|rimzoom|rimlow|rimfront|rimback`.
  Console helpers: `__chars.bench()`, `__chars.soak()` (NaN scan over every driver), `__chars.dump(i, 'L')`, `__chars.footSlide(name)`.
* `src/dev/chars_game.js`: runs the REAL sim (src/sim) headlessly, records every tick and replays it through the models with the real
  game cameras (`CameraDirector`): `__cg.scenario('match'|'dunk:windmill'|'jshot'|'layup'|'pass'|'swipe'|'shove'|'block'|'rebound'|'defend'|'dribble'|'celeb'|'lob')`,
  `__cg.run(playerIdx, anim)`, `__cg.strip({tick, span, n, cols, cam:'bcast'|'low'|'side'|'base'|'rim', focus, zoom, region, keep})` (contact strip),
  `__cg.assistStats()`, `__cg.slideStats()`, `__cg.nanCheck()`, `__cg.bench()`, `__cg.headCheck(idx)`.

## Known gaps
No cloth simulation for the jersey, fingers are a fixed cupped shape, overhead-pass and lay-up are authored right-handed (left is mirrored),
the dribble hand does not re-grip when the sim moves the ball far from the body, planted feet do not pivot when the sim turns the body quickly.
