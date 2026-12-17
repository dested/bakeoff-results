# Harbor & Pine

The phone app for Harbor & Pine Mutual, a small insurer for about 2,400 families around Tamarack Lake. It covers their houses, cars and boats. People don't open an insurance app for fun. They open it at the side of the road in the rain, or at the kitchen table with a bill that went up. The app is built for those moments, and for the customer who is 74 and has never liked phones.

It's a real Expo app: the current Expo SDK (58), TypeScript and Expo Router, using only modules that Expo Go includes. `./build` exports it for the web. `./run --port <n>` serves that export together with a small API (`server/index.mjs`, plain Node with no dependencies) that plays the company and its adjusters.

The customer is made up: **June Halvorsen**, 41 Heron Point Road, Pine Landing. She has a 2018 Subaru Outback, the house (with a dock), and a 16-ft Lund fishing boat that's in winter storage. One claim is being worked on: her water heater burst, and adjuster Dale is waiting for one photo from her. One claim was paid last year (a pine limb through the porch roof). Her bill of $346.15 is due in six days. It's $21.75 more than last month, and the app explains why.

## Try it

```
./build                 # npm ci + expo export for the web, into ./dist
./run --port 8080       # serves http://127.0.0.1:8080/ and the API
```

Open `http://127.0.0.1:8080/` at phone size (430×932, touch). `http://127.0.0.1:8080/?film=1` plays the 60-second film by itself.

**What to try first:**

1. **"You just hit a deer."** Tap the big orange **Something happened** button and answer the questions: everyone safe → My car → Hit a deer → photos (or skip) → can it be driven → anyone else → where/when (already filled in) → **Send**. That's 9 taps without photos. It can be left half done ("Finish later"), and Home offers to continue it. To see it with no signal, first run `__app.offline(true)` in the console. The claim is kept on the phone, and the screen tells you so. Close the tab, open it again, then run `__app.offline(false)`: the claim sends itself, once, and a few seconds later the adjuster writes back.
2. **The card.** From the home screen it's one tap: **Insurance card**. Big type, a bright card made for an officer's flashlight, and it works with no signal.
3. **"Dale is waiting on you."** The amber card on the home screen. **Take the photo now** goes straight to the camera. Once the photo is sent, the request clears and Dale approves the estimate in the thread a few seconds later.
4. **Am I covered?** The **Cover** tab. Type "flood" or "deer". The honest answers ("No", "It depends") are just as easy to see as "Yes". The things people usually find out the hard way are listed up front.
5. **The bill.** **Bill** tab: what's due, when, and why it went up. Pay it. The first attempt with the Visa card is declined on purpose, so you can see a payment fail calmly and get fixed on the spot.
6. **Settings** (top right of Home): text size up to 2× and light/dark/auto. The whole app reflows. Nothing is cut off or overlaps.

## For the testers: `window.__app`

| Call | What it does |
|---|---|
| `__app.offline(true / false)` | Cuts the app off from its API, or connects it again. This works like the phone's own signal, so it **stays cut off if the app is closed and reopened**. Call `offline(false)` to bring the signal back. |
| `__app.report({ what, where, when, note })` | Files a claim the same way the screens do: it's saved on the phone first, then sent. Returns a promise of `{ id, kept, waiting }`. |
| `__app.waiting()` | How many claims are still to be sent (a number, returned immediately). |
| `__app.state()` | A look at the outbox, connection and drafts, for debugging. |

`GET /api/claims` lists every claim that has arrived (from any browser), oldest first, with `what`, `where`, `when`, `note`, `clientId` and `receivedAt`.

**Exactly once:** every claim gets an id on the phone at the moment it's saved. The phone sends it until the server confirms it, and the server ignores an id it already has. So a claim arrives once, even if the app is killed between sending and hearing back. Saving is synchronous on the web (localStorage) and awaited on a phone (AsyncStorage) before the screen says "Saved on this phone".

If the app is open in two tabs, their waiting lists are merged, never overwritten. Each tab keeps everything either tab has, except what the company has already confirmed, so closing one tab can't lose the other tab's claim. Photos are cleared from the phone once the company has confirmed it has them. If the phone's storage is ever full, the claim screen says so plainly.

## On an iPhone (Expo Go)

```
npm install
./run --port 8080                       # the API, on your computer
EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-IP>:8080 npx expo start
```

Scan the QR code with the iPhone camera to open it in Expo Go. If `EXPO_PUBLIC_API_URL` isn't set, the app tries port 8080 on the computer running the dev server. Without the API it still opens and works from its built-in copy of June's policies (card, cover, bill), and claims wait on the phone for the API.

On a phone the app uses the real camera (`expo-image-picker`), GPS (`expo-location`), haptics (`expo-haptics`), and turns the screen to full brightness while the card is open (`expo-brightness`, `expo-keep-awake`).

## What stands in for what in a browser

- **Camera:** if the browser has a webcam, it's used. If it doesn't, a drawn stand-in viewfinder appears (marked "stand-in view") so taking photos never dead-ends. "Choose from files" works too.
- **GPS:** a browser here has no GPS (and the server has no internet for street names), so "where" is filled in with a stand-in position on Shore Road. The screen labels it as a stand-in. On a phone it uses GPS and a small map of the lake roads kept inside the app, so it works with no signal.
- **Haptics:** short sounds (and `navigator.vibrate` where the browser supports it), made with Web Audio. They can be turned off in Settings.
- **Push notifications:** an in-app banner, with a sound, when a claim goes out or an adjuster writes.
- **Offline app shell:** a small service worker keeps the app itself, so it opens with no network. API data is cached by the app.

## The film (`?film=1`)

It's the real app, driven by a script (`src/film/FilmLayer.tsx`) that taps the same buttons a person would, with a visible fingertip. Every screen, sound and message comes from the app and the API. There are no captions or slides.

