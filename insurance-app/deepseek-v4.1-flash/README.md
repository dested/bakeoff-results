# Harbor & Pine

Insurance for the people around the lake. A complete Expo customer app for Ruth Alvarez: report a claim (even with no signal), keep proof of insurance on her phone, read her policy in plain language, follow her claim and talk to her adjuster, understand her bill, and pay it.

## Run it

Requires Node.js 20 or newer and npm.

```bash
./build
./run --port 8080
```

- `./build` installs the locked dependencies with `npm ci`, runs `expo export --platform web --clear`, and writes `./dist`.
- `./run --port <n>` serves `./dist`, the API, and the film on `0.0.0.0:<port>` (default `8080`). Press `Ctrl-C` to stop.
- App: `http://localhost:8080/`
- Film: `http://localhost:8080/?film=1`
- Health check: `http://localhost:8080/api/health`

Example:

```bash
./build
./run --port 8080
# then open http://localhost:8080
```

## The app

| Route | What it does |
| --- | --- |
| `/` | Today: greeting, attention cards, quick actions, policy card, paperless note |
| `/claims` | All claims, including ones still waiting on the phone |
| `/claim/new`, `/claim/details`, `/claim/review` | Four-step claim wizard: what happened, where/when and safety, photos and note, review/submit |
| `/claim/saved` | Calm confirmation when a claim is saved offline; review or send it now |
| `/claim/[id]` | Claim status, next step, approval request, photo, and conversation with the adjuster |
| `/card` | Offline proof of insurance for Auto, Home, and Boat |
| `/policy` | Plain-language coverage answers for Auto, Home, and Boat, plus a question search |
| `/bill` | This month's bill, what changed since last month, and payment history |
| `/bill/pay` | Pay by saved card or a new card, with calm failure recovery and a receipt |
| `/settings` | Text size: Standard, Large, Largest |

The seeded customer is Ruth Alvarez (`18 Juniper Lane`, Harbor Point). Her data lives in the app; the server is a small demo API and payment bank.

### Offline behavior

- Claims, drafts, photos, text size, receipts, and pending messages are saved locally (browser `localStorage` on web, AsyncStorage on native) under `harbor-pine:data:v1`.
- A claim submitted without a signal appears immediately and is queued in the outbox. The screen says it is waiting, and the outbox flushes automatically when the connection returns.
- Every queued claim has a stable id and sends an `Idempotency-Key`. The API deduplicates both retries and explicit resends, so a claim reaches the server exactly once.
- The insurance card, policy, bill, text-size setting, and claim history all work offline.
- Paying requires a signal. The Pay button is disabled offline with an explanation; no failed attempt is recorded.

### Payment behavior

The demo bill is `$218.40`.

| Choice | Result |
| --- | --- |
| `Visa ending 4021` (default, expired `11/26`) | Declines calmly: expired card, nothing charged. Pick another card and retry in place. |
| `Visa ending 7340` (Harbor Point Credit Union checking) | Succeeds. Shows and saves a receipt with amount, method, time, and an `HP-XXXXXX` confirmation. |
| New card ending `0002` (`4000 0000 0000 0002`) | Declines calmly: bank did not approve, nothing charged. Recover with another card. |
| Any other valid new card | Succeeds. |
| Invalid card details | Caught before the network call and explained above the Pay button. |

Declined payments never create a receipt on the server or in the app. Payments are simulated; no real card data is transmitted anywhere outside the local demo server. A successful receipt persists across reloads and marks the bill paid.

### Accessibility and visual design

- High-contrast pine, cream, coral, and amber palette; Fraunces headings with Manrope body text; dark pine surfaces for the insurance card.
- Text sizes Standard, Large, and Largest apply across every screen immediately and persist. Native builds also respect the OS font scale.
- Large touch targets, visible focus, screen-reader roles/labels/states (`aria-checked` on radios, `aria-selected` on tabs), and live regions for errors and connectivity.
- Layouts wrap and stack at 430px wide and at the Largest text size without horizontal overflow.
- Motion and haptics are subtle and never carry information on their own.

## The film (`/?film=1`)

Open `http://localhost:8080/?film=1` and leave it running for 60 seconds. On the first page load, the browser's saved app data is reset so every showing starts from the same morning. The in-memory API data is not reset; restart the server for a completely clean run.

A visible touch indicator guides the real app through:

1. Ruth's quiet morning at home; the signal drops.
2. Reporting an auto claim (hit a deer) entirely offline, adding one photo, and saving it on the phone.
3. Seeing the claim is safely waiting, with the signal still out.
4. Opening her insurance card and holding it on screen — still offline.
5. Reconnecting; the claim leaves by itself, just once, and Daniel's first reply arrives.

`FilmDirector` finishes the interactions in about 44 seconds and holds the final reply frame until the 60-second mark. Progress is exposed as `data-film-running`, `data-film-done`, and `data-film-error` on `<html>`.

