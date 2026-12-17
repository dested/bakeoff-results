# Porchlight

Run `./build` and then `./run --port 8123`. Open http://127.0.0.1:8123/. The build copies the finished page, scripts, fonts and rendered artwork from `site` to `dist`. The server uses Node’s standard library. Both commands work offline.

## Launch notes

- January 1 is the first of the month after the December brief. The date is fixed in `site/index.html` and the success message in `site/page.js`.
- The browser and server share an email syntax check. A successful submission appends the address once to `.signups` in the project root. The file is private to the server account, outside the served directory and excluded from commits. Rebuilding preserves it.
- This version collects addresses locally. It does not verify mailbox ownership, send messages or take orders.
- The switch symbols, lamp geometry and illustrated settings are original visual interpretations. Each toggle updates the main light and both lamps in the radio demonstration.

## Artwork

The WebP assets are part of the checkout. The optional source files in `art` explain how to recreate them. From the project root, `./art/render` reruns the artwork pipeline. It uses Blender 5.2 with Cycles and CUDA, plus Python with Pillow, NumPy and SciPy. Intermediate renders go to `/tmp`.

- `porchlight.py` builds the product and places it in the hallway and studio scenes.
- `lamplight.py` extracts the glow and reflections for each switch. CSS uses screen blending to combine those contributions at runtime.
- `shore.py` draws the hills, sky, house, trees and water. `diagram.py` prepares the linked lamps. `story.py` finishes the hallway and studio views.
- Newsreader, Caveat and DM Sans are hosted locally. Their SIL Open Font Licenses are in `site/fonts`.
