# Roo Court

**The lowest court in the land.** A phone app where friends take each other to court over nothing.
Somebody ate your fries. Somebody said "on my way" from the shower. Somebody has had your charger since March.
You file a case, they plead, your friends are the jury, and Judge Roo, a kangaroo in a barrister's wig who has
been on the bench for forty years and is very tired, hands down a verdict and a ridiculous sentence. Then the
court chases it until it's served.

Built with Expo SDK 58, TypeScript and Expo Router. It uses only modules that ship in Expo Go.

## Open it

| Where | How |
|---|---|
| Browser | `./build` then `./run --port 8080`, open `http://127.0.0.1:8080/` at phone size (it is designed for 430×932). |
| The film | `http://127.0.0.1:8080/?film=1`: the app plays one case by itself for about a minute, with sound, tapping with a visible finger. It starts with an empty record and saves nothing. Sound needs the browser to allow autoplay (Chrome with `--autoplay-policy=no-user-gesture-required`, or a site that already has permission). Otherwise Chrome keeps Web Audio silent until the first tap, and the film's sound comes in from then on. |
| iPhone / Android | `npm install`, then `npx expo start`, and scan the QR code with Expo Go (SDK 58). |

`./build` installs the dependencies (`npm ci`) and runs `expo export --platform web` into `dist/`. `./run` serves `dist/`
with a small dependency-free Node server that falls back to `index.html` for client routes. After the build, nothing
loads from the internet: the fonts, sounds and drawings are all bundled.

## What to try first

1. **Open it.** There's no sign-up and no tour. The first screen is the filing screen: *"Court is in session. Who wronged you?"*
2. **Sue Marisol for the fries.** Tap her, pick *Fry Larceny*, then draw the crime scene with your finger (or write one
   damning sentence, or use a photo), and hit **File it**. That takes about fifteen seconds.
3. **Watch the trial.** She pleads. The jury types, argues, brings up old cases, and settles old grudges. You get one rebuttal:
   the judge rules on it, she answers back, and now and then it changes a juror's mind. (Miss it, and you get a last word
   before the verdict.)
4. **Hear the verdict.** The jury's votes are sealed until then. The show runs like the last ten seconds of a game show:
   spotlights, the vote cards flip one at a time, a drumroll, the gavel, the stamp, confetti, a screen shake and haptics.
5. **Spin for the sentence.** It's always something that fits the crime and can be done in a day.
6. **Wait a minute.** She serves it and sends proof. Accept it and the case is stamped **SERVED**, or send it back once
   if it isn't good enough (she will grumble, and redo it). Then **Share the verdict** to make a 1080×1350 picture for the group chat.
7. **Leave it open.** About a minute after your first filing, a friend sues *you*. It's Bea, who has been waiting since
   you sat in her spot (she has a photo; she's had it printed). Plead, then serve your sentence, appeal, or beg for mercy
   (she thinks about it). Appeals are double or nothing, and they can backfire. Friends also sue each other, and you sit
   on those juries: the trial waits for your vote.
8. **Look at the Record.** Everyone's rap sheet: a mugshot, what they're known for ("Serial Snacker"), how they vote on a jury,
   who they have beef with and why, the judge's note, and the beef map of the whole group (tap a face to open their
   rap sheet). Any rap sheet can be turned into a picture for the group chat too. Tap your own mugshot to change your
   face, and put your name on the record.
9. **Come back later.** Time passes while the app is closed: grudges fade, sentences come due, friends file. The judge
   tells you what you missed ("While you were out, Bea sued you and Nana took Dev to court.").

## The world

Nine friends live in the app, each with a face, a voice, a signature crime and grudges of their own:
Dev ("on my way"), Marisol (just one fry), Tom (has your charger), Priya (one semester of law), Jules (chaos agent,
votes guilty nine times out of ten, in capitals), Nana (mom of the group, secretly keeping score), Kenji (watched ahead), Bea (keeps receipts),
and Biscuit, Nana's dog, an honorary juror who votes by sniffing the evidence and cannot be prosecuted.

Each juror's vote comes out of their harshness, their grudges against the plaintiff and the defendant, the strength
of the evidence, the defendant's plea, and the defendant's priors for the same kind of crime. Hypocrisy counts too: it's
hard to convict someone of your own signature crime. Verdicts, mercy and appeals move the grudges. The friends remember
old cases and bring them up: every conviction gets a name, so the next time it's "babe this is the second Charger
Incident all over again". Grudges fade a little every week.

