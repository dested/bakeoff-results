# Porchlight: landing page

One page for a small brass lamp. `./build` makes it, `./run --port <n>` serves it at `http://127.0.0.1:<n>/`.

```
./build              # src/ + assets/ -> dist/   (Node only, no packages to install)
./run --port 8080    # serves dist/ and answers POST /api/notify
```

## What is where

| Path | What |
|---|---|
| `src/page.html` | The page and every word on it |
| `src/style.css` | All styling (inlined into the page at build time) |
| `src/app.js` | Lamp behaviour, the two-lamp demo, the finish picker, the form |
| `src/email.js` | The email check. The page and the server both use this one file |
| `scripts/lamp.mjs` | The lamp itself, drawn in SVG, plus the hallway scene |
| `scripts/build.mjs` | Inlines CSS and JS, minifies, precompresses (brotli and gzip) |
| `server.mjs` | Static server with precompressed files, plus the sign-up endpoint |
| `assets/fonts/` | Fraunces and Hanken Grotesk, subset to Latin. Both are OFL licensed, licences included |

## How the page is made

- There are no photographs. The lamp is an SVG drawing (brushed brass, glass, screws) with an HTML layer on top for the glow, so lighting a switch only fades an opacity, on the GPU.
- Everything is local: no CDN, no remote fonts, no images. The page is a single inlined HTML file of about 14 KB brotli, plus two font files of about 66 KB between them.
- Keyboard: every switch is a real `<button aria-pressed>`, with a visible focus ring. There is a skip link.
- Reduced motion: no transitions, no animation, and the idle demo in the hero doesn't run.
- The hero lamp plays itself for a few steps until someone touches it, then stops.

## The email form

The page checks the address as you type and on submit, with specific messages (missing `@`, no dot in the domain, common typos like `gmial.com` with a one-click fix). The server runs the same check again and answers in JSON. A hidden honeypot field catches bots, and there is a small rate limit.

**Not finished:** nothing is emailed. Valid addresses are appended to `data/signups.jsonl` (ignored by git) and de-duplicated. The page says "we’ll write once, on the day orders open", so a real mailer or an export needs to be wired up before that's true. Set `PORCHLIGHT_DATA` to move the file.

## Things to know

- Every fact on the page comes from the product brief. The only numbers derived from it are "$30 less" ($280 for two singles against $250) and "just under two miles" (3 km).
- The page says "the first of the month" and doesn't name a month. Add the date when it is fixed.
- No Open Graph image yet, since there are no photographs to make one from.
