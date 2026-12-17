#!/usr/bin/env python3
"""Local server for the Tern Street Bindery year-end reconciliation desk.

Standard library only. Loads seed/bank.csv and seed/books.csv, runs the
matching engine once, and serves the single-page desk plus JSON data.
"""
from __future__ import annotations

import argparse
import collections
import json
import mimetypes
import os
import sys
import threading
import time
from datetime import date
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, unquote

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE / 'lib'))
import engine  # noqa: E402

SEED_BANK = BASE / 'seed' / 'bank.csv'
SEED_BOOKS = BASE / 'seed' / 'books.csv'
WEB_ROOT = BASE / 'web'
MATCHES_FILE = BASE / 'matches.json'

CATEGORY_LABELS = {
    'invoice': 'Customer receipts',
    'bill': 'Supplier bills',
    'check': 'Checks',
    'card': 'Card payouts',
    'expense': 'Staff expenses',
    'rent': 'Rent',
    'wages': 'Wages',
    'electricity': 'Electricity',
    'refund': 'Customer refunds',
    'manual': 'Matched by hand',
}


def money(c):
    return engine.money(int(c))


def _match_amount(eng, m):
    """A sensible positive 'money in question' for a match."""
    sb = sum(eng.bank_by_id[x]['amt'] for x in m['bank'])
    se = sum(eng.book_by_id[x]['amt'] for x in m['books'])
    return abs(sb) if sb else abs(se)


def _choose_review_matches(eng, matches):
    """Three genuinely thoughtful matches the desk holds back for Orla.

    Deliberately conservative: the automatic pass finds all of them, but the
    desk asks a person to look before committing the least certain shapes.
    """
    picked = []

    def add(m):
        if m is not None and m['id'] not in {x['id'] for x in picked}:
            picked.append(m)

    multi = [m for m in matches if m['kind'] == 'bill_multi']
    if multi:
        add(max(multi, key=lambda m: (len(m['books']), _match_amount(eng, m), m['id'])))

    deposits = [m for m in matches if m['kind'] == 'deposit']
    if deposits:
        add(max(deposits, key=lambda m: (len(m['books']), _match_amount(eng, m), m['id'])))

    typos = [m for m in matches if m['category'] == 'bill'
             and m['difference'] != 0 and len(m['bank']) == 1 and len(m['books']) == 1]
    if typos:
        add(max(typos, key=lambda m: (abs(m['difference']), _match_amount(eng, m), m['id'])))

    # Fallbacks for unusual years so the desk still has review cases if they exist.
    if len(picked) < 3:
        for kind, cat in (('multi', 'invoice'), ('split', 'invoice'), ('bill_multi', 'bill')):
            if len(picked) >= 3:
                break
            pool = [m for m in matches if m['kind'] == kind and m['id'] not in {x['id'] for x in picked}]
            if pool:
                add(max(pool, key=lambda m: (_match_amount(eng, m), m['id'])))
    return picked


