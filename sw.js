// 엄마 고질라 대모험 — offline support. Opens instantly from cache, refreshes itself in the background.
const CACHE = 'zilla-91ee63118d';
const FONTS = 'zilla-fonts';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('zilla-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') {
      // the game page: cached copy first (works offline), newer copy saved for next launch
      e.respondWith(caches.open(CACHE).then(async c => {
        const cached = await c.match('./index.html');
        const fresh = fetch(req).then(r => { if (r.ok) c.put('./index.html', r.clone()); return r; }).catch(() => cached);
        if (cached) { e.waitUntil(fresh.catch(() => {})); return cached; }
        return fresh;
      }));
      return;
    }
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    })));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); c.put(req, res.clone()); return res; } catch (_) { return Response.error(); }
    }));
  }
});
