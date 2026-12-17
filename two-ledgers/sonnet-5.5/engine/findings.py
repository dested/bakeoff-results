"""What is not an ordinary Friday-afternoon mistake. Only fires on evidence that is hard to get by accident."""
import re
from collections import Counter, defaultdict

from model import money, similar
from recon import fd, plural

LIMIT = 100000  # "Anything over $1,000 needs my signature as well."


def pattern_of(ref):
    return re.sub(r"[A-Za-z]", "A", re.sub(r"\d", "9", ref))


def names_list(xs):
    xs = list(xs)
    if len(xs) <= 1:
        return "".join(xs)
    return ", ".join(xs[:-1]) + " and " + xs[-1]


def find_all(R):
    out = []
    out += insider_account(R)
    out += mixed_accounts(R, {i for f in out for i in f["bank"]})
    out += unbanked_checks(R)
    out += unknown_payee(R)
    out += check_for_more(R)
    out += wage_count(R)
    out.sort(key=lambda f: -f["severity"])
    for i, f in enumerate(out):
        f["id"] = f"F{i + 1}"
    return out


def insider_account(R):
    """A vendor paid at an account that also receives a staff member's expense refunds."""
    person_acct = {}
    for l in R.bank:
        if l.kind == "transfer":
            who, _ = R.vendor_for(l)
            if who in R.people:
                person_acct.setdefault(l.last4, who)
    groups = defaultdict(list)
    for l in R.bank:
        if l.kind != "transfer":
            continue
        who, _ = R.vendor_for(l)
        if who and who not in R.people and l.last4 in person_acct and person_acct[l.last4] != who:
            groups[(who, l.last4)].append(l)
    res = []
    for (vendor, acct), ls in groups.items():
        person = person_acct[acct]
        if len(ls) < 2:
            continue
        ls.sort(key=lambda x: x.date)
        ents = []
        for l in ls:
            m = R.mb.get(l.id)
            if m:
                ents += [R.E[i] for i in m.books if i in R.E]
        total = -sum(l.c for l in ls)
        # the vendor's other payments
        others = [l for l in R.bank if l.kind == "transfer" and l.last4 != acct and R.vendor_for(l)[0] == vendor]
        other_accts = Counter(l.last4 for l in others)
        other_total = -sum(l.c for l in others)
        other_ents = []
        for l in others:
            m = R.mb.get(l.id)
            if m:
                other_ents += [R.E[i] for i in m.books if i in R.E]
        person_lines = [l for l in R.bank if l.kind == "transfer" and l.last4 == acct and R.vendor_for(l)[0] == person]
        enter = Counter(e.by for e in ents)
        enter_other = Counter(e.by for e in other_ents)
        top_by, top_n = (enter.most_common(1)[0] if enter else (None, 0))
        first_name = person.split()[0]
        evid = []
        evid.append({"text": f"The same account number, {acct}, is on {plural(len(person_lines), 'transfer')} labelled {person_lines[0].payer.title() if person_lines else person}, which are {person}'s expense refunds.",
                     "bank": [l.id for l in person_lines], "books": []})
        if other_accts:
            usual, nusual = other_accts.most_common(1)[0]
            evid.append({"text": f"{vendor}'s other {plural(len(others), 'payment')} ({money(other_total)}) all went to the account ending {usual}.",
                         "bank": [l.id for l in others], "books": []})
        if top_by and top_n == len(ents) and len(ents) >= 2:
            lead = f"{plural(len(ents), 'bill')} " + ("were" if len(ents) > 1 else "was") + f" written down by {top_by.title()}"
            if other_ents:
                lead += f", and none of the other {len(other_ents)} {vendor} bills were" if enter_other.get(top_by, 0) == 0 else f", against {enter_other.get(top_by, 0)} of the other {len(other_ents)}"
            evid.append({"text": lead + ".", "bank": [], "books": [e.id for e in ents]})
        amts = [-l.c for l in ls]
        if amts and max(amts) < LIMIT:
            evid.append({"text": f"Every one is under $1,000, the limit above which you sign as well: from {money(min(amts))} to {money(max(amts))}.",
                         "bank": [l.id for l in ls], "books": []})
        pats = Counter(pattern_of(e.ref) for e in ents if e.ref)
        opats = Counter(pattern_of(e.ref) for e in other_ents if e.ref)
        if pats and opats and not (set(pats) & set(opats)):
            ex = ", ".join(e.ref for e in ents[:3] if e.ref)
            exo = ", ".join(e.ref for e in other_ents[:3] if e.ref)
            evid.append({"text": f"The bill numbers have a different look from {vendor}'s others ({ex} ... against {exo} ...).", "bank": [], "books": [e.id for e in ents]})
        if ents:
            gaps = sorted(l.date for l in ls)
            evid.append({"text": f"They run from {fd(gaps[0])} to {fd(gaps[-1])}, roughly every {max(1, round((gaps[-1] - gaps[0]).days / max(1, len(gaps) - 1)))} days.", "bank": [], "books": []})
        title = f"{plural(len(ls), 'payment')} to {vendor} went to the same account as {person}'s expense refunds"
        summary = (f"{plural(len(ls), 'transfer')} labelled {vendor}, {money(total)} in all, went to the account ending {acct}, "
                   f"the account {person}'s expense refunds are paid into.")
        caveat = (f"What the files do not show: the bank only prints the last four digits, so this is the same account number, not a name. "
                  f"There may be an innocent reason, and {first_name} should get to explain it. The way to settle it is to ask {vendor} whether they sent the bills "
                  + ", ".join(e.ref for e in ents[:7] if e.ref) + f", and to ask {first_name} whose account {acct} is.")
        res.append({
            "severity": 100 + min(len(ls), 20),
            "kind": "insider_account",
            "title": title[0].upper() + title[1:],
            "person": person,
            "summary": summary,
            "evidence": evid,
            "caveat": caveat,
            "bank": [l.id for l in ls],
            "books": [e.id for e in ents],
            "amount": total,
        })
    return res