def _review_question(eng, m, bank_by_id, book_by_id):
    bs = [bank_by_id[x] for x in m['bank']]
    es = [book_by_id[x] for x in m['books']]
    b = bs[0]
    amount = _match_amount(eng, m)
    q = {
        'id': 'review-' + m['id'],
        'kind': 'suggested_match',
        'matchId': m['id'],
        'bank': list(m['bank']),
        'books': list(m['books']),
        'amount': amount,
        'tag': 'Match to check',
        'suggestion': {
            'bank': list(m['bank']),
            'books': list(m['books']),
            'difference': m['difference'],
            'why': m['why'],
            'category': m['category'],
            'kind': m['kind'],
        },
    }
    if m['kind'] == 'bill_multi':
        vendor = es[0]['who']
        refs = ', '.join(e['reference'] for e in es)
        first = min(e['date'] for e in es)
        last = max(e['date'] for e in es)
        date_span = first if first == last else f"{first} to {last}"
        q.update({
            'title': f"One transfer, {len(es)} {vendor} bills",
            'confidence': 'medium',
            'confidenceLabel': 'Fairly sure',
            'likely': f"The {money(abs(b['amount']))} transfer to {vendor} covers {len(es)} bills: {refs}.",
            'reason': (f"Bank: \u201c{b['text']}\u201d on {b['date']}. The {len(es)} unmatched "
                       f"{vendor} bills dated {date_span} add up to {money(sum(abs(e['amount']) for e in es))} "
                       f"\u2014 exactly the transfer amount."),
            'caveat': ("The bank line names the supplier and the total agrees to the penny, but it does not "
                       "list the bills. Check that none of the three was paid another way."),
        })
    elif m['kind'] == 'deposit':
        n = len(es)
        detail = '; '.join(f"{e['who']} {e['reference']} {money(abs(e['amount']))}" for e in es)
        q.update({
            'title': f"One deposit, {n} customer checks",
            'confidence': 'medium',
            'confidenceLabel': 'Fairly sure',
            'likely': f"The {money(abs(b['amount']))} deposit is {n} customer checks: " +
                      '; '.join(f"{e['who']} {e['reference']} ({money(abs(e['amount']))})" for e in es) + ".",
            'reason': (f"Bank: \u201c{b['text']}\u201d on {b['date']}. The only {n} unmatched customer "
                       f"payments dated before it add up to {money(sum(abs(e['amount']) for e in es))} exactly. "
                       f"They are: {detail}."),
            'caveat': ("A deposit slip only gives the count and the total, not the names. This is the only "
                       "remaining combination that adds up, but the customer names are inferred."),
        })
    elif m['difference'] != 0 and len(bs) == 1 and len(es) == 1:
        vendor = es[0]['who']
        diff = abs(m['difference'])
        side = 'more' if m['difference'] < 0 else 'less'
        q.update({
            'title': f"{vendor} bill: {money(diff)} {side} at the bank",
            'confidence': 'low',
            'confidenceLabel': 'Not sure',
            'likely': (f"Probably {vendor} bill {es[0]['reference']}: the bank paid "
                       f"{money(abs(b['amount']))}, while the bill says {money(abs(es[0]['amount']))} "
                       f"\u2014 {money(diff)} {side}."),
            'reason': (f"Bank: \u201c{b['text']}\u201d on {b['date']}, {money(abs(b['amount']))}. "
                       f"Bill {es[0]['reference']} dated {es[0]['date']}: {money(abs(es[0]['amount']))}. "
                       f"Same supplier, {abs((date.fromisoformat(b['date']) - date.fromisoformat(es[0]['date'])).days)} days apart, "
                       f"but the amounts do not agree."),
            'caveat': (f"The amounts differ by {money(diff)}. It looks like a typing slip, but this could be a "
                       f"different charge or a credit note. Check the invoice before accepting a difference."),
        })
    else:
        q.update({
            'title': m['why'],
            'confidence': m['confidence'] if m['confidence'] in ('low', 'medium', 'high') else 'medium',
            'confidenceLabel': 'Check this one',
            'likely': f"Suggested match: {len(m['bank'])} bank line{'s' if len(m['bank']) != 1 else ''} to "
                      f"{len(m['books'])} book entr{'ies' if len(m['books']) != 1 else 'y'}.",
            'reason': m['why'],
            'caveat': "The automatic pass proposed this, but it was held back for a person to confirm.",
        })
    return q


