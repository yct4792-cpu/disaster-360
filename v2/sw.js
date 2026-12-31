/* Offline cache for V2 only. Its scope is ./ inside /v2/, its cache names start with d360v2:,
   and it never touches version 1's worker or caches. */
const VERSION = 'd360v2:31daafa782a1';
const FILES = ["./","assets/c-chunk-3BY2X66I.js","assets/c-chunk-A7ZMIQ4D.js","assets/c-chunk-LDD57CIN.js","assets/c-chunk-MSY2T3QL.js","assets/c-chunk-NHULDCR4.js","assets/c-chunk-OVBMIZ6B.js","assets/c-chunk-RTXN5IG3.js","assets/c-chunk-T7VCR4OR.js","assets/c-chunk-WR2K4YK6.js","assets/c-flag_quake-3MJJNWYB.js","assets/c-flag_tsunami-LJTBMGZR.js","assets/c-flag_volcano-YHJJFBAC.js","assets/c-flood_items-BX7SFAJF.js","assets/c-flood_scene-AGYNMOLZ.js","assets/c-geo-FMAVAO6I.js","assets/c-heat-KFLUTVJC.js","assets/c-new_ground-LIYXNCVN.js","assets/c-new_sky-GFJ6PRVT.js","assets/c-new_water-H4C6RWZI.js","assets/c-space-PKC4PMTE.js","assets/c-stage3d-PPS72XRJ.js","assets/c-water-SCV7KYHN.js","assets/c-wind-PY5C6SAS.js","assets/earth.jpg","assets/main-FT252XG3.js","assets/styles-42R5HVM6.css","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-mask-512.png","index.html","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('d360v2:') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    if (e.request.mode === 'navigate') {
      try { const r = await fetch(e.request); if (r.ok) return r; } catch (err) {}
      return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
    }
    const hit = await c.match(e.request, {ignoreSearch: true});
    return hit || fetch(e.request);
  }));
});
