#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import os
import re
import secrets
import shutil
import signal
import sqlite3
import sys
import tempfile
import threading
import time
import traceback
import unicodedata
import urllib.parse
from contextlib import closing, contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import seed_import

ROOT = Path(__file__).resolve().parent
WEB_DIR = ROOT / "web"
DATA_DIR = ROOT / "data"
TEMPLATE_DB = DATA_DIR / "seed_template.db"
MAIN_DB = DATA_DIR / "portal.db"

AS_OF = "2026-12-01"
BUSINESS_DATE = "2026-12-02"
PRODUCTS = ["HOME", "CAR", "BOAT"]
PRODUCT_LABELS = {"HOME": "Home", "CAR": "Car", "BOAT": "Boat"}
STATUS_LABELS = {"new": "New", "open": "Open", "decided": "Decided", "closed": "Closed"}
PAYMENT_STATUS_LABELS = {"paid": "Paid", "waiting": "Waiting for signature", "void": "Void"}
PAYMENT_FIELDS = {"payment", "paidCents", "recoveredCents", "recoveries", "waitingPayments", "reserveCents"}
ADMIN_ONLY_DATA_KEYS = {"orphan_payment", "void_signed", "legacy_over_limit", "closed_reserve"}

with open(ROOT / "codes.json", encoding="utf-8") as _fh:
    CODES = json.load(_fh)
LOSS_LABELS = CODES["losses"]
CLAIM_STATUS_CODES = CODES["claim_status"]

SESSIONS: dict[str, dict] = {}
FILM_STORES: list[dict] = []
SESSIONS_LOCK = threading.RLock()
FILM_LOCK = threading.RLock()


class ApiError(Exception):
    def __init__(self, status: int, message: str, **extra):
        super().__init__(message)
        self.status = status
        self.message = message
        self.extra = extra


class Store:
    def __init__(self, path: Path, film: bool = False):
        self.path = str(path)
        self.film = film

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path, timeout=20, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA busy_timeout = 15000")
        return conn


MAIN_STORE = Store(MAIN_DB)


@contextmanager
def write_tx(store: Store):
    conn = store.connect()
    try:
        conn.execute("BEGIN IMMEDIATE")
        yield conn
        conn.execute("COMMIT")
    except Exception:
        try:
            conn.execute("ROLLBACK")
        except Exception:
            pass
        raise
    finally:
        conn.close()


def reset_main_database():
    if not TEMPLATE_DB.exists():
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        seed_import.build_database(TEMPLATE_DB)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(TEMPLATE_DB, MAIN_DB)


def new_film_store() -> Store:
    with FILM_LOCK:
        now = time.time()
        expired = {id(item.get("store")) for item in FILM_STORES if now - item.get("created", 0) > 150}
        with SESSIONS_LOCK:
            for tok in [t for t, s in SESSIONS.items() if s.get("film") and id(s.get("store")) in expired]:
                SESSIONS.pop(tok, None)
            live = {id(s.get("store")) for s in SESSIONS.values() if s.get("film")}
        for item in list(FILM_STORES):
            if id(item.get("store")) in live:
                continue
            try:
                Path(item["path"]).unlink(missing_ok=True)
            except Exception:
                pass
            FILM_STORES.remove(item)
        tmpdir = Path(tempfile.gettempdir()) / "harbor-pine-film"
        tmpdir.mkdir(parents=True, exist_ok=True)
        held = {Path(item["path"]).name for item in FILM_STORES}
        for stray in tmpdir.glob("film-*.db"):
            if stray.name in held:
                continue
            try:
                stray.unlink(missing_ok=True)
            except Exception:
                pass
        path = tmpdir / f"film-{secrets.token_hex(8)}.db"
        shutil.copyfile(TEMPLATE_DB, path)
        store = Store(path, film=True)
        FILM_STORES.append({"path": path, "created": time.time(), "store": store})
        return store


def cleanup_film_stores():
    with FILM_LOCK:
        for item in FILM_STORES:
            try:
                Path(item["path"]).unlink(missing_ok=True)
            except Exception:
                pass
        FILM_STORES.clear()


def norm_text(value: str | None) -> str:
    value = unicodedata.normalize("NFKD", value or "")
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    value = value.lower().replace("&", " and ")
    value = re.sub(r"[^a-z0-9]+", " ", value)
    return " ".join(value.split())


def digits(value: str | None) -> str:
    return re.sub(r"\D+", "", value or "")


def money(cents: int | None) -> str:
    if cents is None:
        return ""
    sign = "-" if cents < 0 else ""
    cents = abs(int(cents))
    return f"{sign}${cents // 100:,}.{cents % 100:02d}"


def parse_money_text(text: str) -> int:
    cleaned = re.sub(r"[^0-9.\-]", "", text or "")
    if not cleaned:
        return 0
    from decimal import Decimal
    return int((Decimal(cleaned) * 100).quantize(Decimal("1")))


def meta_get(conn: sqlite3.Connection, key: str, default: str | None = None):
    row = conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return row["value"] if row else default