def unbanked_checks(R):
    """Several customer entries that never reached the bank, all written by one person."""
    end = max(l.date for l in R.bank)
    ents = [R.E[i] for i, v in R.open_books.items()
            if v["cat"] == "missing" and R.E[i].kind == "invoice paid" and (end - R.E[i].date).days > 30 and i not in R.dups_books]
    if len(ents) < 3:
        return []
    c = Counter(e.by for e in ents)
    by, n = c.most_common(1)[0]
    if n < 3 or n / len(ents) < 0.8:
        return []
    mine = [e for e in ents if e.by == by]
    total = sum(e.c for e in mine)
    return [{
        "severity": 60,
        "kind": "unbanked",
        "title": f"{plural(n, 'customer payment')} written down by {by.title()} never reached the bank",
        "person": by.title(),
        "summary": f"{plural(n, 'customer payment')} ({money(total)}) were written down as received and have no bank line, and {n} of the {len(ents)} like that were written down by {by.title()}.",
        "evidence": [{"text": f"{e.who} {e.ref}, {money(e.c)}, written down {fd(e.date)}.", "bank": [], "books": [e.id]} for e in mine],
        "caveat": "Customers' checks wait in the drawer for a while before they are banked; ask whether these are still there.",
        "bank": [],
        "books": [e.id for e in mine],
        "amount": total,
    }]