Everything they say is written: about 1,250 lines of dialogue (each juror has their own guilty, not-guilty, grudge,
memory and banter lines; every friend has their own pleas, excuses and reactions; Judge Roo has his own banks) and 64
sentences, each tied to the kind of crime it punishes. Once the scripted cases against you run out, new ones are put
together from who holds a grudge against you and what you keep getting convicted of.

## Kind underneath

- **The petty check.** Everything anyone types (charges, evidence, pleas, proof captions) is refused if it goes after
  bodies, looks, family, money, identity, relationships or mental health, wishes anyone dead or hurt, attacks what
  someone is worth ("useless", "a burden"), or says you hate a friend by name. A dead phone, a dead group chat and
  "ruined my life" are still fine. The judge turns it down with a joke instead of a lecture. Rebuttals and jury
  comments are picked from lines the court wrote, so they can't be cruel.
- **Sentences come from a list.** The court wrote every sentence itself. Nothing costs more than a large fries, nothing is
  posted publicly, and all of it can be done in a day.
- **Recess.** Anyone in a case (jurors too) can end it at any time, with no reason needed. Everything stops mid-sentence:
  the jury is sent home and its votes are shredded. It leaves no record, and nobody is told who called it.
- **No pile-ons.** After three convictions in a week, nobody can take that person to court until the week is out, and
  the friends stop suing you after a rough day. You can only have one open case against the same person.
- **Mercy.** Plaintiffs can let people off, and convicts can beg. Nana always says yes.
- **No moving goalposts.** You can send a friend's proof back once. After that the court counts it as served.
- **Nobody is chased forever.** Reminders about an overdue sentence get further apart each time, and after a day the
  plaintiff drops it (and brings it up at birthdays instead).
- There are no streaks, no ads and no invites, and nothing punishes you for not opening the app.

The rules are on the shield icon on the docket ("The Constitution").

## Stand-ins on the web

- **Haptics:** phones with `navigator.vibrate` buzz. Everywhere else the whole app physically shakes on heavy moments,
  so the gavel still lands.
- **Camera:** the browser offers *Upload a photo*, plus the court's **evidence locker** of drawn crime-scene photos
  (an empty fries carton with one sad fry, a phone at 1%, a phone saying "on my way!" on a wet shower shelf…).
- **Share:** uses the Web Share API with the image file where it exists, and otherwise downloads the PNG.

## Made here

All of the drawings are code (react-native-svg): the nine friends with six moods each, the customisable face for you,
Judge Roo, the crime icons, the evidence-locker photos and the app icon. All of the sounds are synthesised by
`scripts/gen-sfx.mjs` (a small synth written for this, with no samples). The typefaces are open-licence Google Fonts
(Alfa Slab One, Bricolage Grotesque, Special Elite, Permanent Marker), bundled through `@expo-google-fonts`.

## Unfinished / honest notes

- There's no server, so the group is simulated. Real friends can't sue each other across phones yet, and sharing sends a picture, not a case.
- The clock is sped up so there's something to do in one sitting: sentences say "due within 24 hours", but the friends
  serve theirs within a couple of minutes. On the first day someone sues you every few minutes while the app is open.
  After that the group calms down to a few summonses and a few jury duties a day, and after three convictions in a
  week they leave you alone until Monday. A real multiplayer version would run on real time. Everything is saved on
  the device, and timers catch up when you come back.
- The petty check is a word-and-pattern filter. It catches the obvious things, and a determined person can still get around it.
  Drawings and photos aren't checked at all. With real friends on a server, that would need reporting and a way to take a case down.
- Local push notifications for overdue sentences aren't wired up. The nagging happens in the app (toasts and messages in the case).
- I checked the web build in headless Chromium at 430×932 (and 375×667), with scripted runs through filing, pleading,
  the verdict, the wheel, proof, appeals, jury duty, recess and the petty check. I had no phone here: the iOS bundle
  builds (`expo export --platform ios`) and uses only Expo Go modules, but it has not been run on a real iPhone.
  Native-only paths (expo-audio, expo-haptics, the camera, the share sheet) are the least tested.
- Two separate scripted passes played it as a first-time player (at 430×932 and 375×667) and reported about forty rough
  edges between them, including a petty check that let "I hope she dies" through and a recess that didn't stop the jury.
  I fixed most of them. Still open: Judge Roo's speech bubble grows by a line when he refuses something, nudging the
  screen down. Jurors say how they voted in the chat, so the "sealed" tally is only a surprise in its order. Some lines repeat within a
  dozen cases. A grudge reason written while you were still called "You" keeps that name after you rename yourself.
- The film is the real app on a fixed random seed with faster timers, driven by a script that taps the same buttons a
  person would. It is not a pre-made video.