def meta_set(conn: sqlite3.Connection, key: str, value: str):
    conn.execute("INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def next_clock(conn: sqlite3.Connection) -> str:
    current = meta_get(conn, "clock", BUSINESS_DATE + "T08:00:00")
    try:
        base = dt.datetime.fromisoformat(current)
    except Exception:
        base = dt.datetime.fromisoformat(BUSINESS_DATE + "T08:00:00")
    nxt = base + dt.timedelta(seconds=1)
    meta_set(conn, "clock", nxt.isoformat(timespec="seconds"))
    return base.isoformat(timespec="seconds")


def business_date(conn: sqlite3.Connection) -> str:
    return meta_get(conn, "business_date", BUSINESS_DATE)


def public_person(p: sqlite3.Row | dict, reveal_limit: bool = True) -> dict:
    d = dict(p)
    return {
        "id": d["login"],
        "login": d["login"],
        "name": d["name"],
        "role": d["role"],
        "team": d.get("team"),
        "paysUpToCents": d.get("pays_up_to_cents") if reveal_limit else None,
        "paysUpToUsd": (d["pays_up_to_cents"] / 100) if reveal_limit and d.get("pays_up_to_cents") is not None else None,
        "started": d.get("started"),
        "left": d.get("left"),
        "active": bool(d.get("active", 1)),
    }


def fetch_person(conn: sqlite3.Connection, login: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM people WHERE login=?", (login,)).fetchone()


def log_audit(conn: sqlite3.Connection, claim_id: str, at: str, user_id: str, field: str, old, new):
    conn.execute(
        "INSERT INTO audit_log(claim_id,at,user_id,field,from_json,to_json) VALUES(?,?,?,?,?,?)",
        (claim_id, at, user_id, field, json.dumps(old, ensure_ascii=False), json.dumps(new, ensure_ascii=False)),
    )


def history_for(conn: sqlite3.Connection, claim_id: str, user: dict | None = None) -> list[dict]:
    rows = conn.execute(
        "SELECT a.*, p.name AS user_name FROM audit_log a LEFT JOIN people p ON p.login=a.user_id WHERE a.claim_id=? ORDER BY a.id ASC",
        (claim_id,),
    ).fetchall()
    out = []
    for r in rows:
        if user and user["role"] == "INTAKE" and r["field"] in PAYMENT_FIELDS:
            continue
        try:
            frm = json.loads(r["from_json"]) if r["from_json"] is not None else None
        except Exception:
            frm = r["from_json"]
        try:
            to = json.loads(r["to_json"]) if r["to_json"] is not None else None
        except Exception:
            to = r["to_json"]
        out.append({"at": r["at"], "userId": r["user_id"], "field": r["field"], "from": frm, "to": to, "_userName": r["user_name"]})
    return out


def contract_history(entries: list[dict]) -> list[dict]:
    return [{"at": e["at"], "userId": e["userId"], "field": e["field"], "from": e["from"], "to": e["to"]} for e in entries]


CLAIM_ROWS_SQL = """
SELECT c.*, p.customer_id, p.product, p.insured, p.covers, p.limit_cents, p.deductible_cents, p.premium_cents,
       p.start_date, p.end_date, p.ended_because, p.office AS policy_office,
       cu.canonical_id AS household_id, cu.name AS customer_name, cu.town AS customer_town,
       cu.phone_norm AS customer_phone, cu.address AS customer_address, cu.email AS customer_email,
       adj.name AS adjuster_name, adj.active AS adjuster_active,
       COALESCE(pay.paid_cents,0) AS paid_cents, COALESCE(pay.gross_paid_cents,0) AS gross_paid_cents,
       COALESCE(pay.recovered_cents,0) AS recovered_cents, COALESCE(pay.waiting_count,0) AS waiting_count,
       pay.waiting_id AS waiting_id, COALESCE(pay.waiting_amount_cents,0) AS waiting_amount_cents,
       COALESCE(pay.void_count,0) AS void_count
FROM claims c
JOIN policies p ON p.policy = c.policy_id
JOIN customers cu ON cu.customer = p.customer_id
LEFT JOIN people adj ON adj.login = c.adjuster_id
LEFT JOIN (
  SELECT claim_id,
    SUM(CASE WHEN status='paid' THEN amount_cents ELSE 0 END) AS paid_cents,
    SUM(CASE WHEN status='paid' AND amount_cents>0 THEN amount_cents ELSE 0 END) AS gross_paid_cents,
    SUM(CASE WHEN status='paid' AND amount_cents<0 THEN amount_cents ELSE 0 END) AS recovered_cents,
    SUM(CASE WHEN status='waiting' THEN 1 ELSE 0 END) AS waiting_count,
    MAX(CASE WHEN status='waiting' THEN id END) AS waiting_id,
    SUM(CASE WHEN status='waiting' THEN amount_cents ELSE 0 END) AS waiting_amount_cents,
    SUM(CASE WHEN status='void' THEN 1 ELSE 0 END) AS void_count
  FROM payments WHERE orphan=0 GROUP BY claim_id
) pay ON pay.claim_id = c.id
"""


def coverage_info(row: dict) -> dict:
    start = row["start_date"]
    end = row.get("end_date")
    loss_date = row["loss_date"]
    loss = row["loss"]
    covers = row["covers"].split()
    policy_active = bool(loss_date >= start and (not end or loss_date <= end))
    loss_covered = loss in covers
    covered = policy_active and loss_covered
    reasons = []
    if loss_date < start:
        reasons.append(f"Loss date {loss_date} is before the policy started on {start}.")
    if end and loss_date > end:
        reasons.append(f"Loss date {loss_date} is after the policy ended on {end}.")
    if not loss_covered:
        reasons.append(f"The policy does not cover {LOSS_LABELS.get(loss, loss)} ({loss}).")
    if covered:
        summary = "Policy active on the loss date and covers this loss"
    elif not policy_active:
        summary = "Loss outside the policy period"
    else:
        summary = "Loss type not covered by this policy"
    return {
        "covered": covered,
        "policyActiveOnLoss": policy_active,
        "lossCovered": loss_covered,
        "summary": summary,
        "reasons": reasons,
        "policyStart": start,
        "policyEnd": end,
        "covers": covers,
        "coverLabels": [LOSS_LABELS.get(c, c) for c in covers],
    }


def inactive_days(as_of: str, last_date: str) -> int:
    try:
        return (dt.date.fromisoformat(as_of) - dt.date.fromisoformat(last_date[:10])).days
    except Exception:
        return 0


def priority_for(item: dict, viewer: dict) -> tuple[int, list[dict]]:
    if item["status"] == "closed":
        return 0, []
    score = 0
    reasons: list[dict] = []
    inactive = max(0, item["inactiveDays"])
    if item["overdue"]:
        over = max(1, inactive - 30)
        score += 60 + min(over, 180)
        reasons.append({"label": "Overdue", "detail": f"No activity for {inactive} days"})
    if item["waiting_count"]:
        if viewer["role"] == "SUPERVISOR" and item["office"] == viewer.get("team"):
            score += 100
            reasons.append({"label": "Signature needed", "detail": f"{money(item['waiting_amount_cents'])} payment is waiting"})
        elif viewer["role"] == "ADJUSTER":
            score += 22
            reasons.append({"label": "Waiting on signature", "detail": f"{money(item['waiting_amount_cents'])} payment is held"})
    if item["status"] == "decided":
        score += 45
        reasons.append({"label": "Decided", "detail": "Ready to pay or close"})
    if not item["covered"]:
        score += 28
        reasons.append({"label": "Not covered", "detail": item["coverageSummary"]})
    if item["needsReassignment"]:
        score += 35
        reasons.append({"label": "Needs reassignment", "detail": "Assigned to a former adjuster"})
    if not item["adjusterId"] and item["status"] == "new" and viewer["role"] != "ADJUSTER":
        score += 32
        reasons.append({"label": "Unassigned", "detail": "Waiting to be handed on"})
    if item["status"] == "new" and item["adjusterId"]:
        score += 15
        reasons.append({"label": "Not started", "detail": "Assigned but still New"})
    if item["reserveCents"]:
        score += min(30, item["reserveCents"] // 100000)
    if item["status"] == "open" and inactive > 14 and not item["overdue"]:
        score += min(inactive - 14, 20)
    if item["overLimit"]:
        score += 4
    if not reasons:
        reasons.append({"label": "In progress", "detail": f"Last activity {item['lastActivityDate']}"})
    return score, reasons


def map_claim_row(row: sqlite3.Row | dict, viewer: dict, as_of: str) -> dict:
    d = dict(row)
    cov = coverage_info(d)
    days_since = inactive_days(as_of, d["last_activity_date"])
    overdue = d["status"] != "closed" and days_since > 30
    age_days = inactive_days(as_of, d["reported_date"])
    adjuster_active = True if d.get("adjuster_active") is None else bool(d["adjuster_active"])
    needs_reassignment = bool(d.get("needs_reassignment")) or (d["status"] != "closed" and bool(d["adjuster_id"]) and not adjuster_active)
    item = {
        "id": d["id"],
        "status": d["status"],
        "statusLabel": STATUS_LABELS.get(d["status"], d["status"]),
        "policyId": d["policy_id"],
        "office": d["office"],
        "adjusterId": d["adjuster_id"],
        "adjusterName": d.get("adjuster_name"),
        "adjusterActive": adjuster_active,
        "loss": d["loss"],
        "lossLabel": LOSS_LABELS.get(d["loss"], d["loss"]),
        "lossDate": d["loss_date"],
        "reportedDate": d["reported_date"],
        "closedDate": d["closed_date"],
        "lastActivityDate": d["last_activity_date"],
        "inactiveDays": max(0, days_since),
        "ageDays": max(0, age_days),
        "overdue": overdue,
        "overdueDays": max(0, days_since - 30) if overdue else 0,
        "reserveCents": d["reserve_cents"],
        "estimateCents": d["estimate_cents"],
        "paidCents": d["paid_cents"],
        "grossPaidCents": d["gross_paid_cents"],
        "recoveredCents": d["recovered_cents"],
        "waiting_count": d["waiting_count"],
        "waiting_amount_cents": d["waiting_amount_cents"],
        "waiting_id": d["waiting_id"],
        "void_count": d["void_count"],
        "limitCents": d["limit_cents"],
        "deductibleCents": d["deductible_cents"],
        "premiumCents": d["premium_cents"],
        "product": d["product"],
        "productLabel": PRODUCT_LABELS.get(d["product"], d["product"]),
        "insured": d["insured"],
        "covers": d["covers"].split(),
        "policyStart": d["start_date"],
        "policyEnd": d["end_date"],
        "policyEndedBecause": d["ended_because"],
        "customerId": d["customer_id"],
        "householdId": d["household_id"],
        "customerName": d["customer_name"],
        "customerTown": d["customer_town"],
        "customerPhone": d["customer_phone"],
        "customerAddress": d["customer_address"],
        "customerEmail": d["customer_email"],
        "covered": cov["covered"],
        "coverage": cov,
        "coverageSummary": cov["summary"],
        "coveredReason": "; ".join(cov["reasons"]) if cov["reasons"] else cov["summary"],
        "overLimit": d["paid_cents"] > d["limit_cents"],
        "overLimitCents": max(0, d["paid_cents"] - d["limit_cents"]),
        "staleReserve": d["status"] == "closed" and d["reserve_cents"] > 0,
        "needsReassignment": needs_reassignment,
        "possibleDuplicate": bool(d.get("possible_duplicate")),
        "place": d["place"],
        "whatHappened": d["what_happened"],
        "version": d["version"],
    }
    score, reasons = priority_for(item, viewer)
    item["priorityScore"] = score
    item["priorityReasons"] = reasons
    return item


def rows_for_user(conn: sqlite3.Connection, viewer: dict, as_of: str | None = None) -> list[dict]:
    as_of = as_of or meta_get(conn, "as_of", AS_OF)
    sql = CLAIM_ROWS_SQL
    params: tuple = ()
    if viewer["role"] == "ADJUSTER":
        sql += " WHERE c.adjuster_id = ?"
        params = (viewer["login"],)
    elif viewer["role"] == "SUPERVISOR":
        sql += " WHERE c.office = ?"
        params = (viewer["team"],)
    sql += " ORDER BY c.id"
    return [map_claim_row(r, viewer, as_of) for r in conn.execute(sql, params).fetchall()]


def fetch_claim_item(conn: sqlite3.Connection, viewer: dict, claim_id: str) -> dict | None:
    as_of = meta_get(conn, "as_of", AS_OF)
    row = conn.execute(CLAIM_ROWS_SQL + " WHERE c.id = ?", (claim_id,)).fetchone()
    return map_claim_row(row, viewer, as_of) if row else None


def can_read(user: dict, item: dict) -> bool:
    role = user["role"]
    if role in ("INTAKE", "AUDITOR"):
        return True
    if role == "SUPERVISOR":
        return item["office"] == user.get("team")
    if role == "ADJUSTER":
        return item["adjusterId"] == user["login"]
    return False


def can_work(user: dict, item: dict) -> bool:
    role = user["role"]
    if role == "ADJUSTER":
        return item["adjusterId"] == user["login"]
    if role == "SUPERVISOR":
        return item["office"] == user.get("team")
    return False


def public_item(item: dict, user: dict) -> dict:
    out = dict(item)
    out.pop("waiting_count", None)
    out.pop("waiting_amount_cents", None)
    out.pop("waiting_id", None)
    if user["role"] == "INTAKE":
        out["paidCents"] = None
        out["grossPaidCents"] = None
        out["recoveredCents"] = None
        out["overLimit"] = None
        out["overLimitCents"] = None
        out["staleReserve"] = None
        out["waitingPayment"] = None
        out["priorityReasons"] = [r for r in out.get("priorityReasons", []) if r["label"] not in ("Signature needed", "Waiting on signature")]
    else:
        if item.get("waiting_count"):
            out["waitingPayment"] = {
                "id": item["waiting_id"],
                "amountCents": item["waiting_amount_cents"],
                "enteredBy": None,
            }
        else:
            out["waitingPayment"] = None
    return out


def contract_claim(item: dict, user: dict) -> dict:
    return {
        "id": item["id"],
        "status": item["status"],
        "policyId": item["policyId"],
        "lossDate": item["lossDate"],
        "adjusterId": item["adjusterId"],
        "reserveCents": item["reserveCents"],
        "paidCents": None if user["role"] == "INTAKE" else item["paidCents"],
        "covered": item["covered"],
        "version": item["version"],
    }


def compute_report(items: list[dict]) -> dict:
    open_items = [i for i in items if i["status"] != "closed"]
    return {
        "openClaims": len(open_items),
        "openReserveCents": sum(i["reserveCents"] for i in open_items),
        "paidCents": sum(i["paidCents"] for i in items),
        "overdueClaims": sum(1 for i in open_items if i["overdue"]),
    }


def report_for(conn: sqlite3.Connection, user: dict) -> dict:
    if user["role"] == "INTAKE":
        raise ApiError(403, "Intake does not have access to money reports.")
    return compute_report(rows_for_user(conn, user))


AGE_BUCKETS = [
    ("0-30", "0–30 days", 0, 30),
    ("31-60", "31–60 days", 31, 60),
    ("61-90", "61–90 days", 61, 90),
    ("91-180", "91–180 days", 91, 180),
    ("180+", "180+ days", 181, 10**9),
]


def age_bucket(age: int) -> str:
    for key, _label, lo, hi in AGE_BUCKETS:
        if lo <= age <= hi:
            return key
    return "180+"


def filter_claims(items: list[dict], params: dict, user: dict) -> list[dict]:
    def pget(key, default=""):
        vals = params.get(key)
        return vals[0] if vals else default

    def csvp(key):
        vals = []
        for v in params.get(key, []):
            vals.extend([x.strip() for x in v.split(",") if x.strip()])
        return vals

    def flag(key):
        return str(pget(key, "")).lower() in ("1", "true", "yes", "on")

    statuses = [s.lower() for s in csvp("status")]
    if flag("open") or flag("active"):
        items = [i for i in items if i["status"] != "closed"]
    elif statuses and "all" not in statuses:
        items = [i for i in items if i["status"] in statuses]
    if flag("overdue"):
        items = [i for i in items if i["overdue"]]
    offices = csvp("office")
    if offices:
        items = [i for i in items if i["office"] in offices]
    products = [x.upper() for x in csvp("product")]
    if products:
        items = [i for i in items if i["product"] in products]
    losses = [x.upper() for x in csvp("loss")]
    if losses:
        items = [i for i in items if i["loss"] in losses]
    if pget("covered") != "":
        want = str(pget("covered")).lower() in ("1", "true", "yes")
        items = [i for i in items if i["covered"] == want]
    if flag("hasPaid"):
        items = [i for i in items if i["paidCents"] > 0]
    if flag("hasWaiting") or flag("waiting"):
        items = [i for i in items if i["waiting_count"] > 0]
    if flag("needsReassignment") or flag("departed"):
        items = [i for i in items if i["needsReassignment"]]
    if flag("possibleDuplicate"):
        items = [i for i in items if i["possibleDuplicate"]]
    if flag("overLimit"):
        items = [i for i in items if i["overLimit"]]
    if flag("staleReserve"):
        items = [i for i in items if i["staleReserve"]]
    if pget("hasEstimate") != "":
        want = str(pget("hasEstimate")).lower() in ("1", "true", "yes")
        items = [i for i in items if (i["estimateCents"] is not None) == want]
    if flag("coveredConcern"):
        items = [i for i in items if not i["covered"] and i["status"] != "closed"]
    if flag("needsAction") or flag("attention"):
        items = [i for i in items if i["status"] != "closed" and (i["overdue"] or i["waiting_count"] or i["status"] == "decided" or i["needsReassignment"] or not i["covered"])]
    adjusters = csvp("adjuster")
    if adjusters:
        selected = set()
        include_unassigned = False
        include_me = False
        for a in adjusters:
            if a.lower() in ("none", "unassigned", "null", ""):
                include_unassigned = True
            elif a.lower() == "me":
                include_me = True
                selected.add(user["login"])
            elif a.lower() == "departed":
                pass
            else:
                selected.add(a)
        result = []
        for i in items:
            if i["adjusterId"] in selected:
                result.append(i)
            elif include_unassigned and not i["adjusterId"]:
                result.append(i)
        items = result
    if flag("assigned"):
        items = [i for i in items if i["adjusterId"]]
    ages = csvp("age")
    if ages:
        items = [i for i in items if age_bucket(i["ageDays"]) in ages]
    q = pget("q").strip()
    if q:
        qn = norm_text(q)
        tokens = [t for t in qn.split() if t]
        qd = digits(q)
        filtered = []
        for i in items:
            hay = norm_text(
                f"{i['id']} {i['customerName']} {i['customerId']} {i['householdId']} {i['policyId']} {i['productLabel']} "
                f"{i['lossLabel']} {i['loss']} {i['adjusterName'] or ''} {i['office']} {i['customerTown'] or ''} {i['statusLabel']} {i['insured']}"
            )
            ok = all(t in hay for t in tokens) if tokens else True
            if not ok and qd:
                if len(qd) >= 2 and (qd in digits(i["policyId"]) or qd in digits(i["customerId"]) or qd in digits(i["customerPhone"] or "")):
                    ok = True
            if ok:
                filtered.append(i)
        items = filtered
    sort_key = pget("sort", "reported")
    direction = pget("dir", "desc").lower()
    reverse = direction != "asc"

    def key_for(i):
        if sort_key == "claim":
            return i["id"]
        if sort_key == "status":
            return i["status"]
        if sort_key == "customer":
            return norm_text(i["customerName"])
        if sort_key == "policy":
            return i["policyId"]
        if sort_key == "product":
            return i["product"]
        if sort_key == "loss":
            return i["lossLabel"]
        if sort_key == "office":
            return i["office"]
        if sort_key == "adjuster":
            return norm_text(i["adjusterName"] or "")
        if sort_key == "loss_date":
            return i["lossDate"]
        if sort_key == "age":
            return i["ageDays"]
        if sort_key == "activity":
            return (i["lastActivityDate"], i["id"])
        if sort_key == "reserve":
            return (i["reserveCents"], i["id"])
        if sort_key == "paid":
            return (i["paidCents"], i["id"])
        if sort_key == "priority":
            return (i["priorityScore"], i["reserveCents"], i["id"])
        if sort_key == "covered":
            return (1 if i["covered"] else 0, i["id"])
        return (i["reportedDate"], i["id"])

    items.sort(key=key_for, reverse=reverse)
    return items


def list_summary(items: list[dict], user: dict) -> dict:
    open_items = [i for i in items if i["status"] != "closed"]
    out = {
        "count": len(items),
        "openClaims": len(open_items),
        "openReserveCents": sum(i["reserveCents"] for i in open_items),
        "overdueClaims": sum(1 for i in open_items if i["overdue"]),
        "waitingPayments": sum(i["waiting_count"] for i in items),
    }
    out["paidCents"] = None if user["role"] == "INTAKE" else sum(i["paidCents"] for i in items)
    return out


def get_payments(conn: sqlite3.Connection, claim_id: str, include_orphans=False) -> list[dict]:
    rows = conn.execute(
        """SELECT pay.*, e.name AS entered_by_name, s.name AS signed_by_name
           FROM payments pay
           LEFT JOIN people e ON e.login=pay.entered_by
           LEFT JOIN people s ON s.login=pay.signed_by
           WHERE pay.claim_id=? ORDER BY pay.date ASC, pay.created_seq ASC, pay.id ASC""",
        (claim_id,),
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        out.append({
            "id": d["id"],
            "claimId": d["claim_id"],
            "date": d["date"],
            "payee": d["payee"],
            "amountCents": d["amount_cents"],
            "status": d["status"],
            "statusLabel": PAYMENT_STATUS_LABELS.get(d["status"], d["status"]),
            "enteredBy": d["entered_by"],
            "enteredByName": d.get("entered_by_name"),
            "signedBy": d["signed_by"],
            "signedByName": d.get("signed_by_name"),
            "approvedAt": d["approved_at"],
            "legacy": d["idem_key"] is None,
            "kind": "recovery" if d["amount_cents"] < 0 else "payment",
            "orphan": bool(d["orphan"]),
            "_seq": d["created_seq"],
        })
    return out


def claim_detail(conn: sqlite3.Connection, user: dict, item: dict) -> dict:
    claim_id = item["id"]
    hide_money = user["role"] == "INTAKE"
    payments = [] if hide_money else get_payments(conn, claim_id)
    notes_rows = conn.execute(
        """SELECT n.*, p.name AS author_name, p.role AS author_role
           FROM notes n LEFT JOIN people p ON p.login=n.author_id
           WHERE n.claim_id=? ORDER BY n.written_at ASC, n.id ASC""",
        (claim_id,),
    ).fetchall()
    notes = [{
        "id": r["id"],
        "writtenAt": r["written_at"],
        "authorId": r["author_id"],
        "authorName": r["author_name"],
        "authorRole": r["author_role"],
        "body": r["body"],
        "source": r["source"],
    } for r in notes_rows]
    history = history_for(conn, claim_id, user)
    related = []
    rel_rows = conn.execute(
        CLAIM_ROWS_SQL + " WHERE c.policy_id=? AND c.loss_date=? AND c.loss=? AND c.id<>? ORDER BY c.id",
        (item["policyId"], item["lossDate"], item["loss"], claim_id),
    ).fetchall()
    for r in rel_rows:
        ri = map_claim_row(r, user, meta_get(conn, "as_of", AS_OF))
        related.append({"id": ri["id"], "status": ri["status"], "statusLabel": ri["statusLabel"], "reportedDate": ri["reportedDate"], "whatHappened": ri["whatHappened"], "adjusterName": ri["adjusterName"]})
    aliases = []
    alias_rows = conn.execute("SELECT * FROM customers WHERE canonical_id=? ORDER BY since, customer", (item["householdId"],)).fetchall()
    for a in alias_rows:
        aliases.append({"customerId": a["customer"], "name": a["name"], "rawName": a["raw_name"], "since": a["since"], "phone": a["phone"], "email": a["email"], "address": a["address"], "town": a["town"], "reason": a["alias_reason"]})
    assignable = []
    if user["role"] in ("INTAKE", "SUPERVISOR"):
        assignable = [public_person(p, reveal_limit=False) for p in conn.execute(
            "SELECT * FROM people WHERE active=1 AND role='ADJUSTER' AND team=? ORDER BY name", (item["office"],)
        ).fetchall()]
    limits = {
        "limitCents": item["limitCents"],
        "deductibleCents": item["deductibleCents"],
        "estimateCents": item["estimateCents"],
        "reserveCents": item["reserveCents"],
        "paidCents": None if hide_money else item["paidCents"],
        "grossPaidCents": None if hide_money else item["grossPaidCents"],
        "recoveredCents": None if hide_money else item["recoveredCents"],
        "waitingCents": None if hide_money else item["waiting_amount_cents"],
        "remainingLimitCents": None if hide_money else item["limitCents"] - item["paidCents"],
        "maxAdditionalPaymentCents": None if hide_money else max(0, item["limitCents"] - item["paidCents"]),
        "overLimit": None if hide_money else item["overLimit"],
        "overLimitCents": None if hide_money else item["overLimitCents"],
    }
    if not hide_money:
        gross = item["grossPaidCents"]
        est = item["estimateCents"]
        ded = item["deductibleCents"]
        suggested = None
        if est is not None:
            suggested = max(0, min(est - ded - gross, limits["maxAdditionalPaymentCents"]))
        limits["suggestedPaymentCents"] = suggested
    else:
        limits["suggestedPaymentCents"] = None
    can_edit = can_work(user, item)
    capabilities = {
        "readOnly": user["role"] == "AUDITOR",
        "hideMoney": hide_money,
        "canAssign": user["role"] == "INTAKE" or (user["role"] == "SUPERVISOR" and item["office"] == user.get("team")),
        "canPatchReserve": can_edit,
        "canPatchStatus": can_edit or (user["role"] == "INTAKE" and item["status"] in ("new", "open")),
        "intakeStatusOnly": ["new", "open"] if user["role"] == "INTAKE" else ["new", "open", "decided", "closed"],
        "canNote": user["role"] == "INTAKE" or can_edit,
        "canPay": can_edit and item["covered"] and item["status"] != "closed",
        "canApprove": False,
        "canRecover": can_edit,
        "canVoid": False,
    }
    if user["role"] == "SUPERVISOR" and user.get("team") == item["office"]:
        capabilities["canApprove"] = any(p["status"] == "waiting" and p["enteredBy"] != user["login"] for p in payments)
        capabilities["canVoid"] = any(p["status"] == "waiting" for p in payments)
    if user["role"] == "ADJUSTER" and item["adjusterId"] == user["login"]:
        capabilities["canVoid"] = any(p["status"] == "waiting" for p in payments)
    pay_block_reason = None
    if not item["covered"]:
        pay_block_reason = item["coveredReason"]
    elif item["status"] == "closed":
        pay_block_reason = "This claim is closed. Reopen it before recording a payment."
    elif not hide_money and item["paidCents"] >= item["limitCents"]:
        pay_block_reason = "The policy limit has been reached on this claim."
    return {
        "claim": public_item(item, user),
        "policy": {
            "id": item["policyId"],
            "office": item["office"],
            "product": item["product"],
            "productLabel": item["productLabel"],
            "insured": item["insured"],
            "covers": item["covers"],
            "coverLabels": [LOSS_LABELS.get(c, c) for c in item["covers"]],
            "limitCents": item["limitCents"],
            "deductibleCents": item["deductibleCents"],
            "premiumCents": item["premiumCents"],
            "startDate": item["policyStart"],
            "endDate": item["policyEnd"],
            "endedBecause": item["policyEndedBecause"],
            "activeOnLoss": item["coverage"]["policyActiveOnLoss"],
            "lossCovered": item["coverage"]["lossCovered"],
            "inForceNow": not item["policyEnd"] or item["policyEnd"] >= AS_OF,
        },
        "customer": {
            "id": item["customerId"],
            "householdId": item["householdId"],
            "name": item["customerName"],
            "town": item["customerTown"],
            "address": item["customerAddress"],
            "phone": item["customerPhone"],
            "email": item["customerEmail"],
            "aliases": aliases,
        },
        "coverage": item["coverage"],
        "limits": limits,
        "payments": payments,
        "notes": notes,
        "history": history,
        "relatedClaims": related,
        "assignablePeople": assignable,
        "capabilities": capabilities,
        "payBlockReason": pay_block_reason,
        "flags": {
            "needsReassignment": item["needsReassignment"],
            "possibleDuplicate": item["possibleDuplicate"],
            "staleReserve": item["staleReserve"],
            "overLimit": item["overLimit"],
            "notCovered": not item["covered"],
        },
    }


def customer_groups(conn: sqlite3.Connection) -> dict[str, dict]:
    customers = [dict(r) for r in conn.execute("SELECT * FROM customers ORDER BY since, customer").fetchall()]
    policies = [dict(r) for r in conn.execute("SELECT * FROM policies ORDER BY policy").fetchall()]
    claims = [dict(r) for r in conn.execute("SELECT id, policy_id, status, adjuster_id, office FROM claims").fetchall()]
    pol_by_customer = {}
    claims_by_policy = {}
    for c in claims:
        claims_by_policy.setdefault(c["policy_id"], []).append(c)
    for p in policies:
        d = dict(p)
        d["covered_codes"] = p["covers"].split()
        d["cover_labels"] = [LOSS_LABELS.get(x, x) for x in d["covered_codes"]]
        d["active_now"] = not p["end_date"] or p["end_date"] >= AS_OF
        d["claim_count"] = len(claims_by_policy.get(p["policy"], []))
        d["open_claim_count"] = sum(1 for c in claims_by_policy.get(p["policy"], []) if c["status"] != "closed")
        pol_by_customer.setdefault(p["customer_id"], []).append(d)
    groups: dict[str, dict] = {}
    for c in customers:
        cid = c["canonical_id"]
        if cid not in groups:
            groups[cid] = {
                "id": cid,
                "canonicalId": cid,
                "name": c["name"],
                "rawName": c["raw_name"],
                "nameNorm": c["name_norm"],
                "born": c["born"],
                "phone": c["phone"],
                "phoneNorm": c["phone_norm"],
                "email": c["email"],
                "address": c["address"],
                "town": c["town"],
                "since": c["since"],
                "aliases": [],
                "policies": [],
                "hasAliases": False,
            }
        g = groups[cid]
        g["aliases"].append({
            "customerId": c["customer"],
            "name": c["name"],
            "rawName": c["raw_name"],
            "phone": c["phone"],
            "phoneNorm": c["phone_norm"],
            "email": c["email"],
            "address": c["address"],
            "town": c["town"],
            "since": c["since"],
            "reason": c["alias_reason"],
        })
        g["policies"].extend(pol_by_customer.get(c["customer"], []))
        if c["customer"] != cid:
            g["hasAliases"] = True
            if not g.get("email") and c.get("email"):
                g["email"] = c["email"]
            if not g.get("phone") and c.get("phone"):
                g["phone"] = c["phone"]
            g.setdefault("otherEmails", [])
            if c.get("email") and c.get("email") != g.get("email") and c["email"] not in g["otherEmails"]:
                g["otherEmails"].append(c["email"])
    for g in groups.values():
        g["policies"].sort(key=lambda p: (p["start_date"], p["policy"]))
        g["aliasCount"] = len(g["aliases"]) - 1
        g["policyCount"] = len(g["policies"])
        g["activePolicyCount"] = sum(1 for p in g["policies"] if p["active_now"])
        g["claimCount"] = sum(p["claim_count"] for p in g["policies"])
        g["openClaimCount"] = sum(p["open_claim_count"] for p in g["policies"])
        g["offices"] = sorted({p["office"] for p in g["policies"]})
        g["searchText"] = norm_text(
            " ".join([g["name"], g["id"], g["town"] or "", g["address"] or "", g["email"] or ""] +
                     [a["name"] + " " + a["customerId"] + " " + (a["email"] or "") for a in g["aliases"]] +
                     [p["policy"] + " " + p["insured"] for p in g["policies"]])
        )
        g["phoneDigits"] = " ".join(a["phoneNorm"] for a in g["aliases"] if a.get("phoneNorm"))
    return groups


def scope_groups(groups: dict[str, dict], user: dict, own_claim_customers: set[str] | None = None) -> list[dict]:
    if user["role"] in ("INTAKE", "AUDITOR"):
        return list(groups.values())
    if user["role"] == "SUPERVISOR":
        team = user.get("team")
        return [g for g in groups.values() if team in g["offices"]]
    own = own_claim_customers or set()
    return [g for g in groups.values() if g["id"] in own]


def customer_matches(g: dict, q: str) -> bool:
    if not q.strip():
        return True
    tokens = norm_text(q).split()
    qd = digits(q)
    hay = g["searchText"]
    if all(t in hay for t in tokens):
        return True
    if qd:
        pd = digits(q)
        if len(pd) >= 2:
            if any(pd in digits(p["policy"]) for p in g["policies"]):
                return True
            if pd in g["phoneDigits"].replace(" ", ""):
                return True
    return bool(re.search(r"\b" + re.escape(q.strip().lower()) + r"\b", " ".join(a["phone"] or "" for a in g["aliases"]).lower()))


def matching_policy_for(g: dict, q: str) -> dict | None:
    qn = norm_text(q)
    qd = digits(q)
    for p in g["policies"]:
        if qd and len(qd) >= 2 and qd in digits(p["policy"]):
            return p
        if qn and qn in norm_text(p["policy"] + " " + p["insured"]):
            return p
    return None


def public_customer(g: dict, user: dict, q: str | None = None) -> dict:
    out = {
        "id": g["id"],
        "name": g["name"],
        "born": g["born"],
        "phone": g["phone"],
        "email": g["email"],
        "address": g["address"],
        "town": g["town"],
        "since": g["since"],
        "aliasCount": g["aliasCount"],
        "aliases": g["aliases"] if g["hasAliases"] else [],
        "policyCount": g["policyCount"],
        "activePolicyCount": g["activePolicyCount"],
        "claimCount": g["claimCount"],
        "openClaimCount": g["openClaimCount"],
        "offices": g["offices"],
        "policies": [
            {
                "id": p["policy"],
                "product": p["product"],
                "productLabel": PRODUCT_LABELS.get(p["product"], p["product"]),
                "insured": p["insured"],
                "office": p["office"],
                "startDate": p["start_date"],
                "endDate": p["end_date"],
                "endedBecause": p["ended_because"],
                "activeNow": p["active_now"],
                "limitCents": p["limit_cents"],
                "deductibleCents": p["deductible_cents"],
                "premiumCents": p["premium_cents"],
                "covers": p["covered_codes"],
                "coverLabels": p["cover_labels"],
                "claimCount": p["claim_count"],
                "openClaimCount": p["open_claim_count"],
            }
            for p in g["policies"]
        ],
    }
    if q:
        mp = matching_policy_for(g, q)
        if mp:
            out["matchedPolicy"] = mp["policy"]
    if user["role"] == "INTAKE":
        out["hasAliases"] = g["hasAliases"]
    return out


def search_everything(conn: sqlite3.Connection, user: dict, q: str, limit: int = 8) -> dict:
    items = rows_for_user(conn, user)
    groups = customer_groups(conn)
    own_customers = {i["householdId"] for i in items} if user["role"] == "ADJUSTER" else None
    scoped_groups = scope_groups(groups, user, own_customers)
    q = (q or "").strip()
    if not q:
        return {"customers": [], "policies": [], "claims": []}
    matched_customers = []
    for g in scoped_groups:
        if customer_matches(g, q):
            matched_customers.append(public_customer(g, user, q))
    matched_customers.sort(key=lambda c: (0 if digits(q) and digits(q) in digits(c.get("matchedPolicy", "")) else 1, -c["openClaimCount"], norm_text(c["name"])))
    matched_policies = []
    qn = norm_text(q)
    qd = digits(q)
    seen_pol = set()
    for g in scoped_groups:
        for p in g["policies"]:
            if p["policy"] in seen_pol:
                continue
            pd = digits(p["policy"])
            hay = norm_text(p["policy"] + " " + p["insured"] + " " + g["name"] + " " + p["product"])
            ok = (all(t in hay for t in qn.split()) if qn else False) or (bool(qd) and len(qd) >= 2 and qd in pd)
            if ok:
                seen_pol.add(p["policy"])
                matched_policies.append(public_customer(g, user) | {"matchedPolicy": p["policy"]})
    matched_claims = filter_claims(items, {"q": [q], "sort": ["priority"], "dir": ["desc"]}, user)
    matched_claims = matched_claims[:limit]
    return {
        "customers": matched_customers[:limit],
        "policies": matched_policies[:limit],
        "claims": [public_item(c, user) for c in matched_claims],
    }


def customer_detail(conn: sqlite3.Connection, user: dict, requested_id: str) -> dict:
    groups = customer_groups(conn)
    row = conn.execute("SELECT customer, canonical_id FROM customers WHERE customer=?", (requested_id,)).fetchone()
    if not row:
        raise ApiError(404, "Customer not found.")
    g = groups[row["canonical_id"]]
    if user["role"] == "SUPERVISOR" and user.get("team") not in g["offices"]:
        raise ApiError(403, "That customer belongs to another office's book.")
    all_items = rows_for_user(conn, user)
    policy_ids = {p["policy"] for p in g["policies"]}
    claims = [i for i in all_items if i["policyId"] in policy_ids]
    if user["role"] == "ADJUSTER" and not claims:
        raise ApiError(403, "That customer is not on one of your claims.")
    claims.sort(key=lambda i: (i["reportedDate"], i["id"]), reverse=True)
    data = public_customer(g, user)
    data["claims"] = [public_item(c, user) for c in claims]
    data["totalReserveCents"] = sum(c["reserveCents"] for c in claims if c["status"] != "closed")
    data["totalPaidCents"] = None if user["role"] == "INTAKE" else sum(c["paidCents"] for c in claims)
    data["otherEmails"] = [a["email"] for a in g["aliases"] if a.get("email") and a["email"] != g.get("email")]
    data["otherPhones"] = sorted({a["phone"] for a in g["aliases"] if a.get("phone") and a["phone"] != g.get("phone")})
    return data


def report_payload(conn: sqlite3.Connection, user: dict) -> dict:
    items = rows_for_user(conn, user)
    base = compute_report(items)
    open_items = [i for i in items if i["status"] != "closed"]
    by_age = []
    for key, label, lo, hi in AGE_BUCKETS:
        bucket_items = [i for i in open_items if age_bucket(i["ageDays"]) == key]
        by_age.append({
            "key": key, "label": label,
            "count": len(bucket_items),
            "reserveCents": sum(i["reserveCents"] for i in bucket_items),
            "paidCents": sum(i["paidCents"] for i in bucket_items),
        })
    by_status = []
    for st in ["new", "open", "decided", "closed"]:
        sub = [i for i in items if i["status"] == st]
        by_status.append({
            "key": st, "label": STATUS_LABELS[st], "count": len(sub),
            "reserveCents": sum(i["reserveCents"] for i in sub),
            "paidCents": sum(i["paidCents"] for i in sub),
        })
    by_product = []
    if user["role"] == "ADJUSTER":
        policy_ids = {i["policyId"] for i in items}
        premium_rows = conn.execute(
            f"SELECT product, COALESCE(SUM(premium_cents),0) AS premium_cents, COUNT(*) AS n FROM policies WHERE policy IN ({','.join('?' * len(policy_ids)) if policy_ids else 'NULL'}) GROUP BY product",
            tuple(policy_ids),
        ).fetchall() if policy_ids else []
        premium_basis = "Policies behind your claims"
    else:
        if user["role"] == "SUPERVISOR":
            premium_rows = conn.execute(
                "SELECT product, COALESCE(SUM(premium_cents),0) AS premium_cents, COUNT(*) AS n FROM policies WHERE office=? AND (end_date IS NULL OR end_date>=?) GROUP BY product",
                (user.get("team"), AS_OF),
            ).fetchall()
            premium_basis = f"{user.get('team')} policies in force on {AS_OF}"
        else:
            premium_rows = conn.execute(
                "SELECT product, COALESCE(SUM(premium_cents),0) AS premium_cents, COUNT(*) AS n FROM policies WHERE (end_date IS NULL OR end_date>=?) GROUP BY product",
                (AS_OF,),
            ).fetchall()
            premium_basis = f"All policies in force on {AS_OF}"
    prem = {r["product"]: (r["premium_cents"], r["n"]) for r in premium_rows}
    for prod in PRODUCTS:
        sub = [i for i in items if i["product"] == prod]
        sub_open = [i for i in sub if i["status"] != "closed"]
        paid = sum(i["paidCents"] for i in sub)
        reserve = sum(i["reserveCents"] for i in sub_open)
        premium_cents, policy_count = prem.get(prod, (0, 0))
        by_product.append({
            "product": prod, "label": PRODUCT_LABELS[prod],
            "premiumCents": premium_cents, "policyCount": policy_count,
            "paidCents": paid, "openReserveCents": reserve, "incurredCents": paid + reserve,
            "claimCount": len(sub), "openClaims": len(sub_open),
            "lossRatio": (paid / premium_cents) if premium_cents else None,
            "incurredRatio": ((paid + reserve) / premium_cents) if premium_cents else None,
        })
    premium_total = sum(p["premiumCents"] for p in by_product)
    by_office = []
    offices = sorted({i["office"] for i in items}) if user["role"] == "AUDITOR" else [user.get("team")] if user["role"] == "SUPERVISOR" else []
    for off in offices:
        sub = [i for i in items if i["office"] == off]
        r = compute_report(sub)
        r["office"] = off
        by_office.append(r)
    approvals = approvals_for(conn, user, items)
    return {
        "base": base,
        "asOf": AS_OF,
        "businessDate": meta_get(conn, "business_date", BUSINESS_DATE),
        "byAge": by_age,
        "byStatus": by_status,
        "byProduct": by_product,
        "premiumBasis": premium_basis,
        "premiumTotalCents": premium_total,
        "paidTotalCents": base["paidCents"],
        "openReserveTotalCents": base["openReserveCents"],
        "byOffice": by_office,
        "approvals": approvals,
    }


def approvals_for(conn: sqlite3.Connection, user: dict, items: list[dict] | None = None) -> list[dict]:
    if user["role"] == "INTAKE":
        return []
    items = items if items is not None else rows_for_user(conn, user)
    by_id = {i["id"]: i for i in items}
    rows = conn.execute(
        """SELECT pay.*, e.name AS entered_by_name, c.office, c.adjuster_id, c.policy_id
           FROM payments pay JOIN claims c ON c.id=pay.claim_id
           LEFT JOIN people e ON e.login=pay.entered_by
           WHERE pay.status='waiting' AND pay.orphan=0
           ORDER BY pay.date DESC, pay.id DESC, pay.amount_cents DESC"""
    ).fetchall()
    out = []
    for r in rows:
        item = by_id.get(r["claim_id"])
        if not item:
            continue
        if user["role"] == "SUPERVISOR" and r["office"] != user.get("team"):
            continue
        if user["role"] == "ADJUSTER" and r["adjuster_id"] != user["login"]:
            continue
        can_approve = False
        reason = None
        if user["role"] == "ADJUSTER":
            reason = "A supervisor must sign this payment."
        elif user["role"] == "AUDITOR":
            reason = "Auditors cannot approve payments."
        elif r["entered_by"] == user["login"]:
            reason = "You entered this payment; another supervisor must sign it."
        elif user["pays_up_to_cents"] is not None and r["amount_cents"] > user["pays_up_to_cents"]:
            reason = "This payment is above your signing limit."
        else:
            can_approve = True
        out.append({
            "id": r["id"],
            "claimId": r["claim_id"],
            "claimStatus": item["status"],
            "claimOffice": item["office"],
            "customerName": item["customerName"],
            "policyId": item["policyId"],
            "product": item["product"],
            "lossLabel": item["lossLabel"],
            "date": r["date"],
            "payee": r["payee"],
            "amountCents": r["amount_cents"],
            "enteredBy": r["entered_by"],
            "enteredByName": r["entered_by_name"],
            "canApprove": can_approve,
            "reason": reason,
            "overdue": item["overdue"],
            "reserveCents": item["reserveCents"],
            "paidCents": item["paidCents"],
            "version": item["version"],
            "covered": item["covered"],
        })
    return out


def dashboard_payload(conn: sqlite3.Connection, user: dict) -> dict:
    as_of = meta_get(conn, "as_of", AS_OF)
    items = rows_for_user(conn, user)
    business_date = meta_get(conn, "business_date", BUSINESS_DATE)
    open_items = [i for i in items if i["status"] != "closed"]
    result: dict = {
        "role": user["role"],
        "asOf": as_of,
        "businessDate": business_date,
        "user": public_person(user, True),
    }
    if user["role"] == "INTAKE":
        new_unassigned = sorted([i for i in open_items if i["status"] == "new" and not i["adjusterId"]], key=lambda i: (i["reportedDate"], i["id"]))
        ready_to_hand = sorted([i for i in open_items if i["status"] == "new" and i["adjusterId"]], key=lambda i: (i["reportedDate"], i["id"]))
        coverage_concerns = sorted([i for i in open_items if not i["covered"]], key=lambda i: (i["reportedDate"], i["id"]), reverse=True)
        start = sorted(open_items, key=lambda i: (i["priorityScore"], i["reserveCents"], i["id"]), reverse=True)[:3]
        counts = {
            "newUnassigned": len(new_unassigned),
            "readyToHand": len(ready_to_hand),
            "openClaims": len(open_items),
            "coverageConcerns": len(coverage_concerns),
            "overdueClaims": sum(1 for i in open_items if i["overdue"]),
        }
        result.update({
            "report": None,
            "startHere": [public_item(i, user) for i in start],
            "queues": {
                "newUnassigned": [public_item(i, user) for i in new_unassigned[:20]],
                "readyToHand": [public_item(i, user) for i in ready_to_hand[:12]],
                "coverageConcerns": [public_item(i, user) for i in coverage_concerns[:8]],
            },
            "counts": counts,
            "approvals": [],
        })
        return result
    report = compute_report(items)
    start = sorted(open_items, key=lambda i: (i["priorityScore"], i["reserveCents"], i["id"]), reverse=True)[:3]
    approvals = approvals_for(conn, user, items)
    decided = sorted([i for i in open_items if i["status"] == "decided"], key=lambda i: (i["priorityScore"], i["reserveCents"], i["id"]), reverse=True)
    reassign = sorted([i for i in open_items if i["needsReassignment"]], key=lambda i: (i["reportedDate"], i["id"]))
    unassigned = sorted([i for i in open_items if not i["adjusterId"]], key=lambda i: (i["reportedDate"], i["id"]))
    uncovered = sorted([i for i in open_items if not i["covered"]], key=lambda i: (i["reportedDate"], i["id"]))
    over_limit = [i for i in open_items if i["overLimit"]]
    stale_reserve = [i for i in items if i["staleReserve"]]
    team = []
    if user["role"] in ("SUPERVISOR", "AUDITOR"):
        if user["role"] == "SUPERVISOR":
            people_rows = conn.execute("SELECT * FROM people WHERE role IN ('ADJUSTER','SUPERVISOR') AND team=? ORDER BY role, name", (user.get("team"),)).fetchall()
        else:
            people_rows = conn.execute("SELECT * FROM people WHERE role IN ('ADJUSTER','SUPERVISOR') ORDER BY team, role, name").fetchall()
        for p in people_rows:
            login = p["login"]
            if p["role"] == "SUPERVISOR":
                sub = [i for i in items if i["office"] == p["team"]]
            else:
                sub = [i for i in items if i["adjusterId"] == login]
            if not p["active"] and not sub:
                continue
            sub_open = [i for i in sub if i["status"] != "closed"]
            team.append({
                "login": login, "name": p["name"], "role": p["role"], "team": p["team"], "active": bool(p["active"]),
                "left": p["left"], "paysUpToCents": p["pays_up_to_cents"],
                "openClaims": len(sub_open),
                "overdueClaims": sum(1 for i in sub_open if i["overdue"]),
                "decidedClaims": sum(1 for i in sub_open if i["status"] == "decided"),
                "reserveCents": sum(i["reserveCents"] for i in sub_open),
                "paidCents": sum(i["paidCents"] for i in sub),
                "waitingPayments": sum(i["waiting_count"] for i in sub_open),
                "needsReassignment": sum(1 for i in sub_open if i["needsReassignment"]),
            })
    result.update({
        "report": report,
        "startHere": [public_item(i, user) for i in start],
        "queues": {
            "decided": [public_item(i, user) for i in decided[:10]],
            "decidedCount": len(decided),
            "needsReassignment": [public_item(i, user) for i in reassign[:25]],
            "needsReassignmentCount": len(reassign),
            "unassigned": [public_item(i, user) for i in unassigned[:15]],
            "unassignedCount": len(unassigned),
            "uncoveredCount": len(uncovered),
            "uncovered": [public_item(i, user) for i in uncovered[:10]],
            "overLimitCount": len(over_limit),
            "overLimit": [public_item(i, user) for i in over_limit[:10]],
            "staleReserveCount": len(stale_reserve),
            "waitingCount": len(approvals),
        },
        "counts": {
            "openClaims": report["openClaims"],
            "overdueClaims": report["overdueClaims"],
            "decidedClaims": len(decided),
            "waitingApprovals": len(approvals),
            "needsReassignment": len(reassign),
            "unassigned": len(unassigned),
            "coverageConcerns": len(uncovered),
            "overLimit": len(over_limit),
        },
        "approvals": approvals,
        "team": team,
    })
    return result


def parse_iso_date(value) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ApiError(422, "Enter a valid date as YYYY-MM-DD.")
    try:
        return dt.date.fromisoformat(value).isoformat()
    except ValueError:
        raise ApiError(422, "Enter a valid calendar date as YYYY-MM-DD.")


def validate_adjuster(conn: sqlite3.Connection, login, office: str):
    if login is None or login == "":
        return None
    if not isinstance(login, str):
        raise ApiError(422, "Choose an adjuster from the list.")
    p = fetch_person(conn, login.strip())
    if not p:
        raise ApiError(422, "That person does not exist.")
    if not p["active"]:
        raise ApiError(422, f"{p['name']} has left Harbor & Pine and cannot take claims. Choose an active adjuster.")
    if p["role"] != "ADJUSTER":
        raise ApiError(422, f"{p['name']} is not an adjuster. Claims are assigned to adjusters in the claim's office.")
    if p["team"] != office:
        raise ApiError(422, f"{p['name']} works in {p['team']}, not {office}. Claims stay with their office's team.")
    return p["login"]


def patch_claim(store: Store, user: dict, claim_id: str, body: dict) -> dict:
    if user["role"] == "AUDITOR":
        raise ApiError(403, "Auditors can read everything but change nothing.")
    if not isinstance(body, dict):
        raise ApiError(422, "Send a JSON object with version and the fields to change.")
    with write_tx(store) as conn:
        item = fetch_claim_item(conn, user, claim_id)
        if not item:
            raise ApiError(404, "Claim not found.")
        if user["role"] == "INTAKE":
            pass
        elif not can_work(user, item):
            raise ApiError(403, "That claim is not yours to change.")
        if "version" not in body or not isinstance(body.get("version"), int) or isinstance(body.get("version"), bool):
            raise ApiError(422, "version is required and must be the number you last read.")
        if body["version"] != item["version"]:
            raise ApiError(409, "Someone else changed this claim since you opened it. Reload it and try again.", currentVersion=item["version"])
        fields = [k for k in ("reserveCents", "adjusterId", "status") if k in body]
        if user["role"] == "INTAKE":
            if "reserveCents" in body:
                raise ApiError(403, "Intake does not set or change reserves.")
            if "status" in body and body["status"] not in ("new", "open"):
                raise ApiError(403, "Intake can open a claim and hand it on, not decide or close it.")
            if "adjusterId" not in body and "status" not in body:
                if fields:
                    raise ApiError(403, "Intake cannot make that change.")
        if user["role"] == "ADJUSTER" and "adjusterId" in body:
            target = body.get("adjusterId")
            if target != item["adjusterId"]:
                raise ApiError(403, "Adjusters work their own claims. A supervisor or intake can move a claim.")
        changes: list[tuple[str, object, object]] = []
        new_reserve = item["reserveCents"]
        new_adjuster = item["adjusterId"]
        new_status = item["status"]
        if "reserveCents" in body:
            val = body["reserveCents"]
            if not isinstance(val, int) or isinstance(val, bool):
                raise ApiError(422, "Reserve must be a whole number of cents.")
            if val < 0:
                raise ApiError(422, "Reserve cannot be negative.")
            if val != item["reserveCents"]:
                changes.append(("reserveCents", item["reserveCents"], val))
            new_reserve = val
        if "adjusterId" in body:
            target = validate_adjuster(conn, body["adjusterId"], item["office"])
            if target != item["adjusterId"]:
                changes.append(("adjusterId", item["adjusterId"], target))
            new_adjuster = target
        if "status" in body:
            val = body["status"]
            if not isinstance(val, str) or val not in ("new", "open", "decided", "closed"):
                raise ApiError(422, "Status must be one of new, open, decided or closed.")
            if val != item["status"]:
                if val == "closed":
                    waiting = conn.execute("SELECT COUNT(*) AS n FROM payments WHERE claim_id=? AND status='waiting' AND orphan=0", (claim_id,)).fetchone()["n"]
                    if waiting:
                        raise ApiError(422, "This claim has a payment waiting for a second signature. It cannot close until that payment is approved.")
                changes.append(("status", item["status"], val))
            new_status = val
        if not changes:
            return contract_claim(item, user)
        at = next_clock(conn)
        closed_date = item["closedDate"]
        if new_status == "closed" and item["status"] != "closed":
            closed_date = business_date(conn)
        elif new_status != "closed":
            closed_date = None
        needs_reassign = item["needsReassignment"]
        if "adjusterId" in body and new_adjuster != item["adjusterId"]:
            target_row = fetch_person(conn, new_adjuster) if new_adjuster else None
            needs_reassign = 0
        conn.execute(
            "UPDATE claims SET reserve_cents=?, adjuster_id=?, status=?, closed_date=?, needs_reassignment=?, updated_at=?, version=version+1 WHERE id=? AND version=?",
            (new_reserve, new_adjuster, new_status, closed_date, 1 if needs_reassign else 0, at, claim_id, item["version"]),
        )
        for field, old, new in changes:
            log_audit(conn, claim_id, at, user["login"], field, old, new)
        updated = fetch_claim_item(conn, user, claim_id)
        return contract_claim(updated, user)


def create_claim(store: Store, user: dict, body: dict) -> dict:
    if user["role"] not in ("INTAKE", "SUPERVISOR"):
        raise ApiError(403, "Only intake and supervisors can open a new claim.")
    if not isinstance(body, dict):
        raise ApiError(422, "Send the claim details as JSON.")
    policy_id = str(body.get("policyId") or "").strip()
    loss = str(body.get("loss") or "").strip().upper()
    place = str(body.get("place") or "").strip()
    what = str(body.get("whatHappened") or "").strip()
    if not policy_id:
        raise ApiError(422, "Choose the policy this loss is reported under.")
    if loss not in LOSS_LABELS:
        raise ApiError(422, "Choose a valid kind of loss.")
    if not place:
        raise ApiError(422, "Add where the loss happened.")
    if not what:
        raise ApiError(422, "Write down what happened, in the customer's words if you can.")
    if len(what) > 4000 or len(place) > 300:
        raise ApiError(422, "That entry is too long. Keep the place under 300 and the story under 4,000 characters.")
    with write_tx(store) as conn:
        policy = conn.execute("SELECT * FROM policies WHERE policy=?", (policy_id,)).fetchone()
        if not policy:
            raise ApiError(422, "That policy number is not in the book.")
        if user["role"] == "SUPERVISOR" and policy["office"] != user.get("team"):
            raise ApiError(403, "You can only open claims for your own office's policies.")
        bdate = business_date(conn)
        loss_date = parse_iso_date(body.get("lossDate"))
        reported_date = parse_iso_date(body.get("reportedDate") or bdate)
        if reported_date < loss_date:
            raise ApiError(422, "The claim cannot be reported before the loss happened.")
        if loss_date > bdate or reported_date > bdate:
            raise ApiError(422, f"Dates cannot be in the future. Today is {bdate}.")
        adjuster_id = validate_adjuster(conn, body.get("adjusterId"), policy["office"]) if body.get("adjusterId") else None
        at = next_clock(conn)
        seq = int(meta_get(conn, "next_claim_num", "624"))
        meta_set(conn, "next_claim_num", str(seq + 1))
        claim_id = f"26-{seq:04d}"
        conn.execute(
            """INSERT INTO claims(id,policy_id,office,status,adjuster_id,loss,loss_date,reported_date,closed_date,place,what_happened,estimate_cents,reserve_cents,version,last_activity_date,source_unit,needs_reassignment,possible_duplicate,created_at,updated_at)
               VALUES(?,?,?,'new',?,?,?,?,NULL,?,?,NULL,0,1,?,'PORTAL',0,0,?,?)""",
            (claim_id, policy_id, policy["office"], adjuster_id, loss, loss_date, reported_date, place, what, reported_date, at, at),
        )
        log_audit(conn, claim_id, at, user["login"], "claim", None, "created")
        if adjuster_id:
            log_audit(conn, claim_id, at, user["login"], "adjusterId", None, adjuster_id)
        item = fetch_claim_item(conn, user, claim_id)
        out = contract_claim(item, user)
        out["id"] = claim_id
        return out


def next_payment_id(conn: sqlite3.Connection) -> tuple[str, int]:
    seq = int(meta_get(conn, "next_payment_seq", "31351"))
    meta_set(conn, "next_payment_seq", str(seq + 1))
    return f"P{seq:05d}", seq


def create_payment(store: Store, user: dict, claim_id: str, body: dict, recovery: bool = False) -> dict:
    if user["role"] not in ("ADJUSTER", "SUPERVISOR"):
        if user["role"] == "INTAKE":
            raise ApiError(403, "Intake never records or sees payments.")
        raise ApiError(403, "Auditors cannot record payments.")
    if not isinstance(body, dict):
        raise ApiError(422, "Send the payment as JSON.")
    amount = body.get("amountCents")
    payee = str(body.get("payee") or "").strip()
    key = body.get("key")
    if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
        raise ApiError(422, "Payment amount must be a positive whole number of cents.")
    if amount > 9_000_000_000_00:
        raise ApiError(422, "That payment amount is too large.")
    if not payee:
        raise ApiError(422, "Add who the payment is going to.")
    if len(payee) > 200:
        raise ApiError(422, "Keep the payee name under 200 characters.")
    if not isinstance(key, str) or not key.strip() or len(key) > 200:
        raise ApiError(422, "A non-empty payment key is required so a retry cannot pay twice.")
    key = key.strip()
    payee = payee.strip()
    signed_amount = -amount if recovery else amount
    action_name = "recovery" if recovery else "payment"
    with write_tx(store) as conn:
        item = fetch_claim_item(conn, user, claim_id)
        if not item:
            raise ApiError(404, "Claim not found.")
        if not can_work(user, item):
            raise ApiError(403, "You can only record payments on your own claims.")
        existing = conn.execute("SELECT * FROM payments WHERE idem_key=?", (key,)).fetchone()
        if existing:
            same = (existing["claim_id"] == claim_id and existing["amount_cents"] == signed_amount and existing["payee"] == payee)
            if not same:
                raise ApiError(422, "That payment key was already used for a different payment. Use a new key for a new payment.")
            return {"id": existing["id"], "status": existing["status"]}
        if recovery:
            pass
        else:
            if item["status"] == "closed":
                raise ApiError(422, "This claim is closed. Reopen it before recording a payment.")
            if not item["covered"]:
                raise ApiError(422, f"This claim is not covered: {item['coveredReason']} No payment can be issued.")
            available = item["limitCents"] - item["paidCents"]
            if amount > available:
                if available <= 0:
                    raise ApiError(422, f"The policy limit of {money(item['limitCents'])} has already been reached on this claim. No further payment can be issued.")
                raise ApiError(422, f"This payment would take the claim past its policy limit. The limit is {money(item['limitCents'])} and {money(available)} is still available.")
        bdate = business_date(conn)
        at = next_clock(conn)
        pid, seq = next_payment_id(conn)
        if recovery:
            status = "paid"
            source_status = "PORTAL_RECOVERY"
        else:
            limit = user.get("pays_up_to_cents")
            needs_signature = limit is None or amount > limit
            status = "waiting" if needs_signature else "paid"
            source_status = "PORTAL"
        conn.execute(
            """INSERT INTO payments(id,claim_id,date,payee,amount_cents,status,entered_by,signed_by,approved_at,idem_key,source_status,source_unit,orphan,created_seq,note)
               VALUES(?,?,?,?,?,?,?,NULL,?,?,?, 'CENTS',0,?,NULL)""",
            (pid, claim_id, bdate, payee, signed_amount, status, user["login"], at if status == "paid" else None, key, source_status, seq),
        )
        old_paid = item["paidCents"]
        new_paid = old_paid + (signed_amount if status == "paid" else 0)
        new_last = max(item["lastActivityDate"], bdate)
        conn.execute("UPDATE claims SET last_activity_date=?, updated_at=? WHERE id=?", (new_last, at, claim_id))
        if recovery:
            log_audit(conn, claim_id, at, user["login"], "recoveredCents", item["recoveredCents"], item["recoveredCents"] + signed_amount)
            log_audit(conn, claim_id, at, user["login"], "payment", None, f"{pid} · recovery from {payee} · {money(amount)}")
        else:
            state_text = "waiting for signature" if status == "waiting" else "paid"
            log_audit(conn, claim_id, at, user["login"], "payment", None, f"{pid} · {payee} · {money(amount)} · {state_text}")
            if status == "paid":
                log_audit(conn, claim_id, at, user["login"], "paidCents", old_paid, new_paid)
        return {"id": pid, "status": status}


def approve_payment(store: Store, user: dict, payment_id: str) -> dict:
    if user["role"] != "SUPERVISOR":
        if user["role"] == "AUDITOR":
            raise ApiError(403, "Auditors cannot approve payments.")
        if user["role"] == "INTAKE":
            raise ApiError(403, "Intake never sees or signs payments.")
        raise ApiError(403, "Only a supervisor can give a second signature.")
    with write_tx(store) as conn:
        pay = conn.execute("SELECT * FROM payments WHERE id=? AND orphan=0", (payment_id,)).fetchone()
        if not pay:
            raise ApiError(404, "Payment not found.")
        item = fetch_claim_item(conn, user, pay["claim_id"])
        if not item:
            raise ApiError(404, "The claim for this payment was not found.")
        if item["office"] != user.get("team"):
            raise ApiError(403, "That payment belongs to another office's team.")
        if pay["entered_by"] == user["login"]:
            raise ApiError(422, "You cannot sign for your own payment. Another supervisor must approve it.")
        if pay["status"] != "waiting":
            raise ApiError(422, "This payment is not waiting for a second signature.")
        if pay["amount_cents"] <= 0:
            raise ApiError(422, "Only an outgoing payment waiting for signature can be approved.")
        if not item["covered"]:
            raise ApiError(422, f"This claim is not covered: {item['coveredReason']} The payment cannot be approved.")
        limit = user.get("pays_up_to_cents")
        if limit is None or pay["amount_cents"] > limit:
            raise ApiError(422, f"This payment is above your signing limit of {money(limit)}.")
        available = item["limitCents"] - item["paidCents"]
        if pay["amount_cents"] > available:
            raise ApiError(422, f"Approving this payment would take the claim past its policy limit. Only {money(max(0, available))} is still available.")
        bdate = business_date(conn)
        at = next_clock(conn)
        conn.execute("UPDATE payments SET status='paid', signed_by=?, approved_at=? WHERE id=? AND status='waiting'", (user["login"], at, payment_id))
        old_paid = item["paidCents"]
        new_paid = old_paid + pay["amount_cents"]
        new_last = max(item["lastActivityDate"], bdate)
        conn.execute("UPDATE claims SET last_activity_date=?, updated_at=? WHERE id=?", (new_last, at, pay["claim_id"]))
        log_audit(conn, pay["claim_id"], at, user["login"], "payment", f"{payment_id} · waiting for signature", f"{payment_id} · {pay['payee']} · {money(pay['amount_cents'])} · paid")
        log_audit(conn, pay["claim_id"], at, user["login"], "paidCents", old_paid, new_paid)
        return {"id": payment_id, "status": "paid"}


def void_payment(store: Store, user: dict, payment_id: str) -> dict:
    if user["role"] not in ("ADJUSTER", "SUPERVISOR"):
        raise ApiError(403, "You cannot void payments.")
    with write_tx(store) as conn:
        pay = conn.execute("SELECT * FROM payments WHERE id=? AND orphan=0", (payment_id,)).fetchone()
        if not pay:
            raise ApiError(404, "Payment not found.")
        item = fetch_claim_item(conn, user, pay["claim_id"])
        if not item:
            raise ApiError(404, "Claim not found.")
        if not can_work(user, item):
            raise ApiError(403, "You can only void payments on your own claims.")
        if pay["status"] != "waiting":
            raise ApiError(422, "Only a payment waiting for a second signature can be voided.")
        at = next_clock(conn)
        conn.execute("UPDATE payments SET status='void' WHERE id=? AND status='waiting'", (payment_id,))
        log_audit(conn, pay["claim_id"], at, user["login"], "payment", f"{payment_id} · waiting for signature", f"{payment_id} · void")
        return {"id": payment_id, "status": "void"}


def add_note(store: Store, user: dict, claim_id: str, body: dict) -> dict:
    if user["role"] == "AUDITOR":
        raise ApiError(403, "Auditors can read notes but cannot write them.")
    text = str((body or {}).get("body") or "").strip()
    if not text:
        raise ApiError(422, "Write a note before saving.")
    if len(text) > 4000:
        raise ApiError(422, "Keep notes under 4,000 characters.")
    with write_tx(store) as conn:
        item = fetch_claim_item(conn, user, claim_id)
        if not item:
            raise ApiError(404, "Claim not found.")
        if user["role"] == "INTAKE":
            allowed = True
        else:
            allowed = can_work(user, item)
        if not allowed:
            raise ApiError(403, "You can only add notes to claims you can work.")
        bdate = business_date(conn)
        at = next_clock(conn)
        cur = conn.execute("INSERT INTO notes(claim_id,written_at,author_id,body,source) VALUES(?,?,?,?,'portal')", (claim_id, at, user["login"], text))
        nid = cur.lastrowid
        new_last = max(item["lastActivityDate"], bdate)
        conn.execute("UPDATE claims SET last_activity_date=?, updated_at=? WHERE id=?", (new_last, at, claim_id))
        log_audit(conn, claim_id, at, user["login"], "note", None, text if len(text) <= 500 else text[:497] + "...")
        return {"id": nid, "writtenAt": at, "authorId": user["login"], "body": text}


def data_health_payload(conn: sqlite3.Connection, user: dict) -> dict:
    rows = conn.execute("SELECT * FROM data_notes ORDER BY id").fetchall()
    admin = user["role"] in ("SUPERVISOR", "AUDITOR")
    notes = []
    for r in rows:
        if not admin and r["key"] in ADMIN_ONLY_DATA_KEYS:
            continue
        d = dict(r)
        notes.append({
            "key": d["key"], "severity": d["severity"], "category": d["category"], "title": d["title"],
            "detail": d["detail"], "resolution": d["resolution"], "count": d["count"],
            "amountCents": d["amount_cents"] if admin else None,
        })
    orphans = []
    if admin:
        for p in conn.execute("SELECT * FROM payments WHERE orphan=1 ORDER BY id").fetchall():
            orphans.append({"id": p["id"], "claimId": p["claim_id"], "date": p["date"], "payee": p["payee"], "amountCents": p["amount_cents"], "enteredBy": p["entered_by"]})
    return {"notes": notes, "unmatchedPayments": orphans, "showAdmin": admin, "asOf": meta_get(conn, "as_of", AS_OF)}


EXPORT_COLUMNS = [
    ("claim", "Claim"), ("status", "Status"), ("covered", "Covered"), ("customer", "Customer"),
    ("policy", "Policy"), ("product", "Product"), ("loss", "Loss"), ("loss_date", "Loss date"),
    ("reported_date", "Reported"), ("closed_date", "Closed"), ("activity", "Last activity"),
    ("office", "Office"), ("adjuster", "Adjuster"), ("reserve", "Reserve"), ("paid", "Paid (net)"),
    ("waiting", "Waiting payment"), ("overdue", "Overdue"),
]
EXPORT_COLUMN_MAP = dict(EXPORT_COLUMNS)
INTAKE_FORBIDDEN_EXPORT = {"reserve", "paid", "waiting"}


def export_cell(item: dict, key: str, user: dict) -> str:
    if key == "claim":
        return item["id"]
    if key == "status":
        return item["statusLabel"]
    if key == "covered":
        return "Yes" if item["covered"] else "No"
    if key == "customer":
        return item["customerName"]
    if key == "policy":
        return item["policyId"]
    if key == "product":
        return item["productLabel"]
    if key == "loss":
        return item["lossLabel"]
    if key == "loss_date":
        return item["lossDate"]
    if key == "reported_date":
        return item["reportedDate"]
    if key == "closed_date":
        return item["closedDate"] or ""
    if key == "activity":
        return item["lastActivityDate"]
    if key == "office":
        return item["office"]
    if key == "adjuster":
        return item["adjusterName"] or "Unassigned"
    if key == "overdue":
        return "Yes" if item["overdue"] else "No"
    if key == "reserve":
        return money(item["reserveCents"])
    if key == "paid":
        return money(item["paidCents"]) if user["role"] != "INTAKE" else ""
    if key == "waiting":
        return money(item["waiting_amount_cents"]) if item["waiting_count"] and user["role"] != "INTAKE" else ""
    return ""


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "HarborPineClaims/1.0"

    def log_message(self, fmt, *args):
        if os.environ.get("HP_ACCESS_LOG"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def do_GET(self):
        self.dispatch("GET")

    def do_HEAD(self):
        self.dispatch("HEAD")

    def do_POST(self):
        self.dispatch("POST")

    def do_PATCH(self):
        self.dispatch("PATCH")

    def do_DELETE(self):
        self.dispatch("DELETE")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Allow", "GET, HEAD, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def send_json(self, status: int, obj, extra_headers: list[tuple[str, str]] | None = None):
        body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra_headers or []):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        if length > 4 * 1024 * 1024:
            raise ApiError(413, "That request is too large.")
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            raise ApiError(422, "The request body was not valid JSON.")

    def cookie_token(self) -> str | None:
        header = self.headers.get("Cookie") or ""
        for part in header.split(";"):
            if "=" in part:
                k, v = part.split("=", 1)
                if k.strip() == "hp_session":
                    return v.strip()
        return None

    def set_session_cookie(self, token: str):
        self.send_header("Set-Cookie", f"hp_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800")

    def clear_session_cookie(self):
        self.send_header("Set-Cookie", "hp_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")

    def get_session(self):
        token = self.cookie_token()
        if not token:
            return None
        with SESSIONS_LOCK:
            return SESSIONS.get(token)

    def authenticate(self):
        token = self.cookie_token()
        if not token:
            return None
        with SESSIONS_LOCK:
            sess = SESSIONS.get(token)
        if not sess:
            return None
        conn = sess["store"].connect()
        p = fetch_person(conn, sess["user_id"])
        if not p or not p["active"]:
            conn.close()
            return None
        return conn, dict(p), sess["store"], token, sess

    def dispatch(self, method: str):
        parsed = urllib.parse.urlsplit(self.path)
        path = urllib.parse.unquote(parsed.path)
        params = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
        try:
            if path.startswith("/api/"):
                self.handle_api(method, path, params)
            elif method in ("GET", "HEAD"):
                self.serve_static(path)
            else:
                self.send_json(405, {"error": "Method not allowed."})
        except ApiError as e:
            payload = {"error": e.message}
            payload.update(e.extra)
            try:
                self.send_json(e.status, payload)
            except (BrokenPipeError, ConnectionResetError):
                pass
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            traceback.print_exc()
            try:
                self.send_json(500, {"error": "Something went wrong on the server. Nothing was saved."})
            except Exception:
                pass

    def handle_api(self, method: str, path: str, params: dict):
        if path == "/api/ping" and method == "GET":
            return self.send_json(200, {"ok": True, "name": "Harbor & Pine Claims Desk"})
        if path == "/api/signin-options" and method == "GET":
            with closing(MAIN_STORE.connect()) as conn:
                people = [public_person(p, True) for p in conn.execute("SELECT * FROM people WHERE active=1 ORDER BY CASE role WHEN 'ADJUSTER' THEN 2 WHEN 'SUPERVISOR' THEN 1 WHEN 'INTAKE' THEN 0 ELSE 3 END, team, name").fetchall()]
            return self.send_json(200, {"people": people})
        if path == "/api/session" and method == "POST":
            return self.session_post(False)
        if path == "/api/film/session" and method == "POST":
            return self.session_post(True)
        if path == "/api/session" and method == "DELETE":
            token = self.cookie_token()
            with SESSIONS_LOCK:
                sess = SESSIONS.pop(token, None)
            body = json.dumps({"ok": True}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Set-Cookie", "hp_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return

        if path == "/api/me" and method == "GET":
            probe = self.authenticate()
            if not probe:
                return self.send_json(200, {"user": None, "authenticated": False})
            pconn, puser, pstore, ptoken, psess = probe
            try:
                return self.send_json(200, {"user": public_person(puser, True), "businessDate": meta_get(pconn, "business_date", BUSINESS_DATE), "asOf": meta_get(pconn, "as_of", AS_OF), "film": bool(psess.get("film")), "authenticated": True})
            finally:
                pconn.close()

        auth = self.authenticate()
        if not auth:
            raise ApiError(401, "Sign in to continue.")
        conn, user, store, token, sess = auth
        try:
            self.route_authed(method, path, params, conn, user, store, token, sess)
        finally:
            conn.close()

    def session_post(self, film: bool):
        body = self.read_json()
        if not isinstance(body, dict):
            raise ApiError(401, "Choose a person to sign in.")
        uid = body.get("userId") or body.get("login") or body.get("id")
        if not isinstance(uid, str) or not uid.strip():
            raise ApiError(401, "Choose a person to sign in.")
        uid = uid.strip()
        if film:
            existing = self.get_session()
            reuse = bool(existing and existing.get("film") and not body.get("fresh"))
            if reuse:
                store = existing["store"]
                sconn = store.connect()
            else:
                old_tok = self.cookie_token()
                if old_tok:
                    with SESSIONS_LOCK:
                        old = SESSIONS.get(old_tok)
                        if old and old.get("film"):
                            SESSIONS.pop(old_tok, None)
                store = new_film_store()
                sconn = store.connect()
            try:
                p = fetch_person(sconn, uid)
            finally:
                sconn.close()
            if not p:
                p2 = None
                with closing(MAIN_STORE.connect()) as mc:
                    p2 = fetch_person(mc, uid)
                if not p2:
                    raise ApiError(401, "No such person. Pick someone from the list.")
                raise ApiError(403, f"{p2['name']} left Harbor & Pine on {p2['left']} and can no longer sign in.")
            if not p["active"]:
                raise ApiError(403, f"{p['name']} left Harbor & Pine on {p['left']} and can no longer sign in.")
            with SESSIONS_LOCK:
                if reuse:
                    tok = self.cookie_token()
                    SESSIONS[tok] = {"user_id": p["login"], "store": store, "film": True}
                else:
                    tok = secrets.token_hex(24)
                    SESSIONS[tok] = {"user_id": p["login"], "store": store, "film": True}
            extra = []
            payload = json.dumps({"user": public_person(p, True), "film": True}, ensure_ascii=False, separators=(",", ":")).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.set_session_cookie(tok)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(payload)
            return
        with closing(MAIN_STORE.connect()) as conn:
            p = fetch_person(conn, uid)
            if not p:
                raise ApiError(401, "No such person. Pick someone from the list.")
            if not p["active"]:
                raise ApiError(403, f"{p['name']} left Harbor & Pine on {p['left']} and can no longer sign in.")
            tok = secrets.token_hex(24)
            with SESSIONS_LOCK:
                SESSIONS[tok] = {"user_id": p["login"], "store": MAIN_STORE, "film": False}
            payload = json.dumps({"user": public_person(p, True)}, ensure_ascii=False, separators=(",", ":")).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.set_session_cookie(tok)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(payload)

    def meta_payload(self, conn, user):
        role = user["role"]
        reveal_all = role in ("SUPERVISOR", "AUDITOR")
        people = []
        for p in conn.execute("SELECT * FROM people WHERE active=1 ORDER BY CASE role WHEN 'ADJUSTER' THEN 2 WHEN 'SUPERVISOR' THEN 1 WHEN 'INTAKE' THEN 0 ELSE 3 END, team, name").fetchall():
            reveal = reveal_all or p["login"] == user["login"]
            people.append(public_person(p, reveal))
        return {
            "user": public_person(user, True),
            "businessDate": meta_get(conn, "business_date", BUSINESS_DATE),
            "asOf": meta_get(conn, "as_of", AS_OF),
            "codes": CODES,
            "products": PRODUCTS,
            "productLabels": PRODUCT_LABELS,
            "losses": LOSS_LABELS,
            "statuses": STATUS_LABELS,
            "paymentStatuses": PAYMENT_STATUS_LABELS,
            "people": people,
            "offices": ["North Shore", "South Shore", "Harbor"],
            "ageBuckets": [{"key": k, "label": l} for k, l, _lo, _hi in AGE_BUCKETS],
            "seedCounts": {
                "claims": int(meta_get(conn, "seed_claims", "0")),
                "customers": int(meta_get(conn, "seed_customers", "0")),
                "policies": int(meta_get(conn, "seed_policies", "0")),
                "payments": int(meta_get(conn, "seed_payments", "0")),
                "notes": int(meta_get(conn, "seed_notes", "0")),
            },
        }

    def route_authed(self, method: str, path: str, params: dict, conn, user: dict, store: Store, token: str, sess: dict):
        if path == "/api/me" and method == "GET":
            return self.send_json(200, {"user": public_person(user, True), "businessDate": meta_get(conn, "business_date", BUSINESS_DATE), "asOf": meta_get(conn, "as_of", AS_OF), "film": bool(sess.get("film"))})
        if path == "/api/meta" and method == "GET":
            return self.send_json(200, self.meta_payload(conn, user))
        if path == "/api/dashboard" and method == "GET":
            return self.send_json(200, dashboard_payload(conn, user))
        if path == "/api/report" and method == "GET":
            return self.send_json(200, report_for(conn, user))
        if path == "/api/reports/overview" and method == "GET":
            if user["role"] == "INTAKE":
                raise ApiError(403, "Intake does not have access to money reports.")
            return self.send_json(200, report_payload(conn, user))
        if path == "/api/approvals" and method == "GET":
            if user["role"] == "INTAKE":
                raise ApiError(403, "Intake does not have access to payments.")
            return self.send_json(200, {"items": approvals_for(conn, user)})
        if path == "/api/claims" and method == "GET":
            items = rows_for_user(conn, user)
            filtered = filter_claims(items, params, user)
            summary = list_summary(filtered, user)
            total = len(filtered)
            offset = 0
            limit = total
            if "offset" in params:
                try:
                    offset = max(0, int(params["offset"][0]))
                except Exception:
                    offset = 0
            if "limit" in params:
                try:
                    limit = max(0, min(50000, int(params["limit"][0])))
                except Exception:
                    limit = total
            page = filtered[offset: offset + limit]
            return self.send_json(200, {
                "items": [public_item(i, user) for i in page],
                "total": total,
                "offset": offset,
                "limit": limit,
                "summary": summary,
                "role": user["role"],
                "asOf": meta_get(conn, "as_of", AS_OF),
            })
        if path == "/api/claims" and method == "POST":
            body = self.read_json()
            return self.send_json(201, create_claim(store, user, body))
        if path == "/api/claims/export" and method == "GET":
            return self.export_claims(params, conn, user)
        if path == "/api/claims/export.csv" and method == "GET":
            return self.export_claims(params, conn, user)
        if path == "/api/search" and method == "GET":
            q = params.get("q", [""])[0]
            return self.send_json(200, search_everything(conn, user, q, limit=8))
        if path == "/api/customers" and method == "GET":
            q = params.get("q", [""])[0]
            items = rows_for_user(conn, user)
            groups = customer_groups(conn)
            own_customers = {i["householdId"] for i in items} if user["role"] == "ADJUSTER" else None
            groups_list = scope_groups(groups, user, own_customers)
            matched = [g for g in groups_list if customer_matches(g, q)] if q.strip() else groups_list
            matched.sort(key=lambda g: (0 if g["openClaimCount"] else 1, norm_text(g["name"]), g["id"]))
            total = len(matched)
            limit = int(params.get("limit", ["50"])[0]) if params.get("limit") else 50
            offset = int(params.get("offset", ["0"])[0]) if params.get("offset") else 0
            return self.send_json(200, {"items": [public_customer(g, user, q) for g in matched[offset:offset + max(0, limit)]], "total": total, "aliasesHidden": sum(g["aliasCount"] for g in groups_list)})
        if path == "/api/data-health" and method == "GET":
            return self.send_json(200, data_health_payload(conn, user))
        if path == "/api/views" and method == "GET":
            rows = conn.execute("SELECT * FROM saved_views WHERE user_id=? ORDER BY name", (user["login"],)).fetchall()
            return self.send_json(200, {"items": [{"id": r["id"], "name": r["name"], "query": json.loads(r["query_json"]), "createdAt": r["created_at"]} for r in rows]})
        if path == "/api/views" and method == "POST":
            if user["role"] == "AUDITOR":
                raise ApiError(403, "Auditors can read everything but change nothing.")
            body = self.read_json()
            name = str((body or {}).get("name") or "").strip()
            query = (body or {}).get("query")
            if not name or len(name) > 60:
                raise ApiError(422, "Give this view a name (up to 60 characters).")
            if isinstance(query, str):
                try:
                    query = json.loads(query)
                except Exception:
                    raise ApiError(422, "The view filters were not valid.")
            if not isinstance(query, dict):
                raise ApiError(422, "The view filters must be an object.")
            with write_tx(store) as wconn:
                wconn.execute(
                    "INSERT INTO saved_views(user_id,name,query_json,created_at) VALUES(?,?,?,?) ON CONFLICT(user_id,name) DO UPDATE SET query_json=excluded.query_json, created_at=excluded.created_at",
                    (user["login"], name, json.dumps(query, ensure_ascii=False, separators=(",", ":")), business_date(wconn) + "T08:00:00"),
                )
                row = wconn.execute("SELECT * FROM saved_views WHERE user_id=? AND name=?", (user["login"], name)).fetchone()
            return self.send_json(200, {"id": row["id"], "name": row["name"], "query": json.loads(row["query_json"]), "createdAt": row["created_at"]})
        m = re.fullmatch(r"/api/views/([^/]+)", path)
        if m and method == "DELETE":
            if user["role"] == "AUDITOR":
                raise ApiError(403, "Auditors can read everything but change nothing.")
            try:
                vid = int(m.group(1))
            except Exception:
                raise ApiError(404, "View not found.")
            with write_tx(store) as wconn:
                row = wconn.execute("SELECT * FROM saved_views WHERE id=?", (vid,)).fetchone()
                if not row or row["user_id"] != user["login"]:
                    raise ApiError(404, "View not found.")
                wconn.execute("DELETE FROM saved_views WHERE id=?", (vid,))
            return self.send_json(200, {"ok": True})
        m = re.fullmatch(r"/api/customers/([^/]+)", path)
        if m and method == "GET":
            return self.send_json(200, customer_detail(conn, user, m.group(1)))
        m = re.fullmatch(r"/api/claims/([^/]+)/detail", path)
        if m and method == "GET":
            item = fetch_claim_item(conn, user, m.group(1))
            if not item:
                raise ApiError(404, "Claim not found.")
            if not can_read(user, item):
                raise ApiError(403, "That claim belongs to someone else's desk.")
            return self.send_json(200, claim_detail(conn, user, item))
        m = re.fullmatch(r"/api/claims/([^/]+)/history", path)
        if m and method == "GET":
            item = fetch_claim_item(conn, user, m.group(1))
            if not item:
                raise ApiError(404, "Claim not found.")
            if not can_read(user, item):
                raise ApiError(403, "That claim belongs to someone else's desk.")
            return self.send_json(200, contract_history(history_for(conn, item["id"], user)))
        m = re.fullmatch(r"/api/claims/([^/]+)/payments", path)
        if m and method == "GET":
            if user["role"] == "INTAKE":
                raise ApiError(403, "Intake never sees payments.")
            item = fetch_claim_item(conn, user, m.group(1))
            if not item:
                raise ApiError(404, "Claim not found.")
            if not can_read(user, item):
                raise ApiError(403, "That claim belongs to someone else's desk.")
            return self.send_json(200, {"items": get_payments(conn, item["id"])})
        if m and method == "POST":
            body = self.read_json()
            return self.send_json(201, create_payment(store, user, m.group(1), body, recovery=False))
        m = re.fullmatch(r"/api/claims/([^/]+)/recoveries", path)
        if m and method == "POST":
            body = self.read_json()
            return self.send_json(201, create_payment(store, user, m.group(1), body, recovery=True))
        m = re.fullmatch(r"/api/claims/([^/]+)/notes", path)
        if m and method == "POST":
            body = self.read_json()
            return self.send_json(201, add_note(store, user, m.group(1), body if isinstance(body, dict) else {}))
        m = re.fullmatch(r"/api/payments/([^/]+)/approve", path)
        if m and method == "POST":
            return self.send_json(200, approve_payment(store, user, m.group(1)))
        m = re.fullmatch(r"/api/payments/([^/]+)/void", path)
        if m and method == "POST":
            return self.send_json(200, void_payment(store, user, m.group(1)))
        m = re.fullmatch(r"/api/claims/([^/]+)", path)
        if m:
            claim_id = m.group(1)
            if method == "GET":
                item = fetch_claim_item(conn, user, claim_id)
                if not item:
                    raise ApiError(404, "Claim not found.")
                if not can_read(user, item):
                    raise ApiError(403, "That claim belongs to someone else's desk.")
                return self.send_json(200, contract_claim(item, user))
            if method == "PATCH":
                body = self.read_json()
                res = patch_claim(store, user, claim_id, body)
                return self.send_json(200, res)
        raise ApiError(404, "That API endpoint does not exist.")

    def export_claims(self, params: dict, conn, user: dict):
        cols_raw = params.get("cols", [""])[0]
        if cols_raw.strip():
            cols = [c.strip() for c in cols_raw.split(",") if c.strip()]
        else:
            cols = [k for k, _ in EXPORT_COLUMNS if not (user["role"] == "INTAKE" and k in INTAKE_FORBIDDEN_EXPORT)]
        for c in cols:
            if c not in EXPORT_COLUMN_MAP:
                raise ApiError(422, f"Unknown export column: {c}")
            if user["role"] == "INTAKE" and c in INTAKE_FORBIDDEN_EXPORT:
                raise ApiError(403, "Intake exports cannot include payment or reserve columns.")
        items = rows_for_user(conn, user)
        filtered = filter_claims(items, params, user)
        out = io.StringIO(newline="")
        writer = csv.writer(out, lineterminator="\r\n")
        writer.writerow([EXPORT_COLUMN_MAP[c] for c in cols])
        for it in filtered:
            writer.writerow([export_cell(it, c, user) for c in cols])
        data = ("\ufeff" + out.getvalue()).encode("utf-8")
        bdate = meta_get(conn, "business_date", BUSINESS_DATE)
        headers = [
            ("Content-Type", "text/csv; charset=utf-8"),
            ("Content-Disposition", f'attachment; filename="harbor-pine-claims-{bdate}.csv"'),
            ("Content-Length", str(len(data))),
            ("Cache-Control", "no-store"),
        ]
        self.send_response(200)
        for k, v in headers:
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def serve_static(self, path: str):
        if path in ("/", ""):
            rel = "index.html"
        else:
            rel = path.lstrip("/")
        if rel == "favicon.ico":
            rel = "favicon.svg"
        if rel.startswith("api/"):
            raise ApiError(404, "Not found.")
        base = WEB_DIR.resolve()
        target = (WEB_DIR / rel).resolve()
        try:
            target.relative_to(base)
        except ValueError:
            raise ApiError(404, "Not found.")
        if not target.is_file():
            raise ApiError(404, "Not found.")
        ext = target.suffix.lower()
        mime = {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript; charset=utf-8",
            ".mjs": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".svg": "image/svg+xml",
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".webp": "image/webp",
            ".ico": "image/x-icon",
            ".mp3": "audio/mpeg",
            ".ogg": "audio/ogg",
            ".wav": "audio/wav",
            ".woff2": "font/woff2",
            ".woff": "font/woff",
            ".txt": "text/plain; charset=utf-8",
        }.get(ext, "application/octet-stream")
        size = target.stat().st_size
        range_header = self.headers.get("Range")
        start, end = 0, size - 1
        status = 200
        if range_header:
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header.strip())
            if m:
                s_raw, e_raw = m.groups()
                if s_raw == "" and e_raw:
                    length = int(e_raw)
                    start = max(0, size - length)
                    end = size - 1
                else:
                    start = int(s_raw) if s_raw else 0
                    end = int(e_raw) if e_raw else size - 1
                if start >= size or end < start:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                end = min(end, size - 1)
                status = 206
        length = end - start + 1 if size else 0
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if self.command == "HEAD":
            return
        try:
            with open(target, "rb") as fh:
                fh.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = fh.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass


def main():
    parser = argparse.ArgumentParser(description="Harbor & Pine Claims Desk")
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    reset_main_database()
    cleanup_film_stores()
    try:
        server = ThreadingHTTPServer((args.host, args.port), Handler)
        server.daemon_threads = True
        server.allow_reuse_address = True
    except OSError as e:
        print(f"Could not listen on {args.host}:{args.port}: {e}", file=sys.stderr)
        sys.exit(1)

    def stop(signum, frame):
        threading.Thread(target=server.shutdown, daemon=True).start()
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    print(f"Harbor & Pine Claims Desk listening on http://{args.host}:{args.port}/", flush=True)
    try:
        server.serve_forever(poll_interval=0.25)
    finally:
        server.server_close()
        cleanup_film_stores()

if __name__ == "__main__":
    main()
