#!/usr/bin/env python3
"""Normalise the legacy Harbor & Pine extracts into a clean SQLite database.

Nothing is discarded silently: every normalisation is recorded in the
data_notes table (and in DATA.md) so the portal can show its own data health.
"""
from __future__ import annotations

import csv
import datetime as _dt
import json
import os
import re
import shutil
import sqlite3
import sys
import unicodedata
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SEED = ROOT / "seed" if (ROOT / "seed").exists() else ROOT
DATA = ROOT / "data"
TEMPLATE = DATA / "seed_template.db"
AS_OF = "2026-12-01"
BUSINESS_DATE = "2026-12-02"
BUSINESS_START = BUSINESS_DATE + "T08:00:00"


def read_json(name):
    with open(SEED / name, encoding="utf-8") as fh:
        return json.load(fh)


def read_csv(name):
    with open(SEED / name, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def norm_text(value: str) -> str:
    value = unicodedata.normalize("NFKD", value or "")
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = value.lower().replace("&", " and ")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return " ".join(value.split())


def digits(value: str) -> str:
    return re.sub(r"\D+", "", value or "")


def parse_date(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return _dt.date.fromisoformat(value).isoformat()
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", value)
    if m:
        month, day, year = map(int, m.groups())
        return _dt.date(year, month, day).isoformat()
    raise ValueError(f"unrecognised date: {value!r}")


def money_to_cents(value: str | None, unit: str) -> int | None:
    if value is None or str(value).strip() == "":
        return None
    d = Decimal(str(value).strip())
    if unit == "USD":
        d = d * Decimal(100)
    elif unit != "CENTS":
        raise ValueError(f"unknown money unit {unit!r}")
    d = d.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return int(d)


def clean_display_name(raw: str) -> str:
    raw = (raw or "").strip()
    if "," in raw and raw.upper() == raw:
        last, first = [p.strip() for p in raw.split(",", 1)]
        return f"{first.title()} {last.title()}".strip()
    return raw


ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def date_was_us(value: str | None) -> bool:
    return bool(value and not ISO_DATE.match(value.strip()))


SCHEMA = r"""
PRAGMA foreign_keys = ON;
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE people (
  login TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('INTAKE','ADJUSTER','SUPERVISOR','AUDITOR')),
  team TEXT,
  pays_up_to_cents INTEGER,
  started TEXT NOT NULL,
  left TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE customers (
  customer TEXT PRIMARY KEY,
  raw_name TEXT NOT NULL,
  name TEXT NOT NULL,
  name_norm TEXT NOT NULL,
  born INTEGER NOT NULL,
  phone TEXT,
  phone_norm TEXT,
  email TEXT,
  address TEXT,
  town TEXT,
  since TEXT NOT NULL,
  canonical_id TEXT NOT NULL,
  alias_reason TEXT,
  import_seq INTEGER NOT NULL
);
CREATE TABLE policies (
  policy TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(customer),
  office TEXT NOT NULL,
  product TEXT NOT NULL CHECK (product IN ('HOME','CAR','BOAT')),
  insured TEXT NOT NULL,
  covers TEXT NOT NULL,
  limit_cents INTEGER NOT NULL,
  deductible_cents INTEGER NOT NULL,
  premium_cents INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  ended_because TEXT,
  source_start TEXT,
  source_end TEXT
);
CREATE TABLE claims (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL REFERENCES policies(policy),
  office TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new','open','decided','closed')),
  adjuster_id TEXT REFERENCES people(login),
  loss TEXT NOT NULL,
  loss_date TEXT NOT NULL,
  reported_date TEXT NOT NULL,
  closed_date TEXT,
  place TEXT NOT NULL,
  what_happened TEXT NOT NULL,
  estimate_cents INTEGER,
  reserve_cents INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  last_activity_date TEXT NOT NULL,
  source_unit TEXT,
  needs_reassignment INTEGER NOT NULL DEFAULT 0,
  possible_duplicate INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  claim_id TEXT,
  date TEXT NOT NULL,
  payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('paid','waiting','void')),
  entered_by TEXT NOT NULL REFERENCES people(login),
  signed_by TEXT REFERENCES people(login),
  approved_at TEXT,
  idem_key TEXT UNIQUE,
  source_status TEXT,
  source_unit TEXT,
  orphan INTEGER NOT NULL DEFAULT 0,
  created_seq INTEGER NOT NULL DEFAULT 0,
  note TEXT
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL REFERENCES claims(id),
  written_at TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES people(login),
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'portal'
);
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id TEXT NOT NULL,
  at TEXT NOT NULL,
  user_id TEXT NOT NULL,
  field TEXT NOT NULL,
  from_json TEXT,
  to_json TEXT
);
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit history is append-only'); END;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'audit history is append-only'); END;
CREATE TABLE saved_views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES people(login),
  name TEXT NOT NULL,
  query_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, name)
);
CREATE TABLE data_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL,
  severity TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  resolution TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  amount_cents INTEGER
);
CREATE INDEX idx_claims_policy ON claims(policy_id);
CREATE INDEX idx_claims_adjuster ON claims(adjuster_id);
CREATE INDEX idx_claims_office ON claims(office);
CREATE INDEX idx_claims_status ON claims(status);
CREATE INDEX idx_claims_reported ON claims(reported_date);
CREATE INDEX idx_payments_claim ON payments(claim_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_key ON payments(idem_key);
CREATE INDEX idx_notes_claim ON notes(claim_id);
CREATE INDEX idx_audit_claim ON audit_log(claim_id, id);
CREATE INDEX idx_policies_customer ON policies(customer_id);
CREATE INDEX idx_customers_canonical ON customers(canonical_id);
CREATE INDEX idx_customers_phone ON customers(phone_norm);
CREATE INDEX idx_customers_name ON customers(name_norm);
"""


def build_database(target: Path, verbose=True):
    people_raw = read_json("people.json")
    codes = read_json("codes.json")
    customers_raw = read_csv("customers.csv")
    policies_raw = read_csv("policies.csv")
    claims_raw = read_csv("claims.csv")
    payments_raw = read_csv("payments.csv")
    notes_raw = read_csv("notes.csv")

    if target.exists():
        target.unlink()
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target)
    conn.executescript(SCHEMA)
    conn.execute("BEGIN")

    # ---- people -----------------------------------------------------------
    people = {}
    for p in people_raw:
        active = 0 if p.get("left") else 1
        row = {
            "login": p["login"].strip(),
            "name": p["name"].strip(),
            "role": p["role"].strip().upper(),
            "team": (p.get("team") or "").strip() or None,
            "pays_up_to_cents": None if p.get("pays_up_to_usd") in (None, "") else int(Decimal(str(p["pays_up_to_usd"])) * 100),
            "started": parse_date(p["started"]),
            "left": parse_date(p.get("left")) if p.get("left") else None,
            "active": active,
        }
        people[row["login"]] = row
        conn.execute(
            "INSERT INTO people(login,name,role,team,pays_up_to_cents,started,left,active) VALUES(?,?,?,?,?,?,?,?)",
            (row["login"], row["name"], row["role"], row["team"], row["pays_up_to_cents"], row["started"], row["left"], row["active"]),
        )

    # ---- customers: normalise, de-duplicate identities as canonical groups -
    customers = []
    for i, c in enumerate(customers_raw):
        raw_name = c["name"].strip()
        row = {
            "customer": c["customer"].strip(),
            "raw_name": raw_name,
            "name": clean_display_name(raw_name),
            "name_norm": norm_text(clean_display_name(raw_name)),
            "born": int(c["born"]),
            "phone": (c.get("phone") or "").strip() or None,
            "phone_norm": digits(c.get("phone") or ""),
            "email": (c.get("email") or "").strip() or None,
            "address": c["address"].strip(),
            "town": c["town"].strip(),
            "since": parse_date(c["since"]),
            "import_seq": i + 1,
        }
        customers.append(row)

    by_identity = defaultdict(list)
    for c in customers:
        if c["phone_norm"]:
            by_identity[(c["phone_norm"], c["born"], c["town"].lower())].append(c)
    duplicate_groups = []
    alias_reason = {}
    for key, group in by_identity.items():
        if len(group) > 1:
            group_sorted = sorted(group, key=lambda x: (x["since"], x["customer"]))
            canonical = group_sorted[0]
            for c in group:
                c["canonical_id"] = canonical["customer"]
                if c is not canonical:
                    c["alias_reason"] = f"Same phone, birth year and town as {canonical['customer']}"
                    alias_reason[c["customer"]] = c["alias_reason"]
            duplicate_groups.append(group_sorted)
    for c in customers:
        c.setdefault("canonical_id", c["customer"])
        c.setdefault("alias_reason", None)
        conn.execute(
            """INSERT INTO customers(customer,raw_name,name,name_norm,born,phone,phone_norm,email,address,town,since,canonical_id,alias_reason,import_seq)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (c["customer"], c["raw_name"], c["name"], c["name_norm"], c["born"], c["phone"], c["phone_norm"], c["email"], c["address"], c["town"], c["since"], c["canonical_id"], c["alias_reason"], c["import_seq"]),
        )
    customer_by_id = {c["customer"]: c for c in customers}

    # ---- policies ---------------------------------------------------------
    policies = {}
    us_dates = Counter()
    for p in policies_raw:
        start_raw, end_raw = p["start"].strip(), (p.get("end") or "").strip()
        start_date, end_date = parse_date(start_raw), parse_date(end_raw)
        us_dates["policies_start"] += date_was_us(start_raw)
        us_dates["policies_end"] += date_was_us(end_raw)
        row = {
            "policy": p["policy"].strip(),
            "customer_id": p["customer"].strip(),
            "office": p["office"].strip(),
            "product": p["product"].strip().upper(),
            "insured": p["insured"].strip(),
            "covers": " ".join(p["covers"].split()),
            "limit_cents": money_to_cents(p["limit_usd"], "USD"),
            "deductible_cents": money_to_cents(p["deductible_usd"], "USD"),
            "premium_cents": money_to_cents(p["premium_usd"], "USD"),
            "start_date": start_date,
            "end_date": end_date,
            "ended_because": (p.get("ended_because") or "").strip() or None,
            "source_start": start_raw,
            "source_end": end_raw,
        }
        policies[row["policy"]] = row
        conn.execute(
            """INSERT INTO policies(policy,customer_id,office,product,insured,covers,limit_cents,deductible_cents,premium_cents,start_date,end_date,ended_because,source_start,source_end)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (row["policy"], row["customer_id"], row["office"], row["product"], row["insured"], row["covers"], row["limit_cents"], row["deductible_cents"], row["premium_cents"], row["start_date"], row["end_date"], row["ended_because"], row["source_start"], row["source_end"]),
        )

    # ---- payments first? claims need activity, notes need claims ----------
    # Build claims first, without last_activity, then payments/notes, then update.
    claims = {}
    claim_units = Counter()
    incident_groups = defaultdict(list)
    for c in claims_raw:
        loss_date = parse_date(c["loss_date"])
        reported = parse_date(c["reported"])
        closed = parse_date(c["closed"]) if (c.get("closed") or "").strip() else None
        us_dates["claims_loss_date"] += date_was_us(c["loss_date"])
        us_dates["claims_reported"] += date_was_us(c["reported"])
        us_dates["claims_closed"] += date_was_us(c.get("closed"))
        unit = c["unit"].strip().upper()
        claim_units[unit] += 1
        row = {
            "id": c["claim"].strip(),
            "policy_id": c["policy"].strip(),
            "office": c["office"].strip(),
            "status": c["status"].strip().lower(),
            "adjuster_id": (c.get("adjuster") or "").strip() or None,
            "loss": c["loss"].strip().upper(),
            "loss_date": loss_date,
            "reported_date": reported,
            "closed_date": closed,
            "place": c["place"].strip(),
            "what_happened": c["what_happened"].strip(),
            "estimate_cents": money_to_cents(c.get("estimate"), unit),
            "reserve_cents": money_to_cents(c["reserve"], unit) or 0,
            "version": 1,
            "last_activity_date": reported,
            "source_unit": unit,
        }
        claims[row["id"]] = row
        incident_groups[(row["policy_id"], loss_date, row["loss"])].append(row["id"])
    possible_dupes = set()
    duplicate_incidents = []
    for key, ids in incident_groups.items():
        if len(ids) > 1:
            duplicate_incidents.append((key, ids))
            possible_dupes.update(ids)

    # ---- payments ---------------------------------------------------------
    payments = []
    pay_units = Counter()
    orphan_payments = []
    void_signed = []
    seq = 0
    max_pay_seq = 0
    for p in payments_raw:
        seq += 1
        raw_status = p["status"].strip().upper()
        unit = p["unit"].strip().upper()
        pay_units[unit] += 1
        us_dates["payments_date"] += date_was_us(p["date"])
        status = {"ISSUED": "paid", "HELD": "waiting", "VOID": "void"}[raw_status]
        amount = money_to_cents(p["amount"], unit)
        signed_by = (p.get("signed_by") or "").strip() or None
        if status == "void" and signed_by:
            void_signed.append((p["payment"].strip(), signed_by))
            signed_by = None
        claim_id = p["claim"].strip()
        orphan = 1 if claim_id not in claims else 0
        row = {
            "id": p["payment"].strip(),
            "claim_id": claim_id,
            "date": parse_date(p["date"]),
            "payee": p["payee"].strip(),
            "amount_cents": amount,
            "status": status,
            "entered_by": p["entered_by"].strip(),
            "signed_by": signed_by,
            "approved_at": (row_at := None),
            "idem_key": None,
            "source_status": raw_status,
            "source_unit": unit,
            "orphan": orphan,
            "created_seq": seq,
            "note": None,
        }
        if status == "paid" and signed_by:
            row["approved_at"] = row["date"] + "T12:00:00"
        if orphan:
            orphan_payments.append(row)
        m = re.fullmatch(r"P(\d+)", row["id"])
        if m:
            max_pay_seq = max(max_pay_seq, int(m.group(1)))
        payments.append(row)
        conn.execute(
            """INSERT INTO payments(id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,approved_at,idem_key,source_status,source_unit,orphan,created_seq,note)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (row["id"], row["claim_id"], row["date"], row["payee"], row["amount_cents"], row["status"], row["entered_by"], row["signed_by"], row["approved_at"], None, row["source_status"], row["source_unit"], row["orphan"], row["created_seq"], None),
        )

    # ---- notes ------------------------------------------------------------
    pay_by_claim = defaultdict(list)
    for p in payments:
        if not p["orphan"]:
            pay_by_claim[p["claim_id"]].append(p)
    notes_by_claim = defaultdict(list)
    for n in notes_raw:
        written = n["written"].strip().replace(" ", "T")
        if len(written) == 16:
            written += ":00"
        notes_by_claim[n["claim"].strip()].append((written, n["by"].strip(), n["note"].strip()))
    # last activity date: reported, any note, any payment entered (void/held included)
    for cid, c in claims.items():
        dates = [c["reported_date"]]
        dates += [w[:10] for w, _, _ in notes_by_claim.get(cid, [])]
        dates += [p["date"] for p in pay_by_claim.get(cid, [])]
        c["last_activity_date"] = max(dates)
        adjuster = c["adjuster_id"]
        needs_reassign = 1 if (adjuster and people.get(adjuster) and not people[adjuster]["active"] and c["status"] != "closed") else 0
        c["needs_reassignment"] = needs_reassign
        c["possible_duplicate"] = 1 if cid in possible_dupes else 0
        conn.execute(
            """INSERT INTO claims(id,policy_id,office,status,adjuster_id,loss,loss_date,reported_date,closed_date,place,what_happened,estimate_cents,reserve_cents,version,last_activity_date,source_unit,needs_reassignment,possible_duplicate,created_at,updated_at)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (cid, c["policy_id"], c["office"], c["status"], c["adjuster_id"], c["loss"], c["loss_date"], c["reported_date"], c["closed_date"], c["place"], c["what_happened"], c["estimate_cents"], c["reserve_cents"], c["version"], c["last_activity_date"], c["source_unit"], c["needs_reassignment"], c["possible_duplicate"], c["reported_date"] + "T09:00:00", c["last_activity_date"] + "T17:00:00"),
        )

    for claim_id, items in notes_by_claim.items():
        for written, author, body in items:
            conn.execute(
                "INSERT INTO notes(claim_id,written_at,author_id,body,source) VALUES(?,?,?,?,?)",
                (claim_id, written, author, body, "seed"),
            )

    # meta
    year = 26
    max_claim_num = 0
    for cid in claims:
        m = re.fullmatch(r"(\d{2})-(\d+)", cid)
        if m and int(m.group(1)) == year:
            max_claim_num = max(max_claim_num, int(m.group(2)))
    meta = {
        "business_date": BUSINESS_DATE,
        "as_of": AS_OF,
        "next_payment_seq": str(max_pay_seq + 1),
        "next_claim_num": str(max_claim_num + 1),
        "clock": BUSINESS_START,
        "codes": json.dumps(codes, ensure_ascii=False),
        "seed_claims": str(len(claims)),
        "seed_payments": str(len(payments)),
        "seed_notes": str(len(notes_raw)),
        "seed_customers": str(len(customers)),
        "seed_policies": str(len(policies)),
        "seed_people": str(len(people)),
    }
    conn.executemany("INSERT INTO meta(key,value) VALUES(?,?)", list(meta.items()))

    # ---- data health notes ------------------------------------------------
    def add_note(key, severity, category, title, detail, resolution, count=0, amount_cents=None):
        conn.execute(
            "INSERT INTO data_notes(key,severity,category,title,detail,resolution,count,amount_cents) VALUES(?,?,?,?,?,?,?,?)",
            (key, severity, category, title, detail, resolution, count, amount_cents),
        )

    add_note(
        "mixed_dates", "info", "Normalised",
        "Dates arrived in two formats",
        f"{us_dates['policies_start'] + us_dates['policies_end']} policy dates, {us_dates['claims_loss_date'] + us_dates['claims_reported'] + us_dates['claims_closed']} claim dates and {us_dates['payments_date']} payment dates were MM/DD/YYYY; the rest were ISO YYYY-MM-DD.",
        "Every date was parsed at import and stored as ISO YYYY-MM-DD. API dates are ISO.",
        0,
    )
    add_note(
        "mixed_money_units", "info", "Normalised",
        "Money arrived in dollars and cents",
        f"Claims: {claim_units.get('USD', 0)} USD and {claim_units.get('CENTS', 0)} CENTS rows. Payments: {pay_units.get('USD', 0)} USD and {pay_units.get('CENTS', 0)} CENTS rows.",
        "All amounts converted to whole cents with Decimal arithmetic; API money is always whole cents. No value was rescaled twice.",
        0,
    )
    add_note(
        "duplicate_customers", "warning", "Resolved",
        "The same customer was entered twice",
        f"{len(duplicate_groups)} pairs ({len(duplicate_groups) * 2} customer records) share the same phone digits, birth year and town, usually with a name variant, missing email or unformatted phone. They were created when records were merged/re-keyed over time.",
        "Grouped under the earliest customer number as a household. All 2,400 customer numbers, policies and claims are kept; search and customer pages show one household with the other record as an alias. No policy or claim was re-keyed.",
        len(duplicate_groups),
    )
    add_note(
        "orphan_payment", "danger", "Quarantined",
        "One issued payment points at a claim that does not exist",
        f"{', '.join(p['id'] + ' → ' + p['claim_id'] + ' ($' + format(p['amount_cents'] / 100, ',.2f') + ' to ' + p['payee'] + ')' for p in orphan_payments)}. Claim 23-0062 is not in claims.csv.",
        "Kept in the database flagged as unmatched, excluded from every claim total and every report total, and listed here. It was not attached to a guessed claim and no fake claim was created.",
        len(orphan_payments), sum(p["amount_cents"] for p in orphan_payments),
    )
    add_note(
        "void_signed", "warning", "Resolved",
        "Voided payments carried a second signature",
        f"{len(void_signed)} VOID payments still had signed_by set ({', '.join(pid for pid, _ in void_signed)}). A stopped payment never went out.",
        "Cleared signed_by on those VOID rows; they remain VOID and are excluded from paid totals.",
        len(void_signed),
    )

    # coverage + over limit calculations (after all data in DB)
    over_limit = []
    uncovered = []
    closed_with_reserve = []
    for c in claims.values():
        pol = policies[c["policy_id"]]
        paid = sum(p["amount_cents"] for p in pay_by_claim.get(c["id"], []) if p["status"] == "paid")
        if paid > pol["limit_cents"]:
            over_limit.append((c["id"], paid - pol["limit_cents"], paid, pol["limit_cents"]))
        active = c["loss_date"] >= pol["start_date"] and (pol["end_date"] is None or c["loss_date"] <= pol["end_date"])
        covers = c["loss"] in pol["covers"].split()
        if not (active and covers):
            uncovered.append(c)
        if c["status"] == "closed" and c["reserve_cents"] > 0:
            closed_with_reserve.append(c)
    add_note(
        "legacy_over_limit", "danger", "Flagged",
        "Legacy claims were paid past the policy limit",
        f"{len(over_limit)} claims have net issued payments above their policy limit: " + ", ".join(f"{cid} (+${over / 100:,.2f})" for cid, over, paid, limit in over_limit) + ".",
        "Historical payments are facts and were not rewritten. Each claim is flagged 'over limit', any further payment is blocked by the server, and reports include what was actually paid.",
        len(over_limit), sum(x[1] for x in over_limit),
    )
    add_note(
        "coverage_mismatch", "warning", "Flagged",
        "Claims outside the policy's period or cover",
        f"{len(uncovered)} claims fail the coverage test ({sum(1 for c in uncovered if c['status'] != 'closed')} still open, {sum(1 for c in uncovered if c['status'] == 'closed')} closed). Some losses fall days before cover started or after it ended; others are loss types the policy does not list.",
        "Coverage is computed live from policy period and cover codes, shown as Not covered with the reason, and no new payment is accepted on an uncovered claim. Legacy closed claims remain visible and flagged.",
        len(uncovered),
    )
    add_note(
        "departed_adjuster", "warning", "Needs action",
        "Open claims still sit with a departed adjuster",
        f"{sum(1 for c in claims.values() if c['needs_reassignment'])} open claims are assigned to Walt Fenner, whose last day was 2026-08-14. Former staff cannot sign in.",
        "Left assigned for the audit trail and marked Needs reassignment. Supervisors see them in a dedicated queue and can transfer them (individually or in bulk) to active staff in the same office.",
        sum(1 for c in claims.values() if c["needs_reassignment"]),
    )
    add_note(
        "closed_reserve", "info", "Flagged",
        "Closed claims still carry a reserve",
        f"{len(closed_with_reserve)} closed claims have a non-zero reserve totalling ${sum(c['reserve_cents'] for c in closed_with_reserve) / 100:,.2f}.",
        "Left on the claim for history. The monthly report counts set-aside only on non-closed claims, exactly as the old report did; the claim page flags stale reserve on closed claims.",
        len(closed_with_reserve), sum(c["reserve_cents"] for c in closed_with_reserve),
    )
    dup_claim_count = sum(len(ids) for _, ids in duplicate_incidents)
    add_note(
        "same_incident", "info", "Review",
        "Two claims on one policy share a loss date and cause",
        f"{len(duplicate_incidents)} policy/loss-date/loss combinations have two claims each ({dup_claim_count} claims): " + "; ".join(f"{k[0]} {k[1]} {k[2]} → {', '.join(ids)}" for k, ids in duplicate_incidents) + ".",
        "Not merged: some describe different damage at the same address in the 2026-07-18 storm; one pair (26-0143 / 26-0267) looks like a possible duplicate report. All are marked Related and kept for a person to decide.",
        len(duplicate_incidents),
    )
    add_note(
        "seed_summary", "info", "Imported",
        "Everything from the old program is here",
        f"{len(customers)} customers, {len(policies)} policies, {len(claims)} claims, {len(payments)} payment rows (including {len(orphan_payments)} unmatched and 25 void), {len(notes_raw)} notes and {len(people)} people.",
        "The six source files are untouched. Their contents are normalised into SQLite on build; new work is stored alongside them.",
        len(claims),
    )

    conn.commit()
    conn.execute("PRAGMA optimize")
    conn.commit()
    # quick sanity checks
    if verbose:
        print(f"Built {target} ({target.stat().st_size / 1024:.0f} KB)")
        print(f"  people={len(people)} customers={len(customers)} policies={len(policies)} claims={len(claims)} payments={len(payments)} notes={len(notes_raw)}")
        print(f"  duplicate customer pairs={len(duplicate_groups)} orphan payments={len(orphan_payments)} over-limit claims={len(over_limit)} coverage mismatches={len(uncovered)}")
    conn.close()
    return {
        "duplicate_groups": len(duplicate_groups),
        "orphan_payments": orphan_payments,
        "over_limit": over_limit,
        "uncovered_count": len(uncovered),
    }


def main():
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else TEMPLATE
    build_database(target)


if __name__ == "__main__":
    main()
