# Misdemeanor.

**Court of Petty Crimes.** A pocket-sized courtroom for the crimes that actually ruin friendships: the stolen fry, the unreturned charger, the group-chat spoiler, the aux cord power grab.

Built with Expo SDK 58 / React Native Web, exported as a static site that runs entirely offline.

---

## Quick start

```bash
./build              # export the offline web build into dist/ (installs deps if needed)
./run --port 4173    # serve dist/ at http://127.0.0.1:4173/
```

`run` builds first if `dist/` is missing, and accepts `--port <n>`, `--port=<n>`, or `PORT=<n>` (defaults to 4173). It serves a single-page app with history fallback, so deep links such as `/case/case-0416` and `/record/sofia` work on refresh.

For development with hot reload:

```bash
npm start            # Expo dev server (or: npm run web)
npm run typecheck    # tsc --noEmit
```

No network is needed at runtime: fonts, sounds, and doodle art are all bundled into `dist/`.

### The 60-second film

Open **`http://127.0.0.1:4173/?film=1`**.

The app drives itself for just under a minute with sound on, a progress hairline at the top, and a touch indicator showing every tap. It files a fresh fry-theft case against Marcus (complete with a hand-drawn exhibit), watches Judge Pigeon's verdict, shares the poster, pleads guilty in Sofia's aux-cord case, loses an appeal, serves every sentence task, and ends on the Grudge Board and Sofia's rap sheet. A replay card appears at the end. `?film=1` never reads or writes saved data.

---

## How to play

- **Docket** — your open cases, the live incoming queue, and a feed of what the court has been up to. Tap **File a charge** to start a case, or open any docket card to work it.
- **File** — pick the accused, pick the crime (out of 19 petty offenses across 6 categories), add your side of the story, and attach evidence. Evidence can be a photo or a hand-drawn doodle (five ink colors, three brush sizes, undo, clear). You can also jump straight to a friend's rap sheet and hit **File against** to prefill the accused.
- **Case** — every case moves through a clear docket status: `filed → plea → voting → verdict → sentencing → serving → closed`. You can plead guilty or not guilty (with a statement). As a juror on someone else's case you rank the options, leave a one-line comment (with quick chips), and submit. Once the fifth vote lands, the verdict show takes over.
- **The verdict** — Judge Pigeon reads the result over a drumroll countdown with sound, haptics, confetti or a sad trombone. The verdict poster can be saved as a PNG or copied as a share blurb.
- **Sentences** — community-service style tasks written by the court (e.g. *The Fry Bandit Accord*, *Aux Privileges Suspended*). Tap each task to serve it.
- **Appeals** — after sentencing, the loser may appeal on one of four grounds. Grounds are weighed by the court's doctrine: some are allowed and strike a task, some are refused and add an "appeal tax" task, and costs can be awarded. The ruling is explained in plain language.
- **The Record** — your stats, the Grudge Board (who is stewing and why), recently closed cases, the judge's read on your character, and a two-step **Reset demo**. Tap any friend to open their rap sheet: bio, feud arrows, priors, who is mad at them, and a shortcut to sue them.
- **Sound** — a speaker toggle sits in the Docket and Record headers; sound effects and the looping courtroom groove can be muted at any time. In film mode the film unlocks audio itself and runs unmuted.

All progress is stored locally on the device (`AsyncStorage` / `localStorage`); there are no accounts and no servers.

### Deterministic seeds

The demo starts with a consistent, hand-checked docket (state version 1):

| Case | Parties | Matter | Starts as |
| --- | --- | --- | --- |
| 0414 | You v. Marcus Bell | The Charger | Serving, 1 of 3 tasks done |
| 0415 | Maya Chen v. Priya Nair | The Voice Note | Voting (5 jurors) |
| 0416 | Sofia Reyes v. You | The Aux Cord | Awaiting your plea |
| 0417 | You v. whoever | Your new charge | Created when you file |

