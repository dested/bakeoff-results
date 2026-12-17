# Petty Court

A phone-sized courthouse for the petty crimes friends commit against each other.

File a charge against a friend. A jury of five invented personalities votes in
character. The Bench sentences. You serve the sentence. Everyone makes up.

It is a fiction, on purpose. The crew is imaginary, the charges are small, and
every sentence is restorative and slightly absurd. Nothing here is meant to
humiliate anybody.

## Run it

```bash
./build            # installs deps (first run) and exports the web build to ./dist
./run --port 8080  # serves ./dist at http://127.0.0.1:8080/
```

`./build` needs internet the first time (it runs `npm install`). After that the
export is fully self-contained — no CDN, no remote fonts, no network calls at
runtime. `./run` works offline off the built `./dist`.

### The film

Open `http://127.0.0.1:8080/?film=1` and the app runs a ~60 second self-driving
film: a ghost finger files a charge, pleads, deliberates a verdict, serves the
sentence and shares the clipping, with sound. It taps the real UI, so it is the
app, not a video.

## The screens

- **Docket** — your record, incoming charges, the grudge ledger, and the Bench's
  rumour mill.
- **File (Form PC-1)** — who did it, what they did, the proof. Proof is a
  reconstructed *evidence booth*, a finger drawing, or one damning sentence.
- **Trial** — charge sheet, plea, five jurors voting one by one, a drumroll, a
  stamp slam, then the sentence as a checklist you actually serve.
- **The Book** — filed / won / lost / served, the grudges on the record, and the
  case history.
- **Crew** — the ten friends, their juror styles and biases, and the things they
  hold against you.
- **Ground Rules** — posted by the door of Room 4B.

## Ground rules (the kindliness contract)

- The Bench hears what people **did** — never how they look, their body, their
  family, or anything they cannot change. Those charges are struck on entry.
- Sentences are silly and restorative: return the charger, write the note, buy
  the round.
- You can always stop: drop, make up, forgive. Grudges clear.
- No streaks, no ads, no "invite five friends to continue". This is a
  courthouse, not a casino.

## Honest limitations

- **Photo evidence** is a *reconstructed* booth (code-drawn scenes), not a real
  camera. "Petty Court reconstructs. It does not surveil." The camera plugin is
  declared but never invoked, so no permission is ever requested.
- **Saving the verdict picture** works in the web build (canvas → PNG / Web
  Share). On a native build the clipping is shared as words via the share sheet;
  a rendered PNG there would need a rasteriser that Expo Go does not bundle.
- **Drawing** is finger-drawn vector strokes. The film drives taps, not the
  drawing pad, because synthetic pointer drags do not reach React Native's
  PanResponder on web.

## Tech

Expo SDK 58 · Expo Router · react-native-web · react-native-svg · Web Audio
(decode bundled WAVs; autoplay-safe) · expo-audio + expo-haptics on native ·
AsyncStorage for the docket. All sound is generated locally by
`scripts/make-sounds.js` into `assets/sounds/*.wav`.