# Magic Meadow 🦄

A wordless, touch-first magic meadow for a five-year-old who can't read.

Everything she touches makes something happen: tap for sparkles, bubbles and
flowers, drag to paint rainbows and grow a garden, pop bubbles, puff clouds,
splash the pond, and boop the unicorn — which flips, giggles, and (especially if
you tap its bottom) farts rainbow clouds with very silly synthesized farts.
There are no words, no numbers, no menus, no timers, no ads, nothing to lose.
The world leans into whatever she touches most (it remembers her favourites),
and after a good long play it drifts gently into night so it is easy to put down.

All art is drawn in code on a canvas. All sound is synthesized live with the
Web Audio API (chimes, pops, sparkles, giggles, farts, a generative lullaby).
No images, no audio files, no network, no dependencies.

## Run it

```
./build          # syntax-checks the JS and assembles dist/
./run --port 8080
```

Then open `http://127.0.0.1:8080/`. It keeps running until you stop it (Ctrl-C).
It works at the 1180×820 touch size and scales down to a phone.

`./run` will run `./build` first if `dist/` is missing. `./build` needs no
network — the game is plain vanilla JavaScript with zero packages.

## What to try first

- **Tap anywhere.** Every tap makes a burst, and often a bubble, a flower or a
  rainbow sparkle. Wild two-handed tapping is fully supported and always
  rewarded.
- **Drag** across the sky to paint a glowing rainbow trail; drag over the grass
  to grow a flower garden; drag over the pond to make ripples.
- **Tap the unicorn.** It spins, giggles or hops. **Tap its rear for a rainbow
  fart.** (This is the highlight.)
- **Pop the floating bubbles** — some hide a heart, a star, a fish or a flower.
- **Tap a cloud** to burst it into butterflies, **the sun** for a ray shower,
  **the pond** for a splash and a jumping fish.
- **Do nothing for a few seconds** and the unicorn trots over and a big bubble
  drifts up to show her what she could do.
- **Grown-ups:** press and hold with **two fingers** for about a second to open
  the parent screen (sound, volume, forget favourites, start a new day). This is
  the only place with words.

## How it stays safe for small hands

- Every pointer-down produces an immediate effect, so nothing is ever "dead".
- Multi-touch: many fingers at once each paint and pop.
- Big forgiving hit areas; no double-taps, no precise drags, no edge swipes.
- There is no losing and no stuck state. `window.__kid.monkey(seed, seconds)`
  simulates random tapping/drags and reports `{actions, reactions,
  longestQuiet, stuck}`; over long runs (tested to 1000s of game time, many
  seeds) `longestQuiet` stays 0 and `stuck` stays false, including after the
  world has wound down into night.

## The film

Open `http://127.0.0.1:8080/?film=1` for a self-playing 60-second show (a
scripted "good player" driving the real input system), e.g. for recording.
It loops. It starts by itself and attempts to start audio immediately; note
that browsers may still require one user gesture before sound is allowed, in
which case the film plays silently (the visuals are the show). Normal play
unlocks sound on the first tap.

## Honest notes / unfinished

- Film-mode audio depends on the browser permitting autoplay without a gesture;
  where that is blocked the film is silent. This is a browser policy, not a bug
  in the game.
- Favourites are stored only in this browser's `localStorage` (a small private
  preference, not an account). "Forget favourites" in the grown-up screen clears
  it.
- The ending (night + sleeping unicorn) triggers after ~14 minutes of play and
  winds down over ~3 minutes; the grown-up screen can start a new day.
- No haptics, no offline PWA packaging, single session layout. It is a one-page
  game on purpose.