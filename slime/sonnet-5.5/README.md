# Mycelia: a slime mold you can play with

Millions of Physarum-style agents, four species, one dish. Every agent runs on the
GPU and follows only local rules: sense three points ahead, turn towards what it
likes, step, leave a trail. The veins, cells, rivers and whorls are not drawn by
anyone.

```
./build              # checks python3 is there; nothing to download
./run --port 8080    # http://127.0.0.1:8080/
```

Needs WebGL2 with float render targets. No libraries, no network.

## Try this first

1. **Watch for half a minute.** Colonies burst out of rings, meet and fight over ground.
2. **Drag** across the dish: you scatter glowing crumbs and everything nearby turns to eat.
3. **Right-drag** (or tool 2) to slash. The wound stays dark for a moment, then grows back.
4. Press **4** and draw small circles to wind a whirlpool.
5. Press **5** and draw a closed ring. Whoever is inside is now a separate culture.
6. Press **3** and dab around: each new stroke plants the next species (the button
   shows which colour is coming).

| Key | Tool | What a drag does |
|---|---|---|
| 1 | feed | food that attracts, gets eaten, and sends pulses into the veins |
| 2 | cut | erases trail, kills or flings the agents under the blade (also right-drag, shift-drag) |
| 3 | seed | a burst of one species (moved there from elsewhere in the dish) |
| 4 | stir | swirls agents and trails the way you circle (also middle-drag) |
| 5 | wall | a solid membrane that dissolves after roughly half a minute |
| M / F / H | | sound on/off, full screen, hide the controls |

Touch works the same way, and several fingers act at once. Sound starts with your
first touch or key press (browsers do not allow it earlier).

## The four species

| | how it moves | hunts |
|---|---|---|
| **gold veins** | slow, persistent, builds thick branching networks | violet |
| **cyan streams** | fast, looks far ahead, turns gently: long rivers | gold |
| **magenta cells** | short-sighted and jittery: curdles into foam and cells | cyan |
| **violet whorls** | all lean the same way, so they spin | magenta |

The hunting is a ring, so nobody wins. Up close each species follows its own
trail; from far off it smells the others (a blurred copy of the trails) and keeps
its distance, most of all from its hunter. A hunter's trail also wears away its
prey's, and prey standing in it bolt. Now and then an agent dies and is reborn at
a random spot, so no colony can lock up the dish. Where the colour regions end up
is left entirely to the agents.

On top of the trails runs an excitable medium: a pulse starts somewhere on a
thick vein and travels along the living network, then that stretch rests.

## Under the hood

One simulation step per frame: long-range smell, a "scent map" (what each species
thinks of each pixel, so an agent needs one texture read per sensor), agent update
(a fragment shader over a float texture), diffusion, deposit (one point per agent,
additive), and the food / wall / pulse field. Then colouring with relief lighting,
a sparse sample of real agents drawn as sparks, and bloom.

- **Agents:** 4,194,304 by default. If 60 fps cannot be held the page halves the
  count, keeps the cut only if it actually helped, and never goes below 1,048,576.
  Touch-first devices start at about one million.
- `window.__slime.agents` and `.species` report the live numbers.
- `?agents=N` fixes the count (up to 8,388,608) and switches the governor off.
- `?film=1` plays itself for a minute using the same five tools, choosing where to
  seed from the dish's own density readings, then carries on.

## Unfinished, and what has not been checked

- **Territories blur over time.** The opening has large, distinct colour regions; after
  a few minutes the four species are more finely interwoven, and patches of thin
  parallel stripes can appear. Two local rebirth rules I tried to sharpen territories
  either collapsed into a few blobs or striped more, so rebirth is simply random.
- **The last tuning changes had little visual testing.** The five-minute run, the
  film frames and the tool tests were made just before the final changes to rebirth
  and membrane collision. After those, all 13 shader programs compile and link.
  The film's final 15 seconds were checked as choreography logic, not seen rendered.
- **Frame rate has not been measured in a real desktop Chrome.** Development used
  headless Chrome inside WSL, which reached the RTX 4090 only through a D3D12
  translation layer. With the card otherwise idle, a benchmark of step plus render
  at 4.2M agents took about 8.5 ms (the 16.7 ms budget is for 60 fps); that was
  before the long-range smell passes were added. On screen, headless Chrome
  topped out near 33 fps whatever the agent count. Late in the session something
  else was saturating the GPU, and runs crawled or stalled.
- That test setup also often hung while creating its GPU context, so test scripts
  had to retry. I put that down to the driver there, not the page, but I could not
  compare against another driver.
- Touch and multi-touch are handled through pointer events but were not tried on a
  real device.
- The sound was checked by recording it and looking at levels, not by ear.
- Browsers block audio until a gesture, so `?film=1` is only audible from the
  start if the recording browser allows autoplay.
- WebGPU is not used.
