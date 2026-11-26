// Modifica (o creazione) di un esercizio della scheda.
import { h, icona, vai, conferma, avviso } from './dom.js';
import * as db from '../db.js';
import * as S from '../logica/schede.js';
import { SALTI } from '../logica/validazione.js';
import { chiaveEsercizio, fmtKg } from '../logica/formati.js';
import { elencoEsercizi } from '../logica/storico.js';
import { stato } from '../stato.js';

const ATTREZZI = [
  ['bilanciere', 'Bilanciere'], ['ez', 'EZ'], ['manubri', 'Manubri'],
  ['macchina', 'Macchina'], ['cavo', 'Cavo'], ['corpo', 'Corpo libero'],
];
const COLORE_SALTO = { 1.25: 'var(--d125)', 2.5: 'var(--d25)', 5: 'var(--d5)' };

function stepper(valore, min, max, etichetta, onchange) {
  const v = h('span', { class: 'v', 'aria-live': 'polite' }, String(valore));
  const imposta = (n) => { valore = Math.max(min, Math.min(max, n)); v.textContent = valore; onchange(valore); };
  return h('div', { class: 'stepper', role: 'group', 'aria-label': etichetta },
    h('button', { type: 'button', 'aria-label': `${etichetta}: meno`, onclick: () => imposta(valore - 1) }, '−'), v,
    h('button', { type: 'button', 'aria-label': `${etichetta}: più`, onclick: () => imposta(valore + 1) }, '+'));
}

function segmentato(opzioni, attuale, onchange, classe = '') {
  const el = h('div', { class: 'seg ' + classe, role: 'group' });
  for (const [valore, contenuto] of opzioni) {
    const b = h('button', { type: 'button', 'aria-pressed': String(valore === attuale), onclick: () => {
      el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true'); onchange(valore);
    } }, contenuto);
    el.append(b);
  }
  return el;
}

function interruttore(testo, sotto, attivo, onchange) {
  const t = h('button', { type: 'button', class: 'tog', role: 'switch', 'aria-checked': String(attivo), 'aria-label': testo, onclick: () => {
    attivo = !attivo; t.setAttribute('aria-checked', String(attivo)); onchange(attivo);
  } });
  return h('div', { class: 'voce' }, h('div', { class: 'cresci' }, h('div', { class: 't-b' }, testo), sotto ? h('div', { class: 't-s' }, sotto) : null), t);
}

