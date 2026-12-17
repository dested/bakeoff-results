# Harbor & Pine

The customer app for Harbor & Pine Mutual, a (made-up) insurer of homes, cars and boats for about 2,400 families around Tamarack Lake. It is built for the moment nobody wants: the side of the road in the rain, the kitchen with water coming through the ceiling, the bill that went up.

It is one Expo app (SDK 58, TypeScript, Expo Router) that runs in Expo Go on a phone and exports to the web. Everything it uses is in Expo Go.

The customer is June Halvorsen of 14 Loon Hollow Road. She has a house, a 2019 Subaru Outback and a 16 ft Lund called *Second Wind*; a kitchen water claim that is waiting on her; a hail claim on the boat that was paid last year; and a bill due in six days that went up $17.25.

## Run it

```
./build                 # npm ci + expo export for the web, into ./dist
./run --port 8080       # serves ./dist and the API at http://127.0.0.1:8080/
```

`./run` needs no internet: fonts, pictures and sounds are all inside the export. The API (`server/index.js`, plain Node, no packages) plays the company, the adjusters included. It keeps everything in memory, so each `./run` starts fresh.

- `http://127.0.0.1:8080/` is the app.
- `http://127.0.0.1:8080/?film=1` plays the film by itself (60 seconds, with sound).
- `GET /api/claims` lists every claim that has arrived.

### On a phone (Expo Go)

```
npm install
./run --port 8787       # the API, on your computer (./build first, or the page at / just says so)
npx expo start          # scan the QR code with the iPhone camera
```

The phone and the computer have to be on the same Wi-Fi. In Expo Go the app looks for the API on the computer that runs `expo start`, port 8787. If that guess is wrong (a tunnel, WSL2, a VM), say where the API is: `EXPO_PUBLIC_API_URL=http://192.168.1.20:8787 npx expo start`. If the phone can't reach the API at all, the app still opens and works from what is stored on the phone, and says "No signal": the card, the policy and a claim (kept until the API can be reached) all still work.

## What to try first

1. **Hit a deer.** Press **Something happened**. Seven taps, one answer each: everyone okay → my car → hit a deer → where → photos (or skip) → no one else → send. The only typing is optional.
2. **Do it with no signal.** *Text size* (top right of the first screen) opens Settings → *Pretend there is no signal*. File a claim. It says *Saved. Not sent yet.* Press *Bring the signal back* and it goes by itself, once, and the app says so. Or kill the app (reload the page) while it is waiting: the claim is still on the phone, and the reopened app sends it. (The pretend switch is not remembered across a reload; real loss of network is, of course, and the web app still opens without it.)
3. **Show the card.** **Insurance card** is on the first screen, one tap, no signal needed.
4. **Do the thing Priya is waiting for.** The red block on the first screen: send a photo of the plumber's invoice. She answers in a few seconds.
5. **Pay the bill.** The card on file is declined by the bank (on purpose, every time). See how it is said and fix it on the spot from the checking account.
6. **Ask "am I covered?"** Type "deer", "water in basement", "dock ice", "airbnb". Some honest answers are *It depends* and *Not covered*.
7. **Make the text large.** *Text size* on the first screen → Largest. Or turn on Larger Text on the phone.

## The six things it has to do

**1. Something happened.** One question per screen, answers at the bottom where a thumb is. It asks only what it can't work out: it already knows who June is, her policies, the car, the time (now), the place (GPS on a phone; her own address for a claim on the house), that a crash with another vehicle had another driver in it, and that nobody else is part of a cracked windshield. Every answer is saved as it is given, so the report can be put down half done; the first screen then offers *Carry on with your report*. *Send* writes the claim to the phone first and to the company second.

Offline and exactly once: each claim gets an id on the phone before it is sent. It sits in an outbox in the phone's storage (AsyncStorage on a phone, localStorage plus IndexedDB for photos on the web) until the API answers "got it". The API remembers that id, so if the phone asks twice (a timeout, a kill halfway, two tabs) the second ask returns the same claim and creates nothing. The person always sees one of three states, in words: *Not sent yet. Saved on this phone.* / *Sending now…* / *Sent. Harbor & Pine has it.*

