// Schermata Scheda: scheda attiva, giorni, esercizi, riordino; archivio schede.
import { h, icona, vai, conferma, menu, foglio, avviso } from './dom.js';
import * as db from '../db.js';
import * as S from '../logica/schede.js';
import { settimanaScheda, giornoProposto, inizioPerSettimana } from '../logica/storico.js';
import { stepper } from './controlli.js';
import { scegliEImporta } from './importa.js';

let giornoAperto = null;

export const descriviTarget = (e) =>
  `${e.serie}×${e.tipoRip === 'max' ? 'max ' : ''}${e.ripetizioni}`;

const dataBreve = (iso) => iso ? new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

async function salva(scheda) { await db.putScheda(scheda); }

function chiediTesto(titolo, valore, etichettaOk = 'Salva') {
  return foglio(chiudi => {
    const input = h('input', { class: 'campo', value: valore ?? '', maxlength: 60, enterkeyhint: 'done' });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') chiudi(input.value.trim() || undefined); });
    return [
      h('h2', { class: 't-m' }, titolo), input,
      h('div', { class: 'azioni' },
        h('button', { class: 'btn btn-main', onclick: () => chiudi(input.value.trim() || undefined) }, etichettaOk),
        h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Annulla')),
    ];
  });
}

function chiediSettimana(scheda) {
  let durata = scheda.settimane || 8;
  let settimana = Math.min(durata, settimanaScheda({ ...scheda, settimane: durata }) ?? 1);
  return foglio(chiudi => [
    h('h2', { class: 't-m' }, 'Settimana e durata'),
    h('p', { class: 't-s' }, "La settimana avanza da sola ogni 7 giorni. Se sei più avanti o più indietro, correggila qui: da oggi conta da quella."),
    h('span', { class: 't-lab' }, 'Sei alla settimana'),
    stepper(settimana, 1, 52, 'Settimana attuale', v => { settimana = v; }),
    h('span', { class: 't-lab' }, 'La scheda dura (settimane)'),
    stepper(durata, 1, 52, 'Durata in settimane', v => { durata = v; }),
    h('div', { class: 'azioni' },
      h('button', { class: 'btn btn-main', onclick: () => chiudi({ settimana: Math.min(settimana, durata), durata }) }, 'Salva'),
      h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Annulla')),
  ]);
}

function chiediPromemoria(p = {}) {
  return foglio(chiudi => {
    const i = h('input', { class: 'campo', value: p.inizio ?? '', maxlength: 60, placeholder: 'Mobilità' });
    const f = h('input', { class: 'campo', value: p.fine ?? '', maxlength: 60, placeholder: 'Defaticamento cardio' });
    return [
      h('h2', { class: 't-m' }, 'Promemoria'),
      h('p', { class: 't-s' }, "Compaiono all'inizio e alla fine di ogni allenamento. Lascia vuoto per non mostrarli."),
      h('label', { class: 't-lab' }, 'Prima di iniziare', i),
      h('label', { class: 't-lab' }, 'Alla fine', f),
      h('div', { class: 'azioni' },
        h('button', { class: 'btn btn-main', onclick: () => chiudi({ inizio: i.value.trim(), fine: f.value.trim() }) }, 'Salva'),
        h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Annulla')),
    ];
  });
}

/* ---------- riordino con trascinamento ---------- */
// lista: contenitore; righe: selettore delle righe; alla fine chiama fatto(da, a).
function abilitaTrascina(lista, selettoreRiga, fatto) {
  lista.addEventListener('pointerdown', e => {
    const maniglia = e.target.closest('.maniglia');
    if (!maniglia || !lista.contains(maniglia)) return;
    const riga = maniglia.closest(selettoreRiga);
    const righe = [...lista.querySelectorAll(':scope > ' + selettoreRiga)];
    const da = righe.indexOf(riga);
    if (da < 0) return;
    e.preventDefault();
    maniglia.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const centri = righe.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
    const altezza = riga.getBoundingClientRect().height;
    let a = da, mosso = false;
    riga.classList.add('trascino');
    const muovi = (ev) => {
      const dy = ev.clientY - y0;
      if (Math.abs(dy) > 6) mosso = true;
      riga.style.transform = `translateY(${dy}px)`;
      const c = centri[da] + dy;
      a = centri.filter((y, i) => i !== da && y < c).length;
      righe.forEach((r, i) => {
        if (r === riga) return;
        const sposta = (i > da && i <= a) ? -altezza : (i < da && i >= a) ? altezza : 0;
        r.style.transform = sposta ? `translateY(${sposta}px)` : '';
      });
    };
    const fine = () => {
      maniglia.removeEventListener('pointermove', muovi);
      maniglia.removeEventListener('pointerup', fine);
      maniglia.removeEventListener('pointercancel', fine);
      righe.forEach(r => { r.style.transform = ''; });
      riga.classList.remove('trascino');
      if (mosso && a !== da) fatto(da, a);
    };
    maniglia.addEventListener('pointermove', muovi);
    maniglia.addEventListener('pointerup', fine);
    maniglia.addEventListener('pointercancel', fine);
  });
}

/* ---------- schermata ---------- */
export async function render(root) {
  const scheda = await db.getSchedaAttiva();
  const schede = await db.getSchede();
  const archiviate = schede.filter(s => s.stato === 'archiviata');

  if (!scheda) {
    root.append(h('div', { class: 'vuoto' },
      h('h1', { class: 't-l' }, 'Nessuna scheda attiva'),
      h('p', { class: 't-s' }, 'Importa il PDF della palestra oppure crea la scheda a mano, con giorni ed esercizi.'),
      h('button', { class: 'btn btn-main', onclick: scegliEImporta }, 'Importa il PDF della palestra'),
      h('button', { class: 'btn', onclick: async () => { await creaNuova(); } }, 'Crea una scheda a mano'),
      archiviate.length ? h('a', { class: 'btn btn-vuoto', href: '#/scheda/archivio' }, 'Archivio schede') : null));
    return;
  }

  const allenamenti = await db.getAllenamenti();
  if (!giornoAperto || !scheda.giorni.some(g => g.id === giornoAperto)) giornoAperto = giornoProposto(scheda, allenamenti);
  const ridisegna = () => vai('#/scheda');
  const aggiorna = async (nuova) => { await salva(nuova); ridisegna(); };

  const settimana = settimanaScheda(scheda);
  root.append(h('header', { class: 'testa-scheda' },
    h('div', { class: 'cresci' },
      h('h1', { class: 't-l' }, scheda.nome),
      h('p', { class: 't-s' }, [
        `${scheda.giorni.length} ${scheda.giorni.length === 1 ? 'giorno' : 'giorni'}`,
        settimana ? `, settimana ${settimana} di ${scheda.settimane}` : '',
      ].join(''))),
    h('button', { class: 'btn btn-ico', 'aria-label': 'Opzioni della scheda', onclick: async () => {
      const v = await menu(null, [
        { testo: 'Rinomina la scheda', valore: 'rinomina' },
        { testo: 'Settimana e durata', valore: 'settimana' },
        { testo: 'Promemoria inizio e fine', valore: 'promemoria' },
        { testo: 'Importa il PDF della palestra', valore: 'pdf' },
        { testo: 'Archivio schede', valore: 'archivio' },
        { testo: 'Nuova scheda vuota', valore: 'nuova' },
      ]);
      if (v === 'rinomina') { const n = await chiediTesto('Nome della scheda', scheda.nome); if (n) aggiorna({ ...scheda, nome: n }); }
      if (v === 'promemoria') {
        const p = await chiediPromemoria(scheda.promemoria);
        if (p) aggiorna({ ...scheda, promemoria: p });
      }
      if (v === 'settimana') {
        const r = await chiediSettimana(scheda);
        if (r) aggiorna({ ...scheda, settimane: r.durata, attivataIl: inizioPerSettimana(r.settimana) });
      }
      if (v === 'pdf') scegliEImporta();
      if (v === 'archivio') vai('#/scheda/archivio');
      if (v === 'nuova') creaNuova(scheda);
    } }, icona('altro'))));

  const listaGiorni = h('div', { class: 'giorni' });
  scheda.giorni.forEach((g, gi) => {
    const aperto = g.id === giornoAperto;
    if (!aperto) {
      listaGiorni.append(h('div', { class: 'giorno chiuso' },
        h('span', { class: 'maniglia', 'aria-label': 'Trascina per riordinare' }, icona('maniglia')),
        h('button', { class: 'giorno-apri', onclick: () => { giornoAperto = g.id; ridisegna(); } },
          h('span', { class: 'lettera-piccola' }, g.lettera),
          h('span', { class: 'cresci' }, h('span', { class: 'nome-giorno' }, g.nome), h('span', { class: 't-s' }, `${g.esercizi.length} esercizi`)),
          h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))));
      return;
    }
    const esercizi = h('div', { class: 'esercizi' }, g.esercizi.map(e =>
      h('div', { class: 'es-riga' },
        h('span', { class: 'maniglia', 'aria-label': 'Trascina per riordinare' }, icona('maniglia')),
        h('a', { class: 'es-link', href: `#/esercizio/${g.id}/${e.id}` },
          h('span', { class: 'cresci' }, h('span', { class: 'es-nome' }, e.nome), e.perLato ? h('span', { class: 't-s' }, 'per lato') : null),
          h('span', { class: 'es-target' }, descriviTarget(e))))));
    abilitaTrascina(esercizi, '.es-riga', (da, a) => aggiorna(S.spostaEsercizio(scheda, g.id, da, a)));

    listaGiorni.append(h('section', { class: 'giorno aperto' },
      h('span', { class: 'lettera', 'aria-hidden': 'true' }, g.lettera),
      h('div', { class: 'giorno-testa' },
        h('span', { class: 'maniglia', 'aria-label': 'Trascina per riordinare' }, icona('maniglia')),
        h('div', { class: 'cresci' }, h('h2', { class: 't-m' }, g.nome), h('p', { class: 't-s' }, `${g.esercizi.length} esercizi`))),
      g.esercizi.length ? esercizi : h('p', { class: 't-s', style: { padding: '14px 0' } }, 'Nessun esercizio. Aggiungi il primo.'),
      h('div', { class: 'riga', style: { marginTop: '6px' } },
        h('a', { class: 'btn btn-tratteggio cresci', href: `#/esercizio/${g.id}/nuovo` }, '+ Aggiungi esercizio'),
        h('button', { class: 'btn btn-ico', 'aria-label': `Opzioni del giorno ${g.lettera}`, onclick: async () => {
          const v = await menu(`Giorno ${g.lettera}`, [
            { testo: 'Rinomina', valore: 'rinomina' },
            { testo: 'Duplica', valore: 'duplica' },
            gi > 0 ? { testo: 'Sposta su', valore: 'su' } : null,
            gi < scheda.giorni.length - 1 ? { testo: 'Sposta giù', valore: 'giu' } : null,
            { testo: 'Elimina', valore: 'elimina', pericolo: true },
          ].filter(Boolean));
          if (v === 'rinomina') { const n = await chiediTesto('Nome del giorno', g.nome); if (n) aggiorna(S.rinominaGiorno(scheda, g.id, n)); }
          if (v === 'duplica') aggiorna(S.duplicaGiorno(scheda, g.id));
          if (v === 'su') aggiorna(S.spostaGiorno(scheda, gi, gi - 1));
          if (v === 'giu') aggiorna(S.spostaGiorno(scheda, gi, gi + 1));
          if (v === 'elimina') {
            if (scheda.giorni.length === 1) { avviso('La scheda deve avere almeno un giorno'); return; }
            if (await conferma({ titolo: `Eliminare il giorno ${g.lettera}?`, testo: `${g.nome} e i suoi ${g.esercizi.length} esercizi spariscono dalla scheda. Lo storico degli allenamenti resta.`, ok: 'Elimina il giorno', pericolo: true })) {
              giornoAperto = null; aggiorna(S.eliminaGiorno(scheda, g.id));
            }
          }
        } }, icona('altro')))));
  });
  abilitaTrascina(listaGiorni, '.giorno', (da, a) => aggiorna(S.spostaGiorno(scheda, da, a)));

  root.append(listaGiorni,
    h('button', { class: 'btn-testo nuovo-giorno', onclick: () => { const n = S.aggiungiGiorno(scheda); giornoAperto = n.giorni.at(-1).id; aggiorna(n); } }, '+ Nuovo giorno'),
    h('div', { class: 'spazio' }));

  const g = scheda.giorni.find(x => x.id === giornoAperto);
  if (g?.esercizi.length) {
    root.append(h('button', { class: 'btn btn-main largo', style: { marginTop: '18px' }, onclick: async (ev) => {
      ev.currentTarget.disabled = true;
      const { iniziaAllenamento } = await import('./allenamento.js');
      await iniziaAllenamento(scheda, g.id);
      vai('#/allenamento');
    } }, `Allena il giorno ${g.lettera}`));
  }
}

async function creaNuova(attuale) {
  if (attuale && !(await conferma({ titolo: 'Creare una scheda nuova?', testo: `"${attuale.nome}" va nell'archivio: la puoi rivedere e riattivare quando vuoi.`, ok: 'Crea e archivia l\'attuale' }))) return;
  const nome = await chiediTesto('Nome della nuova scheda', 'La mia scheda', 'Crea');
  if (!nome) return;
  const s = S.nuovaSchedaVuota(nome);
  await db.putScheda(s);
  await db.attivaScheda(s.id, s.versione);
  giornoAperto = s.giorni[0].id;
  vai('#/scheda');
}

/* ---------- archivio ---------- */
export async function renderArchivio(root, { id, versione }) {
  const schede = await db.getSchede();
  const indietro = (href, testo) => h('a', { class: 'btn-testo indietro', href }, icona('indietro'), testo);

  if (!id) {
    const archiviate = schede.filter(s => s.stato === 'archiviata').sort((a, b) => (b.archiviataIl ?? '').localeCompare(a.archiviataIl ?? ''));
    root.append(indietro('#/scheda', 'Scheda'), h('h1', { class: 't-l', style: { margin: '8px 0 18px' } }, 'Archivio'));
    if (!archiviate.length) {
      root.append(h('p', { class: 't-s' }, 'Qui finiscono le schede che sostituisci. Per ora è vuoto.'));
      return;
    }
    root.append(h('div', { class: 'pila' }, archiviate.map(s =>
      h('a', { class: 'voce voce-link', href: `#/scheda/archivio/${encodeURIComponent(s.id)}/${s.versione}` },
        h('span', { class: 'cresci' }, h('span', { class: 't-m', style: { display: 'block' } }, s.nome),
          h('span', { class: 't-s' }, [s.attivataIl ? `dal ${dataBreve(s.attivataIl)}` : '', s.archiviataIl ? ` al ${dataBreve(s.archiviataIl)}` : ''].join(''))),
        h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')))));
    return;
  }

  const s = schede.find(x => x.id === id && x.versione === Number(versione));
  if (!s) { root.append(indietro('#/scheda/archivio', 'Archivio'), h('p', { class: 't-s' }, 'Scheda non trovata.')); return; }
  root.append(indietro('#/scheda/archivio', 'Archivio'),
    h('h1', { class: 't-l', style: { margin: '8px 0 6px' } }, s.nome),
    h('p', { class: 't-s', style: { marginBottom: '16px' } }, 'In archivio: sola lettura.'),
    ...s.giorni.map(g => h('section', { class: 'giorno-archivio' },
      h('h2', { class: 't-m' }, h('span', { class: 'giallo' }, g.lettera + ' '), g.nome),
      ...g.esercizi.map(e => h('div', { class: 'voce' }, h('span', {}, e.nome), h('span', { class: 'valore' }, descriviTarget(e)))))),
    h('div', { class: 'spazio' }),
    h('button', { class: 'btn btn-main largo', style: { marginTop: '18px' }, onclick: async () => {
      if (await conferma({ titolo: `Riattivare "${s.nome}"?`, testo: 'La scheda attiva di adesso va in archivio.', ok: 'Riattiva' })) {
        await db.attivaScheda(s.id, s.versione); giornoAperto = null; vai('#/scheda');
      }
    } }, 'Riattiva questa scheda'));
}
