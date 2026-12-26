// MargadVlog-Games service worker.
// Сайтын өөрийн файлууд: эхлээд интернэтээс авна (шинэчлэл шууд харагдана), интернэтгүй бол хадгалснаа өгнө.
// Хувилбартай гадны сангууд (three, MediaPipe, PeerJS, фонт, загвар): нэг удаа татаад хадгална.
const VERSION = 'v4';
const SITE = 'site-' + VERSION;
const LIBS = 'libs-' + VERSION;
const CORE = ['/', '/index.html', '/manifest.webmanifest?v=6', '/apple-touch-icon.png?v=5', '/icons/icon-192.png?v=5', '/icons/icon-512.png?v=5'];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'storage.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SITE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SITE && k !== LIBS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // 3D загваруудыг (.glb) эхлээд кэшээс шууд өгч, ард нь шинэчлэл байгаа эсэхийг шалгана.
    if (url.pathname.endsWith('.glb')) {
      e.respondWith(
        caches.open(SITE).then(c => c.match(req).then(hit => {
          const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
          return hit || net;
        }))
      );
      return;
    }
    // Дууны файл хэсэгчлэн (Range) асуувал хөтөчид нь үлдээнэ.
    if (req.headers.has('range')) return;
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(SITE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: req.mode === 'navigate' })
          .then(hit => hit || (req.mode === 'navigate' ? caches.match('/') : Response.error()))
      )
    );
    return;
  }

  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(LIBS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      })))
    );
  }
});
