# Puff Ponies

A wordless toy for one small conductor with as many fingers as she wants to use. Three unicorns will sing, dress up, adopt tiny friends, eat very questionable snacks and fly on their own farts. There are no scores, text prompts, saved profiles, links or purchases.

## Run it

Use Node.js with npm and Python 3. The build installs the locked versions of Three.js and esbuild. Only the build needs the network.

```sh
./build
./run --port 8080
```

Open `http://127.0.0.1:8080/` in a WebGL 2 browser. The first touch starts the sound. A mouse works too. The scene rearranges itself into two levels on a narrow screen.

## What to try first

* Give the middle pony the crown. Tap the strawberry, then give someone the red chilli that takes its place.
* Tap a face to sing or do a hat trick. Tap a belly to toot. Pick up a pony, hold it for a moment and let go. Try playing all three together.
* Tap a big bubble to send the gift automatically. Drag to choose a pony. Tap a worn hat to toss it in the air or carry it to another pony.
* Tap the duck for a parade, then sweep through the duck bubbles. Drop an animal on a pony to make a little bouncing friend. You can move the friend between ponies.
* Draw anywhere with a finger. Move the smiling cloud to conduct the singers and play with the falling shapes. Tap the sun or moon to take the herd somewhere else.

The four bubbles keep their roles across eight places. There are 18 snacks, 16 wearables and 16 animals in the rotation. Each place remembers which gifts came last for the current play session. Leave the game alone for a moment and a glow or a travelling star suggests something to try.

## A day in the clouds

The light, music and visitors change with play. Butterflies bring wings, heart balloons lift a pony, and later there are shooting stars. Near bedtime, after about 15 minutes of play, a little lamb comes by. A long pause leaves the day where it is.

After about 17 minutes of active play the ponies settle into their quilts. The music quiets, the hints stop and little fingers can still play the hanging chimes and send up hearts. It's fine to leave them asleep. Touching the moon starts another day. There is no need to complete anything.

## Film

Open `http://127.0.0.1:8080/?film=1` in a fresh 1920 by 1080 window. The first minute is choreographed in `src/film.js` using the same presses, movements and releases as play. All of the geometry, shaders, particles, music and sounds are generated locally. There is no embedded video or soundtrack.

The film requests sound immediately. For unattended recording Chrome must allow audible autoplay. Launch the recording browser with `--autoplay-policy=no-user-gesture-required` if the recording environment doesn't already allow it. With a restrictive browser policy the visuals start and sound waits for a real gesture.

## Checks and limits

After building, run `node --test` for layout, gesture, dress-up, world, bedtime, film and random-play checks. The browser console entry point is `window.__kid.monkey(745, 3600)`.

The monkey uses an independent instance of the live simulation at the current aspect ratio. Up to ten contacts tap and drag for the requested number of game seconds. It counts presses and sampled drag movements as actions and checks whether each emits a new visible effect. Releases run the usual handler. Idle animations do not count. The simulation skips drawing and sound so it can run an hour in seconds. It also checks body and bubble positions, pending work and contact limits.

I tested in Chromium, including multi-touch emulation, phone rotation, the film and simulated hours of play. I haven't tested on a physical iPad or with a five-year-old. The monkey can't judge whether a joke lands or measure actual device frame rate. No parent screen is included.
