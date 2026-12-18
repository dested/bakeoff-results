# A Light for Leviathan

A lighthouse keeper catches a giant humpback in the lamp beam as it breaches beside the moon. The whale rises, hangs in the light, dives, and leaves spray and expanding rings; the keeper then searches the dark water until the next encounter. The encounter and its soundscape form a continuous 32-second cycle.

The look is a nocturnal, storybook mixture of ink-blue water, verdigris shadows, vermilion paint, and warm lantern light. The whale, lunar maria, sea-stack, waves, rain, clouds, stars, spray, and light are all procedural.

## Build and run

```sh
./build
./run --port 3000
```

Open <http://127.0.0.1:3000/> in desktop Chrome. The build has no package dependencies and the running page makes no external requests.

## What to try first

- **Move the pointer.** It is the keeper's aim: the lighthouse cone follows it, the whale catches its warm light, and wave facets glitter underneath it. Aim at the moonlit whale, then down into the water.
- **Watch the first 15 seconds.** The film begins during the emergence, reaches the full breach, and follows the dive and impact. After the search, the encounter returns without a visible reset.
- **Listen.** Sea wash, wind, a two-note foghorn, a falling whale call, and impact spray are synthesized with Web Audio. Press **M** to mute or unmute. If a browser has blocked audible autoplay, click or press a key once to enable sound.

## Film mode

<http://127.0.0.1:3000/?film=1> starts automatically, hides the cursor, and performs the scene by steering the same pointer control used by a visitor. There are no captions, overlays, prerecorded frames, or alternate film rendering. The soundscape also attempts to start immediately; film capture should allow autoplay with sound.

## How it works

- `scene.glsl` is the only fragment shader and contains all visible rendering. It uses signed-distance silhouettes, analytic lighting, value noise, and a small procedural spray system.
- `main.js` draws one full-screen rectangle with WebGL2 and supplies only time, resolution, and pointer uniforms. There are no textures, meshes, images, canvas 2D drawing, post-processing passes, or feedback buffers.
- `audio.js` synthesizes the soundtrack locally.
- `build.mjs` copies the self-contained runtime into `dist/`; `server.mjs` serves it using Node's standard library.

## Unfinished / limits

The water, whale motion, and spray are art-directed procedural approximations rather than physical simulations. There is deliberately no settings interface. The scene is designed for 1920×1080 at 60 fps on the specified RTX 4090; the available virtual display here exposes software WebGL, so hardware-specific frame timing could not be measured in this environment.
