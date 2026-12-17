import base64
import json
import mimetypes
import re
import threading
import time
import traceback
from argparse import ArgumentParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from book import Book

root = Path(__file__).resolve().parent
lock = threading.Lock()
demos = {}
book = Book()


def save():
    if not args.book:
        return
    batches = [
        dict(
            id=b.id,
            name=b.name,
            created=b.created,
            committed=b.committed,
            undone=b.undone,
            outcomes=getattr(b, "outcomes", {}),
            reversal=getattr(b, "reversal", {}),
            source=b.source,
            mapping=b.mapping,
            order=b.order,
            edits={r.line: r.edits for r in b.rows.values() if r.edits},
            done=[r.line for r in b.rows.values() if r.done],
        )
        for b in book.batches.values()
    ]
    path = Path(args.book)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(dict(batches=batches, order=book.order, ids=list(book.ids.items()))))
    temp.replace(path)


def restore():
    if not args.book or not Path(args.book).is_file():
        return
    backup = json.loads(Path(args.book).read_text())
    for item in backup["batches"]:
        b = book.add(item["name"], base64.b64decode(item["source"]))
        del book.batches[b.id]
        b.source = item["source"]
        b.remap(item["mapping"], item["order"])
        b.patch(item["edits"])
        for line in item["done"]:
            b.rows[line].done = True
        for k in ("id", "created", "committed", "undone"):
            setattr(b, k, item[k])
        if b.undone:
            b.outcomes = {int(line): state for line, state in item.get("outcomes", {}).items()}
            b.reversal = item.get("reversal", dict(added=0, changed=0))
        book.batches[b.id] = b
    book.order = backup["order"]
    book.ids = {tuple(k): v for k, v in backup["ids"]}
    book.rebuild()


def route(store, method, path, query, body):
    if method == "GET":
        if path == "/api/book":
            return [dict(**v, currency=store.currencies.get(k)) for k, v in store.people.items()]
        if path == "/api/customers":
            return list(store.people.values())
        if path == "/api/imports":
            return dict(
                total=len(store.people),
                history=[store.view(b, False) for b in reversed(list(store.batches.values()))],
            )
    if method == "POST" and path == "/api/imports":
        batch = store.add(query.get("name", ["Customers.csv"])[0], body)
        if args.book and store is book:
            batch.source = base64.b64encode(body).decode()
        return {"id": batch.id}
    m = re.fullmatch("/api/imports/([a-f0-9]+)(/.*)?", path)
    if not m:
        raise KeyError()
    b = store.batches[m[1]]
    action = m[2]
    if method == "GET":
        if not action:
            return b.info()
        if action == "/view":
            return store.view(b)
        if action == "/waiting":
            return [
                dict(
                    line=r.line,
                    reasons=[i["reason"] for i in r.issues],
                    values=r.cells,
                    corrections=r.edits,
                )
                for r in b.rows.values()
                if r.issues
            ]
    if method == "PATCH":
        data = json.loads(body)
        if action == "/columns":
            b.remap(data["fields"], data.get("order"))
        elif action == "/rows":
            b.patch(data)
        elif action and action.startswith("/rows/"):
            b.patch({int(action.split("/")[-1]): data})
        else:
            raise KeyError()
        return b.info()
    if method == "POST":
        if action == "/commit":
            return store.commit(b)
        if action == "/undo":
            store.undo(b)
            return {"undone": True}
    raise KeyError()


class Server(BaseHTTPRequestHandler):
    def reply(self, code, content, kind="application/json; charset=utf-8"):
        if not isinstance(content, bytes):
            content = json.dumps(content, ensure_ascii=False, separators=(",", ":")).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(content)

    def handle_request(self):
        url = urlsplit(self.path)
        path = unquote(url.path).rstrip("/")
        if path.startswith("/api/"):
            size = int(self.headers.get("Content-Length", 0))
            if size > 25 * 1024 * 1024:
                raise ValueError("This file is over 25 MB. Split it into smaller lists and try again.")
            if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
                body = bytearray()
                while n := int(self.rfile.readline().split(b";")[0], 16):
                    if n + len(body) > 25 * 1024 * 1024:
                        raise ValueError("The file is over 25 MB.")
                    body.extend(self.rfile.read(n))
                    self.rfile.readline()
                body = bytes(body)
            else:
                body = self.rfile.read(size)
            with lock:
                session = self.headers.get("X-Demo")
                active = book
                if session:
                    for sid, (stamp, _) in list(demos.items()):
                        if time.monotonic() - stamp > 300:
                            del demos[sid]
                    if path == "/api/close":
                        demos.pop(session, None)
                        return self.reply(200, {})
                    active = demos[session][1] if session in demos else Book()
                    demos[session] = (time.monotonic(), active)
                result = route(active, self.command, path, parse_qs(url.query), body)
                if self.command != "GET" and not session:
                    save()
            return self.reply(200, result)
        if path == "/sample.csv":
            return self.reply(
                200, (root / "seed" / "pocket_twine_customers_2026.csv").read_bytes(), "text/csv"
            )
        file = (root / "dist" / (path.lstrip("/") or "index.html")).resolve()
        if file.is_relative_to(root / "dist") and file.is_file():
            return self.reply(
                200, file.read_bytes(), mimetypes.guess_type(file.name)[0] or "application/octet-stream"
            )
        raise KeyError()

    def do_GET(self):
        try:
            self.handle_request()
        except (KeyError, FileNotFoundError):
            self.reply(404, {"error": "That import or file could not be found."})
        except (UnicodeError,):
            self.reply(
                400, {"error": "This file could not be read. Save a new copy as CSV and try again."}
            )
        except (ValueError, TypeError, AttributeError) as e:
            self.reply(400, {"error": str(e)})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            traceback.print_exc()
            self.reply(500, {"error": "We couldn’t finish that. Check your file and try again."})

    do_POST = do_PATCH = do_GET


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--book", help="Optional local snapshot path for persistence across restarts")
    args = parser.parse_args()
    restore()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Server)
    print(f"Foxglove is open at http://127.0.0.1:{server.server_port}", flush=True)
    server.serve_forever()
