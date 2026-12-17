"""The matching engine: bank lines and book entries in, matches and open items out."""
import datetime
import re
from collections import defaultdict, Counter

from model import Line, Entry, money, similar, norm_tokens
from util import subset_solutions, digits_transposed, one_digit_off

D = datetime.timedelta


def fd(d):
    return d.strftime("%b ") + str(d.day)


def fdl(d):
    return d.strftime("%a %b ") + str(d.day)


def plural(n, w, ws=None):
    return f"{n} {w if n == 1 else (ws or w + 's')}"


def poss(name):
    return name + ("'" if name.endswith("s") else "'s")


def month_name(d):
    return d.strftime("%B")


class Match:
    __slots__ = ("id", "bank", "books", "diff", "rule", "conf", "why", "tags", "extra")

    def __init__(self, bank, books, rule, conf, why, diff, tags=(), extra=None):
        self.id = None
        self.bank = list(bank)
        self.books = list(books)
        self.rule = rule
        self.conf = conf
        self.why = why
        self.diff = diff
        self.tags = list(tags)
        self.extra = extra or {}

    def to_json(self):
        return {
            "id": self.id,
            "bank": self.bank,
            "books": self.books,
            "diff": self.diff,
            "rule": self.rule,
            "conf": round(self.conf, 3),
            "why": self.why,
            "tags": self.tags,
            "extra": self.extra,
        }


