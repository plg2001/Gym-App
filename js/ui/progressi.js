// Progressi: elenco esercizi e dettaglio con record, grafico, storico.
import { h, svg, icona, vai, conferma, avviso } from './dom.js';
import * as db from '../db.js';
import { stato } from '../stato.js';
import { progressiPerScheda, record, epley, serieSettimanale, variazione } from '../logica/storico.js';
import { fmtKg, settimanaISO } from '../logica/formati.js';
import { svgCarico } from '../viz/carico.js';
import { svgGrafico } from '../viz/grafico.js';

const dataLunga = (iso) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
const quando = (iso) => {
  const giorni = Math.round((new Date(new Date().toDateString()) - new Date(new Date(iso).toDateString())) / 864e5);
  if (giorni === 0) return 'oggi';
  if (giorni === 1) return 'ieri';
  if (giorni < 7) return new Date(iso).toLocaleDateString('it-IT', { weekday: 'long' });
  return dataLunga(iso);
};
const FRECCE = { su: ['▲', 'su', 'in salita'], giu: ['▼', 'giu', 'in calo'], uguale: ['=', '', 'stabile'] };

let schedaScelta = null;   // "id@versione" della scheda mostrata in Progressi

function rigaEsercizio(e) {
  if (e.ultimoKg === undefined) {
    return h('div', { class: 'voce prog-riga vuota' },
      h('span', { class: 'cresci' }, h('span', { class: 'es-nome', style: { display: 'block' } }, e.nome), h('span', { class: 't-s' }, 'Ancora da fare')));
  }
  const [simbolo, classe, testo] = FRECCE[e.tendenza];
  return h('a', { class: 'voce voce-link prog-riga', href: '#/progressi/' + encodeURIComponent(e.chiave) },
    h('span', { class: 'cresci' }, h('span', { class: 'es-nome', style: { display: 'block' } }, e.nome), h('span', { class: 't-s' }, quando(e.data))),
    h('span', { class: 'prog-kg' }, e.attrezzo === 'corpo' ? '' : fmtKg(e.ultimoKg), e.attrezzo === 'corpo' ? '' : h('span', { class: 'unit', style: { fontSize: '12px' } }, 'kg')),
    h('span', { class: 'freccia ' + classe, 'aria-label': testo }, simbolo));
}

export async function render(root) {
  const allenamenti = (await db.getAllenamenti()).filter(a => a.stato === 'finito');
  const gruppi = progressiPerScheda(await db.getSchede(), allenamenti);
  root.append(h('h1', { class: 't-l', style: { padding: '6px 0 6px' } }, 'Progressi'));
  if (!allenamenti.length || !gruppi.length) {
    root.append(h('div', { class: 'vuoto' },
      h('p', { class: 't-m' }, 'Ancora niente da mostrare'),
      h('p', { class: 't-s' }, 'Fai il primo allenamento e qui vedrai record, grafici e storico di ogni esercizio.'),
      h('a', { class: 'btn btn-main', href: '#/allena' }, 'Vai ad Allena')));
    return;
  }
  const chiaveDi = (g) => `${g.id}@${g.versione}`;
  const g = gruppi.find(x => chiaveDi(x) === schedaScelta) ?? gruppi[0];

  // scelta della scheda
  if (gruppi.length > 1) {
    root.append(h('div', { class: 'altri-giorni scelta-scheda', role: 'group', 'aria-label': 'Scegli la scheda' }, gruppi.map(x =>
      h('button', { class: 'chip-giorno', 'aria-pressed': String(x === g), onclick: () => { schedaScelta = chiaveDi(x); vai('#/progressi'); } },
        h('span', {}, x.nome), x.stato === 'attiva' ? h('b', { class: 'attiva-dot', 'aria-label': 'attiva' }) : null))));
  }
  const periodo = g.stato === 'attiva' ? 'Scheda attiva' : `Archiviata${g.archiviataIl ? ' il ' + dataLunga(g.archiviataIl) : ''}`;
  root.append(h('p', { class: 't-s', style: { margin: '4px 0 8px' } },
    `${g.nome}: ${g.allenamenti} ${g.allenamenti === 1 ? 'allenamento' : 'allenamenti'}. ${periodo}.`));

  for (const giorno of g.giorni) {
    root.append(h('section', { class: 'prog-giorno' },
      h('h2', { class: 'prog-giorno-testa' }, h('span', { class: 'lettera-mini' }, giorno.lettera), giorno.nome),
      h('div', { class: 'pila' }, giorno.esercizi.map(rigaEsercizio))));
  }
  if (g.extra.length) {
    root.append(h('section', { class: 'prog-giorno' },
      h('h2', { class: 'prog-giorno-testa' }, 'Esercizi aggiunti solo per un giorno'),
      h('div', { class: 'pila' }, g.extra.map(rigaEsercizio))));
  }
}

