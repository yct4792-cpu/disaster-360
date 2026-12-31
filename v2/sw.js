/* Offline cache for V2 only. Its scope is ./ inside /v2/, its cache names start with d360v2:,
   and it never touches version 1's worker or caches. */
const VERSION = 'd360v2:5ffc6158e01c';
const FILES = ["./","assets/c-chunk-4F3VGKMW.js","assets/c-chunk-A7ZMIQ4D.js","assets/c-chunk-MAE2X2S5.js","assets/c-chunk-NDOEQLSV.js","assets/c-chunk-NHULDCR4.js","assets/c-chunk-RTXN5IG3.js","assets/c-chunk-T7VCR4OR.js","assets/c-chunk-WR2K4YK6.js","assets/c-chunk-XTMIOUP6.js","assets/c-chunk-YPX7VBRA.js","assets/c-flag_cyclone-I5HZMZ2A.js","assets/c-flag_quake-LH4R6VOV.js","assets/c-flag_tsunami-QE3OJU5D.js","assets/c-flag_volcano-O5AA6XNP.js","assets/c-flood_items-BX7SFAJF.js","assets/c-flood_scene-BGCBOA3K.js","assets/c-geo-U75KP5ZN.js","assets/c-heat-YIMAUAYX.js","assets/c-new_ground-5F4FY4QB.js","assets/c-new_sky-UDIPTYCP.js","assets/c-new_water-GAO353BR.js","assets/c-space-3YORRCIA.js","assets/c-stage3d-F3SJJUWX.js","assets/c-water-CPAZPFEJ.js","assets/c-wind-RTFDJ6OO.js","assets/earth.jpg","assets/main-IXM7PIZ5.js","assets/styles-42R5HVM6.css","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-mask-512.png","index.html","manifest.webmanifest"];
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
