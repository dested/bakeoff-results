#!/usr/bin/env python3
"""Serves the reconciliation app. Standard library only. `run --port N`."""
import argparse
import json
import os
import sys
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "engine"))
import analysis  # noqa: E402
from model import money  # noqa: E402

WEB = os.path.join(ROOT, "web")
SEED = os.path.join(ROOT, "seed")
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
        ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8"}

LOCK = threading.Lock()
DATA = {}


def state_path():
    d = os.environ.get("TERN_STATE_DIR") or os.path.join(ROOT, "state")
    try:
        os.makedirs(d, exist_ok=True)
        test = os.path.join(d, ".w")
        with open(test, "w") as f:
            f.write("x")
        os.remove(test)
    except Exception:
        d = os.path.join(os.path.expanduser("~"), ".tern-street-state")
        try:
            os.makedirs(d, exist_ok=True)
        except Exception:
            d = "/tmp/tern-street-state"
            os.makedirs(d, exist_ok=True)
    return os.path.join(d, "state.json")


STATE_FILE = None


def build_data():
    R, fnd, nts = analysis.analyse(os.path.join(SEED, "bank.csv"), os.path.join(SEED, "books.csv"))
    bank = []
    for l in R.bank:
        bank.append({"id": l.id, "date": l.date.isoformat(), "text": l.text, "c": l.c, "bal": l.bal, "kind": l.kind,
                     "payer": l.payer, "who": R.alias.get(l.payer) if l.kind in ("payment", "wire") else None,
                     "refs": l.refs, "part": l.part, "ninv": l.ninv, "last4": l.last4, "chk": l.chk, "ncheck": l.ncheck,
                     "week": l.week.isoformat() if l.week else None})
    books = []
    for e in R.books:
        books.append({"id": e.id, "date": e.date.isoformat(), "kind": e.kind, "who": e.who, "ref": e.ref, "c": e.c,
                      "by": e.by, "note": e.note, "inv": e.inv, "chk": e.chk})
    matches = []
    for m in R.matches:
        j = m.to_json()
        j["tier"] = "A" if m.conf >= analysis.TIER_A else ("B" if m.conf >= analysis.KEEP else "C")
        matches.append(j)
    ob = R.bank[0].bal - R.bank[0].c if R.bank[0].bal is not None else 0
    last_chk = sorted([l for l in R.bank if l.kind == "check" and l.id in R.open_bank and R.open_bank[l.id]["cat"] == "last year"], key=lambda x: x.date)
    open_books_bal = ob + sum(l.c for l in last_chk)  # the books started without the checks written in December
    ans = analysis.answer(R, fnd)
    from model import similar
    aliases = []
    for payer, who in sorted(R.alias.items()):
        n = sum(1 for l in R.bank if l.payer == payer and l.kind in ("payment", "wire"))
        votes = R.alias_votes.get(payer, {}).get(who, 0)
        aliases.append({"payer": payer, "who": who, "lines": n, "votes": votes, "differs": similar(payer, who) < 0.5})
    return {
        "meta": {"year": R.bank[0].date.year, "bankOpen": ob, "bankClose": R.bank[-1].bal, "booksOpen": open_books_bal,
                 "booksClose": open_books_bal + sum(e.c for e in R.books), "firstDate": R.bank[0].date.isoformat(),
                 "lastDate": R.bank[-1].date.isoformat(), "limit": 100000},
        "bank": bank, "books": books, "matches": matches,
        "openBank": R.open_bank, "openBooks": R.open_books,
        "dupsBooks": R.dups_books, "dupsBank": R.dups_bank,
        "findings": fnd, "notes": nts, "aliases": aliases,
        "answer": {"matches": len(ans["matches"])},
    }


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/data":
            return self._send(200, DATA["json"])
        if path == "/api/state":
            with LOCK:
                try:
                    with open(STATE_FILE, "r", encoding="utf-8") as f:
                        return self._send(200, f.read())
                except Exception:
                    return self._send(200, json.dumps({"events": [], "checked": []}))
        if path == "/api/health":
            return self._send(200, '{"ok":true}')
        if path in ("/", "/index.html"):
            path = "/index.html"
        if path in ("/report", "/report/"):
            path = "/report.html"
        fp = os.path.normpath(os.path.join(WEB, path.lstrip("/")))
        if not (fp == WEB or fp.startswith(WEB + os.sep)) or not os.path.isfile(fp):
            return self._send(404, "not found", "text/plain")
        ext = os.path.splitext(fp)[1].lower()
        with open(fp, "rb") as f:
            self._send(200, f.read(), MIME.get(ext, "application/octet-stream"))

    def do_PUT(self):
        path = urlparse(self.path).path
        if path != "/api/state":
            return self._send(404, "not found", "text/plain")
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n)
        try:
            obj = json.loads(raw.decode("utf-8"))
            assert isinstance(obj, dict) and isinstance(obj.get("events", []), list)
        except Exception:
            return self._send(400, '{"error":"bad state"}')
        with LOCK:
            tmp = STATE_FILE + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(obj, f)
            os.replace(tmp, STATE_FILE)
        return self._send(200, '{"ok":true}')

    do_POST = do_PUT


def main():
    global STATE_FILE
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    STATE_FILE = state_path()
    DATA["json"] = json.dumps(build_data(), ensure_ascii=False)
    srv = ThreadingHTTPServer((a.host, a.port), H)
    srv.daemon_threads = True
    sys.stderr.write(f"Tern Street reconciliation on http://{a.host}:{a.port}/\n")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
