/* Service worker: האתר עובד גם בלי רשת.
   קבצי האתר: מוגשים מהמטמון ומתעדכנים ברקע (עדכון נכנס בפתיחה הבאה).
   גופנים: נשמרים במטמון בפעם הראשונה ומוגשים ממנו. */
const VERSION = 'v2';
const SHELL = `shell-${VERSION}`;
const FONTS = 'fonts-v1';
const FILES = [
  './', './index.html', './css/style.css', './js/data.js', './js/app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      } catch { return new Response('', { status: 503 }); }
    }));
    return;
  }

  if (url.origin !== location.origin) return;

  // stale-while-revalidate
  e.respondWith(caches.open(SHELL).then(async (c) => {
    const key = req.mode === 'navigate' ? './index.html' : req;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req).then((res) => {
      if (res.ok) c.put(key, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('אין חיבור לרשת', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }));
});
