// Database IndexedDB "gym": schede, allenamenti, impostazioni, ripristino.

const NOME = 'gym';
const VERSIONE = 1;
const STORES = ['schede', 'allenamenti', 'impostazioni', 'ripristino'];

export const IMPOSTAZIONI_PREDEFINITE = {
  pesoBilanciere: 20, pesoEZ: 10, saltoPredefinito: 2.5,
  schermoAcceso: false, ultimoBackup: null, schedeIgnorate: [],
};

let dbPromise = null;

function apri() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((ok, ko) => {
    const req = indexedDB.open(NOME, VERSIONE);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('schede', { keyPath: ['id', 'versione'] });
      const a = db.createObjectStore('allenamenti', { keyPath: 'id' });
      a.createIndex('inizio', 'inizio');
      a.createIndex('stato', 'stato');
      db.createObjectStore('impostazioni', { keyPath: 'chiave' });
      db.createObjectStore('ripristino', { keyPath: 'chiave' });
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
      req.result.onclose = () => { dbPromise = null; };   // iOS può chiudere la connessione in background
      ok(req.result);
    };
    req.onerror = () => ko(req.error);
  });
  return dbPromise;
}

const prom = (req) => new Promise((ok, ko) => { req.onsuccess = () => ok(req.result); req.onerror = () => ko(req.error); });

// Esegue fn dentro una transazione e risolve al completamento.
export const connessione = apri;

// Apre una transazione; se la connessione è stata chiusa (iOS in background) la riapre una volta.
async function transazione(stores, modo) {
  try { return (await apri()).transaction(stores, modo); }
  catch (e) {
    if (e?.name !== 'InvalidStateError' && e?.name !== 'UnknownError') throw e;
    dbPromise = null;
    return (await apri()).transaction(stores, modo);
  }
}

async function tx(stores, modo, fn) {
  const t = await transazione(stores, modo);
  return new Promise((ok, ko) => {
    let risultato;
    t.oncomplete = () => ok(risultato);
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error ?? new Error('Transazione annullata'));
    Promise.resolve(fn(t)).then(r => { risultato = r; }, e => { try { t.abort(); } catch {} ko(e); });
  });
}

const tutti = (t, store) => prom(t.objectStore(store).getAll());
const oggiISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ---------- schede ---------- */
export const getSchede = () => tx(['schede'], 'readonly', t => tutti(t, 'schede'));
export const getSchedaAttiva = async () => (await getSchede()).find(s => s.stato === 'attiva') ?? null;
export const putScheda = (s) => tx(['schede'], 'readwrite', t => { t.objectStore('schede').put(s); });
export const eliminaScheda = (id, versione) => tx(['schede'], 'readwrite', t => { t.objectStore('schede').delete([id, versione]); });

export function attivaScheda(id, versione, oggi = new Date()) {
  return tx(['schede'], 'readwrite', async t => {
    const st = t.objectStore('schede');
    const schede = await prom(st.getAll());
    const nuova = schede.find(s => s.id === id && s.versione === versione);
    if (!nuova) throw new Error('Scheda non trovata');
    for (const s of schede) {
      if (s.stato === 'attiva' && s !== nuova) st.put({ ...s, stato: 'archiviata', archiviataIl: oggiISO(oggi) });
    }
    st.put({ ...nuova, stato: 'attiva', attivataIl: oggiISO(oggi) });
  });
}

/* ---------- allenamenti ---------- */
export const getAllenamenti = () => tx(['allenamenti'], 'readonly', t => prom(t.objectStore('allenamenti').index('inizio').getAll()));
export const getInCorso = async () => (await tx(['allenamenti'], 'readonly', t => prom(t.objectStore('allenamenti').index('stato').getAll('in_corso')))).at(-1) ?? null;
export const putAllenamento = (a) => tx(['allenamenti'], 'readwrite', t => { t.objectStore('allenamenti').put(a); });
export const eliminaAllenamento = (id) => tx(['allenamenti'], 'readwrite', t => { t.objectStore('allenamenti').delete(id); });

/* ---------- impostazioni ---------- */
export async function getImpostazioni() {
  const r = await tx(['impostazioni'], 'readonly', t => prom(t.objectStore('impostazioni').get('app')));
  const { chiave, ...valori } = r ?? {};
  return { ...IMPOSTAZIONI_PREDEFINITE, ...valori };
}
export async function putImpostazioni(parziale) {
  const attuali = await getImpostazioni();
  await tx(['impostazioni'], 'readwrite', t => { t.objectStore('impostazioni').put({ ...attuali, ...parziale, chiave: 'app' }); });
}

/* ---------- backup ---------- */
export async function esporta() {
  return tx(['schede', 'allenamenti', 'impostazioni'], 'readonly', async t => {
    const imp = (await prom(t.objectStore('impostazioni').get('app'))) ?? {};
    const { chiave, ...impostazioni } = imp;
    return {
      app: 'gym', formato: 1, esportatoIl: new Date().toISOString(),
      impostazioni: { ...IMPOSTAZIONI_PREDEFINITE, ...impostazioni },
      schede: await tutti(t, 'schede'),
      allenamenti: await tutti(t, 'allenamenti'),
    };
  });
}

function riempi(t, dati) {
  for (const s of ['schede', 'allenamenti', 'impostazioni']) t.objectStore(s).clear();
  for (const s of dati.schede) t.objectStore('schede').put(s);
  for (const a of dati.allenamenti) t.objectStore('allenamenti').put(a);
  t.objectStore('impostazioni').put({ ...IMPOSTAZIONI_PREDEFINITE, ...(dati.impostazioni ?? {}), chiave: 'app' });
}

// Sostituisce tutti i dati; prima salva una copia per poter annullare.
export async function sostituisciTutto(backup) {
  const copia = await esporta();
  await tx(['schede', 'allenamenti', 'impostazioni', 'ripristino'], 'readwrite', t => {
    t.objectStore('ripristino').put({ chiave: 'ultimo', dati: copia });
    riempi(t, backup);
  });
}

export async function annullaImport() {
  await tx(['schede', 'allenamenti', 'impostazioni', 'ripristino'], 'readwrite', async t => {
    const r = await prom(t.objectStore('ripristino').get('ultimo'));
    if (!r) throw new Error('Niente da annullare');
    riempi(t, r.dati);
    t.objectStore('ripristino').delete('ultimo');
  });
}

export const cancellaTutto = () => tx(STORES, 'readwrite', t => { for (const s of STORES) t.objectStore(s).clear(); });
