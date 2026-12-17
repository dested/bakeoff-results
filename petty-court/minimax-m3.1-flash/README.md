# DOCKET
### *The court for petty crimes.*

You are the judge. Your ten friends are the defendants, the witnesses, the jury and
the victims — all at once, all in the room, all filing cases against each other over
nothing at all.

Docket is a **phone app**: file a case in under thirty seconds, watch the court run
itself, get a verdict slammed in front of you, and then serve the sentence — which
is not a punishment, it is a chore.

There is no account, no server, no network, and no mercy.

---

## What you can do

| | |
|---|---|
| **FILE A CASE** | Pick the criminal, pick the crime from 30 invented ones, attach evidence: a photo from the camera roll, a sketch you draw with your finger, or three words of pure slander. File it. |
| **THE CASE FILE** | The case opens itself. The defendant pleads guilty, innocent, or suspiciously silent. The house talks it over. Nine jurors vote in character, and you vote too. |
| **THE VERDICT** | A full-screen moment: the drum roll, the count-up, the stamp that lands on GUILTY or NOT GUILTY, and the sentence sliding up underneath it. |
| **THE VERDICT CARD** | A printed card for the group chat. One image, one case number, the charge, the parties, the ruling, the sentence and the jury tally. Download it or share it. |
| **SERVE** | Sentences are chores, not jail time. *Count the next tub aloud, in public, before anyone eats.* Mark them served. Every sentence has a lighter alternative, and every grudge can be dropped. |
| **THE RECORD** | Every conviction, acquittal, grudge and case for every person in the house — including you — with a character read: what the court thinks of them. |
| **THE PAL** | Ten friends with faces, voices, grudges and opinions of you. Change your name, your face, the sound, the haptics. Reset the court. |

Ten friends are invented (Priya, Marcus, Tomas, Dee, Sabine, …). They have speech
patterns, a set of faces, and they remember what you did to them.

## Run it

### On a phone (the real thing)

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go**. Everything in this app is in Expo Go — there is no
native code that needs a development build.

### On the web (a static export)

```bash
./build          # installs deps and exports ./dist
./run --port 8080
```

Then open <http://127.0.0.1:8080/>.

### The film

<http://127.0.0.1:8080/?film=1>

`?film=1` makes the court play itself: it files a case, runs the trial, slams the
verdict, prints the card, and tours the record, the sentences and the house. About
sixty seconds, and it drives the real screens through the real handlers — a finger
would do exactly the same thing.

> **Sound needs one tap.** Browsers block audio until the user interacts with the
> page. On the web, the first tap anywhere unlocks the court; before that it is
> silent. (A browser launched with autoplay allowed — Chrome's
> `--autoplay-policy=no-user-gesture-required` — hears everything.)

## How it's built

Expo SDK 58 · Expo Router · TypeScript · react-native-svg · expo-audio · AsyncStorage.

* **No assets to download.** Every face, icon, stamp and backdrop is drawn in code
  with SVG. Every sound is a 16-bit WAV synthesised by `scripts/make-sounds.mjs`
  (gavel, drum roll, stamp, verdict bells, stampede and ten friends' voices).
* **Everything is local.** State lives in AsyncStorage under `docket.state.v3`. The
  court starts with a seeded standing docket of four cases so it never looks empty.
* **One reducer.** `src/core/store.tsx` owns the whole court; the trial is a state
  machine in `src/core/trial.ts` (`idle → notified → plea → session → deliberation →
  voting → verdict → sentencing → done`).
* **The art direction is one file.** `src/core/theme.ts`: ink `#16111F`, paper
  `#F7F0E1`, three-pixel borders, hard offset shadows, red for guilty, green for
  innocent, gold for the court.

### Layout

```
src/
  app/            Expo Router routes — every file is a screen
    (tabs)/       Docket · Serve · Record · The Pal
    file.tsx      file a case
    case/[id].tsx the case file and the trial
    card/[id].tsx the verdict card
  components/     Avatar, icons, paper UI, ticker, sketch pad, stamp, confetti
  core/           store, trial, derive, theme, sound, haptics, film director
    data/         roster (10 friends), charges (30), quotes
scripts/          make-sounds.mjs, make-icons.mjs
build, run        export to ./dist and serve it
```

## Known limits

* **Audio on the web needs one tap** before it will make a sound (see above).
* **No notifications.** The court does not nag you; it waits for you.
* **Photos are optional.** The sketch pad works without any permissions, and the
  evidence step is skippable.
* The generated icons and the WAV files are checked in, but `scripts/make-icons.mjs`
  and `scripts/make-sounds.mjs` are what produced them if you want to change the look
  or the voice.

## Licence

Do what you want with it, but if you start a petty court with your actual friends,
please do not hold a grudge.