Useful checks: in **0416**, a guilty plea yields a 3–2 guilty verdict and *Aux Privileges Suspended* (3 tasks); appealing on **"I was hungry"** or **"the sentence is excessive"** is refused and adds an appeal-tax task (4 tasks total), while **"I was framed"** / **"you never showed the evidence"** are allowed. In **0417** against Marcus for **The Fry**, a not-guilty plea produces a 3–2 guilty verdict and *The Fry Bandit Accord* (3 tasks). Friend-vs-friend sentences auto-serve every few seconds, and the incoming queue keeps feeding new cases while you play.

---

## What's inside

- **The whole courtroom** — you and eight friends (Maya, Marcus, Priya, Theo, Jonah, Sofia, Danny, and Bea, who doubles as your bailiff), each with a generated SVG portrait, bio, quote, tells, priors, and grudge links. Judge Pigeon presides and nudges you when it is your move.
- **19 petty crimes** with custom icons, categories, weights, and seeded verdict patterns. Cases are deterministic per case number, and special pleadings/votes can be written per friend.
- **A real little engine** (`src/lib/engine.ts`) — pure functions drive phase transitions, jury selection, weighted votes, verdict thresholds, sentence generation, appeal doctrine, grudge heat, and auto-serving friends' tasks. The store is a thin reducer + persistence layer.
- **Judgment-day presentation** — Fraunces / DM Sans / IBM Plex Mono type system, warm paper-and-ink palette with tomato and butter accents, custom seal, stamps, meter pills, and a responsive phone-first layout.
- **Synthesized sound design** — gavel, stamp, drumroll, fanfare, sad trombone, served bell, message pop, ticking, whooshes, and a looping courtroom groove, all generated offline by `scripts/make_sounds.py`.
- **Shareable verdict** — a rendered poster element captured with `react-native-view-shot` (PNG download or copy blurb), styled to look like a tabloid front page.
- **Safer by design** — the "crimes" are deliberately petty and goofy, and the judge's read on you stays playful rather than insulting. No free-text is ever sent anywhere; comments are local and quick-chip guided.

### Project map

```
app.json / package.json      Expo config + dependencies
build / run                  export + offline static server scripts
scripts/serve.mjs            zero-dependency SPA server (correct MIME, path-guarded, cache headers)
scripts/make_sounds.py       WAV synthesizer for assets/sfx
assets/                      icon, adaptive icon, splash, favicon, sfx/*.wav
src/app/
  _layout.tsx                fonts, providers, splash, film mount
  (tabs)/_layout.tsx         bottom dock: Docket / File / Record
  (tabs)/index.tsx           Docket
  (tabs)/record.tsx          The Record + grudge board + reset
  file.tsx                   File a charge (?accused= prefill)
  case/[id].tsx              Case room: plea, jury ballot, verdict, sentence, appeal
  record/[id].tsx            Friend rap sheet
src/components/              UI kit, avatars, icons, brand marks, EvidencePad, VerdictShow,
                             VerdictPoster, AppealModal, Dock, Screen, FilmDirector
src/lib/                     cast + crimes, types, engine, avatars, sfx, haptics, film helpers
src/state/store.tsx          AsyncStorage-backed reducer store
```

### Testing hooks

Interactive elements expose stable `testID` / `data-testid` attributes (`file-accused-<id>`, `file-crime-<id>`, `doodle-pad`, `doodle-add`, `plea-guilty`, `verdict-cta`, `appeal-ground-<id>`, `serve-task-<n>`, `grudge-row-<id>`, `record-entry-<id>`, …), which the film driver uses and which make scripted browser checks straightforward.

`?film=1` is the built-in end-to-end demo; its engine speed scale (0.22) is fixed in `src/lib/film.ts`.

---

## Notes

- Designed at a 430×932 phone viewport; the layout centers on larger screens and exposes the same flows on native via Expo.
- Photos attached as evidence are read locally as data URIs; nothing is uploaded.
- `lab commit`, `lab post`, and `lab turnin` are the submission helpers for this environment and are not needed to run the app.
