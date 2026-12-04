// Service worker di Gym: l'app funziona anche senza rete.
// A ogni pubblicazione cambia VERSIONE, così il telefono scarica i file nuovi.
const VERSIONE = 'gym-v10';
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
  'vendor/pdfjs/pdf.min.js',
  'vendor/pdfjs/pdf.worker.min.js',
  "js/app.js",
  "js/avvio.js",
  "js/backup.js",
  "js/db.js",
  "js/logica/carico.js",
  "js/logica/formati.js",
  "js/logica/pdfScheda.js",
  "js/logica/schede.js",
  "js/logica/storico.js",
  "js/logica/validazione.js",
  "js/stato.js",
  "js/ui/allena.js",
  "js/ui/allenamento.js",
  "js/ui/barra.js",
  "js/ui/controlli.js",
  "js/ui/dom.js",
  "js/ui/esercizio.js",
  "js/ui/importa.js",
  "js/ui/impostazioni.js",
  "js/ui/progressi.js",
  "js/ui/scheda.js",
  "js/viz/bilanciere.js",
  "js/viz/carico.js",
  "js/viz/grafico.js",
  "js/viz/manubri.js",
  "js/viz/pacco.js",
  
];

// C'è un allenamento in corso? (legge direttamente il database dell'app)
function allenamentoInCorso() {
  return new Promise(risolvi => {
    let req;
    try { req = indexedDB.open('gym'); } catch { risolvi(false); return; }
    req.onupgradeneeded = () => { req.transaction.abort(); };   // database non ancora creato
    req.onerror = () => risolvi(false);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const conta = db.transaction('allenamenti', 'readonly').objectStore('allenamenti').index('stato').count('in_corso');
        conta.onsuccess = () => { db.close(); risolvi(conta.result > 0); };
        conta.onerror = () => { db.close(); risolvi(false); };
      } catch { db.close(); risolvi(false); }
    };
  });
}

// Versione nuova: si attiva subito (iOS non la attiverebbe mai da sola),
// ma se c'è un allenamento in corso aspetta che l'app lo chieda.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE)
    .then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => allenamentoInCorso())
    .then(inCorso => { if (!inCorso) self.skipWaiting(); }));
});

// l'app chiede di attivare la versione nuova solo quando non c'è un allenamento in corso
self.addEventListener('message', (e) => {
  if (e.data === 'aggiorna') self.skipWaiting();
});

// Attivata: cancella le versioni vecchie, prende il controllo e ricarica le pagine aperte,
// così non restano mai pezzi di codice vecchio insieme a quello nuovo.
self.addEventListener('activate', (e) => {
  const pronto = caches.keys()
    .then(chiavi => Promise.all(chiavi.filter(k => k !== VERSIONE).map(k => caches.delete(k))))
    .then(() => self.clients.claim());
  e.waitUntil(pronto);
  // la ricarica parte fuori da waitUntil: la navigazione aspetta che l'attivazione sia finita,
  // quindi aspettarla qui dentro bloccherebbe tutto
  pronto.then(() => self.clients.matchAll({ type: 'window' }))
    .then(finestre => finestre.forEach(f => f.navigate(f.url).catch(() => {})));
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