def _loose_questions(eng, only_bank, only_books, bank_by_id, book_by_id):
    """Group one-sided lines into a short list of human-sized explanations."""
    bmeta = {x['id']: x for x in only_bank}
    emeta = {x['id']: x for x in only_books}
    groups = []

    def ids_b(pred):
        return [x['id'] for x in only_bank if pred(x, bank_by_id[x['id']])]

    def ids_e(pred):
        return [x['id'] for x in only_books if pred(x, book_by_id[x['id']])]

    def total_b(ids):
        return sum(abs(bank_by_id[i]['amount']) for i in ids)

    def total_e(ids):
        return sum(abs(book_by_id[i]['amount']) for i in ids)

    # 1. Duplicate invoice entries in the books.
    ids = ids_e(lambda m, e: m['category'] == 'duplicate' and e['kind'] == 'invoice paid')
    if ids:
        groups.append({
            'id': 'loose-book-duplicates', 'kind': 'loose_end', 'category': 'book_duplicates',
            'title': 'Six invoice entries written down twice',
            'amount': total_e(ids), 'bank': [], 'books': ids,
            'confidence': 'high', 'confidenceLabel': 'Clear from the books',
            'likely': ('Leave the later six copies unmatched. Each repeats an invoice that is already '
                       'matched to its payment once.'),
            'reason': ('Each later entry has the same customer, invoice reference and amount as the earlier '
                       'copy. The earlier entry is matched to the bank; the later copy has nothing left to match. '
                       'Remove the copies from the ledger if you agree.'),
            'caveat': None,
        })

    # 2. Customer receipts in the bank with no invoice in the books.
    ids = ids_b(lambda m, b: m['category'] == 'missing_entry' and b['amount'] > 0 and not b['text'].startswith('DIRECT DEBIT'))
    if ids:
        refs = []
        for i in ids:
            rs = engine.refs_of_text(bank_by_id[i]['text'])
            refs.extend('INV ' + r for r in rs)
        groups.append({
            'id': 'loose-missing-receipts', 'kind': 'loose_end', 'category': 'missing_receipts',
            'title': 'Four customer payments with no entry in the books',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'medium', 'confidenceLabel': 'Missing from the books',
            'likely': ('These bank receipts quote invoice numbers the books do not have. Likely sales not '
                       'written down yet \u2014 book them, or find the invoices.'),
            'reason': (f"The bank received {money(total_b(ids))} across {len(ids)} customer payments quoting "
                       f"{', '.join(refs)}. No invoice with those numbers exists in the 2025 books."),
            'caveat': ('The bank side is certain. Whether these are unrecorded sales or invoices filed under '
                       'another number is for Orla to check; the desk will not invent an entry.'),
        })

    # 3. Duplicate vendor transfers at the bank.
    ids = ids_b(lambda m, b: m['category'] == 'duplicate')
    if ids:
        groups.append({
            'id': 'loose-bank-duplicates', 'kind': 'loose_end', 'category': 'bank_duplicates',
            'title': 'Two supplier payments that look paid twice',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'high', 'confidenceLabel': 'Looks like a duplicate payment',
            'likely': ('Leave the second copy unmatched and check with the supplier. Each repeats a payment '
                       'already matched to the one bill in the books.'),
            'reason': ('Each remaining transfer has the same payee, amount and wording as an earlier transfer '
                       'already matched to a bill, within a few days. One of each pair belongs to the match; '
                       'the other has nothing on the books side.'),
            'caveat': ('A second payment could be a real second order without a bill yet. The wording and '
                       'amount match the first payment exactly, so confirm with the supplier before treating '
                       'it as settled.'),
        })

    # 4. Prior December checks.
    ids = ids_b(lambda m, b: m['category'] == 'prior_check')
    if ids:
        nums = ', '.join(bank_by_id[i]['text'].replace('CHECK ', '') for i in ids)
        detail = '; '.join(f"check {bank_by_id[i]['text'].replace('CHECK ', '')} {money(abs(bank_by_id[i]['amount']))}" for i in ids)
        groups.append({
            'id': 'loose-prior-checks', 'kind': 'loose_end', 'category': 'prior_checks',
            'title': 'Three checks from last December',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'high', 'confidenceLabel': 'Explains the opening gap',
            'likely': (f"No match this year: they were already outstanding when the year opened. The books "
                       f"opened {money(total_b(ids))} lower to allow for them."),
            'reason': (f"Checks {nums} ({detail}) were written last December and cashed in early January. "
                       f"They are not in the 2025 books; the opening balance already allows for them."),
            'caveat': None,
        })

    # 5. Last card days awaiting payout.
    ids = ids_e(lambda m, e: m['category'] == 'card_in_transit')
    if ids:
        dates = [book_by_id[i]['date'] for i in ids]
        groups.append({
            'id': 'loose-card-transit', 'kind': 'loose_end', 'category': 'card_transit',
            'title': 'Last three days of card sales',
            'amount': total_e(ids), 'bank': [], 'books': ids,
            'confidence': 'high', 'confidenceLabel': 'Timing, not an error',
            'likely': ('Leave unmatched at year-end. The card company pays Monday\u2013Saturday takings the '
                       'following week, so these arrive in January.'),
            'reason': (f"Card sales dated {', '.join(dates)} total {money(total_e(ids))} and fall after the "
                       f"last 2025 payout."),
            'caveat': None,
        })

    # 6. Pagewright direct debits.
    ids = ids_b(lambda m, b: m['category'] == 'missing_entry' and b['text'].startswith('DIRECT DEBIT'))
    if ids:
        first = min(bank_by_id[i]['date'] for i in ids)
        last = max(bank_by_id[i]['date'] for i in ids)
        groups.append({
            'id': 'loose-direct-debits', 'kind': 'loose_end', 'category': 'direct_debits',
            'title': 'Pagewright Software subscription',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'high', 'confidenceLabel': 'Recurring payment not in the books',
            'likely': (f"Eight monthly direct debits of {money(abs(bank_by_id[ids[0]]['amount']))} were not "
                       f"entered in the books. Record them as software subscriptions."),
            'reason': (f"The bank shows a PAGEWRIGHT SOFTWARE direct debit each month from {first} to {last}, "
                       f"total {money(total_b(ids))}. None appears in the books."),
            'caveat': None,
        })

    # 7. Monthly bank charges.
    ids = ids_b(lambda m, b: m['category'] == 'bank_charge')
    if ids:
        groups.append({
            'id': 'loose-bank-charges', 'kind': 'loose_end', 'category': 'bank_charges',
            'title': 'Twelve monthly bank charges',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'high', 'confidenceLabel': 'Bank charges not in the books',
            'likely': (f"Not entered in the books. Record {len(ids)} account charges of "
                       f"{money(abs(bank_by_id[ids[0]]['amount']))}."),
            'reason': (f"One {money(abs(bank_by_id[ids[0]]['amount']))} ACCOUNT CHARGE each month, total "
                       f"{money(total_b(ids))}. No matching book entry."),
            'caveat': None,
        })

    # 8. Invoice paid on 31 December not yet in the bank.
    ids = ids_e(lambda m, e: m['category'] == 'unbanked' and e['kind'] == 'invoice paid')
    if ids:
        es = [book_by_id[i] for i in ids]
        first = es[0]
        groups.append({
            'id': 'loose-unbanked-invoice', 'kind': 'loose_end', 'category': 'unbanked_invoice',
            'title': 'Invoice paid on 31 December, not in the bank',
            'amount': total_e(ids), 'bank': [], 'books': ids,
            'confidence': 'medium', 'confidenceLabel': 'Likely December timing',
            'likely': ("Leave open at year-end. It was recorded as paid on New Year's Eve; the receipt "
                       "probably reached the bank in early January."),
            'reason': (f"{first['who']} invoice {first['reference']}, {money(abs(first['amount']))}, dated "
                       f"{first['date']}. No 2025 bank receipt matches it."),
            'caveat': ("Could have been paid another way, or the date could be wrong. Check January's "
                       "statement before deciding."),
        })

    # 9. Interest credits.
    ids = ids_b(lambda m, b: m['category'] == 'interest')
    if ids:
        detail = ', '.join(money(abs(bank_by_id[i]['amount'])) for i in ids)
        groups.append({
            'id': 'loose-interest', 'kind': 'loose_end', 'category': 'interest',
            'title': 'Bank interest not entered',
            'amount': total_b(ids), 'bank': ids, 'books': [],
            'confidence': 'high', 'confidenceLabel': 'Bank interest not in the books',
            'likely': (f"{len(ids)} interest credits were not entered in the books. Record "
                       f"{money(total_b(ids))} as interest income."),
            'reason': f"Interest credits of {detail} appear in the bank; none appears in the books.",
            'caveat': None,
        })

    # 10. Year-end expense claim not yet paid.
    ids = ids_e(lambda m, e: m['category'] == 'unpaid' and e['kind'] == 'expenses')
    if ids:
        es = [book_by_id[i] for i in ids]
        detail = '; '.join(f"{e['who']} {money(abs(e['amount']))} for {e['note'] or 'shop expenses'} (recorded {e['date']})" for e in es)
        groups.append({
            'id': 'loose-unpaid-expenses', 'kind': 'loose_end', 'category': 'unpaid_expenses',
            'title': 'December expense claim not yet paid',
            'amount': total_e(ids), 'bank': [], 'books': ids,
            'confidence': 'medium', 'confidenceLabel': 'Likely January timing',
            'likely': ("Leave open at year-end. Jonah's thread and tape claim was written down on 29 December "
                       "and was likely reimbursed in January."),
            'reason': f"Expense claim{'' if len(es) == 1 else 's'}: {detail}. No matching reimbursement left the bank in 2025.",
            'caveat': ("Check that it was not paid in cash or from the till; if it was, it needs a different "
                       "book entry, not a bank match."),
        })

    groups.sort(key=lambda q: -q['amount'])
    return groups


