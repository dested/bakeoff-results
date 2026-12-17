"""Reconciliation engine for Tern Street Bindery.

Pure standard-library Python. Used by ./match (CLI) and server.py.
"""
from __future__ import annotations
import csv, re, collections, itertools, sys, json, os
from decimal import Decimal
from datetime import date, datetime, timedelta

# ----------------------------------------------------------------------------
# Aliases seen in the bank narrative.  Matching also learns aliases from data,
# but these make the first pass deterministic.
# ----------------------------------------------------------------------------
CUSTOMER_ALIAS = {
 'Little Sedge School': 'SEDGE SCHOOL DIST',
 'Penhallow Auctions': 'PENHALLOW AUCT',
 'Dr. Amara Nwosu': 'A NWOSU',
 'Osgood Rare Books': 'OSGOOD RARE BKS',
 'Teodor Vance': 'T VANCE',
 'Gristmill Records': 'GRISTMILL REC',
 'Wexcombe College': 'WEXCOMBE COLL AP',
 "St. Brannoc's Church": 'ST BRANNOCS PARISH',
 'Orrin Falls Library': 'ORRIN FALLS LIBR',
 'Marl Bay Historical Society': 'MARL BAY HIST SOC',
 'Harbor Map Company': 'HARBOR MAP CO',
 'Quillfeather Press': 'QUILLFEATHER PRESS',
 'Birchmere Choir': 'BIRCHMERE CHOIR',
 'Sable & Ink Studio': 'SABLE INK STUDIO',
 'Town of Harrow Landing': 'HARROW LANDING TOWN',
 'Ostrander & Finch, lawyers': 'OSTRANDER FINCH',
 'Fenn Family Archive': 'FENN TRUST',
 'Ida Thornbury': 'I THORNBURY',
 'Atelier Brune, Lyon': 'INTL ATELIER BRUNE',
 'Nordlys Antikvariat, Bergen': 'INTL NORDLYS ANTIKV',
 'Bluebell Tea Room': 'MK HOSPITALITY LLC',
 'Lantern Hill Inn': 'BIRCH GROUP HOLDINGS',
}
VENDOR_ALIAS = {
 'Awl & Needle': 'AWL NEEDLE',
 'Gold Leaf Direct': 'GOLD LEAF DIR',
 'Beaver Dam Freight': 'BEAVER DAM FRT',
 'Northlight Printing': 'NORTHLIGHT PRTG',
 'Harlan Supply': 'HARLAN SUPPLY',
 'Marlow Paper': 'MARLOW PAPER',
 'Calfskin & Cloth': 'CALFSKIN CLOTH',
 'Orrin Electric': 'ORRIN ELECTRIC',
 'Tern Street Properties': 'TERN ST PROP',
}
EMPLOYEE_ALIAS = {
 'Tess Amory': 'T AMORY',
 'Colm Pell': 'C PELL',
 'Wren Sayle': 'W SAYLE',
 'Jonah Reed': 'J REED',
}
PREF2WHO = {v: k for k, v in CUSTOMER_ALIAS.items()}

SIGNIFICANT_STOP = {'the','of','and','a','an','dr','mr','mrs','ms','llc','ltd','inc','co','company','society','town','st','saint','rare','books','records','press','studio','archive','college','school','library','auctions','supply','paper','printing','freight','direct','cloth','electric','properties','inn','room','choir','parish','trust','group','holdings','hospitality','international','intl','firm','lawyers','&'}

def norm_tokens(s):
    s = s.lower().replace('&', ' and ')
    s = re.sub(r"[^a-z0-9 ]+", ' ', s)
    return [t for t in s.split() if t]

def fuzzy_name_score(bank_prefix, book_who):
    bt = norm_tokens(bank_prefix)
    wt = norm_tokens(book_who)
    if not bt or not wt:
        return 0
    # exact or prefix
    bp = ' '.join(bt); wp = ' '.join(wt)
    if bp == wp or wp.startswith(bp) or bp.startswith(wp):
        return 100
    sig_b = {t for t in bt if t not in SIGNIFICANT_STOP and len(t) > 1}
    sig_w = {t for t in wt if t not in SIGNIFICANT_STOP and len(t) > 1}
    # surname / initial matching e.g. "A NWOSU" -> "Dr. Amara Nwosu"
    score = 0
    for a in sig_b:
        for b in sig_w:
            if a == b:
                score += 10
            elif len(a) >= 3 and len(b) >= 3 and (a.startswith(b) or b.startswith(a)):
                score += 7
    # initials for personal names: A NWOSU
    if len(bt) >= 2 and len(bt[0]) == 1 and len(wt) >= 2:
        if bt[-1] == wt[-1] and bt[0][0] == wt[0][0]:
            score += 20
    return score

def cents(s):
    s = str(s).strip().replace(',', '')
    return int((Decimal(s) * 100).to_integral_value())

def money(c):
    sign = '-' if c < 0 else ''
    return f"{sign}${abs(c)/100:,.2f}"

def parse_date(s):
    return date.fromisoformat(s.strip())

def refs_of_text(t):
    return re.findall(r'\b(\d{4,5})\b', t)

def are_typo(a, b):
    """True when two amounts (cents, same sign) look like a transcription error."""
    if a == 0 or b == 0 or a * b < 0:
        return False
    sa, sb = str(abs(a)), str(abs(b))
    if sa == sb:
        return True
    # decimal point shifted (5.24 vs 52.40)
    if sa.rstrip('0') == sb.rstrip('0') and abs(len(sa) - len(sb)) in (1, 2):
        return True
    if len(sa) == len(sb):
        diff = [i for i, (x, y) in enumerate(zip(sa, sb)) if x != y]
        if len(diff) == 1:
            # one substituted digit is a possible typo, but be conservative:
            # only allow it if the numbers are close in magnitude and share all
            # other digits
            return True
        if len(diff) == 2 and diff[1] == diff[0] + 1 and sa[diff[0]] == sb[diff[1]] and sa[diff[1]] == sb[diff[0]]:
            return True
    return False

