# LAST REEF — build contract for the render / UI / audio work

Game: a 30-wave tower defense on ONE map, theme **a dying coral reef** (not medieval, not space).
You defend the **Coral Heart** (bottom right) against **the Spill**: oil, plastic, invasive species, ghost nets, a rogue trawler.
Towers are reef animals: Pistol Shrimp, Sea Urchin, Cone Snail, Moon Jelly, Electric Eel, Archerfish, Lanternfish, Giant Clam.
Plain-JS ES modules in `/w/project/web/`, **no build step, no dependencies, NO network at runtime** (no CDN/fonts/images from the web;
everything procedural: canvas 2D drawing + WebAudio synthesis). Desktop Chrome, 1920x1080 is the reference size.

READ FIRST: `web/data.js` (towers, enemies, map, waves) and `web/sim.js` (the deterministic simulation). Do NOT edit those two
(or `main.js`, `layout.js`) — if you need something from the sim, say so in your final report; the sim owner will add it. Everything you
need is already on the objects below. `web/main.js` is the glue and calls your modules exactly as documented here.

## Run / test
- `cd /w/project && ./run --port 8130` serves `web/`. Open `http://127.0.0.1:8130/` (add `?seed=3`, `?film=1`).
- Screenshots with headless Chromium (already set up): `cd /tmp/pw && node shot.mjs "http://127.0.0.1:8130/?x=1" /tmp/pw/out.png 2500 1920 1080`
  (args: url, out, waitMs, width, height; prints console errors). Look at the PNGs with the Read tool — judge the look critically and iterate.
  For richer tests write your own playwright-core script in /tmp/pw (see shot.mjs; chromium path is in it) — e.g. call
  `window.__td.game` APIs to build towers and fast-forward (`for(i<N) game.step()`) before the screenshot.
  Use your own port number (agents: renderer 8131, ui 8132, audio 8133) so servers don't collide; kill your server when done.
- Headless chrome here has no GPU: the 2D canvas is software-rendered, so judge *look*, not frame rate. Still write efficient code
  (pre-render sprites to offscreen canvases, avoid per-frame allocations/gradients in hot loops, no shadowBlur on hundreds of objects).
  On the real machine (RTX 4090) it must hold 60 fps at 1920x1080 with ~150 enemies and 40 towers on screen at 4x speed.

## Layout (web/layout.js, CSS px)
`computeLayout(W,H)` -> `{W,H,top,bottom,side,scale,ox,oy,w,h}`. The canvas covers the whole window. The 1600x900 world is drawn at
`(ox,oy)` with `scale`; HUD (DOM) occupies: top bar (height `top`=56), bottom palette (`bottom`=104), right sidebar (`side` px wide, 250–340).
Renderer paints background art over the WHOLE canvas (water extends past the world rect; world rect is the "play window"), HUD sits on top.
At 1920x1080 the world is exactly 1600x900 at scale 1.0 in the area left of the sidebar.

## Simulation objects you will read (see sim.js for exact fields)
- `game.t` (sec), `game.tick`, `game.lives`, `game.maxLives`, `game.gold` (float; show floor), `game.wave` (1..30; 0 before first),
  `game.nextWaveT` (sec until next wave starts; Infinity after wave 30), `game.phase` ('play'|'won'|'lost'), `game.lastIncome`,
  `game.waveLeaks`, `game.waveKills`, `game.stats`, `game.leakLog[]` ({wave,type,cost,reasons[],hpFrac,t,x,y}).
- `game.towers[]`: `{uid,type,spot,x,y,ups[],level,branch,mode,range(effective),s(stats),cd,disabledT,bRate,bDmg,bRange,invested,dmgTotal,dps,kills,shots,target(enemy id),angle,lastShot(game.t),state:'idle'|'active'|'blind'|'unreach'|'disabled'|'income',flash}`.
  `state==='blind'`: it sees invisible enemies it cannot target (needs Lanternfish). `'unreach'`: enemies in range it can't hit (e.g. urchin vs surface).
  `bRate>1` = buffed by a Lanternfish. `disabledT>0` = entangled by a net.
