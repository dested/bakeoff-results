# Pinball Foundry

A 3D pinball game in which every table is one JSON file, so you can ask Claude for a new one and play it a minute later.

```
./build
./run --port 8080        then open http://127.0.0.1:8080/
```

React, Tailwind and TypeScript for the interface, Three.js on a canvas for the machine, WebAudio for the sound, and my own physics. Nothing is downloaded at runtime.

## Try this first

1. Press **Enter**. `←` `→` are the flippers, hold `Space` to pull the plunger, `A` `D` `W` nudge, `Esc` pauses.
2. On **Maelstrom**, knock down the three red targets in the middle, then shoot the hole behind them: multiball.
3. Back in the menu, use `←` `→` to change table. **Vacancy** and **Nightshade** were each made by a separate Claude from a single sentence plus the guide in `docs/`.
4. Open **Workshop**, change a number in the JSON, and watch the machine change beside it.
5. `http://127.0.0.1:8080/?film=1` plays itself.

## Making tables by asking

**With Claude Code, in this folder.** Just ask: "make me a table about a lighthouse", "add a third flipper on the left", "make the ramps harder". `CLAUDE.md` tells it what to do: edit `tables/*.json`, then run the checker. If `./run` is going, the open game reloads the table by itself.

**With any Claude, no tools.** In the Workshop, type what you want and press *Copy prompt for Claude*. Paste that into a chat, paste the answer back, play it. *Save* keeps it in your browser, *Download* gives you the file for `tables/`.

A table file holds the layout, the rules, the artwork, the 3D toys and the music. `docs/TABLES.md` is the guide, `docs/MUSIC.md` covers the soundtrack, and `src/engine/types.ts` is the exact format.

```
npm run check tables/maelstrom.json   finds mistakes, plays 40 games, lists reachable shots and spots where balls get stuck
npm run physics                       tests the physics against known answers, then tries to break it
```

## Testing it

```js
__pinball.newGame(7)          // starts a game on screen with that seed
__pinball.play(7, 3)          // plays 3 balls headless -> { score, drained, escaped, seconds }
__pinball.play(7, 3, 'vacancy')   // on a particular table; without it, the one on screen
__pinball.state()             // what is on the table right now
```

- `play` returns straight away (no promise), does not touch the game on screen, and gives the same result for the same seed. The engine does its own trigonometry, so this holds across browsers too. I compared two JavaScript engines (V8 and JavaScriptCore) over 60 games, and they matched.
- `drained` counts the balls that were lost for good. Balls returned by the ball saver and the extra ones in multiball are not in it, so a game that ran to its end has `drained` equal to the number of balls.
- `escaped` is a real check, 125 times per simulated second: is the centre of the ball outside the outer wall? It is not a constant 0.
- `seconds` is time on the table, not the time it took to compute.

## The physics

One step per millisecond. Walls are exact lines and arcs, and the moment of impact is solved for rather than noticed afterwards, so the ball's centre cannot cross a wall at any speed. The ball has real spin, coupled by friction to the playfield, the rubbers, the flippers and the spinning disc. Flippers have mass and a coil that has to accelerate it, so you can trap, aim, pass and live-catch.

`npm run physics` fires six balls at once at up to 11 m/s at every table while the flippers thrash.

Two simplifications. Walls have no top, so a ball cannot jump over a rail. On a ramp, the ball follows the trough: it climbs, slows, leans on the sides and rolls back, but it cannot fly off.

## The player

The machine can play itself ("Watch it play", the menu background and the film). It copies the whole game, tries a few dozen moments to flip, and picks the future it likes best. It has a small timing error and it does lose balls. It knows nothing about any table, so it can play the ones you make.

## The film

`?film=1` is the real game with the autoplayer at the flippers, live, not a recording. I let it play a few dozen games per table and picked seeds with eventful stretches. The second and third scenes open in the middle of a game, which is played up to that point in the background while the scene before it runs. `src/app/film.ts` holds the seeds and the camera cuts. If you change a table's layout or rules, its seed will play differently.

## Unfinished, and things to know

- **Nobody has listened to the sound.** It was written and measured (levels, clipping, timing, notes checked against chords) without ears. Brass, choir and the roar are the likeliest to sound artificial. There are separate music and effects sliders in Settings.
- **Frame rate is unmeasured.** The machine I built this on was overloaded, so I only saw it run slowly there and cannot say what a free RTX 4090 gives. Settings has a quality switch, and the game lowers it by itself if frames stay slow.
- **No person has played it.** The physics is tested and the autoplayer does well, but difficulty and feel are my judgement. Flipper strength and slope can be set per table under `physics`.
- The Workshop edits JSON. There is no dragging parts around with the mouse.
- On a phone it runs, with touch flippers, but it is designed for a desktop screen.
- High scores and tables saved in the Workshop live in your browser only.
- No diverters or captive balls yet; `CLAUDE.md` says where they would go.
