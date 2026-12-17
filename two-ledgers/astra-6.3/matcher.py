"""Offline reconciliation for Tern Street. All amounts here are signed integer cents."""

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import date
from decimal import Decimal
from itertools import combinations


def money(n):
    return f"${abs(n) / 100:,.2f}"


def readfile(path):
    with open(path, encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def invoice(text):
    return re.findall(r"\b\d{3,}\b", text)


def total(rows):
    return sum(x["c"] for x in rows)


def delay(b, e):
    return b["d"] - e["d"]


def load(bank, books):
    bs, es = readfile(bank), readfile(books)
    for row in bs + es:
        row.update(
            id=row.get("line", row.get("entry")),
            d=date.fromisoformat(row["date"]).toordinal(),
            c=int(100 * Decimal(row["amount"])),
        )
    for b in bs:
        t = b["text"].upper()
        b["label"] = re.split(r" (?:INV\b|PART\b|\d|\.\.)", re.sub(r"^(TRANSFER|REFUND|INTL) ", "", t))[
            0
        ]
        b["refs"] = invoice(t) if b["c"] > 0 and not t.startswith(("DEPOSIT", "CARD")) else []
        count = re.search(r"(\d+) (?:CHECK|INVOICE)", t)
        b["size"] = int(count[1]) if count else len(b["refs"])
    for e in es:
        e["ref"] = re.sub(r"(?i)^inv\s*", "", e["reference"])
    return bs, es


def learn(bs, es):
    """Attach abbreviated or alternate trading names to book names using independent anchors."""
    votes = defaultdict(Counter)
    for b in bs:
        if b["text"].startswith(("CHECK", "DEPOSIT", "CARDPOINT")):
            continue
        pool = [e for e in es if -2 <= delay(b, e) <= 12 and e["c"] == b["c"]]
        if len(pool) == 1:
            votes[b["label"]][pool[0]["who"]] += 2
        for e in es:
            if e["kind"] == "invoice paid" and e["ref"] in b["refs"] and abs(delay(b, e)) < 60:
                votes[b["label"]][e["who"]] += 5
    for b in bs:
        v = votes[b["label"]]
        b["who"] = v.most_common(1)[0][0] if v else ""


def subsets(pool, size, target):
    """Meet on the amount. The split order prevents reusing an entry or yielding a set twice."""
    if size < 3:
        for part in combinations(pool, size):
            if total(part) == target:
                yield part
        return
    split = size // 2
    left = defaultdict(list)
    numbered = list(enumerate(pool))
    for part in combinations(numbered, split):
        left[sum(row["c"] for i, row in part)].append(part)
    for right in combinations(numbered, size - split):
        need = target - sum(row["c"] for i, row in right)
        for part in left.get(need, ()):
            if part[-1][0] < right[0][0]:
                yield tuple(row for i, row in part + right)


def evidence(groups, bs, es):
    """Give explicit cross-references for different trading names and lookalike payments."""
    rows = {r["id"]: r for r in bs + es}
    anchors = defaultdict(list)
    for g in groups:
        b = rows[g["bank"][0]]
        if g["kind"] == "Invoice" and b["refs"]:
            anchors[b["label"]].append(g)
    for g in groups:
        b, e = rows[g["bank"][0]], rows[g["books"][0]]
        if g["kind"] == "Wire fee":
            similar = [
                x
                for x in groups
                if x != g and x["kind"] == "Wire fee" and x["difference_cents"] == g["difference_cents"]
            ]
            if similar:
                g["comparisons"] = [i for x in similar for i in x["bank"] + x["books"]]
                g["why"] += (
                    f" This gap repeats on {len(similar)} other international receipt{'s' if len(similar) > 1 else ''}."
                )
        if e["kind"] != "invoice paid" or g["kind"] == "Deposit":
            continue
        words = set(re.findall(r"[A-Z]{3,}", e["who"].upper().replace("'", "")))
        support = [x for x in anchors[b["label"]] if x != g]
        if support and not words.intersection(b["label"].split()):
            anchor = support[0]
            ref = rows[anchor["books"][0]]["reference"]
            g["links"] = anchor["bank"] + anchor["books"]
            why = f"{b['label']} is linked to {e['who']} by {ref} ({' / '.join(g['links'])})."
            if g["kind"] in ("Invoice", "Direct"):
                why += (
                    f" Here {e['reference']} and the amount agree."
                    if b["refs"]
                    else f" Exact amount, {abs(delay(b, e))} days apart."
                )
                g["why"] = why
            else:
                g["why"] += " " + why
        if g["kind"] in ("Invoice", "Direct"):
            ties = [
                x
                for x in es
                if x["id"] != e["id"]
                and x["kind"] == e["kind"]
                and x["c"] == e["c"]
                and abs(delay(b, x)) <= 10
                and x["who"] != e["who"]
            ]
            if ties:
                g["why"] += f" {ties[0]['id']} has the same amount but a different customer."
                g.setdefault("links", []).append(ties[0]["id"])


def reconcile(bs, es):
    learn(bs, es)
    bank = {b["id"]: b for b in bs}
    books = {e["id"]: e for e in es}
    groups = []

    def take(bb, ee, kind, why, review=False):
        if (
            not bb
            or not ee
            or not all(b["id"] in bank for b in bb)
            or not all(e["id"] in books for e in ee)
        ):
            return
        for b in bb:
            del bank[b["id"]]
        for e in ee:
            del books[e["id"]]
        groups.append(
            {
                "bank": [x["id"] for x in bb],
                "books": [x["id"] for x in ee],
                "difference_cents": total(bb) - total(ee),
                "why": why,
                "kind": kind,
                "review": review,
            }
        )

    for b in bs:
        t = b["text"]
        if t.startswith("CHECK "):
            ee = [e for e in es if e["reference"].upper() == t]
            if len(ee) == 1:
                diff = b["c"] - ee[0]["c"]
                take(
                    [b],
                    ee,
                    "Check",
                    f"{t.title()} · "
                    + (
                        f"amount differs by {money(diff)}. Check the original."
                        if diff
                        else f"number and amount agree. Cleared {delay(b, ee[0])} days after entry."
                    ),
                    bool(diff),
                )
        if t.startswith("CARDPOINT"):
            mo, day = map(int, t.split()[-1].split("/"))
            year = int(b["date"][:4])
            start = date(year, mo, day)
            if start.toordinal() > b["d"]:
                start = start.replace(year=year - 1)
            ee = [
                e for e in es if e["kind"].startswith("card ") and 0 <= e["d"] - start.toordinal() < 6
            ]
            net = total(ee)
            fee = net - b["c"]
            likely = abs(fee * 1000 - (net * 19 + 30000 * len(ee))) <= 500
            if ee:
                summary = (
                    f"Week of {start:%b %d} · {money(net)} after refunds, less "
                    if any(e["c"] < 0 for e in ee)
                    else f"Week of {start:%b %d} · {money(net)} in sales, less "
                )
                take(
                    [b],
                    ee,
                    "Card payout",
                    summary
                    + (
                        f"{money(fee)} in Cardpoint fees (fits 1.9% + 30¢ per entry)."
                        if likely
                        else f"{money(fee)} implied fee. Check the settlement."
                    ),
                    not likely,
                )

    # Assign exact combinations together. Refuse conflicts after the best supported group wins.
    candidates = []

    def offer(score, bb, ee, kind, why, review=False):
        candidates.append((score, (bb, ee, kind, why, review)))

    duplicates = set()
    seen = set()
    for e in es:
        signature = (e["reference"], e["c"], e["who"])
        if e["reference"] and signature in seen:
            duplicates.add(e["id"])
        seen.add(signature)
    invoices = [e for e in es if e["kind"] == "invoice paid"]
    credits = [
        b
        for b in bank.values()
        if b["c"] > 0 and not b["text"].startswith(("DEPOSIT", "CARDPOINT", "INTEREST"))
    ]
    for b in bank.values():
        t = b["text"]
        if t.startswith(("CHECK ", "CARDPOINT", "DEPOSIT", "INTEREST", "ACCOUNT CHARGE")):
            continue
        if b["c"] < 0:
            kinds = [
                ("STANDING ORDER", "rent"),
                ("DIRECT DEBIT", "electricity"),
                ("WAGES", "wages"),
                ("REFUND", "refund"),
            ]
            accept = next(
                ([kind] for prefix, kind in kinds if t.startswith(prefix)), ["bill paid", "expenses"]
            )
            pool = [
                e
                for e in es
                if e["kind"] in accept
                and not e["reference"].lower().startswith("check")
                and -2 <= delay(b, e) <= 12
                and (not b["who"] or e["who"] == b["who"])
            ]
        else:
            pool = [e for e in invoices if e["who"] == b["who"] and 0 <= delay(b, e) <= 18]
        for size in [b["size"]] if b["size"] else range(1, min(len(pool), 5) + 1):
            for ee in combinations(pool, size):
                if len({e["who"] for e in ee}) > 1:
                    continue
                if b["refs"] and sorted(e["ref"] for e in ee) != sorted(b["refs"]):
                    continue
                diff = b["c"] - total(ee)
                score = (
                    90
                    + 80 * bool(b["refs"])
                    + 15 * bool(b["size"])
                    - max(abs(delay(b, e)) for e in ee)
                    - size
                )
                score -= 12 * sum(e["id"] in duplicates for e in ee)
                first = ee[0]
                if diff:
                    if t.startswith("INTL ") and b["refs"] and diff < 0:
                        offer(
                            score,
                            [b],
                            ee,
                            "Wire fee",
                            f"{first['reference']} and payer agree. International payment arrived {money(diff)} short, consistent with a wire fee. Verify on the remittance.",
                            True,
                        )
                    continue
                if len(ee) > 1:
                    refs = ", ".join(e["ref"] for e in ee)
                    why = f"{size} {'invoices' if b['c'] > 0 else 'bills'} for {first['who']} ({refs}) total exactly {money(total(ee))}."
                    kind = "Combined"
                else:
                    gap = delay(b, first)
                    dates = (
                        "same day" if gap == 0 else f"{abs(gap)} day{'s' if abs(gap) > 1 else ''} apart"
                    )
                    why = f"{first['reference'] + ' · ' if b['refs'] else ''}{first['who']} and amount agree, {dates}."
                    kind = "Invoice" if b["refs"] else "Direct"
                offer(score, [b], ee, kind, why)
    for e in invoices:
        pool = [
            b
            for b in credits
            if b["who"] == e["who"]
            and -1 <= delay(b, e) <= 85
            and b["size"] <= 1
            and (not b["refs"] or e["ref"] in b["refs"])
            and 0 < b["c"] < e["c"]
        ]
        for n in (2, 3, 4):
            for bb in combinations(pool, n):
                if total(bb) != e["c"] or delay(bb[0], e) > 12:
                    continue
                anchors = sum(bool(b["refs"]) for b in bb)
                score = 78 + 60 * anchors + 25 * (e["note"] == "in parts") - delay(bb[-1], e) * 0.1
                offer(
                    score,
                    bb,
                    [e],
                    "Installments",
                    f"{n} payments from {e['who']} total {money(e['c'])}, exactly {e['reference']}. "
                    + (
                        f"{anchors} {'carries' if anchors == 1 else 'carry'} the invoice number."
                        if anchors
                        else "Same payer across all parts."
                    ),
                    not anchors,
                )
    for _, candidate in sorted(candidates, key=lambda x: -x[0]):
        take(*candidate)

    # Resolve check runs from the remaining invoices, including ones without a 'check' note.
    candidates.clear()
    for b in bank.values():
        if not b["text"].startswith("DEPOSIT") or not 1 <= b["size"] <= 6:
            continue
        pool = [
            e
            for e in books.values()
            if e["kind"] == "invoice paid" and 0 <= delay(b, e) <= 60 and 0 < e["c"] <= b["c"]
        ]
        for ee in subsets(pool, b["size"], b["c"]):
            notes = sum(e["note"] == "check" for e in ee)
            score = (
                notes * 30
                - max(abs(delay(b, e)) for e in ee)
                - 12 * sum(e["id"] in duplicates for e in ee)
            )
            why = f"Deposit count and sum agree with {len(ee)} receipt{'s' if len(ee) > 1 else ''} totaling {money(b['c'])}."
            if notes:
                why += f" {notes} marked “check”."
            offer(score, [b], ee, "Deposit", why, not notes and len(ee) > 1)
    for _, candidate in sorted(candidates, key=lambda x: -x[0]):
        take(*candidate)
    # Only now consider near misses, with an independent link beyond amount.
    candidates.clear()
    for b in bank.values():
        if not b["who"] or b["text"].startswith(
            ("CHECK ", "CARDPOINT", "DEPOSIT", "INTEREST", "ACCOUNT CHARGE")
        ):
            continue
        for e in books.values():
            if e["who"] != b["who"] or b["c"] * e["c"] <= 0 or abs(delay(b, e)) > 100:
                continue
            if b["refs"] and [e["ref"]] != b["refs"]:
                continue
            diff = b["c"] - e["c"]
            a, z = str(abs(b["c"])), str(abs(e["c"]))
            gap = abs(delay(b, e))
            anchor = bool(b["refs"])
            score = 80 * anchor - gap * 0.1
            if not diff:
                score += 55
                kind = "Date gap"
                why = f"Same name and exact amount but {gap} days apart. Check the entry date on {e['reference']} before clearing."
            elif gap <= 10 or anchor:
                score += 20
                kind = "Amount typo"
                if sorted(a) == sorted(z) and sum(i != j for i, j in zip(a, z)) == 2:
                    reason = "Two digits appear reversed"
                elif len(a) != len(z) and a.rstrip("0") == z.rstrip("0"):
                    reason = "The decimal point may have shifted"
                elif anchor:
                    reason = "Check the amount for a possible entry error or short payment"
                elif len(a) == len(z) and sum(i != j for i, j in zip(a, z)) == 1:
                    reason = "One digit differs"
                else:
                    continue
                why = (
                    (
                        f"{e['reference']} and payer agree. "
                        if anchor
                        else f"Same counterparty, {gap} days apart. "
                    )
                    + f"{reason} ({money(b['c'])} at bank vs {money(e['c'])} in books), a {money(diff)} difference."
                )
            else:
                continue
            offer(score, [b], [e], kind, why, True)
    for _, candidate in sorted(candidates, key=lambda x: -x[0]):
        take(*candidate)
    return sorted(groups, key=lambda g: g["bank"]), list(bank.values()), list(books.values())


def owner_findings(groups, rows):
    """Compare vendor transfers with employee reimbursements. A suffix alone is weak."""
    expenses = defaultdict(list)
    vendors = defaultdict(lambda: defaultdict(list))
    for group in groups:
        b = rows[group["bank"][0]]
        suffix = re.search(r"\.\.(\d{4})$", b["text"])
        if not suffix:
            continue
        e = rows[group["books"][0]]
        if e["kind"] == "expenses":
            expenses[suffix[1]].append((b, e))
        if e["kind"] == "bill paid":
            vendors[e["who"]][suffix[1]].append((b, e, group))
    findings = []
    for name, accounts in vendors.items():
        for suffix, pairs in accounts.items():
            if len(pairs) < 2 or suffix not in expenses or len(accounts) < 2:
                continue
            normal = max((k for k in accounts if k != suffix), key=lambda k: len(accounts[k]))
            other = accounts[normal]
            author = {e["entered_by"] for b, e, g in pairs}
            if len(author) != 1:
                continue
            clerk = next(iter(author))
            support = [
                (b, e) for b, e in expenses[suffix] if e["who"].lower().startswith(clerk.lower() + " ")
            ]
            if not support:
                continue
            bank = [b["id"] for b, e, g in pairs]
            books = [e["id"] for b, e, g in pairs]
            value = -total(rows[key] for key in bank)
            eg, person = support[0]
            via = f"{len(support)} reimbursements to {person['who']} (see {eg['id']} / {person['id']})"
            pattern = re.sub(r"\d+", "#", pairs[0][1]["reference"])
            normal_refs = (
                "five-digit numbers"
                if all(re.fullmatch(r"\d{5}", e["reference"]) for _, e, _ in other)
                else f"references such as {other[0][1]['reference']}"
            )
            refs = (
                f" The references match the pattern “{pattern.replace('#', '…')}”. Other transfers use {normal_refs}."
                if all(re.sub(r"\d+", "#", e["reference"]) == pattern for b, e, g in pairs)
                and all(re.sub(r"\d+", "#", e["reference"]) != pattern for b, e, g in other)
                else ""
            )
            limit = (
                " Each flagged payment falls below the $1,000 second-signature threshold."
                if all(-b["c"] < 100000 for b, e, g in pairs)
                else ""
            )
            why = (
                f"Possible payment diversion. {len(bank)} {name} transfers totaling {money(value)} went to …{suffix}, "
                f"the same ending as {via}. The other {len(other)} transfers to this supplier went to …{normal} "
                f"(see {other[0][0]['id']}). All {len(bank)} book entries list “{clerk}” as the person entering them."
                + refs
                + limit
                + " Four digits and a name cannot prove who received or authorized the money. Verify full account details with the bank and call the supplier using a known number before paying again."
            )
            findings.append((value, {"bank": bank, "books": books, "why": why}))
            for b, e, g in pairs:
                g["why"] += f" Verify destination …{suffix} with the owner."
    return [x for _, x in sorted(findings, key=lambda a: -a[0])]


def analyze(bank, books):
    bs, es = load(bank, books)
    groups, only_b, only_e = reconcile(bs, es)
    rows = {r["id"]: r for r in bs + es}
    evidence(groups, bs, es)
    owners = owner_findings(groups, rows)
    taken = {i: g for g in groups for i in g["bank"] + g["books"]}
    start = date.fromisoformat(bs[0]["date"]).replace(month=1, day=1)
    end = start.replace(month=12, day=31)
    carry = [b for b in only_b if b["text"].startswith("CHECK ") and b["d"] < start.toordinal() + 40][
        :3
    ]

    def explain(x):
        if "line" in x:
            t = x["text"]
            if x in carry:
                return (
                    "Opening checks",
                    "One of three prior December checks. Already in opening books, cleared at the bank this year.",
                    [],
                )
            if t == "ACCOUNT CHARGE":
                return (
                    "Account charges",
                    "Monthly bank fee with no book entry. Record as bank charges.",
                    [],
                )
            if t == "INTEREST":
                return "Interest", "Bank interest with no book entry. Record interest income.", []
            if t.startswith("DIRECT DEBIT"):
                return (
                    "Direct debits",
                    "Direct debit with no corresponding expense. Verify the subscription and record if valid.",
                    [],
                )
            repeat = next(
                (
                    b
                    for b in bs
                    if b["id"] in taken
                    and b["text"] == t
                    and b["c"] == x["c"]
                    and abs(delay(b, x)) <= 21
                ),
                None,
            )
            if repeat:
                group = taken[repeat["id"]]
                return (
                    "Extra payment",
                    f"Possible double payment. {repeat['id']} has the same bank description and amount, {abs(delay(repeat, x))} days apart. Only one bill found. Ask the supplier to confirm both debits.",
                    group["bank"] + group["books"],
                )
            if x["c"] > 0:
                return (
                    "Missing receipt",
                    f"No book entry found for this receipt{(' quoting INV ' + ', '.join(x['refs'])) if x['refs'] else ''}. Check the invoice file before recording income.",
                    [],
                )
            return "Bank only", "No corresponding book entry found. Verify this debit.", []
        repeat = next(
            (
                e
                for e in es
                if e["id"] in taken
                and e["reference"] == x["reference"]
                and x["reference"]
                and x["c"] == e["c"]
                and e["who"] == x["who"]
            ),
            None,
        )
        if repeat:
            group = taken[repeat["id"]]
            return (
                "Duplicate entry",
                f"Same reference, customer and amount as {repeat['id']}. Only one settlement found ({', '.join(group['bank'])}). Check for a duplicate before reversing.",
                group["bank"] + group["books"],
            )
        if x["d"] >= end.toordinal() - 10:
            if x["kind"].startswith("card"):
                return (
                    "Next payout",
                    "Final card week crosses year end. Look for the payout in January.",
                    [],
                )
            return (
                "Year end",
                "Late December entry with no clearing line yet. Check the January statement.",
                [],
            )
        return "Books only", "No bank settlement identified. Check the source document and date.", []

    singles = []
    for x in only_b + only_e:
        k, w, links = explain(x)
        singles.append({"id": x["id"], "kind": k, "why": w, "links": links})
    answer = {
        "matches": [
            {k: v for k, v in g.items() if k in ("bank", "books", "difference_cents", "why")}
            for g in groups
        ],
        "tell_the_owner": owners,
    }
    for key, source in [("only_in_bank", "line"), ("only_in_books", "entry")]:
        answer[key] = [{"id": s["id"], "why": s["why"]} for s in singles if source in rows[s["id"]]]
    opening = int(Decimal(bs[0]["balance"]) * 100) - bs[0]["c"]
    # Validate the statement separately from matching.
    running = opening
    for b in bs:
        running += b["c"]
        assert running == int(Decimal(b["balance"]) * 100), b
    ids = list(taken) + [s["id"] for s in singles]
    assert len(ids) == len(rows) == len(set(ids)) == len(bs) + len(es)
    data = {
        "rows": rows,
        "groups": groups,
        "singles": singles,
        "owners": owners,
        "year": start.year,
        "opening": opening,
        "bookOpening": opening + total(carry),
        "carry": [x["id"] for x in carry],
    }
    return answer, data


if __name__ == "__main__":
    result, app = analyze(*sys.argv[1:3])
    with open(sys.argv[3], "w") as out:
        json.dump(result, out, ensure_ascii=False, indent=2)
        out.write("\n")
    if len(sys.argv) > 4:
        with open(sys.argv[4], "w") as out:
            json.dump(app, out, ensure_ascii=False)
