// Avvio dell'app e router a hash.
import { getInCorso } from './db.js';
import { caricaImpostazioni } from './stato.js';
import { aggiornaBarra } from './ui/barra.js';

const ROTTE = [
  [/^#\/allena$/, 'allena', 'allena'],
  [/^#\/allenamento$/, 'allenamento', 'allena'],
  [/^#\/scheda$/, 'scheda', 'scheda'],
  [/^#\/scheda\/importa$/, 'importa', 'scheda'],
  [/^#\/scheda\/archivio(?:\/([^/]+)\/(\d+))?$/, 'archivio', 'scheda', ['id', 'versione']],
  [/^#\/esercizio\/([^/]+)\/([^/]+)$/, 'esercizio', 'scheda', ['giornoId', 'esId']],
  [/^#\/progressi$/, 'progressi', 'progressi'],
  [/^#\/progressi\/scheda\/([^/]+)\/(\d+)(?:\/([^/]+))?$/, 'progressiScheda', 'progressi', ['id', 'versione', 'giornoId']],
  [/^#\/progressi\/(.+)$/, 'progresso', 'progressi', ['chiave']],
  [/^#\/impostazioni$/, 'impostazioni', 'impostazioni'],
];
const MODULI = {
  allena: () => import('./ui/allena.js'),
  allenamento: () => import('./ui/allenamento.js'),
  scheda: () => import('./ui/scheda.js'),
  archivio: () => import('./ui/scheda.js').then(m => ({ render: m.renderArchivio })),
  esercizio: () => import('./ui/esercizio.js'),
  importa: () => import('./ui/importa.js'),
  progressi: () => import('./ui/progressi.js'),
  progresso: () => import('./ui/progressi.js').then(m => ({ render: m.renderDettaglio })),
  progressiScheda: () => import('./ui/progressi.js').then(m => ({ render: m.renderScheda })),
  impostazioni: () => import('./ui/impostazioni.js'),
};

const root = document.getElementById('app');
let generazione = 0;
export let pulizia = null;   // funzione chiamata quando si lascia una schermata

export function alUscire(fn) { pulizia = fn; }

async function mostra() {
  const hash = location.hash || '#/allena';
  const trovata = ROTTE.find(([re]) => re.test(hash));
  if (!trovata) { location.replace('#/allena'); return; }
  const [re, nome, tab, nomiParametri = []] = trovata;
  const valori = hash.match(re).slice(1);
  const params = Object.fromEntries(nomiParametri.map((n, i) => [n, valori[i] != null ? decodeURIComponent(valori[i]) : undefined]));

  document.querySelectorAll('.tabs a').forEach(a => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  aggiornaBarra(tab);

  const mia = ++generazione;
  try { pulizia?.(); } catch {}
  pulizia = null;
  const modulo = await MODULI[nome]();
  if (mia !== generazione) return;
  const nuovo = document.createElement('div');
  nuovo.className = 'pila cresci';
  await modulo.render(nuovo, params);
  if (mia !== generazione) return;
  root.replaceChildren(nuovo);
  window.scrollTo(0, 0);
}

async function avvia() {
  await caricaImpostazioni();
  try { await navigator.storage?.persist?.(); } catch {}
  if (!location.hash || location.hash === '#/allena') {
    if (await getInCorso()) location.replace('#/allenamento');
  }
  window.addEventListener('hashchange', mostra);
  await mostra();
  const { avviaControlli } = await import('./avvio.js');
  avviaControlli();
}

avvia();
