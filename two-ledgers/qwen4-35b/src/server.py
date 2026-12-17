"""Serves the reconciliation console.  Standard library only, no network."""

from __future__ import annotations

import json
import os
import sys
import tempfile
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import reconcile  # noqa: E402

WEB = os.path.join(ROOT, "web")
SEED_BANK = os.path.join(ROOT, "seed", "bank.csv")
SEED_BOOKS = os.path.join(ROOT, "seed", "books.csv")

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
}

_lock = threading.Lock()
_seed = None
_uploads = {}


def seed_payload():
    global _seed
    with _lock:
        if _seed is None:
            _seed = reconcile.payload(SEED_BANK, SEED_BOOKS)
        return _seed


def upload_payload(name, bank_text, books_text):
    """Run the engine over two CSVs handed to us as text."""
    tmp = tempfile.mkdtemp(prefix="bindery-")
    bp = os.path.join(tmp, "bank.csv")
    ep = os.path.join(tmp, "books.csv")
    with open(bp, "w", encoding="utf-8") as fh:
        fh.write(bank_text)
    with open(ep, "w", encoding="utf-8") as fh:
        fh.write(books_text)
    data = reconcile.payload(bp, ep)
    data["name"] = name or "uploaded year"
    with _lock:
        _uploads[name or "uploaded year"] = (data, tmp)
    return data


class Handler(BaseHTTPRequestHandler):
    server_version = "BinderyConsole/1.0"
    protocol_version = "HTTP/1.1"

    # -- plumbing ----------------------------------------------------------
    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    def send_bytes(self, body, ctype, code=200):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, obj, code=200):
        self.send_bytes(json.dumps(obj).encode("utf-8"),
                        "application/json; charset=utf-8", code)

    def send_file(self, path):
        if not os.path.isfile(path):
            self.send_bytes(b"not found", "text/plain; charset=utf-8", 404)
            return
        ext = os.path.splitext(path)[1].lower()
        with open(path, "rb") as fh:
            self.send_bytes(fh.read(), MIME.get(ext, "application/octet-stream"))

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0:
            return {}
        raw = self.rfile.read(n)
        return json.loads(raw.decode("utf-8"))

    # -- routes -------------------------------------------------------------
    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        try:
            if path in ("/", "/index.html"):
                return self.send_file(os.path.join(WEB, "index.html"))
            if path == "/api/seed":
                return self.send_json(seed_payload())
            if path == "/api/health":
                return self.send_json({"ok": True, "seconds": round(time.time(), 3)})
            if path.startswith("/api/"):
                return self.send_json({"error": "no such endpoint"}, 404)
            rel = path.lstrip("/")
            full = os.path.normpath(os.path.join(WEB, rel))
            if not full.startswith(WEB + os.sep) and full != WEB:
                return self.send_bytes(b"not found", "text/plain; charset=utf-8", 404)
            return self.send_file(full)
        except Exception:
            traceback.print_exc()
            return self.send_json({"error": "server error"}, 500)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        path = unquote(urlparse(self.path).path)
        try:
            if path == "/api/run":
                body = self.read_json()
                bank = body.get("bank") or ""
                books = body.get("books") or ""
                if not bank.strip() or not books.strip():
                    return self.send_json({"error": "both files are needed"}, 400)
                return self.send_json(upload_payload(body.get("name"), bank, books))
            return self.send_json({"error": "no such endpoint"}, 404)
        except Exception as exc:
            traceback.print_exc()
            return self.send_json({"error": str(exc)}, 400)


def serve(port="8000"):
    httpd = ThreadingHTTPServer(("127.0.0.1", int(port)), Handler)
    httpd.daemon_threads = True
    url = "http://127.0.0.1:%d/" % httpd.server_address[1]
    sys.stderr.write("Tern Street Bindery console on %s\n" % url)
    sys.stderr.flush()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    port = sys.argv[1] if len(sys.argv) > 1 else "8000"
    if port.startswith("--port="):
        port = port.split("=", 1)[1]
    serve(port)