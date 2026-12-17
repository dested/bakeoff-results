"""Tern Street Bindery - the bank statement against the books.

One year of bank lines, one year of book entries.  Works out which bank lines
are the same money as which book entries and says why, in plain words.

Standard library only.  No network.
"""

from __future__ import annotations

import csv
import re
from collections import defaultdict
from datetime import date, timedelta

# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------

_PUNCT = re.compile(r"[^A-Z0-9 ]+")
_SPACE = re.compile(r"\s+")


def norm(s):
    return _SPACE.sub(" ", _PUNCT.sub(" ", (s or "").upper())).strip()


def cents(x):
    s = str(x).strip().replace("$", "").replace(",", "")
    if s.startswith("(") and s.endswith(")"):
        s = "-" + s[1:-1]
    neg = s.startswith("-")
    s = s.lstrip("+-")
    if "." in s:
        whole, frac = s.split(".", 1)
        frac = (frac + "00")[:2]
    else:
        whole, frac = s, "00"
    v = int(whole or 0) * 100 + int(frac or 0)
    return -v if neg else v


def money(c):
    sign = "-" if c < 0 else ""
    c = abs(int(c))
    return "%s$%d.%02d" % (sign, c // 100, c % 100)


def plain(c):
    sign = "-" if c < 0 else ""
    c = abs(int(c))
    return "%s%d.%02d" % (sign, c // 100, c % 100)


def pday(s):
    y, m, d = (int(p) for p in str(s).strip().split("-"))
    return date(y, m, d)


def rows(path):
    with open(path, newline="", encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def several(n, word):
    return "%d %s%s" % (n, word, "" if n == 1 else "s")


def dayname(d):
    return d.strftime("%-d %b")


# --------------------------------------------------------------------------
# the two sides
# --------------------------------------------------------------------------

LEAD = ("STANDING ORDER", "DIRECT DEBIT", "TRANSFER", "REFUND", "CARDPOINT PAYOUT",
        "CARDPOINT", "DEPOSIT", "WAGES", "ACCOUNT CHARGE", "INTEREST", "CHECK", "INTL")

DROP = ("INV", "INVOICES", "PART", "CHECK", "DEPOSIT", "PAYOUT", "PAYMENTS",
        "ACCOUNT", "CHARGE", "INTEREST", "WAGES", "CARDPOINT", "TRANSFER",
        "REFUND", "STANDING", "ORDER", "DIRECT", "DEBIT", "INTL")


class Bank:
    __slots__ = ("id", "when", "day", "text", "amount", "balance", "vendor",
                 "inv", "check", "ninv", "part", "tag", "raw", "acct", "dupwhy")

    def __init__(self, r, invlo=2000, invhi=2999):
        self.dupwhy = None
        self.id = (r.get("line") or "").strip()
        self.when = (r.get("date") or "").strip()
        self.day = pday(self.when)
        self.text = (r.get("text") or "").strip()
        self.amount = cents(r.get("amount"))
        b = (r.get("balance") or "").strip()
        self.balance = cents(b) if b else None
        self.raw = r
        self.acct = None
        m = re.search(r"\.\.\s*(\d{3,4})", self.text)
        if m:
            self.acct = m.group(1)
        t = norm(re.sub(r"\.\.\s*\d{3,4}", " ", self.text))
        self.tag = t
        self.check = None
        m = re.search(r"\bCHECK\s+(\d+)\b", t)
        if m:
            self.check = m.group(1)
        self.inv = tuple(sorted({n for n in re.findall(r"\b(\d{4})\b", t)
                                 if invlo <= int(n) <= invhi and n != self.acct}))
        self.ninv = None
        m = re.search(r"\b(\d+)\s+INVOICES?\b", t)
        if m:
            self.ninv = int(m.group(1))
        self.part = None
        m = re.search(r"\bPART\s+(\d+)\b", t)
        if m:
            self.part = int(m.group(1))
        body = t
        for w in LEAD:
            body = re.sub(r"\b" + re.escape(w) + r"\b", " ", body)
        body = re.sub(r"\.\.\s*\d{3,4}", " ", body)
        for w in DROP:
            body = re.sub(r"\b" + re.escape(w) + r"\b", " ", body)
        body = re.sub(r"\d+", " ", body)
        self.vendor = _SPACE.sub(" ", body).strip()


class Book:
    __slots__ = ("id", "when", "day", "kind", "who", "ref", "amount", "by",
                 "note", "raw", "inv", "check", "vendor", "dupwhy")

    def __init__(self, r, invlo=2000, invhi=2999):
        self.dupwhy = None
        self.id = (r.get("entry") or "").strip()
        self.when = (r.get("date") or "").strip()
        self.day = pday(self.when)
        self.kind = (r.get("kind") or "").strip()
        self.who = (r.get("who") or "").strip()
        self.ref = (r.get("reference") or "").strip()
        self.amount = cents(r.get("amount"))
        self.by = (r.get("entered_by") or r.get("by") or "").strip()
        self.note = (r.get("note") or "").strip()
        self.raw = r
        rn = norm(self.ref)
        self.inv = tuple(sorted({n for n in re.findall(r"\b(\d{4})\b", rn)
                                 if invlo <= int(n) <= invhi})) if rn.startswith("INV") else ()
        self.check = None
        m = re.match(r"^CHECK\s+(\d+)$", rn) or (re.match(r"^(\d{3,5})$", rn)
                                                 if self.kind == "bill paid" else None)
        if m:
            self.check = m.group(1)
        self.vendor = norm(self.who)


def invoice_range(brows, erows):
    """Work out from the two files which four-digit numbers are invoice
    numbers, so a year numbered differently still works."""
    nums = []
    for r in brows:
        t = norm(re.sub(r"\.\.\s*\d{3,4}", " ", r.get("text") or ""))
        t = re.sub(r"\bCHECK\s+\d+\b", " ", t)
        nums += [int(n) for n in re.findall(r"\b(\d{4})\b", t)]
    for r in erows:
        rn = norm(r.get("reference") or "")
        if rn.startswith("INV"):
            nums += [int(n) for n in re.findall(r"\b(\d{4})\b", rn)]
    if not nums:
        return 2000, 2999
    return min(nums), max(nums)


def load(bank_path, books_path):
    brows, erows = rows(bank_path), rows(books_path)
    invlo, invhi = invoice_range(brows, erows)
    bank = [Bank(r, invlo, invhi) for r in brows]
    books = [Book(r, invlo, invhi) for r in erows]
    bank.sort(key=lambda b: (b.day, b.id))
    books.sort(key=lambda b: (b.day, b.id))
    return bank, books


# --------------------------------------------------------------------------
# names: the bank prints abbreviations, the books print the real name
# --------------------------------------------------------------------------

STOPWORDS = {"THE", "OF", "AND", "LLC", "INC", "LTD", "CO", "SHOP", "EVERYBODY"}


def toks(s):
    return [t for t in s.split() if t and t not in STOPWORDS]


def one_vs_other(x, y):
    if x == y:
        return True
    if len(x) == 1:
        return y.startswith(x)
    if len(y) == 1:
        return x.startswith(y)
    short, long = (x, y) if len(x) <= len(y) else (y, x)
    if len(short) < 2:
        return False
    it = iter(long)
    return all(ch in it for ch in short)


def name_agrees(a, b):
    ta, tb = toks(a), toks(b)
    if not ta or not tb:
        return False
    short, long = (ta, tb) if len(ta) <= len(tb) else (tb, ta)
    hits = 0
    for t in short:
        if any(one_vs_other(t, o) for o in long):
            hits += 1
    if hits < len(short):
        return False
    return any(one_vs_other(x, y) for x in ta for y in tb)


class Names:
    def __init__(self):
        self.bank_to_book = defaultdict(set)
        self.book_to_bank = defaultdict(set)
        self.book_vendors = set()
        self.bank_vendors = set()
        self._cache = {}

    def learn(self, bv, ev):
        if bv and ev:
            self.bank_to_book[bv].add(ev)
            self.book_to_bank[ev].add(bv)
            self._cache.pop(bv, None)

    def note(self, bank, books):
        self.bank_vendors = {b.vendor for b in bank}
        self.book_vendors = {e.vendor for e in books}

    def books_for(self, bv):
        got = self._cache.get(bv)
        if got is None:
            s = set(self.bank_to_book.get(bv, ()))
            s |= {ev for ev in self.book_vendors if name_agrees(bv, ev)}
            got = tuple(sorted(s))
            self._cache[bv] = got
        return got

    def banks_for(self, ev):
        got = self._cache.get("\x00" + ev)
        if got is None:
            s = set(self.book_to_bank.get(ev, ()))
            s |= {bv for bv in self.bank_vendors if name_agrees(bv, ev)}
            got = tuple(sorted(s))
            self._cache["\x00" + ev] = got
        return got

    def same(self, bv, ev):
        return ev in self.books_for(bv) or name_agrees(bv, ev)


# --------------------------------------------------------------------------
# subset sums
# --------------------------------------------------------------------------

def subsets(pool, target, k, cap=40):
    """Index tuples of `pool` of length k (or any length when k is None) that
    add up to target.  Smallest and earliest first."""
    n = len(pool)
    amt = [e[2] for e in pool]
    out = []
    if k == 1:
        return [(i,) for i in range(n) if amt[i] == target][:cap]
    pm = defaultdict(list)
    for i in range(n):
        ai = amt[i]
        if ai > target:
            continue
        for j in range(i + 1, n):
            s = ai + amt[j]
            if s <= target:
                pm[s].append((i, j))
    if k == 2:
        return [t for t in pm.get(target, [])][:cap]
    if k == 3:
        for i in range(n):
            if amt[i] >= target:
                continue
            for (j, l) in pm.get(target - amt[i], []):
                if i != j and i != l:
                    out.append((i, j, l))
        return out[:cap]
    if k == 4:
        for s, lst in pm.items():
            if s * 2 > target:
                continue
            other = pm.get(target - s)
            if not other:
                continue
            for (i, j) in lst:
                for (p, q) in other:
                    if len({i, j, p, q}) == 4:
                        out.append((i, j, p, q))
        return out[:cap]
    # any length up to 4
    for i in range(n):
        if amt[i] == target:
            out.append((i,))
    for (i, j) in pm.get(target, []):
        out.append((i, j))
    for i in range(n):
        if amt[i] >= target:
            continue
        for (j, l) in pm.get(target - amt[i], []):
            if i != j and i != l:
                out.append((i, j, l))
    for s, lst in pm.items():
        if s * 2 > target:
            continue
        other = pm.get(target - s)
        if not other:
            continue
        for (i, j) in lst:
            for (p, q) in other:
                if len({i, j, p, q}) == 4:
                    out.append((i, j, p, q))
    seen, res = set(), []
    for t in sorted(set(out), key=lambda t: (len(t), t)):
        if t in seen:
            continue
        seen.add(t)
        res.append(t)
        if len(res) >= cap:
            break
    return res


# --------------------------------------------------------------------------
# the reconciliation
# --------------------------------------------------------------------------

class Match:
    def __init__(self, bank, books, why, sure, tag, detail=None):
        self.bank = list(bank)
        self.books = list(books)
        self.why = why
        self.sure = sure
        self.tag = tag
        self.detail = detail or {}
        self._diff = 0

    @property
    def diff(self):
        return self._diff

    @diff.setter
    def diff(self, v):
        self._diff = v

    def as_dict(self):
        return {"bank": self.bank, "books": self.books,
                "difference_cents": self._diff, "why": self.why}


class Recon:
    def __init__(self, bank, books):
        self.bank = bank
        self.books = books
        self.bidx = {b.id: b for b in bank}
        self.eidx = {e.id: e for e in books}
        self.used_b = set()
        self.used_e = set()
        self.skip_b = set()
        self.skip_e = set()
        self.matches = []
        self.names = Names()
        self.notes = []
        self.dup_notes = []

    # -- plumbing ----------------------------------------------------------
    def take(self, bank, books, why, sure=True, tag="matched", detail=None):
        bank = [b for b in dict.fromkeys(bank) if b.id not in self.used_b]
        books = [e for e in dict.fromkeys(books) if e.id not in self.used_e]
        if not bank or not books:
            return None
        for b in bank:
            self.used_b.add(b.id)
        for e in books:
            self.used_e.add(e.id)
        sb = sum(b.amount for b in bank)
        se = sum(e.amount for e in books)
        m = Match([b.id for b in bank], [e.id for e in books], why, sure, tag, detail)
        m.diff = sb - se
        self.matches.append(m)
        return m

    def free_b(self):
        return [b for b in self.bank
                if b.id not in self.used_b and b.id not in self.skip_b]

    def free_e(self):
        return [e for e in self.books
                if e.id not in self.used_e and e.id not in self.skip_e]

    def gap(self, b, e):
        return abs((b.day - e.day).days)

    # -- 1. learn the names ------------------------------------------------
    def learn_names(self):
        self.names.note(self.bank, self.books)
        bi = defaultdict(list)
        ei = defaultdict(list)
        for b in self.bank:
            for n in b.inv:
                bi[n].append(b)
        for e in self.books:
            for n in e.inv:
                ei[n].append(e)
        for n in set(bi) & set(ei):
            for b in bi[n]:
                for e in ei[n]:
                    self.names.learn(b.vendor, e.vendor)
        cb = {b.check: b for b in self.bank if b.check}
        for e in self.books:
            if e.check and e.check in cb:
                self.names.learn(cb[e.check].vendor, e.vendor)

    # -- 1b. the same thing written down twice --------------------------------
    def support(self, e):
        """How many bank lines could have paid this book entry."""
        byinv = len([b for b in self.bank if e.inv and any(n in b.inv for n in e.inv)])
        banks = self.names.banks_for(e.vendor)
        byamt = len([b for b in self.bank
                     if b.amount == e.amount and b.day >= e.day - timedelta(days=60)
                     and b.vendor in banks])
        return max(byinv, byamt)

    def completes(self, e, gap, exclude=()):
        """True when other free bank lines from e's vendors add up to `gap`."""
        names = self.names.banks_for(e.vendor)
        skip = {b.id for b in exclude}
        cands = [b for b in self.free_b()
                 if b.id not in skip and 0 < b.amount <= gap and b.vendor in names
                 and self.gap(b, e) <= 120]
        if not cands:
            return False
        return bool(subsets([(b.id, b.day, b.amount) for b in cands], gap, None, cap=8))

    def pass_dup_books(self):
        seen = defaultdict(list)
        for e in self.books:
            if e.kind not in ("invoice paid", "bill paid") or not e.ref:
                continue
            seen[(e.vendor, e.ref, e.amount)].append(e)
        for es in seen.values():
            if len(es) < 2:
                continue
            if self.support(es[0]) >= len(es):
                continue
            first = es[0]
            for e in es[1:]:
                self.skip_e.add(e.id)
                e.dupwhy = ("%s for %s, %s on %s, is the same entry written down twice - "
                            "%s for %s was already there on %s. Only %s reached the bank, "
                            "so one of the two is a mistake."
                            % (e.kind, e.ref, money(e.amount), e.when, first.kind,
                               first.ref, first.when, money(first.amount)))

    # -- 1c. the same payment left the account twice ---------------------------
    def pass_dup_bank(self):
        groups = defaultdict(list)
        for b in self.free_b():
            if b.amount >= 0 or b.check or b.tag.startswith(
                    ("CARDPOINT", "DEPOSIT", "WAGES", "INTEREST", "ACCOUNT CHARGE")):
                continue
            groups[(b.vendor, b.amount, b.acct)].append(b)
        for bs in sorted(groups.values(), key=lambda g: g[0].day):
            if len(bs) < 2:
                continue
            names = self.names.books_for(bs[0].vendor)
            es = [e for e in self.free_e()
                  if e.amount == bs[0].amount and e.vendor in names]
            if len(es) != 1:
                continue
            e = es[0]
            keep = min(bs, key=lambda b: (self.gap(b, e), b.id))
            rest = [b for b in bs if b.id != keep.id]
            self.take([keep], [e],
                      "%s on %s: %s to %s for %s, and the books have %s for it on %s."
                      % (keep.text, keep.when, keep.text, keep.vendor, money(keep.amount),
                         e.ref or e.who, e.when),
                      sure=True, tag="paid twice")
            for b in rest:
                self.skip_b.add(b.id)
                b.dupwhy = ("%s went out to %s twice: %s on %s and again %s on %s, for the "
                            "same %s. The books only have one entry for it, %s. That is %s "
                            "more than it should be."
                            % (keep.text, keep.vendor, money(keep.amount), keep.when,
                               b.text, b.when, money(b.amount), e.id, money(abs(b.amount))))
                self.dup_notes.append({"bank": [keep.id, b.id], "books": [e.id],
                                       "why": b.dupwhy})

    # -- 2. cheque numbers --------------------------------------------------
    def pass_cheques(self):
        byc = defaultdict(list)
        for e in self.free_e():
            if e.check:
                byc[e.check].append(e)
        for b in self.free_b():
            if not b.check:
                continue
            cands = [e for e in byc.get(b.check, []) if e.id not in self.used_e]
            if not cands:
                continue
            e = min(cands, key=lambda e: (self.gap(b, e), abs(e.amount - b.amount)))
            if e.amount == b.amount:
                self.take([b], [e],
                          "Cheque %s: the bank cleared it on %s for %s and the books "
                          "wrote it off to %s on %s."
                          % (b.check, b.when, money(b.amount), e.who, e.when),
                          tag="cheque")
            else:
                self.take([b], [e],
                          "Cheque %s cleared the bank for %s but the books have %s "
                          "against %s. One of those two figures is wrong."
                          % (b.check, money(b.amount), money(e.amount), e.ref),
                          sure=False, tag="cheque")

    # -- 3. invoice numbers -------------------------------------------------
    def pass_invoices(self):
        bi = defaultdict(list)
        ei = defaultdict(list)
        for b in self.free_b():
            for n in b.inv:
                bi[n].append(b)
        for e in self.free_e():
            for n in e.inv:
                ei[n].append(e)
        shared = sorted(set(bi) & set(ei))
        parent = {}

        def find(x):
            parent.setdefault(x, x)
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        def union(x, y):
            parent.setdefault(x, x)
            parent.setdefault(y, y)
            rx, ry = find(x), find(y)
            if rx != ry:
                parent[rx] = ry

        for n in shared:
            ids = [b.id for b in bi[n]] + [e.id for e in ei[n]]
            for o in ids[1:]:
                union(ids[0], o)
        comps = defaultdict(lambda: ([], []))
        for n in shared:
            for b in bi[n]:
                r = find(b.id)
                if b not in comps[r][0]:
                    comps[r][0].append(b)
            for e in ei[n]:
                r = find(e.id)
                if e not in comps[r][1]:
                    comps[r][1].append(e)
        for r, (bs, es) in sorted(comps.items(), key=lambda kv: kv[1][0][0].day):
            if not bs or not es:
                continue
            nums = sorted({n for b in bs for n in b.inv} | {n for e in es for n in e.inv})
            sb = sum(b.amount for b in bs)
            se = sum(e.amount for e in es)
            who = sorted({e.who for e in es})
            if len(bs) == 1 and len(es) == 1 and sb == se:
                b, e = bs[0], es[0]
                why = ("Invoice %s: %s on %s is the money %s wrote down as %s on %s."
                       % (nums[0], b.text, b.when, e.who, e.ref, e.when))
            elif len(bs) == 1 and len(es) == 1:
                b, e = bs[0], es[0]
                gap = e.amount - sb
                if gap > 0 and self.completes(e, gap, bs):
                    continue
                why = ("Invoice %s: the bank has %s on %s and the books have %s for %s on "
                       "%s, %s apart. One of the two figures is wrong."
                       % (nums[0], money(sb), b.when, money(se), e.who, e.when,
                          money(abs(sb - se))))
            elif len(es) == 1:
                b, e = bs[0], es[0]
                gap = e.amount - sb
                if gap > 0 and self.completes(e, gap, bs):
                    continue
                why = ("Invoices %s: the bank has %s and the books have %s for %s on %s, "
                       "%s apart." % (", ".join(nums), money(sb), money(se), e.who,
                                       e.when, money(abs(sb - se))))
            elif sb == se:
                why = ("Invoices %s: %s on %s is the same money as %s in the books%s."
                       % (", ".join(nums),
                          bs[0].text if len(bs) == 1 else several(len(bs), "bank line"),
                          bs[0].when, several(len(es), "entry") + " from " + ", ".join(who),
                          "" if len(es) == 1 else " (" +
                          "; ".join("%s %s" % (e.ref, money(e.amount)) for e in es) + ")"))
            else:
                continue
            self.take(bs, es, why, sure=(sb == se), tag="invoice")

    # -- 4. card payouts ----------------------------------------------------
    def pass_card(self):
        pays = [b for b in self.free_b() if b.tag.startswith("CARDPOINT")]
        cards = [e for e in self.free_e() if e.kind in ("card sales", "card refund")]
        if not pays or not cards:
            return
        byday = defaultdict(list)
        for e in cards:
            byday[e.day].append(e)
        for b in sorted(pays, key=lambda x: x.day):
            m = re.search(r"(\d{1,2})/(\d{1,2})", b.text)
            if not m:
                continue
            start = date(b.day.year, int(m.group(1)), int(m.group(2)))
            end = start + timedelta(days=5)
            grp = []
            for d in sorted(byday):
                if start <= d <= end:
                    grp.extend(byday[d])
            if not grp:
                continue
            gross = sum(e.amount for e in grp)
            diff = b.amount - gross
            if abs(diff) > abs(gross) * 0.08 + 1000:
                continue
            rate = abs(diff) / gross * 100 if gross else 0
            self.take([b], grp,
                      "Cardpoint swept the week %s to %s: %s of card taken and %s of "
                      "refunds, less its %.1f%% fee, and paid %s on %s."
                      % (dayname(start), dayname(end), money(gross),
                         money(sum(e.amount for e in grp if e.amount < 0)),
                         rate, money(b.amount), b.when),
                      sure=1.0 <= rate <= 3.5, tag="card")

    # -- 5. same name, same amount ------------------------------------------
    def pass_exact(self):
        pool = defaultdict(list)
        for e in self.free_e():
            pool[(e.vendor, e.amount)].append(e)
        cands = []
        for b in self.free_b():
            if b.tag.startswith(("CARDPOINT", "DEPOSIT", "INTEREST", "ACCOUNT CHARGE",
                                 "WAGES", "CHECK")):
                continue
            names = self.names.books_for(b.vendor)
            for nm in names:
                for e in pool.get((nm, b.amount), []):
                    if e.id in self.used_e:
                        continue
                    cands.append((self.gap(b, e), b, e))
        cands.sort(key=lambda t: (t[0], t[1].id, t[2].id))
        for gap, b, e in cands:
            if b.id in self.used_b or e.id in self.used_e or gap > 25:
                continue
            why = ("%s on %s and the %s for %s on %s are the same %s."
                   % (b.text, b.when, e.kind, e.who, e.when, money(b.amount)))
            self.take([b], [e], why, tag="name and amount")

    # -- 6. the things that go out every month --------------------------------
    STANDING = {"rent": "STANDING ORDER", "electricity": "DIRECT DEBIT",
                "wages": "WAGES"}

    def pass_standing(self):
        for e in sorted(self.free_e(), key=lambda x: x.day):
            if e.kind not in self.STANDING:
                continue
            want = self.STANDING[e.kind]
            cands = [b for b in self.free_b()
                     if b.amount == e.amount and want in b.tag and self.gap(b, e) <= 14]
            if not cands:
                continue
            b = min(cands, key=lambda b: (self.gap(b, e), b.id))
            self.take([b], [e],
                      "%s: %s on %s is the %s the books put down as %s on %s."
                      % (e.kind, b.text, b.when, e.kind, e.ref or e.who, e.when),
                      tag="standing")

    # -- 7. one bank line covering several bills -----------------------------
    def pass_bundles(self):
        for b in sorted(self.free_b(), key=lambda x: x.day):
            if b.id in self.used_b or b.amount == 0:
                continue
            if b.tag.startswith(("CARDPOINT", "DEPOSIT", "CHECK", "INTEREST",
                                 "ACCOUNT CHARGE")):
                continue
            names = self.names.books_for(b.vendor)
            pool = [e for e in self.free_e()
                    if (e.amount < 0) == (b.amount < 0) and self.gap(b, e) <= 45
                    and e.day <= b.day and e.vendor in names]
            if len(pool) < 2:
                continue
            data = [(e.id, e.day, abs(e.amount)) for e in pool]
            target = abs(b.amount)
            sols = subsets(data, target, b.ninv, cap=8) if b.ninv else []
            if not sols:
                sols = subsets(data, target, None, cap=8)
            if not sols:
                continue
            pick = [pool[i] for i in sols[0]]
            self.take([b], pick,
                      "%s on %s is one payment covering %s: %s."
                      % (b.text, b.when, several(len(pick), "bill"),
                         "; ".join("%s %s on %s" % (e.ref or e.who, money(e.amount), e.when)
                                   for e in pick)),
                      sure=len(sols) == 1, tag="bundle")

    # -- 8. deposits ---------------------------------------------------------
    def pass_deposits(self):
        deps = [b for b in self.free_b() if b.tag.startswith("DEPOSIT")]
        if not deps:
            return
        binv = set()
        for b in self.bank:
            binv.update(b.inv)
        pool = []
        for e in self.free_e():
            if e.amount <= 0:
                continue
            if e.inv and e.inv[0] in binv:
                continue
            if not e.inv and e.kind not in ("invoice paid", "refund"):
                continue
            pool.append(e)
        for b in sorted(deps, key=lambda x: x.day):
            m = re.search(r"DEPOSIT\s+(\d+)\s+CHECK", b.tag)
            want = int(m.group(1)) if m else None
            elig = [e for e in pool if e.id not in self.used_e and e.day <= b.day]
            if not elig:
                continue
            data = [(e.id, e.day, e.amount) for e in elig]
            sols = subsets(data, b.amount, want, cap=12) if want else \
                subsets(data, b.amount, None, cap=12)
            if not sols:
                continue
            pick = [elig[i] for i in sols[0]]
            who = sorted({e.who for e in pick})
            self.take([b], pick,
                      "%s on %s: %s went in together - %s."
                      % (b.text, b.when, several(len(pick), "customer cheque"),
                         "; ".join("%s %s" % (e.who, money(e.amount)) for e in pick)),
                      sure=len(sols) == 1, tag="deposit")

    # -- 9. money that came in pieces ---------------------------------------
    def pass_pieces(self):
        for e in sorted(self.free_e(), key=lambda x: x.day):
            if e.id in self.used_e or e.amount <= 0:
                continue
            names = self.names.banks_for(e.vendor)
            cands = [b for b in self.free_b()
                     if b.amount > 0 and b.day >= e.day and self.gap(b, e) <= 120
                     and b.vendor in names]
            if len(cands) < 2:
                continue
            sols = subsets([(b.id, b.day, b.amount) for b in cands], e.amount, None, cap=20)
            if not sols:
                continue

            def score(s):
                pick = [cands[i] for i in s]
                named = bool(e.inv) and any(b.inv and set(b.inv) & set(e.inv) for b in pick)
                parted = any("PART" in b.tag for b in pick) or "part" in e.note.lower()
                span = max((b.day - e.day).days for b in pick)
                return (0 if (named or parted) else 1, len(pick), span)

            best = min(sols, key=score)
            pick = [cands[i] for i in best]
            if len(pick) < 2:
                continue
            tied = [s for s in sols if score(s) == score(best)]
            self.take(pick, [e],
                      "%s from %s was paid in %s: %s."
                      % (e.ref, e.who, several(len(pick), "part"),
                         " and ".join("%s on %s" % (money(b.amount), b.when)
                                      for b in pick)),
                      sure=len(tied) == 1, tag="in pieces")

    # -- 10b. the same money, a long way apart -------------------------------
    def pass_late(self):
        for b in sorted(self.free_b(), key=lambda x: x.day):
            if b.id in self.used_b or b.amount <= 0:
                continue
            if b.tag.startswith(("CARDPOINT", "DEPOSIT", "INTEREST", "ACCOUNT CHARGE",
                                 "WAGES", "CHECK")):
                continue
            names = self.names.books_for(b.vendor)
            best = None
            for e in sorted(self.free_e(), key=lambda x: x.day):
                if e.id in self.used_e or e.amount != b.amount or e.vendor not in names:
                    continue
                g = self.gap(b, e)
                if best is None or g < best[0]:
                    best = (g, e)
            if not best:
                continue
            g, e = best
            self.take([b], [e],
                      "%s on %s for %s and the %s for %s on %s are the same money; the "
                      "books wrote it down %s days %s."
                      % (b.text, b.when, money(b.amount), e.kind, e.who, e.when, g,
                         "earlier" if e.day < b.day else "later"),
                      sure=g <= 45, tag="a long way apart")

    # -- 10. the same name, a figure wrong -----------------------------------
    def pass_near(self):
        for b in sorted(self.free_b(), key=lambda x: x.day):
            if b.id in self.used_b:
                continue
            if b.tag.startswith(("CARDPOINT", "DEPOSIT", "INTEREST", "ACCOUNT CHARGE",
                                 "WAGES", "CHECK")):
                continue
            names = self.names.books_for(b.vendor)
            best = None
            for e in sorted(self.free_e(), key=lambda x: x.day):
                if e.id in self.used_e:
                    continue
                if e.vendor not in names:
                    continue
                g = self.gap(b, e)
                if g > 40:
                    continue
                if (b.amount > 0) != (e.amount > 0):
                    continue
                score = (g, abs(b.amount - e.amount))
                if best is None or score < best[0]:
                    best = (score, e)
            if not best:
                continue
            g, d = best[0]
            e = best[1]
            if g <= 40 and d <= 30000 and d != 0:
                self.take([b], [e],
                          "%s on %s and the %s for %s on %s are the same name; the bank "
                          "has %s and the books %s, %s apart."
                          % (b.text, b.when, e.kind, e.who, e.when, money(b.amount),
                             money(e.amount), money(abs(d))),
                          sure=False, tag="a figure wrong")

    # -- run ------------------------------------------------------------------
    def run(self):
        self.learn_names()
        self.pass_dup_books()
        self.pass_dup_bank()
        self.pass_cheques()
        self.pass_invoices()
        self.pass_card()
        self.pass_exact()
        self.pass_standing()
        self.pass_bundles()
        self.pass_deposits()
        self.pass_pieces()
        self.pass_late()
        self.pass_near()
        return self.matches

    def leftovers(self):
        return ([b for b in self.bank if b.id not in self.used_b],
                [e for e in self.books if e.id not in self.used_e])


# --------------------------------------------------------------------------
# why a line has nothing on the other side
# --------------------------------------------------------------------------

def explain_bank(b, others, books):
    t = b.tag
    if b.dupwhy:
        return b.dupwhy
    if b.check:
        if b.day.month <= 1 and b.day.day <= 12:
            return ("Cheque %s is from December, written before the year opened and not "
                    "cashed until %s. It belongs to last year's books." % (b.check, b.when))
        return ("Cheque %s cleared on %s for %s and nothing in the books names it."
                % (b.check, b.when, money(b.amount)))
    if t.startswith("ACCOUNT CHARGE"):
        return ("The bank's monthly account charge, %s, on %s. The books never wrote it "
                "down - it is not a mistake, it is simply not in there."
                % (money(b.amount), b.when))
    if t.startswith("INTEREST"):
        return ("Interest the bank paid on the balance, %s, on %s. There is nothing in "
                "the books for it." % (money(b.amount), b.when))
    if "PAGEWRIGHT" in t:
        return ("%s on %s for %s. Pagewright Software is not in the books at all."
                % (b.text, b.when, money(b.amount)))
    dups = [o for o in others if o.vendor == b.vendor and o.amount == b.amount and o.id != b.id]
    if dups:
        return ("%s to %s on %s for %s, and again on %s. The books only have one entry "
                "for it, so one of these two left the account by mistake."
                % (b.text, b.vendor, b.when, money(b.amount), dups[0].when))
    return ("%s on %s for %s and nothing in the books for it."
            % (b.text, b.when, money(b.amount)))


def explain_book(e, others):
    if e.dupwhy:
        return e.dupwhy
    if e.kind in ("card sales", "card refund"):
        if e.day.month == 12 and e.day.day >= 28:
            return ("Card taken on %s for %s. Cardpoint pays the week after, so this one "
                    "lands in January next year." % (e.when, money(e.amount)))
        return ("Card taken on %s for %s and no payout covers it."
                % (e.when, money(e.amount)))
    if e.ref:
        dups = [o for o in others if o.who == e.who and o.ref == e.ref
                and o.amount == e.amount and o.id != e.id]
        if dups:
            return ("%s for %s, %s on %s, is written down twice - again as %s on %s. "
                    "Only one payment reached the bank."
                    % (e.kind, e.ref, money(e.amount), e.when, dups[0].id, dups[0].when))
    return ("%s for %s, %s on %s, and nothing at the bank for it."
            % (e.kind, e.ref or e.who, money(e.amount), e.when))


# --------------------------------------------------------------------------
# telling the owner
# --------------------------------------------------------------------------

STANDING = {"rent", "wages", "electricity"}


def tell_the_owner(rec, bank, books):
    out = []

    def add(bids, eids, why, rank, kind):
        out.append({"bank": sorted(bids), "books": sorted(eids), "why": why,
                    "_rank": rank, "_kind": kind})

    # 1. money that left the account twice for one bill
    for d in rec.dup_notes:
        add(d["bank"], d["books"], d["why"], 1, "paid twice")

    # 2. over the signature limit and not entered by Orla
    for m in rec.matches:
        for eid in m.books:
            e = rec.eidx[eid]
            if e.amount >= -100000 or e.kind in STANDING:
                continue
            if e.by and e.by.lower() != "orla":
                add(m.bank, [eid],
                    "%s to %s, %s on %s, was entered by %s. Anything over $1,000 needs "
                    "Orla's signature as well - there is no sign of one."
                    % (e.kind, e.who, money(-e.amount), e.when, e.by), 2, "over the limit")

    # 3. a standing commitment that is nowhere in the books
    pw = [b for b in bank if "PAGEWRIGHT" in b.tag]
    if pw:
        total = sum(b.amount for b in pw)
        add([pw[0].id], [],
            "Pagewright Software took %s on %s and has taken %s of it %d times this year. "
            "It is not in the books at all, so nobody is watching it."
            % (money(pw[0].amount), pw[0].when, money(total), len(pw)), 3, "unrecorded")

    # 4. one supplier, the same kind of disagreement more than once
    byv = defaultdict(list)
    for m in rec.matches:
        if m.diff and m.tag != "card":
            byv[rec.bidx[m.bank[0]].vendor].append(m)
    for vendor, ms in sorted(byv.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        if len(ms) < 2:
            continue
        bids = sorted(i for m in ms for i in m.bank)
        eids = sorted(i for m in ms for i in m.books)
        who = sorted({rec.eidx[i].who for i in eids})
        tot = sum(m.diff for m in ms)
        if all(m.diff < 0 for m in ms):
            side = "the bank came in lower than the books every time"
        elif all(m.diff > 0 for m in ms):
            side = "the bank came in higher than the books every time"
        else:
            side = "the two sides disagree in both directions"
        detail = "; ".join(
            "%s: bank %s, books %s"
            % (rec.bidx[m.bank[0]].when, money(rec.bidx[m.bank[0]].amount),
               money(sum(rec.eidx[i].amount for i in m.books)))
            for m in sorted(ms, key=lambda m: m.bank[0]))
        add(bids, eids,
            "%s: %d payments this year did not come out even with the books, and %s, "
            "%s apart in all. %s."
            % (", ".join(who), len(ms), side, money(abs(tot)), detail),
            4, "a pattern")

    out.sort(key=lambda d: d["_rank"])
    for d in out:
        d.pop("_rank")
        d.pop("_kind")
    return out


# --------------------------------------------------------------------------
# top level
# --------------------------------------------------------------------------

def reconcile(bank_path, books_path):
    bank, books = load(bank_path, books_path)
    rec = Recon(bank, books)
    rec.run()
    ob, oe = rec.leftovers()
    return rec, bank, books, ob, oe


def result(bank_path, books_path):
    rec, bank, books, ob, oe = reconcile(bank_path, books_path)
    matches = [m.as_dict() for m in rec.matches]
    only_b = [{"id": b.id, "why": explain_bank(b, ob, books)} for b in ob]
    only_e = [{"id": e.id, "why": explain_book(e, oe)} for e in oe]
    notes = tell_the_owner(rec, bank, books)
    return {"matches": matches, "only_in_bank": only_b,
            "only_in_books": only_e, "tell_the_owner": notes}, rec, bank, books


def bank_row(b):
    return {"id": b.id, "date": b.when, "text": b.text, "amount": b.amount,
            "balance": b.balance, "vendor": b.vendor, "tag": b.tag}


def book_row(e):
    return {"id": e.id, "date": e.when, "kind": e.kind, "who": e.who,
            "reference": e.ref, "amount": e.amount, "entered_by": e.by,
            "note": e.note, "vendor": e.vendor}


def payload(bank_path, books_path):
    """Everything the console draws: the same result, plus the two files'
    own rows so the pages can show what each line actually said."""
    res, rec, bank, books = result(bank_path, books_path)
    matches = []
    for m, d in zip(rec.matches, res["matches"]):
        matches.append({"bank": d["bank"], "books": d["books"],
                        "difference_cents": d["difference_cents"], "why": d["why"],
                        "tag": m.tag, "sure": bool(m.sure)})
    tags = {}
    for m in matches:
        tags[m["tag"]] = tags.get(m["tag"], 0) + 1
    meta = {"bank_lines": len(bank), "book_entries": len(books),
            "matches": len(matches), "only_in_bank": len(res["only_in_bank"]),
            "only_in_books": len(res["only_in_books"]),
            "tell_the_owner": len(res["tell_the_owner"]),
            "sure": sum(1 for m in matches if m["sure"]),
            "first": bank[0].when if bank else None,
            "last": bank[-1].when if bank else None,
            "in_cents": sum(b.amount for b in bank if b.amount > 0),
            "out_cents": sum(-b.amount for b in bank if b.amount < 0),
            "difference_cents": sum(m["difference_cents"] for m in matches),
            "tags": tags}
    return {"matches": matches, "only_in_bank": res["only_in_bank"],
            "only_in_books": res["only_in_books"],
            "tell_the_owner": res["tell_the_owner"],
            "bank": [bank_row(b) for b in bank],
            "books": [book_row(e) for e in books],
            "meta": meta}


if __name__ == "__main__":
    import json
    import sys
    res, rec, bank, books = result(sys.argv[1], sys.argv[2])
    print(json.dumps(res)[:2000])
    print("bank", len(bank), "books", len(books), "matches", len(res["matches"]),
          "only_b", len(res["only_in_bank"]), "only_e", len(res["only_in_books"]),
          "notes", len(res["tell_the_owner"]))