export async function renderDettaglio(root, { chiave }) {
  const tutti = await db.getAllenamenti();
  const nomiSchede = new Map((await db.getSchede()).map(s => [`${s.id}@${s.versione}`, s.nome]));
  const allenamenti = tutti.filter(a => a.stato === 'finito');
  const sessioni = [];
  for (const a of allenamenti) for (const e of a.esercizi) if (e.chiave === chiave && e.serie.some(s => s.fatta)) sessioni.push({ a, e, serie: e.serie.filter(s => s.fatta) });
  root.append(h('a', { class: 'btn-testo indietro', href: '#/progressi' }, icona('indietro'), 'Progressi'));
  if (!sessioni.length) { root.append(h('p', { class: 't-s' }, 'Nessun dato per questo esercizio.')); return; }

  const ultimo = sessioni.at(-1).e;
  const corpo = ultimo.attrezzo === 'corpo';
  const rec = record(allenamenti, chiave, ultimo.attrezzo);
  const massimale = Math.max(...sessioni.flatMap(s => s.serie.map(x => epley(x.kg, x.rip))));
  const varia = corpo ? null : variazione(allenamenti, chiave, 4);

  root.append(h('h1', { class: 't-l', style: { margin: '6px 0 14px', fontSize: '30px' } }, ultimo.nome));

  // record
  const viz = corpo || !rec ? null : svgCarico(ultimo.attrezzo, rec.kg, stato.impostazioni);
  if (!rec) root.append(h('p', { class: 't-s' }, 'Nessuna serie con almeno una ripetizione: il record comparirà dalla prossima.'));
  else root.append(h('section', { class: 'record' },
    h('div', { class: 'riga' }, h('span', { class: 'luci', 'aria-hidden': 'true' }, h('b'), h('b'), h('b')),
      h('span', { class: 't-s' }, `Record personale, ${corpo ? (rec.kg ? `con ${fmtKg(rec.kg)} kg extra` : 'a corpo libero') : `${rec.rip} ${rec.rip === 1 ? 'ripetizione' : 'ripetizioni'}`} il ${dataLunga(rec.data)}`)),
    h('div', { class: 't-xxl record-num', style: { fontSize: (corpo ? String(rec.rip) : fmtKg(rec.kg)).length >= 5 ? '76px' : '' } }, corpo ? String(rec.rip) : fmtKg(rec.kg), h('span', { class: 'unit', style: { fontSize: '26px' } }, corpo ? 'rip' : 'kg')),
    viz ? h('div', { class: 'record-viz' }, svg(viz.svg)) : null));

  root.append(h('div', { class: 'statistiche' },
    corpo
      ? h('div', {}, h('span', { class: 't-s' }, 'Sessioni'), h('b', {}, String(sessioni.length)))
      : h('div', {}, h('span', { class: 't-s' }, 'Massimale stimato'), h('b', {}, `${fmtKg(Math.round(massimale * 2) / 2)} kg`)),
    h('div', {}, h('span', { class: 't-s' }, 'Ultime 4 settimane'),
      varia == null ? h('b', { class: 't-s' }, 'Servono più dati') : h('b', { class: varia > 0 ? 'su' : varia < 0 ? 'giu' : '' }, `${varia > 0 ? '+' : varia < 0 ? '−' : ''}${fmtKg(Math.abs(varia))} kg`))));

  // grafico
  const metriche = corpo
    ? [['ripetizioni', 'Ripetizioni'], ['volume', 'Volume']]
    : [['carico', 'Carico massimo'], ['volume', 'Volume'], ['massimale', 'Massimale']];
  let metrica = metriche[0][0];
  const scatola = h('div', { class: 'grafico' });
  const settRecord = rec ? settimanaISO(rec.data) : null;
  const disegnaGrafico = () => {
    const punti = serieSettimanale(allenamenti, chiave, metrica);
    const evidenzia = (metrica === 'carico' || metrica === 'ripetizioni') ? settRecord : null;
    scatola.replaceChildren(svg(svgGrafico(punti, { evidenzia, formato: metrica === 'ripetizioni' ? String : fmtKg })));
    nota.textContent = punti.length < 2 ? 'Il grafico prende forma dalla seconda settimana.' : 'Un punto per settimana: la serie migliore.';
  };
  const nota = h('p', { class: 't-s' });
  const pillole = h('div', { class: 'pillole', role: 'group', 'aria-label': 'Cosa mostrare' }, metriche.map(([v, t]) =>
    h('button', { 'aria-pressed': String(v === metrica), onclick: (ev) => {
      metrica = v; pillole.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); disegnaGrafico();
    } }, t)));
  root.append(h('div', { style: { marginTop: '18px' } }, pillole), scatola, nota);
  disegnaGrafico();

  // storico
  const piuSchede = new Set(sessioni.map(({ a }) => `${a.schedaId}@${a.schedaVersione}`)).size > 1;
  root.append(h('h2', { class: 't-m', style: { margin: '22px 0 8px' } }, 'Storico'));
  root.append(h('div', { class: 'pila' }, [...sessioni].reverse().map(({ a, serie }) => {
    const d = new Date(a.inizio);
    const top = corpo ? `${Math.max(...serie.map(s => s.rip))}` : fmtKg(Math.max(...serie.map(s => s.kg)));
    return h('div', { class: 'storico-riga' },
      h('span', { class: 'data' }, d.toLocaleDateString('it-IT', { weekday: 'short' }), h('b', {}, String(d.getDate())), d.toLocaleDateString('it-IT', { month: 'short' })),
      h('span', { class: 'cresci t-s' }, serie.map(s => `${fmtKg(s.kg)}×${s.rip}`).join(', '),
        piuSchede ? h('span', { class: 'nome-scheda' }, nomiSchede.get(`${a.schedaId}@${a.schedaVersione}`) ?? '') : null),
      h('span', { class: 'top' }, top),
      h('button', { class: 'btn btn-ico btn-testo', 'aria-label': `Elimina l'allenamento del ${dataLunga(a.inizio)}`, onclick: async () => {
        const n = a.esercizi.length;
        if (await conferma({
          titolo: `Eliminare l'allenamento del ${dataLunga(a.inizio)}?`,
          testo: `Si cancella l'intero allenamento: ${n} ${n === 1 ? 'esercizio' : 'esercizi'} del giorno ${a.giornoLettera ?? ''}. Non si può annullare.`,
          ok: 'Elimina l\'allenamento', pericolo: true,
        })) {
          await db.eliminaAllenamento(a.id);
          avviso('Allenamento eliminato');
          vai(sessioni.length > 1 ? '#/progressi/' + encodeURIComponent(chiave) : '#/progressi');
        }
      } }, svg('<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>')));
  })));
}
