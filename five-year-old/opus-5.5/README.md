# Queen of Toots

A game for one five-year-old who loves unicorns, rainbows, bubbles, farting noises and being in charge.

There is a plump unicorn asleep on a hill. Touch anything and she wakes up, with a toot. From then on everything comes out of her bottom: bubbles, and inside the bubbles, surprises. The child is the one who decides what she eats, when she is let go like a balloon, who wears the underpants, where everybody goes next, and when it is time for bed.

There are no words or numbers, no score, nothing to lose, nothing to buy and no network use.

## Run it

```
./build
./run --port 8080      # then open http://127.0.0.1:8080/
```

`build` installs two packages from npm, sculpts the models, renders the sounds and bundles the game into `dist/`. After that nothing needs the internet. On an iPad, open the address in Safari and use Share, Add to Home Screen, for a full screen without browser bars.

- `/?film=1` the game plays itself for a minute, then starts over
- `/?place=bath` (or `sky`, `concert`, `bed`) starts in that place
- `window.__kid.monkey(seed, seconds)` plays at random as fast as the machine can simulate it

## What to try first

1. Touch anything. She wakes.
2. **Press and hold her tummy**, then let go. Or tap it very fast.
3. Pop a bubble with a snack in it. There are thirteen snacks and each one comes out differently. Try the chilli, the egg and the doughnut.
4. Blow the golden trumpet. Everybody must obey. There are eight commands, and the smallest one never quite manages.
5. Draw a rainbow in the sky with a finger. Somebody will slide down it.
6. Tap the snail three times.
7. Pop a big sparkling bubble to go to the bath, the sky or the orchestra. In the orchestra, play a few notes and stop: they play it back. Then hit the drum.

## How a day goes

A day lasts about 15 minutes of play (a grown-up can change this). The light moves from morning to sunset, the unicorns start to yawn, and a bubble with a moon in it arrives. She tucks everyone in with three taps each: lie down, blanket, kiss. Then the lamps go off, the music thins out and the screen slowly dims. Nothing invites her to carry on. If she wants another day the sleeping sun needs three pokes, and it complains twice.

The next morning is the same family, with the same hats. Snacks she picks often come round more often.

If she does nothing for a few seconds, a white glove shows her one thing she could do, and does a little of it: presses the tummy, draws a bit of rainbow, rubs up some foam. If she just watches, the day still winds down to bedtime by itself.

## For grown-ups

Press and hold the three small dots in the top right corner for three seconds, then type the answer to a sum. Inside: sound and music volume, how long a day is, **Start bedtime now**, and a way to start afresh (hold it for three seconds). A wrong answer, or no answer, closes it.

Her unicorns and hats are kept in this browser's local storage and go nowhere.

## How it is made

Everything you see and hear is made by code in this folder.

| Where | What |
|---|---|
| `sculpt/` | All models, written as signed-distance "clay" and turned into meshes at build time, with baked creases |
| `audio/` | All sounds: toots from a model of a flapping valve, a small formant voice for the unicorns, instruments, effects |
| `src/sound.js` | Plays them, and makes up the music as it goes |
| `src/gfx/` | The vinyl material, sky, bubbles, particles, hair, rainbows, faces |
| `src/actors/unicorn.js` | The unicorn: skeleton, springs, moods |
| `src/places/`, `food.js`, `acts.js`, `command.js` | The five places, snacks, flights and royal commands |
| `src/monkey.js`, `src/film.js` | The random tester and the self-playing film; both use the same finger functions as a real touch |

## About the random tester

`monkey` drives the real game through the same functions as a touch, with drawing and sound off, up to six fingers at once. Each touch is one action. It counts as a reaction only if, while that finger was being put down, moved, held or lifted, the game started a sound, made or popped a bubble, or started a performance. The faint ring under every finger does not count, nor does anything the game does by itself, and each touch counts at most once. `longestQuiet` is the longest stretch without such a moment.

`stuck` is true if that stretch passes 5 seconds, if any error was thrown, or if the game stayed in one place for more than 15 minutes. It also returns `ignored` (touches that did nothing, by what was touched), `visits`, `nights` and `errors`.

In my last five runs, one simulated hour each at 1180x820, 390x844 and 844x390: about 15,200 touches per hour, one to three of them ignored, `longestQuiet` 0.43 to 0.67 s, no errors, five full days each. The tester taps several times a second, so part of that quiet time is simply the gap between its taps.

## Unfinished, or not known

- **No child has played it.** Every guess about what is funny is mine.
- **Nobody has listened to it.** The sounds were tuned by looking at waveforms, spectrograms and measured pitch and loudness. The music-to-effects balance is the thing most worth checking by ear. Music volume is in the grown-ups' corner.
- **It has not been run on a real iPad or in Safari.** It was tested in Chromium, at tablet and phone sizes in both orientations. It lowers its own resolution if frames are slow, but I could not measure smoothness on an iPad.
- **Its real frame rate is unmeasured.** The machine I built it on was shared and overloaded, and its GPU browser often froze before the game's first line ran. I checked pictures mostly with software rendering. A frame is about 100 draw calls and up to 350,000 triangles, which a recent iPad should manage.
- It asks iPadOS to play sound even in silent mode, because half the joke is the noise. Use the volume buttons.
- The scripts in `tools/` other than `bundle.mjs` are my test helpers. They expect Playwright in `/tmp/w` and are not needed to build or play.
- It needs WebGL2 (iPadOS 15 or later). There is no offline install; the page has to be served.
