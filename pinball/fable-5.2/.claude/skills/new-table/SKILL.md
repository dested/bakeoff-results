---
name: new-table
description: Create or change a pinball table for this game from a prompt ("make me a table about space whales", "add a ramp to hadal", "make the rodeo table harder"). Use whenever the user wants a new table, new elements, different rules, art, lights or music.
---

# New table from a prompt

The user gives a theme or a wish. You deliver a finished, playable, good-looking table as `tables/<id>.json` plus its SVG art. The game reloads it live, so nothing needs to be rebuilt or restarted.

1. Read `docs/TABLES.md` (how to design one), `src/sim/spec.ts` (every field) and `tables/hadal.json` (a worked example). For music also read `src/audio/README.md`.
2. Decide the one idea that makes this table itself: a signature shot or toy, a goal that fits the theme, a palette that isn't like the existing tables. Don't copy an existing layout with new names.
3. Write the geometry first, with no rules or art. Run `npm run table -- plan tables/<id>.json /tmp/<id>.png` and look at the picture. Run `shots`, then `check`. Fix traps, dead shots and drains until `check` is clean. This part decides whether it is fun.
4. Add lights and rules. `check` again: names are verified, and the autopilot's score shows whether the goals are reachable.
5. Draw the art (playfield SVG, backglass SVG), then music.
6. Look at it for real: start `npm run dev -- --port 5180` and run `node scripts/shot.mjs "http://127.0.0.1:5180/dev.html?t=<id>&cam=player&play=2" /tmp/<id>.png 9000` (needs a Chromium from `npx playwright-core install chromium-headless-shell`). Other cameras: top, low, mid, bumpers, ramp, wide. Fix what looks wrong.
7. Tell the user in two or three sentences what the table is about, what to shoot for, and how to play it (open the game, it is in the row).

Changing an existing table: edit the JSON in place, run `check`, done. If the format can't express what the user wants, extend it: types in `src/sim/spec.ts`, geometry in `src/sim/layout.ts`, behaviour in `src/sim/world.ts` or `src/sim/game.ts`, looks in `src/render/tableview.ts`, checks in `src/sim/validate.ts`; then `npm run build`.
