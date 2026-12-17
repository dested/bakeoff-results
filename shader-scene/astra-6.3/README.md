# The Lantern Keeper

A keeper holds out a paper lantern at the end of a pier. A koi the size of a valley swims down to borrow its light.

## Watch

```sh
./build
./run --port 8000
```

Open [the lake](http://127.0.0.1:8000/) in Chrome. The build checks the source files. Python 3 and a WebGL2 browser are the only dependencies. Everything runs locally.

For the first visit, let the lantern go on its own. Watch the scales just after the bell sounds at about 13 seconds. The second visit comes from farther away, as the sky turns rose.

Move the pointer slowly in front of the fish to lead it with the lantern. Try skimming the water, then lifting the light toward the moon. The keeper takes over again after about four seconds of stillness. Touch works too.

## Film and sound

[Film mode](http://127.0.0.1:8000/?film=1) runs the same self-playing scene and original Web Audio score. The intended framing is 1920 × 1080. The two visits span 64 seconds. Wind, water, fins, sparks and camera drift continue across the repeat.

The page requests sound on the first frame. For unattended recording, allow audible autoplay in Chrome. A fresh Chrome profile can block it. I tested automatic sound with Chrome launched with `--autoplay-policy=no-user-gesture-required`. For interactive viewing, a click, tap or key press unlocks sound if needed.

## How the picture works

- `index.html` creates one rectangle from four vertex IDs and makes one draw call per frame. It supplies the drawing buffer size, elapsed time and smoothed pointer input. While sound plays, it gently corrects timing drift against the audio clock.
- `scene.glsl` paints every pixel. Start at `main` for the choreography. Water pixels look up into the same scene through a rippled coordinate. There are no textures, stored frames or other passes.
- `koi` bends a local coordinate system along a travelling wave. `scales` tests two staggered rows on the curved flank. `silk` fans out the fin rays, and `gild` carries a wave of light along the animal.
- `score.js` synthesizes the instruments, wind and stereo reverberation, including the bell and ascending notes at each encounter.

## Verification and limits

The scene and score are complete. I tested shader compilation, 1920 × 1080 output, pointer control and audio in Chromium. A separate unattended run at reduced resolution crossed the 64-second repeat with sound and no WebGL errors. This workspace exposes software graphics only, so 60 fps on the target RTX 4090 remains unverified. Narrow windows crop the sides of the composition.
