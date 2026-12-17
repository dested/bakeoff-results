# Ant Lab · Collective transport

A browser experiment inspired by the Weizmann ant transport study. Seventy-two workers haul a single rigid T across a tray. Every worker can smell the nest through the walls. A worker with a grip can also feel its own patch of the T start to move. Those two cues compete with a much stronger individual preference that keeps changing.

## Run locally

```sh
./build
./run --port 8080
```

Open [the tray](http://127.0.0.1:8080/) in desktop Chrome. The build uses Node for syntax checks and copies the site to `dist/`. The server uses Python 3. All assets are local. Canvas draws the miniature, and Web Audio synthesizes the sound. The DM Sans and JetBrains Mono files and their licenses are in `fonts/`.

## What to try first

Let seed 1 run at 1×. It nearly gets through the first slit, then pulls back out. Turn on **Forces** and pause in the jam. Hover over a worker to isolate its arrow. The teal arrows show the forces of workers that have a grip. Red arrows show where loose workers want to walk. Try removing a few from one end, then resume. Replay for a different outcome if you change the starting count.

| Control | Action |
| --- | --- |
| Space or the round button | Pause, resume or replay a finished run |
| 1× through 20×, Max | Change the rate. Max runs batches as fast as possible between UI updates |
| − and + | Remove or add one worker. Hold to repeat, from 0 to 120 |
| Click or drag in the tray | Drop free ants at the pointer |
| Right-click, right-drag or Shift + drag | Remove nearby ants |
| F | Toggle Forces. Hover while paused to inspect a single worker |
| C or the viewfinder | Follow the T or return to the whole tray |
| Mouse wheel | Adjust the follow zoom |
| M or the speaker | Toggle sound |
| R or the seed readout | Start this seed over with the current number of ants |
| New seed | Randomize the seed, retaining the count and playback rate |
| Info | Read about the experiment. The run pauses while the guide is open |

A replay reproduces the starting conditions for that seed and count. It doesn't replay your mouse edits.

## Links and instrumentation

- [Seed 2 at Max](http://127.0.0.1:8080/?seed=2&speed=max) is a long struggle at the first wall. [Seed 4 at 1×](http://127.0.0.1:8080/?seed=4) clears that one very quickly.
- [Film mode](http://127.0.0.1:8080/?film=1) starts seed 1 at 1× with sound enabled. The viewer works the follow camera and the Forces switch, then returns to the wide shot. The ants run live. Use a Chrome recording profile that allows sound autoplay, for example with `--autoplay-policy=no-user-gesture-required`. Chrome can suspend a new audio context until the first interaction. The page attempts to start it immediately and retries on input.
- The page exposes `window.__ants` with numeric `seed`, `time` in simulated seconds, `through` in 0–2 and boolean `done`. A slit counts the first time the entire T is beyond the far face. At the second crossing, the clock and result lock. The view follows another 1.4 seconds of ordinary colony motion so the last corner visibly clears.
- [RULES.md](RULES.md) describes the complete behavior, physics, seed results and test procedure. Run `node tests/check.mjs 1 10 600 3` to repeat the geometry audit without opening Chrome.

## Scope and limitations

This is a model of collective motion, with chosen dimensions and forces in simulation units. I didn't fit them to measurements of a particular ant species. The workers have soft personal space and approximate footprints. They can crowd, overlap visually or become pinched beside the T. Their legs and antennae are animated details. The T uses solid polygon contacts.

Success is stochastic. An isolated searcher can lose the group. With too few ants the T may take a very long time or never get through. There is no timeout, reset or rescue inside the running model. On a software-only display the view can drop frames, particularly during close-ups. The physics always uses the same fixed step.
