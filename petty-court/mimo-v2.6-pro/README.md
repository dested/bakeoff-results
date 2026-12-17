# PETTY

**Court of Small Claims & Large Grudges**

A phone app where friends take each other to court over nothing. Somebody ate your fries. Somebody said "on my way" from the shower. Somebody has had your charger since March. You file a case, they plead, your friends are the jury, and there is a verdict and a ridiculous sentence.

No account. No server. No other people required. The courtroom is staffed by a fat grey tabby in a powdered wig (Judge Biscuit), a gavel named Gerald, and a court pigeon named Kevin.

---

## How to open it on a phone

```bash
./build                 # installs deps and exports the web build
./run --port 8000       # serves it at http://127.0.0.1:8000/
```

Open `http://127.0.0.1:8000/` in Chrome at phone size (430 × 932). It is a real Expo app (TypeScript + Expo Router), so you can also run it on a device:

```bash
npx expo start          # scan the QR with Expo Go
```

Everything is bundled locally. After `./build` there are no CDNs, no remote fonts, and no remote images — the sounds and typefaces live in the export.

### The film

`http://127.0.0.1:8000/?film=1` runs a sixty-second film by itself: one case goes from the crime to the sentence being served, with the taps showing and the sound on. Nobody has to touch anything. It is the real app driving itself, not slides.

> Chrome blocks autoplaying sound until a browser has been allowed to play media on the page. If you are recording the film, launch the browser with `--autoplay-policy=no-user-gesture-required` (or click once first). The film plays muted otherwise, and the visuals still carry it.

---

## What to try first

1. **File a case.** Tap **TAKE SOMEONE TO COURT** and get from grievance to courtroom in under thirty seconds. Pick a crime, draw the evidence with your finger (or attach a photo, or write one damning sentence), name the villain.
2. **Watch the trial.** The accused answers back in character. Five friends vote with commentary they cannot resist adding. Then tap **THE VERDICT** and hold the phone.
3. **Serve the sentence.** It is silly, it fits the crime, and Kevin the pigeon follows up. **APPEAL** if you dare — the appeal court is a cat with a wig and a mood, and it can backfire.
4. **Make the poster.** The verdict card is drawn in the app and exported as a PNG worth dropping in the group chat.
5. **The Record.** Your rap sheet, the court's note on your character, and everyone's grudges. This is the screen people show each other.
6. **The Charter.** Read it. Someone thought about how this could turn into bullying, and then designed it so it couldn't.

---

## Who is in here

Ten friends with faces, voices, and grudges of their own. They file cases against you, vote in character, hold it against you, and remember:

Priya "The Ferret" Kapoor · Marcus "Power Bank" Chen · Tessa Bloom · Ollie Grant · Nadia "Sleeper Agent" Petrov · Jake "The Snorer" Williams · Amara Osei · Felix "The Aux" Nakamura · Rosa "The Archivist" Delgado · Dev "Two Bites" Okonkwo

All faces are drawn in code as SVG. All sounds (gavel, drumroll, fanfare, sad trombone, stamp, pigeon-adjacent cheer) are synthesized in code and bundled as small WAVs. Nothing was downloaded.

---

## How it is kind

The app is built so it cannot become a bullying tool:

- The only people you can accuse are fictional. There is no real person on the other end to hurt.
- The crime catalogue is structurally about fries, chargers, "on my way", and group-chat etiquette — never about bodies, brains, families, or money.
- Sentences are small ridiculous errands, not humiliation.
- Anyone can pardon anyone at any time, in one tap.
- There is no streak that punishes you for not opening the app.
- The Charter screen says all of this out loud inside the product.

---

## What is unfinished

- **Native share.** The poster exports as a PNG on the web (Save the card / Send to the group). On a phone in Expo Go the share sheet gets the verdict text and the card on screen; the PNG export path is canvas-based and web-first.
- **Camera evidence.** Photo evidence uses the system photo picker, which is the stand-in on the web. There is no in-app camera capture.
- **Haptics on the web.** `expo-haptics` is native-only. On the web there is a visual stand-in: the whole app shell flinches when something would have buzzed.
- **More world.** The friends have voices, grudges, and catchphrases, but they do not yet file brand-new cases against you between sessions in a living way. The docket seeds two of their cases so the room never feels empty.
- **Case depth.** Sentences are matched to crimes and appeals can get worse, but there is no appeals court of more than one level, and no sentencing that changes based on repeat offences.
- **Expo Go limits.** Everything here runs in Expo Go (no custom native modules). `./build` and `./run` serve the web export, which is the primary target for the film.

---

## Layout

| Path | What it is |
|---|---|
| `app.json` | Expo settings |
| `app/` | Routes (Expo Router): docket, file a case, trial, sentence, record, charter |
| `components/` | Faces (SVG characters), gavel, confetti, verdict stamp, drawing pad, share card |
| `lib/` | World data, humour engine, store, audio engine, film director |
| `assets/audio/` | Twelve original synthesized sound effects |
| `build` | Installs and exports the web build |
| `run` | Serves the export (`./run --port <n>`) |

`npx expo lint` and `npx tsc --noEmit` should both be clean.
