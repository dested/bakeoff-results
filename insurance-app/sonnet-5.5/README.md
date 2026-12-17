# Harbor & Pine — an insurance company in your pocket

A phone app for the customers of Harbor & Pine, a small mutual that insures homes, cars and boats for about 2,400 families around Lake Ansel.
Built with **Expo SDK 58**, TypeScript and **Expo Router**, using only modules that Expo Go includes. It runs on iPhone (Expo Go), Android and the web.

It is designed for the worst moments: the side of a road in the rain, a kitchen with water coming through the ceiling, a bill that went up. One of the people it has to work for is 74 and has never liked phones.

The sample customer is **Nora Whitlock** of Fenwick Landing, Minnesota: a house, a 2019 Subaru Outback and a 16-ft fishing boat, **Second Wind**. She has a burst-pipe claim that is waiting on her, a boat claim that was paid last year, and a bill due in six days that went up $27.25.

## Run it

```
./build                      # npm ci + expo export --platform web  (into ./dist)
./run --port 8080            # serves the export and the company's API on http://127.0.0.1:8080/
```

Open it in Chrome at phone size (430 × 932). `./run` has no dependencies and needs no internet. The same server plays the company, the adjusters included.

### On an iPhone (Expo Go)

```
npm install
./run --port 8080 &          # the company's API (any port; 8080 is what the app guesses)
npx expo start               # scan the QR code with the Camera app
```

The app looks for the API at `http://<your computer>:8080`. To point it somewhere else: `EXPO_PUBLIC_API_URL=http://192.168.1.20:9000 npx expo start`.
With no API reachable the app still opens, shows the card and the sample policy, and saves any claim on the phone until the API is reachable. That is the "no signal" case.

## What to try first

1. **The bad evening** (what the film shows): Settings → *Pretend there is no signal* (or `window.__app.offline(true)`). Tap **Something happened** → *Yes, everyone is safe* → *Hit a deer* → *Use where I am now* → Continue → take a photo (the web build has a stand-in camera) → Send. The screen says **Saved on your phone. It has not been sent yet.** and a bar stays at the top of every screen.
   Tap **Card** (one tap from anywhere): policy number, vehicle, VIN, plate and *IN FORCE* in large type on a dark card that is saved on the phone.
   Turn the signal back on: the claim sends itself, once; a message tells you. Within seconds **Priya Raman** (the adjuster) answers in the claim thread, and shows what she needs from you.
2. **Kill it mid-way**: do step 1, then reload (or close the tab and open a new one) before turning the signal on. The claim is still there (`window.__app.waiting()` is 1) and arrives exactly once, either when you call `offline(false)` or on its own a couple of seconds after the app reopens. `GET /api/claims` shows what has arrived.
3. **Am I covered?** (Coverage tab): type *deer*, *flood*, *burst pipe*, *outboard*. The lake rising into the basement is a plain **No**; the car, oddly, is covered for the same flood. Open a policy for "what you pay yourself", "not covered", "it depends".
4. **Where is my claim?** (Claims tab): the burst-pipe claim is *Waiting on you*: it is on the Home screen, the tab badge, the list and the top of the claim. Add the photo the adjuster asked for and watch Dale answer.
5. **The bill** (Bill tab): why it changed, line by line. Pay it: the first attempt on the Visa is **declined** (calmly, with the fix on the same screen: pay from checking, another card, try again). Card numbers ending `0002` always decline, `0119` is "insufficient".
6. **Big text**: Settings → Text size → *Largest* (on the web the app also follows the browser's own font-size setting). Try a screen reader, or just the keyboard.
7. **Draft**: start a claim, tap *Finish later*, reload. *You started a claim* is waiting on Home.

Settings → *Reset the demo* starts the sample customer over (`POST /api/_reset` does the same on the server).

## For testers: `window.__app`

| call | does |
|---|---|
| `__app.offline(on)` | cuts the app off from its API (`true`) or connects it again (`false`). The same switch is in Settings. A real network failure behaves the same way. The switch survives closing and reopening the app, like a real dead spot, and then lets go by itself 2.5 seconds after the app opens again (people reopen the app once they have signal). |
| `__app.report({ what, where, when, note })` | files a claim exactly as the screens do: saved on the phone first, then sent. Resolves once it is safely saved (and sent, if there is signal). |
| `__app.waiting()` | how many claims are still to be sent (a number, available immediately, even before the app has finished loading). |

`GET /api/claims` returns a top-level JSON array of the claims that have **arrived** (the two seeded claims are not in it). Sending is idempotent: every claim carries a key made on the phone (`clientId`), the server keeps one claim per key, and the phone keeps retrying until it hears back, so a lost reply or a killed app cannot make a duplicate.

Other endpoints: `GET /api/me`, `GET /api/me/claims/:id`, `POST /api/me/claims/:id/messages`, `POST /api/bill/pay`, `POST /api/payment-methods`, `POST /api/_reset`. See `docs/api.md`.

## The film

`/?film=1` plays a 60-second story by itself on the real app (nobody has to touch it): the signal drops, a deer, a claim saved with no signal, the card shown to an officer, the signal returns and the claim goes, the adjuster's first answer. A small ring shows each tap. Sound is synthesized in the browser (rain, soft taps, chimes), so it needs no audio files; browsers that block audio without a click will play it silently.

## How it is built

- `src/app` — screens (Expo Router): `(tabs)` Home, Card, Claims, Coverage, Bill; `claim/new` (the report flow), `claim/[id]` (progress and thread), `policy/[id]`, `pay`, `settings`.
- `src/lib/store.ts` — the phone's side of the story: the outbox, drafts, sync, `window.__app`. Each claim is written to storage (IndexedDB on the web, AsyncStorage on a phone) under its own key *before* any network attempt (a text-only copy also goes to localStorage as a seat belt), so two open tabs cannot overwrite each other's claims. They are sent one at a time with their idempotency key and removed only after the server answers; refused sends back off and show an honest "trouble reaching us" state. Photos are shrunk (1280 px JPEG) first.
- `src/lib/net.ts` — knows whether there is signal (a forced switch, failed requests, a probe) and tells everyone.
- `public/sw.js` — a small service worker (web only) keeps the app itself on the phone so it opens and shows the card with no signal. Network first, cache as fallback.
- `shared/seed.js` — the sample customer and all the plain-words policy text; used by the server and bundled as the app's built-in fallback.
- `server/` — zero-dependency Node server: static files, the API, and the adjusters (they answer in a few seconds, read your replies, and mark tasks done when you send what they asked for).
- Fonts (Fraunces and Atkinson Hyperlegible, designed for low vision) and all icons are bundled; nothing loads from the internet.

On the web, the camera, location and haptics have stand-ins that are never dead ends: a camera sheet that uses the real camera if the browser has one and otherwise takes a clearly-labelled sample photo; a stand-in location on the lake road; small sounds (and `navigator.vibrate`) instead of haptics.

## Unfinished, honestly

- Not tested on a physical iPhone in Expo Go: it bundles for iOS and every module used is in Expo Go, but I could only run the web build here.
- A claim is sent only while the app is open (a phone app in Expo Go cannot send in the background). The app says so.
- No sign-in, no real payments, push notifications or PDFs: the data is one sample customer and an in-memory server (restarting `./run` forgets claims).
- The sample photos are illustrations, not photographs.
- Spanish and other languages are not done; copy is plain English only.
- The adjuster is rule-based: she understands "tow", "drive", "rental", "deductible", "how long", photos, and thanks, and answers anything else politely.