class Recon:
    AUTO = 0.80  # confidence at which a match is part of the answer

    def __init__(self, bank, books):
        self.bank = bank
        self.books = books
        self.B = {l.id: l for l in bank}
        self.E = {e.id: e for e in books}
        self.mb = {}
        self.me = {}
        self.matches = []
        self.alias = {}
        self.alias_votes = {}
        self.notes = []  # engine log lines
        self.inv_index = defaultdict(list)
        for e in books:
            if e.inv is not None:
                self.inv_index[e.inv].append(e)
        self.customers = sorted({e.who for e in books if e.kind in ("invoice paid", "refund")})
        self.vendors = sorted({e.who for e in books if e.kind == "bill paid"})
        self.people = sorted({e.who for e in books if e.kind == "expenses"})
        self.start_date = min(l.date for l in bank)
        self.year_first = min(e.date for e in books)

    # ---------- state helpers ----------
    def fb(self, kind=None, pred=None):
        out = [l for l in self.bank if l.id not in self.mb]
        if kind:
            ks = (kind,) if isinstance(kind, str) else kind
            out = [l for l in out if l.kind in ks]
        if pred:
            out = [l for l in out if pred(l)]
        return out

    def fe(self, kind=None, who=None, pred=None):
        out = [e for e in self.books if e.id not in self.me]
        if kind:
            ks = (kind,) if isinstance(kind, str) else kind
            out = [e for e in out if e.kind in ks]
        if who is not None:
            out = [e for e in out if e.who == who]
        if pred:
            out = [e for e in out if pred(e)]
        return out

    def take(self, bank_ids, entry_ids, rule, conf, why, tags=(), extra=None):
        for i in bank_ids:
            assert i not in self.mb, (i, rule)
        for i in entry_ids:
            assert i not in self.me, (i, rule)
        diff = sum(self.B[i].c for i in bank_ids) - sum(self.E[i].c for i in entry_ids)
        m = Match(bank_ids, entry_ids, rule, conf, why, diff, tags, extra)
        m.id = f"M{len(self.matches) + 1:04d}"
        self.matches.append(m)
        for i in bank_ids:
            self.mb[i] = m
        for i in entry_ids:
            self.me[i] = m
        return m

    # ---------- alias learning ----------
    def learn_alias(self):
        votes = defaultdict(Counter)
        payer_lines = defaultdict(list)
        for l in self.bank:
            if l.kind in ("payment", "wire"):
                payer_lines[l.payer].append(l)
                for r in l.refs:
                    for e in self.inv_index.get(r, ()):
                        if e.kind == "invoice paid":
                            votes[l.payer][e.who] += 1
        for payer, c in votes.items():
            self.alias_votes[payer] = dict(c)
        for payer in payer_lines:
            c = votes.get(payer)
            if c:
                top = c.most_common()
                self.alias[payer] = top[0][0]
                continue
            best, bs = None, 0.0
            for who in self.customers:
                s = similar(payer, who)
                if s > bs:
                    best, bs = who, s
            if best and bs >= 0.6:
                self.alias[payer] = best
        # a second round: exact unique amount matches teach aliases for payers with no invoice numbers anywhere
        for payer, lines in payer_lines.items():
            if payer in self.alias:
                continue
            c = Counter()
            for l in lines:
                cand = [e for e in self.books if e.kind == "invoice paid" and e.c == l.c and
                        -2 <= (l.date - e.date).days <= 10]
                if len(cand) == 1:
                    c[cand[0].who] += 1
            if c:
                self.alias[payer] = c.most_common(1)[0][0]

    def who_of(self, l):
        return self.alias.get(l.payer)

    # ---------- run ----------
    def run(self):
        stages = [self.learn_alias, self.st_checks, self.st_periodic, self.st_refunds, self.st_transfers,
                  self.st_cards, self.st_payments_refs, self.st_payments_exact, self.st_partials,
                  self.st_multi, self.st_deposits, self.st_loose, self.finish]
        self.errors = []
        for st in stages:
            try:
                st()
            except Exception as ex:  # a bug in one stage must never lose the whole answer
                import traceback
                self.errors.append((st.__name__, traceback.format_exc()))
        if not hasattr(self, "open_bank"):
            self.dups_books, self.dups_bank = {}, {}
            self.explain_open()
        return self

    # ---------- stage: checks ----------
    def st_checks(self):
        ent_by_chk = defaultdict(list)
        for e in self.books:
            if e.chk is not None:
                ent_by_chk[e.chk].append(e)
        for l in self.bank:
            if l.kind != "check" or l.id in self.mb:
                continue
            es = [e for e in ent_by_chk.get(l.chk, []) if e.id not in self.me]
            if not es:
                continue
            e = min(es, key=lambda e: abs(e.c - l.c))
            if e.c == l.c:
                self.take([l.id], [e.id], "check", 0.995,
                          f"Check {l.chk}: the number matches, and so does the amount. Written down {fd(e.date)} to {e.who}, cashed {fd(l.date)}.")
            else:
                self.take([l.id], [e.id], "check", 0.92,
                          f"Check {l.chk}: the number matches but the bank cashed {money(-l.c)} and the books say {money(-e.c)}.",
                          tags=["amount differs"])

    # ---------- stage: rent, electricity, wages (one a month) ----------
    def st_periodic(self):
        for bkind, ekind, label in (("standing", "rent", "Rent"), ("debit", "electricity", "Electricity"),
                                    ("wages", "wages", "Wages")):
            lines = self.fb(bkind)
            if bkind == "debit":
                lines = [l for l in lines if any(e.kind == "electricity" and similar(l.payer, e.who) >= 0.5 for e in self.books)]
            for l in sorted(lines, key=lambda x: x.date):
                cands = self.fe(ekind, pred=lambda e: -3 <= (l.date - e.date).days <= 40)
                if not cands:
                    continue
                cands.sort(key=lambda e: (e.c != l.c, abs((l.date - e.date).days - 3)))
                e = cands[0]
                if e.c == l.c:
                    self.take([l.id], [e.id], bkind, 0.99,
                              f"{label} for {month_name(e.date)}: same amount, written down {fd(e.date)}, went through {fd(l.date)}.")
                else:
                    self.take([l.id], [e.id], bkind, 0.85,
                              f"{label} for {month_name(e.date)}: the bank took {money(-l.c)} and the books say {money(-e.c)}.",
                              tags=["amount differs"])

    # ---------- stage: refunds to customers ----------
    def st_refunds(self):
        for l in self.fb("refund"):
            cands = self.fe("refund", pred=lambda e: e.c == l.c and -3 <= (l.date - e.date).days <= 20)
            who = None
            scored = []
            for e in cands:
                s = similar(l.payer, e.who)
                if self.alias.get(l.payer) == e.who:
                    s = 1.0
                scored.append((s, e))
            scored.sort(key=lambda x: (-x[0], abs((l.date - x[1].date).days)))
            if scored and scored[0][0] >= 0.5:
                e = scored[0][1]
                self.take([l.id], [e.id], "refund", 0.97,
                          f"Refund to {e.who} ({e.ref}): same amount, written down {fd(e.date)}, paid out {fd(l.date)}.")
                continue
            # fall back: same customer, amount different
            cands = self.fe("refund", pred=lambda e: -3 <= (l.date - e.date).days <= 20 and similar(l.payer, e.who) >= 0.5)
            if len(cands) == 1:
                e = cands[0]
                self.take([l.id], [e.id], "refund", 0.8,
                          f"Refund to {e.who} ({e.ref}): the amounts differ, bank {money(-l.c)} against books {money(-e.c)}.",
                          tags=["amount differs"])

    # ---------- stage: transfers to vendors and people ----------
    def vendor_for(self, l):
        best, bs = None, 0.0
        for who in self.vendors + self.people:
            s = similar(l.payer, who)
            if s > bs:
                best, bs = who, s
        return (best, bs) if bs >= 0.6 else (None, 0.0)

    def st_transfers(self):
        # account number memory: which accounts has each vendor been paid at?
        lines = self.fb("transfer")
        pending = []
        for l in lines:
            who, s = self.vendor_for(l)
            pending.append((l, who))
        # first the exact singles
        for l, who in pending:
            if not who or l.id in self.mb:
                continue
            kinds = ("expenses",) if who in self.people else ("bill paid", "expenses")
            cands = self.fe(kinds, who=who, pred=lambda e: e.c == l.c and -1 <= (l.date - e.date).days <= 21)
            if len(cands) > 1:
                # the same bill written down twice: the earliest one goes with the payment, the other is flagged later
                cands.sort(key=lambda e: (e.date, e.id))
                cands = cands[:1]
            if len(cands) == 1:
                e = cands[0]
                if e.kind == "expenses":
                    why = f"Expenses paid back to {who}: same amount, written down {fd(e.date)}" + (f" ({e.note})" if e.note else "") + f", transferred {fd(l.date)}."
                else:
                    why = f"Bill {e.ref} from {who}: same amount, written down {fd(e.date)}, transferred {fd(l.date)}."
                self.take([l.id], [e.id], "transfer", 0.97, why)
        # then sums
        again = True
        while again:
            again = False
            for l, who in pending:
                if not who or l.id in self.mb:
                    continue
                kinds = ("expenses",) if who in self.people else ("bill paid", "expenses")
                pool = self.fe(kinds, who=who, pred=lambda e: -1 <= (l.date - e.date).days <= 40)
                sols = subset_solutions([e.c for e in pool], l.c, 2, 6)
                good = []
                for sol in sols:
                    es = [pool[i] for i in sol]
                    good.append(es)
                if len(good) >= 1:
                    good.sort(key=lambda es: (len(es), sum(abs((l.date - e.date).days) for e in es)))
                    if len(good) > 1 and len(good[0]) == len(good[1]) and \
                            sum(abs((l.date - e.date).days) for e in good[0]) == sum(abs((l.date - e.date).days) for e in good[1]):
                        continue
                    es = good[0]
                    refs = ", ".join(e.ref or e.note for e in es)
                    if es[0].kind == "expenses":
                        why = f"{who} was paid back {plural(len(es), 'expense')} in one transfer: " + " + ".join(money(-e.c) for e in es) + f" = {money(-l.c)}."
                    else:
                        why = f"One transfer to {who} for {len(es)} bills ({refs}): " + " + ".join(money(-e.c) for e in es) + f" = {money(-l.c)}."
                    self.take([l.id], [e.id for e in es], "transfer", 0.95, why, tags=["several bills, one payment"])
                    again = True
        # then near misses (typo)
        for l, who in pending:
            if not who or l.id in self.mb:
                continue
            kinds = ("expenses",) if who in self.people else ("bill paid", "expenses")
            pool = self.fe(kinds, who=who, pred=lambda e: -1 <= (l.date - e.date).days <= 21)
            near = [e for e in pool if digits_transposed(e.c, l.c) or one_digit_off(e.c, l.c)]
            if len(near) == 1:
                e = near[0]
                self.take([l.id], [e.id], "transfer", 0.86,
                          f"Bill {e.ref} from {who}: the bank paid {money(-l.c)}, the books say {money(-e.c)} - looks like a typing slip.",
                          tags=["typed wrong"])

    # ---------- stage: card payouts ----------
    def st_cards(self):
        for l in self.fb("card"):
            mon = l.week
            sat = mon + D(days=5)
            sales = self.fe("card sales", pred=lambda e: mon <= e.date <= sat)
            refs = self.fe("card refund", pred=lambda e: mon <= e.date <= sat)
            if not sales:
                continue
            tot = sum(e.c for e in sales) + sum(e.c for e in refs)
            fee = tot - l.c
            rate = fee / tot * 100 if tot else 0
            ents = sales + refs
            if 0.2 <= rate <= 5.0:
                refs_txt = f", less {plural(len(refs), 'refund')} of {money(-sum(e.c for e in refs))}" if refs else ""
                self.take([l.id], [e.id for e in ents], "card", 0.98 if 1.5 <= rate <= 3.0 else 0.82,
                          f"Cardpoint payout for the week of {fd(mon)}: {plural(len(sales), 'day')} of card sales {money(sum(e.c for e in sales))}{refs_txt}" + (f" = {money(tot)}" if refs else "") + ". "
                          f"Cardpoint paid {money(l.c)}; the {money(fee)} ({rate:.2f}%) is its fee.",
                          tags=["fee"], extra={"fee": fee, "rate": round(rate, 3)})
            else:
                self.notes.append(("card-odd", l.id, rate))

    # ---------- stage: customer payments naming invoices ----------
    def st_payments_refs(self):
        for l in sorted(self.fb(("payment", "wire")), key=lambda x: x.date):
            if l.c <= 0 or not l.refs or l.id in self.mb:
                continue
            ents = []
            ok = True
            for r in l.refs:
                cand = [e for e in self.inv_index.get(r, ()) if e.id not in self.me and e.kind == "invoice paid"]
                if not cand:
                    ok = False
                    break
                # prefer the earliest entry (a duplicate may be later)
                cand.sort(key=lambda e: e.date)
                ents.append(cand[0])
            if not ok:
                continue
            s = sum(e.c for e in ents)
            names = ", ".join(f"INV {r}" for r in l.refs)
            if s == l.c:
                if len(ents) == 1:
                    e = ents[0]
                    self.take([l.id], [e.id], "invoice", 0.99,
                              f"Invoice {e.inv} is named on the bank line and the amount is the same. Written down {fd(e.date)} by {e.by}, paid {fd(l.date)}" +
                              (f" (the bank shows the payer as {l.payer.title()}, a different name from {e.who})." if self.name_differs(l, e) else "."))
                else:
                    self.take([l.id], [e.id for e in ents], "invoice", 0.99,
                              f"One payment for {len(ents)} invoices ({names}): " + " + ".join(money(e.c) for e in ents) + f" = {money(l.c)}.",
                              tags=["several bills, one payment"])
            elif l.kind == "wire" and len(ents) == 1 and 0 < s - l.c <= 6000:
                e = ents[0]
                self.take([l.id], [e.id], "wire", 0.97,
                          f"Invoice {e.inv} from {e.who}, paid by international wire: the bank received {money(l.c)} against {money(e.c)} invoiced. "
                          f"The {money(s - l.c)} difference is a fee taken on the way.",
                          tags=["fee"], extra={"fee": s - l.c})
            elif len(ents) == 1 and ents[0].c > l.c and "in parts" in ents[0].note.lower():
                continue  # partial payment: handled later
            elif len(ents) == 1 and (digits_transposed(ents[0].c, l.c) or one_digit_off(ents[0].c, l.c)):
                e = ents[0]
                self.take([l.id], [e.id], "invoice", 0.86,
                          f"Invoice {e.inv}: the bank got {money(l.c)}, the books say {money(e.c)}. The digits differ by a slip.",
                          tags=["typed wrong"])

    def name_differs(self, l, e):
        return similar(l.payer, e.who) < 0.5

    # ---------- stage: customer payments with no invoice number ----------
    def st_payments_exact(self, strict=True):
        progress = True
        while progress:
            progress = False
            lines = [l for l in self.fb(("payment", "wire")) if l.c > 0 and not l.refs and l.ninv is None and l.part is None]
            # candidates per line
            cand = {}
            for l in lines:
                who = self.who_of(l)
                pool = self.fe("invoice paid", who=who) if who else self.fe("invoice paid")
                cs = [e for e in pool if e.c == l.c and -2 <= (l.date - e.date).days <= 12]
                cand[l.id] = cs
            # unique line <-> entry
            ent_users = defaultdict(list)
            for lid, cs in cand.items():
                for e in cs:
                    ent_users[e.id].append(lid)
            for l in lines:
                cs = cand[l.id]
                if l.id in self.mb or not cs:
                    continue
                if len(cs) == 1 and len(ent_users[cs[0].id]) == 1:
                    e = cs[0]
                    self.take([l.id], [e.id], "exact", 0.95,
                              f"Same amount as {poss(e.who)} {e.ref}, written down {fd(e.date)} (the bank line has no invoice number). Paid {fd(l.date)}" +
                              (f"; the bank shows the payer as {l.payer.title()}." if self.name_differs(l, e) else "."))
                    progress = True
                elif len(cs) >= 1:
                    # several entries of the same amount (a book duplicate, or two like invoices) or several lines for one entry
                    cs2 = sorted(cs, key=lambda e: abs((l.date - e.date).days - 3))
                    # pick the entry whose date is the best fit if each line has a distinct best entry
                    pass
            if not progress:
                # resolve groups of equal amounts: same customer & amount, lines and entries in date order
                groups = defaultdict(lambda: ([], []))
                for l in lines:
                    if l.id in self.mb:
                        continue
                    for e in cand[l.id]:
                        groups[(e.who, l.c)][1].append(e)
                    if cand[l.id]:
                        groups[(cand[l.id][0].who, l.c)][0].append(l)
                for key, (ls, es) in groups.items():
                    ls = sorted({l.id: l for l in ls}.values(), key=lambda x: x.date)
                    es = sorted({e.id: e for e in es}.values(), key=lambda x: x.date)
                    if not ls:
                        continue
                    # assign each line to the latest entry not after it (lag ordering), one to one
                    used = set()
                    for l in ls:
                        best = None
                        for e in es:
                            if e.id in used or e.id in self.me:
                                continue
                            lag = (l.date - e.date).days
                            if lag < -2:
                                continue
                            if best is None or abs(lag - 3) < abs((l.date - best.date).days - 3):
                                best = e
                        if best is not None:
                            used.add(best.id)
                            self.take([l.id], [best.id], "exact", 0.91,
                                      f"Same amount as {poss(best.who)} {best.ref}, written down {fd(best.date)} (no invoice number on the bank line); {plural(len(es), 'entry', 'entries')} of that amount, picked by date.",
                                      tags=["picked by date"])
                            progress = True
                            break

    # ---------- stage: bills paid in pieces ----------
    def st_partials(self):
        # entries that are bigger than any single bank line of that customer: look for 2..4 lines summing to them
        for e in sorted(self.fe("invoice paid"), key=lambda x: x.date):
            if e.id in self.me:
                continue
            flagged = "part" in e.note.lower()
            lines = [l for l in self.fb(("payment", "wire")) if l.c > 0 and (e.date - l.date).days <= 3 and (l.date - e.date).days <= 150]
            who_lines = [l for l in lines if self.who_of(l) == e.who or (self.who_of(l) is None and similar(l.payer, e.who) >= 0.5)]
            named = [l for l in who_lines if e.inv in l.refs]
            if not named and not flagged:
                continue
            pool = who_lines
            sols = subset_solutions([l.c for l in pool], e.c, 2, 4)
            good = []
            for sol in sols:
                ls = [pool[i] for i in sol]
                # every line that names this invoice must be in
                if any(x not in ls for x in named):
                    continue
                # no line may name a different invoice
                if any(x.refs and e.inv not in x.refs for x in ls):
                    continue
                good.append(ls)
            if not good:
                continue
            good.sort(key=lambda ls: (-len(named) if False else 0, len(ls), (max(x.date for x in ls) - min(x.date for x in ls)).days))
            if len(good) > 1 and len(good[0]) == len(good[1]):
                # ambiguous; prefer the one with earliest lines
                span0 = (max(x.date for x in good[0]) - e.date).days
                span1 = (max(x.date for x in good[1]) - e.date).days
                if span0 == span1:
                    continue
                good.sort(key=lambda ls: (len(ls), (max(x.date for x in ls) - e.date).days))
            ls = sorted(good[0], key=lambda x: x.date)
            conf = 0.97 if (named or flagged) else 0.85
            self.take([l.id for l in ls], [e.id], "partial", conf,
                      f"{e.who} paid {e.ref} ({money(e.c)}) in {len(ls)} pieces: " + " + ".join(f"{money(l.c)} on {fd(l.date)}" for l in ls) + f" = {money(sum(l.c for l in ls))}.",
                      tags=["paid in pieces"])

    # ---------- stage: one payment, several invoices, no numbers named ----------
    def st_multi(self):
        for it in range(3):
            moved = False
            for l in sorted(self.fb(("payment", "wire")), key=lambda x: x.date):
                if l.c <= 0 or l.id in self.mb or l.part is not None:
                    continue
                who = self.who_of(l)
                pool = [e for e in (self.fe("invoice paid", who=who) if who else self.fe("invoice paid"))
                        if -2 <= (l.date - e.date).days <= 14]
                if l.refs:
                    # partly named: use the named ones as a base
                    named = [e for r in l.refs for e in self.inv_index.get(r, ()) if e.id not in self.me and e.kind == "invoice paid"]
                    if named:
                        pool = list({e.id: e for e in pool + named}.values())
                kmin = 2 if l.ninv is None else l.ninv
                kmax = 5 if l.ninv is None else l.ninv
                if l.ninv == 1:
                    continue
                sols = subset_solutions([e.c for e in pool], l.c, kmin, kmax)
                if l.refs:
                    sols = [s for s in sols if all(any(pool[i].inv == r for i in s) for r in l.refs)]
                if len(sols) == 1:
                    es = [pool[i] for i in sols[0]]
                    hint = "the bank line says " + plural(l.ninv, "invoice") if l.ninv else "no invoice numbers on the bank line"
                    self.take([l.id], [e.id for e in es], "multi", 0.97 if l.ninv or l.refs else 0.95,
                              f"One payment for {len(es)} invoices from {es[0].who if len({e.who for e in es}) == 1 else 'several customers'} ({hint}): " +
                              " + ".join(f"{e.ref} {money(e.c)}" for e in es) + f" = {money(l.c)}. It is the only combination that adds up.",
                              tags=["several bills, one payment"])
                    moved = True
                elif len(sols) > 1:
                    # prefer a solution all whose entries are of the aliased customer, with the smallest count and tightest dates
                    ranked = sorted(sols, key=lambda s: (len(s), sum(abs((l.date - pool[i].date).days - 3) for i in s)))
                    a, b = ranked[0], ranked[1]
                    if len(a) < len(b) or (sum(abs((l.date - pool[i].date).days - 3) for i in a) + 6 <
                                           sum(abs((l.date - pool[i].date).days - 3) for i in b)):
                        es = [pool[i] for i in a]
                        self.take([l.id], [e.id for e in es], "multi", 0.8,
                                  f"One payment for {len(es)} invoices: " + " + ".join(f"{e.ref} {money(e.c)}" for e in es) + f" = {money(l.c)}. "
                                  f"Other combinations also add up, this one fits the dates best.",
                                  tags=["several bills, one payment", "picked by date"])
                        moved = True
            if not moved:
                break

    # ---------- stage: deposits of checks ----------
    def st_deposits(self):
        deps = sorted(self.fb("deposit"), key=lambda x: x.date)
        progress = True
        while progress:
            progress = False
            for l in deps:
                if l.id in self.mb:
                    continue
                pool = [e for e in self.fe("invoice paid") if -1 <= (l.date - e.date).days <= 60]
                n = l.ncheck or 1
                sols = subset_solutions([e.c for e in pool], l.c, n, n, limit=400)
                if not sols:
                    continue
                if len(sols) == 1:
                    es = [pool[i] for i in sols[0]]
                    self.take_deposit(l, es, 0.95, "the only set of open customer checks that adds up")
                    progress = True
                elif len({tuple(sorted((pool[i].who, pool[i].ref, pool[i].c) for i in sol)) for sol in sols}) == 1:
                    # the same checks written down twice: the earliest copy goes with the deposit, the other is flagged later
                    best = min(sols, key=lambda sol: sorted(pool[i].date for i in sol))
                    es = [pool[i] for i in best]
                    self.take_deposit(l, es, 0.92, "the only set of " + plural(n, "open customer check") + " that adds up (one is written down twice)")
                    progress = True
                else:
                    # prefer solutions made of entries noted as checks, then tighter dates
                    def score(s):
                        es = [pool[i] for i in s]
                        return (-sum(1 for e in es if "check" in e.note.lower()),
                                sum(max(0, (l.date - e.date).days - 14) for e in es),
                                max(e.date for e in es) < l.date - D(days=30))
                    ranked = sorted(sols, key=score)
                    if score(ranked[0]) < score(ranked[1]):
                        es = [pool[i] for i in ranked[0]]
                        self.take_deposit(l, es, 0.8, f"{len(sols)} combinations add up, this one fits the notes and dates best")
                        progress = True
                    else:
                        self.notes.append(("deposit-ambiguous", l.id, len(sols)))
            if not progress:
                break

    def take_deposit(self, l, es, conf, how):
        names = ", ".join(sorted({e.who for e in es}))
        self.take([l.id], [e.id for e in es], "deposit", conf,
                  f"Deposit of {plural(len(es), 'check')}" + (f" (written down {fd(min(e.date for e in es))} to {fd(max(e.date for e in es))})" if len(es) > 1 and min(e.date for e in es) != max(e.date for e in es) else f" (written down {fd(es[0].date)})") + ": " +
                  " + ".join(money(e.c) for e in es) + (f" = {money(l.c)}" if len(es) > 1 else "") + f" ({names}). The bank line gives only the count; this is {how}.",
                  tags=["several bills, one payment"])

    # ---------- stage: whatever is left, loosely ----------
    def st_loose(self):
        self.loose_card()
        self.loose_typos()
        self.loose_deposits_typo()
        self.loose_late()
        self.loose_partials()
        self.loose_late()
        self.loose_multi()
        self.loose_checks()
        self.loose_refs_diff()

    def loose_card(self):
        for l in self.fb("card"):
            mon = l.week
            sat = mon + D(days=5)
            sales = self.fe("card sales", pred=lambda e: mon <= e.date <= sat)
            refs = self.fe("card refund", pred=lambda e: mon <= e.date <= sat)
            ents = sales + refs
            if not ents:
                continue
            tot = sum(e.c for e in ents)
            # try dropping one or two entries (an entry typed twice) or bank paying out more (a sale not written down)
            best = None
            n = len(ents)
            import itertools
            for k in (1, 2):
                for drop in itertools.combinations(range(n), k):
                    keep = [ents[i] for i in range(n) if i not in drop]
                    t = sum(e.c for e in keep)
                    if t <= 0:
                        continue
                    rate = (t - l.c) / t * 100
                    if 1.5 <= rate <= 2.6:
                        # prefer dropping an entry that duplicates another
                        dup = all(any(ents[j].c == ents[i].c and j != i for j in range(n)) for i in drop)
                        cand = (not dup, k, abs(rate - 2.05), drop, rate)
                        if best is None or cand < best:
                            best = cand
                if best:
                    break
            if not best and -0.6 <= (tot - l.c) / max(1, tot) <= 0.4 and len(ents) >= 1:
                rate = (tot - l.c) / tot * 100
                sales_t = sum(e.c for e in sales)
                self.take([l.id], [e.id for e in ents], "card", 0.76,
                          f"Cardpoint payout for the week of {fd(mon)}: the week's entries add up to {money(tot)} and Cardpoint paid {money(l.c)}. "
                          f"The {money(tot - l.c)} ({rate:.1f}%) is far from the usual fee of about 2%: a day's sales may be missing or entered twice.",
                          tags=["fee", "difference too big"], extra={"fee": tot - l.c, "rate": round(rate, 3)})
                continue
            if best:
                drop = best[3]
                keep = [ents[i] for i in range(n) if i not in drop]
                dropped = [ents[i] for i in drop]
                t = sum(e.c for e in keep)
                self.take([l.id], [e.id for e in keep], "card", 0.75,
                          f"Cardpoint payout for the week of {fd(mon)}: the entries add up to {money(t)} without {', '.join(e.id for e in dropped)}, "
                          f"and the payout is {money(l.c)}, which is a normal fee ({best[4]:.2f}%). {', '.join(e.id for e in dropped)} ({money(sum(e.c for e in dropped))}) does not fit this week.",
                          tags=["fee", "picked by fit"], extra={"fee": t - l.c, "rate": round(best[4], 3)})

    def typo_like(self, a, b):
        a, b = abs(a), abs(b)
        if a == b:
            return None
        if digits_transposed(a, b):
            return "two digits swapped"
        if one_digit_off(a, b):
            return "one digit different"
        sa, sb = str(a).rstrip("0"), str(b).rstrip("0")
        if sa == sb and a != b:
            return "decimal point in the wrong place"
        return None

    def loose_typos(self):
        # bank line and entry from the same customer / vendor with a typing-slip difference
        lines = [l for l in self.fb(("payment", "wire")) if l.c > 0]
        cands = []
        for l in lines:
            who = self.who_of(l)
            for e in self.fe("invoice paid"):
                if who is not None and e.who != who:
                    continue
                if who is None and similar(l.payer, e.who) < 0.5:
                    continue
                lag = (l.date - e.date).days
                if not (-3 <= lag <= 20):
                    continue
                t = self.typo_like(l.c, e.c)
                if not t:
                    continue
                named = e.inv in l.refs if l.refs else None
                if l.refs and e.inv not in l.refs:
                    continue
                cands.append((l, e, t, bool(named), lag))
        by_l = defaultdict(list)
        by_e = defaultdict(list)
        for c in cands:
            by_l[c[0].id].append(c)
            by_e[c[1].id].append(c)
        for l, e, t, named, lag in cands:
            if l.id in self.mb or e.id in self.me:
                continue
            if len(by_l[l.id]) > 1 or len(by_e[e.id]) > 1:
                continue
            self.take([l.id], [e.id], "typo", 0.86 if named else 0.8,
                      f"{poss(e.who)} {e.ref}: the bank got {money(l.c)}, the books say {money(e.c)} ({t}). " +
                      (f"The invoice number is on the bank line. " if named else "No invoice number on the bank line, but nothing else fits. ") +
                      f"Written down {fd(e.date)} by {e.by}.",
                      tags=["typed wrong"])

    def loose_deposits_typo(self):
        import itertools
        for l in sorted(self.fb("deposit"), key=lambda x: x.date):
            pool = [e for e in self.fe("invoice paid") if -1 <= (l.date - e.date).days <= 45]
            n = l.ncheck or 1
            if n < 1 or len(pool) < n:
                continue
            found = []
            if n == 1:
                for e in pool:
                    if l.c in self.variants(e.c):
                        found.append((e, [], l.c))
            else:
                k = n - 1
                if len(pool) > 120 or k > 4:
                    continue
                table = defaultdict(list)
                for comb in itertools.combinations(range(len(pool)), k):
                    table[sum(pool[i].c for i in comb)].append(comb)
                for ei, e in enumerate(pool):
                    for t in self.variants(e.c):
                        for comb in table.get(l.c - t, ()):
                            if ei not in comb:
                                found.append((e, [pool[i] for i in comb], t))
            uniq = {}
            for e, rest, t in found:
                uniq[tuple(sorted([e.id] + [x.id for x in rest]))] = (e, rest, t)
            if len(uniq) == 1:
                e, rest, t = list(uniq.values())[0]
                es = rest + [e]
                self.take([l.id], [x.id for x in es], "deposit", 0.8,
                          f"Deposit of {plural(len(es), 'check')}: it adds up only if {poss(e.who)} {e.ref} is {money(t)} instead of {money(e.c)} ({self.typo_like(e.c, t) or 'a typing slip'}).",
                          tags=["several bills, one payment", "typed wrong"])

    def variants(self, c):
        s = str(abs(c))
        out = set()
        for i in range(len(s) - 1):
            t = s[:i] + s[i + 1] + s[i] + s[i + 2:]
            if t != s and not t.startswith("0"):
                out.add(int(t))
        for i in range(len(s)):
            for d in "0123456789":
                if d != s[i]:
                    t = s[:i] + d + s[i + 1:]
                    if not t.startswith("0"):
                        out.add(int(t))
        for mult in (10, 100):
            out.add(abs(c) * mult)
            if abs(c) % mult == 0:
                out.add(abs(c) // mult)
        out.discard(abs(c))
        sign = -1 if c < 0 else 1
        return {sign * x for x in out}

    def loose_late(self):
        # the amount is exactly right and the customer is the right one, only the date is far off
        for l in sorted(self.fb(("payment", "wire")), key=lambda x: x.date):
            if l.c <= 0 or l.id in self.mb:
                continue
            who = self.who_of(l)
            pool = self.fe("invoice paid", who=who) if who else self.fe("invoice paid")
            cs = [e for e in pool if e.c == l.c and (not l.refs or e.inv in l.refs) and -30 <= (l.date - e.date).days <= 200]
            if len(cs) != 1:
                continue
            e = cs[0]
            others = [x for x in self.fb(("payment", "wire")) if x.id != l.id and x.c == l.c and self.who_of(x) == who]
            if others:
                continue
            lag = (l.date - e.date).days
            self.take([l.id], [e.id], "late", 0.8,
                      f"Same amount as {poss(e.who)} {e.ref}" + (" and the invoice number is on the bank line" if l.refs else "") +
                      f". Written down {fd(e.date)} and the bank got it {fd(l.date)}, which is {abs(lag)} days " + ("later" if lag >= 0 else "earlier") + " than usual.",
                      tags=["date far off"])

    def loose_partials(self):
        for e in sorted(self.fe("invoice paid"), key=lambda x: x.date):
            if e.id in self.me:
                continue
            who_lines = [l for l in self.fb(("payment", "wire")) if l.c > 0 and -2 <= (l.date - e.date).days <= 150
                         and (self.who_of(l) == e.who or (self.who_of(l) is None and similar(l.payer, e.who) >= 0.5))]
            if len(who_lines) < 2:
                continue
            sols = subset_solutions([l.c for l in who_lines], e.c, 2, 4)
            sols = [s for s in sols if not any(who_lines[i].refs and e.inv not in who_lines[i].refs for i in s)]
            if len(sols) == 1:
                ls = sorted([who_lines[i] for i in sols[0]], key=lambda x: x.date)
                self.take([l.id for l in ls], [e.id], "partial", 0.85,
                          f"{e.who} paid {e.ref} ({money(e.c)}) in {len(ls)} pieces: " + " + ".join(f"{money(l.c)} on {fd(l.date)}" for l in ls) + f" = {money(sum(l.c for l in ls))}. Nothing else fits.",
                          tags=["paid in pieces"])

    def loose_multi(self):
        # the invoice numbers on the bank line do not all agree with the books, but the amounts add up for one customer
        for l in sorted(self.fb(("payment", "wire")), key=lambda x: x.date):
            if l.c <= 0 or l.id in self.mb or l.part is not None:
                continue
            who = self.who_of(l)
            if not who:
                continue
            pool = [e for e in self.fe("invoice paid", who=who) if -2 <= (l.date - e.date).days <= 21]
            if len(pool) < 2:
                continue
            kmin = 2 if l.ninv is None else l.ninv
            kmax = 5 if l.ninv is None else l.ninv
            sols = subset_solutions([e.c for e in pool], l.c, kmin, kmax)
            if len(sols) == 1:
                es = [pool[i] for i in sols[0]]
                self.take([l.id], [e.id for e in es], "multi", 0.82,
                          f"One payment for {len(es)} invoices from {who}: " + " + ".join(f"{e.ref} {money(e.c)}" for e in es) + f" = {money(l.c)}. "
                          f"The invoice numbers on the bank line do not all match the books, but this is the only combination that adds up.",
                          tags=["several bills, one payment", "numbers differ"])

    def loose_refs_diff(self):
        # the invoice number is on the bank line, the amount is a little off: a short payment, a fee, a discount
        for l in sorted(self.fb(("payment", "wire")), key=lambda x: x.date):
            if l.c <= 0 or not l.refs or l.id in self.mb:
                continue
            ents = []
            for r in l.refs:
                cand = sorted([e for e in self.inv_index.get(r, ()) if e.id not in self.me and e.kind == "invoice paid"], key=lambda e: e.date)
                if not cand:
                    ents = None
                    break
                ents.append(cand[0])
            if not ents:
                continue
            s = sum(e.c for e in ents)
            d = l.c - s
            if d == 0 or abs(d) > max(3000, abs(s) * 0.04):
                continue
            if "in parts" in ents[0].note.lower() and d < 0 and len(ents) == 1:
                continue
            self.take([l.id], [e.id for e in ents], "invoice", 0.8,
                      f"{', '.join('INV ' + str(e.inv) for e in ents)} is named on the bank line, but the bank got {money(l.c)} and the books say {money(s)}: "
                      f"{money(abs(d))} {'less' if d < 0 else 'more'}. Probably a short payment or a fee; nothing else fits.",
                      tags=["amount differs"])

    def loose_checks(self):
        for l in self.fb("check"):
            cands = [e for e in self.fe(pred=lambda e: e.chk is not None) if e.c == l.c and -3 <= (l.date - e.date).days <= 60]
            if len(cands) == 1:
                e = cands[0]
                self.take([l.id], [e.id], "check", 0.82,
                          f"The bank cashed check {l.chk}; the books have a check for the same amount to {e.who} written down as number {e.chk}. Same amount, same time, nothing else fits: the number was probably typed wrong.",
                          tags=["typed wrong"])

    def finish(self):
        self.find_duplicates()
        self.explain_open()

    # ---------- duplicates ----------
    def find_duplicates(self):
        self.dups_books = {}
        self.dups_bank = {}
        matched = [e for e in self.books if e.id in self.me]
        for e in self.fe():
            twin = None
            for m in matched:
                if m.who == e.who and m.kind == e.kind and m.c == e.c and abs((m.date - e.date).days) <= 30 and \
                        ((m.ref and m.ref == e.ref) or (not m.ref and not e.ref and m.note == e.note and abs((m.date - e.date).days) <= 3)):
                    if twin is None or abs((m.date - e.date).days) < abs((twin.date - e.date).days):
                        twin = m
            if twin:
                self.dups_books[e.id] = twin.id
        matched_b = [l for l in self.bank if l.id in self.mb]
        for l in self.fb():
            twin = None
            for m in matched_b:
                if m.kind == l.kind and m.payer == l.payer and m.c == l.c and m.last4 == l.last4 and abs((m.date - l.date).days) <= 21 and m.kind in ("transfer", "payment", "wire", "check", "refund"):
                    if twin is None or abs((m.date - l.date).days) < abs((twin.date - l.date).days):
                        twin = m
            if twin:
                self.dups_bank[l.id] = twin.id

    # ---------- why each open item is open ----------
    def explain_open(self):
        self.open_bank = {}
        self.open_books = {}
        min_chk = min([e.chk for e in self.books if e.chk is not None] or [10**9])
        for l in self.fb():
            cat, why = self.explain_bank(l, min_chk)
            self.open_bank[l.id] = {"id": l.id, "why": why, "cat": cat}
        for e in self.fe():
            cat, why = self.explain_books(e)
            self.open_books[e.id] = {"id": e.id, "why": why, "cat": cat}

    def explain_bank(self, l, min_chk):
        if l.id in self.dups_bank:
            t = self.B[self.dups_bank[l.id]]
            tw = self.mb[t.id]
            what = "sent" if l.c < 0 else "received"
            return "paid twice", (f"Looks like the same payment {what} twice: {t.id} on {fd(t.date)} has the same amount to {l.payer.title()}, and the books show it once"
                                   f" ({', '.join(tw.books)}). One of the two has nothing in the books.")
        if l.kind == "check":
            if l.chk < min_chk:
                return "last year", (f"Check {l.chk} was written before this year (this year's books start at check {min_chk}) and cleared in {month_name(l.date)}. "
                                      f"It belongs to last year's books, where it was still out at year end.")
            return "missing", f"Check {l.chk} cleared but there is no entry in the books for a check with that number."
        if l.kind == "deposit":
            return "missing", (f"Deposit of {l.ncheck} {'check' if l.ncheck == 1 else 'checks'}, {money(l.c)}. No set of that many customer entries in the books adds up to it, "
                               f"so a check may never have been written down, or one amount was typed wrong.")
        if l.kind == "interest":
            return "bank only", f"Interest the bank paid. It is not written down in the books."
        if l.kind == "charge":
            return "bank only", f"Monthly account charge taken by the bank. It is not written down in the books."
        if l.kind == "debit":
            n = len([x for x in self.bank if x.kind == "debit" and x.payer == l.payer])
            return "bank only", (f"Direct debit to {l.payer.title()}: {n} of them this year and none are in the books. Nobody wrote down what it is for.")
        if l.kind in ("payment", "wire") and l.c > 0:
            ref = f" The text names invoice {', '.join(map(str, l.refs))}." if l.refs else ""
            return "missing", (f"Money came in from {l.payer.title()} and nothing in the books fits it.{ref} It looks like a payment that was never written down.")
        if l.kind == "transfer":
            return "missing", f"Transfer to {l.payer.title()} with nothing in the books to match it."
        return "missing", "Nothing in the books fits this line."

    def explain_books(self, e):
        end = max(x.date for x in self.bank)
        if e.id in self.dups_books:
            t = self.E[self.dups_books[e.id]]
            lag = (e.date - t.date).days
            when = f"{abs(lag)} days " + ("later" if lag >= 0 else "earlier")
            return "entered twice", (f"Looks like the same entry written twice: {t.id} ({t.who}, {t.ref or t.kind}, {money(t.c)}) is already matched, "
                                      f"and this one is the same, {when}, entered by {e.by.title()}. Delete one of them.")
        left = (end - e.date).days
        if e.kind == "card sales" or e.kind == "card refund":
            wk = e.date - D(days=e.date.weekday())
            if left < 10:
                return "timing", (f"Card sales for the week of {fd(wk)}. Cardpoint pays a week's sales out the following week, which is after the year ends.")
            return "missing", f"Card sales written down {fd(e.date)} that no Cardpoint payout accounts for."
        if e.kind == "expenses":
            if left < 10:
                return "timing", f"Expense for {e.who} ({e.note}) written down {fd(e.date)}; it is paid back at the start of next month, after the year ends."
            return "missing", f"Expense for {e.who} ({e.note}) written down {fd(e.date)} but never paid back."
        if left <= 6 and e.kind in ("invoice paid", "rent", "electricity", "wages", "bill paid", "refund"):
            return "timing", (f"{e.who} {e.ref or e.kind} written down {fd(e.date)}, within a week of the year's end. The bank usually takes it 0 to 6 days later, so it is next year's.")
        if e.kind == "invoice paid":
            return "missing", (f"{e.who} {e.ref} ({money(e.c)}) was written down {fd(e.date)} but nothing like it reached the bank.")
        if e.kind == "bill paid":
            return "missing", f"Bill {e.ref} from {e.who} written down as paid {fd(e.date)}, but nothing left the bank for it."
        return "missing", "Nothing at the bank fits this entry."