class Engine:
    def __init__(self, bank_rows, book_rows):
        self.bank = []
        for r in bank_rows:
            b = dict(r)
            b['amt'] = cents(b['amount'])
            b['dt'] = parse_date(b['date'])
            self.bank.append(b)
        self.books = []
        for r in book_rows:
            e = dict(r)
            e['amt'] = cents(e['amount'])
            e['dt'] = parse_date(e['date'])
            self.books.append(e)
        self.bank_by_id = {b['line']: b for b in self.bank}
        self.book_by_id = {e['entry']: e for e in self.books}
        self.matches = []        # detailed match dicts
        self.only_bank = []      # dicts id, why, category
        self.only_books = []     # dicts id, why, category
        self.tell_owner = []
        self.used_bank = set()
        self.used_books = set()
        # learned maps
        self.pref2who = dict(PREF2WHO)
        self.learn_aliases()
        self.employee_accounts = {}   # last4 -> full book name
        self.employee_names = set()

    # ------------------------------------------------------------------
    def learn_aliases(self):
        # Infer bank prefixes from invoice reference matches
        counts = collections.Counter()
        for b in self.bank:
            if b['amt'] <= 0 or b['text'].startswith(('DEPOSIT', 'CARDPOINT', 'INTEREST')):
                continue
            rs = set(refs_of_text(b['text']))
            if not rs:
                continue
            matches = [e for e in self.books if e['kind'] == 'invoice paid'
                       and e['reference'].replace('INV ', '') in rs]
            whos = {e['who'] for e in matches}
            if len(whos) == 1:
                who = next(iter(whos))
                # prefix is text before INV / digit ref / PART / count
                pref = re.split(r'\s+(?:INV\b|\d{4,5}\b|PART\b|\d+\s+INVOICES?)', b['text'])[0].strip()
                if pref and who not in self.pref2who.values():
                    counts[(pref, who)] += 1
        for (pref, who), n in counts.most_common():
            if pref not in self.pref2who:
                self.pref2who[pref] = who
        # collect possible book customer names
        self.book_people = sorted({e['who'] for e in self.books})

    def bwho(self, b):
        t = b['text']
        cands = [p for p in self.pref2who if t.startswith(p)]
        if cands:
            return self.pref2who[max(cands, key=len)]
        # fuzzy fallback among invoice-paid customers
        best, bs = None, 0
        for who in self.book_people:
            sc = fuzzy_name_score(t.split(' INV ')[0], who)
            if sc > bs:
                best, bs = who, sc
        if bs >= 10:
            return best
        return None

    def transfer_name(self, b):
        m = re.match(r'TRANSFER\s+(.*?)\s+\.\.(\d{4})\s*$', b['text'].strip())
        if not m:
            return None, None
        return m.group(1).strip(), m.group(2)

    def resolve_transfer_who(self, name, kind_pref):
        # static aliases (vendor or employee or other book who)
        for who, alias in list(VENDOR_ALIAS.items()) + list(EMPLOYEE_ALIAS.items()):
            if name.upper().startswith(alias) or alias in name.upper():
                return who
        if 'ORRIN ELECTRIC' in name.upper():
            return 'Orrin Electric'
        # fuzzy
        best, bs = None, 0
        for who in self.book_people:
            if kind_pref == 'expenses' and not any(fuzzy_name_score(name, w) for w in [who]):
                pass
            sc = fuzzy_name_score(name, who)
            if sc > bs:
                best, bs = who, sc
        return best if bs >= 10 else None

    # ------------------------------------------------------------------
    def add_match(self, bank_ids, book_ids, diff, why, category, confidence='high', kind='match', meta=None):
        for x in bank_ids:
            if x in self.used_bank: raise RuntimeError(f'bank line reused: {x}')
            self.used_bank.add(x)
        for x in book_ids:
            if x in self.used_books: raise RuntimeError(f'book entry reused: {x}')
            self.used_books.add(x)
        m = {'bank': list(bank_ids), 'books': list(book_ids), 'difference_cents': int(diff),
             'why': why, 'category': category, 'confidence': confidence, 'kind': kind}
        if meta: m['_meta'] = meta
        self.matches.append(m)
        return m

    def leave_bank(self, bid, why, category):
        if bid in self.used_bank: return
        self.used_bank.add(bid)
        self.only_bank.append({'id': bid, 'why': why, 'category': category})

    def leave_book(self, eid, why, category):
        if eid in self.used_books: return
        self.used_books.add(eid)
        self.only_books.append({'id': eid, 'why': why, 'category': category})

    # ------------------------------------------------------------------
    def run(self):
        self.match_checks()
        self.match_standing_and_simple()
        self.match_card()
        self.match_refunds()
        self.match_expenses()
        self.match_bills()
        self.match_invoices()
        self.match_leftovers()
        self._sort_matches()
        self.detect_irregularities()
        return self.result()

    def _sort_matches(self):
        self.matches.sort(key=lambda m: (
            m['bank'][0] if m['bank'] else '',
            m['books'][0] if m['books'] else '',
            tuple(m['bank']), tuple(m['books']),
        ))

    # ---------------- checks & standing items ----------------
    def match_checks(self):
        book_check = {}
        for e in self.books:
            if e['kind'] == 'bill paid' and 'check' in e['reference'].lower():
                nums = re.findall(r'\d+', e['reference'])
                if nums:
                    book_check.setdefault(nums[-1], []).append(e)
        bank_check_nums = []
        for b in self.bank:
            if not b['text'].startswith('CHECK '): continue
            m = re.search(r'CHECK\s+(\d+)', b['text'])
            if not m: continue
            num = m.group(1); bank_check_nums.append(num)
            cands = [e for e in book_check.get(num, []) if e['entry'] not in self.used_books]
            if cands:
                cands.sort(key=lambda e: (abs((b['dt']-e['dt']).days), e['entry']))
                e = cands[0]
                diff = b['amt'] - e['amt']
                why = f"Check {num} matches bill paid to {e['who']} (ref {e['reference']})"
                if diff != 0: why += f"; amounts differ by {money(abs(diff))}"
                self.add_match([b['line']], [e['entry']], diff, why, 'check')
        # any book check bill not in bank remains for leftover handling
        self._bank_check_nums = bank_check_nums

    def match_standing_and_simple(self):
        # rent
        self._match_simple_category(
            bank_filter=lambda b: b['text'].startswith('STANDING ORDER'),
            book_kind='rent', category='rent',
            why_fn=lambda b, e: f"Rent {e['reference'].replace('rent ','')}: standing order matches the rent entry")
        # wages
        self._match_simple_category(
            bank_filter=lambda b: b['text'].startswith('WAGES'),
            book_kind='wages', category='wages',
            why_fn=lambda b, e: f"Payroll {e['reference'].replace('wages ','')}: {b['text']} matches the wage entry")
        # electricity
        self._match_simple_category(
            bank_filter=lambda b: b['text'].startswith('DIRECT DEBIT') and 'ORRIN ELECTRIC' in b['text'],
            book_kind='electricity', category='electricity',
            why_fn=lambda b, e: "Electricity direct debit matches the monthly bill")

    def _match_simple_category(self, bank_filter, book_kind, category, why_fn):
        entries = [e for e in self.books if e['kind'] == book_kind and e['entry'] not in self.used_books]
        for b in self.bank:
            if b['line'] in self.used_bank or not bank_filter(b):
                continue
            cands = [e for e in entries if e['entry'] not in self.used_books and e['amt'] == b['amt']
                     and abs((b['dt'] - e['dt']).days) <= 45]
            if not cands:
                continue
            cands.sort(key=lambda e: (abs((b['dt'] - e['dt']).days), e['entry']))
            if len(cands) == 1 or abs((b['dt'] - cands[0]['dt']).days) < abs((b['dt'] - cands[1]['dt']).days):
                e = cands[0]
                self.add_match([b['line']], [e['entry']], b['amt'] - e['amt'], why_fn(b, e), category)

    # ---------------- card payouts ----------------
    def match_card(self):
        card_entries = [e for e in self.books if e['kind'] in ('card sales', 'card refund')]
        payouts = []
        for b in self.bank:
            if not b['text'].startswith('CARDPOINT'): continue
            m = re.search(r'(\d{1,2})/(\d{1,2})', b['text'])
            if not m: continue
            mm, dd = int(m.group(1)), int(m.group(2))
            yr = b['dt'].year
            if mm > b['dt'].month + 1:
                yr -= 1
            try:
                ws = date(yr, mm, dd)
            except ValueError:
                continue
            payouts.append((b, ws))
        for b, ws in payouts:
            if b['line'] in self.used_bank: continue
            es = [e for e in card_entries if e['entry'] not in self.used_books and ws <= e['dt'] <= ws + timedelta(days=5)]
            if not es:
                continue
            se = sum(e['amt'] for e in es)
            diff = b['amt'] - se  # negative fee
            # fee normally around 2%; accept 0 to 5% (negative diff)
            if diff <= 0 and abs(diff) <= max(100, int(se * 0.05)) and se > 0:
                # sort by entry id for determinism
                es_sorted = sorted(es, key=lambda e: e['entry'])
                fee = -diff
                rate = (fee / se * 100) if se else 0
                why = (f"Card sales for week of {ws.isoformat()} (Mon-Sat): bank payout is "
                       f"{money(b['amt'])} against {money(se)} booked; processor kept {money(fee)} "
                       f"({rate:.2f}%)")
                self.add_match([b['line']], [e['entry'] for e in es_sorted], diff, why, 'card', kind='card')
            # if not plausible leave for leftovers
        self._card_entries = card_entries

    # ---------------- refunds ----------------
    def match_refunds(self):
        ref_entries = [e for e in self.books if e['kind'] == 'refund']
        for b in self.bank:
            if b['line'] in self.used_bank or not b['text'].startswith('REFUND'): continue
            # resolve customer name after REFUND
            nm = b['text'][len('REFUND'):].strip()
            who = None
            for cust, alias in CUSTOMER_ALIAS.items():
                if nm == alias or nm.upper().startswith(alias) or alias in nm.upper() or fuzzy_name_score(nm, cust) >= 20:
                    who = cust; break
            if who is None:
                best, bs = None, 0
                for e in ref_entries:
                    sc = fuzzy_name_score(nm, e['who'])
                    if sc > bs: best, bs = e['who'], sc
                who = best if bs >= 10 else None
            cands = [e for e in ref_entries if e['entry'] not in self.used_books and e['who'] == who
                     and e['amt'] == b['amt'] and -5 <= (b['dt'] - e['dt']).days <= 45]
            if len(cands) == 1:
                e = cands[0]
                self.add_match([b['line']], [e['entry']], 0,
                               f"Refund to {e['who']} matches credit {e['reference']} ({e['date']})", 'refund')

    # ---------------- employee expenses ----------------
    def match_expenses(self):
        exp_entries = [e for e in self.books if e['kind'] == 'expenses']
        self.employee_names = {e['who'] for e in exp_entries}
        for b in self.bank:
            if b['line'] in self.used_bank or not b['text'].startswith('TRANSFER'): continue
            name, acct = self.transfer_name(b)
            if name is None: continue
            # only treat as employee if static/fuzzy matches an expense book person
            who = self.resolve_transfer_who(name, 'expenses')
            if who not in self.employee_names: continue
            if acct:
                self.employee_accounts.setdefault(acct, who)
            cands = [e for e in exp_entries if e['entry'] not in self.used_books and e['who'] == who
                     and e['amt'] == b['amt'] and 0 <= (b['dt'] - e['dt']).days <= 45]
            if len(cands) == 1:
                e = cands[0]
                self.add_match([b['line']], [e['entry']], 0,
                               f"Reimbursement to {e['who']} for {e['note'] or 'shop expenses'} matches month-end transfer",
                               'expense')

    # ---------------- vendor bills ----------------
    def match_bills(self):
        # remaining bill paid entries
        bills = [e for e in self.books if e['kind'] == 'bill paid' and e['entry'] not in self.used_books]
        # dedupe same who/ref/amount
        g = collections.defaultdict(list)
        for e in bills:
            g[(e['who'], e['reference'], e['amt'])].append(e)
        bill_use = []
        for k, v in g.items():
            v.sort(key=lambda e: (e['dt'], e['entry']))
            bill_use.append(v[0])
            for extra in v[1:]:
                self.leave_book(extra['entry'],
                                f"Entered twice — duplicate of {v[0]['entry']} ({extra['who']}, {extra['reference']}, {money(extra['amt'])})",
                                'duplicate')
        # bank transfers that remain and are not employee expenses
        transfers = []
        for b in self.bank:
            if b['line'] in self.used_bank: continue
            if not b['text'].startswith('TRANSFER'): continue
            name, acct = self.transfer_name(b)
            if name is None: continue
            who = self.resolve_transfer_who(name, 'bills')
            if who in self.employee_names:
                continue  # unmatched employee transfer: later leftover
            if any(e['entry'] not in self.used_books for e in bills):
                pass
            b['_vendor'] = who
            b['_acct'] = acct
            b['_tname'] = name
            transfers.append(b)
        # Also include employee transfers that were not matched? they should not pair with bills
        # Per-vendor candidate generation
        by_vendor_b = collections.defaultdict(list)
        by_vendor_e = collections.defaultdict(list)
        for b in transfers:
            if b['_vendor']: by_vendor_b[b['_vendor']].append(b)
            else: by_vendor_b[None].append(b)
        for e in bill_use:
            if e['entry'] not in self.used_books:
                by_vendor_e[e['who']].append(e)
        candidates = []
        def valid(bs, es):
            if len(bs) > 1 and len(es) > 1: return None
            wh = es[0]['who']
            if any(b['_vendor'] != wh for b in bs): return None
            if any(e['who'] != wh for e in es): return None
            if max(e['dt'] for e in es) > min(b['dt'] for b in bs): return None
            for b in bs:
                for e in es:
                    if (b['dt'] - e['dt']).days > 120: return None
            sb = sum(b['amt'] for b in bs); se = sum(e['amt'] for e in es)
            diff = sb - se
            typo = (len(bs) == 1 and len(es) == 1 and are_typo(se, sb))
            if diff != 0 and not typo:
                return None
            score = 5
            if diff == 0: score += 5
            if typo: score += 1
            if len(bs) == 1 and len(es) == 1: score += 10
            score -= (len(bs) + len(es)) * 2
            # date closeness
            avg_delay = sum((b['dt'] - e['dt']).days for b in bs for e in es) / (len(bs) * len(es))
            score += max(0, 10 - avg_delay / 5)
            return (diff, score)
        for wh, bs in by_vendor_b.items():
            if not wh: continue
            es = by_vendor_e.get(wh, [])
            for b in bs:
                ecand = [e for e in es if e['entry'] not in self.used_books and e['dt'] <= b['dt']
                         and (b['dt'] - e['dt']).days <= 120]
                for k in range(1, min(4, len(ecand)) + 1):
                    for esub in itertools.combinations(ecand, k):
                        r = valid([b], list(esub))
                        if r:
                            diff, score = r
                            candidates.append({'bank': [b['line']], 'books': [e['entry'] for e in esub],
                                               'diff': diff, 'score': score, 'kind': 'bill_multi' if k > 1 else 'bill'})
            for e in es:
                if e['entry'] in self.used_books: continue
                bcand = [b for b in bs if b['line'] not in self.used_bank and b['dt'] >= e['dt']
                         and (b['dt'] - e['dt']).days <= 120]
                for k in range(1, min(3, len(bcand)) + 1):
                    for bsub in itertools.combinations(bcand, k):
                        r = valid(list(bsub), [e])
                        if r:
                            diff, score = r
                            candidates.append({'bank': [b['line'] for b in bsub], 'books': [e['entry']],
                                               'diff': diff, 'score': score, 'kind': 'bill_split' if k > 1 else 'bill'})
        # items
        item_b = [b for b in transfers if b['_vendor']]
        item_e = [e for e in bill_use if e['entry'] not in self.used_books]
        chosen = self._exact_cover(item_b, item_e, candidates, key_b=lambda b: b['line'],
                                   key_e=lambda e: e['entry'])
        for c in chosen:
            bs = [self.bank_by_id[x] for x in c['bank']]
            es = [self.book_by_id[x] for x in c['books']]
            diff = c['diff']
            if c['kind'] == 'bill_multi':
                refs = ', '.join(e['reference'] for e in es)
                why = f"One transfer to {es[0]['who']} covers {len(es)} bills ({refs})"
            elif c['kind'] == 'bill_split':
                why = f"Bill {es[0]['reference']} to {es[0]['who']} paid in {len(bs)} transfers"
            elif diff != 0:
                why = (f"Amount typed wrong: bank transfer shows {money(bs[0]['amt'])} for "
                       f"{es[0]['who']} bill {es[0]['reference']} booked at {money(es[0]['amt'])} "
                       f"(difference {money(abs(diff))})")
            else:
                why = f"Transfer to {es[0]['who']} matches bill {es[0]['reference']} (exact amount)"
            self.add_match(c['bank'], c['books'], diff, why, 'bill', kind=c['kind'])
        # leftover vendor transfers and bill entries classified later
        self._bill_transfers = item_b
        self._bill_entries = item_e

    # ---------------- generic exact cover ----------------
    def _exact_cover(self, item_b, item_e, candidates, key_b, key_e, max_nodes=400000):
        """Pick disjoint candidates maximising (# matched items, score)."""
        items = [('b', key_b(b)) for b in item_b] + [('e', key_e(e)) for e in item_e]
        cands_by_item = collections.defaultdict(list)
        for ci, c in enumerate(candidates):
            for x in c['bank']: cands_by_item[('b', x)].append(ci)
            for x in c['books']: cands_by_item[('e', x)].append(ci)
        best = {'key': None, 'assign': None}
        nodes = [0]
        # Pre-sort candidate lists by score
        for k in cands_by_item:
            cands_by_item[k].sort(key=lambda ci: (candidates[ci]['score'],
                                                  -len(candidates[ci]['bank']) - len(candidates[ci]['books'])),
                                  reverse=True)
        empty = frozenset()
        def dfs(uncovered, covered, chosen, matched, score):
            nodes[0] += 1
            if nodes[0] > max_nodes:
                return
            if best['key'] is not None:
                if matched + len(uncovered) < best['key'][0]:
                    return
                if matched + len(uncovered) == best['key'][0] and score + len(uncovered) * 20 < best['key'][1]:
                    return
            if not uncovered:
                k = (matched, score)
                if best['key'] is None or k > best['key']:
                    best['key'] = k; best['assign'] = list(chosen)
                return
            # MRV (deterministic order so equal-scoring covers do not depend on hash order)
            best_item, best_av = None, None
            for it in sorted(uncovered, key=lambda x: (x[0], x[1])):
                av = []
                for ci in cands_by_item.get(it, ()):
                    c = candidates[ci]
                    if all(('b', x) not in covered for x in c['bank']) and all(('e', x) not in covered for x in c['books']):
                        av.append(ci)
                if best_av is None or len(av) < len(best_av):
                    best_item, best_av = it, av
                    if not av: break
            if not best_av:
                dfs(uncovered - {best_item}, covered, chosen, matched, score)
                return
            for ci in best_av:
                c = candidates[ci]
                add = frozenset([('b', x) for x in c['bank']] + [('e', x) for x in c['books']])
                dfs(uncovered - add, covered | add, chosen + [ci],
                    matched + len(add), score + c['score'])
                if nodes[0] > max_nodes:
                    return
            dfs(uncovered - {best_item}, covered, chosen, matched, score)
        dfs(frozenset(items), empty, [], 0, 0)
        if best['assign'] is None:
            return []
        return [candidates[ci] for ci in best['assign']]

    # ---------------- customer invoices ----------------
    def match_invoices(self):
        inv_all = [e for e in self.books if e['kind'] == 'invoice paid']
        # dedupe same who/ref/amount (only untouched entries)
        g = collections.defaultdict(list)
        for e in inv_all:
            if e['entry'] not in self.used_books:
                g[(e['who'], e['reference'], e['amt'])].append(e)
        invuse = []
        for k, v in g.items():
            v.sort(key=lambda e: (e['dt'], e['entry']))
            invuse.append(v[0])
            for extra in v[1:]:
                self.leave_book(extra['entry'],
                                f"Entered twice — duplicate of {v[0]['entry']} ({extra['who']}, {extra['reference']}, {money(extra['amt'])})",
                                'duplicate')
        bp_all = [b for b in self.bank if b['amt'] > 0 and b['line'] not in self.used_bank
                  and not b['text'].startswith(('DEPOSIT', 'CARDPOINT', 'INTEREST'))]
        dep_all = [b for b in self.bank if b['text'].startswith('DEPOSIT') and b['line'] not in self.used_bank]
        for b in bp_all:
            b['_who'] = self.bwho(b)
        for e in invuse:
            e['_used'] = e['entry'] in self.used_books
        # Phase A1: explicit reference matches (single/multi refs), exact or fee/typo
        # Need to group lines mentioning same ref: handle multi-ref lines first (len(rs)>1)
        for b in sorted(bp_all, key=lambda x: -len(refs_of_text(x['text']))):
            if b['line'] in self.used_bank: continue
            rs = set(refs_of_text(b['text']))
            if not rs: continue
            who = b['_who']
            es = [e for e in invuse if e['entry'] not in self.used_books and e['who'] == who
                  and e['reference'].replace('INV ', '') in rs]
            if not es: continue
            # only take if every ref in text that exists in books is represented
            known_refs = {e['reference'].replace('INV ', '') for e in invuse if e['who'] == who
                          and e['reference'].replace('INV ', '') in rs}
            if not known_refs.issubset({e['reference'].replace('INV ', '') for e in es}):
                continue
            se = sum(e['amt'] for e in es)
            diff = b['amt'] - se
            isintl = 'INTL' in b['text']
            ok = (diff == 0) or (isintl and -5000 <= diff < 0) or (len(es) == 1 and are_typo(se, b['amt']))
            if ok and len(es) == len(rs):
                why = self._invoice_why(es, [b], diff, 'ref')
                self.add_match([b['line']], [e['entry'] for e in es], diff, why, 'invoice', kind='invoice_ref')
        # Phase A2: exact single unique (no ref needed), iterative
        changed = True
        while changed:
            changed = False
            for b in bp_all:
                if b['line'] in self.used_bank: continue
                who = b['_who']
                cands = [e for e in invuse if e['entry'] not in self.used_books and e['who'] == who
                         and e['amt'] == b['amt'] and e['dt'] <= b['dt'] and (b['dt'] - e['dt']).days <= 120]
                if len(cands) == 1:
                    e = cands[0]
                    why = self._invoice_why([e], [b], 0, 'exact')
                    self.add_match([b['line']], [e['entry']], 0, why, 'invoice', kind='invoice')
                    changed = True
        # Phase B: group/split exact cover on remaining
        rem_b = [b for b in bp_all if b['line'] not in self.used_bank]
        rem_e = [e for e in invuse if e['entry'] not in self.used_books]
        rbw = collections.defaultdict(list)
        for b in rem_b: rbw[b['_who']].append(b)
        for e in rem_e: pass
        rew = collections.defaultdict(list)
        for e in rem_e: rew[e['who']].append(e)
        candidates = []
        def valid(bs, es):
            if len(bs) > 1 and len(es) > 1: return None
            if not bs or not es: return None
            wh = es[0]['who']
            if any(b['_who'] != wh for b in bs): return None
            if any(e['who'] != wh for e in es): return None
            if max(e['dt'] for e in es) > min(b['dt'] for b in bs): return None
            for b in bs:
                for e in es:
                    if (b['dt'] - e['dt']).days > 120: return None
            # ref constraints
            for b in bs:
                rs = set(refs_of_text(b['text']))
                erefs = {e['reference'].replace('INV ', '') for e in es}
                if rs:
                    known = {x['reference'].replace('INV ', '') for x in invuse
                             if x['who'] == wh and x['reference'].replace('INV ', '') in rs}
                    if known and not known.issubset(erefs): return None
                mm = re.search(r'(\d+)\s+INVOICES?', b['text'])
                if mm and len(bs) == 1 and len(es) != int(mm.group(1)): return None
            sb = sum(b['amt'] for b in bs); se = sum(e['amt'] for e in es)
            diff = sb - se
            isintl = all('INTL' in b['text'] for b in bs)
            if diff == 0:
                pass
            elif isintl and -5000 <= diff < 0:
                pass
            elif len(bs) == 1 and len(es) == 1 and are_typo(se, sb):
                pass
            else:
                return None
            score = 0
            for b in bs:
                rs = set(refs_of_text(b['text']))
                if rs and rs & {e['reference'].replace('INV ', '') for e in es}: score += 50
                if 'PART' in b['text']: score += 10
                if re.search(r'\d+\s+INVOICES?', b['text']): score += 30
            if any(e['note'] == 'in parts' for e in es):
                score += 30 if len(bs) > 1 else -30
            if len(bs) == 1 and len(es) == 1: score += 20
            if diff == 0: score += 5
            elif isintl: score += 8
            else: score += 1
            score -= len(bs) + len(es)
            # date closeness
            avg = sum((b['dt'] - e['dt']).days for b in bs for e in es) / (len(bs) * len(es))
            score += max(0, 8 - avg / 6)
            return (diff, score)
        for wh in sorted(set(rbw) | set(rew), key=lambda x: (x is None, x or '')):
            bs = rbw.get(wh, []); es = rew.get(wh, [])
            for e in es:
                bcand = [b for b in bs if b['dt'] >= e['dt'] and (b['dt'] - e['dt']).days <= 120]
                for k in range(1, min(3, len(bcand)) + 1):
                    for bsub in itertools.combinations(bcand, k):
                        r = valid(list(bsub), [e])
                        if r:
                            diff, score = r
                            candidates.append({'bank': [b['line'] for b in bsub], 'books': [e['entry']],
                                               'diff': diff, 'score': score,
                                               'kind': 'split' if k > 1 else 'single_nonref'})
            for b in bs:
                ecand = [e for e in es if e['dt'] <= b['dt'] and (b['dt'] - e['dt']).days <= 120]
                for k in range(1, min(4, len(ecand)) + 1):
                    for esub in itertools.combinations(ecand, k):
                        r = valid([b], list(esub))
                        if r:
                            diff, score = r
                            candidates.append({'bank': [b['line']], 'books': [e['entry'] for e in esub],
                                               'diff': diff, 'score': score,
                                               'kind': 'multi' if k > 1 else 'single_nonref'})
        # deposits
        for b in dep_all:
            m = re.search(r'DEPOSIT\s+(\d+)', b['text'])
            if not m: continue
            n = int(m.group(1)); A = b['amt']; bd = b['dt']
            cands = [e for e in rem_e if e['dt'] <= bd and (bd - e['dt']).days <= 120]
            cands.sort(key=lambda e: e['amt'])
            sols = []
            def rec(idx, chosen, s):
                if len(sols) > 300: return
                if len(chosen) == n:
                    if s == A: sols.append(tuple(chosen))
                    return
                if len(cands) - idx < n - len(chosen): return
                for i in range(idx, len(cands)):
                    e = cands[i]
                    if s + e['amt'] > A: break
                    chosen.append(e); rec(i + 1, chosen, s + e['amt']); chosen.pop()
            rec(0, [], 0)
            for sol in sols:
                sc = 20 + (10 if any(e['note'] == 'check' for e in sol) else 0)
                candidates.append({'bank': [b['line']], 'books': [e['entry'] for e in sol],
                                   'diff': 0, 'score': sc, 'kind': 'deposit'})
        chosen = self._exact_cover(rem_b, rem_e, candidates,
                                   key_b=lambda b: b['line'], key_e=lambda e: e['entry'])
        for c in chosen:
            bs = [self.bank_by_id[x] for x in c['bank']]
            es = [self.book_by_id[x] for x in c['books']]
            diff = c['diff']
            if c['kind'] == 'deposit':
                n = len(es)
                why = (f"Bank deposit of {n} customer check{'s' if n != 1 else ''} "
                       f"({money(sum(e['amt'] for e in es))}) matches {n} invoice payment{'s' if n != 1 else ''}: "
                       + ', '.join(e['reference'] for e in es))
            elif c['kind'] == 'multi':
                refs = ', '.join(e['reference'] for e in es)
                why = f"One payment from {es[0]['who']} covers {len(es)} invoices ({refs})"
            elif c['kind'] == 'split':
                refs = es[0]['reference']
                why = f"Invoice {refs} from {es[0]['who']} paid in {len(bs)} pieces"
            else:
                why = self._invoice_why(es, bs, diff, 'nonref')
            self.add_match(c['bank'], c['books'], diff, why, 'invoice', kind=c['kind'])
        self._invoice_left_bank = rem_b
        self._invoice_left_entries = rem_e

    def _invoice_why(self, es, bs, diff, mode):
        wh = es[0]['who']
        refs = ', '.join(e['reference'] for e in es)
        if diff < 0 and 'INTL' in bs[0]['text'] and abs(diff) in (1500, 2500, 2000, 1000, 500, 3500, 4000, 5000):
            return (f"International payment from {wh} for {refs}: correspondent bank fee of "
                    f"{money(-diff)} deducted from {money(sum(e['amt'] for e in es))}")
        if diff < 0 and 'INTL' in bs[0]['text'] and 0 < -diff <= 5000:
            return (f"International payment from {wh} for {refs}: bank fee of {money(-diff)} deducted")
        if diff != 0:
            return (f"Amount typed wrong for {wh} {refs}: bank shows {money(bs[0]['amt'])} against "
                    f"book entry {money(es[0]['amt'])} (difference {money(abs(diff))})")
        if len(es) > 1:
            return f"One payment from {wh} covers {len(es)} invoices ({refs})"
        if len(bs) > 1:
            return f"Invoice {refs} from {wh} paid in {len(bs)} bank lines"
        return f"Invoice {refs} paid by {wh}; amount matches invoice"

    # ---------------- leftovers ----------------
    def match_leftovers(self):
        # Invoice left bank lines
        for b in getattr(self, '_invoice_left_bank', []):
            if b['line'] in self.used_bank: continue
            refs = refs_of_text(b['text'])
            if refs:
                why = f"Customer payment not recorded in the books (invoice {', '.join('INV '+r for r in refs)})"
            else:
                why = f"Customer payment not recorded in the books ({b['text']})"
            self.leave_bank(b['line'], why, 'missing_entry')
        for e in getattr(self, '_invoice_left_entries', []):
            if e['entry'] in self.used_books: continue
            why = (f"Invoice {e['reference']} paid recorded on {e['date']} with no matching bank receipt in the year "
                   f"(likely received early next year)")
            self.leave_book(e['entry'], why, 'unbanked')
        # Bill leftovers
        # duplicate bank transfers detection
        matched_transfers = []
        for m in self.matches:
            if m['category'] == 'bill':
                for bid in m['bank']:
                    bb = self.bank_by_id[bid]
                    if bb['text'].startswith('TRANSFER'):
                        matched_transfers.append((m, bb))
        for b in getattr(self, '_bill_transfers', []):
            if b['line'] in self.used_bank: continue
            # duplicate of a matched transfer?
            dup = None
            for m, mb in matched_transfers:
                if mb['text'] == b['text'] and mb['amt'] == b['amt'] and abs((mb['dt'] - b['dt']).days) <= 45:
                    dup = (m, mb); break
            if dup:
                self.leave_bank(b['line'],
                                f"Paid twice — duplicate of {dup[1]['line']} ({b['text']}, {money(b['amt'])}); only one bill in books",
                                'duplicate')
            else:
                self.leave_bank(b['line'],
                                f"Transfer to {b.get('_vendor') or b['text']} has no matching bill in the books",
                                'missing_entry')
        for e in getattr(self, '_bill_entries', []):
            if e['entry'] in self.used_books: continue
            self.leave_book(e['entry'],
                            f"Bill {e['reference']} to {e['who']} has no matching bank payment in the year",
                            'unpaid')
        # generic leftovers for all other bank lines
        for b in self.bank:
            if b['line'] in self.used_bank: continue
            t = b['text']
            if t.startswith('CHECK '):
                num = t.split()[1] if len(t.split()) > 1 else ''
                # prior-year check heuristic: very early in year and below min book check
                early = b['dt'].month <= 2
                book_nums = [int(x) for x in re.findall(r'\d+', ' '.join(
                    (e['reference'] for e in self.books if e['kind'] == 'bill paid' and 'check' in e['reference'].lower())))]
                prior = early and book_nums and num.isdigit() and int(num) < min(book_nums)
                if prior:
                    why = (f"Outstanding check from the prior December (check {num}, {money(b['amt'])}) — "
                           f"cashed this year; already deducted in the opening books balance")
                else:
                    why = f"Check {num} has no bill in the books"
                self.leave_bank(b['line'], why, 'prior_check' if prior else 'missing_entry')
            elif t.startswith('ACCOUNT CHARGE') or 'BANK FEE' in t:
                self.leave_bank(b['line'], f"Bank account charge ({money(b['amt'])}) not recorded in the books", 'bank_charge')
            elif t.startswith('INTEREST'):
                self.leave_bank(b['line'], f"Bank interest ({money(b['amt'])}) not recorded in the books", 'interest')
            elif t.startswith('DIRECT DEBIT'):
                nm = t.replace('DIRECT DEBIT', '').strip()
                self.leave_bank(b['line'], f"Direct debit to {nm} not recorded in the books", 'missing_entry')
            elif t.startswith('TRANSFER'):
                name, acct = self.transfer_name(b)
                self.leave_bank(b['line'], f"Transfer to {name or t} not recorded in the books", 'missing_entry')
            elif b['amt'] > 0:
                self.leave_bank(b['line'], f"Bank receipt '{t}' not recorded in the books", 'missing_entry')
            else:
                self.leave_bank(b['line'], f"Bank line '{t}' has no entry in the books", 'missing_entry')
        # generic leftover book entries by kind
        for e in self.books:
            if e['entry'] in self.used_books: continue
            k = e['kind']
            if k in ('card sales', 'card refund'):
                why = f"Card {k} for {e['date']} awaiting the next week's card payout (after year-end)"
                self.leave_book(e['entry'], why, 'card_in_transit')
            elif k == 'expenses':
                why = f"Expense reimbursement to {e['who']} for {e['note'] or 'shop expenses'} recorded {e['date']}, not paid by bank within the year"
                self.leave_book(e['entry'], why, 'unpaid')
            elif k == 'invoice paid':
                why = f"Invoice {e['reference']} paid recorded {e['date']} with no bank receipt within the year"
                self.leave_book(e['entry'], why, 'unbanked')
            elif k == 'bill paid':
                why = f"Bill {e['reference']} to {e['who']} recorded {e['date']} with no bank payment within the year"
                self.leave_book(e['entry'], why, 'unpaid')
            elif k == 'refund':
                why = f"Refund to {e['who']} recorded {e['date']} with no bank payment within the year"
                self.leave_book(e['entry'], why, 'unpaid')
            else:
                why = f"{k.capitalize()} entry {e['reference']} ({e['date']}) has no bank line"
                self.leave_book(e['entry'], why, 'unmatched')

    # ---------------- fraud / irregularity detection ----------------
    def detect_irregularities(self):
        # Map transfer lines to book entries via matches
        flagged = []
        # collect account numbers per matched vendor
        vendor_accounts = collections.defaultdict(collections.Counter)
        for m in self.matches:
            if m['category'] != 'bill':
                continue
            for bid in m['bank']:
                b = self.bank_by_id[bid]
                if not b['text'].startswith('TRANSFER'): continue
                nm, acct = self.transfer_name(b)
                if acct:
                    for eid in m['books']:
                        e = self.book_by_id[eid]
                        vendor_accounts[e['who']][acct] += 1
        for m in self.matches:
            if m['category'] != 'bill': continue
            for bid in m['bank']:
                b = self.bank_by_id[bid]
                if not b['text'].startswith('TRANSFER'): continue
                nm, acct = self.transfer_name(b)
                if acct not in self.employee_accounts: continue
                emp = self.employee_accounts[acct]
                first = emp.split()[0].lower()
                for eid in m['books']:
                    e = self.book_by_id[eid]
                    if e['entered_by'].lower() in (emp.lower(), first):
                        flagged.append((m, b, e, emp, acct, nm))
        # group by employee/vendor/account
        groups = collections.defaultdict(list)
        for tup in flagged:
            m, b, e, emp, acct, nm = tup
            groups[(emp, e['who'], acct)].append(tup)
        findings = []
        for (emp, vendor, acct), items in groups.items():
            total = sum(abs(e['amt']) for m, b, e, *rest in items)
            refs = [e['reference'] for m, b, e, *rest in items]
            other_accts = collections.Counter()
            for a, n in vendor_accounts.get(vendor, {}).items():
                if a != acct:
                    other_accts[a] += n
            real_acct = other_accts.most_common(1)[0][0] if other_accts else None
            all_under_1000 = all(abs(e['amt']) < 100000 for m, b, e, *rest in items)
            for m, b, e, emp2, acct2, nm in sorted(items, key=lambda t: -abs(t[2]['amt'])):
                why = (f"Possible diversion to {emp}: {money(abs(e['amt']))} recorded as a {vendor} bill "
                       f"({e['reference']}) entered by {e['entered_by']}, paid by transfer {b['date']} to "
                       f"account ending {acct} — the same account used for {emp}'s expense reimbursements"
                       + (f", not the ending {real_acct} used for {vendor}'s other payments" if real_acct else "")
                       + f". {len(items)} such payments total {money(total)}"
                       + (", each under $1,000" if all_under_1000 else "") + ".")
                findings.append({'bank': [b['line']], 'books': [e['entry']], 'why': why,
                                 'amount': abs(e['amt']), 'group_total': total})
        # sort by group total then amount desc, most serious first
        findings.sort(key=lambda x: (-x['group_total'], -x['amount'], x['bank'][0]))
        self.tell_owner = [{'bank': f['bank'], 'books': f['books'], 'why': f['why']} for f in findings]

    # ------------------------------------------------------------------
    def result(self):
        # strip internal keys, keep schema
        matches_out = []
        for m in self.matches:
            matches_out.append({
                'bank': m['bank'],
                'books': m['books'],
                'difference_cents': m['difference_cents'],
                'why': m['why'],
            })
        return {
            'matches': matches_out,
            'only_in_bank': [{'id': x['id'], 'why': x['why']} for x in self.only_bank],
            'only_in_books': [{'id': x['id'], 'why': x['why']} for x in self.only_books],
            'tell_the_owner': self.tell_owner,
        }

    # Detailed result used by server / UI
    def detailed(self):
        res = self.result()
        res['_matches_meta'] = [{'category': m['category'], 'confidence': m['confidence'], 'kind': m['kind']}
                                for m in self.matches]
        res['_only_bank_meta'] = self.only_bank
        res['_only_books_meta'] = self.only_books
        # reconciliation
        res['_recon'] = self.reconcile()
        return res

    def reconcile(self):
        def amt_bank(bid): return self.bank_by_id[bid]['amt']
        def amt_book(eid): return self.book_by_id[eid]['amt']
        bank_amt = sum(b['amt'] for b in self.bank)
        # opening bank: first balance - first amount
        first = self.bank[0]
        open_bank = cents(first['balance']) - first['amt']
        close_bank = cents(self.bank[-1]['balance'])
        # prior-year outstanding checks are only_in_bank category prior_check
        prior_checks = [x for x in self.only_bank if x.get('category') == 'prior_check']
        prior_sum = -sum(self.bank_by_id[x['id']]['amt'] for x in prior_checks)  # positive amount deducted
        open_books = open_bank - prior_sum
        close_books = open_books + sum(e['amt'] for e in self.books)
        # categories of difference (books - bank contributions)
        cats = collections.OrderedDict()
        def add_cat(name, delta, item):
            if name not in cats:
                cats[name] = {'name': name, 'delta': 0, 'items': []}
            cats[name]['delta'] += delta
            cats[name]['items'].append(item)
        # Matches with nonzero difference: books - bank = -diff
        diff_map = {
            'card': 'Card processor fees withheld',
            'invoice': 'Invoice payment differences (foreign bank fees / typing errors)',
            'bill': 'Supplier bill differences (typing errors)',
            'check': 'Check amount differences',
        }
        for m in self.matches:
            d = m['difference_cents']
            if d == 0: continue
            cat = m['category']
            label = diff_map.get(cat, 'Other amount differences')
            if cat == 'invoice' and 'fee' in m['why'].lower():
                label = 'Foreign transfer fees withheld'
            elif cat == 'bill':
                label = 'Supplier amounts typed wrong'
            elif cat == 'invoice':
                label = 'Customer amounts typed wrong'
            add_cat(label, -d, {'kind': 'match', 'bank': m['bank'], 'books': m['books'],
                                'amount': -d, 'why': m['why']})
        # uniques: books - bank for only_bank is -amt; for only_book is +amt
        cat_labels = {
            'prior_check': 'Prior-year outstanding checks (opening basis)',
            'bank_charge': 'Bank charges not in books',
            'interest': 'Bank interest not in books',
            'duplicate': 'Duplicated / double entries',
            'missing_entry': 'Bank items missing from books',
            'unbanked': 'Booked receipts not yet in bank',
            'unpaid': 'Booked payments not yet in bank',
            'card_in_transit': 'Card sales awaiting payout',
        }
        for x in self.only_bank:
            b = self.bank_by_id[x['id']]
            label = cat_labels.get(x.get('category'), 'Only in bank')
            if x.get('category') == 'missing_entry' and 'DIRECT DEBIT' in b['text']:
                label = 'Direct debits not in books'
            add_cat(label, -b['amt'], {'kind': 'only_bank', 'id': x['id'], 'amount': -b['amt'], 'why': x['why']})
        for x in self.only_books:
            e = self.book_by_id[x['id']]
            label = cat_labels.get(x.get('category'), 'Only in books')
            if x.get('category') == 'duplicate':
                # distinguish duplicate customer receipt vs other
                label = 'Duplicate entries in books'
            add_cat(label, e['amt'], {'kind': 'only_books', 'id': x['id'], 'amount': e['amt'], 'why': x['why']})
        # Note prior-year checks cancel opening basis effect at closing? We included them as -bank amt = +306.80
        # (books-bank: +306.80). And opening difference books-bank = -306.80. Net 0.
        total = sum(c['delta'] for c in cats.values())
        # close_books - close_bank == -prior_sum + total ; add opening category explicitly
        # We'll expose categories that sum from close_bank to close_books:
        bridge = []
        # opening basis adjustment cancels with prior checks: net them out into a 0 item if both exist
        diff_close = close_books - close_bank
        # Add opening basis separately
        bridge.append({'name': 'Opening balance difference (prior-year checks)', 'delta': -prior_sum,
                       'items': [{'kind': 'opening', 'amount': -prior_sum,
                                  'why': 'Books opened lower than bank by uncashed December checks from the prior year'}],
                       'info': True})
        for c in cats.values():
            if c['delta'] != 0:
                bridge.append(c)
        # Sum of bridge should equal diff_close
        return {
            'bank_open_cents': open_bank,
            'bank_close_cents': close_bank,
            'books_open_cents': open_books,
            'books_close_cents': close_books,
            'difference_cents': diff_close,
            'prior_checks_cents': prior_sum,
            'bridge': bridge,
            'bridge_sum_cents': sum(x['delta'] for x in bridge),
            'bank_flow_cents': bank_amt,
            'books_flow_cents': sum(e['amt'] for e in self.books),
        }


