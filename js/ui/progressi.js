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
const dataBreve = (iso) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const FRECCE = { su: ['▲', 'su', 'in salita'], giu: ['▼', 'giu', 'in calo'], uguale: ['=', '', 'stabile'] };

const indietro = (href, testo) => h('a', { class: 'btn-testo indietro', href }, icona('indietro'), testo);
const hrefScheda = (g) => `#/progressi/scheda/${encodeURIComponent(g.id)}/${g.versione}`;

async function caricaGruppi() {
  const allenamenti = (await db.getAllenamenti()).filter(a => a.stato === 'finito');
  return progressiPerScheda(await db.getSchede(), allenamenti);
}

// Livello 1: le schede
export async function render(root) {
  const gruppi = await caricaGruppi();
  root.append(h('h1', { class: 't-l', style: { padding: '6px 0 16px' } }, 'Progressi'));
  if (!gruppi.some(g => g.allenamenti)) {
    root.append(h('div', { class: 'vuoto' },
      h('p', { class: 't-m' }, 'Ancora niente da mostrare'),
      h('p', { class: 't-s' }, 'Fai il primo allenamento e qui vedrai record, massimali e grafici di ogni esercizio.'),
      h('a', { class: 'btn btn-main', href: '#/allena' }, 'Vai ad Allena')));
    return;
  }
  root.append(h('div', { class: 'pila carte' }, gruppi.map(g =>
    h('a', { class: 'carta', href: hrefScheda(g) },
      h('span', { class: 'cresci' },
        h('span', { class: 'carta-titolo' }, g.nome),
        h('span', { class: 't-s' }, g.stato === 'attiva' ? 'Scheda attiva' : `Archiviata${g.archiviataIl ? ' il ' + dataLunga(g.archiviataIl) : ''}`)),
      h('span', { class: 'carta-num' }, h('b', {}, String(g.allenamenti)), h('span', { class: 't-s' }, g.allenamenti === 1 ? 'allenamento' : 'allenamenti')),
      h('span', { class: 'chev' }, '›')))));
}

// Livello 2 (giorni della scheda) e livello 3 (esercizi del giorno)
export async function renderScheda(root, { id, versione, giornoId }) {
  const g = (await caricaGruppi()).find(x => x.id === id && x.versione === Number(versione));
  if (!g) { root.append(indietro('#/progressi', 'Progressi'), h('p', { class: 't-s' }, 'Scheda non trovata.')); return; }

  if (!giornoId) {
    root.append(indietro('#/progressi', 'Progressi'),
      h('h1', { class: 't-l', style: { margin: '6px 0 4px' } }, g.nome),
      h('p', { class: 't-s', style: { marginBottom: '14px' } }, `${g.allenamenti} ${g.allenamenti === 1 ? 'allenamento' : 'allenamenti'}`));
    const giorni = [...g.giorni];
    if (g.extra.length) giorni.push({ id: 'extra', lettera: '+', nome: 'Esercizi extra', allenamenti: null, ultimo: null, esercizi: g.extra });
    root.append(h('div', { class: 'pila carte' }, giorni.map(d =>
      h('a', { class: 'carta', href: `${hrefScheda(g)}/${encodeURIComponent(d.id)}` },
        h('span', { class: 'lettera-carta' }, d.lettera),
        h('span', { class: 'cresci' },
          h('span', { class: 'carta-titolo' }, d.nome),
          h('span', { class: 't-s' }, d.allenamenti == null ? `${d.esercizi.length} esercizi fuori scheda`
            : d.allenamenti ? `${d.allenamenti} ${d.allenamenti === 1 ? 'volta' : 'volte'}, l'ultima ${quando(d.ultimo)}` : 'Ancora da fare')),
        h('span', { class: 'chev' }, '›')))));
    return;
  }

  const d = giornoId === 'extra'
    ? { lettera: '+', nome: 'Esercizi extra', allenamenti: null, esercizi: g.extra }
    : g.giorni.find(x => x.id === giornoId);
  if (!d) { root.append(indietro(hrefScheda(g), g.nome), h('p', { class: 't-s' }, 'Giorno non trovato.')); return; }
  root.append(indietro(hrefScheda(g), g.nome),
    h('div', { class: 'testa-giorno-prog' },
      h('span', { class: 'lettera-carta grande' }, d.lettera),
      h('div', {}, h('h1', { class: 't-l', style: { fontSize: '28px' } }, d.nome),
        d.allenamenti != null ? h('p', { class: 't-s' }, d.allenamenti ? `${d.allenamenti} ${d.allenamenti === 1 ? 'allenamento' : 'allenamenti'}, l'ultimo ${quando(d.ultimo)}` : 'Ancora da fare') : null)));
  root.append(h('div', { class: 'pila' }, d.esercizi.map(cartaEsercizio)));
}

function cartaEsercizio(e) {
  if (!e.record) {
    return h('div', { class: 'es-prog vuoto-es' }, h('span', { class: 'es-nome' }, e.nome), h('span', { class: 't-s' }, 'Ancora da fare'));
  }
  const corpo = e.attrezzo === 'corpo';
  const [simbolo, classe, testo] = FRECCE[e.tendenza];
  return h('a', { class: 'es-prog', href: '#/progressi/' + encodeURIComponent(e.chiave) },
    h('div', { class: 'es-prog-testa' },
      h('span', { class: 'es-nome cresci' }, e.nome),
      h('span', { class: 'freccia ' + classe, 'aria-label': testo }, simbolo),
      h('span', { class: 'chev' }, '›')),
    h('div', { class: 'es-prog-numeri' },
      h('div', {},
        h('span', { class: 't-s' }, corpo ? 'Massimo' : 'Massimale'),
        h('b', { class: 'massimale' }, corpo ? String(e.record.rip) : fmtKg(e.record.kg), h('span', { class: 'unit' }, corpo ? 'rip' : 'kg')),
        h('span', { class: 't-s' }, corpo ? (e.record.kg ? `con ${fmtKg(e.record.kg)} kg extra` : 'ripetizioni') : `× ${e.record.rip} il ${dataBreve(e.record.data)}`)),
      corpo ? null : h('div', {},
        h('span', { class: 't-s' }, '1RM stimato'),
        h('b', { class: 'stimato' }, fmtKg(Math.round(e.massimale * 2) / 2), h('span', { class: 'unit' }, 'kg')),
        h('span', { class: 't-s' }, `${e.sessioni} ${e.sessioni === 1 ? 'sessione' : 'sessioni'}`))));
}

export async function renderDettaglio(root, { chiave }) {
  const tutti = await db.getAllenamenti();
  const nomiSchede = new Map((await db.getSchede()).map(s => [`${s.id}@${s.versione}`, s.nome]));
  const allenamenti = tutti.filter(a => a.stato === 'finito');
  const sessioni = [];
  for (const a of allenamenti) for (const e of a.esercizi) if (e.chiave === chiave && e.serie.some(s => s.fatta)) sessioni.push({ a, e, serie: e.serie.filter(s => s.fatta) });
  root.append(h('button', { class: 'btn-testo indietro', onclick: () => (history.length > 1 ? history.back() : vai('#/progressi')) }, icona('indietro'), 'Indietro'));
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
