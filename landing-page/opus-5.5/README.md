# Porchlight — landing page

`./build` then `./run --port <n>`. No dependencies beyond Node; nothing is fetched at build or run time.

- `src/index.html`, `src/styles.css`, `src/app.js` — the page. The build inlines CSS and JS into one HTML file (~9.5 KB brotli) and precompresses it.
- `scripts/lamp.mjs` — draws the lamp (and favicon) as SVG at build time. There are no photographs; the lamp is code.
- `server.mjs` — static server, plus `POST /api/notify`, which checks an email address and answers. It stores and sends nothing.
- Fonts: Fraunces and Instrument Sans (SIL OFL, licences in `src/fonts/`), served locally.

Honest notes
- The names on the demo switches (Mom, Dad, Ada, Leo, Kai, Bea) are made up for the demo, and the page says so.
- "January 1" comes from the brief ("orders open on the first of the month", page dated December 2026). "A little under two miles" is just 3 km converted.
- The email form checks syntax and suggests fixes for common domain typos (gmial.com → gmail.com). It does not check that the mailbox exists, and nothing is saved.
- Tested in Chromium at 320–1920 px, keyboard only, reduced motion, axe-core (no violations). Not tested in Safari or Firefox, or on real phones.
