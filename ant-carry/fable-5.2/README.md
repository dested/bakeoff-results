# Ants carry a T through two slits

A crowd of ants carries a T-shaped load through a room split by two walls, each with one narrow slit. No ant knows the plan, and there is no planner in the program. Each ant feels only its own grip, a faint scent and its own doubt. Between them they get it through.

On seeds 1 to 10, all ten got through both slits. Every rule, every input and the full results are in [RULES.md](RULES.md).

## Run it

```
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/`. `./build` needs Node 22.18 or later and the npm registry. After that nothing needs the internet.

## What to try first

1. **Watch for a minute at 1×.** Sooner or later the load jams. The crowd strains, hesitates, backs out and tries another angle.
2. **Press "Show what they want".** Red ants pull, blue ants lift, green ants search. Each arrow is where that ant wants to go, and the white arrow is all their pulls added up. In a jam the arrows disagree, then swing round together.
3. **Click an ant.** A panel shows what that one ant wants, what it feels, how sure it is and how much it doubts.
4. **Set the ants to 40.** They struggle and never make it. Then drop in more with the mouse.
5. **Press Max** to finish the run in seconds, then **New seed**.

## Controls

| Control | What it does |
|---|---|
| Pause, 1×, 5×, 20×, 60×, Max | Speed. Max runs flat out until both slits are cleared, then drops to 1×. |
| Look | Drag to turn the view, scroll to zoom, click an ant to follow its thoughts |
| Drop in ants, Remove ants | Click or drag on the floor |
| Ants slider | 0 to 500. New ants walk out of the nest. |
| Show the path | Outlines of everywhere the load has been |
| Room, Load, Ants | Camera |
| Seed, Restart, New seed | Type a seed and press Enter, or take a random one |

Keys: space pauses, `i` shows what they want, `p` shows the path, `r` restarts, `n` takes a new seed, `m` mutes.

## Addresses

| Address | What it does |
|---|---|
| `/?seed=7` | Runs seed 7 |
| `/?seed=7&speed=max` | Runs it as fast as possible |
| `/?seed=7&ants=300&inside=1` | 300 ants, inside view on |
| `/?film=1` | The 60-second film. Add `&at=30` to start 30 seconds in. |

`window.__ants` holds `seed`, `time` (simulated seconds), `through` (0, 1 or 2) and `done`. It also has `clearedAt`, the two times the slits were cleared. `through` can drop from 1 to 0 if the load slides back into the first slit. Once both are cleared, `done` is true and the score stays.

## The film

The film is seed 167, simulated live in the page by the same code. Its camera path and speed were set by hand for that seed, which I picked from several hundred because it jams, recovers and finishes at the nest in about two minutes. The film controls only the camera, the view and the speed, never the ants or the load (`src/film.ts`).

## Check it yourself

```
npm run seeds                  # seeds 1 to 10 without a browser
npm run seeds -- 100 50 180    # 50 seeds from 100, 180 ants
npm test                       # the rules that can't bend
```

`npm test` checks that the load never touches or overlaps a wall at any step, that it does not move without ants, that the ants' code can reach nothing but arithmetic and chance, that a seed replays exactly, and that following only the scent gets the load stuck.

## What is unfinished

- **Sound was never heard by a person.** It is synthesised from what the colony does. I checked its level and spectrum, not how it sounds to an ear. If the browser blocks sound, it starts at the first click or key.
- **Frame rate on a normal desktop is unmeasured.** My test machine was shared and went through a slow graphics path, where it ran at 10 to 25 frames a second. The page's own code was idle about three quarters of that time.
- **Small colonies fail.** With 20 or 40 ants the load never got through in an hour. That is how the colony behaves, not something I tuned away.
- **After the second slit the ending is loose.** The load often bumps along the end wall for a while before it settles near the nest door.
- **Ants clip through each other** where they crowd on top of the load.
