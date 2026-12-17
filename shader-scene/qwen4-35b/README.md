# The Last Light

A lighthouse in a storm at night. A small yacht is out on the water and she is
making for the harbour.

Everything you see is one fragment shader (`scene.glsl`) drawn on one full-screen
rectangle: the sky, the cloud, the rain, the sea, the rocks, the tower, the
sweeping beam, the yacht and the lightning are all computed analytically from
three inputs — time, resolution and the pointer. No textures, no images, no
meshes, no second pass, no 2D canvas, no text over the top. The sound is
synthesised live with WebAudio (wind, rain, swell, thunder, a fog horn), so
there are no audio files either.

## Run it

```sh
./build              # assembles dist/ (checks the shader is well formed)
./run --port 8080    # serves it at http://127.0.0.1:8080/
```

Open `http://127.0.0.1:8080/` for the interactive scene, or
`http://127.0.0.1:8080/?film=1` for the self-playing 60 second film (sound
included; it starts by itself). `?t=30` jumps the story clock to any point in
the cycle, which is handy for looking at one moment.

## What you are looking at

The story runs on a 60 second cycle so it can loop forever without a seam:

| time      | what happens |
|-----------|--------------|
| 0 – 20 s  | the storm is at its worst; the yacht is far out on the right |
| 2 – 30 s  | she sails in; the beam keeps finding her as she comes |
| 30 – 44 s | she is home; the rain thins, the sky clears, stars come out |
| 44 – 60 s | the weather turns again and she goes back out into it |

The pointer is **the wind**. Move it sideways and the rain leans, the yacht
heels over, the cloud drags across the sky and the crests of the swell combs
over. In film mode the wind is scripted instead, so the film plays itself.

## What to try first

1. Let it play for ten seconds and watch the beam find the yacht as she comes
   in — her sail lights up when the cone passes over her.
2. Wait for the lightning and listen for the thunder a beat later.
3. Drag the pointer left and right and feel the storm lean with it.
4. Use `?t=34` to see the calm after the storm: stars, a glassy sea, the lamp
   ribbon lying down the water.

## How it is put together (for the curious)

* `scene.glsl` — the whole picture. Sections: noise utilities, the story clock,
  lightning, sky, sea, rain, the beam, the lighthouse, the yacht, and `main`.
  The sea is three layers of swell drawn as silhouettes (far to near) rather
  than raymarched; the rain is one falling streak per cell of a sheared grid;
  the beam is two angular cones (a core and a halo) plus a pool where it meets
  the water.
* `main.js` — uploads the shader, draws one rectangle, feeds it `u_res`,
  `u_time`, `u_pointer` and `u_film`, and synthesises the sound. It also
  mirrors the shader's lightning schedule so thunder lands with the flash.
* `build` / `run` — no compilation needed; `build` checks the pieces and
  copies them to `dist/`, `run` serves `dist/` with a dependency-free Node
  static server.

## Unfinished / honest notes

* The yacht is deliberately small and simple: hull, mast, one sail and a
  lantern. She reads as a silhouette, not as a detailed boat.
* The beam sweeps in the picture plane rather than rotating in 3D, so you never
  see it point straight at the camera; it is a stylised choice, not a bug.
* Sound needs the browser to allow audio. Chrome may keep it muted until you
  click or press a key once; the film tries to start audio immediately and
  resumes on the first interaction.
* Tested in headless Chromium with a software rasteriser for composition; the
  shader is light enough (no loops over rays, ~30 noise evaluations per pixel)
  to hold 60 fps at 1920x1080 on a discrete GPU, but that exact frame rate has
  not been measured on real hardware here.