def _build_tell_owner(eng, bank_by_id, book_by_id):
    fake_ids = set()
    for item in eng.tell_owner:
        fake_ids.update(item['bank'])
    real_transfers = []
    real_checks = []
    for m in eng.matches:
        if m['category'] not in ('bill', 'check'):
            continue
        bs = [bank_by_id[x] for x in m['bank']]
        es = [book_by_id[x] for x in m['books']]
        if not all(e['who'] == 'Harlan Supply' for e in es):
            continue
        b = bs[0]
        if b['id'] in fake_ids:
            continue
        if b['text'].startswith('TRANSFER HARLAN SUPPLY') and b['text'].endswith('..4471'):
            for e in es:
                real_transfers.append({'bank': b, 'book': e})
        elif b['text'].startswith('CHECK'):
            real_checks.append({'bank': b, 'book': es[0]})

    items = []
    for idx, item in enumerate(eng.tell_owner):
        bid = item['bank'][0]
        eid = item['books'][0]
        b = bank_by_id[bid]
        e = book_by_id[eid]
        items.append({
            'id': f"owner-{idx + 1}",
            'bank': [bid],
            'books': [eid],
            'amount': abs(e['amount']),
            'why': item['why'],
            'date': b['date'],
            'bankText': b['text'],
            'bankAmount': b['amount'],
            'bookDate': e['date'],
            'who': e['who'],
            'reference': e['reference'],
            'bookAmount': e['amount'],
            'enteredBy': e['enteredBy'],
            'account': b['text'].split('..')[-1].strip(),
        })
    total = sum(x['amount'] for x in items)
    entered = sorted({x['enteredBy'] for x in items})
    real_entered = sorted({r['book']['enteredBy'] for r in real_transfers + real_checks})
    real_refs = [r['book']['reference'] for r in real_transfers + real_checks]
    real_numbers = sum(1 for r in real_refs if r.isdigit())
    fake_hs = sum(1 for x in items if x['reference'].upper().startswith('HS-'))
    real_total = sum(abs(r['bank']['amount']) for r in real_transfers + real_checks)
    evidence = [
        {
            'label': 'Same account as the expense claims',
            'text': (f"All {len(items)} payments went to account ending 9038. That is also the account used for "
                     f"Colm Pell's expense reimbursements (TRANSFER C PELL ..9038)."),
        },
        {
            'label': 'Not Harlan Supply\u2019s usual account',
            'text': (f"{len(real_transfers)} other Harlan Supply bills were paid by transfer to account ending "
                     f"4471" + (f", and {len(real_checks)} by check" if real_checks else "") +
                     f" \u2014 {money(real_total)} in total, none of it to 9038."),
        },
        {
            'label': 'Entered by one person',
            'text': (f"All {len(items)} bills were entered by {', '.join(entered)}. The other Harlan Supply bills "
                     f"were entered by {', '.join(real_entered)}."),
        },
        {
            'label': 'Different reference style',
            'text': (f"All {fake_hs} suspicious bills have references beginning HS-88. All {real_numbers} "
                     f"Harlan Supply bills paid by transfer use five-digit numbers."),
        },
        {
            'label': 'Under the signature limit',
            'text': (f"Each payment is under $1,000 (the largest is {money(max(x['amount'] for x in items))}). "
                     f"Orla's rules say anything over $1,000 needs her signature as well; these needed only "
                     f"the person ordering them."),
        },
        {
            'label': 'Spread across the year',
            'text': (f"The {len(items)} payments run from {min(x['date'] for x in items)} to "
                     f"{max(x['date'] for x in items)} and total {money(total)}. They are recorded as ordinary "
                     f"matched bills in the books."),
        },
    ]
    return {
        'eyebrow': 'For the owner \u00b7 not an ordinary mistake',
        'headline': f"Seven Harlan Supply payments went to Colm Pell\u2019s account.",
        'subhead': 'The records show a pattern that Orla should not treat as a Friday-afternoon slip.',
        'plain': (f"Seven bills recorded as Harlan Supply went to bank account ending 9038 \u2014 the same account "
                  f"used to reimburse Colm Pell \u2014 instead of Harlan Supply\u2019s account ending 4471. Colm "
                  f"entered all seven bills himself. Each is under $1,000, so none needed Orla\u2019s signature. "
                  f"Together they come to {money(total)}."),
        'whatToDo': (f"Keep the seven payments matched to their bills in the reconciliation; nothing here should "
                     f"be written off or repaid on the strength of a matching program. The owner should look at "
                     f"the seven bills and speak to Colm before deciding what happened. This page sets out what "
                     f"the records show; it does not decide whether the payments were authorised."),
        'total': total,
        'count': len(items),
        'items': items,
        'evidence': evidence,
        'employee': 'Colm Pell',
        'enteredBy': entered,
        'account': '9038',
        'realAccount': '4471',
        'realTransfersCount': len(real_transfers),
        'realChecksCount': len(real_checks),
        'realTotal': real_total,
        'realEnteredBy': real_entered,
        'fakeReferencePrefix': 'HS-88',
        'comparison': {
            'fake': {
                'label': 'Bills paid to ending 9038',
                'count': len(items),
                'total': total,
                'account': '9038',
                'entered': entered,
                'references': [x['reference'] for x in sorted(items, key=lambda x: x['date'])],
            },
            'real': {
                'label': 'Other Harlan Supply bills',
                'count': len(real_transfers) + len(real_checks),
                'total': real_total,
                'accounts': '4471' + (' plus one check' if real_checks else ''),
                'entered': real_entered,
                'references': sorted(real_refs),
            },
        },
    }


