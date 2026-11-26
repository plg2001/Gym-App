// Service worker di Gym: l'app funziona anche senza rete.
// A ogni pubblicazione cambia VERSIONE, così il telefono scarica i file nuovi.
const VERSIONE = 'gym-v3';
const FILE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'fonts/archivo.woff2',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'scheda.json',
  "js/app.js",
  "js/avvio.js",
  "js/backup.js",
  "js/db.js",
  "js/logica/carico.js",
  "js/logica/formati.js",
  "js/logica/schede.js",
  "js/logica/storico.js",
  "js/logica/validazione.js",
  "js/stato.js",
  "js/ui/allena.js",
  "js/ui/allenamento.js",
  "js/ui/controlli.js",
  "js/ui/dom.js",
  "js/ui/esercizio.js",
  "js/ui/impostazioni.js",
  "js/ui/progressi.js",
  "js/ui/scheda.js",
  "js/viz/bilanciere.js",
  "js/viz/carico.js",
  "js/viz/grafico.js",
  "js/viz/manubri.js",
  "js/viz/pacco.js",
  
];

self.addEventListener('install', (e) => {
  // il nuovo service worker si attiva al prossimo avvio dell'app, mai a metà sessione
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))));
});

// l'app chiede di attivare la versione nuova solo quando non c'è un allenamento in corso
self.addEventListener('message', (e) => {
  if (e.data === 'aggiorna') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(chiavi => Promise.all(chiavi.filter(k => k !== VERSIONE).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  // scheda pubblicata: prima la rete, poi la copia salvata
  if (url.pathname.endsWith('/scheda.json')) {
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSIONE).then(c => c.put('scheda.json', copia)); }
      return r;
    }).catch(() => caches.match('scheda.json')));
    return;
  }

  // pagina: la copia salvata; senza copia la rete; offline la shell dell'app
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.match(e.request, { ignoreSearch: true })
      .then(r => r || fetch(e.request))
      .catch(() => caches.match('index.html')));
    return;
  }

  // tutto il resto: prima la cache
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
