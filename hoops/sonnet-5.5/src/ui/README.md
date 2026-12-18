# UI module (`src/ui/`)

All 2D UI of RIM RIOT, drawn on one overlay `<canvas id="ui">` with a hand-made pixel/arcade look: our own 5x7 bitmap
font (std + bold display variant), cached text sprites with outlines/shadows/gradients, procedurally generated pixel icons,
pixel portraits and team crests. No assets, no network. Layout is done on a 1920x1080 reference frame and scaled by
`min(w/1920, h/1080)`; text cells are snapped to whole device pixels so it stays crisp at any size / devicePixelRatio.

```js
import { createUI, createMenuInput } from './ui/index.js';
const ui = createUI({ canvas, audio, teams: TEAMS, players: PLAYERS });   // audio optional: only sfx('ui'|'uiok'|'uiback') are used
ui.resize(cssW, cssH, dpr);          // sets canvas.width/height/style size too
```

## Warm-up

`ui.warm(opts?)` -> Promise (resolves with `{ ms, tasks, entries, bytes, dev }`, also kept in `ui.warmStats`). Call it once after `ui.resize()` (e.g. at boot): it draws every call banner (all keys + the text variants the game sends + every team/player tag pill),
the HUD (digits 0-139, clocks, shot clock, quarter labels, all 4 team abbreviations / names, all 8 player names as CPU / human / on-fire tags, hint chips, shot-meter flashes, replay badge), feedback texts, every menu screen variant, intro / break (all countdown numbers)
/ final / pause, big score numerals, pixel portraits, team crests and icons once into a scratch context, so all sprites are cached (and pinned) before the first live use. It runs in ~10 ms slices (`{ sliceMs }`) so the game keeps running;
`{ sync: true }` does everything in one blocking call. Calling it again returns the same promise; if `resize()` changes the device scale the sprite cache is dropped by the renderer and the UI re-warms itself 350 ms later.
Cost: ~1.8k sprites, ~40 MB at 1280x720, ~90 MB at 1920x1080 dpr 1 (a few hundred ms of work on a desktop; about 2-3 s wall time on the software-rendered dev box). Sprite creation itself got ~8x cheaper (outlines are built from grown rectangles instead of canvas dilation), so un-warmed first uses are cheap too.

## Per frame

`ui.drawHUD(h, dt)` — call **every frame, exactly once** (also in menus: pass `null`/anything for `h` there, it is ignored).
It clears the canvas, then draws, depending on state: the active menu screen **or** HUD + call banners + feedback texts +
whichever overlay screen is up (intro / break / final / pause) and finally the `setOverlayFlash` flash.
`dt` = game seconds (pass 0 when the sim is paused so banners freeze; menus/pause/intro/break/final/blink animations use
the wall clock and keep running). While the pause panel is up the HUD stays drawn underneath (if you pass `h = null` then, the last `h` is reused).  CPU cost ~1 ms/frame with a banner on screen (software canvas on the dev box).

