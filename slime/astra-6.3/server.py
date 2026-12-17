import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.bin': 'application/octet-stream'}

    def send_head(self):
        path = urlsplit(self.path).path.lstrip('/')
        if '/' in path or (path and not path.endswith(('.js', '.css', '.html', '.bin'))):
            self.send_error(404)
            return None
        return super().send_head()

    def log_message(self, *args):
        pass


parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8000)
args = parser.parse_args()
ThreadingHTTPServer(('127.0.0.1', args.port), Handler).serve_forever()
