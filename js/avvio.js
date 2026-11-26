// Controlli all'avvio: scheda pubblicata sul sito e service worker.
import * as db from './db.js';
import { validaScheda } from './logica/validazione.js';
import { h, vai, conferma, avviso } from './ui/dom.js';

let controllo = null;          // promessa: scheda nuova disponibile o null
let nascosto = false;          // "Più tardi": nasconde il banner fino al prossimo avvio

export async function controllaSchedaPubblicata() {
  try {
    const r = await fetch('scheda.json', { cache: 'no-store' });
    if (!r.ok) return null;
    const s = await r.json();
    if (!validaScheda(s).ok) return null;
    const schede = await db.getSchede();
    if (schede.some(x => x.id === s.id && x.versione === s.versione)) return null;
    return s;
  } catch { return null; }   // offline o file assente
}

const verifica = () => (controllo ??= controllaSchedaPubblicata());

async function attiva(s) {
  const { stato, ...pulita } = s;
  await db.putScheda(pulita);
  await db.attivaScheda(s.id, s.versione);
  controllo = Promise.resolve(null);
}

export async function avviaControlli() {
  const s = await verifica();
  // prima installazione: nessuna scheda sul telefono → la scheda pubblicata diventa subito quella attiva
  if (s && !(await db.getSchede()).length) {
    await attiva(s);
    if (/^#\/(allena|scheda)?$/.test(location.hash) || !location.hash) vai(location.hash || '#/allena');
  }
  registraServiceWorker();
}

export async function mostraBanner(el) {
  const s = await verifica();
  if (!s || nascosto || !el.isConnected) return;
  const attuale = await db.getSchedaAttiva();
  el.replaceChildren(h('div', { class: 'banner', role: 'region', 'aria-label': 'Nuova scheda' },
    h('div', {}, h('p', { class: 't-m' }, 'Nuova scheda disponibile'),
      h('p', { class: 't-s' }, `${s.nome}: ${s.giorni.length} giorni${s.settimane ? `, ${s.settimane} settimane` : ''}.`)),
    h('div', { class: 'riga' },
      h('button', { class: 'btn btn-main cresci', style: { minHeight: '52px', fontSize: '17px' }, onclick: async () => {
        if (attuale && !(await conferma({ titolo: `Attivare "${s.nome}"?`, testo: `"${attuale.nome}" va nell'archivio. Lo storico dei tuoi allenamenti resta tutto.`, ok: 'Attiva la scheda nuova' }))) return;
        await attiva(s);
        avviso('Scheda nuova attiva');
        vai('#/allena');
      } }, 'Attiva'),
      h('button', { class: 'btn btn-vuoto', onclick: () => { nascosto = true; el.replaceChildren(); } }, 'Più tardi'))));
}

export function registraServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // in sviluppo (localhost) solo se acceso a mano: localStorage['gym-sw'] = '1'
  const locale = ['localhost', '127.0.0.1'].includes(location.hostname);
  let acceso = false; try { acceso = localStorage.getItem('gym-sw') === '1'; } catch {}
  if (locale && !acceso) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    // versione nuova pronta: si attiva subito se non c'è un allenamento in corso
    const prova = async () => {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      if (await db.getInCorso()) return;            // mai a metà allenamento: riprova più tardi
      reg.waiting.postMessage('aggiorna');
    };
    prova();
    reg.addEventListener('updatefound', () => {
      const nuovo = reg.installing;
      nuovo?.addEventListener('statechange', () => { if (nuovo.state === 'installed') prova(); });
    });
    // tornando sull'app (o finito un allenamento) controlla se c'è una versione nuova
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().then(prova, prova);
    });
    window.addEventListener('hashchange', () => { if (location.hash === '#/allena' || location.hash === '#/progressi') prova(); });
  }).catch(() => {});
  let ricaricata = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (ricaricata) return;
    ricaricata = true;
    location.reload();
  });
}
