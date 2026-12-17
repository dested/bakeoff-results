# Pettifog

**The court for crimes too small for a real court.** Somebody ate your fries. Somebody said "on my way" from the shower.
Somebody has had your charger since March. You file a case, the accused pleads and answers back, your friends are the jury,
there is a game-show verdict, and a ridiculous sentence you actually have to serve. Appeals can backfire.

There is no server and no account. The friends are a fixed cast of ten invented people: Mags the Prosecutor, Dev the Fry Bandit,
Juno the Softie, Tobe the Pedant, Roz the Drama, Cal the Snack, Pri the Receipts, Otis the Deadpan, Nads the Repeat Offender and
Kit the Wildcard. They have faces, voices, feuds with each other and grudges against you. They file cases against you, vote in
character, remember how you voted on theirs, and nag (gently, and not forever) about your sentences.

## Open it

* **Browser (what the film and the review use):** `./build`, then `./run --port 8080`, then open `http://127.0.0.1:8080/` in a phone-sized
  window (made for 430x932, touch works). Everything is bundled: no CDN, no remote fonts or images. After the build it needs no network.
  `http://127.0.0.1:8080/?film=1` is the self-playing demo (see "Film mode").
* **iPhone / Android with Expo Go (SDK 58):** `npm ci && npx expo start`, then scan the QR code. Only modules that ship in Expo Go are used
  (reanimated, worklets, svg, haptics, audio, image-picker, image-manipulator, file-system, sharing, async-storage, asset, linear-gradient).
  **The native path could not be run on a device while building this** (no phone or simulator here). It type-checks, `expo export --platform ios`
  bundles it to Hermes bytecode, and its sound/share/photo code was written and reviewed against the installed SDK 58 type definitions, but treat
  haptics, expo-audio playback and the photo/share flows on hardware as untested.

## What to try first

1. The first open drops you straight on **File a case** after a one-second gavel-bang title card. Tap a face, tap a chip (or type one damning sentence),
   optionally add a photo, or draw a sketch with your finger, then **FILE IT**. Three taps; nothing to sign up for, no tour.
2. In court, when the accused denies it, **press** them. They crack, double down, or land a zinger about *you*.
3. Watch the ballots flip. The verdict is built like the last ten seconds of a game show: drumroll, nine ballots (the last one slow), the heartbeat,
   "the court finds...", silence, then the gavel and the stamp, with confetti, shake and haptics.
4. Read the sentence, then **Share verdict**: it makes a picture of the case, made in the app, for the group chat.
5. Wait about a minute on the **Docket**: a bailiff knocks and a friend serves *you* papers (often about an old grudge, "allegedly"). Face the court, plead
   (excuse chips included), and if you lose, **appeal** with a spin of the Wheel of Appeals. It can overturn, reduce, uphold... or backfire.
6. Serve a sentence ("I did it" slams a SERVED stamp, the plaintiff reacts, the grudge is resolved). Friends nudge you about unserved ones.
7. Open **Record**: your rap sheet (mugshot, pettiness index, what your record says about you, grudges out), everyone else's, and every case file. Share your own rap sheet as a picture too.
8. Cast a vote on a friend-v-friend case under **Jury duty**. They notice, and they hold it against you, in character.

## The kind part (on purpose)

It stays funny between friends because of rules you can see in the app (the book icon on the Docket: *The Fine Print*):
the cast is closed (nobody real can be named or targeted); charges go through a petty-only filter (bodies, looks, identity, money, harm, intimate
things and private data are declined by the Judge, kindly, with a hint); every conviction ends with "otherwise lovely: ..." about the convicted;
sentences are small, wholesome, voluntary and come from vetted banks; lose big as a plaintiff and you get a (silly) sentence too; nobody votes anonymously;
nobody can be taken to court more than twice in half an hour (a mandatory snack break); and every trial has a **Not funny anymore** button that strikes the case
from the record with no score and no grudge. No streaks, no ads, no invites; unserved sentences get a few friendly nudges and eventually lapse with a pardon.

## Film mode

`/?film=1` starts a scripted autopilot inside the real app: a visible finger taps the same buttons a person would (the director calls the very same handlers
the UI registers), files a case, draws a sketch, presses the accused, runs the trial, the verdict and the sentence, shows the share picture, has the friend serve their
sentence, has another friend serve you papers, then opens the record and the shareable rap sheet. Nothing is a slide, caption or overlay: it is the app running, from a fixed
in-memory state (one hand-picked case, see `scripts/film-seed.ts`) so it plays the same way every time, in about 55 seconds. Browsers only let audio start by itself if autoplay is allowed
(for example Chromium launched with `--autoplay-policy=no-user-gesture-required`); otherwise the film plays silently and the sound begins at the first touch.

## How it is made

* Expo SDK 58, TypeScript, Expo Router, react-native-web for the browser. State is a small hand-written store persisted to AsyncStorage (a fresh visit starts with a few cases on the docket).
* **All art is drawn in code** (react-native-svg): faces with eleven moods, the Judge and the Bailiff, fifteen exhibits, icons, stamps, patterns, the app icon, and both share cards.
* **All sound is synthesised in code**: every effect, the drumroll, the crowd, the speech "blips" (each character has their own voice) and the music loops are rendered from oscillators and
  noise at runtime (WebAudio in the browser; WAV files rendered to the cache and played with expo-audio on a phone).
* Haptics use expo-haptics; a browser has none, so heavy events shake the screen instead (and `navigator.vibrate` is used where it exists).
* Camera: expo-image-picker (browser: file picker, or the phone's camera). If there is no camera or you cancel, the evidence sheet also offers "the court artist's drawing" (fifteen drawn exhibits), so it is never a dead end.
* Typefaces (the only assets not drawn or synthesised here; all SIL OFL): Alfa Slab One, Bricolage Grotesque, Special Elite, Permanent Marker.
* `src/engine` has the jury model, sentences, appeals, grudges, rap sheets and the safety filter; `src/store` the living world (friends file, nag, serve and gossip on a clock); `src/content` all the comedy text.
  Handy scripts: `bun run scripts/sim-jury.ts` (verdict distributions), `bun run scripts/check-content.ts` (lints the writing), `bun run scripts/audio-selftest.ts` (checks the synth), `node scripts/make-icons.mjs` (redraws the app icons).

## Unfinished / honest notes

* Native (Expo Go) was not run on a device; see above.
* The share picture is rasterised from the SVG through a canvas on the web (tested, fonts inlined) and with react-native-svg's `toDataURL` plus expo-sharing on a phone (not run).
* "Followed up until it's done" is compressed for demos: friends nudge about a sentence after about a minute in the app (escalating over three nudges), and again each time you come back after hours away.
  A sentence lapses with a warm pardon after six days.
* The sound was tuned with meters, spectrograms and pitch tracking rather than by ear: the gavel and the crowd sounds are the first things I would re-listen to.
* One language, one cast, no multiplayer (there is no server by design).
