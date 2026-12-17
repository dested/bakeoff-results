#!/usr/bin/env python3
"""
Tern Street Bindery — Offline Local Web Server.

Serves the built static SPA from web/dist/ and exposes JSON API endpoints for
reconciliation data, persistent workspace state, live CSV reconciliation, and
matches.json export. Uses pure Python 3 stdlib (zero external deps at runtime).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import sys
import tempfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "matcher"))

import reconcile as rec_engine  # noqa: E402

DIST_DIR = ROOT_DIR / "web" / "dist"
SEED_BANK = ROOT_DIR / "seed" / "bank.csv"
SEED_BOOKS = ROOT_DIR / "seed" / "books.csv"


def get_state_file(dataset_hash: str) -> Path:
    cache_base = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache")) / "tern-street-bindery"
    cache_base.mkdir(parents=True, exist_ok=True)
    return cache_base / f"state_{dataset_hash[:12]}.json"


def compute_dataset_hash(bank_path: Path, books_path: Path) -> str:
    h = hashlib.sha256()
    h.update(bank_path.read_bytes())
    h.update(b"\0")
    h.update(books_path.read_bytes())
    return h.hexdigest()


class AppContext:
    def __init__(self, bank_path: Path, books_path: Path) -> None:
        self.bank_path = bank_path
        self.books_path = books_path
        self.dataset_hash = compute_dataset_hash(bank_path, books_path)
        result = rec_engine.reconcile(bank_path, books_path)
        self.ui_payload = result["ui"]
        self.ui_payload["dataset_hash"] = self.dataset_hash
        self.strict_payload = result["strict"]
        self.state_file = get_state_file(self.dataset_hash)

    def load_saved_state(self) -> dict[str, Any] | None:
        if self.state_file.exists():
            try:
                return json.loads(self.state_file.read_text(encoding="utf-8"))
            except Exception:
                return None
        return None

    def save_state(self, state: dict[str, Any]) -> None:
        tmp = self.state_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(state), encoding="utf-8")
        tmp.replace(self.state_file)

    def reset_state(self) -> None:
        if self.state_file.exists():
            self.state_file.unlink()


def make_handler(ctx: AppContext):
    mimetypes.init()
    mimetypes.add_type("font/woff2", ".woff2")
    mimetypes.add_type("font/woff", ".woff")
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/svg+xml", ".svg")

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            # Quiet clean logs
            pass

        def _send_bytes(self, body: bytes, content_type: str, status: int = 200, extra_headers: dict[str, str] | None = None) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)

        def _send_json(self, payload: Any, status: int = 200) -> None:
            body = json.dumps(payload).encode("utf-8")
            self._send_bytes(body, "application/json; charset=utf-8", status=status)

        def _read_json_body(self) -> Any:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            return json.loads(raw.decode("utf-8"))

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/health":
                self._send_json({"ok": True, "year": ctx.ui_payload.get("year")})
                return

            if path == "/api/dataset":
                film = "film=1" in (parsed.query or "")
                saved = None if film else ctx.load_saved_state()
                self._send_json({
                    "dataset": ctx.ui_payload,
                    "saved_state": saved,
                })
                return

            if path == "/api/export/matches.json":
                body = (json.dumps(ctx.strict_payload, indent=2) + "\n").encode("utf-8")
                self._send_bytes(
                    body,
                    "application/json; charset=utf-8",
                    extra_headers={"Content-Disposition": 'attachment; filename="matches.json"'},
                )
                return

            # Static asset serving from web/dist
            rel = path.lstrip("/")
            if not rel:
                rel = "index.html"
            candidate = (DIST_DIR / rel).resolve()
            if not str(candidate).startswith(str(DIST_DIR.resolve())) or not candidate.is_file():
                # SPA fallback
                candidate = DIST_DIR / "index.html"
            if not candidate.is_file():
                self._send_bytes(b"Build missing: run ./build first.\n", "text/plain; charset=utf-8", status=503)
                return

            ctype, _ = mimetypes.guess_type(str(candidate))
            if not ctype:
                ctype = "application/octet-stream"
            if ctype.startswith("text/") or ctype == "application/javascript":
                ctype += "; charset=utf-8"
            data = candidate.read_bytes()
            cache = "public, max-age=31536000, immutable" if rel.startswith("assets/") else "no-cache"
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", cache)
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self) -> None:
            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/state":
                try:
                    data = self._read_json_body()
                    ctx.save_state(data)
                    self._send_json({"ok": True})
                except Exception as exc:
                    self._send_json({"ok": False, "error": str(exc)}, status=400)
                return

            if path == "/api/reconcile-upload":
                try:
                    data = self._read_json_body()
                    bank_csv = data.get("bank_csv", "")
                    books_csv = data.get("books_csv", "")
                    if not bank_csv.strip() or not books_csv.strip():
                        self._send_json({"ok": False, "error": "Both bank_csv and books_csv are required."}, status=400)
                        return
                    with tempfile.TemporaryDirectory() as td:
                        bp = Path(td) / "bank.csv"
                        ep = Path(td) / "books.csv"
                        bp.write_text(bank_csv, encoding="utf-8")
                        ep.write_text(books_csv, encoding="utf-8")
                        res = rec_engine.reconcile(bp, ep)
                        ui = res["ui"]
                        ui["dataset_hash"] = compute_dataset_hash(bp, ep)
                        self._send_json({"ok": True, "dataset": ui})
                except Exception as exc:
                    self._send_json({"ok": False, "error": str(exc)}, status=400)
                return

            self._send_json({"ok": False, "error": "Not found"}, status=HTTPStatus.NOT_FOUND)

        def do_DELETE(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path == "/api/state":
                ctx.reset_state()
                self._send_json({"ok": True})
                return
            self._send_json({"ok": False, "error": "Not found"}, status=HTTPStatus.NOT_FOUND)

    return Handler


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve Tern Street Bindery Reconciliation Ledger")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", type=str, default="127.0.0.1")
    args = parser.parse_args()

    ctx = AppContext(SEED_BANK, SEED_BOOKS)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(ctx))
    sys.stdout.write(f"Tern Street Ledger listening on http://{args.host}:{args.port}/\n")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
