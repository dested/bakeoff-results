import argparse
import json
import re
import secrets
import sqlite3
import threading
import time
import traceback
from datetime import date, datetime, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

TODAY = "2026-12-01"
people = {p["login"]: p for p in json.loads(Path("seed/people.json").read_text())}
codes = json.loads(Path("seed/codes.json").read_text())
sessions = {}
films = {}
lock = threading.Lock()


def database(name):
    db = sqlite3.connect(name, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("pragma foreign_keys=on")
    return db


def clone(name):
    db = database(name)
    source = sqlite3.connect("dist/start.db")
    source.backup(db)
    source.close()
    return db


class Problem(Exception):
    def __init__(self, msg, status=422):
        super().__init__(msg)
        self.status = status


def allow(ok, msg="You don't have permission to do that."):
    if not ok:
        raise Problem(msg, 403)


def require(ok, msg):
    if not ok:
        raise Problem(msg)


def money(value, minimum=0):
    require(
        type(value) is int and minimum <= value <= 10**12,
        "Enter a positive whole number of cents." if minimum else "Enter zero or more whole cents.",
    )
    return value


def string(value, name, maximum=5000):
    require(
        isinstance(value, str) and value.strip() and "\0" not in value and len(value) <= maximum,
        f"Enter {name} (up to {maximum} characters).",
    )
    return value.strip()


def day(value):
    try:
        if date.fromisoformat(value).isoformat() != value:
            raise ValueError
        return value
    except (TypeError, ValueError):
        raise Problem("Enter a valid date in YYYY-MM-DD format.")


def writable_fields(data, fields):
    if data.keys() - set(fields):
        raise Problem("This request contains a field that cannot be changed.")


def details(payment):
    return {k: payment[k] for k in ("id", "status")}


def person(uid):
    return people.get(uid) if isinstance(uid, str) else None


def active(p):
    return p and not (p["left"] and p["left"] < TODAY) and p["started"] <= TODAY


def assignee(uid, office):
    p = person(uid)
    require(
        active(p) and p["role"] == "ADJUSTER" and p["team"] == office,
        "Choose an active adjuster in " + office + ".",
    )
    return uid


class Work:
    def __init__(self, db, user, film):
        self.db = db
        self.user = user
        self.uid = user["login"]
        self.role = user["role"]
        self.intake = self.role == "INTAKE"
        self.supervisor = self.role == "SUPERVISOR"
        self.editor = self.role in ("ADJUSTER", "SUPERVISOR")
        self.office = user["team"]
        if self.supervisor:
            self.where, self.args = "office=?", (self.office,)
        elif self.role == "ADJUSTER":
            self.where, self.args = "adjusterId=?", (self.uid,)
        else:
            self.where, self.args = "1", ()
        self.stamp = (
            (TODAY + "T14:00:%02dZ" % min(59, int(time.monotonic() - film)))
            if film
            else datetime.now(timezone.utc).isoformat(timespec="milliseconds")
        )

    def all(self, sql, *args):
        return [dict(row) for row in self.db.execute(sql, args)]

    def one(self, sql, *args):
        row = self.db.execute(sql, args).fetchone()
        if row is None:
            raise Problem("That record could not be found.", 404)
        return dict(row)

    def claim(self, cid):
        c = self.one("select * from files where id=?", cid)
        if self.supervisor:
            allow(c["office"] == self.office, "That claim belongs to another office.")
        if self.role == "ADJUSTER":
            allow(c["adjusterId"] == self.uid, "That claim is not assigned to you.")
        return c

    def summary(self, c, full=False):
        result = (
            dict(c)
            if full
            else {
                k: c[k]
                for k in (
                    "id",
                    "status",
                    "policyId",
                    "lossDate",
                    "adjusterId",
                    "reserveCents",
                    "paidCents",
                    "covered",
                    "version",
                )
            }
        )
        result["covered"] = bool(result["covered"])
        if self.intake:
            result["paidCents"] = None
            for k in ("issuedCents", "waitingCents", "nextStep", "due", "estimateCents"):
                result.pop(k, None)
        if full:
            result["age"] = (
                date.fromisoformat(c["closed"] or TODAY) - date.fromisoformat(c["reported"])
            ).days
            result["idle"] = max(
                0, (date.fromisoformat(TODAY) - date.fromisoformat(c["lastActivity"])).days
            )
            owner = person(c["adjusterId"])
            result["preHire"] = bool(
                owner
                and c["id"] <= "26-0623"
                and c["reported"] < owner["started"]
                and not self.db.execute(
                    "select 1 from history where claimId=? and field='adjusterId'", (c["id"],)
                ).fetchone()
            )
        return result

    def directory(self):
        where, args = "1", ()
        if self.role == "ADJUSTER":
            where, args = "id in (select policyId from claims where adjusterId=?)", self.args
        if self.supervisor:
            where, args = self.where, self.args
        policies = self.all("select * from policies where " + where, *args)
        customers = self.all(
            "select * from customers where id in (select customerId from policies where " + where + ")",
            *args,
        )
        return dict(customers=customers, policies=policies)

    def workspace(self, report=False):
        claims = [
            self.summary(c, True)
            for c in self.all("select * from files where " + self.where, *self.args)
        ]
        if report:
            allow(not self.intake)
            opened = [c for c in claims if not c["closed"]]
            return dict(
                openClaims=len(opened),
                openReserveCents=sum(c["reserveCents"] for c in opened),
                paidCents=sum(c["paidCents"] for c in claims),
                overdueClaims=sum(c["idle"] > 30 for c in opened),
            )
        payments = (
            []
            if self.intake
            else self.all(
                "select id,claimId,date,payee,amountCents,status,enteredBy,signedBy from payments where claimId in (select id from claims where "
                + self.where
                + ")",
                *self.args,
            )
        )
        suspense = self.all("select * from suspense") if self.role == "AUDITOR" else []
        return dict(user=self.user, claims=claims, payments=payments, suspense=suspense, today=TODAY)

    def record(self, cid, field, before, after):
        self.db.execute(
            "insert into history values(null,?,?,?,?,?,?)",
            (cid, self.stamp, self.uid, field, json.dumps(before), json.dumps(after)),
        )

    def history(self, cid=None):
        if cid:
            rows = self.all("select * from history where claimId=? order by id", cid)
        else:
            allow(not self.intake)
            rows = self.all(
                "select * from history where claimId in (select id from claims where "
                + self.where
                + ") order by id desc",
                *self.args,
            )
        result = []
        for row in rows:
            if self.intake and row["field"] not in (
                "status",
                "adjusterId",
                "policyId",
                "loss",
                "place",
                "story",
                "lossDate",
                "closed",
            ):
                continue
            row.pop("id")
            if cid:
                row.pop("claimId")
            row["from"] = json.loads(row.pop("before"))
            row["to"] = json.loads(row.pop("after"))
            result.append(row)
        return result

    def archive(self, cid=None):
        if cid:
            rows = self.all("select * from archive where claimId=? order by at desc,id desc", cid)
        else:
            allow(not self.intake)
            rows = self.all(
                "select * from archive where claimId in (select id from claims where "
                + self.where
                + ") order by at desc,id desc",
                *self.args,
            )
        return [
            dict(
                at=r["at"],
                userId=r["userId"],
                field=r["field"],
                claimId=r["claimId"],
                to=json.loads(r["after"]),
                **{"from": None},
            )
            for r in rows
            if not self.intake
            or (r["field"] == "legacyNote" and people[r["userId"]]["role"] == "INTAKE")
        ]

    def file(self, c):
        cid = c["id"]
        notes = self.all("select * from notes where claimId=? order by id desc", cid)
        if self.intake:
            notes = [r for r in notes if people[r["userId"]]["role"] == "INTAKE"]
        payments = (
            []
            if self.intake
            else self.all(
                "select id,claimId,date,payee,amountCents,status,enteredBy,signedBy from payments where claimId=? order by rowid desc",
                cid,
            )
        )
        return dict(
            claim=self.summary(c, True),
            notes=notes,
            payments=payments,
            archive=self.archive(cid),
            history=self.history(cid),
        )

    def version(self, c, data):
        require(type(data.get("version")) is int, "Include the version of the claim you opened.")
        if data["version"] != c["version"]:
            raise Problem("Someone changed this claim. Review the latest version before saving.", 409)

    def apply(self, c, updates):
        changes = {k: v for k, v in updates.items() if v != c[k]}
        if not changes:
            return
        for k, v in changes.items():
            self.record(c["id"], k, c[k], v)
        cols = ",".join(k + "=?" for k in changes)
        self.db.execute(
            "update claims set " + cols + ",version=version+1 where id=?", (*changes.values(), c["id"])
        )

    def patch(self, c, data):
        allow(self.editor or self.intake)
        if self.intake:
            allow(
                data.keys() <= {"version", "adjusterId"}
                and c["status"] == "new"
                and not c["adjusterId"],
                "Intake can hand off unassigned new claims only.",
            )
        if "adjusterId" in data:
            allow(self.supervisor or self.intake, "A supervisor must move assigned work.")
        writable_fields(
            data,
            [
                "version",
                "adjusterId",
                "status",
                "reserveCents",
                "estimateCents",
                "due",
                "nextStep",
                "loss",
                "lossDate",
                "place",
                "story",
            ],
        )
        self.version(c, data)
        changes = {k: v for k, v in data.items() if k != "version"}
        require(changes, "Choose at least one change.")
        if "adjusterId" in changes:
            assignee(changes["adjusterId"], c["office"])
        status = changes.get("status", c["status"])
        require(status in ("new", "open", "decided", "closed"), "Choose new, open, decided or closed.")
        require(not c["closed"] or status != "closed", "Reopen the claim before editing it.")
        if "reserveCents" in changes:
            money(changes["reserveCents"])
        if changes.get("estimateCents") is not None:
            money(changes["estimateCents"])
        if "due" in changes and changes["due"] is not None:
            day(changes["due"])
        if "nextStep" in changes and changes["nextStep"] != "":
            changes["nextStep"] = string(changes["nextStep"], "a next step", 300)
        if "loss" in changes:
            require(
                isinstance(changes["loss"], str) and changes["loss"] in codes["losses"],
                "Select the type of loss.",
            )
        if "lossDate" in changes:
            require(
                day(changes["lossDate"]) <= c["reported"], "The loss cannot be after the report date."
            )
        for field in ("place", "story"):
            if field in changes:
                changes[field] = string(
                    changes[field], "the location" if field == "place" else "what happened"
                )
        if status == "closed":
            require(not c["waitingCents"], "Resolve the waiting payment before closing this claim.")
            require(not changes.get("reserveCents"), "A closed claim cannot have a new reserve.")
            changes.update(closed=TODAY, reserveCents=0, nextStep="", due=None)
        elif c["closed"]:
            changes["closed"] = None
        self.apply(c, changes)
        after = self.claim(c["id"])
        if {"lossDate", "loss"} & changes.keys():
            require(
                after["covered"] or not (after["issuedCents"] or after["waitingCents"]),
                "This change would leave an issued or waiting payment without coverage.",
            )
            if after["covered"] != c["covered"]:
                self.record(c["id"], "covered", bool(c["covered"]), bool(after["covered"]))
        return self.summary(after)

    def create(self, data):
        allow(self.intake or self.supervisor)
        writable_fields(
            data, ["policyId", "adjusterId", "loss", "lossDate", "place", "story", "reported"]
        )
        pid = string(data.get("policyId"), "a policy number")
        p = self.one("select * from policies where id=?", pid)
        allow(self.intake or p["office"] == self.office)
        who = data.get("adjusterId")
        if who is not None:
            assignee(who, p["office"])
        loss = string(data.get("loss"), "a type of loss")
        require(loss in codes["losses"], "Choose a known loss type.")
        when = day(data.get("lossDate"))
        reported = day(data.get("reported", TODAY))
        require(
            when <= reported <= TODAY,
            "Check the dates. The loss must be on or before the report, and neither may be in the future.",
        )
        place = string(data.get("place"), "the location")
        story = string(data.get("story"), "what happened")
        num = (
            self.db.execute(
                "select max(cast(substr(id,4) as integer)) from claims where id like '26-%'"
            ).fetchone()[0]
            + 1
        )
        cid = f"26-{num:04d}"
        values = dict(
            policyId=pid,
            office=p["office"],
            status="new",
            adjusterId=who,
            loss=loss,
            lossDate=when,
            reported=reported,
            place=place,
            story=story,
            reserveCents=0,
        )
        self.db.execute(
            "insert into claims(id," + ",".join(values) + ") values(?,?,?,?,?,?,?,?,?,?,?)",
            (cid, *values.values()),
        )
        for k, v in values.items():
            if v is not None:
                self.record(cid, k, None, v)
        return self.summary(self.claim(cid))

    def note(self, c, data):
        allow(self.editor or self.intake and c["status"] == "new")
        if "version" in data:
            self.version(c, data)
        note = string(data.get("note"), "a note", 10000)
        self.db.execute("insert into notes values(null,?,?,?,?)", (c["id"], self.stamp, self.uid, note))
        self.record(c["id"], "note", None, note)
        self.bump(c)
        return self.summary(self.claim(c["id"]))

    def bump(self, c):
        self.db.execute("update claims set version=version+1 where id=?", (c["id"],))

    def check_payout(self, c, additional):
        require(not c["closed"], "Reopen the claim before issuing a payment.")
        require(c["covered"], "The policy does not cover this type of loss on that date.")
        require(
            c["paidCents"] + c["waitingCents"] + additional <= c["limitCents"],
            "This would exceed the policy limit, including payments still waiting.",
        )

    def post_payment(self, c, data, recovery):
        allow(self.editor)
        writable_fields(data, ["version", "key", "amountCents", "payee", "grossCents", "close"])
        key = string(data.get("key"), "a payment key", 256)
        exists = self.all("select id,status from payments where claimId=? and key=?", c["id"], key)
        if exists:
            return exists[0]
        if "version" in data:
            self.version(c, data)
        amount = money(data.get("amountCents"), 1)
        payee = string(data.get("payee"), "a payer" if recovery else "a payee", 250)
        status = "paid"
        if recovery:
            require(amount <= c["paidCents"], "The recovery exceeds the amount outstanding.")
            amount = -amount
        else:
            self.check_payout(c, amount)
            if "grossCents" in data:
                gross = money(data["grossCents"], 1)
                deductible = 0 if c["issuedCents"] or c["waitingCents"] else c["deductibleCents"]
                require(
                    gross - deductible == amount,
                    "Check the net payment. Apply the deductible once on the first payment.",
                )
            if amount > self.user["pays_up_to_usd"] * 100:
                status = "waiting"
        pid = "P" + str(
            1 + self.db.execute("select max(cast(substr(id,2) as integer)) from payments").fetchone()[0]
        )
        self.db.execute(
            "insert into payments values (?,?,?,?,?,?,?,?,?)",
            (pid, c["id"], TODAY, payee, amount, status, self.uid, None, key),
        )
        self.record(
            c["id"],
            "payment",
            None,
            dict(id=pid, payee=payee, amountCents=amount, status=status, enteredBy=self.uid),
        )
        if data.get("close") is True:
            require(status == "paid" and amount > 0, "Only an issued payment can settle a claim.")
            self.patch(self.claim(c["id"]), dict(version=c["version"], status="closed"))
        else:
            self.bump(c)
        return dict(id=pid, status=status)

    def sign(self, pid, approve, data):
        allow(self.supervisor if approve else self.editor)
        p = self.one("select * from payments where id=?", pid)
        c = self.claim(p["claimId"])
        if approve:
            allow(p["enteredBy"] != self.uid, "You cannot sign your own payment.")
        else:
            allow(self.supervisor or p["enteredBy"] == self.uid)
        if "version" in data:
            self.version(c, data)
        require(p["status"] == "waiting", "Only a waiting payment can be signed or voided.")
        if approve:
            self.check_payout(c, 0)
        status = "paid" if approve else "void"
        signer = self.uid if approve else None
        self.db.execute("update payments set status=?, signedBy=? where id=?", (status, signer, pid))
        self.record(
            c["id"],
            "payment",
            dict(id=pid, status="waiting"),
            dict(id=pid, status=status, signedBy=signer, amountCents=p["amountCents"], payee=p["payee"]),
        )
        if data.get("close") is True and approve:
            self.patch(self.claim(c["id"]), dict(version=c["version"], status="closed"))
        else:
            self.bump(c)
        return dict(id=pid, status=status)

    def route(self, method, path, data):
        if method == "GET":
            if path == "/api/me":
                return self.user
            if path in ("/api/workspace", "/api/report"):
                return self.workspace(path.endswith("report"))
            if path == "/api/directory":
                return self.directory()
            if path == "/api/activity":
                return self.history() + self.archive()
            if path == "/api/history":
                return self.history()
        if method == "POST":
            if path == "/api/claims":
                return self.create(data)
            if path == "/api/bulk":
                rows = data.get("rows")
                require(
                    isinstance(rows, list)
                    and 0 < len(rows) <= 5000
                    and all(isinstance(r, dict) for r in rows),
                    "Select claims to update.",
                )
                results = []
                for row in rows:
                    cid = string(row.get("id"), "a claim number")
                    try:
                        results.append(
                            self.patch(self.claim(cid), {k: v for k, v in row.items() if k != "id"})
                        )
                    except Problem as exc:
                        raise Problem(f"{cid} · {exc}", exc.status) from exc
                return results
            match = re.fullmatch("/api/payments/([^/]+)/(approve|void)", path)
            if match:
                return self.sign(match[1], match[2] == "approve", data)
        match = re.fullmatch("/api/claims/([^/]+)(?:/(history|payments|recoveries|notes|file))?", path)
        if match:
            c = self.claim(match[1])
            action = match[2]
            if method == "GET":
                if action == "history":
                    return self.history(c["id"])
                if action == "file":
                    return self.file(c)
                if action is None:
                    return self.summary(c)
            if method == "PATCH" and not action:
                return self.patch(c, data)
            if method == "POST":
                if action in ("payments", "recoveries"):
                    return self.post_payment(c, data, action == "recoveries")
                if action == "notes":
                    return self.note(c, data)
            if action == "history":
                raise Problem("History is read only.", 403)
        raise Problem("Page not found.", 404)


class Handler(BaseHTTPRequestHandler):
    def send(self, status, body, mime="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store" if mime.startswith("application") else "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'",
        )
        if self.new_cookie:
            self.send_header(
                "Set-Cookie", "hp=" + self.new_cookie + "; Path=/; HttpOnly; SameSite=Strict"
            )
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self, path, data):
        token = self.headers.get("X-Film")
        method = self.command
        cookie = SimpleCookie(self.headers.get("Cookie", "")).get("hp")
        sid = cookie.value if cookie else ""
        if method == "GET" and path == "/api/people":
            return dict(people=list(people.values()), codes=codes, today=TODAY)
        if method == "POST" and path == "/api/film":
            now = time.monotonic()
            for k in list(films):
                if now - films[k][1] > 300 or len(films) >= 8:
                    films.pop(k)[0].close()
            token = secrets.token_urlsafe(24)
            films[token] = (clone(":memory:"), now)
            return dict(token=token)
        if method == "POST" and path == "/api/session":
            user = person(data.get("userId"))
            allow(active(user), "Choose an active staff member.")
            self.new_cookie = secrets.token_urlsafe(32)
            sessions.pop(sid, None)
            sessions[self.new_cookie] = user
            return user
        if method == "DELETE" and path == "/api/session":
            sessions.pop(sid, None)
            self.new_cookie = "out"
            return {}
        film = None
        if token:
            if token not in films:
                raise Problem("This preview has ended.", 401)
            db, film = films[token]
            user = people["cbellamy"]
        else:
            user = sessions.get(sid)
            db = live
        if not user:
            raise Problem("Please sign in first.", 401)
        expected = self.headers.get("X-Actor")
        if expected and expected != user["login"]:
            raise Problem("The signed-in user changed. Refresh the workspace.", 401)
        with db:
            if method != "GET":
                db.execute("BEGIN IMMEDIATE")
            return Work(db, user, film).route(method, path, data)

    # All checks, ledger work, field history and version bumps for one request
    # run inside the same serialized transaction. A failed batch rolls back.
    def request_api(self):
        self.new_cookie = None
        try:
            path = urlsplit(self.path).path.rstrip("/")
            if self.command == "GET" and (
                path == "" or re.fullmatch(r"/[a-zA-Z0-9._-]+\.(js|css|svg|woff2)", path)
            ):
                name = path[1:] if path else "index.html"
                mime = {
                    "html": "text/html; charset=utf-8",
                    "js": "text/javascript",
                    "css": "text/css",
                    "svg": "image/svg+xml",
                    "woff2": "font/woff2",
                }[name.split(".")[-1]]
                try:
                    return self.send(200, (Path("dist") / name).read_bytes(), mime)
                except FileNotFoundError:
                    raise Problem("Not found.", 404)
            data = {}
            if self.command != "GET":
                allow(self.headers.get("Sec-Fetch-Site", "same-origin") in ("same-origin", "none"))
                try:
                    length = int(self.headers.get("Content-Length", "0"))
                    require(0 <= length <= 4_000_000, "Request too large.")
                    if length:
                        data = json.loads(self.rfile.read(length))
                        require(isinstance(data, dict), "Expected an object.")
                except (ValueError, UnicodeError):
                    raise Problem("Send a valid JSON object.")
            with lock:
                result = self.dispatch(path, data)
            self.send(200, result)
        except Problem as exc:
            self.send(exc.status, dict(error=str(exc)))
        except (ConnectionError, BrokenPipeError):
            pass
        except Exception:
            traceback.print_exc()
            self.send(500, dict(error="Unable to complete this request. Reload and try again."))

    do_GET = do_POST = do_PATCH = do_PUT = do_DELETE = request_api


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()
    live = database("portal.db") if Path("portal.db").exists() else clone("portal.db")
    print(f"Harbor & Pine listening at http://127.0.0.1:{args.port}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