The soundtrack is `public/film-audio.mp3` (60 seconds): a narrated voice track over an original warm pad/pluck bed. Playback uses WebAudio first, retries until the browser allows it, falls back to an `<audio>` element, and resumes on the first tap or key press. Browsers that block autoplay without a gesture may stay silent until someone taps or presses a key; the film itself continues either way. For gated playback in testing, Chromium can be launched with `--autoplay-policy=no-user-gesture-required`.

Development helpers: `?film=1&filmSpeed=2` speeds up the interaction pacing (the film still lasts 60 seconds; audio is not pitch-shifted).

## API reference

`server.mjs` is dependency-free Node. It serves `./dist` with SPA fallback, gzip for text assets, ETag/cache headers, byte ranges for audio, and the following JSON endpoints. All `/api` routes support CORS (including `OPTIONS` preflight). State is in memory and resets when the server restarts.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | `{ ok, service, claims, payments, uptimeSeconds }` |
| `GET` | `/api/claims` | Claims that arrived through the API only, in arrival order |
| `POST` | `/api/claims` | Submit a claim. `201` for new, `200` with `duplicate: true` for a retry. Deduped by body `id` and `Idempotency-Key`. |
| `GET` | `/api/claims/:id` | One API-received claim, including `messages` and `approvedAt` |
| `POST` | `/api/claims/:id/approve` | Marks an API-received claim approved (`persisted: false` for seed-only claim ids) |
| `POST` | `/api/claims/:id/messages` | Add a customer message; idempotent by message `id` |
| `GET` | `/api/payments` | Successful payment receipts |
| `POST` | `/api/payments` | Simulated charge by saved `methodId` or `new` card details |

### HTTP behavior

- `POST /api/claims` accepts JSON with `id`, `category`, `what`, `where`, `when`, `note`, `safe`, `others`, and up to eight `photos`; `what` is required. Maximum body is 16 MB. Each new claim receives a category-appropriate adjuster reply from Daniel Okafor. A duplicate request returns the original claim and does not add another.
- `POST /api/payments`:
  - `{ "methodId": "visa-4021" }` → `402` `card_expired`
  - `{ "methodId": "visa-7340" }` → `200` `{ ok: true, receipt }`
  - `{ "methodId": "new", "card": { "number", "expiry", "cvc", "name" } }` → `200` receipt; `400` `invalid_card`; `402` `card_declined` for `4000000000000002`
  - Receipt fields: `id`, `amount`, `paidAt`, `methodLabel`, `confirmation`.
- Errors use `{ ok: false, code, message }` with calm, plain-language `message` text.
- Claim photos may be sent as `{ id, caption, uri }` or sample references; very large data-URL photos are slimmed locally to protect storage, and the claim itself is never dropped.

## Native / Expo Go notes

The same code runs in Expo Go on a phone. From the project root:

```bash
npm install
./build && ./run --port 8787   # build + API server on your computer
npx expo start                 # Metro for Expo Go, in a second terminal
```

On native, the app derives the API host from the Expo dev-server address and uses port `8787` by default. If your server runs on another port or host, set `EXPO_PUBLIC_API_URL` when starting Expo:

```bash
./run --port 8080
EXPO_PUBLIC_API_URL=http://192.168.1.20:8080 npx expo start
```

The phone and computer must be on the same network. Camera/library permission prompts are requested only when adding a claim photo. On web, the app uses the same origin for `/api`, so no environment variable is needed.

## Project layout

```
app/                 Expo Router screens and layouts
  (tabs)/            Today, Claims, Policy, Bill
  claim/             Wizard, review, saved, claim detail/thread
  bill/pay.tsx       Payment flow
  card.tsx           Offline insurance card
  settings.tsx       Text size
src/
  components/        Header, tab bar, sheets, wizard layout, photo picker, FilmDirector
  data/seed.ts       Customer, policies, claims, bill, first adjuster replies
  lib/               API client, networking, storage, claim logic, formatting, feedback
  state/AppContext   Persistence, outbox, claims, approvals, messages, payments
  ui/                Theme, typography, buttons, cards, icons, logo
server.mjs           Static file server + demo API
public/              Film soundtrack and static assets
build, run           Executable build and serve scripts
dist/                Generated web export (from ./build)
```

## Verification

```bash
npx tsc --noEmit
./build
./run --port 8080
```

Web test hooks available on `window` after the app loads:

```js
window.__app.offline(true);   // simulate losing the signal; false restores it
window.__app.report({
  category: 'auto',
  what: 'Hit a deer',
  where: 'Lakeshore Road',
  when: 'Just now',
  safe: true,
  others: 'No one else was involved',
  note: 'Bumper and headlight damage.',
});
// → { id, waiting }  (claim is queued and flushed immediately when online)
window.__app.waiting();       // number of items still in the outbox
```

Typical checks: report a claim offline and reconnect; submit the same claim twice and confirm only one reaches `GET /api/claims`; pay with `visa-4021` then `visa-7340`; pay with new card `4000000000000002` then recover; set text to Largest and reload; toggle `window.__app.offline(true)` on `/bill/pay`; open `/?film=1` to watch the full film.
