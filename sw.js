// The app now lives in v2/. This worker replaces version 1's worker at the old address:
// it drops version 1's old cache, moves open windows on, and keeps the old home-screen icon working offline.
const C = 'd360root:2';
const HOME = ['./', 'index.html'];
const scopePath = new URL(self.registration.scope).pathname;
const isHome = url => { const p = new URL(url).pathname; return p === scopePath || p === scopePath + 'index.html'; };
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(HOME.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k === 'disaster-360-89e70567' || (k.startsWith('d360root:') && k !== C));
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (!old.length) return;
    for (const w of await self.clients.matchAll({type: 'window'})) if (isHome(w.url)) w.navigate(w.url).catch(() => {});
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate' || !isHome(e.request.url)) return;
  e.respondWith(fetch(e.request).then(r => r.ok ? r : Promise.reject(new Error('bad response')))
    .catch(() => caches.open(C).then(c => c.match('index.html'))));
});
