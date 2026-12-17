# Knockwood

A glass marble bounces by itself across a path of painted wooden blocks, one bounce to a beat.
You only steer. The blocks behind you fall away, and the world keeps coming.

```
./build            # npm ci + bundle into dist/
./run --port 8080  # then open http://127.0.0.1:8080/
```

No network is needed once it is built: no fonts, images or sounds are downloaded. Every texture,
model and note is made in code.

## Playing

| | |
|---|---|
| Mouse | move it; the marble follows |
| Phone | drag your thumb anywhere (a swipe across two thirds of the screen crosses the track) |
| Keys | ← → or A D; Space or R to try again |
| After a fall | click or tap |

The soft ring on the next block shows where you are going to come down. A **red ring** after a
fall shows where you landed, and a **green ring** where you needed to be.

Sound starts with your first click, tap or key press (browsers insist; moving the mouse does not
count). On desktop a small "click → speaker" badge stays up until it is on.

## What to try first

1. Just move. Until you do, the marble crosses an endless runway; your first nudge or swipe
   starts the world from its beginning.
2. Land dead centre a few times in a row. The gold rings stack, the marble lights up and the
   tune grows harmonies.
3. Ride over the round drum: it throws you two beats across the room.
4. Read the split, dull blocks. They break.
5. Play on into the clock attic (mallets), the sky (wind and fences) and the train yard.
6. Compare `/?seed=1` and `/?seed=2`: the order of places and every block differ.

## What is in it

- **Ten places**, each with its own colours, scenery, floor far below, tune and favourite trick:
  nursery, music room, garden, train yard, clock attic, bath, paper sky, snow, block castle,
  lantern night. The first is always the nursery; the rest come in a seeded order.
- **Things to deal with:** narrow and sliding blocks, split blocks, xylophone runs at double time,
  spring drums, blocks that shunt into place, fences with a doorway (some sliding), swinging
  mallets, toy trains, rolling balls, skittles, wind, frosted (slippery) stretches.
- **Set pieces** every other place: a glissando, a giant ball rolling up behind you, a hall of
  pendulums, a train parade, a tunnel of doors.
- **Rhythm:** each place teaches its trick, builds, peaks, then rests on wide blocks with brass
  beads. Tempo climbs from 108 to 132 BPM.
- **Later laps** mix one place's obstacles with another's footing, at evening, under moonlight
  and at dawn.
- Best score is kept in the browser, and so is which of the ten places you have ever reached:
  the card after a fall shows them as painted blocks, the unseen ones still blank.

## URLs and hooks

| | |
|---|---|
| `/?seed=<n>` | play world `n` (the same world `solve` tests) |
| `/?film=1` | plays itself, with sound if the browser allows it without a click |
| `/?q=high` / `/?q=low` | force the desktop or phone renderer |
| `window.__marble.solve(seed, bounces)` | the built-in bot plays; returns `{ survived, bounces, reason }` |

Without `?seed=`, every run gets a fresh world; its number is on the card after a fall.

The film is the real game and the real bot, with one difference: each place is cut to 16–20 beats
(normally 32–40) and a fixed running order is used, so that a minute shows about seven places.

## Why a death is your own fault

The world is a list of moments, each with a set of safe lateral positions. Before a stretch is
accepted, `src/core/verify.js` works backwards through it: from where you may be at one moment,
can you still reach safety at the next, using **weaker** steering than you really have? A stretch
that fails is thrown away and rebuilt. Blocks and obstacles are placed by functions of the beat
only, so where a train will be when you arrive is fixed and visible.

The bot sees about seven beats ahead, decides about twelve times a second, and can only move the
pointer; the marble then obeys the same speed and acceleration limits it obeys for you.

```
node scripts/fairness.mjs 300 300        # 300 worlds x 300 bounces: all survived
node scripts/fairness.mjs 60 2000 9000   # long runs: all survived
```

**Difficulty**, measured with a model of a person (noisy aim, reaction lag, a finger that
glides): a good player usually gets past 300 bounces (about 70% of runs); an average one has
a median run of about 170 (roughly a minute and a half).

## Layout

```
src/core/    rng, world generator, fairness proof, simulation, bot   (plain JS, runs in Node)
src/render/  three.js: wood and glass shaders, toys, places, effects, depth of field
src/audio/   all sound, synthesised with Web Audio
src/main.js  the loop
```

## What is unfinished, or not checked

- **Nobody has listened to it.** The sound was built and checked by offline rendering and level
  measurements only (about -16 dBFS RMS, no clipping). The mix and the tunes need ears.
- **No real phone was used.** Phone layout, touch and the lighter renderer were checked in
  desktop Chrome with a phone-sized, touch-enabled viewport. iOS Safari is untried.
- **Frame rate was not measured properly.** The test machine's GPU was shared with other heavy
  work (and sometimes stalled on start-up), so timings there meant little. What could be counted:
  about 150 draw calls and 190k triangles in the busiest scene, under 1 ms of game logic a frame.
  The game lowers its resolution by itself if frames are slow.
- **The film was never recorded in real time.** Film mode was checked by stepping it frame by
  frame; its sound was checked by replaying its calls offline. It needs a browser that allows
  sound without a click (recorders normally do).
- **The bot is better at timing than you are.** "Survivable" is proven for the steering limits;
  it does not measure how hard a train or a rolling ball is to judge by eye. Difficulty was
  tuned against a model of a person, not against people.
