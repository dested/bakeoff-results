# Queen of Cloudmeadow

A wordless, touch-first storybook sandbox for a five-year-old who loves unicorns, rainbows, bubbles, farting noises, and being in charge.

There are no words, letters, or numbers anywhere in the game (except inside an adult-gated **Parent Corner**), no losing states, no ads or scores, and no dead zones—every single tap or multi-finger drag does something joyful right away. All visuals and sound effects are procedurally generated in code with zero external assets or runtime network requests.

## How to build and run

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` (built for iPad touch at `1180×820`, responsive down to portrait and landscape phone sizes, and crisp at `1920×1080`).

- **Autonomous 60-second showcase with sound:** `http://127.0.0.1:8080/?film=1`
- **Random-tapping fuzzer:** `window.__kid.monkey(seed, seconds)` runs deterministic multi-touch taps and drags at simulation speed and returns `{ actions, reactions, longestQuiet, stuck }`.

## What to try first

1. **Take charge in Sunbeam Meadow (Rainbow icon):**
   - Tap the floating **Golden Crown** to crown Buttercup as Queen.
   - Drag one or more fingers across the sky to paint **living watercolor rainbows**—unicorns leap up and slide down them.
   - Tap the **Rainbow Bean** three times in a row to escalate from a cheeky raspberry toot to rapid poots to the **Mega Rainbow Super-Toot**.
   - Try the other 9 treats (tap the rainbow wheel on the right to cycle through all 10): **Soapberries** (bubble hiccups), **Sparkle Chili** (rainbow-fart rocket loop-de-loop), **Fizzy Soda-Cloud** (inflates like a balloon, then whizzes around deflating), **Cupcake**, **Giggle Berry**, **Starlight Ice Cream** (brain-freeze sneeze), **Crown-Apple**, **Bouncy Marshmallow**, and **Moon Cookie**.
   - Smash the giant **Bubble Wand** in the center of the dock or splash the **Bubble Pond** to blow giant iridescent soap bubbles—some scoop up a giggling unicorn until you pop them.
   - Tap the **Sun** for sunglasses, tap **Clouds** to make them sneeze or toot, tap **Toadstools** to make frogs peek out with tuba toots, and tap the **Friend Heart** to summon Sky and baby Mochi.
2. **Royal Dress-Up & Bubble Bath Salon (Crown icon):**
   - Customize coat colors, rainbow manes, coat patterns, horn styles, wings, glasses, capes/tutus, and silly hats (including a **Frog Hat**, **Rubber Ducky**, **Cupcake**, and **Rainbow Swirl Poop-Crown**).
   - Switch to the **Bubble Bath** tab (bottom-left bubble icon) to splat mud, scrub with the squeaky sponge, rinse with the bubble shower, or let out wet **bathtub bubble-farts**.
   - Tap the **glowing Heart** at top-right to save favourite looks—outfits, favourites, and hatched critters persist in `localStorage` so the second play session greets her with her favourites.
3. **Cloud Concert & Royal Parade (Music Note icon):**
   - Sweep across the **rainbow xylophone clouds**, tap the **drum-mushrooms**, or use the 5 big **Boss Command** buttons at the bottom—especially the center **Rainbow Fart Symphony**, where all 4 unicorns blast off in a four-voice musical toot choir.
4. **Starlight Castle Hatchery & Magic Cauldron (Castle icon):**
   - Tap the wiggling **Mystery Eggs** three times to hatch 8 different companions (Bubble-Blowing Baby Dragon, Frog Prince, Crowned Duckling, Rainbow Narwhal, Cloud-Cat, Sparkle Bunny, Jellycorn, Baby Pegacorn) who follow her across the outdoor worlds.
   - Toss any two **Magic Ingredients** into the bubbling cauldron to cast world-bending spells (Zero-Gravity, Giant Heads, Rainbow Disco, Fart Tornado, Tiny Teacup, Jelly Bounce, Crown Rain, Bubble Storm).
5. **Natural Bedtime Wind-Down & Parent Corner:**
   - Over a session (15 minutes by default), the sky gently moves from Morning Meadow to Golden Hour, Cotton-Candy Sunset, and Starlight Lullaby Twilight. A glowing **Star-Cloud Bed** appears; she can tuck each sleepy unicorn under the starry quilt to a hushed music-box lullaby (or tap the small warm **Morning Sun** in the top-left to start a new day).
   - **Parent Corner:** Hold the subtle muted padlock icon in the top-right corner steadily for **2 seconds**, then tap the answer to a simple addition check. Parents can adjust wind-down length (`5 / 10 / 15 / 20 min` or `Stay Sunny`), start Bedtime Lullaby right now for dinner, adjust volume or fart silliness, view a simple Play Journal, or reset saved looks.

## What is unfinished / honest limitations

- **No real five-year-old playtest:** Because this was built in a single autonomous session without human playtesters, hit-target comfort, pacing, and joke timing were tuned by visual inspection, multi-touch testing, and scripted fuzzing rather than watching a real child on a physical iPad.
- **Audio synthesis vs. voice recordings:** All giggles, neighs, sneezes, yawns, and fart voices are synthesized procedurally via Web Audio oscillators, formant filters, and noise bursts. While intentionally comical and varied, synthesized giggles are more "cute toy creature" than real recorded human laughter.
- **Canvas2D rather than WebGL2 shaders:** Everything renders cleanly at 60 FPS in Canvas2D with procedural offscreen paper grain and thin-film bubble gradients; custom WebGL2 fluid water reflections or metaball soap foam were left out to keep the code reliable and dependency-free.
- **No direct dragging of unicorns by hand:** Treats can be dragged directly into unicorns' mouths (or single-tapped to fly there), bubbles can be swept/popped, and rainbows can be painted with multiple fingers, while unicorns themselves respond to tapping, petting, scrubbing, and tapping the meadow to call them over rather than being picked up and dragged by their bodies.
- **iOS Safari first-tap audio unlock:** Outside `?film=1` (which runs with autoplay enabled), mobile Safari requires the first finger tap before Web Audio begins playing; visuals animate immediately before that first tap.
