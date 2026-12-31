/* Offline cache for V2 only. Its scope is ./ inside /v2/, its cache names start with d360v2:,
   and it never touches version 1's worker or caches. */
const VERSION = 'd360v2:b9f3cbaf8de2';
const FILES = ["./","assets/c-chunk-3WQYVHLT.js","assets/c-chunk-CMRWVHJS.js","assets/c-chunk-G7ANVOYV.js","assets/c-chunk-HIRSN33X.js","assets/c-chunk-HLFQQFU7.js","assets/c-chunk-LU3YPEFT.js","assets/c-chunk-U24TRXAU.js","assets/c-chunk-WQH6V6AQ.js","assets/c-chunk-XASBQCTT.js","assets/c-chunk-ZCFE53T3.js","assets/c-flag_cyclone-I2AWDTJU.js","assets/c-flag_quake-4AY56GGF.js","assets/c-flag_tsunami-ZQ4BSTP7.js","assets/c-flag_volcano-5TO3CWCD.js","assets/c-flood_items-PW2P6MFJ.js","assets/c-flood_scene-5NETME7S.js","assets/c-geo-BRJL2RI6.js","assets/c-heat-B7CPCOQX.js","assets/c-new_ground-RQDMZYNA.js","assets/c-new_sky-AEFM7PJ7.js","assets/c-new_water-OTI7G5Q5.js","assets/c-space-AFW54ZOF.js","assets/c-stage3d-E2UJKSIZ.js","assets/c-water-2TYPAPPO.js","assets/c-wind-QA53S3XP.js","assets/earth.jpg","assets/main-4RIDYDWA.js","assets/styles-42R5HVM6.css","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-mask-512.png","index.html","manifest.webmanifest"];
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
