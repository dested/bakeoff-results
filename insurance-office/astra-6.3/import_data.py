"""Create an immutable starting point for live and demonstration workspaces."""

import csv
import datetime as dt
import json
import sqlite3
from decimal import Decimal
from pathlib import Path


def rows(name):
    with open("seed/" + name + ".csv", newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def date(value):
    if not value:
        return None
    if "/" in value:
        return dt.datetime.strptime(value, "%m/%d/%Y").date().isoformat()
    return dt.date.fromisoformat(value).isoformat()


def cents(value, unit="USD"):
    if value == "":
        return None
    exact = Decimal(value) * {"USD": 100, "CENTS": 1}[unit]
    assert exact == int(exact)
    return int(exact)


schema = """
pragma foreign_keys=on;
create table customers(id text primary key, name text, born integer, phone text, email text, address text, town text, since text);
create table policies(id text primary key, customerId text references customers, office text, product text, insured text, covers text,
    limitCents integer, deductibleCents integer, premiumCents integer, start text, end text, endedBecause text);
create table claims(id text primary key, policyId text references policies, office text, status text, adjusterId text,
    loss text, lossDate text, reported text, closed text, place text, story text, estimateCents integer, reserveCents integer,
    version integer default 1, nextStep text default '', due text);
create table payments(id text primary key, claimId text references claims, date text, payee text, amountCents integer, status text,
    enteredBy text, signedBy text, key text, unique(claimId,key));
create table suspense as select * from payments where 0;
create table notes(id integer primary key, claimId text references claims, at text, userId text, note text);
create table history(id integer primary key, claimId text references claims, at text, userId text, field text, before text, after text);
create table archive(id integer primary key, claimId text references claims, at text, userId text, field text, before text, after text);
create index archive_idx on archive(claimId,at);
create trigger archive_lock before update on archive begin select raise(abort, 'Immutable archive'); end;
create trigger archive_keep before delete on archive begin select raise(abort, 'Immutable archive'); end;
create trigger history_lock before update on history begin select raise(abort, 'Immutable history'); end;
create trigger history_keep before delete on history begin select raise(abort, 'Immutable history'); end;
create index notes_idx on notes(claimId,at);
create index history_idx on history(claimId,id);
create index scope_idx on claims(office,adjusterId);
create index loss_idx on claims(policyId,lossDate,loss);
create view files as select c.*, p.customerId, p.product, p.limitCents, p.deductibleCents, a.name, a.town,
    exists(select 1 from claims other where other.policyId=c.policyId and other.lossDate=c.lossDate
           and other.loss=c.loss and other.id<>c.id) as possibleDuplicate,
    (p.start <= c.lossDate and (p.end is null or c.lossDate <= p.end)
        and instr(' '||p.covers||' ', ' '||c.loss||' ')>0) as covered,
    coalesce((select sum(amountCents) from payments where claimId=c.id and status='paid'),0) as paidCents,
    coalesce((select sum(amountCents) from payments where claimId=c.id and status='paid' and amountCents>0),0) as issuedCents,
    coalesce((select sum(amountCents) from payments where claimId=c.id and status='waiting'),0) as waitingCents,
    max(c.reported,coalesce((select max(substr(at,1,10)) from notes where claimId=c.id),''),
        coalesce((select max(date) from payments where claimId=c.id),'')) as lastActivity
    from claims c join policies p on c.policyId=p.id join customers a on p.customerId=a.id;
"""


def create(target):
    db = sqlite3.connect(target)
    db.executescript(schema)
    for r in rows("customers"):
        db.execute("insert into customers values (?,?,?,?,?,?,?,?)", tuple(r.values()))
    for r in rows("policies"):
        db.execute(
            "insert into policies values (?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                r["policy"],
                r["customer"],
                r["office"],
                r["product"],
                r["insured"],
                r["covers"],
                cents(r["limit_usd"]),
                cents(r["deductible_usd"]),
                cents(r["premium_usd"]),
                date(r["start"]),
                date(r["end"]),
                r["ended_because"],
            ),
        )
    for r in rows("claims"):
        db.execute(
            'insert into claims values (?,?,?,?,?,?,?,?,?,?,?,?,?,1,"",null)',
            (
                r["claim"],
                r["policy"],
                r["office"],
                r["status"].lower(),
                r["adjuster"] or None,
                r["loss"],
                date(r["loss_date"]),
                date(r["reported"]),
                date(r["closed"]),
                r["place"],
                r["what_happened"],
                cents(r["estimate"], r["unit"]),
                cents(r["reserve"], r["unit"]),
            ),
        )
    for r in rows("notes"):
        db.execute(
            "insert into notes values (null,?,?,?,?)", (r["claim"], r["written"], r["by"], r["note"])
        )
    for r in rows("payments"):
        table = (
            "payments"
            if db.execute("select 1 from claims where id=?", (r["claim"],)).fetchone()
            else "suspense"
        )
        db.execute(
            "insert into " + table + " values (?,?,?,?,?,?,?,?,null)",
            (
                r["payment"],
                r["claim"],
                date(r["date"]),
                r["payee"],
                cents(r["amount"], r["unit"]),
                {"ISSUED": "paid", "HELD": "waiting", "VOID": "void"}[r["status"]],
                r["entered_by"],
                r["signed_by"] or None,
            ),
        )
    # Freeze the ledger at import. A later signature must not change this historical view.
    for row in db.execute(
        "select id,claimId,date,payee,amountCents,status,enteredBy,signedBy from payments"
    ):
        pid, cid, at, payee, amount, status, uid, signed = row
        snapshot = dict(id=pid, payee=payee, amountCents=amount, status=status, signedBy=signed)
        db.execute(
            "insert into archive values(null,?,?,?,'legacyPayment',null,?)",
            (cid, at, uid, json.dumps(snapshot)),
        )
    for cid, at, uid, note in db.execute("select claimId,at,userId,note from notes"):
        db.execute(
            "insert into archive values(null,?,?,?,'legacyNote',null,?)",
            (cid, at, uid, json.dumps(note)),
        )
    db.commit()
    for t in ("customers", "policies", "claims", "notes", "payments", "suspense"):
        print(t, db.execute("select count(*) from " + t).fetchone()[0])
    db.close()


if __name__ == "__main__":
    Path("dist").mkdir(exist_ok=True)
    target = Path("dist/start.db")
    target.unlink(missing_ok=True)
    create(target)