**2. Proof, now.** The card is drawn from what is on the phone. Dark surround, lit paper card, darkest ink, large Atkinson Hyperlegible (a typeface made for low vision: 0 and O, 1 and l can't be confused). On a phone the brightness goes to full and the screen stays awake while the card is open. *Larger print* makes it bigger still. Car, boat and home cards.

**3. Am I covered?** 65 real situations across the three policies, each with a verdict (*Yes, covered* / *It depends* / *Not covered*), what June would pay herself, and why. Each policy page starts with *Know this before you need it*: the three surprises most likely to hurt her (the lake flooding the basement is not covered; wind and hail cost her $4,120 first, not $1,500; swerving for a deer is treated differently from hitting it). The search runs on the phone, so it works with no signal. The report flow shows the matching answer before sending.

**4. Where is my claim?** One screen answers four questions in this order: where it is now, what happens next, what we are waiting for, who has it (with a call button). If it is waiting on the customer, that is a red block at the top of the first screen and of the claim, with the button to do it right there. *Messages* is the thread with the adjuster; photos go both ways; a message written without signal is kept and sent later, also exactly once.

**5. The bill.** The amount, the date, and *why it went up*, line by line, with what did **not** cause it. Paying is never queued: money only moves while the person is watching. When the bank says no, the screen says *Nothing was charged*, why, that the insurance has not changed, and offers the fix (another account, another card, try again, or a person on the phone).

**6. For everyone.** Text follows the phone's text size (in a browser: the browser's font-size setting) and has its own three sizes in the app, behind the *Text size* button on the first screen; rows turn into stacks when the text gets large, and every screen scrolls. Everything that can be tapped is at least 44 points across (most are 54 to 76 high) and has a role, a name and a state for screen readers; new questions are announced and focused; status changes are announced; the two main actions come first for a keyboard or a screen reader. On a small phone with large text nothing stays pinned: the whole screen scrolls. Nothing is said with color alone. Light and dark.

## What stands in for what, in a browser

- **Camera.** *Take a photo* opens a camera screen. If the browser has a camera and shares it, that is a real viewfinder. If not (a desktop, a test machine), it becomes a *practice camera* and says so: it shows a painted scene and takes that, so the claim still gets photos and the flow isn't a dead end. In a phone's browser on a plain `http://` address, where a web page may not use the camera, it opens the phone's own camera app instead. *Choose from this phone* opens the browser's file picker.
- **Haptics.** A short vibration where the browser can (Android), and a soft tick, chime or bell everywhere. The sounds are made with Web Audio on the spot; there are no audio files. They can be turned off in Settings.
- **Brightness.** A browser can't change it; the card is simply drawn as bright as it goes, and says so.
- **Location.** Used silently only if it has already been allowed. Otherwise the question offers *Where I am right now* (which asks permission only when pressed), the roads around the lake, and a text box. A permission pop-up never appears in the middle of a claim uninvited. Without the network a browser can't name the road, so GPS numbers are shown as *Where you are right now* and sent along as they are.
- **Opening with no signal.** A service worker keeps the app's own files, so the web app opens with the network gone.

## For tests

`window.__app`:

- `offline(true)` cuts the app off from its API; `offline(false)` connects it again. (It is not remembered across a reload: a reopened app tries its API again.)
- `report({ what, where, when, note })` files a claim the same way the screens do. It resolves when the claim is safely in the phone's storage, and returns `{ id, waiting }`.
- `waiting()` returns how many claims are still to be sent.