- `game.enemies[]`: `{id,type,def,x,y,px,py(prev tick, for interpolation),ang,d(distance along route),route,air(bool surface),hp,maxHp,r,
  stunT,slowT,slowAmt,wetT,markT,dazzleT,revealT,shredT,venomT,venomStacks,age,flash,netTo(tower|null)}`. `def` = ENEMIES entry (name,color,tags via `enemyTags(def)`).
  Progress along route = `e.d / e.route.len`. Invisible enemies (`def.camo`) are only targetable while `revealT>0` — draw them ghostly otherwise.
- `game.zones[]`: `{kind:'mine'|'pool',x,y,r,ttl,arm,owner}`.
- Actions (UI calls these; they return truthy on success, they check gold/spot themselves): `game.build(typeId, spotIdx)`, `game.upgrade(tower, 'a'|'b')`
  (tier 1 and tier 3 ignore the branch arg; at the tier-2 fork pass 'a' or 'b'), `game.sell(tower)`, `game.undo()`, `game.canUndo()`,
  `game.callNextWave()`, `game.cycleMode(tower, +1/-1)`. `game.upgradeInfo(tower)` -> list of available `{code,name,cost,desc}` (1 entry normally, 2 at the fork, [] when maxed).
  `game.sellValue(tower)`. `game.canBuild(type,spot)`. `game.spotTower[spotIdx]` -> tower|null. Undo stack is cleared by the next `game.step()`, i.e. undo works exactly "within the same pause".
  `MAP.spots[i] = {id,x,y}`; `TOWERS[id]` has `name, short, cost, color, key, role, blurb, mode, upgrades{'1','2a','3a','2b','3b'} each {name,cost,desc}`.
  `computeStats(type, ups)` (exported by sim.js) gives the stats object for a hypothetical upgrade set (useful for "after upgrade" previews: range/dmg/cd).
- `WAVES[n]` groups `{type,count,gap,delay,hpMul}`; `waveSummary(n)` -> `[{type,count}]`; `enemyTags(def)` -> strings ('surface','invisible','armor 7','fast','healer','splits','boss',...).
  `ENEMIES[type]` has name, blurb, color, hp (base), armor, speed, route, boss/camo flags. Scaled hp of wave n = `def.hp * hpScale(n) * hpMul` (exported from data.js).
- Events: `main.js` calls `x.onEvents(evs, game, viewState)` once per frame with ALL events since last frame (at 4x speed this may be hundreds — aggregate/throttle!).
  Event objects (`k` = kind):
  `shot {t:'shrimp'|'urchin'|'cone'|'archer', x,y,tx,ty, boom?, crit?, line?, uid}` tower fired a projectile/instant hit — draw a quick tracer/bubble from (x,y) to (tx,ty);
  `zap {pts:[[x,y],...], uid}` eel chain (pts[0] is the eel); `storm {pts}` lightning strikes;
  `pulse {x,y,r,c,t:'urchin'|'jelly'|'maelstrom',uid}` ring pulse; `boom {x,y,r,c,clam?}` explosion; `mine {x,y,tx,ty}` urchin planted a mine;
  `hit {x,y,d,id,tt}` damage dealt (d = damage after armor; may be tiny); `kill {x,y,type,boss,bounty,r,route,uid}`; `leak {x,y,type,cost,reasons[],hpFrac}`;
  `heal {x,y,id}` Red Tide pulse; `net {x,y,tx,ty,uid}` Ghost Net/Trawler entangles tower uid at (tx,ty); `flash {x,y,r}` lantern flash;
  `build {x,y,type,uid}`, `upgrade {x,y,type,code,uid,level}`, `sell {x,y,type,v}`, `undo {x,y}`; `wave {n,income}` wave n just started (income = gold granted);
  `win`, `lose`.
- Speed: `ui.state.speed` is a multiplier (1, 2, 4 ...), `ui.state.paused` boolean — main.js reads both each frame.

## Modules and their API (main.js calls these)