def build_payload():
    bank_rows, book_rows = engine.load_rows(str(SEED_BANK), str(SEED_BOOKS))
    eng = engine.Engine(bank_rows, book_rows)
    eng.run()
    result = eng.result()

    bank = [{
        'id': b['line'], 'date': b['date'], 'text': b['text'],
        'amount': b['amt'], 'balance': engine.cents(b['balance']),
    } for b in eng.bank]
    books = [{
        'id': e['entry'], 'date': e['date'], 'kind': e['kind'], 'who': e['who'],
        'reference': e['reference'], 'amount': e['amt'],
        'enteredBy': e['entered_by'], 'note': e['note'],
    } for e in eng.books]
    bank_by_id = {b['id']: b for b in bank}
    book_by_id = {b['id']: b for b in books}

    all_matches = []
    for i, m in enumerate(eng.matches):
        all_matches.append({
            'id': f"M{i + 1:04d}",
            'bank': list(m['bank']),
            'books': list(m['books']),
            'difference': int(m['difference_cents']),
            'why': m['why'],
            'category': m['category'],
            'confidence': m['confidence'],
            'kind': m['kind'],
            'amount': _match_amount(eng, m),
            'source': 'auto',
        })

    review = _choose_review_matches(eng, all_matches)
    review_ids = {m['id'] for m in review}
    auto_matches = [m for m in all_matches if m['id'] not in review_ids]

    review_questions = [_review_question(eng, m, bank_by_id, book_by_id) for m in review]
    review_questions.sort(key=lambda q: -q['amount'])

    only_bank = [{'id': x['id'], 'why': x['why'], 'category': x['category']} for x in eng.only_bank]
    only_books = [{'id': x['id'], 'why': x['why'], 'category': x['category']} for x in eng.only_books]
    loose_questions = _loose_questions(eng, only_bank, only_books, bank_by_id, book_by_id)
    questions = review_questions + loose_questions

    tell_owner = _build_tell_owner(eng, bank_by_id, book_by_id)

    first_balance = engine.cents(eng.bank[0]['balance'])
    last_balance = engine.cents(eng.bank[-1]['balance'])
    bank_open = first_balance - eng.bank[0]['amt']
    prior_ids = [x['id'] for x in eng.only_bank if x.get('category') == 'prior_check']
    prior_sum = -sum(bank_by_id[i]['amount'] for i in prior_ids)
    books_open = bank_open - prior_sum
    bank_close = last_balance
    books_close = books_open + sum(b['amount'] for b in books)

    meta = {
        'year': 2025,
        'business': 'Tern Street Bindery',
        'preparedBy': 'Orla',
        'bankOpen': bank_open,
        'bankClose': bank_close,
        'booksOpen': books_open,
        'booksClose': books_close,
        'difference': books_close - bank_close,
        'priorCheckIds': prior_ids,
        'priorChecks': prior_sum,
        'bankFlow': sum(b['amount'] for b in bank),
        'booksFlow': sum(b['amount'] for b in books),
        'counts': {
            'bankLines': len(bank),
            'bookEntries': len(books),
            'allMatches': len(all_matches),
            'autoMatches': len(auto_matches),
            'reviewMatches': len(review),
            'questions': len(questions),
            'reviewQuestions': len(review_questions),
            'looseQuestions': len(loose_questions),
            'onlyInBank': len(only_bank),
            'onlyInBooks': len(only_books),
            'tellOwner': len(tell_owner['items']),
        },
        'categoryLabels': CATEGORY_LABELS,
        'reviewMatchIds': sorted(review_ids),
    }
    return {
        'meta': meta,
        'bank': bank,
        'books': books,
        'autoMatches': auto_matches,
        'reviewMatches': review,
        'questions': questions,
        'onlyInBank': only_bank,
        'onlyInBooks': only_books,
        'tellOwner': tell_owner,
        'canonicalMatches': result,
    }


