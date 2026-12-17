# Tooticorn

A toy for one five-year-old who can't read and likes to be in charge. She has a
unicorn. She feeds it. What happens next is loud, pink and rainbow-coloured.

No words, no numbers, no score, nothing to lose. All art and sound is made in
code; there are no image, font or audio files apart from three app icons drawn by
the game itself, and there are no third-party packages.

## Run it

```sh
./build
./run --port 8080          # http://127.0.0.1:8080/
```

On an iPad, serve it to your home network and open it from the iPad:

```sh
./run --port 8080 --host 0.0.0.0     # then http://<this computer's address>:8080/
```

Add it to the Home Screen so it fills the screen, then turn on **Guided Access**
(Settings → Accessibility) and triple-click to stop small hands leaving. The
computer has to stay on while she plays.

## Try this first

1. Tap the big bubble.
2. Tap a strawberry. Then tap the beans and stand back.
3. **Drag** the beans onto the frog.
4. **Pull the sun** down to the grass, then let go.
5. Tickle the unicorn's tummy four times fast.
6. Tap the golden horn (the unicorn grows), tap it again (it shrinks), then tap its bottom.
7. Put your whole hand on the sky and wiggle.

## What she does

| She | What happens |
|---|---|
| Taps a food | The unicorn eats it, holds it in, lets it out. Each of the 16 foods does something different. More food, bigger result; beans launch her round the sky. |
| Drags a food onto a friend | The friend eats it and takes off. |
| Taps the unicorn | Nose: sneeze. Head: new mane colour. Horn: giant or tiny. Tummy: giggle (keep going and it rolls over). Bottom: toot. Feet: dance. |
| Pulls the sun down | Sunset, stars, everyone snoring. Let go and they wake up laughing. |
| Pokes a little cloud left behind by a big one | It squeaks and becomes two. |
| Drags the unicorn or a friend | Picks them up. Friends stay where she puts them. |
| Taps anything else | Bubbles, flowers, a rain cloud, musical fart toadstools, a xylophone rainbow. |
| Drags on the sky | Paints rainbows, one per finger. |

**The rainbow** behind the unicorn creeps along its arch with every toot, towards
a sleeping present. When it gets there the present wakes and floats up. Inside is a new friend, food, hat or place: the sea,
the cloud kingdom, the moon and candy land start out unfound. There are 38
presents. Simulated children found the last one after about 28 minutes of play
(tapping once a second) to well over an hour (dreamy), and 8 to 21 of them in a
first 15-minute sitting. What she finds is remembered, so the second day starts
with her favourites already there. After the last present the rainbow starts a
party instead.

**If she stops** for a few seconds, a gloved hand shows her something to tap.

**Bedtime.** After 15 minutes of play the sun starts to set. Then the food tray
becomes milk, teddy, blanket and moon, and she puts the unicorn to bed (it does
this itself if she doesn't). At night the game stays quiet: taps make stars,
fireflies and sleepy snores, the music fades out, and nothing asks her to carry
on beyond a faint twinkle in the sky for the first minute. It stays asleep if
reopened within ten minutes; after that it is a new day and she has to wake it.

## For grown-ups

There are two dim sets of three dots, top-left and bottom-right. Hold **both at
once**, one finger on each, for about three seconds (with a mouse, the top-left
alone), then tap the three numbers written there as words. Volume, music, gentler farts,
bedtime after 8, 15 or 25 minutes, bedtime now, new day, and forget everything.
Tapping outside the card closes it, and it closes itself if left alone.

## For testing

- `?film=1` plays itself for 60 seconds, with sound, through the same touch code a
  finger uses, starting a few presents in so there is more to show. Sound at load
  needs a browser that allows autoplay (Chrome:
  `--autoplay-policy=no-user-gesture-required`); otherwise it plays silently until
  clicked.
- `window.__kid.monkey(seed, seconds)` taps and drags at random on a private copy
  of the game, with no sound, and returns
  `{ actions, reactions, longestQuiet, stuck }`. It draws a small frame now and
  then to catch drawing crashes, calls bedtime at odd moments and starts new
  days. An hour takes a few seconds without a canvas and about 45 seconds with
  software rendering.
  A "reaction" is a touch that changed something besides its own ripple and tap
  sound. `stuck` is true after an exception, a state that outstays its time limit,
  or 25 seconds of tapping with nothing of note happening.

## Where things are

```
src/game/    the rules: world.js, unicorn-ctl.js, story.js (presents, bedtime), ui.js
src/art/     the drawing: unicorn, friends, foods, hats, places, sky shader
src/audio/   synthesised farts, voices, effects and six tunes
tools/       build and server
```

## Unfinished, and not checked

- **No child has played it,** and it has not run on a real iPad or in Safari.
- **Nobody has heard it.** The sounds were judged by measurement (pitch, levels,
  clipping, waveform shape), not by ear. The farts are the thing to check first.
- **Frame rate on real graphics hardware is unmeasured.** It was tested with
  software rendering only. Issuing a frame's drawing took 3–7 ms of processor
  time on a fast desktop; on a slow tablet the picture softens to keep up.
- No offline mode: the iPad needs to reach the computer serving it.