### `render.js` — `export class Renderer`  (owner: RENDERER agent)
- `constructor(canvas)`; `resize()` (also on window resize; `this.layout = computeLayout(innerWidth, innerHeight)`; handle devicePixelRatio, cap 2);
  `setGame(game)` (new game started: clear particles); `onEvents(evs, game, view)`;
  `draw(game, view, alpha, dtReal, nowSec)`: whole frame. `alpha` in [0,1) = fraction of a sim tick elapsed (lerp `px,py`->`x,y`).
  `toWorld(clientX, clientY)` -> `[wx, wy]`, `spotAt(wx, wy)` helper is optional (UI can do hit-testing itself with MAP.spots).
- `view` (= `ui.state`) fields you must honor: `paused, speed, placing` (tower type id being placed or null), `selected` (tower object or null),
  `hoverSpot` (spot index or -1), `showRanges` (bool: draw all tower range rings faintly), `hoverTower` (tower or null),
  `focusEnemy` (enemy or null, optional highlight), `film` (bool).
- Must draw: (1) background: deep-reef water gradient across the entire canvas, animated caustics + light shafts, drifting particles/bubbles, parallax silhouettes of coral/kelp, seabed;
  (2) the road: a sandy/dark **current channel** along `MAP.ground` with width `MAP.roadWidth`+, flow arrows/particles moving along it (show direction!), and the
  **surface drift line** along `MAP.air` (dotted ribbon of light with floating motes; clearly a different lane); spawn "tide gate" at the start; the **Coral Heart** at `MAP.heart`
  (big glowing coral heart that dims/cracks as `lives/maxLives` falls, pulses on leak); (3) build spots (`MAP.spots`) as small sandy/rock pads; when `view.placing` is set,
  highlight free spots (green if affordable, amber ring if not) and show the range ring preview of the tower on the hovered spot; (4) towers (procedural animated animal sprites for all 8 types;
  level shown by pips + visual growth; branch 'a'/'b' tints/ornaments; they should visibly aim at their target and recoil on shot; lantern glows; clam opens/closes; clam income pops "+N");
  (5) enemies (procedural sprites for all 11 types, readable at a glance; shadows; air enemies drawn above with bob and a shadow on the seabed; camo = faint outline unless `revealT>0`);
  (6) readability overlays — THIS IS JUDGED: tower **state badges** (blind = crossed eye, unreach = X, disabled = tangled net icon + shrinking timer ring, buffed = small glow);
  a thin **target line** from a tower to its `target` enemy while it has a shot cooldown running; cooldown arc ring on selected tower; enemies' **HP bars** when damaged or boss, with status icons/colors
  (slowed=blue tint, stunned=stars, marked=red reticle, venom=green drip, wet=droplets, dazzled, shred=cracked armor, revealed=eye); healers show their heal aura ring;
  **leak danger**: enemies in the last 22% of their route get a red pulsing chevron/marker and the Heart's rim pulses red when anything is close; on a `leak` event show a big red floating
  "-N" at the Heart plus shake; floating damage numbers (aggregate: only show hits >= some size, merge per enemy, cap count); kill pops with coin sparkles "+N" gold in yellow at kills of bounty>=5 (aggregate small ones);
  boss: big health bar across the top of the map area; (7) FX particles for every event listed above (tracers, rings, eel lightning with jitter, storm strikes, mines, booms, heal motes, nets drawn as a line from enemy to tower);
  (8) placement ghost, selected-tower highlight + range ring (also show the *upgraded* range faintly? optional), hovered tower range ring; (9) screen shake (small) on leak/boss kill.
- Art direction: luminous, saturated bioluminescent colors on deep teal/navy, soft glows via `globalCompositeOperation='lighter'` radial gradients (cache gradient sprites), cute-but-readable creatures with outlines.
  Tower colors in `TOWERS[id].color`; enemy colors in `ENEMIES[id].color` (you may tweak shading). Keep all gameplay-relevant shapes crisp and high-contrast against the water.
  A tiny amount of text on canvas is fine (damage numbers, +gold); all other text is DOM (UI agent).

### `ui.js` — `export class UI`  (owner: UI agent) — DOM HUD + all input
- `constructor({game, renderer, sfx, root, film, newGame})` — `root` = `#hud` (full-window overlay, pointer-events none; make your own panels `pointer-events:auto`). `film` bool: in film mode there is no user,
  so: no title screen, no help overlay, no cursor, no hotkey hints blocking the view — but the HUD is shown (it is part of the product), and panels reflect `state.selected` etc. set by the film director.
  `newGame(seed?)` callback restarts (seed optional -> random). 
