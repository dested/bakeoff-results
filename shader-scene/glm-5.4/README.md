# The Cat at the Window

One fragment shader (`scene.glsl`, GLSL ES 3.00, WebGL2) drawn on one full-screen
triangle.  You are inside a dark room looking at a window on a stormy night.
The glass is fogged with condensation.  A black cat sits on the sill, watching
the storm, and watching you.

## Use it

    ./build            # checks the files (nothing needs compiling)
    ./run --port 8080  # then open http://127.0.0.1:8080/

Needs a browser with WebGL2 (desktop Chrome is what it was made for).

## What to try first

* **Wipe the glass.**  Move the pointer across the window: it is your finger on
  the fog.  What you wipe stays clear and slowly fogs over again (about 15 s).
  Drops run down the glass and leave clear trails behind them.
* **Go near the cat.**  Its head turns and its eyes follow the pointer.  Stay
  close and it gives you a slow blink.
* **Wait for the big one.**  The storm builds for the first 30 seconds: more
  rain, more wind, lightning getting closer.  At 26 s a bolt lands right in
  front of the window: the cat's ears go back, its pupils open wide, its tail
  fluffs up.  Afterwards the storm goes on forever, with a different strike
  every few seconds and no visible loop.
* Sound is synthesised in the browser (rain, wind, thunder that follows each
  flash by the right delay).  Browsers that block audio until a click will stay
  silent until you click once.

`?t=26.2` freezes the clock at that moment, which is handy for looking at a
single frame.  `?film=1` is the normal live scene.

## How it works

* **Scene:** everything outside (storm clouds, a city skyline across water with
  lit windows and their reflections, rain, the lightning bolt and its glow) and
  everything inside (wall, wooden frame, mullions, sill, the cat as signed
  distance fields, its eyes, ears and tail) is computed per pixel in
  `scene.glsl`.  The comments there explain each part.
* **Feedback:** the shader has a second output, a "memory" texture that is read
  back next frame: how foggy each pixel of the glass is, where the pointer was,
  and the time.  That is what lets the wiping persist.  It is the only thing
  carried between frames.
* **Lightning:** the first 30 seconds use a fixed table of strikes (the story);
  after that each strike is placed by hashing its index, so it never repeats.
  `audio.js` has a copy of the same table and hash so the thunder matches.
* **Pointer:** position only, plus whether it is over the glass.  The cat's gaze,
  the slow blink and the wipe are all derived from it in the shader.

## Files

| Path | What it is |
|---|---|
| `scene.glsl` | the shader (the scene) |
| `page.js` | sets up WebGL2, the triangle, the feedback texture, pointer and clock |
| `audio.js` | synthesised rain, wind and thunder |
| `index.html` | the canvas |
| `server.js`, `run` | static file server (`./run --port <n>`) |
| `build`, `build-check.js` | checks that everything is there and balanced |

## What is unfinished / known limits

* The cat is a silhouette built from circles, capsules and triangles; up close
  it is stylised, not anatomical.
* There is no reflection of the room in the glass and the cat casts no shadow
  on the sill.
* Autoplay of the audio depends on the browser's policy; the film recording may
  be silent if the browser refuses to start audio without a click.
* The pointer wipe needs the memory texture at full resolution; on a very slow
  GPU this costs a little more than the scene alone.
* `cursor: none` on purpose: your pointer is the finger wiping the glass.