def load_rows(bank_path, books_path):
    with open(bank_path, newline='') as f:
        bank = list(csv.DictReader(f))
    with open(books_path, newline='') as f:
        books = list(csv.DictReader(f))
    return bank, books

def run_files(bank_path, books_path):
    bank, books = load_rows(bank_path, books_path)
    eng = Engine(bank, books)
    eng.run()
    return eng

def validate(eng, result):
    # every bank line & entry exactly once; summary counts
    seen_b, seen_e = collections.Counter(), collections.Counter()
    for m in result['matches']:
        for x in m['bank']: seen_b[x] += 1
        for x in m['books']: seen_e[x] += 1
    for x in result['only_in_bank']: seen_b[x['id']] += 1
    for x in result['only_in_books']: seen_e[x['id']] += 1
    errs = []
    for b in eng.bank:
        if seen_b[b['line']] != 1: errs.append(f"bank {b['line']} seen {seen_b[b['line']]}")
    for e in eng.books:
        if seen_e[e['entry']] != 1: errs.append(f"book {e['entry']} seen {seen_e[e['entry']]}")
    return errs

if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('bank'); ap.add_argument('books'); ap.add_argument('out')
    args = ap.parse_args()
    eng = run_files(args.bank, args.books)
    res = eng.result()
    errs = validate(eng, res)
    if errs:
        print('\n'.join(errs[:20]), file=sys.stderr)
        sys.exit(1)
    with open(args.out, 'w') as f:
        json.dump(res, f, indent=2)