def notes(R):
    """Things worth knowing that are not wrongdoing."""
    out = []
    # a vendor that changed account for good
    byv = defaultdict(list)
    for l in R.bank:
        if l.kind == "transfer":
            who, _ = R.vendor_for(l)
            if who and who not in R.people:
                byv[who].append(l)
    for vendor, ls in byv.items():
        ls.sort(key=lambda x: x.date)
        seq = [l.last4 for l in ls]
        cnt = Counter(seq)
        if len(cnt) == 2:
            a, b = seq[0], seq[-1]
            if a != b:
                k = max(i for i, x in enumerate(seq) if x == a)
                if all(x == a for x in seq[: k + 1]) and all(x == b for x in seq[k + 1:]) and len(seq) - k - 1 >= 2:
                    new = ls[k + 1:]
                    out.append({
                        "kind": "account_change",
                        "title": f"{vendor} is being paid at a new account since {fd(new[0].date)}",
                        "text": (f"Until {fd(ls[k].date)} the {k + 1} payments went to the account ending {a}. From {fd(new[0].date)} the {len(new)} payments ({money(-sum(l.c for l in new))}) went to {b}, and stayed there. "
                                 f"Nothing in the books says why. If {vendor} did not tell you they moved banks, phone them on a number you already have before the next payment."),
                        "bank": [l.id for l in ls],
                        "books": [],
                    })
    # recurring debits nobody wrote down
    for payer in sorted({l.payer for l in R.bank if l.kind == "debit"}):
        ls = [l for l in R.bank if l.kind == "debit" and l.payer == payer and l.id in R.open_bank]
        if len(ls) >= 3:
            out.append({
                "kind": "recurring_debit",
                "title": f"{payer.title()} has taken {money(-ls[0].c)} a month since {fd(ls[0].date)}, and it is not in the books",
                "text": f"{plural(len(ls), 'direct debit')} ({money(-sum(l.c for l in ls))}) and no entry for any of them. The bank does not say what it is for. Somebody signed up for it; find out who and whether it is still wanted.",
                "bank": [l.id for l in ls], "books": [],
            })
    # paid twice
    for lid, tid in sorted(R.dups_bank.items()):
        l = R.B[lid]
        t = R.B[tid]
        if l.c < 0:
            out.append({
                "kind": "paid_twice",
                "title": f"{l.payer.title()} was paid {money(-l.c)} twice",
                "text": f"On {fd(t.date)} and again on {fd(l.date)}. The books show one bill. Ask them for a credit or a refund of {money(-l.c)}.",
                "bank": [tid, lid], "books": R.mb[tid].books,
            })
    return out


def unknown_payee(R):
    """Money left the account to someone the books have never heard of."""
    groups = defaultdict(list)
    for lid, info in R.open_bank.items():
        l = R.B[lid]
        if l.kind == "transfer" and l.c <= -10000 and lid not in R.dups_bank and R.vendor_for(l)[0] is None:
            groups[(l.payer, l.last4)].append(l)
    res = []
    for (payer, acct), ls in groups.items():
        total = -sum(l.c for l in ls)
        res.append({
            "severity": 70,
            "kind": "unknown_payee",
            "title": f"{plural(len(ls), 'transfer')} to {payer.title()} that the books know nothing about",
            "person": None,
            "summary": f"{money(total)} left the account in {plural(len(ls), 'transfer')} to {payer.title()} (account ending {acct}). Nobody in the books is called that, and there is no entry for any of them.",
            "evidence": [{"text": f"{fd(l.date)}: {money(-l.c)}", "bank": [l.id], "books": []} for l in ls],
            "caveat": "A payee the bindery has never dealt with is not proof of anything, but somebody set this transfer up. Ask who.",
            "bank": [l.id for l in ls], "books": [], "amount": total,
        })
    return res


def check_for_more(R):
    """A check we wrote that the bank cashed for more than the books say."""
    res = []
    for m in R.matches:
        if m.rule == "check" and m.diff < 0 and len(m.bank) == 1 and len(m.books) == 1:
            l, e = R.B[m.bank[0]], R.E[m.books[0]]
            from recon import Recon
            if R.typo_like(l.c, e.c):
                continue
            res.append({
                "severity": 55, "kind": "check_more",
                "title": f"Check {l.chk} was cashed for {money(-m.diff)} more than was written down",
                "person": None,
                "summary": f"The books say {money(-e.c)} to {e.who}; the bank paid {money(-l.c)}. The difference is not a typing slip.",
                "evidence": [{"text": f"Check {l.chk}, written down {fd(e.date)} by {e.by.title()}, cashed {fd(l.date)}.", "bank": [l.id], "books": [e.id]}],
                "caveat": "Ask the bank for an image of the check and compare the amount and the handwriting.",
                "bank": [l.id], "books": [e.id], "amount": -m.diff,
            })
    return res


