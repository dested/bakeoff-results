# Petty Court

**Small crimes. Big justice.** Petty Court is a local-only Expo app where a group of fictional friends takes everyday grievances absurdly seriously. File over fries, chargers, shower ETAs, hoodies, skipped choruses and saved seats. The accused pleads, five friends vote in character, a tiny gavel delivers a theatrical verdict, and a fitting sentence stays on the docket until it is served.

There are nine simulated friends with original SVG faces, distinct personalities, long memories and grudges of their own. There is no account, server, advertising, public feed, streak, invitation wall or real legal advice.

## Open it on an iPhone with Expo Go

The project uses **Expo SDK 58**, TypeScript and Expo Router. All native packages are Expo Go-compatible; no development build is needed.

1. Install the current **Expo Go** app on the iPhone.
2. In this folder, run `npm ci`, then `npm start`.
3. Connect the phone and computer to the same network and scan the QR code with the iPhone camera. Choose **Open in Expo Go**.
4. If the local network/WSL address is not reachable, run `npx expo start --tunnel` instead and scan that QR code.

Sound and haptics are on initially; the speaker button changes sound. The camera and photo library can supply evidence. Verdict cards use native view capture and the system share sheet.

## Run the web export

```sh
./build
./run --port 3000
```

Open **http://127.0.0.1:3000/**. `build` installs the locked dependencies and exports the static web app to `dist`. `run` uses only Node’s built-in modules, binds to `127.0.0.1`, and keeps running until stopped. The exported app has no CDN, remote font, remote image or other runtime network dependency.

Browser stand-ins are complete flows, not disabled buttons: photo upload replaces camera capture, vibration is used where supported, drawing works with touch or a pointer, and verdicts become a downloadable **1080 × 1350 PNG** (or the browser’s native file share sheet when available).

## What to try first

1. **File a case** → Theo → Fries Theft → keep the damning sentence → summon him. His defence arrives automatically; summon the jury and turn the sound up for the verdict.
2. Accept **The Crisp Restoration Act**, check off its three doable terms, close the sentence and make the official receipt.
3. On the docket, answer **Maya’s shower-ETA charge** yourself, or take **jury duty** in Priya v. Zadie and cast the first vote.
4. Open **Sentences** and continue Alex’s outstanding reply-related sentence. Its **Chaos Bench appeal** starts with “New evidence has surfaced”; that one backfires. Other grounds can produce mercy or leave the sentence intact.
5. Open **Your record** and tap different faces to inspect personalities, grudges and case histories.
6. Try doodle or photo evidence during filing. The shield opens the kindness rules. Any active case also has a working **Opt out of this bit** action, with no verdict or penalty.

## The film

Open **http://127.0.0.1:3000/?film=1** in a fresh window. A 59-second director automatically drives the real app’s actual controls with visible touch feedback: filing → defence → jury comments → countdown → verdict → sentence acceptance → three served terms → official receipt. It does not require touches and includes procedural sound. Film mode uses a fresh in-memory docket and does not overwrite saved cases.

## How it stays kind

- Charges target acts, never identities, bodies or personal worth; abusive text is rejected at filing.
- Duplicate active complaints for the same tiny crime are blocked and juries are limited to five.
- There are no rankings, followers, public humiliation mechanics or automatic posts.
- Sentences are small, consent-based and include non-food alternatives. Opting out closes a case kindly.
- Everything is local to the device. Only the person holding it chooses when to export a card.

## Implementation notes

- `app/`: Expo Router screens for the docket, filing, trials, records, sentences, rules and share receipts.
- `src/data/court.ts`: cast, offences, defences, jury voices and sentences.
- `src/state/CourtState.tsx`: persistent case state, character-weighted deterministic votes, service, appeals and simulated filings.
- `src/components/`: original UI, SVG faces/icons, drawing, animation, poster and film director.
- `src/lib/audio.ts`: procedural Web Audio plus bundled Expo Audio playback; native haptics and browser vibration.
- `scripts/make_assets.py`: original procedural WAVs and PNG app artwork, using only Python’s standard library. Run it with `python3 scripts/make_assets.py` to regenerate the assets.
- Cases and sound preference persist with AsyncStorage/local storage.

## Verification and limitations

Strict TypeScript and Expo dependency checks pass. Web and iOS bundles export successfully. The complete film, direct record routes, jury duty, opt-out, acquittal archive, appeal, drawing, unkindness guard and real PNG download were exercised in Chromium at 430 × 932 with touch and device scale factor 2, without runtime errors.

The friends are deliberately scripted simulations, not network multiplayer or generative AI. Reminders are in-app rather than push notifications. Optional photo-proof thumbnails are session-only; sentence terms and case history persist. This Linux environment could compile the native app but could not physically verify iPhone camera, haptics or the native share sheet, so those platform integrations are implemented but not claimed as device-tested.
