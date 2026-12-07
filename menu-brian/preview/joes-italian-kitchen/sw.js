/* Joe's pickup preview: keeps the pages usable offline once loaded. Network first, so updates show at once. */
const CACHE = 'joes-preview-v1';
const CORE = [
  './', 'index.html', 'order.html', 'site.css', 'order.css', 'order.js',
   "assets/almonte-aerial-800.webp",  "assets/almonte-aerial.webp",  "assets/almonte-patio.webp",  "assets/antipasti.webp",  "assets/apple-touch-icon.jpg",  "assets/bebas-neue.woff2",  "assets/favicon.jpg",  "assets/g-falls.webp",  "assets/g-pinsa-tray.webp",  "assets/g-sign.webp",  "assets/g-table.webp",  "assets/g-umbrellas.webp",  "assets/joes-mark.png",  "assets/lora-italic.woff2",  "assets/lora.woff2",  "assets/pasta.webp",  "assets/patio-wellington-800.webp",  "assets/patio-wellington.webp",  "assets/pinsa-basil.webp",  "assets/pinsa-menu.webp",  "assets/pinsaria.webp",  "assets/sophia-loren-600.webp",  "assets/sophia-loren.webp",  "assets/wellington-entrance.webp",  "assets/work-sans.woff2",
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('order.html') : undefined)))
  );
});
