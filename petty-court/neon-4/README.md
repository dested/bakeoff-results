# So Sue Me — Court of Petty Claims

**So Sue Me** is a pocket-sized municipal courtroom where friends take each other to court over glorious nonsense: stealing the crispiest curly fry, texting *"on my way"* from the shower, holding a braided USB-C charger hostage since March, or skipping a road-trip anthem three seconds before the chorus.

Built with **Expo SDK 58**, **TypeScript**, and **Expo Router** using only native modules bundled in **Expo Go**, with 100% locally bundled fonts, custom SVG artwork, and 15 procedurally synthesized courtroom sound effects — zero runtime network calls, zero accounts, zero ads, and zero punishing streaks.

---

## Opening on an iPhone (Expo Go)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start Expo:
   ```bash
   npx expo start
   ```
3. Scan the QR code with your iPhone Camera to open directly in **Expo Go** (SDK 58).
   - Native iOS haptics (`expo-haptics`), local audio (`expo-audio`), device camera & photo library (`expo-image-picker`), and PNG Verdict Card sharing (`react-native-view-shot` + `expo-sharing`) work out of the box.

## Building & Running for Web

```bash
./build
./run --port 8080
```

Then open `http://127.0.0.1:8080/` in Chrome (best viewed at phone portrait size, `430×932`).

- **Autonomous 60-second film mode:** open `http://127.0.0.1:8080/?film=1` in a fresh `430×932` window — it launches hands-free with sound and visible touch taps, taking a real fry-theft case from filing and live crime-scene sketch through defense plea, 7-friend jury deliberation, the 10-second game-show verdict, the group-chat share card, Bailiff follow-up, `SENTENCE SERVED ✓`, and the updated Rap Sheet.

---

## What to Try First

1. **File a case in under 15 seconds:** Tap **FILE A PETTY CASE →** (or tap Marco's face), hit **⚡ MORE DRAMATIC** to escalate the legalese, switch Exhibit A to **✎ SKETCH** to draw the crime scene (or **📷 PHOTO** to try the **Crime Scene Cam**), and slam **FILE**.
2. **Answer Priya's summons against you:** On the Docket, tap the red **YOU'VE BEEN SERVED!** banner (*Felony Left-on-Read While Actively Posting Stories*), pick a plea, and defend yourself in front of the 7-friend jury.
3. **Break the 3–3 tie on Jury Duty:** Tap **Nadia v. Marco** (*Braided USB-C Charger Since March*) and cast the decisive swing vote with your own one-line jury roast.
4. **Watch the 10-second verdict & share the card:** After the drumroll and gavel drop, tap **SHARE VERDICT CARD** to switch between *Summons*, *The Petty Gazette* tabloid, and *Court TV*, and export a crisp PNG.
5. **Risk an Appeal with Chief Justice Biscuit** (and watch it either overturn, reduce, or **BACKFIRE** and upgrade the sentence!) — or flip through everyone's **Rap Sheets & Grudges** on the **RECORDS** tab.
6. **Test the kindness guardrails:** Tap **§ RULES** in the header to read *The Petty Charter*, try typing an actual insult while filing to watch the Bailiff stamp it **OUT OF ORDER — TOO REAL**, or tap **Call a Mutual Truce** on any open case.

---

## What Is Unfinished / Honest Limitations

- **Local-only friend group (no multiplayer sync yet):** Because there is no backend server, all trials run locally with a persistent cast of 9 illustrated friends (*Marco, Priya, Devon, Tessa, Kenji, Nadia, Sam, Cleo, and Bram*) who sue you, sue each other, vote in character, hold grudges, and remember past cases via local storage (`AsyncStorage`). Real-time multi-device multiplayer over a network is not built yet.
- **Browser hardware stand-ins:** On web, *Crime Scene Cam* provides device file upload plus an interactive forensic Polaroid reenactment viewfinder (with zoom, flash, and shutter audio) instead of a live WebRTC webcam feed; haptics fall back to tactile micro-pulse feedback and Web Audio foley where browser vibration isn't available.
- **Custom player avatar editor:** Your player profile uses a default illustrated portrait and `"You"` label so there is zero onboarding friction; customizing your own hairstyle/glasses or adding custom friend portraits is not yet implemented.
- **Audio synthesis:** All 15 sound effects are procedurally synthesized in Python rather than studio-recorded foley, so while crisp and punchy, a live voiceover announcer or custom user voice-note apologies remain future ideas.
