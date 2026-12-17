// Porchlight static server. No dependencies. Serves ./dist and answers the
// "tell me when orders open" form at POST /api/notify (validates, stores nothing).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const args = process.argv.slice(2);
let port = 8080;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port') port = Number(args[++i]);
  else if (args[i].startsWith('--port=')) port = Number(args[i].slice(7));
}
if (!Number.isInteger(port) || port <= 0) { console.error('usage: ./run --port <n>'); process.exit(2); }

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

// Same rules as the page uses (kept in sync by hand; see src/app.js).
function checkEmail(raw) {
  const v = String(raw || '').trim();
  if (!v) return { ok: false, message: 'Type your email address first.' };
  if (v.length > 254) return { ok: false, message: 'That address is too long to be real.' };
  if (/\s/.test(v)) return { ok: false, message: 'Email addresses can’t have spaces in them.' };
  const at = v.lastIndexOf('@');
  if (at < 0) return { ok: false, message: 'That’s missing the @.' };
  if (at === 0) return { ok: false, message: 'Add the part before the @.' };
  const local = v.slice(0, at), domain = v.slice(at + 1).toLowerCase();
  if (local.length > 64 || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || /^\.|\.$|\.\./.test(local))
    return { ok: false, message: 'The part before the @ doesn’t look right.' };
  if (!domain) return { ok: false, message: 'Add where it goes after the @, like gmail.com.' };
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || /(^|\.)-|-(\.|$)/.test(domain))
    return { ok: false, message: 'The part after the @ doesn’t look like a real address.' };
  if (!/^[a-z]{2,}$/.test(domain.split('.').pop()))
    return { ok: false, message: 'The ending after the last dot doesn’t look right.' };
  return { ok: true, email: local + '@' + domain };
}

function send(res, status, headers, body) { res.writeHead(status, headers); res.end(body); }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/notify') {
    if (req.method !== 'POST') return send(res, 405, { Allow: 'POST' }, '');
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let email = '';
      const ct = req.headers['content-type'] || '';
      try {
        email = ct.includes('json') ? JSON.parse(body).email : new URLSearchParams(body).get('email');
      } catch { email = ''; }
      const r = checkEmail(email);
      if (ct.includes('json')) {
        return send(res, r.ok ? 200 : 422, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          JSON.stringify(r.ok ? { ok: true, email: r.email } : r));
      }
      // No-JavaScript fallback: answer with a small page.
      const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const msg = r.ok ? `Thank you. We’ll write to <strong>${esc(r.email)}</strong> once, on the morning orders open.` : esc(r.message);
      return send(res, r.ok ? 200 : 422, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Porchlight</title><body style="font:18px/1.5 system-ui,sans-serif;background:#f3ede2;color:#1d1a16;max-width:36rem;margin:4rem auto;padding:0 1rem"><p>${msg}</p><p><a href="/#notify" style="color:#6b4a12">Back to Porchlight</a></p></body></html>`);
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { Allow: 'GET, HEAD' }, '');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root)) return send(res, 403, {}, '');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      return send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found');
    }
    const ext = path.extname(file);
    const headers = {
      'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Accept-Encoding',
    };
    const ae = req.headers['accept-encoding'] || '';
    let serve = file;
    if (/\bbr\b/.test(ae) && fs.existsSync(file + '.br')) { serve = file + '.br'; headers['Content-Encoding'] = 'br'; }
    else if (/\bgzip\b/.test(ae) && fs.existsSync(file + '.gz')) { serve = file + '.gz'; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = fs.statSync(serve).size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(serve).pipe(res);
  });
});
server.listen(port, '127.0.0.1', () => console.log(`Porchlight on http://127.0.0.1:${port}/`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => process.exit(0)));
