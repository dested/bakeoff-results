#!/usr/bin/env python3
"""Static file server for the piece. Local only, no dependencies."""
import argparse, functools, http.server, os

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.html': 'text/html; charset=utf-8'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *args):
        pass

ap = argparse.ArgumentParser()
ap.add_argument('--port', type=int, default=8080)
args = ap.parse_args()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', args.port), functools.partial(Handler, directory=root))
print(f'http://127.0.0.1:{args.port}/', flush=True)
try:
    srv.serve_forever()
except KeyboardInterrupt:
    pass
