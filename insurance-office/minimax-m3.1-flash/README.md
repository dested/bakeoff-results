# Harbor & Pine — claims back office

The portal that replaces the 2004 claims program and the pile of spreadsheets
behind it. One place for the whole morning: what cannot wait, what each claim
needs, who may sign what, and what the money has done.

Nothing leaves the machine. The database is SQLite in `data/`, built from
`seed/`; the interface is plain HTML, CSS and React built ahead of time; the
only font is bundled with the build. After `./build` the server never asks the
internet for anything.

---

## Run it

```sh
./build                 # once, from a clean checkout (needs the package registry)
./run --port 3000       # then open http://127.0.0.1:3000/
```

`./run` re-reads `seed/` into the database by itself if the seed files are
newer than the database, so changing the old records and restarting is enough.
The first request after a start is a little slow while the seed is read; after
that the portal answers in milliseconds.

There are no passwords. Signing in is picking a person, and the pick list is
the same list the old program used.

## Who to sign in as

| Who | Login | What they see |
|---|---|---|
| **Intake** — Denny Orr | `dorr` | Claims, customers, policies. Never a payment, never the money report. |
| **Adjuster** — Priya Raman, North Shore, may sign up to $7,500 | `praman` | Their own claims, the money on them, and the queue of payments waiting for a signature. |
| **Adjuster** — Walt Fenner, North Shore, left on 14 Aug 2026 | `wfenner` | Still has 70 claims in his name — the portal shows his claims and flags that he has gone. |
| **Supervisor** — Marian Oakes, North Shore, may sign up to $50,000 | `moakes` | The whole North Shore team, what is overdue, what needs a second signature, and the reports. |
| **Supervisor** — Ruth Tanaka, Harbor | `rtanaka` | The same for Harbor, a bigger signing limit. |
| **Auditor** — Helen Strand | `hstrand` | Everything, read only. Every change is refused with a 403, and the audit trail is open. |

## What to try first

1. **The morning.** Sign in as `praman`. Her "Today" page opens with the four
   numbers that matter, and *These three cannot wait* — the three claims she
   should pick up, and why each one is first. Ten seconds, three decisions.
2. **One claim, whole.** Open claim **26-0352** (storm damage, $14,561.37
   estimate, $2,500 deductible, $240,000 limit). The page has the customer,
   the policy, what happened, whether the loss is covered and why, the money,
   the notes, and the full history of the claim, in one screen. Nothing else
   to open.
3. **The rules, on the server.** Try to pay it yourself. $12,061.37 is more
   than Priya may sign for, so the button says *Send for a signature* and the
   payment comes back `waiting`. Sign out, sign in as `moakes`, open
   **Payments**, and sign it. Try to sign your own payment — the server says
   no, in words. Try to pay the same payment twice with the same key — it is
   paid once. Try to close a claim with a payment still waiting — refused.
   Every one of these is a rule on the server, not a greyed-out button.
4. **The lists.** **Claims** scrolls through all 1,150 rows without a pause.
   `/` searches, `j` and `k` move, `x` ticks a row, `s` keeps this view of the
   list, `e` exports what the filters match, `?` lists the shortcuts. The
   search finds a customer from half a name, or a policy from the last four
   digits.
5. **The numbers.** Sign in as `moakes` and open **Reports**. Open claims by
   age, money set aside, money paid, losses against premium by product. Every
   number is a link to the rows behind it.
6. **The old data, not hidden.** Sign in as `hstrand` and open **Data**. It is
   all in `DATA.md` too, but the portal can show you each one on the claim it
   belongs to.

## The film

Open `http://127.0.0.1:3000/?film=1` and leave it alone. It is the real
portal, not a video: it signs in as Priya, works three claims from the list to
done — a note and a reserve and a decision on one, a small payment she signs
herself on the second, a payment on the third that is over her limit and goes
into the queue — then hands over to Marian, who signs it, and ends on the
reports and the trail of what happened.

It runs on a copy of the database (`data/film.db`), which is thrown away and
made again at the end of every run, so it starts from the same morning every
time and nothing it does is kept.

Sound is made in the browser with the Web Audio API — a quiet room, a click, a
keystroke, a signature. Chrome only lets a page make sound after somebody
touches it, so there is a small speaker button in the top bar; if your browser
allows sound by itself the button shows that it is on and there is nothing to
do.

## The keyboard

| | |
|---|---|
| `/` | search |
| `j` `k` | up and down in a list |
| `x` | tick a row |
| `s` | save this view of the list |
| `e` | export what is on the screen |
| `?` | every shortcut |
| `esc` | close what is open |

## What is where

```
build            build everything from a clean checkout
run              serve it: ./run --port <n>
seed/            the old program, exported (see seed/README.md)
server/
  db.mjs         the tables
  import.mjs     seed/ -> SQLite, and the checks that found what is wrong
  rules.mjs      who may do what, and the rules of the money
  index.mjs      the HTTP server and every route
src/             the interface (React, TypeScript, built by Vite)
  App.tsx        the shell, the router, the search
  film.tsx       the film
  pages/         Today, Claims, Claim, Payments, Customers, Policies,
                 People, Reports, DataQuality, Audit, SignIn
test/api-check.mjs   57 checks of the rules (node test/api-check.mjs <port>)
data/            the database (made from seed/, not turned in)
```

## What is unfinished

- **Nothing is sent to anybody.** No email, no letter, no print-out: a claim
  file can be read and edited, but there is nowhere to send a decision from.
- **One office at a time in Reports.** A supervisor sees their own team and an
  auditor sees everything; there is no "all three offices" report for a
  supervisor, because the old program never had one either.
- **The claims list is virtualised.** Only the rows on screen are drawn, and
  they are fetched 200 at a time as you scroll, so all 1,150 fit. The export
  takes every row the filters match — the same set the list is showing — and
  not the whole table.
- **Intake sees a claim, but not its money.** Intake can open a claim, write a
  note, hand it to an adjuster and move it from *new* to *open*, but the money
  on the claim, the payments and the report are refused by the server — 403,
  every time.
- **The audit trail for the old records is a reconstruction**, not a record.
  See `DATA.md`; the portal says so on the claim page as well.
- **No attachments.** The old program kept photographs of damage in the
  customer record; there is nothing to show for them here.
