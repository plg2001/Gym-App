// Scheda dal PDF della palestra: lettura sul telefono, anteprima da controllare, attivazione.
import { h, icona, vai, avviso } from './dom.js';
import * as db from '../db.js';
import { righeDaPezzi, leggiScheda, indovinaSalto } from '../logica/pdfScheda.js';
import { validaScheda } from '../logica/validazione.js';
import { elencoEsercizi } from '../logica/storico.js';
import { chiaveEsercizio } from '../logica/formati.js';
import { scegliFile } from '../backup.js';
import { ATTREZZI } from './controlli.js';

let inAttesa = null;   // scheda letta dal PDF, in attesa di conferma

/* ---------- lettura del PDF ---------- */
let libreria = null;
function caricaLibreria() {
  libreria ??= new Promise((ok, ko) => {
    if (window.pdfjsLib) { ok(window.pdfjsLib); return; }
    const s = document.createElement('script');
    s.src = 'vendor/pdfjs/pdf.min.js';
    s.onload = () => {
      const lib = window.pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
      ok(lib);
    };
    s.onerror = () => { libreria = null; ko(new Error('Non riesco a caricare il lettore di PDF')); };
    document.head.append(s);
  });
  return libreria;
}

async function pezziDalPdf(file) {
  const lib = await caricaLibreria();
  let doc;
  try {
    // isEvalSupported: false → il PDF non può far eseguire codice; disableFontFace: serve solo il testo
    doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, disableFontFace: true }).promise;
  } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'Il PDF è protetto da password' : 'Non riesco ad aprire questo PDF');
  }
  const pezzi = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const contenuto = await (await doc.getPage(p)).getTextContent();
      for (const t of contenuto.items) if (t.str?.trim()) pezzi.push({ p, x: t.transform[4], y: t.transform[5], s: t.str });
    }
  } finally { doc.destroy(); }
  if (!pezzi.length) throw new Error('Questo PDF non contiene testo: forse è una foto o una scansione');
  return pezzi;
}

// esercizi già usati, dal più recente: servono a riprendere nomi, attrezzo e salto
async function eserciziNoti(schede) {
  const ordine = (s) => (s.stato === 'attiva' ? '9' : '0') + (s.attivataIl ?? '');
  const noti = [], visti = new Set();
  for (const s of [...schede].sort((a, b) => ordine(b).localeCompare(ordine(a)))) {
    for (const g of s.giorni) for (const e of g.esercizi) {
      const k = chiaveEsercizio(e.nome);
      if (!visti.has(k)) { visti.add(k); noti.push(e); }
    }
  }
  for (const e of elencoEsercizi(await db.getAllenamenti())) {
    if (!visti.has(e.chiave)) { visti.add(e.chiave); noti.push({ nome: e.nome, attrezzo: e.attrezzo }); }
  }
  return noti;
}

export async function importaPdf(file) {
  avviso('Leggo il PDF…', null, 15000);
  try {
    const pezzi = await pezziDalPdf(file);
    const schede = await db.getSchede();
    const r = leggiScheda(righeDaPezzi(pezzi), { nomeFile: file.name, noti: await eserciziNoti(schede), esistenti: schede });
    document.querySelector('.toast')?.remove();
    mostraAnteprima(r, file.name);
  } catch (e) {
    avviso(e.message || 'Non riesco a leggere il PDF', null, 5000);
  }
}

export function mostraAnteprima(risultato, nomeFile) {
  inAttesa = { ...risultato, nomeFile };
  vai('#/scheda/importa');
}

export async function scegliEImporta() {
  const file = await scegliFile('pdf');
  if (file) await importaPdf(file);
}

/* ---------- anteprima ---------- */
const target = (e) => `${e.serie}×${e.tipoRip === 'max' ? 'max ' : ''}${e.ripetizioni}`;

function testoAvviso(a, e) {
  if (a.tipo === 'nome') return `Nel PDF: "${a.pdf}". Collegato al tuo storico`;
  if (a.tipo === 'attrezzo') return 'Attrezzo non riconosciuto: scegli quello giusto';
  if (a.tipo === 'intervallo') return `Nel PDF ${a.testo} ripetizioni: ho messo ${e.ripetizioni}`;
  if (a.tipo === 'ripetizioni') return `Nel PDF mancano le ripetizioni: ho messo ${e.ripetizioni}`;
  return 'Numeri strani nel PDF: controlla serie e ripetizioni';
}

