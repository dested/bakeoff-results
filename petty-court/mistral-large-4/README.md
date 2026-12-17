# ⚖️ PETTY COURT

A court for petty crimes, run by your friends. Somebody ate your fries. Somebody said
"on my way" from the shower. Somebody has had your charger since March. You file a case,
they plead, your friends are the jury, and there is a verdict and a ridiculous sentence
that gets served — with follow-ups — until it's done.

No account, no tour, no server, no ads, no streaks. Everything lives on the phone.

## Run it

```bash
./build                 # installs deps and exports the web build into ./dist
./run --port 8080       # serves it at http://127.0.0.1:8080/ (keeps running)
```

Open `http://127.0.0.1:8080/` in Chrome at phone size (430×932). Add `?film=1` for the
60-second self-playing film (starts by itself, sound on).

## Open it on a phone (Expo Go)

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go on an iPhone (iOS) or Android. Everything works in Expo
Go: camera evidence, haptics, sounds, the share sheet. On the web, the camera has a
stand-in (a getUserMedia view, with "from files" as fallback) and haptics fall back to
`navigator.vibrate`; the verdict picture is saved as a PNG download.

## What to try first

1. **File a case in under 30 seconds** — tap "File a case", pick the accused, pick a
   charge (or write your own), add evidence: a photo, a finger drawing, or one damning
   sentence (there's a ✦ button that dictates one for you). File it.
2. **Watch the trial** — the accused answers back, five friends vote in character with
   comments, then a 3-2-1 game-show countdown with drumroll, shake, flash, haptics and
   sound, then the verdict stamp and the sentence.
3. **Serve the sentence** — mark it served; a friend follows up and you confirm it's
   really done. If you're the defendant and guilty, you can **appeal** — appeals can
   backfire and double the sentence.
4. **The Record** — everyone's crimes, grudges and "what the record says about them".
   This is the screen people show each other.
5. **Share the verdict** — a picture made in the app, saved as a PNG (download on web,
   share sheet on a phone) — post it in the group chat.
6. **Close and reopen the app** — your friends have been busy. Cases filed while you
   were away are waiting, and grudges are remembered.

## The world

Ten friends with faces (drawn in code as SVG), personalities, pleas, jury comments and
grievances of their own: Maya (charger since March), Theo (fries), Jules ("on my way"),
Priya, Sam ("brb" since 2019), Noor (the hoodie), Rafa (the bill), Ivy (2am voice
notes), Oskar ("actually"), Lena (the archivist who remembers everything). They file
cases against you, sit on juries, hold grudges, and the record keeps score. Fines are
paid in 🍟 fries.

## Kind underneath

- Charges and evidence are screened: anything that reads as mean or bullying is stopped
  before filing with a gentle "keep it petty" note.
- Any case can be **burned** (deleted) — friends forgive, the court forgets.
- Friends never pile on: at most one open case against you at a time, and incoming
  cases only come from a fixed set of petty, pre-written grievances — never generated
  from free text about real people.
- No streaks, no punishments, no ads, no "invite 5 friends".

## Tech

Real Expo app (SDK 58), TypeScript, Expo Router, static web export (`web.output:
"static"`). Only modules that ship inside Expo Go: `expo-router`, `expo-av`,
`expo-haptics`, `expo-image-picker`, `expo-file-system` (legacy, for the share sheet),
`expo-sharing`, `expo-font`, `@react-native-async-storage/async-storage`,
`react-native-svg`, plus bundled `@fontsource` fonts (Lilita One + Space Grotesk — no
remote fonts at runtime). All sound is synthesized in code: Web Audio on web, generated
WAVs (`scripts/gen_sfx.py`) played with `expo-av` on native. All art (icon, splash,
avatars, stamps, the verdict card) is drawn in code — ImageMagick for the icon,
react-native-svg for everything in-app. The verdict picture is captured with
`html-to-image` on web (bundled at build time) and `react-native-view-shot` on native.

State is persisted in AsyncStorage. The "friends" are simulated locally: on every open,
cases filed "while you were away" may appear, and past verdicts feed grudges, jury
selection and comments.

## The film

`http://127.0.0.1:<port>/?film=1` plays a ~55s scripted run of the real app with visible
taps and sound: file "Grand theft fries" against Theo → trial → jury → countdown →
GUILTY → sentence served and confirmed → verdict picture saved → the record. (In film
mode the jury is rigged to convict so the full arc always shows.)

## Unfinished / honest notes

- On web, the camera stand-in needs a real browser permission prompt; if denied, it
  falls back to "from files" — never a dead end.
- The share sheet (expo-sharing) only exists on native; on web it's a PNG download.
- Appeal re-trials reuse the same jury pool; backfire chance is 45%.
- Simulated friends don't send push notifications (no server by design) — they act when
  you open the app.
