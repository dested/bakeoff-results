# PETTY COURT ⚖️

**Where friendship crimes go to trial.**

Somebody ate your fries. Somebody said "on my way" from the shower. Somebody has had your charger since March. You file a case, they plead, your friends are the jury, and there is a verdict.

### What it is

A courtroom for petty crimes between friends. No accounts, no server, no real people — just you vs. 8 chaotic friends (Maya, Jay, Priya, Omar, Zara, Leo, Sam, Kai) who file cases against you, vote in character, and remember everything.

Every case: **file → defense → jury deliberation → drumroll verdict → ridiculous sentence → served**.

### How to open it

**On your phone (Expo Go):**
```bash
npx expo start
# scan QR with Expo Go (iOS) or Expo Go / dev client (Android)
```

**On the web:**
```bash
./build   # installs deps + exports to dist/
./run --port 3000  # serves at http://127.0.0.1:3000/
```

### What to try first

1. **File a case** — tap **+ FILE** (or the yellow banner). Pick who did it, name the crime, show evidence (one-liner, photo, or finger doodle). 30 seconds.
2. **Be the defendant** — a case is already waiting for you ("The Charger Abduction"). Tap it → type your defense → watch the jury roast you.
3. **Hear the verdict** — drumroll, gavel, fanfare, haptics. Guilty hits different.
4. **Serve it** — tap *Mark as Served* or risk an *Appeal* (40% backfire — sentence doubled).
5. **Check your record** — **RECORD** top-right. Your rap sheet, active grudges, friend standings. This is the screen you show each other.
6. **Share** — on the verdict screen tap *Share* → copies a group-chat-ready verdict card.

### Film mode

`http://127.0.0.1:3000/?film=1` — autopilot, no touching. Goes from filing a new case through defense, jury, verdict, and sentence being served in ~60s, with taps shown and sound on.

### What is unfinished

- No persistence (refresh resets). Could add AsyncStorage.
- Sentences "served" is a button, not real-world verification — by design, it's silly.
- Camera on web shows placeholder image (native uses expo-image-picker).
- Sound is synthesized with WebAudio; on iOS may need first tap to unlock AudioContext.
- Expo Go — no custom native modules, everything is JS.

### Kindness

Petty Court blocks slurs/hate in the filing inputs, keeps sentences silly (boba, poems, socks-with-slides), and never punishes streaks. The judge throws out anything mean — the banner says so, the jury enforces it.
