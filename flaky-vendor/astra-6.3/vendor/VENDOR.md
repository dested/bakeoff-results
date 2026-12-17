# Tollgate

`bun vendor/vendor.ts --port 9000 --day vendor/day.json --hook http://127.0.0.1:<your port>/vendor/events --books books.json`

`--books` writes what Tollgate really did after every change. The real one doesn't have that. It is there for your own tests.

## What Tollgate says

| Request | Answer |
|---|---|
| `POST /charges` `{ "reference", "card", "amountCents" }` | 201 `{ id, reference, amountCents, status: "paid" }`, or 402 `{ status: "declined", reason }` |
| `GET /charges?reference=<reference>` | Every charge with that reference: `[{ id, reference, amountCents, status }]`, where `status` is `paid` or `refunded` |
| `GET /charges/<id>` | That charge |
| `POST /charges/<id>/refund` | `{ id, status: "refunded" }`. Refunding twice gives the money back once |

Tollgate doesn't compare references. Two requests with the same one are two charges.

It sends events to your hook: `{ "event": "charge.paid" | "charge.declined" | "charge.refunded", "id", "reference" }`. Answer with any 200.

Cards for testing: anything ending in `0000` is always refused. Every other card has money on it.

## What the last person found out

- It sometimes doesn't answer. I have waited 20 seconds. Whether it took the money is a coin toss.
- A charge I had given up on can still go through, but never later than **6 seconds** after I sent it.
- `GET /charges?reference=` has never been wrong, only late: a charge or a refund is in there within **2 seconds** of happening. Those two numbers hold on its worst days. I checked for a year.
- A 500 means nothing. Sometimes it took the money first.
- A 402 is usually right. I have seen one for a charge that went through.
- Now and then one request becomes two charges. The answer only tells you about one.
- Events come late, twice, in the wrong order or not at all. Some are simply wrong. I stopped believing them and only use them as a hint to go and look.
- When it is busy it says 429. When it is down it says 503 to everything, or nothing at all. The longest was most of a lunch break.
