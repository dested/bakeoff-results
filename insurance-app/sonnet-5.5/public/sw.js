// Harbor & Pine: keeps the app itself on the phone so it opens (and the insurance card shows) with no signal.
// Network first, cache as the fallback: you always get the newest version when there is signal.
const CACHE = 'hp-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'precache' && Array.isArray(d.urls)) {
    e.waitUntil(
      caches.open(CACHE).then((c) =>
        Promise.all(
          d.urls.map((u) =>
            fetch(u, { cache: 'reload' })
              .then((r) => (r.ok ? c.put(u, r) : null))
              .catch(() => null)
          )
        )
      )
    );
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/media/')) return; // live data is never cached here
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : Response.error()))
      )
  );
});
