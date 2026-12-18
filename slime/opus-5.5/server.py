import sys, http.server, functools, os

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.wgsl': 'text/plain', '.html': 'text/html'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public')
handler = functools.partial(H, directory=root)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), handler)
print(f'serving on http://127.0.0.1:{port}/', flush=True)
try:
    srv.serve_forever()
except KeyboardInterrupt:
    pass
