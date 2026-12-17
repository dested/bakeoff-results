#!/usr/bin/env node
/**
 * Writes dist/sw.js: a service worker that keeps the whole exported app in the
 * browser, so it opens (card, policy, half-written claim) with no signal.
 * It never touches /api/: what the company says is always asked for live.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dist = path.resolve(process.argv[2] || 'dist');
const files = [];
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full);
    else {
      const rel = '/' + path.relative(dist, full).split(path.sep).join('/');
      if (rel === '/sw.js' || rel.endsWith('.map') || rel === '/metadata.json' || rel === '/favicon.ico') continue;
      if (st.size > 6 * 1024 * 1024) continue;
      files.push(rel);
    }
  }
})(dist);

const version = crypto.createHash('sha1').update(files.join('\n')).update(fs.readFileSync(path.join(dist, 'index.html'))).digest('hex').slice(0, 12);
const list = ['/', ...files.filter((f) => f !== '/index.html')];

const sw = `/* Harbor & Pine offline shell. Written by scripts/make-sw.js. */
const CACHE = 'hp-shell-${version}';
const FILES = ${JSON.stringify(list)};

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('hp-shell-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // always live
  if (req.mode === 'navigate') {
    // Fresh page when there is signal, the kept one when there isn't.
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('/', { cacheName: CACHE }).then((r) => r || Response.error()))
    );
    return;
  }
  e.respondWith(
    caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok && (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/'))) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }))
  );
});
`;
fs.writeFileSync(path.join(dist, 'sw.js'), sw);
console.log(`sw.js: ${list.length} files kept for offline, version ${version}`);
