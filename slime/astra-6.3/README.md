# Lumen

A full-window Physarum garden for Chrome. At full size, **1,769,472 agents** share a wrapping 2304 × 1296 chemical field. Every light in the picture comes from their activity.

## Start

From this folder, run

```sh
./build
./run --port 8000
```

Open [the garden](http://127.0.0.1:8000/) in desktop Chrome with WebGPU enabled. The site is entirely local. The build checks the browser modules and opening state. It needs Node 24 and Python 3, with no packages to install.

## Try this first

Hold **Swirl** in the bright jade colony near the lower left. Drag slowly through its centre and let go. Cut across one of the new currents, switch to **Seed**, and grow an amber colony in the gap. Watch what gets there first when the channel closes.

Use the toolbar or the following shortcuts. It fades after a few seconds. Moving the pointer or touching the glass brings it back.

| Control | Action |
| --- | --- |
| **1** · Swirl | Twist nearby agents and the trail they follow. A little momentum remains on release. |
| **2** · Cut | Separate a vein and push its contents outwards. Shift-drag and right-drag also cut. |
| **3** · Seed | Choose a colour, then tap to release a burst of spores or drag to plant a row. The brush relocates living agents of the chosen species. |
| **Q / W / E** | Pick Jade, Ember or Iris and select Seed. |
| Wheel or pinch | Magnify up to 4×. Pinch with two fingers to move around the enlarged view. |
| **0** | Return to the whole view. |
| **Space** | Pause or resume. Drawing also resumes. |
| **M** | Toggle the synthesizer. With sound on, the brushes play notes that depend on their location. |
| **F** | Toggle fullscreen where supported. |

Reload to return to the initial culture. The garden also works with touch on WebGPU browsers.

## Film

[Open the performance](http://127.0.0.1:8000/?film=1) at 1920 × 1080. The first minute is a continuous performance with the same three brushes, gentle camera movements and an original Web Audio score. The gesture sequence repeats while the simulation keeps growing. There are no rendered frames on disk.

Film mode starts sound automatically. For unattended recording Chrome must permit audible autoplay. For example, launch the recording browser with `--autoplay-policy=no-user-gesture-required` and audio unmuted. If a browser blocks autoplay, a click or key resumes the sound. Sound starts off in the interactive garden.

## Inside the dish

* **Jade** makes twisting, branching streams. **Ember** has short, widely spread sensors and turns sharply to form cellular meshes. **Iris** scouts further ahead and moves quickly along sweeping arcs. Each species has a different response to the other two trails.
* A WebGPU compute invocation reads one agent, samples three positions ahead and steers. The sensing distance depends on the local concentration and an inherited trait. Each agent deposits into a shared grid with an atomic increment.
* The next pass spreads and fades three attractants. A fourth, slower chemical builds up in crowded areas and discourages lingering. The two timescales allow branches to light up, empty out and reconnect.
* The lens combines the current deposits, trail gradients and six scales of filtered light. The small moving highlights track a sparse subset of the actual agents.
* `culture.bin` stores the population and four chemical planes after 142 growth steps under incubation conditions. It contains each agent's position, heading and trait. The live simulation resumes from these values. The optional CPU incubator in `tools/grow.cpp` is included for inspection. To grow another starting state outside the site, use

```sh
g++ -std=c++17 -O3 -ffast-math -march=native -fopenmp tools/grow.cpp -o /tmp/grow-lumen
OMP_NUM_THREADS=4 /tmp/grow-lumen /tmp/culture.bin
```

Numerical differences across compilers can change fine details. The shipped state is ready to run.

## Performance and limits

`window.__slime.agents` reports the current dispatch size. `window.__slime.species` is 3. The simulation aims for 60 updates per second, bounds the GPU queue and reduces the population in balanced groups when both frame delivery and GPU completion remain slow. Software WebGPU adapters start at a reduced grid and population. Resizing preserves the living field.

The target RTX 4090 was unavailable during development. I checked the full-size GPU buffers in Chrome using software rendering. All 1,769,472 agents moved. I also ran a smaller CPU reference culture for 18,000 steps to check long-term behaviour. Sustained 60 fps on the target hardware is unverified. A browser without WebGPU cannot run this version.
