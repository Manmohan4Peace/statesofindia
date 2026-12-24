/* StatesOfIndia app service worker.
   App files: served from the saved copy at once and refreshed in the background.
   Data files: fetched fresh when online, the saved copy when offline.
   Bump VERSION when app files change so old copies are cleared. */
const VERSION = 'soi-app-v5';
const SHELL = ['./', 'index.html', 'app.js', 'app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  '../assets/core.js', '../assets/i18n.js', '../assets/icons.js', '../assets/diagnose.js', '../assets/diagnose.css', '../assets/journey.js', '../assets/journey.css', '../assets/icon.svg', '../assets/favicon.svg', '../assets/logo-dark.svg',
  '../data/states.json', '../data/map.json', '../data/diagnose.json', '../data/india_growth.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('soi-app-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit || (req.mode === 'navigate' ? c.match('index.html') : undefined));
    if (hit) { e.waitUntil(net.catch(() => { })); return hit; }
    return net;
  }));
});