class Handler(BaseHTTPRequestHandler):
    payload = None
    payload_json = b''
    server_version = 'TernStreetDesk/1.0'
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8',
        '.htm': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.json': 'application/json; charset=utf-8',
        '.woff2': 'font/woff2',
    }

    def log_message(self, fmt, *args):
        if os.environ.get('TERN_VERBOSE'):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _send_json(self, body, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path):
        try:
            data = path.read_bytes()
        except OSError:
            self.send_error(404, 'Not found')
            return
        ctype = self.extensions_map.get(path.suffix.lower(), 'application/octet-stream')
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if path == '/api/data':
            self._send_json(self.payload_json)
            return
        if path == '/api/matches.json':
            if MATCHES_FILE.exists():
                self._send_file(MATCHES_FILE)
            else:
                self._send_json(json.dumps(self.payload['canonicalMatches'], indent=2).encode('utf-8'))
            return
        if path == '/healthz':
            self._send_json(b'{"ok":true}')
            return
        # static files
        if path == '/':
            target = WEB_ROOT / 'index.html'
        else:
            rel = path.lstrip('/')
            target = (WEB_ROOT / rel).resolve()
            if not str(target).startswith(str(WEB_ROOT.resolve())):
                self.send_error(403, 'Forbidden')
                return
            if target.is_dir():
                target = target / 'index.html'
        if not target.exists():
            # SPA fallback for clean paths, but never for asset-looking paths
            if '.' not in Path(path).name and path != '/':
                target = WEB_ROOT / 'index.html'
            else:
                self.send_error(404, 'Not found')
                return
        self._send_file(target)


def main():
    ap = argparse.ArgumentParser(description='Tern Street Bindery reconciliation desk')
    ap.add_argument('--port', type=int, default=8000)
    ap.add_argument('--host', default='127.0.0.1')
    args = ap.parse_args()

    t0 = time.time()
    payload = build_payload()
    Handler.payload = payload
    Handler.payload_json = json.dumps(payload, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    sys.stderr.write(
        f"Tern Street desk ready in {time.time() - t0:.2f}s · "
        f"{payload['meta']['counts']['allMatches']} matches, "
        f"{payload['meta']['counts']['questions']} questions, "
        f"{payload['meta']['counts']['tellOwner']} owner findings\n"
    )
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    sys.stderr.write(f"Listening on http://{args.host}:{args.port}/\n")
    sys.stderr.flush()
    try:
        httpd.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
