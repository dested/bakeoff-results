# Tiny Claims

**The lowest court in the land.** A phone app where friends take each other to court over nothing.

Somebody ate your fries. Somebody said "on my way" from the shower. Somebody has had your charger since March. You file a case, they plead, your friends are the jury, the Honourable Judge Crumb (a pigeon in a wig) bangs the gavel, and Bailiff Mo (a snail: slow, but inevitable) makes sure the ridiculous sentence actually gets served.

It is a real Expo app (Expo SDK 58, TypeScript, Expo Router) and uses only modules that ship inside Expo Go.

## Open it

**In a browser (what `./build` and `./run` do):**

```bash
./build                # npm ci + expo export --platform web  ->  ./dist
./run --port 8080      # serves ./dist at http://127.0.0.1:8080/  (no internet needed)
```

Best at phone size (430 × 932). `http://127.0.0.1:8080/?film=1` plays a self-running film of about 52 seconds (it watches the clock and drops its last steps on a slow machine rather than run past 60): one case from the crime to the sentence being served, driven by a visible finger pressing the real buttons. The film asks the engine for a close trial, so the verdict comes down to the last sealed ballot.

To open the web build on a phone on the same network: `./run --port 8080 --host 0.0.0.0`, then visit `http://<this-computer's-address>:8080/`. It has a web manifest and icons, so "Add to Home Screen" gives it an icon and a full-screen window.

**On an iPhone, in Expo Go:**

```bash
npm install
npx expo start         # scan the QR code with the Camera app; it opens in Expo Go
```

(`npx expo start --tunnel` if the phone is not on the same network.)

## What to try first

1. **File a case.** The app opens straight on the line-up. Tap a suspect, tap a crime (or type your own and watch the court turn it into a formal charge: *Grand Theft Potato*, *Perjury in a Towel*, *Assault With a Single Letter*), add Exhibit A (a photo, a finger drawing, or one damning sentence) and hit **FILE IT**. About five taps.
2. **Watch the trial.** The accused answers back. Four jurors vote out loud and cannot resist commenting; the last three vote by sealed ballot. You can address the jury, and when you are the one in the dock you get one **OBJECTION!**
3. **Hear the verdict.** Lights down, the count, the sealed ballots opened one at a time over a drum roll, the gavel. Then the sentence is read out.
4. **Get it served.** Bailiff Mo chases the convict. Proof of service arrives; accept it (SERVED) or send it back once. Or pardon them.
5. **Wait about half a minute.** Somebody will sue *you*. Plead, sweat, get sentenced, then either serve it or **appeal**. Appeals show you the odds first, and they can backfire.
6. **Jury duty** turns up a little later: two friends in court, and your vote counts. They remember how you voted.
7. **Sue somebody who is actually at the table.** In the line-up, tap **A real person**, give them a name and a face, and accuse them. The app tells you to hand them the phone: they plead for themselves (and get one OBJECTION!), and the sentence is one they can serve on the spot. Real people can file too ("Who is filing?"), and anybody at the table who is not in the case gets a **sealed ballot** on the jury alongside the invented friends: the phone goes round, and the verdict show opens the real ballots last.
8. **Records** (bottom tab): everyone's rap sheet, with the court's diagnosis of them, their grudges and who has not forgiven them. This is the screen to show people. Yours is there too (set your name and face).
9. **Share**: any verdict or rap sheet becomes a picture made in the app.
10. **The shield button** on the home screen: the house rules. The clipboard button on a case: settle, pardon, strike from the record, or watch the verdict again.

## The friends

There is no server and no other people, so the phone comes with eight: Dev (The Fry Bandit), Bea (The Rules Lawyer), Marcus (On My Way), Priya (The Archivist), Ollie (The Borrower), Jo (Here For The Drama), Kenji (Aux Lord) and Wren (Never Forgets). They arrive with three weeks of history and standing grudges. They sue each other and you, vote in character (Bea is merciless about snacks, Marcus acquits anyone who was merely late, Ollie agrees with whoever spoke last, Wren votes on grudges), hold your votes against you, and say so in later trials. The home screen passes on what is "heard in the corridor" (who owes whom, who is not speaking to whom, who is about to sue you), and if you leave the app closed for a while, they will have been to court without you.

## Kind underneath

The rules are enforced by the app, not just written down (see *House rules* in the app):

