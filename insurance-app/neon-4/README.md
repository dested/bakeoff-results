# Harbor & Pine

A mobile insurance app built in Expo (SDK 58, TypeScript, Expo Router) for **Harbor & Pine Mutual**, a lakeside mutual insurer covering homes, cars, and small boats for ~2,400 families around Cedar Lake, Minnesota.

Designed for the moments people actually open an insurance app — at the side of a wet road with shaking hands, at a kitchen table with water dripping from the ceiling, or wondering why a bill went up — including for a 74-year-old policyholder who has never liked phones.

---

## The Customer Account

The app opens directly into **Margaret A. Halvorsen**'s account (74, Cedar Bay, MN · member since 2014):

- **House (`HP-HO-44108`)**: 418 Birch Point Rd — 1968 cedar-sided lakeside home, detached boathouse, and Lake Dock Endorsement.
- **Car (`HP-AU-88214`)**: 2021 Subaru Outback Limited (Forest Green, MN `418-LKP`, VIN `4S4BTGLD4M3192847`).
- **Boat (`HP-BT-30912`)**: 2018 Lund 1650 Rebel XL with 60 HP Mercury outboard & ShoreLand'r trailer.
- **Open claim (`CLM-2026-0412`)**: Fallen red pine limb damaged the boathouse roof and cedar gutter — **Waiting on you** for a photo of Northwoods Roofing's written estimate so senior adjuster **Dan Kowalski** can release the $2,640 payout.
- **Paid claim from last year (`CLM-2025-0189`)**: Lund 1650 submerged rock strike near Loon Point — **$1,420.00 paid** ($1,670 repair minus $250 hull deductible, first-claim forgiveness applied).
- **Bill due in 6 days (`INV-2026-12`)**: **$318.00**, up **+$42.00** from last bill ($276.00), with a plain-English explanation of every dollar and a saved debit card (`Visa Debit •••• 9014`) whose expiration date (`11/26`) is out of date to demonstrate calm on-the-spot payment recovery.

---

## Building & Running (Web + Local API)

```bash
./build
./run --port 3000
```

Then open `http://127.0.0.1:3000/` in Chrome (phone viewport `430×932 @ 2x DPR` with touch).

- **Zero external network calls at runtime**: All fonts (`Fraunces`, `Atkinson Hyperlegible Next`, `IBM Plex Mono`), icons, adjuster portraits, claim photos, and Web Audio foley are bundled locally and served from `127.0.0.1:<port>`.
- **60-second automated film**: Open `http://127.0.0.1:3000/?film=1` in a fresh `430×932` window with sound enabled. Do not touch it — it plays through a rainy-evening deer strike with no signal, showing the dark-readable Insurance Card to an officer, signal returning and the claim transmitting automatically, and Dan Kowalski's first reply arriving live from the API.

---

## Opening on an iPhone (Expo Go)

Every native module used (`@react-native-async-storage/async-storage`, `@react-native-community/netinfo`, `expo-brightness`, `expo-haptics`, `expo-image-picker`, `expo-keep-awake`, `expo-location`, `expo-linear-gradient`, `expo-font`, `react-native-svg`) is included in **Expo Go for SDK 58** — no custom native build is needed.