def mixed_accounts(R, covered):
    """A supplier paid at a second account that is mixed in with the usual one, whose bills one person wrote down."""
    byv = defaultdict(list)
    for l in R.bank:
        if l.kind == "transfer":
            who, _ = R.vendor_for(l)
            if who and who not in R.people:
                byv[who].append(l)
    res = []
    for vendor, ls in byv.items():
        ls.sort(key=lambda x: x.date)
        accts = Counter(l.last4 for l in ls)
        if len(accts) < 2:
            continue
        main = accts.most_common(1)[0][0]
        mains = [l for l in ls if l.last4 == main]
        for a, cnt in accts.items():
            if a == main or cnt < 3:
                continue
            sec = [l for l in ls if l.last4 == a]
            if any(l.id in covered for l in sec):
                continue
            if not (any(m.date > sec[0].date for m in mains) and any(m.date < sec[-1].date for m in mains)):
                continue  # a clean move to a new account is a different thing
            ents = [R.E[i] for l in sec for i in (R.mb[l.id].books if l.id in R.mb else [])]
            others = [R.E[i] for l in mains for i in (R.mb[l.id].books if l.id in R.mb else [])]
            if len(ents) < 3:
                continue
            by, n = Counter(e.by for e in ents).most_common(1)[0]
            if n / len(ents) < 0.8:
                continue
            share = sum(1 for e in others if e.by == by) / max(1, len(others))
            if share > 0.15:
                continue
            under = all(-l.c < LIMIT for l in sec)
            total = -sum(l.c for l in sec)
            evid = [
                {"text": f"{vendor}'s other {plural(len(mains), 'payment')} went to the account ending {main}; these {len(sec)} went to {a}, mixed in between them.", "bank": [l.id for l in sec], "books": []},
                {"text": f"{plural(n, 'bill')} of the {len(ents)} {'was' if n == 1 else 'were'} written down by {by.title()}; {by.title()} wrote down {sum(1 for e in others if e.by == by)} of the other {len(others)}.", "bank": [], "books": [e.id for e in ents]},
            ]
            if under:
                evid.append({"text": f"Every one is under $1,000, the limit above which you sign as well.", "bank": [l.id for l in sec], "books": []})
            res.append({
                "severity": 80, "kind": "mixed_accounts",
                "title": f"{plural(len(sec), 'payment')} to {vendor} went to a second account",
                "person": by.title(),
                "summary": f"{money(total)} of the payments labelled {vendor} went to the account ending {a} instead of {main}, and they come in alongside the normal ones.",
                "evidence": evid,
                "caveat": f"The files do not say whose account {a} is. Ask {vendor} whether it is theirs and whether they sent those bills.",
                "bank": [l.id for l in sec], "books": [e.id for e in ents], "amount": total,
            })
    return res


def wage_count(R):
    """The wages go to a different number of people than they usually do."""
    ws = [l for l in R.bank if l.kind == "wages" and l.ninv]
    if len(ws) < 4:
        return []
    mode, _ = Counter(l.ninv for l in ws).most_common(1)[0]
    odd = [l for l in ws if l.ninv != mode]
    if not odd or len(odd) > len(ws) // 2:
        return []
    more = [l for l in odd if l.ninv > mode]
    if not more:
        return []
    ents = [R.E[i] for l in more for i in (R.mb[l.id].books if l.id in R.mb else [])]
    first = min(l.date for l in more)
    return [{
        "severity": 65, "kind": "wage_count",
        "title": f"Wages went to {more[0].ninv} people in {plural(len(more), 'month')}, not the usual {mode}",
        "person": None,
        "summary": f"From {fd(first)} the bank shows {more[0].ninv} wage payments where every other month shows {mode}.",
        "evidence": [{"text": f"{fd(l.date)}: {l.text}, {money(-l.c)}.", "bank": [l.id], "books": R.mb[l.id].books if l.id in R.mb else []} for l in more],
        "caveat": f"Somebody may simply have started work. If nobody did, someone is being paid who is not on the staff. The payroll list for those months settles it.",
        "bank": [l.id for l in more], "books": [e.id for e in ents], "amount": -sum(l.c for l in more),
    }]
