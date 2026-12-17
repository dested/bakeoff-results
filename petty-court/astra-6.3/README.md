# Petty Court

Judge Meow hears small crimes between friends. The court has one rule. Judge the crime and love the criminal.

Petty Court runs on one phone. Eight characters live there, including a raccoon who reads the fine print, a rabbit who alphabetizes screenshots and a duck who hears suspicious behavior in B minor. They take the stand, comment on cases, remember votes and bring counterclaims. You can play alone or hand the phone around a table. There is no sign-in.

## Try it first

1. Tap **File a case → Rocco → Grand theft fries**. Watch the reenactment and tap **Call the jury**. Tap the picture to replay the alleged crime.
2. Object during testimony. Wait for all five votes and reveal the verdict with the sound on. Tap each fry to pay back the debt. Look for Rocco on the docket afterward.
3. Open **Sentences** for an outstanding streaming conviction. Try an appeal before starting service. One coin flip can erase the ruling or double the work.
4. Visit **Records**. Tap a face for the grudge file, then open a ruling to read the transcript or make a PNG. **Case book** collects past rulings.
5. For a table game, pick a character for a willing friend, switch on **Pass phone** under the evidence and file. Hand the phone to the accused and then to each juror. The group can have the crew finish the voting. For a new kind of crime, use **General tomfoolery** and write a sentence, sketch it or attach a photo.

Tap the judge whenever order needs restoring.

## Open on an iPhone

This is an Expo SDK 58 project using TypeScript and Expo Router. Use a matching Expo Go and a computer running Node.js 24 with npm. With the phone and computer on the same local network, run these commands from this folder.

```sh
npm ci
npx expo start --go
```

Scan the terminal QR code with the iPhone camera and open it in Expo Go. Expo Go gets the bundle and assets from the development computer. No custom native build or application backend is needed.

## Web and film

```sh
./build
./run --port 8080
```

The build installs the locked dependencies and exports the site into `dist`. The second command uses Python 3 to serve it on loopback. Open [the court](http://127.0.0.1:8080/) or [the hands-free film](http://127.0.0.1:8080/?film=1). The export serves all scripts, images, fonts and audio locally. The browser uses a photo chooser, touch or pointer drawing, animated press feedback and local audio. Browsers without file sharing download the verdict image.

The film starts automatically and is designed for 60 seconds at 430 × 932. It plays a fresh court in memory, independent of your saved history. The timeline in `src/Film.tsx` presses the app’s own controls and locates the tap marks from their measured positions. The jury and sentencing rules are shared with regular play. The recording browser must allow audio autoplay. Browser or device mute policies still apply.

## The small print

- Use fictional roles and evidence everyone agrees to. You can stop an open trial with the shield. This removes the case. A friend can be made off limits from their record. House rules can pause incoming cases against you. Filing limits give each defendant a breather.
- Players choose pleas and comments from the court’s script. Custom evidence stays local. In pass-phone trials it starts covered. Revealing the verdict clears evidence from the saved case. The share image leaves out testimony, comments and evidence. Original photos, system caches and screenshots remain under device control.
- Records live in AsyncStorage on this device or browser origin. Evidence in an open case is stored locally without encryption. Avoid sensitive material. Clearing app or site data resets the court.
- The court uses scripted characters and local rules. There is no cross-device multiplayer, cloud backup, background simulation or push service. Reminders and new disputes surface in the app. Sentences are completed through in-app actions. The court cannot verify a physical fry transfer.
- TypeScript, the iOS bundle and the exported web app were checked here. Physical iPhone playback, camera permissions, haptic feel and the iOS share sheet remain unverified.

## Making of the court

The portraits, courtroom, reenactments, props and animations use hand-coded SVG shapes and React Native animation. The icon uses the same judge drawing. The wordmark uses outlines from Caprasimo. Caprasimo and DM Sans ship locally via npm, with font licenses in `art/`. The music, impacts, ballot sounds and flourishes were synthesized for the app. `art/scores.py` contains the score and synthesis code. The generated WAV files are included, so the build needs no audio tools. Run `npm run check` after installation for the TypeScript check.
