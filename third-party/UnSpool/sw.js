// Unspool service worker: precaches the app shell so the whole game works offline.
// Bump CACHE when shipping new files (the file list is verified by tests/pwa.test.mjs).
const CACHE = 'unspool-v1.0.0';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'src/css/style.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'src/js/main.js', 'src/js/app.js', 'src/js/audio.js', 'src/js/ads.js',
  'src/js/util/rng.js',
  'src/js/core/constants.js', 'src/js/core/engine.js', 'src/js/core/solver.js', 'src/js/core/generator.js', 'src/js/core/levels.js',
  'src/js/game/catalog.js', 'src/js/game/session.js', 'src/js/game/storage.js', 'src/js/game/progression.js',
  'src/js/view/renderer.js', 'src/js/view/input.js', 'src/js/view/themes.js',
  'src/js/ui/dom.js', 'src/js/ui/screens.js', 'src/js/ui/overlays.js', 'src/js/ui/tutorials.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // stale-while-revalidate: instant offline start, silently refresh in the background
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { net.catch(() => {}); return hit; }
    return (await net) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
  }));
});
