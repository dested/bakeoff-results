# Spillway

A two-dimensional water maze in React and JavaScript. Water pours in at the top, splits at junctions, pools in dead ends and pushes up through flooded passages. The orange trace appears when water from the inlet makes it out of the bottom port.

## Run

Use Node and npm, Clang with the WebAssembly linker, and Python 3.

```sh
./build
./run --port 8080
```

Open [the simulator](http://127.0.0.1:8080/) in desktop Chrome with WebGPU and graphics acceleration. The build fetches pinned packages and bundles the shaders, fonts and app locally. The server only needs Python and the built `dist` directory. Audio is synthesized locally with Web Audio.

## Try this first

Let Classic run. Watch the left stream fall to the floor, then climb again as the lower passages fill. At 75% flow it usually takes about 20 simulated seconds to find the drain. The clock stops on breakthrough. The water keeps moving and the count shows live particles in the tank.

Try closing the orange inlet, restarting, then pouring a small amount into a single pocket. Open the inlet again to see how the extra water changes the flow.

| Control | Action |
| --- | --- |
| Top orange port | Close or reopen the inlet |
| Click, hold or drag in a channel | Pour extra water there |
| Flow rate | Change inlet volume, including zero |
| Space | Pause or resume |
| R | Empty and restart this layout |
| N | Generate another maze |
| Simple, Classic, Dense | Change the grid size |
| 0.5×, 1×, 2× | Change simulation speed |
| Magnifier, wheel or + and − | Inspect the water up close |
| Right-drag, then 0 | Pan, then return to the whole board |
| M | Toggle sound |
| F | Toggle fullscreen |

## Film

[Open film mode](http://127.0.0.1:8080/?film=1) in a fresh 1920 × 1080 window. It starts automatically and uses the same solver and controls. It runs Classic, then opens a close-up of a larger maze, pulls back, speeds up the filling stage and returns to normal speed for the finish. The sequence responds to actual drain events. Interacting hands control back to you.

Chrome must allow audible autoplay for hands-free sound. If your browser blocks it, a click or key press unlocks the audio. The normal simulator starts muted.

## How it works

- Randomized Kruskal generation builds a connected maze with one route between the ports. The solver receives a solid mask. It has no distance field to the outlet or steering along an answer.
- The main path runs on the GPU. Each particle carries a position and velocity, plus a separate source tag. A fixed 1/120-second step transfers mass and momentum through a fine grid to staggered velocity faces. Grouping nearby contributions reduces atomic writes.
- A warm-started red-black pressure solve limits compression. The velocity update blends FLIP and PIC, then moves individual particles against the walls. A fine-scale spacing correction limits clumping. Drained slots go back into the particle pool.
- Depending on size, the WebGPU pool holds **4.34 to 5.22 million** particles. It fills progressively. The UI reads a small asynchronous counter. The particle arrays stay on the GPU.
- A sustained amount of inlet water crossing the drain triggers the solve. Extra particles poured by hand cannot directly trigger it. Only then does the display walk the connected passages to draw the unique route.
- A WebGPU canvas reconstructs the surface from particle density and motion. Reflections, caustics, bubbles and the ceramic relief are visual shading effects.

## Checks and limitations

After building, run `node verify.mjs` for connectivity, camera, wall and particle accounting checks. Add `--film` to exercise both layouts to breakthrough with the low-count reference solver.

This is an interactive approximation of a thin, vented water chamber. The pressure solve uses a finite iteration budget. Wall collisions use a rectangular grid beneath the rounded artwork. It omits trapped-air physics, exact surface tension and three-dimensional flow.

WebGPU is required. A software adapter such as SwiftShader uses a smaller WebAssembly reference simulation with the same WebGPU renderer at reduced sampling density. It can run substantially slower than real time. Testing here used software rendering, including GPU shader checks with multi-million-particle states and a reduced-count film timing run. Actual frame rates and exact 60-second timing on an RTX 4090 remain unmeasured.
