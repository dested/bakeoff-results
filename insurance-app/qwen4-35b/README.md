# Harbor & Pine

A customer app for **Harbor & Pine Mutual Insurance** — Cedar Lake families' claims,
insurance card, coverage answers and bills. Built as an Expo (SDK 58) + Expo Router
app that runs on web and is engineered to keep working **with no signal**.

The headline behavior: you can file a claim completely offline. It is queued on the
device, survives an app kill, and sends itself **exactly once** the moment the signal
comes back.

---

## Quick start

```bash
./build                 # installs deps (if needed) and exports the web app to dist/
./run --port 8123       # serves the export + the company API on http://127.0.0.1:8123
```

Then open:

- **App:** `http://127.0.0.1:8123/`
- **Auto-running film (60s):** `http://127.0.0.1:8123/?film=1`

`./build` is self-contained afterwards: fonts, icons and all assets are bundled into
`dist/`, so the served app needs **no internet**. `./run` is a zero-dependency Node
server (standard library only) that serves the static export plus a small JSON API.

---

## What's in the app

| Tab | What it does |
|-----|--------------|
| **Home** | Greeting, "Dana is waiting on you" prompts, one-tap claim entry, bill summary. |
| **Card** | Your insurance card (home / auto / boat policy numbers) that works with no signal, plus a max-contrast **night** mode for reading to an officer at night. |
| **Claims** | Every claim with live status and a thread with your adjuster. |
| **Coverage** | Plain-English "Am I covered?" answers you can read offline. |
| **Bill** | The current bill, why it changed, autopay, and payment (with a realistic decline → retry flow). |

**File a claim** (`Something happened`) is a 7-step, one-hand flow: what → when →
where → safety → people → photos → review. Every step works offline; photos are
optional and can be added later from the claim thread.

---

## Offline-first & exactly-once

State lives in `lib/store.tsx`:

- A claim filed offline is written to a durable on-device queue (`AsyncStorage`).
- `waiting()` reports how many claims are still queued.
- When connectivity returns, the queue flushes; each claim is submitted **once** and
  the server de-duplicates by id, so a retry can never create a second claim.
- Forcing "offline" persists across reloads, so *cut the signal, kill the app, reopen*
  still shows the queued claim and delivers it once on reconnect.

### Test bridge (`window.__app`, web only)

```js
window.__app.offline(true)            // simulate losing signal (persists across reload)
window.__app.offline(false)           // restore signal
window.__app.report({ what, where, when, note })   // file a claim; returns its id
window.__app.waiting()                // number of claims queued/unsent
```

---

## Company API (`server.mjs`)

| Method & path | Purpose |
|---------------|---------|
| `GET /api/health` | Liveness. |
| `GET /api/bootstrap` | Company, customer, policies, coverage, bill, claims. |
| `GET /api/claims` | All claims (this is the "did it arrive?" list). |
| `POST /api/claims` | File a claim. Idempotent by `id` — repeats return the original. |
| `GET /api/claims/:id` | One claim with its thread. |
| `POST /api/claims/:id/messages` | Message / add photos to a claim thread. |
| `POST /api/payments` | Pay the bill. The stored debit card declines the first attempt, then succeeds. |
| `GET /api/bill` | Current bill + payment state. |
| `POST /api/reset` | Re-seed state (handy for demos/tests). |

The server also schedules the adjuster's replies on a timer so the claim thread and
the film have something to react to.

---

## The film

`/?film=1` runs a scripted 60-second demo over the real UI (no slides or captions
overlaid): a deer strike reported **offline**, the card shown **at night**, the claim
**sending when signal returns**, and the adjuster's **first reply**. It synthesizes its
own sound/voice and shows tap targets as it goes, so it plays anywhere.

---

## Project layout

```
app/                Expo Router screens (+html.tsx wires the web shell)
  (tabs)/           home, card, claims, coverage, bill
  claim/            new.tsx (file-a-claim flow), [id].tsx (claim detail + thread)
  card-night.tsx    max-contrast night card
  pay.tsx           payment / decline / retry
components/         shared UI (Card, Btn, Banner, Logo, …)
lib/                store (offline queue), api, theme, bridge, film, sound, fonts
data/seed.json      single source of content shared by client and server
server.mjs          zero-dependency static server + JSON API
build / run         build & serve scripts
```

## Notes

- Fonts (Fraunces + Nunito Sans) are bundled locally via `@fontsource`; the build step
  copies the `.woff2/.woff` binaries into the export because Metro emits the CSS
  `url()` references but not the files.
- No native code beyond Expo's bundled modules, so the web export is the deliverable;
  `app.json` is configured for a dev build if you ever want iOS/Android.