**The story:** it's evening on the lake road, with no signal. June reports hitting a deer: everyone's safe, then car, hit an animal, two photos, it can still be driven, nobody else involved, and where/when are already filled in. The claim is kept on the phone. She shows the officer her card. When the signal comes back, the claim sends itself. Teresa, the adjuster, answers in the thread. June says thank you, Teresa replies, and the film ends on a calm home screen.

In film mode:

- storage starts clean, and it uses its own household on the server, so it doesn't mix with other sessions;
- the app's clock is moved to the evening (8:46 PM, unless it's already evening), and the server dates the film's claim and messages the same way, because the story happens at night;
- the theme is dark, as a phone usually is at night;
- the adjuster answers in about 3 seconds instead of 8, and the app checks for messages more often;
- the script waits for real events (the claim being confirmed, the adjuster's message), and leaves out the "thank you" exchange if the machine is slow and time is short;
- a quiet rain sound plays under the app's own sounds. It's generated in the browser, not loaded from a file.

If the browser blocks sound without a tap, the film still plays silently.

## How it's built

```
src/app/            screens (Expo Router): Home, Claims, Cover, Bill tabs; report, card, claim/[id], pay, camera, policy/[id], settings
src/lib/outbox.ts   the outbox: claims and messages wait on the phone until confirmed, then retry with backoff
src/lib/net.ts      connection: phone network + whether the API answers + the offline() switch
src/lib/sync.ts     keeps the phone's copy of policies, bill and claims fresh; notices new adjuster messages
src/lib/storage.ts  survives the app being killed (localStorage on the web, AsyncStorage on a phone)
src/data/seed.ts    the customer, policies in plain words, claims, bill. Shared by the app and the API.
server/index.mjs    serves ./dist and the API; one in-memory "household" per browser
```

The look is warm paper, deep pine green and buoy orange, with Fraunces for headings and Atkinson Hyperlegible Next (designed for low-vision readers) for text. Both fonts are bundled, so nothing loads from the internet.

**Accessibility:** every control is a real button with a spoken label. Headings are marked as headings, and each new screen or claim step moves focus to its heading. A screen reader also hears "Step 3 of 7". Choices you pick are radio buttons, and the coverage answer ("Not covered") is announced the moment it appears. In a message thread, the reader hears who wrote each message before the message itself. On the claim timeline it hears "Done", "Now" or "Still to come" for each step. Connection and delivery changes are announced (`aria-live`).

**Large text:** at 2× text size (or a 200% browser zoom), headings grow less than body text, as they do on iOS. Buttons put their icon above the words when space is short, and the main actions stay on screen. Touch targets are at least 48 px, and the main ones are 64–88 px. The main actions sit at the bottom, in thumb reach.

**Interruptions:** banners about new messages are never shown over the insurance card, the camera, a payment, or a claim being written. They wait until you've finished, so an officer holding the phone can't be sent elsewhere by accident.

Two separate passes walked the app as different users: a hurried driver with no signal, the officer, the kitchen-table bill, a screen-reader and keyboard user, and 2× text. Almost everything they found was fixed. The few things left are listed under "What isn't finished".

- **First pass:** pop-ups over the card, main buttons pushed off-screen at 2×, a text-size control that moved under the finger, a mixed message on lake flooding, and several screen-reader orderings.
- **Second pass:**
  - "Am I covered?" now gives the right answer for everyday phrasings like "hail", "ice dam", "tree fell on car", "dog bit someone" and "my basement flooded" (that one is "it depends where the water came from").
  - "Something happened" asks whether to continue an unsent claim or start over, instead of silently reopening it.
  - "Change" on the review screen comes straight back to the review.
  - The questions now fit the kind of claim: the other driver's details for a crash, "who got hurt" for an injury, and "get a police report number" for a theft.
  - Messages still waiting to send look different from sent ones.
  - Text boxes show a visible focus ring, and Space works on radio buttons and switches.

A last "try to break it" pass then attacked the guarantees directly.

- **These held:**
  - Each claim and message arrived exactly once through double and triple taps on Send, 10 rounds of signal flapping, dropped replies, server 500s, a kill mid-send, and reloads or Back at every step.
  - The card opened with the network really off.
  - Payments were never taken twice.
- **Fixed after that pass:**
  - Every failure is now retried, so no reply from a proxy can strand a claim.
  - A typed "when" ("Last Saturday around 3 pm") now reaches the company.
  - Long notes and many photos aren't cut short.
  - Photos taken on the camera survive a reload.
  - A fast second tap can't skip the confirmation.
  - A new message is announced once, not on every launch.

## What isn't finished

- No sign-in. The app opens as June. A real app would need sign-in and a lock on the card screen.
- Each browser gets its own copy of June's account on the server (the "household"), so testers don't see each other's claims. Server data is in memory and resets when `./run` restarts.
- Adjusters are scripted. They answer the first message of a claim and reply to a few things (TOW, rental, photos). Anything else gets a polite "I'll get back to you".
- Only English. Payments are pretend: no real card is charged.
- On a phone, photos are kept as small base64 JPEGs in AsyncStorage. That's fine for a few photos, but a real app should use files.
- The browser stand-in camera has believable views for a car at night, a wet basement and a water-heater label. Boat claims get a plain, dim view instead, because the boat one wasn't good enough.
- Small things the testers found that I left:
  - Paying starts with the Visa selected, even though the last two payments came from checking. I kept it that way so the calm decline can be seen.
  - "Comprehensive" and "Collision" still appear, always with a plain explanation next to them.
  - At 2× text, the "When" choices can sit below the fold while "That's right" is on screen.
- I didn't test it on a physical iPhone here. It was checked as an iOS bundle export, and in Chrome at phone size.
