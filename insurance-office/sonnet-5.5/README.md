# Harbor & Pine — the claims portal

The back office of a lake-side insurer: one web portal in place of the 2004 claims program and its spreadsheets. All the old data is in it.

```sh
./build              # once: installs packages, bundles the screens, imports seed/
./run --port 8080    # then open http://127.0.0.1:8080/
./run --port 8080    # …and http://127.0.0.1:8080/?film=1 for a morning played through
```

It needs [Bun](https://bun.sh) and nothing else: the database is SQLite inside Bun, and after the build nothing is fetched from anywhere. The working database is `data/portal.db`; delete it to go back to the morning the data arrived. `bun test` runs the rule tests.

## Who to sign in as

There are no passwords. Click a name, or just start typing it.

| Sign in as | They are | Their morning shows |
|---|---|---|
| **Priya Raman** | Adjuster, North Shore, pays up to $7,500 | Three claims that can't wait, then the rest in the order to do them |
| **Grace Adeyemi** | Adjuster, South Shore, the fullest desk (61 open) | The same, under load |
| **Marian Oakes** | Supervisor, North Shore | Signatures, who is drowning, the claims of an adjuster who has left |
| **Kayla Simms** | Intake | "Who's calling?", and new claims to hand on |
| **Helen Strand** | Auditor | What is worth a look, and the history |

## What to try first

1. **Priya**: press <kbd>3</kbd> on the morning screen. The claim warns that the same loss is open twice (26-0143 and 26-0267).
2. **Priya**: open 26-0145, press <kbd>p</kbd>, then <kbd>Enter</kbd>. The balance is filled in; the ledger, reserve and history follow. Press <kbd>s</kbd> to close it.
3. **Priya**: on any claim, pay more than $7,500 and see it go to Marian. Try to close the claim while it waits.
4. **Marian**: sign it (<kbd>y</kbd>) or send it back (<kbd>d</kbd>) with a reason. The reason tops Priya's morning, and until a signature is given Priya can't get money out on that claim in smaller pieces.
5. **Marian**: under "Nobody is working these", select all, then **Hand to… → Share out evenly**. You see what each desk will have before it happens, and can undo it.
6. **Anyone**: press <kbd>/</kbd> and type half a name (`nune` finds Núñez), a name heard wrong (`nickersen`), the last four of a policy (`9413`), or a phone number.
7. **Claims list**: <kbd>x</kbd> and <kbd>J</kbd> select; <kbd>a</kbd> hands over, <kbd>s</kbd> sets status, <kbd>t</kbd> writes one note on all; <kbd>e</kbd> exports exactly what is shown; <kbd>v</kbd> keeps the filters; <kbd>c</kbd> chooses columns.
8. **Numbers**: click any figure. The rows behind it open below, with their total. The old monthly report is there too, by office (by adjuster for a supervisor), ready to export.
9. **The diary**: on a claim press <kbd>f</kbd>, pick a day and say what for. It comes back on that morning with your words on it.
10. **Kayla**, on a claim somebody rings about, presses <kbd>w</kbd>: the adjuster sees "has been asking where it stands" at the top of their day.
11. **Photos and papers**: drag a photo onto a claim, or press <kbd>u</kbd>. Intake sees only what intake attached.
12. **Two people, one claim**: open the same claim in two tabs, signed in as two people (each tab keeps its own). Each sees the other there. Start changing the reserve in one, change it in the other, then save the first: nothing is overwritten.

<kbd>?</kbd> lists every key.

## The rules, and the calls made where the brief left room

All of it is enforced on the server (`server/actions.ts`), for the screens, the bulk actions and the API alike.

- **Who sees what.** Adjusters open their own claims, and their office's claims that nobody has yet. Supervisors see their team's (by office). Intake sees every claim, without payments. Auditors see everything, and every change to the books is refused (their own saved list views are the one thing they keep). Another adjuster's claim shows on a customer's page as one line: enough to know whom to ask.
- **Cover** is worked out each time: the loss date inside the policy's dates, and that kind of loss on the policy.
- **Claims are given to adjusters** of the claim's own office, and money goes out only on a claim somebody holds.
- **The limit** counts what has been paid less what came back, plus what is waiting for a signature.
- **Intake** is shown each claim as if no money had moved: no payments, and nothing worked out from them. The API does return the money set aside, as specified, so a reserve that falls is something intake can see.
- **A second signature** must come from a supervisor who could pay that amount alone, and never from whoever entered it. A supervisor from another office can only sign when nobody in the claim's own office can (more than $50,000 in North or South Shore); they may read that one claim, and sign or send back, while it waits.
- **Sent back means stopped.** After a supervisor sends a payment back, the same person's next payments on that claim wait for a signature whatever their size, until one is given. Payments that stay under somebody's limit one by one but pass it together (since the move) are listed for the supervisor.
- **Deciding, closing and reopening ask first**, and record which way and why. A claim decided "we don't pay" takes no payment until it is put back to open. Starting a claim is one key. Bulk changes show what they will do and can be undone while nothing else has happened to the claim.
- **A second press** is asked for on the screen before paying more than the estimate less the deductible, the same amount to the same payee twice, a claim with no estimate, or one that may be a double. The policy limit is what the server enforces.
- **Reserve.** Paying from the screen offers to take the amount off the money set aside (ticked by default). The bare API does not change the reserve unless sent `"releaseReserve": true`. Closing a claim releases what is left, and reopening it brings that back. The screen warns about a reserve larger than the policy pays; the API accepts it.
- **The same payment twice** is one payment: the same `key` returns the first one. The screens also say what had gone out when a payment form was opened, so two people can't both pay the same balance.
- **Overdue** is counted as the old report did. A diary date does not change it; it only changes what a person is shown first.
- **The clock** starts on 2 December 2026, the morning after the data was taken out.
- **History** is append-only: the database refuses updates and deletes, and each entry is chained to the one before by hash, which auditors can check on the History page.

API, beyond what was asked for: `GET /api/claims`, `POST /api/claims` (intake opens one), `POST /api/claims/:id/notes`, `POST /api/claims/:id/recoveries`, `POST /api/payments/:id/stop`, `PATCH /api/customers/:id`, `POST /api/claims/:id/files`, `GET /api/files/:id`, `DELETE /api/files/:id`, `POST /api/bulk`, `POST /api/undo/:batch`, and read endpoints for the screens.

## The film

`/?film=1` runs on a private, in-memory copy of the freshly imported data, so it starts from the same morning every time and keeps nothing. A scripted pointer and keyboard use the real screens: three claims from the list to done, the unworked claims shared out, the numbers, and a search. The music and sounds are made in the page with WebAudio. A browser that blocks sound until a click will play it from the first click.

## What is not here

- **Customers and policies can't be added, and policies can't be edited.** A customer's name and contact details can be corrected. Intake works from the policies that came across.
- **Attachments** are photos, PDFs and plain text up to 10 MB, kept inside the database. The old program had none, so claims start without any. No letters are written or sent from here.
- **No sign-in security**, as asked: anybody can be anybody.
- **Money above $75,000** in one payment can be entered, but no supervisor here can sign it. It waits; the form says so.
- **Notes hidden from intake** are picked out by their wording (see DATA.md).
- "Who else is looking" and changes by others arrive within about three seconds on a claim, and within twenty on a morning (the pages ask; the server doesn't push).
- Built for a desk: laptop widths and up. There is no phone layout.
- Tested in Chromium only.
- **The clock is fixed to the data.** Dates typed or stamped in the portal run from 2 December 2026, whatever the machine says.
- The film was checked by recording it headless and rendering its soundtrack offline; nobody has listened to it through speakers.
- Premium has no history in the old data, so losses against premium uses today's premium for past years.

## Where things are

`server/` the importer, rules and API · `web/src/` the screens (React) and `web/src/film/` · `shared/` types and formats used by both · `tests/` black-box tests of the rules · `seed/` what came out of the old program · `DATA.md` what was wrong with it.