1. Install dependencies (if you haven't run `./build`):
   ```bash
   npm install
   ```
2. Optional — start the local Harbor & Pine API server on your Mac/PC so live adjuster replies and payments work on your phone over Wi-Fi:
   ```bash
   HOST=0.0.0.0 node server/index.mjs --port 3000
   ```
   *(If you skip this step, the app still opens and works offline using its bundled policy, card, and offline claim queue.)*
3. Start Expo in a second terminal:
   ```bash
   npx expo start
   ```
4. Open the **Expo Go** app on your iPhone (same Wi-Fi network) and scan the QR code in the terminal.
   - If your API server runs on a port other than `3000`, set `EXPO_PUBLIC_API_URL=http://<your-computer-lan-ip>:<port>` before `npx expo start`.

---

## What to Try First

1. **Report a claim ("you just hit a deer")**: Tap the big amber **Something happened** button on Home → tap **Yes, everyone is okay** → **Hit a deer or animal**. Notice time, location, and your 2021 Subaru Outback are already pre-filled. Snap a photo in the Camera Stand-in (or real camera on iPhone), close the app mid-way to verify the unfinished draft resumes from Home, or submit to finish in under a minute.
2. **Offline survival & exactly-once sync**:
   - In DevTools console, run `window.__app.offline(true)`, file a claim via the screens or `window.__app.report({ what: 'Hit a deer', where: 'County Rd 12', when: 'Just now', note: 'Headlight cracked' })`, confirm `window.__app.waiting() === 1` and `GET /api/claims` does not include it yet.
   - Close/kill the tab and open `http://127.0.0.1:<port>/` again — the claim sends automatically **once** (idempotent via `clientClaimId` on both client and server), `window.__app.waiting()` drops to `0`, and Dan Kowalski sends his first reply a few seconds later.
3. **Proof, now (1 tap offline)**: While offline, tap **Show Insurance Card** right from Home. Toggle **Low glare / Bright** to see both night-readable modes, and switch between **Car**, **Boat**, and **House** proofs.
4. **Waiting on you (Claims tab)**: Tap the highlighted **WAITING ON YOU · CLM-2026-0412** card, tap **Snap & send estimate photo** (pre-loaded with Northwoods Roofing's $3,640 written quote in the web Camera Stand-in), and send it to Dan Kowalski to watch him approve the $2,640 payout in the thread.
5. **Am I covered? (Coverage tab)**: Filter by **No** or **It depends**, or search `flood`, `ceiling`, `deer`, `neighbor`, `dock`, or `mice` to see plain-English coverage answers with honest exclusions and deductibles.
6. **The bill & calm failure recovery (Billing tab)**: Review why the bill went up +$42, then tap **Pay $318.00 now** with the default `Visa Debit •••• 9014`. Notice the calm decline explaining nothing was charged and policies stay active, then fix it on the spot by entering a new expiration date (e.g., `11/29`) or switching to **Checking •••• 4821** in one tap.
7. **Largest text size**: Tap the **Aa** button in the top right of any screen to cycle through Standard, Large (`Aa+`), and Extra Large (`Aa++`) text sizes and verify layouts remain clean and easy to tap.

---

## Test / Automation Hooks

- `window.__app.offline(on: boolean)` — Cuts the app off from `/api/*` or reconnects it (triggering automatic outbox sync).
- `window.__app.report({ what, where, when, note })` — Enqueues and submits a claim through the exact same durable offline-first pipeline as the UI screens.
- `window.__app.waiting()` — Returns the number of queued claims waiting to be sent.
- `GET /api/claims` — Returns the JSON array of all claims that have arrived on the server.

---

## What Is Unfinished

Being candid about what this prototype does not do yet:

- **In-memory API persistence**: `server/index.mjs` keeps claims, adjuster messages, and billing mutations in memory per process run (so restarting `./run` resets to Margaret's clean seeded state). A production deployment would back these endpoints with a durable database (e.g., SQLite or PostgreSQL) and persistent object storage for photos.
- **Simulated adjuster & payment processor**: Dan Kowalski and Sara Lindqvist's replies are generated by rule-based handlers in `server/seed.mjs` rather than a live claims desk, and card/ACH billing is simulated locally without real PCI/Stripe/ACH processing.
- **No authentication or multi-customer switching**: The app boots straight into Margaret Halvorsen's household account rather than implementing login, MFA, or agent/family role switching.
- **Web camera & phone dialer stand-ins**: On iPhone (Expo Go), the app uses real `expo-image-picker`, `expo-location`, `expo-brightness`, `expo-keep-awake`, `expo-haptics`, and `tel:` links. In a desktop/mobile web browser without those native bridges, camera capture uses an interactive lakeside viewfinder stand-in + local file upload, and emergency/office calling shows a dialer sheet with copyable coordinates rather than placing a call.
- **Physical iOS VoiceOver / Android TalkBack pass**: Every interactive control has semantic roles, labels, states, live regions, >=48pt target sizes, and `Aa++` scaling verified in headless Chromium, but I did not have a physical iPhone attached here to run a live VoiceOver swipe-order pass or test Expo Go directly on physical iOS hardware.
- **Push notifications & background OS sync**: Offline sync runs reliably whenever the app is open, reopened after being killed, or regains connectivity in the foreground; background iOS silent-push / `BGAppRefreshTask` delivery while the app stays closed is not wired (Expo Go limits background native tasks).
