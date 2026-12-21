// Mi México en moto: funciona sin señal guardando en el teléfono los archivos de la app.
// Al publicar una versión nueva, sube el número de VERSION para que todos la reciban.
const VERSION = 'mmm-v60';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'd3.min.js', 'mexico.json',
  'casetas.json', 'gasolina.json', 'places.txt', 'pm-info.json',
  'vias.txt', 'poi.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'emergencia/', 'site.css', 'icon.svg', 'sos/', 'qr.js', 'carreteras/leyendas.json'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase (sesión y base de datos) siempre va directo a internet; su caché la maneja Firebase
  if (url.hostname.includes('googleapis.com') || url.hostname.includes('firebaseapp.com')) return;
  // mapa detallado, búsquedas y rutas en línea: siempre directo a internet (no se guardan aquí)
  if (/openfreemap\.org|komoot\.io|openstreetmap\.de|wikipedia\.org|wikimedia\.org|amazonaws\.com|open-meteo\.com|googleapis\.com|googleusercontent\.com|accounts\.google\.com/.test(url.hostname)) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  // precios de gasolina y casetas: se actualizan solos, así que también van primero a internet
  const isPrice = /\/(gasolina|casetas)\.json$/.test(url.pathname);
  if (isPage || isPrice) {
    // la página: primero internet (para recibir mejoras), si no hay señal la guardada
    e.respondWith(
      fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return r; })
        .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
    );
    return;
  }
  // lo demás (mapas, carreteras, librerías): primero lo guardado, y se guarda lo nuevo
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return r;
    }))
  );
});
