"""Loading and parsing the two files. Everything is in integer cents."""
import csv
import datetime
import re
from decimal import Decimal


def cents(s):
    t = s.strip().replace(",", "").replace("$", "").replace(" ", "")
    if t.startswith("(") and t.endswith(")"):
        t = "-" + t[1:-1]
    return int((Decimal(t) * 100).to_integral_value())


def money(c, sign=False):
    neg = c < 0
    c = abs(c)
    s = f"{c // 100:,}.{c % 100:02d}"
    if neg:
        return "-$" + s
    return ("+$" if sign else "$") + s


def parse_date(s):
    return datetime.date.fromisoformat(s.strip())


def norm_tokens(s):
    s = s.lower().replace("&", " ").replace("'", "").replace("\u2019", "")
    return [t for t in re.split(r"[^a-z0-9]+", s) if t]


class Line:
    """One bank line."""

    def __init__(self, row):
        self.id = row["line"].strip()
        self.date = parse_date(row["date"])
        self.text = row["text"].strip()
        self.c = cents(row["amount"])
        self.bal = cents(row["balance"]) if row.get("balance", "").strip() else None
        self.kind = "payment"
        self.payer = None
        self.refs = []
        self.part = None
        self.ninv = None
        self.last4 = None
        self.chk = None
        self.week = None
        self.ncheck = None
        self._parse()

    def _parse(self):
        t = self.text
        u = t.upper()
        m = None
        if u.startswith("STANDING ORDER"):
            self.kind = "standing"
            self.payer = t[len("STANDING ORDER"):].strip()
        elif u.startswith("DIRECT DEBIT"):
            self.kind = "debit"
            self.payer = t[len("DIRECT DEBIT"):].strip()
        elif (m := re.match(r"WAGES\s+(\d+)\s+PAYMENTS?", u)):
            self.kind = "wages"
            self.ninv = int(m.group(1))
        elif (m := re.match(r"CARDPOINT PAYOUT\s+(\d\d)/(\d\d)", u)):
            self.kind = "card"
            mm, dd = int(m.group(1)), int(m.group(2))
            y = self.date.year
            wk = datetime.date(y, mm, dd)
            if wk > self.date + datetime.timedelta(days=2):
                wk = datetime.date(y - 1, mm, dd)
            self.week = wk
        elif (m := re.match(r"DEPOSIT\s+(\d+)\s+CHECKS?", u)):
            self.kind = "deposit"
            self.ncheck = int(m.group(1))
        elif (m := re.match(r"CHECK\s+(\d+)", u)):
            self.kind = "check"
            self.chk = int(m.group(1))
        elif (m := re.match(r"TRANSFER\s+(.*?)\s*\.\.(\d{3,6})\s*$", t, re.I)):
            self.kind = "transfer"
            self.payer = m.group(1).strip()
            self.last4 = m.group(2)
        elif u.startswith("REFUND "):
            self.kind = "refund"
            self.payer = t[len("REFUND "):].strip()
        elif u.startswith("INTEREST"):
            self.kind = "interest"
        elif u.startswith("ACCOUNT CHARGE") or u.startswith("BANK CHARGE") or u.startswith("FEE"):
            self.kind = "charge"
        else:
            body = t
            if u.startswith("INTL "):
                self.kind = "wire"
                body = t[5:]
            self._parse_payment(body)

    def _parse_payment(self, body):
        b = body.strip()
        m = re.search(r"\s+(\d+)\s+INVOICES?\s*$", b, re.I)
        if m:
            self.ninv = int(m.group(1))
            b = b[: m.start()]
        m = re.search(r"\s+PART\s+(\d+)\s*$", b, re.I)
        if m:
            self.part = int(m.group(1))
            b = b[: m.start()]
        m = re.search(r"(?:\s+INV)?\s+(\d{3,6}(?:/\d{3,6})*)\s*$", b, re.I)
        if m:
            self.refs = [int(x) for x in m.group(1).split("/")]
            b = b[: m.start()]
        b = re.sub(r"\s+INV\s*$", "", b, flags=re.I)
        self.payer = b.strip()


class Entry:
    """One line of the books."""

    def __init__(self, row):
        self.id = row["entry"].strip()
        self.date = parse_date(row["date"])
        self.kind = row["kind"].strip()
        self.who = row["who"].strip()
        self.ref = row["reference"].strip()
        self.c = cents(row["amount"])
        self.by = row["entered_by"].strip()
        self.note = row["note"].strip()
        self.inv = None
        self.chk = None
        m = re.match(r"INV(?:OICE)?\s*#?\s*(\d+)", self.ref, re.I)
        if m:
            self.inv = int(m.group(1))
        m = re.match(r"(?:check|chk|cheque)\s*#?\s*(\d+)", self.ref, re.I)
        if m:
            self.chk = int(m.group(1))


def load(bank_path, books_path):
    with open(bank_path, newline="", encoding="utf-8-sig") as f:
        bank = [Line(r) for r in csv.DictReader(f)]
    with open(books_path, newline="", encoding="utf-8-sig") as f:
        books = [Entry(r) for r in csv.DictReader(f)]
    return bank, books


def similar(bank_name, who):
    """Weak name similarity between a bank abbreviation and a books name, 0..1."""
    bt = norm_tokens(bank_name)
    wt = norm_tokens(who)
    if not bt or not wt:
        return 0.0
    hit = 0
    for t in bt:
        for w in wt:
            if t == w or (len(t) >= 3 and w.startswith(t)) or (len(t) == 1 and w.startswith(t)):
                hit += 1
                break
            if len(t) >= 2 and t[0] == w[0] and _subseq(t, w):
                hit += 1
                break
    return hit / max(len(bt), 1)


def _subseq(a, b):
    it = iter(b)
    return all(ch in it for ch in a)
