// Service worker : l'application fonctionne entièrement hors ligne.
const CACHE = 'volta-v4';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/store.js', 'js/seed.js', 'js/pricing.js', 'js/calc.js', 'js/utils.js', 'js/icons.js',
  'js/views/dashboard.js', 'js/views/docs.js', 'js/views/clients.js', 'js/views/biblio.js',
  'js/views/calculs.js', 'js/views/projets.js',
  'js/projet/symbols.js', 'js/projet/geom.js', 'js/projet/model.js', 'js/projet/render.js', 'js/projet/exemple.js', 'js/views/reglages.js', 'js/views/print.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