`h` (HUD state) is exactly as in the contract: `{ phase, quarter, quarterLabel, clock, shotClock|null, score:[a,b], teams:[teamObj,teamObj],
colors:[c0,c1], possession, players:[{ idx, team, slot, name, short, number, turbo, fire, hasBall, human, head:{x,y,visible}, stats }],
shotMeters:[{ idx, head:{x,y}, t, good0, good1, released, quality }], replay, film }`.  `head` is in CSS px (the game's point = model head + 0.18 m: tags sit directly above it). Optional `players[i].px` = the player's on-screen height in CSS px: when given, tags/chips scale with it (clamped 0.62..1.15 around a ~210 px player); optional `h.ball` / `h.hoops[]` = `{x,y,visible}` screen points that call banners try not to cover.
Notes: `quarterLabel` falls back to `'Q'+quarter`; players with `head.visible === false` get no tag; shot meters are drawn for
whatever entries you send (send humans only if you want that). The release flash (quality text + coloured arc) is remembered by
the HUD for ~0.9 s after the first `released:true` entry for that `idx` (the entry may disappear next frame; the flash keeps its own timer).
The UI draws its own quality text ("PERFECT!", "GOOD", "EARLY", "LATE") in the meter, so use `ui.feedback` for *other* texts to avoid duplicates.
Optional per-player booleans, drawn only for humans (`human >= 0`), one chip at a time above the tag (no screen effects; hidden while the shot meter is up):
`dunkReady` (pulsing "DUNK!" chip with a flame + "TURBO + SHOOT"), `oopReady` ("LOB: TURBO + PASS"), and `tipper` together with `h.phase === 'tipoff'` ("SHOOT TO JUMP!", shown until the phase changes).
Priority when several are set: tipper > dunkReady > oopReady.
`clock < 10` shows tenths and goes red; `shotClock <= 5` pulses red; score changes pop + flash; a player with `fire` gets a flaming
name tag and flames on the scoreboard block of his team; `replay` draws letterbox bars, scan lines, vignette, REPLAY badge and a
mini scoreboard in the top bar (everything else is hidden); control hints appear for the first ~14 s after the first HUD frame
(`film:true` hides them, and they are hidden while the pause panel is up). Name tags that would overlap another tag/chip are lifted off it; two hint chips next to each other (both humans tipping off) are pushed apart; the shot-meter arc and quality text never go under the scoreboard / shot clock.

## Calls, feedback, flash

- `ui.call(key, data)` is silently dropped while the last HUD state had `replay: true`. data = `{ team: 0|1|teamObj, player: idx|name|playerObj, text?, sub? }` (team colour/abbr + player name show in a tag under the banner;
  if `player` is an index it is looked up in the last `h`, so call `drawHUD` first at least once).
  Keys: `slam` (text = dunk name), `oop`, `three` (text overrides "FROM DOWNTOWN!"), `swish`, `block`, `steal` (text overrides "PICKED CLEAN!"), `shove`, `fire` (text, default "HEATING UP!"),
  `fireOut`, `goaltend`, `shotclock`, `buzzerBeater`, `overtime`, `tipoff` (text, default "TIP OFF!"), `quarterStart` (text 'QUARTER 2'), `quarterEnd` (text), `final`,
  `streak` (text '3 IN A ROW'), `comeback`, `brick`, `reb`, `perfect`, `bigshove` (text, default "FLATTENED!"), `shatter` (text, default "BACKBOARD DOWN!"), `lastMinute`,
  `readygo` (text '3' | '2' | '1' | 'GO!'). Unknown keys show a plain banner with the key as text.
- In live play (`phase` play/tipoff/pregame, not replay) banners are drawn smaller (80 %), hold ~20 % shorter, use weaker background rays/flash and slide sideways (up to +-32 % of the width) to the spot that covers the fewest player heads (the named player counts 4x, the ball carrier 2x, `h.ball`/`h.hoops` points if you provide them). `buzzerBeater`, `overtime`, `final` stay full size and centred. Minor strips sit at the top (y~250 ref), major banners just below the scoreboard/shot clock (y~330), the countdown numeral above the jump-ball (y~240).
- Banners live in slots: *major* (big, y~290), *minor* (small strips at the top edge), *band* (full-width broadcast bands: quarterStart/End, lastMinute),
  *centre* (readygo). One banner per slot at a time; a higher priority (>= +20) preempts, otherwise it queues (max 3 per slot, stale entries (>2.2 s) are dropped, hold time shrinks when something waits). Identical
  calls within 0.4 s are ignored. `ui.clearCalls()` clears banners + feedback, `ui.callsBusy` tells whether any banner is up.
- `ui.feedback(screenX, screenY, text, tone)` CSS px, tone `'good'|'bad'|'info'`; floats up ~70 px and fades in 1.15 s, avoids stacking on itself.
- `ui.setOverlayFlash(cssColor, alpha=0.6)` full-screen flash that decays by itself in ~0.3-0.5 s (re-call each frame to hold it).

## Menus & screens

- `ui.showMenu(screen='title', opts)`; screens `'title' | 'mode' | 'team' | 'controls'`; opts: `{ mode, difficulty, demo }` (`demo:true` adds a "CPU DEMO" entry that returns `mode:'cpu'`, `humans:[]`).
  Flow: title -> mode (+ difficulty on the same screen: left/right) -> team select (+ which player: up/down; versus: P1 then P2) -> controls card -> `ui.onStart(config)`.
  First-time player: **4 presses of Enter** (title, 1 PLAYER, team, play). `config` is a contract `MatchConfig`:
  `{ mode, difficulty, teams:[a,b], humans:[{team,slot,pad}], seed, quarterSeconds:120, overtimeSeconds:60 }` (CPU opponent team is random != P1's team; versus allows the same team twice).
  The menu hides itself when `onStart` fires. Default selections are remembered between runs.
- `ui.menuInput(ev)` / `ui.pauseInput(ev)`; `ev = { type:'nav'|'confirm'|'back'|'start'|'any', dir?, pad? }`. `menuInput` routes to whatever is up (pause > menu > final > break > intro) and returns true if consumed.
  `start` acts like confirm in menus and resume in pause. Intro/break accept any event type ("PRESS ANY BUTTON"); the anti-skip guard is 0.35 s (intro) / 0.4 s (break) / 0.7 s (final) of *real* time, not the clamped wall clock, so it stays short on slow frames.
- `ui.blocking` (getter) true while any menu/overlay screen is up, `ui.menuActive`, `ui.pauseActive`.
- `createMenuInput({ target=window, onEvent, poll=true })` -> `{ enabled, onEvent, update(dt), dispose() }` converts keyboard (arrows/WASD, Enter/Space, Esc/Backspace, P=start, every other key = `any`) and gamepads
  (D-pad/stick, A/X confirm, B back, Start, other buttons = `any`; pad index 0/1 -> `pad`, keyboard -> `pad:null`) into those events with repeat. The event object is reused: read it inside the callback.
- `ui.showIntro(info)`: `info` = the MatchConfig (or `{ config, venue? }`). Matchup card (crests, 4 portraits, P1/P2/CPU tags, VS, mode + difficulty). Any button -> `ui.onIntroDone()`.
- `ui.showBreak(info)`: `{ title?, quarter, teams:[idx|teamObj x2], colors?, score:[a,b], byQuarter:[[..],[..]], players:[{idx,team,slot,name,short,stats}], seconds?, nextLabel? }`.
  Title defaults to HALFTIME after Q2 else END OF Qn. With `seconds` a countdown runs and `ui.onBreakDone()` fires at 0 (or on any button). While a replay is on screen (`h.replay`, e.g. the highlight clip during the break) the panel shrinks to a small card above the bottom letterbox bar so the clip stays visible; the countdown keeps running.
- `ui.showFinal(info)`: same shape as break plus `{ winner?, overtime? }`: winner banner, line score with big totals, box score (PTS DNK REB STL BLK SHV 3PM, star on top scorer), buttons REMATCH / NEW GAME -> `ui.onFinal('rematch'|'newgame')`.
- `ui.showPause(opts)`: `{ config? }` (humans decide which controls cards show). RESUME / RESTART / QUIT TO MENU -> `ui.onPause('resume'|'restart'|'quit')`; Esc/Start also resume. `ui.hidePause()`.
- `ui.hideMenu() hideIntro() hideBreak() hideFinal() hideAll()`.
- Callbacks (all optional properties): `onStart(config)`, `onIntroDone()`, `onBreakDone()`, `onFinal(choice)`, `onPause(choice)`.

## Files
`index.js` API · `hud.js` scoreboard/tags/meter/replay · `calls.js` banners + queue · `feedback.js` · `menus.js` · `screens.js` intro/break/final/pause · `controls.js` key caps + controls card ·
`uikit.js` shared widgets · `art.js` pixel portraits + crests · `font.js` glyphs · `text.js` sprite text renderer · `gfx.js` icons/particles/helpers · `menuinput.js` · `view.js`.
Dev page: `src/dev/ui.js` (`?screen=title|mode|team|controls|intro|break|final|pause`, `?call=slam`, `?fire=<playerIdx>`, `?replay=1`, `?mode=1p|versus|coop`, `?mt=0.5` frozen meter, `?dunk=<idx>` `?oop=<idx>` `?tipper=<idx>&phase=tipoff` hint chips; keys 1-9,0,q..j fire calls,
z/x score, c fire, v replay, b/n/m/, screens, . feedback, l flash) and `src/dev/ui-sheet.js` (contact sheet of all banners at a fixed age).

## Known gaps
No mouse/touch support. Music is not touched (start `audio.music.start('menu')` yourself when you show the menu). The CPU team in 1P/co-op is chosen randomly (`Math.random`).
Shot-meter / tag / banner positions assume the contract's broadcast camera (action in the lower 2/3 of the frame, banners in the top third).