- `state` (the object read by main/renderer): `{paused:boolean, speed:number, placing:string|null, selected:tower|null, hoverSpot:int, hoverTower, showRanges:boolean, film:boolean, focusEnemy}`.
  Starts `paused:true` with a start overlay (not in film mode: `paused:false` there). Space/Start button begins. Speeds: 1x, 2x, 3x, 5x (buttons + hotkeys).
- `setGame(game)`, `onEvents(evs, game)` (leak toasts, wave toasts, achievement-ish messages), `update(game, dtReal)` (per frame: refresh numbers cheaply — update DOM only when values change).
- Required HUD (all live):
  **Top bar**: lives (heart + n/25, flashes red on loss), gold (coin + floor(gold), animates up/down, shows "+income" delta pops), wave "Wave n / 30" with a thin progress bar, countdown to next wave with a **Call early (N)** button,
  speed buttons (⏸ pause, 1×, 2×, 3×, 5×) with the active one highlighted, undo button (shows count of undoable actions, enabled only when `game.canUndo()`), mute button, help (?), restart.
  **Bottom palette**: the 8 towers as cards: icon (draw a small canvas icon/swatch with the tower color + simple shape), name, cost, hotkey (1–8), role; **affordability is explicit**: when gold < cost the card is dimmed, cost turns red with
  "need 35 more" (and an ETA estimate e.g. "~14s" from recent income rate), when affordable it glows. Hovering a card shows the sidebar detail (blurb, stats, what it hits: seabed/surface, upgrade summary).
  **Right sidebar** (width `layout.side`), top to bottom: (a) context panel: if a tower is selected -> its name, tier/branch, live stats (effective range/damage/rate with buff bonuses highlighted), what it is doing right now
  (state: firing / idle: nothing in range / BLIND: invisible enemy in range, needs Lanternfish / CAN'T REACH: surface enemies / ENTANGLED n s), DPS (rolling `t.dps`), total damage, kills, targeting mode (cycle button, hotkey T),
  upgrade buttons (1 button normally, 2 at the fork A/B, each with name, description, cost, affordability, hotkeys U / A / B), sell button with refund (hotkey S), undo hint. If a palette card is hovered/armed -> tower description.
  Else -> hint text "Pick a tower below, click a pad." (b) **Next wave preview**: composition with colored dots/icons, counts, and tags ("invisible", "armor 7", "surface"...), plus a one-line advice derived from tags
  (e.g. "Surface units: urchins & mines can't hit these." / "Invisible: you need a Lanternfish or eel." / "Armor 7: weak hits do almost nothing — cone snails, jelly shred.") so a thoughtful player can prepare.
  (c) **Leak log / why it leaked**: last few leaks with enemy name, lives lost and the sim's `reasons[]`; plus per-wave summary line when a wave ends with leaks. New leaks flash.
  **Toasts** (center-top, fade): wave start ("Wave 12 — Glass Shrimp ×8, Oil Slick ×12"), boss warning, "Wave cleared +N gold", leaks with reason, "Not enough gold (need N more)" when a build/upgrade fails, "Undid: built Eel" etc.
  **Title/start overlay** (non-film): game name, 3-line pitch, "Space to start", key list. **Help overlay** (H or ?): hotkeys + tips. **End overlay** on `phase!=='play'`: Victory/Defeat, wave reached, lives, kills,
  gold earned, the worst leak reasons, "Play again (R)" / "Same seed again".
- Input: canvas mouse: click free spot with `placing` set -> `game.build`; (shift-click keeps placing); click a tower -> select; click empty -> deselect; right click / Esc -> cancel placing/deselect.
  Hover sets `hoverSpot`/`hoverTower`. Convert screen->world with `renderer.layout` (`toWorld` from layout.js); nearest spot within ~34 world px; tower hit = its spot.
  **Hotkeys**: Space pause/resume (and start), 1–8 arm a tower for placing (press again to cancel), Esc cancel/deselect, Z or Ctrl+Z undo (only works while the game is paused; if the sim says nothing to undo show a hint),
  U upgrade selected (tier 1/3 directly; at the fork use A or B), S or Delete sell (second press within 2s confirms; or the button confirms inline), T cycle targeting mode, Tab / Shift+Tab cycle through towers,
  F or . cycle speed, `,` slower, N call next wave early, R show all ranges (toggle) — NOTE Restart is a button/Shift+R, M mute, H/? help, [ ] speed down/up.
  Building/upgrading must work both while paused and while running. While paused the buttons and board remain interactive; show a big translucent "PAUSED — build freely, Z to undo" banner.
- Style: dark teal glass panels, subtle glow, rounded corners, good typographic hierarchy, system font stack (`system-ui`), numbers tabular. Must look polished at 1920x1080 and be usable at 1280x720.
  Use CSS in `web/style.css` (UI agent owns style.css and index.html).

### `audio.js` — `export class Sfx`  (owner: AUDIO agent) — everything synthesized with WebAudio, no files
- `constructor()` (do NOT create AudioContext until `unlock()`; safe to construct without gesture), `unlock()` (create/resume the context; idempotent, called on any user gesture and repeatedly (every 500 ms) in film mode — it must be cheap
  when already running; also try resuming whenever `ctx.state!=='running'`), `onEvents(evs, game, view)`, `update(game, dtReal, view)` (per-frame: music intensity follows threat/wave; duck when paused), `setMuted(bool)`, `muted`, `setVolume(v)`.
- Master chain: gain -> soft limiter (DynamicsCompressor) -> destination; keep peaks well under clipping. A short synthesized reverb (convolver with generated noise IR) for the underwater feel.
- **Music**: procedural, loopable, underwater-ambient with real groove: slow pad chords (minor-ish, lydian color), a bass pulse, a soft marimba/bell arpeggio, filtered noise "waves". Tempo ~92 BPM. Intensity layers: calm in early waves; adds percussion (soft kicks, shakers, clicks) and
  tension as the wave number or on-screen threat rises; boss waves add a low drone + brass-ish synth hits; a victory and a defeat stinger. Must sound good for 60 seconds straight in film mode, and never become annoying; schedule notes ahead with a lookahead scheduler (setInterval + ctx.currentTime), not per-frame.
- **SFX — they must tell you what happened** (distinct timbres; pan by world x: pan=(x/1600*2-1)*0.6; strict throttling/voice-limits so 4x speed doesn't create a wall of noise; pitch-randomize a little):
  shot per tower type (shrimp: sharp "tik/pop"; urchin: soft spiky rattle; cone: deep harpoon "thwump" + whistle; archerfish: water "pfft"; eel zap: crackly electric zap, louder for longer chains; storm: thunder),
  pulse jelly (soft whoosh bell), maelstrom, boom (by `r`), mine plant (blip) and mine boom, hit ticks (very quiet, only occasionally), kill (small bubble pop, pitch up with combo; boss kill = big),
  leak (alarming low thud + descending warble; louder for cost>=3), heal (soft chime), net entangle (rope creak + low buzz), flash, build (watery "bloop" + click), upgrade (rising 3-note sparkle, higher for tier 3), sell (coin), undo (reverse blip),
  wave start (whale-call-like horn; heavier for boss waves: type includes boss), income (coins when income>=... on wave event), UI error (dull "nope" when build fails — the UI calls `sfx.ui('error'|'click'|'select'|'pause'|'resume')`,
  so also export that method), win and lose stingers.
- Expose `sfx.analyser` (an AnalyserNode on the master) so the renderer/film can pulse visuals with the music (optional use).

## Division of labor and files you own
RENDERER agent: `web/render.js` only (may add `web/sprites.js`, `web/fx.js` helpers if useful).
UI agent: `web/ui.js`, `web/style.css`, `web/index.html` (may add `web/ui_*.js`).
AUDIO agent: `web/audio.js` only (may add `web/music.js`).
Nobody edits `data.js`, `sim.js`, `main.js`, `layout.js`, `server.js`. Keep code robust: never throw in the frame loop (guard unknown fields). When finished, reply with a concise report:
what you built, any sim fields/events you wished existed, known gaps. Aim to deliver a first working version within ~35 minutes, then polish for another ~15 if useful. Don't wait for each other: code against this contract (stubs exist).
