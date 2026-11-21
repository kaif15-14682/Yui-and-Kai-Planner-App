// Lets the planner open with no signal. Pages and scripts come from the network first so updates show up
// straight away; fonts and icons come from the cache. Anything under /api/ is never stored here.
const CACHE = 'yui-kai-1';
const SHELL = ['/', '/js/schedule.js', '/js/session.js', '/js/shifts.js', '/manifest.webmanifest', '/icon-192.png', '/fonts/nunito-latin-ff573f56.woff2', '/fonts/fredoka-latin-a4a694ae.woff2', '/fonts/gaegu-latin-3a0179a6.woff2', '/fonts/gaegu-latin-f0a2a206.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const page = e.request.mode === 'navigate';
  if (page || url.pathname.startsWith('/js/')) {
    const key = page ? '/' : e.request;
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return r;
    }).catch(() => caches.match(key)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
