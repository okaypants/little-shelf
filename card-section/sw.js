const V = 'card-section-v107';
const SHELL = ['./', 'index.html', 'skins.css', 'words.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const MEDIA = ['assets.tcgdex.net', 'images.pokemontcg.io', 'tcgplayer-cdn.tcgplayer.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'raw.githubusercontent.com'];
const DATA = ['api.tcgdex.net', 'api.pokemontcg.io', 'pokeapi.co'];
const MINE = k => k.startsWith('card-section');

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => MINE(k) && ![V, 'card-section-media', 'card-section-data'].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const net = name => fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(name).then(x => x.put(r, c)); } return res; });
  if (u.origin === location.origin) {
    if (!u.pathname.includes('/card-section/')) return;
    // app files: network first so updates arrive; the camera reader is cached once it has been used
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  if (MEDIA.includes(u.hostname)) {
    // card pictures and fonts: cache first, so they show offline
    e.respondWith(caches.open('card-section-media').then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (DATA.includes(u.hostname)) {
    // card lists: fresh when online, the last copy when not
    e.respondWith(net('card-section-data').catch(() => caches.match(r)));
  }
});
