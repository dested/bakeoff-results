# Porchlight landing page

One page, no dependencies.

- `./build` copies `src/` to `dist/`. It needs no network.
- `./run --port <n>` serves `dist/` at `http://127.0.0.1:<n>/` with Node (`server.mjs`).

## What is in it

- `src/index.html` holds the whole page: markup, CSS and a small script, inline.
- The lamp is drawn in CSS. Its six switches are real buttons. Every lamp on the page shares the same six lights.
- The hall drawing (stairs, table, front door) is inline SVG. Its little lamp follows the same six lights.
- `src/fonts/` holds Fraunces and Instrument Sans (both SIL Open Font License, licence texts alongside). Nothing is fetched from the network at run time.
- The email form checks the address in the browser, then posts it to `POST /api/list`, which checks it again and answers. Addresses are kept in memory and appended to a file in the system temp folder. Nothing is sent.

## What was checked

- No horizontal scroll at 320, 360, 375, 390, 480, 640, 768, 899, 900, 1024, 1100, 1366, 1440, 1600 and 1920 wide.
- Keyboard: every switch, the finish choice, the nav and both forms work by Tab, Space and Enter, with a visible focus ring.
- Reduced motion: transitions and the radio animation are switched off.
- Contrast: every run of text measured against the rendered pixels behind it. The lowest ratio is 6.3 to 1.
- Lighthouse, run locally in headless Chromium: desktop 100 for performance, accessibility, best practices and SEO; phone preset 99 for performance. axe-core reports no violations.

## What is not finished

- The lamp is a flat front view, not a 3D model.
- Tested only in Chromium (Playwright), at widths from 320 to 1920. Not tested in Firefox or Safari, or with a screen reader.
- The lamp's shape (a brass bar with six round lenses) is my own drawing. There were no photographs to work from.