- **Deeds, not people.** Free-typed crimes, evidence and names are screened. Anything about looks, bodies, identity, family, money or health, and any plain description of a person ("is lazy", "has a big nose"), is turned away at the door by the judge with a nudge to say what they *did*. "Broke my mug" is a crime; "is broke" is not a case.
- **The court writes the sentences.** A plaintiff cannot invent a punishment. All 40 sentences are small, silly, free and survivable in public.
- **Nobody is tried without their say.** The accused always pleads before the jury votes. A real person pleads with the phone in their own hand.
- **No pile-ons.** One open case per person at a time, and nobody sues you while you still owe a sentence.
- **The off switch.** The accused can strike any case from the record, no questions asked; it vanishes from every record and from the friends' memories. (One of the friends has already used it.) A real person added at the table can also remove themselves and every case that mentions them.
- **Settle or pardon at any time.** The court records it as a hug.
- **Served means over.** Proof can be sent back once; after that the court accepts it for you. Every rap sheet ends with a character witness: something genuinely good about that person, by order of the court.
- **No account, no server, no streaks, no ads.** Everything stays on the phone unless you share a picture yourself.

## How it is made

- **Art:** every face (8 friends × 8 moods, plus 6 looks for you), Judge Crumb, Bailiff Mo, the icons and the crime stickers are drawn in code with `react-native-svg` (`src/art`).
- **Sound:** all 28 sounds, including the theme tune, the drum roll and the sad trombone, are synthesised by `scripts/make-sounds.mjs` (plain Node, no samples) into `assets/sounds`. Web plays them through the Web Audio API; iOS/Android through `expo-audio`.
- **Words:** `src/content` (40 crimes with charges and statutes, 40 sentences, about 900 lines of in-character dialogue for the eight friends, plus the judge and the bailiff).
- **Engine:** `src/engine` (trial pacing, in-character voting, grudges and memory, sentences, appeals, the friends' own lawsuits, a watchdog that restarts any trial that stalls). State is saved with AsyncStorage and checked when it is loaded; if a screen ever falls over, the court "goes into recess" with a way back instead of a blank page.
- **Type:** Bowlby One, Nunito and Special Elite, bundled from the `@expo-google-fonts` packages (open-source fonts; the only art not made here).

### Stand-ins in a browser

- **Camera:** "Choose a photo" opens the browser's file picker (which offers the camera on phones), and "Send the court sketch artist" produces a drawn exhibit instead, so there is always a way forward.
- **Haptics:** every haptic is paired with something you can see: buttons sink, and heavy hits (gavel, stamp, verdict) shake the whole screen. `navigator.vibrate` is used where the browser has it.
- **Share sheet:** uses the Web Share API when the browser can share files; otherwise the picture is saved as a PNG download.
- **Sound** starts by itself when the browser allows autoplay; otherwise it starts on the first touch.

## Unfinished / honest notes

- **Never run on a real iPhone.** It was built and tested in Chrome at phone sizes (375×667, 390×844, 430×932) and the iOS bundle compiles (`npx expo export --platform ios`), and the code was reviewed line by line against the SDK 58 sources for things that only work in a browser, but nobody has held it. The parts most likely to need a tweak on a device: sound through `expo-audio` (about 46 small players are created at launch), spring timings, and keyboard avoidance on the text fields.
- **Tested by scripts, not by hands.** Three scripted QA passes in headless Chrome covered filing, trials, verdicts, appeals, proof, real people, records and the film at three phone sizes. The photo picker (camera or library), a real finger on the drawing pad, the on-screen keyboard and the system share sheet were not exercised.
- **Nobody has heard the sounds.** They are synthesised in code and were checked by spectrogram and level only. They are the right shape (a gavel is a crack with a woody tail; the theme has a bass line and a tune) but they have not had a human ear on the mix.
- **The friends only live while the app is open.** There are no push notifications: lawsuits, jury duty and the bailiff's nudges happen in the app, and when you come back after a while the court catches up ("While you were out").
- **Sentences run on the honour system.** Proof of service is a sentence you tap or type, not a photo. Real people at the table are their own witnesses.
- **Photos live where the picker leaves them.** On a phone a photo exhibit is kept by reference (the picker's cache), so a very old exhibit could go missing; in a browser photos are shrunk and stored with the rest of the court.
- **The kindness filter is a word-and-pattern list, not a mind** (`src/engine/kind.ts`; its test corpus is `node scripts/test-kind.mjs`, about 200 phrases). It knows "bought me an ugly sweater" from "is ugly" and "broke my mug" from "is broke", but it sometimes turns away an innocent crime and asks for a re-phrase, and a determined person could get an unkind line past it. The stronger protections are structural: court-written sentences, the accused's plea, the off switch.
- **One phone.** There is no multiplayer: real friends join by being handed the phone (to plead, to cast a sealed ballot, to serve). Friends on other phones cannot be on the jury.
- `?debug=1` (browser only) exposes `window.__tc` (`sueMe()`, `juryDuty()`, `pace(n)`) for testing without waiting; `/artboard` shows all the art.
