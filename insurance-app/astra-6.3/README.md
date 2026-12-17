# Harbor & Pine

June Miller lives on the North Shore of Lake Superior. She insures a house, a Subaru and a small fishing boat. Lena Brooks is handling June’s wind damage claim and needs a roof photo. The boat claim was paid last year. June’s next bill is due six days after the first launch.

This is an Expo SDK 58, TypeScript and Expo Router app with a local Node API. The customer, policies, photos, payments and adjuster are fictional. Use sample information only.

## Open the web app

Use Node 24 with npm and Bun 1.4. From this directory run

```sh
./build
./run --port 3000
```

Open [the app](http://127.0.0.1:3000/) or [the one-minute film](http://127.0.0.1:3000/?film=1). Any free port works. The build installs from bun.lock and runs the Expo CLI with Node. All runtime code, fonts and images come from the export. The server binds to all interfaces so a phone on your LAN can reach it. Use a trusted network.

The film starts on its own, drives real controls and uses the same queue and company API. It sets up a separate customer session each time. It generates the rain, music and touch sounds locally with Web Audio. Browser autoplay restrictions can mute it. Chromium’s `--autoplay-policy=no-user-gesture-required` option is useful for recording in a restricted profile.

## Open on an iPhone

1. Install Expo Go with support for SDK 58. Put the phone and computer on the same Wi-Fi.
2. Leave `./run --port 3000` running. In another terminal at the project root run `npx expo start --lan --offline`.
3. Scan Metro’s QR code with the iPhone camera. Allow local network access. The app uses the Metro host and port 3000 for the company. To change that, start Metro with an explicit address, for example `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000 npx expo start --lan --offline`. Use your computer’s LAN address and the port passed to `./run`.

A physical phone needs network access to Metro for the initial load. Under WSL the LAN must be able to reach both Metro and the API. Expo Go can require Metro again after a cold start. The saved data remains on the device. The production web app on localhost also caches the entire app shell with a service worker, including proof of insurance. Give the first load time to finish before switching off the network. A LAN URL over ordinary HTTP outside localhost doesn’t support service workers.

## Things to try

- Tap **Report a claim**, confirm safety and choose **Hit a deer or other animal**. Try **Save & exit** partway through. Add a photo, check the report, and tap a summary row to correct it. Use **Take photo** in the browser for a sample, or **Choose** to upload a file. Expo Go uses the camera or photo library. GPS is optional. A road name or a landmark works.
- Open **Insurance card** directly from Home. Try **Night mode**. In **Help**, turn on larger text. The app also follows device text size. Press feedback is visual on the web, with haptics on the phone.
- Open **Coverage** and look up “deer”, “roof leak” and “flood”. Open **Claims** to compare the roof and boat cases. Send Lena a photo from the roof claim and wait a few seconds for her answer.
- In **Billing**, review why the home premium rose by $12. Choose **Visa debit** to try a decline, then **Checking** to pay. A successful payment leaves a receipt and a zero balance. No funds move.

## Offline check

In the web app’s console, run

```js
window.__app.offline(true)
await window.__app.report({
  what: 'Hit a deer',
  where: 'Mile 8, North Shore Road',
  when: new Date().toISOString(),
  note: 'Dented hood'
})
window.__app.waiting()
```

Close the tab, reopen the same origin in the same browser profile, and check `window.__app.waiting()` again. The simulated outage persists. Run `window.__app.offline(false)` and the count will fall to zero after acknowledgement. [GET /api/claims](http://127.0.0.1:3000/api/claims) lists incoming reports from all demo sessions, including the film. It excludes June’s two pre-existing cases.

The form and console share one submission path. Drafts are separate from the outbox. A submission replaces its draft with a queued record in one stored snapshot. The web app uses localStorage for the snapshot and IndexedDB for attachments. Native uses AsyncStorage with separate image keys. A photo is stored before its key enters the snapshot. The app retries at launch, on reconnect, on foregrounding and while running. Each attempt carries the same ID. SQLite enforces uniqueness and returns the original receipt if a response went missing. The database is in `.data` by default. Use `HARBOR_DATA` to change the directory.

## Checks and limits

After building, run `npm run check` for TypeScript and `npm test` for the touch-browser smoke test. It launches an isolated API on port 43197 and creates and removes a temporary browser profile. Set `TEST_PORT` to change the port and `CHROME` to the path of a Chromium executable if Playwright’s matching browser isn’t installed. The test restarts Chromium offline with a real file attachment, drops a successful API response and verifies one delivery. It also checks both adjuster conversations, a coverage exclusion, a payment retry and the console hooks.

- The demo models a single member per local profile. It has no authentication, production security, real emergency or towing dispatch, payment processor, or cross-device recovery. The browser shows phone numbers instead of dialing. A native phone can open its dialer. Never use the sample card as proof.
- A completely terminated app can’t run its retry loop. It catches up automatically the next time it opens. Clearing site or app data removes local drafts and unsent work. Storage is limited by the device. The API and browser profile are intended for demonstration with small data sets.
- The adjuster’s responses and the policy topics are scripted. Coverage search matches words in June’s policies. This is a single billing cycle. Camera and VoiceOver behavior on a physical iPhone still need device testing.

The original bundled illustrations and sample photos are in [assets](assets/). [Art prompts](assets/art.md) record their generation. The pine-and-waves mark is drawn in the app. Type is Fraunces and DM Sans. Icons use Lucide.
