const V = 'video-section-v2';
const SHELL = ['./', 'index.html', 'words.js', 'app.js', 'vendor/zxing.min.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const MEDIA = ['upload.wikimedia.org', 'mzstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const MINE = k => k.startsWith('video-section') || k.startsWith('movie-');

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => MINE(k) && k !== V && k !== 'video-section-media').map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (!u.pathname.includes('/video-section/')) return;
    // app files: network first so updates arrive, cache when offline
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  if (MEDIA.some(h => u.hostname === h || u.hostname.endsWith('.' + h))) {
    // covers and fonts: cache first, so they show offline
    e.respondWith(caches.open('video-section-media').then(c => c.match(r).then(m => m || fetch(r).then(res => { c.put(r, res.clone()); return res; }))));
  }
});