`GET /api/claims` returns an array of what has arrived, oldest first, with `what`, `where`, `when` and `note` exactly as sent. (From the screens, `when` is an exact time for "just now" and the person's own words for an approximate one, such as "Last night (Wednesday, December 16)".)

Also there, for poking around: `window.__app.state()`, `window.__app.sync()`, and `window.__sound()` (whether the browser has let the sound start).

Each browser profile (or phone) gets its own copy of June's account on the server, so one tester's claims don't appear in another's app. `/api/claims` lists arrivals from all of them.

## The film

`/?film=1` drives the real app: a script (`src/film/Film.web.tsx`) finds the real buttons, moves a visible fingertip to them and presses them. There are no slides and no captions; every screen is the app, talking to the same API as always, and the adjuster's answers come from the server in their own time. Three things are set up for the story, the way a demo phone is set up: the app's clock is put at 9:41 pm so the evening reads as evening at any hour (the API is told the same offset), the dark look is chosen, and the launch mark is held for a second and a half. The film cuts the signal and brings it back with the same `offline()` switch a test would use. The rain is part of the film's sound; the ticks, shutter, chime and bell are the app's own. It uses its own corner of storage, so it never touches a real session.

## How it was checked

- `server/selftest.js` (317 checks): every endpoint, the adjuster's timing, and five copies of one claim sent at the same moment arriving as one.
- In Chrome at 430 × 932: a claim filed with no signal survives a reload, a kill in the middle of sending, and real loss of network (the service worker reopens the app), and arrives exactly once each time. Also half-done reports resumed after a kill, and messages written with no signal.
- Every screen at the largest text, on a 320 × 568 phone, and both together; every tappable thing checked for a name and its size; the accessibility tree read screen by screen; the claim filed with the keyboard alone.
- Two outside reads, both acted on: the code that only runs on a phone was read line by line against the installed SDK 58 sources (it also bundles for iOS), and a first-time-user test was run through the browser in five roles.

## Where things are

```
src/app/            the screens (Expo Router)
src/lib/store.ts    state, storage, the outbox, the sync loop, window.__app
src/content/        coverage in plain words; causes of loss
src/standin/        the browser camera stand-in
src/film/           the film's script
shared/             the contract (types) and June's world, used by app and server
server/index.js     the API that plays the company
```

## What is unfinished

- **No sign-in.** The app opens straight into June's account. A real one needs Face ID or a PIN in front of everything except the card and the claim form.
- **Sending needs the app open.** A waiting claim is sent when the app is open and has signal (or the next time it is opened). It does not wake itself in the background; that needs a development build, not Expo Go.
- **The phone build has not been run on a real iPhone by me.** It was built and tested as the web export in Chrome at phone size. The native paths (camera, photo library, GPS, haptics, brightness, keep-awake) use only Expo Go modules, type-check, bundle for iOS, and were read against the SDK's own sources, but I could not watch them run. That is the largest unknown here.
- **Photos travel inside the claim** as shrunken JPEGs (about 1400 px). Fine for a handful of pictures; a real service would upload them separately and resume.
- **The payment is pretend.** There is no card vault and no real processor; the Visa on file always declines so the failure can be seen.
- **Text size tops out at about twice normal** (the phone's setting times the app's). Beyond that, iOS's very largest accessibility sizes are capped rather than followed.
- **No push notifications** for adjuster messages: they appear while the app is open (it checks every few seconds).
- **A payment that failed for lack of signal** is not retried by itself when the signal returns (money only moves when the person presses); the screen says *You have signal again* and has a *Try again* button.
- **The coverage search is a word match, not understanding.** It handles misspellings and says when it is unsure, but an odd phrasing can still pull up a neighboring question; each answer shows the question it belongs to.
- **Photos can be looked at large but not zoomed**, and a photo can't be removed from a claim once it is sent.
- **Smaller accessibility gaps I know of:** arrow keys don't move between the choices in a group (Tab, Enter and Space do everything); a photo that has been sent is announced as "Photo 1 of 2" with no description; on an iPhone, VoiceOver meets the two main buttons of the first screen last, in the order they are drawn (in a browser they come first); the step counter jumps from 5 to 7 when the "anyone else" question is skipped.
- **English only.**
