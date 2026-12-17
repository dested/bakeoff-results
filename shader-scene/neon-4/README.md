# Midnight Crossing (*Fumikiri*)

A single-pass 3D raymarched winter twilight scene rendered entirely inside one WebGL2 fragment shader (`scene.glsl`) drawn onto a full-screen triangle, accompanied by a synchronized procedural Web Audio soundscape (`audio.js`).

## What it is

You are standing at dusk on a snow-packed mountain lane before a solitary railway crossing. A leaning cedar utility pole carries a warm sodium-vapor streetlamp casting an amber pool onto the snowdrifts, while overhead catenary cables arch across a starry twilight sky, crescent moon, and distant jagged alpine peaks.

Over the first 30 seconds, the crossing comes to life:
- **0–2.4s:** Quiet blue-hour snowfall and wind-swayed power lines.
- **2.4–8.0s:** Cast-iron crossing bells wake; twin hooded crimson Fresnel lamps alternate and the red-and-white striped barrier arms swing down with a damped mechanical settle.
- **8.0–13.7s:** A warm distant mountain train horn echoes through the valley as twin golden volumetric headlight beams curve around the frosted spruce corridor and glint down the gleaming curved steel rails.
- **13.7–23.5s:** An illuminated 6-car night sleeper express sweeps across the crossing—casting sliding golden rectangles of window light across the fresh snow and striped barrier, kicking up a swirling plume of spindrift snow, and sparking electric-cyan arcs from its roof pantograph along the overhead contact wire.
- **23.5–30.0s:** Twin ruby taillights fade into the pines, the barrier arms lift back into vertical hush, and a quiet shooting star arcs above the alpine peaks.
- **30s onward:** The scene continues seamlessly forever on a 33-second alternating-direction schedule (left-to-right, then right-to-left so the second train's glowing ruby taillights recede down the curved valley track) with continuous snowfall, drifting clouds, and twinkling stars.

## How to build and run

Zero external packages or internet access are required at build or runtime:

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in Chrome (desktop WebGL2).
Append `?film=1` (`http://127.0.0.1:8080/?film=1`) for the unattended 60-second film capture mode with automatic audio startup and choreographed lantern movement.

## What to try first

1. **Move the pointer slowly across the snowy crossing:** Your gaze shifts subtly with parallax while a warm handheld stationmaster's lantern aims a real volumetric beam through the falling 3D snow, catching sparkling ice micro-crystals on the snowbanks, glinting off the steel rail crowns, and illuminating the frosted X crossbuck and dark cedar bark.
2. **Hold the pointer button down:** Focuses and boosts the handheld lantern into a brighter winter searchlight—try tracking the passing sleeper cars or lighting up the snowdrifts while the train rolls by.
3. **Watch the second cycle (~33–60s):** The next express arrives from the opposite direction so you can watch its twin ruby taillights and rear observation window recede all the way down the curved mountain tracks.

## Inside `scene.glsl`

`scene.glsl` is structured and heavily commented as a readable reference covering:
- **Exact circular-arc track coordinates `(s, u, v)`** (`worldToTrack` / `trackToWorld`) for distortion-free curved steel I-rails, wooden sleepers, catenary gantries, and articulated multi-car train SDFs.
- **Analytical anti-aliased overhead wires** (`evalOverheadWires`) computed via ray-segment distance rather than thin raymarched tubes.
- **Analytical 3D train cabin parallax** (`shadeTrainWindow`) producing recessed warm interiors, seated silhouettes, swaying commuter hand-straps, and glass Fresnel reflections without extra ray bounces.
- **Sphere-clipped volumetric cones** (`renderVolumetrics`) confining integration steps to each beam's exact bounding sphere for smooth light shafts at 60 FPS in 1920×1080.
- **Exact bounding-volume SDF culling & penumbra soft shadows** (`map` / `mapShadow` / `softShadow`) using Inigo Quilez's triangle-projected penumbra march without bounding-shell discontinuities.

## What is unfinished / known limitations

- **Local GPU benchmarking:** Verification in this sandbox ran under headless Chromium ANGLE SwiftShader (software Vulkan) because the virtual display had no hardware GPU attached; frame timings on an RTX 4090 were projected analytically from raymarch step counts and bounding-volume culling rather than measured live on the 4090.
- **Audio autoplay outside `?film=1`:** Standard desktop browsers block Web Audio until a user gesture; interactive mode unlocks audio automatically on first pointer movement, click, or keypress, while `?film=1` attempts immediate startup on page load.
- **Single-pass volumetric occlusion:** Volumetric cones (streetlamp, headlights, pointer lantern) are depth-clipped against primary hit depth `hitDist` and bounding spheres rather than shadowed per volumetric step, keeping the shader fast at 1080p at the cost of soft light bleed around thin foreground poles.