export async function render(root) {
  if (!inAttesa) { location.replace('#/scheda'); return; }
  const { scheda, avvisi, ignorate, nomeFile } = inAttesa;
  const attuale = await db.getSchedaAttiva();
  const nEsercizi = scheda.giorni.reduce((n, g) => n + g.esercizi.length, 0);
  const nAvvisi = Object.values(avvisi).filter(n => n.some(a => a.tipo !== 'nome')).length;

  const annulla = () => { inAttesa = null; vai('#/scheda'); };
  const nomeScheda = h('input', { class: 'campo', id: 'imp-nome', value: scheda.nome, maxlength: 60, enterkeyhint: 'done' });

  const giorni = scheda.giorni.map(g => {
    const nomeG = h('input', { class: 'imp-giorno-nome', value: g.nome, maxlength: 60, 'aria-label': `Nome del giorno ${g.lettera}`,
      oninput: ev => { g.nome = ev.target.value; } });
    return h('section', { class: 'blocco imp-giorno' },
      h('div', { class: 'imp-giorno-testa' }, h('span', { class: 'lettera-mini' }, g.lettera), nomeG),
      g.esercizi.map(e => {
        const note = avvisi[e.id] ?? [];
        const daControllare = note.some(a => a.tipo !== 'nome');
        const riga = h('div', { class: 'imp-es' + (daControllare ? ' segnato' : '') });
        const nome = h('input', { class: 'imp-es-nome', value: e.nome, maxlength: 60, 'aria-label': 'Nome esercizio',
          oninput: ev => { e.nome = ev.target.value; } });
        const attrezzo = h('select', { class: 'imp-attrezzo', 'aria-label': `Attrezzo di ${e.nome}`,
          onchange: ev => {
            e.attrezzo = ev.target.value;
            e.salto = indovinaSalto(e.nome, e.attrezzo);
            riga.querySelector('.avviso-attrezzo')?.remove();
            if (!riga.querySelector('.imp-avviso:not(.collegato)')) riga.classList.remove('segnato');
          } },
          ATTREZZI.map(([v, t]) => h('option', { value: v, selected: v === e.attrezzo }, t)));
        riga.append(nome,
          h('div', { class: 'imp-es-sotto' },
            h('span', { class: 'es-target' }, target(e)),
            e.perLato ? h('span', { class: 't-s' }, 'per lato') : null,
            h('span', { class: 'cresci' }),
            attrezzo),
          ...note.map(a => h('p', { class: 'imp-avviso' + (a.tipo === 'attrezzo' ? ' avviso-attrezzo' : a.tipo === 'nome' ? ' collegato' : '') }, testoAvviso(a, e))));
        return riga;
      }));
  });

  const p = scheda.promemoria;
  root.append(
    h('div', { class: 'riga testa-nav' },
      h('button', { class: 'btn-testo indietro', onclick: annulla }, icona('indietro'), 'Annulla')),
    h('h1', { class: 't-l' }, 'Controlla la scheda'),
    h('p', { class: 't-s', style: { marginTop: '8px' } },
      `Letta da "${nomeFile}". Controlla nomi e attrezzi, poi attivala. Serie, salto e note li cambi quando vuoi dal tab Scheda.`),
    h('label', { class: 't-lab imp-campo' }, 'Nome della scheda', nomeScheda),
    h('p', { class: 'imp-riepilogo' },
      `${scheda.giorni.length} ${scheda.giorni.length === 1 ? 'giorno' : 'giorni'} · ${nEsercizi} esercizi`,
      scheda.settimane ? ` · ${scheda.settimane} settimane` : ''),
    nAvvisi ? h('p', { class: 'imp-da-controllare' }, nAvvisi === 1 ? '1 esercizio da controllare (in giallo)' : `${nAvvisi} esercizi da controllare (in giallo)`) : null,
    h('div', { class: 'pila imp-giorni' }, giorni),
    p ? h('p', { class: 't-s imp-promemoria' }, 'Promemoria: ' + [
      p.inizio ? `${p.inizio} all'inizio` : '', p.fine ? `${p.fine} alla fine` : ''].filter(Boolean).join(', ')) : null,
    ignorate.length ? h('details', { class: 'imp-ignorate' },
      h('summary', { class: 't-s' }, `Righe del PDF non usate (${ignorate.length})`),
      h('ul', {}, ignorate.map(r => h('li', { class: 't-s' }, r)))) : null,
    h('div', { class: 'spazio' }),
    attuale ? h('p', { class: 't-s', style: { margin: '18px 0 10px' } }, `"${attuale.nome}" va nell'archivio. Lo storico resta.`) : null,
    h('div', { class: 'pila', style: { gap: '10px', marginTop: attuale ? '0' : '18px' } },
      h('button', { class: 'btn btn-main', onclick: async (ev) => {
        scheda.nome = nomeScheda.value.trim().replace(/\s+/g, ' ');
        for (const g of scheda.giorni) {
          g.nome = g.nome.trim().replace(/\s+/g, ' ') || `Giorno ${g.lettera}`;
          for (const e of g.esercizi) e.nome = e.nome.trim().replace(/\s+/g, ' ');
        }
        if (!scheda.nome) { avviso('Scrivi il nome della scheda'); nomeScheda.focus(); return; }
        const r = validaScheda(scheda);
        if (!r.ok) { avviso(r.errori[0], null, 5000); return; }
        ev.currentTarget.disabled = true;
        await db.putScheda(scheda);
        await db.attivaScheda(scheda.id, scheda.versione);
        inAttesa = null;
        avviso('Scheda attivata');
        vai('#/scheda');
      } }, 'Attiva la scheda'),
      h('button', { class: 'btn btn-vuoto', onclick: annulla }, 'Annulla')));
}
