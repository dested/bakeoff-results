'use strict';
/*
 * Static files for the Expo web export (SPA, `output: single`).
 * Correct MIME types, SPA fallback, gzip/br (cached in memory), HEAD, Range for audio/video,
 * ETag/304, and no way out of the dist folder.
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
};

const COMPRESSIBLE = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.xml', '.svg', '.ttf', '.otf', '.ico', '.wasm']);
const MIN_COMPRESS = 1024;
const MAX_COMPRESS = 25 * 1024 * 1024;

const NOT_BUILT_PAGE =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Harbor &amp; Pine</title><style>body{font:20px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.25rem;color:#1d2b2a}code{background:#eef2f1;padding:.1em .4em;border-radius:4px}</style></head>' +
  '<body><h1>Harbor &amp; Pine</h1><p>The app has not been built yet.</p><p>Run <code>./build</code> first, then reload this page.</p></body></html>';

function accepts(header, enc) {
  if (!header) return false;
  for (const part of String(header).split(',')) {
    const bits = part.trim().split(';');
    if (bits[0].trim().toLowerCase() === enc) {
      const q = bits.slice(1).map((x) => x.trim()).find((x) => x.startsWith('q='));
      return !q || parseFloat(q.slice(2)) > 0;
    }
  }
  return false;
}

function statSafe(p) {
  return fs.promises.stat(p).catch(() => null);
}

function createStatic(distDir) {
  const root = path.resolve(distDir);
  const texts = new Map(); // file -> { key, buf, gz: Promise|null, br: Promise|null }

  function plain(res, status, text, extra) {
    const buf = Buffer.from(text);
    res.writeHead(status, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'no-store' }, extra));
    res.end(buf);
  }

  function notBuilt(req, res) {
    const buf = Buffer.from(NOT_BUILT_PAGE);
    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': buf.length,
      'Cache-Control': 'no-store',
      'Retry-After': '5',
    });
    res.end(req.method === 'HEAD' ? undefined : buf);
  }

  async function loadText(file, st) {
    const key = st.size + ':' + st.mtimeMs;
    let e = texts.get(file);
    if (!e || e.key !== key) {
      e = { key, buf: await fs.promises.readFile(file), gz: null, br: null };
      texts.set(file, e);
    }
    return e;
  }

  function compressed(e, enc) {
    if (!e[enc]) {
      e[enc] =
        enc === 'br'
          ? new Promise((resolve, reject) =>
              zlib.brotliCompress(
                e.buf,
                { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: e.buf.length } },
                (err, out) => (err ? reject(err) : resolve(out))
              )
            )
          : new Promise((resolve, reject) => zlib.gzip(e.buf, { level: 9 }, (err, out) => (err ? reject(err) : resolve(out))));
    }
    return e[enc];
  }

  async function sendFile(req, res, file, st, rel, fallback) {
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const isHtml = ext === '.html' || ext === '.htm';
    // Things that must always be revalidated: pages, the service worker, manifests.
    const alwaysFresh = isHtml || /^(sw|service-?worker)\.js$/i.test(path.basename(file)) || /^manifest\.json$/i.test(path.basename(file)) || ext === '.webmanifest';
    const hashed = !fallback && !alwaysFresh && (rel.startsWith('/_expo/') || rel.startsWith('/assets/'));
    const headers = {
      'Content-Type': type,
      'Cache-Control': fallback || alwaysFresh ? 'no-cache' : hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    };
    const etagBase = `${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}`;

    const canCompress = COMPRESSIBLE.has(ext) && st.size >= MIN_COMPRESS && st.size <= MAX_COMPRESS;
    if (canCompress) {
      headers['Vary'] = 'Accept-Encoding';
      const ae = req.headers['accept-encoding'];
      const enc = accepts(ae, 'br') ? 'br' : accepts(ae, 'gzip') ? 'gzip' : null;
      const entry = await loadText(file, st);
      const etag = `W/"${etagBase}${enc ? '-' + enc : ''}"`;
      headers['ETag'] = etag;
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        return res.end();
      }
      let body = entry.buf;
      if (enc) {
        body = await compressed(entry, enc === 'br' ? 'br' : 'gz');
        headers['Content-Encoding'] = enc;
      }
      headers['Content-Length'] = body.length;
      res.writeHead(200, headers);
      return res.end(req.method === 'HEAD' ? undefined : body);
    }

    // everything else: stream it, with Range support (Safari needs it for audio and video)
    const etag = `W/"${etagBase}"`;
    headers['ETag'] = etag;
    headers['Accept-Ranges'] = 'bytes';
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    let start = 0;
    let end = st.size - 1;
    let status = 200;
    const range = req.headers.range;
    if (range && st.size > 0) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (m && (m[1] !== '' || m[2] !== '')) {
        if (m[1] === '') {
          start = Math.max(0, st.size - Number(m[2]));
        } else {
          start = Number(m[1]);
          if (m[2] !== '') end = Math.min(end, Number(m[2]));
        }
        if (start > end || start >= st.size) {
          headers['Content-Range'] = `bytes */${st.size}`;
          res.writeHead(416, headers);
          return res.end();
        }
        status = 206;
        headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
      }
    }
    headers['Content-Length'] = st.size === 0 ? 0 : end - start + 1;
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || st.size === 0) return res.end();
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }

  /** Handles GET/HEAD for anything that is not /api. */
  return async function serve(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return plain(res, 405, 'Method not allowed', { Allow: 'GET, HEAD, OPTIONS' });
    }
    let p;
    try {
      p = decodeURIComponent(pathname);
    } catch (e) {
      return plain(res, 400, 'Bad request');
    }
    if (p.includes('\0') || p.includes('\\')) return plain(res, 400, 'Bad request');

    const rel = path.posix.normalize('/' + p); // ".." can not climb above "/"
    const segs = rel.split('/').filter(Boolean);
    if (segs.some((s) => s.startsWith('.'))) return plain(res, 404, 'Not found');
    let file = path.join(root, ...segs);
    if (file !== root && !file.startsWith(root + path.sep)) return plain(res, 404, 'Not found');

    let st = await statSafe(file);
    if (st && st.isDirectory()) {
      file = path.join(file, 'index.html');
      st = await statSafe(file);
    }
    if (st && st.isFile()) {
      const [realRoot, realFile] = await Promise.all([fs.promises.realpath(root).catch(() => null), fs.promises.realpath(file).catch(() => null)]);
      if (!realRoot || !realFile || (realFile !== realRoot && !realFile.startsWith(realRoot + path.sep))) return plain(res, 404, 'Not found');
      return sendFile(req, res, file, st, rel, false);
    }

    // Missing hashed assets are real 404s. Caching an HTML page there for a year would be a nasty surprise.
    if (rel.startsWith('/_expo/') || rel.startsWith('/assets/')) return plain(res, 404, 'Not found');

    const index = path.join(root, 'index.html');
    const ist = await statSafe(index);
    if (!ist || !ist.isFile()) return notBuilt(req, res);
    return sendFile(req, res, index, ist, '/index.html', true);
  };
}

module.exports = { createStatic, MIME };
