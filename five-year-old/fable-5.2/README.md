# 🦄

A game for one five-year-old who can't read and likes being in charge.

There is a meadow, and a herd of unicorns who do as she says. **Press anything and it puffs up. Let go and it toots.** A tap is a little one. Hold longer and it is enormous. That one rule works on everything: unicorns, the sun, the clouds, the snail, the frog, the castle, the moon, and one of the hills.

Everything is made in code: the models are sculpted from blended shapes at build time, and every sound, including the tunes, is synthesised as it plays.

## Run it

```
./build              # once; installs two packages, then sculpts and bundles
./run --port 8080    # http://127.0.0.1:8080/
```

To play on an iPad on the same wifi: `node tools/serve.mjs --port 8080 --lan`, then open `http://<this computer>:8080/` in Safari. "Add to Home Screen" makes it full screen. Turn on Guided Access (Settings → Accessibility) to stop four-finger swipes leaving the game; a web page can't block those.

`http://127.0.0.1:8080/?film=1` plays itself for a minute.

## What to try first

1. Somebody is asleep. Tap her.
2. Press her and keep holding. Then let go.
3. Tap something growing on the tree. Whoever she touched last eats it, and each of the nine foods comes out differently.
4. Hold a finger on the grass. Everyone comes.
5. Drag a finger through the bubbles. Some have things inside, and hats go to whoever is nearest.

## How a day goes

- **Morning.** On the first day there is one unicorn. Toots fill the rainbow, one colour at a time.
- **Each finished colour brings something.** On the first day that is five more unicorns, one by one, and the big red button that makes the whole herd go at once.
- **A full rainbow starts a parade.** Every tap, anywhere, is the next note of a tune she may know, so wild tapping still plays it right.
- **Then the sun goes down.** She puts each unicorn to bed by tapping it. Anyone she leaves goes to bed alone after a while.
- **Night is the end.** Taps play a lullaby, the picture slowly dims and everything gets quieter. Nothing calls her back. After a couple of minutes of dark a sleepy sun peeks over a hill; it takes three presses to get it up, so a new day never starts by accident. Opening the game again always starts with a new morning.

A day is about 15 minutes. On later days her herd is already there, wearing the hats she gave them, and the colours bring visitors instead: an egg, a whale, a small visitor from space, and others. The unicorns have their own characters and toots, so she can have a favourite.

If she does nothing for a few seconds, a soft hand shows her something she could press.

## For the grown-up

**Hold both top corners** of the screen (two faint circles) with two fingers for three seconds, then answer the multiplication. On a keyboard, press Shift+P. This is the only place with words. You can:

- **start bedtime now**, for when dinner is ready. The sun sets and it ends within a minute or two
- make days shorter or longer
- change the sound and the music
- turn off shaking and flashes
- start a new morning, or forget everything

There are no ads, links, accounts, purchases, timers or scores. Nothing leaves the device. It remembers which unicorns, hats and foods she has met, in the browser's own storage.

## `window.__kid.monkey(seed, seconds)`

Two wild hands tapping, holding and dragging at random through the same three functions real fingers use. It plays the game that is on the screen, without drawing or sound, and leaves it wherever it got to. An hour takes roughly 10–25 seconds.

- `actions`: fingers put down, plus drags started
- `reactions`: how many of those changed something in the world (the things she touches report this themselves, once they have done it). Usually about 95%: the rest are drags across empty grass or sky, which only leave a trail of sparkles
- `longestQuiet`: the longest stretch of game time with no reaction. The monkey itself sometimes waits up to 2 seconds between taps, so about 2 is the floor
- `stuck`: true if that stretch passed 8 seconds, or anything threw an error

`window.__kid.lastMonkey` has the details. `node tools/monkey.mjs [seed] [seconds] [width] [height] [day]` runs the same thing without a browser.

## How it is put together

| | |
|---|---|
| `src/game.js` | the rules: touch, the rainbow, the day, hints. Draws nothing |
| `src/actors/` | unicorns, things that can be pressed, food, flowers, ducks, faces |
| `src/world/` | sky, grass, light, rainbow, bubbles, particles, the toy material |
| `src/sculpt/` | the models, as code |
| `src/audio/` | the toots, voices, effects and music, as code |
| `src/film.js` | the player in the film |
| `tools/` | build, server, and the test scripts used while making it |

It uses [three.js](https://threejs.org) for drawing and esbuild for bundling.

## What is unfinished, and what I couldn't check

- **No child has played it.** What is funny, where she gets lost and whether she asks again are guesses until she does.
- **I couldn't listen to it.** The sounds were tuned from measurements (loudness, pitch, spectrum), not by ear. If something grates, the likeliest is the rubbery squeak while a unicorn is nearly full. Loudness for each voice is the `LVL` table in `src/audio/toots.js`.
- **It hasn't run on a real iPad.** It ran in Chromium and in WebKit, the engine Safari uses, both on Linux. On a slow device it lowers its own resolution, but I haven't seen that happen on one. Sound with the iPad's mute switch on is handled but untested.
- **Frame rate wasn't measured properly.** The computer it was made on was very busy, so I only know it keeps its timing when frames are slow.
- **A day in progress isn't saved.** If the page is closed in the middle, next time starts with a new morning. Her unicorns, hats and everything she has met are kept.
- **There are six visitors for later days.** After about three days she will have met them all.
- In the film, the rainbow is set to fill faster than in play so that a whole day fits into a minute, and the dice are fixed. Otherwise it is the game, played through the same touches.