export async function render(root, { giornoId, esId }) {
  const scheda = await db.getSchedaAttiva();
  const giorno = scheda?.giorni.find(g => g.id === giornoId);
  const nuovo = esId === 'nuovo';
  const originale = nuovo ? S.nuovoEsercizio({ nome: '', salto: stato.impostazioni.saltoPredefinito }) : giorno?.esercizi.find(e => e.id === esId);
  if (!scheda || !giorno || !originale) {
    root.append(h('a', { class: 'btn-testo indietro', href: '#/scheda' }, icona('indietro'), 'Scheda'), h('p', { class: 't-s' }, 'Esercizio non trovato.'));
    return;
  }
  const es = { ...originale };
  const allenamenti = await db.getAllenamenti();
  const noti = elencoEsercizi(allenamenti);
  const posizione = giorno.esercizi.findIndex(e => e.id === esId);

  const nome = h('input', { class: 'campo-titolo', id: 'nome-es', value: es.nome, placeholder: 'Nome esercizio', list: 'noti', autocomplete: 'off', maxlength: 60, enterkeyhint: 'done' });
  const lista = h('datalist', { id: 'noti' }, noti.map(n => h('option', { value: n.nome })));
  nome.addEventListener('input', () => {
    es.nome = nome.value;
    // se il nome corrisponde a un esercizio già fatto, propone il suo attrezzo
    const noto = noti.find(n => n.chiave === chiaveEsercizio(nome.value));
    if (noto && nuovo && noto.attrezzo !== es.attrezzo) { es.attrezzo = noto.attrezzo; segAttrezzo.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(ATTREZZI[i][0] === es.attrezzo))); }
  });
  nome.addEventListener('keydown', e => { if (e.key === 'Enter') nome.blur(); });

  const segAttrezzo = segmentato(ATTREZZI, es.attrezzo, v => { es.attrezzo = v; }, 'parole tre');

  root.append(
    h('div', { class: 'riga testa-nav' },
      h('a', { class: 'btn-testo indietro', href: '#/scheda' }, icona('indietro'), `Giorno ${giorno.lettera}`),
      h('span', { class: 'spazio' }),
      nuovo ? null : h('span', { class: 't-s' }, `${posizione + 1} di ${giorno.esercizi.length}`)),
    h('label', { class: 't-s campo-etichetta', for: 'nome-es' }, nuovo ? 'Nuovo esercizio' : 'Esercizio'), nome, lista,
    h('div', { class: 'gruppo' }, h('span', { class: 't-s campo-etichetta' }, 'Attrezzo'), segAttrezzo),
    h('div', { class: 'gruppo due' },
      h('div', {}, h('span', { class: 't-s campo-etichetta' }, 'Serie'), stepper(es.serie, 1, 10, 'Serie', v => { es.serie = v; })),
      h('div', {}, h('span', { class: 't-s campo-etichetta' }, 'Ripetizioni'), stepper(es.ripetizioni, 1, 50, 'Ripetizioni', v => { es.ripetizioni = v; }))),
    h('div', { class: 'gruppo' },
      interruttore('Ripetizioni massime', 'Il numero diventa il traguardo da raggiungere', es.tipoRip === 'max', v => { es.tipoRip = v ? 'max' : 'fisse'; }),
      interruttore('Un lato alla volta', 'Segni un solo valore per serie: il lato peggiore', es.perLato, v => { es.perLato = v; })),
    h('div', { class: 'gruppo' }, h('span', { class: 't-s campo-etichetta' }, 'Salto di peso con + e −'),
      segmentato(SALTI.map(s => [s, [COLORE_SALTO[s] ? h('i', { class: 'dot', style: { background: COLORE_SALTO[s] } }) : null, fmtKg(s)]]), es.salto, v => { es.salto = v; })),
    h('div', { class: 'gruppo' }, h('label', { class: 't-s campo-etichetta', for: 'note-es' }, 'Note'),
      h('textarea', { class: 'campo', id: 'note-es', rows: 2, maxlength: 200, oninput: e => { es.note = e.target.value; } }, es.note ?? '')),
    h('div', { class: 'spazio' }),
  );

  const salvaEsercizio = async () => {
    es.nome = nome.value.trim().replace(/\s+/g, ' ');
    if (!es.nome) { avviso('Scrivi il nome dell\'esercizio'); nome.focus(); return; }
    if (nuovo) {
      await db.putScheda(S.aggiungiEsercizio(scheda, giorno.id, es));
    } else {
      const vecchia = chiaveEsercizio(originale.nome), nuova = chiaveEsercizio(es.nome);
      const conStorico = vecchia !== nuova && allenamenti.some(a => a.esercizi.some(e => e.chiave === vecchia));
      if (conStorico && await conferma({
        titolo: 'Rinominare anche lo storico?',
        testo: `Gli allenamenti passati di "${originale.nome}" prendono il nome "${es.nome}", così grafico e record continuano.`,
        ok: 'Sì, rinomina anche lo storico', annulla: 'No, solo nella scheda',
      })) {
        for (const a of allenamenti) {
          let cambiato = false;
          for (const e of a.esercizi) if (e.chiave === vecchia) { e.chiave = nuova; e.nome = es.nome; cambiato = true; }
          if (cambiato) await db.putAllenamento(a);
        }
      }
      const { id, ...campi } = es;
      await db.putScheda(S.aggiornaEsercizio(scheda, giorno.id, originale.id, campi));
    }
    vai('#/scheda');
  };

  root.append(h('div', { class: 'azioni-fondo' + (nuovo ? ' solo' : '') },
    nuovo ? null : h('button', { class: 'btn', onclick: async () => { await db.putScheda(S.duplicaEsercizio(scheda, giorno.id, originale.id)); avviso('Esercizio duplicato'); vai('#/scheda'); } }, 'Duplica'),
    nuovo ? null : h('button', { class: 'btn btn-pericolo', onclick: async () => {
      if (await conferma({ titolo: `Eliminare "${originale.nome}"?`, testo: 'Sparisce dalla scheda. Lo storico degli allenamenti resta.', ok: 'Elimina', pericolo: true })) {
        await db.putScheda(S.eliminaEsercizio(scheda, giorno.id, originale.id)); vai('#/scheda');
      }
    } }, 'Elimina'),
    h('button', { class: 'btn btn-main', onclick: salvaEsercizio }, nuovo ? 'Aggiungi' : 'Salva')));

  if (nuovo) setTimeout(() => nome.focus(), 50);
}
