// Allenamento in corso: una serie alla volta, proposta di salita, luci dei giudici, riepilogo.
import { h, svg, vai, conferma, menu, foglio, avviso, icona } from './dom.js';
import * as db from '../db.js';
import { alUscire } from '../app.js';
import { stato } from '../stato.js';
import { ultimaVolta, proposta, record, propagaCarico } from '../logica/storico.js';
import { chiaveEsercizio, fmtKg, parseKg } from '../logica/formati.js';
import { svgCarico } from '../viz/carico.js';
import { segmentato, stepper, ATTREZZI } from './controlli.js';

/* ---------- creazione ---------- */
function esercizioDaScheda(e, allenamenti, soloOggi = false) {
  const chiave = chiaveEsercizio(e.nome);
  const ult = ultimaVolta(allenamenti, chiave);
  const p = proposta(ult, e);
  return {
    chiave, nome: e.nome, attrezzo: e.attrezzo,
    target: { serie: e.serie, ripetizioni: e.ripetizioni, tipoRip: e.tipoRip },
    perLato: !!e.perLato, salto: e.salto, note: e.note ?? '', soloOggi,
    salita: p.salita, ultima: ult?.serie ?? null,
    serie: p.serie.map(s => ({ kg: s.kg, rip: s.rip, fatta: false, proposto: s.kg })),
  };
}

export async function iniziaAllenamento(scheda, giornoId) {
  const inCorso = await db.getInCorso();
  if (inCorso) return inCorso;        // mai due allenamenti in corso
  const g = scheda.giorni.find(x => x.id === giornoId);
  const allenamenti = await db.getAllenamenti();
  const ora = new Date().toISOString();
  const a = {
    id: ora + '-' + Math.random().toString(36).slice(2, 6),
    stato: 'in_corso', inizio: ora, fine: null,
    schedaId: scheda.id, schedaVersione: scheda.versione,
    giornoId: g.id, giornoLettera: g.lettera, giornoNome: g.nome,
    esercizioCorrente: 0,
    promemoria: {
      inizio: scheda.promemoria?.inizio ? { testo: scheda.promemoria.inizio, fatto: false } : null,
      fine: scheda.promemoria?.fine ? { testo: scheda.promemoria.fine, fatto: false } : null,
    },
    esercizi: g.esercizi.map(e => esercizioDaScheda(e, allenamenti)),
  };
  await db.putAllenamento(a);
  return a;
}

/* ---------- utilità ---------- */
const completato = (e) => e.serie.length > 0 && e.serie.every(s => s.fatta);
const primaNonFatta = (e) => e.serie.findIndex(s => !s.fatta);
const durata = (da, a = new Date()) => {
  const s = Math.max(0, Math.floor((new Date(a) - new Date(da)) / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
};
const descriviTarget = (e) => {
  const t = e.target;
  const base = t.tipoRip === 'max' ? `${t.serie} serie, fino a ${t.ripetizioni} ripetizioni` : `${t.serie} serie da ${t.ripetizioni}`;
  return base + (e.perLato ? ', per lato' : '');
};

/* ---------- luci dei giudici ---------- */
function luciGiudici(titolo, sotto) {
  return new Promise(fine => {
    const el = h('div', { class: 'giudici', role: 'status' },
      h('div', { class: 'tre', 'aria-hidden': 'true' }, h('b'), h('b'), h('b')),
      h('p', {}, h('span', { class: 't-l', style: { display: 'block' } }, titolo), h('span', { class: 't-s' }, sotto)));
    let chiuso = false;
    const chiudi = () => { if (chiuso) return; chiuso = true; el.classList.remove('on'); setTimeout(() => { el.remove(); fine(); }, 180); };
    el.addEventListener('click', chiudi);
    document.body.append(el);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(chiudi, matchMedia('(prefers-reduced-motion: reduce)').matches ? 700 : 1300);
  });
}

/* ---------- schermo acceso ---------- */
let wakeLock = null;
async function tieniAcceso() {
  if (!stato.impostazioni?.schermoAcceso || !('wakeLock' in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}
const suVisibile = () => { if (document.visibilityState === 'visible') tieniAcceso(); };
function rilascia() {
  wakeLock?.release?.().catch(() => {}); wakeLock = null;
  document.removeEventListener('visibilitychange', suVisibile);
}

/* ---------- schermata ---------- */
let serieScelta = null;   // { es, i } quando si tocca una serie già fatta per correggerla

export async function render(root) {
  const a = await db.getInCorso();
  if (!a) {
    root.append(h('div', { class: 'vuoto' },
      h('h1', { class: 't-l' }, 'Nessun allenamento in corso'),
      h('p', { class: 't-s' }, 'Scegli il giorno e parti.'),
      h('a', { class: 'btn btn-main', href: '#/allena' }, 'Vai ad Allena')));
    return;
  }
  const storico = (await db.getAllenamenti()).filter(x => x.stato === 'finito');
  tieniAcceso();
  document.addEventListener('visibilitychange', suVisibile);
  const orologio = setInterval(() => { const c = root.querySelector('.crono'); if (c) c.textContent = durata(a.inizio); }, 1000);
  alUscire(() => { clearInterval(orologio); rilascia(); });

  const salva = () => db.putAllenamento(a).catch(() => avviso('Non sono riuscito a salvare: riprova'));
  const disegna = () => { root.replaceChildren(...schermata()); };

  function schermata() {
    const iEs = Math.min(a.esercizioCorrente, a.esercizi.length - 1);
    const e = a.esercizi[iEs];
    const tutto = a.esercizi.every(completato);
    const nodi = [];

    // intestazione
    nodi.push(h('div', { class: 'all-testa' },
      h('span', { class: 't-lab cresci' }, h('b', { class: 'giallo' }, a.giornoLettera + ' '), a.giornoNome),
      h('span', { class: 'crono', 'aria-label': 'Durata' }, durata(a.inizio)),
      h('button', { class: 'btn fine-btn', onclick: termina }, 'Fine')));

    // barra esercizi
    nodi.push(h('nav', { class: 'barra-es', 'aria-label': 'Esercizi' }, a.esercizi.map((x, i) =>
      h('button', {
        class: 'seg-es' + (completato(x) ? ' fatto' : '') + (i === iEs ? ' corrente' : ''),
        'aria-label': `${x.nome}${completato(x) ? ', completato' : ''}`, 'aria-current': i === iEs ? 'step' : null,
        onclick: () => { a.esercizioCorrente = i; serieScelta = null; salva(); disegna(); },
      }))));

    // promemoria iniziale
    if (a.promemoria?.inizio && !a.promemoria.inizio.fatto) {
      nodi.push(h('button', { class: 'promemoria', onclick: () => { a.promemoria.inizio.fatto = true; salva(); disegna(); } },
        h('span', { class: 'casella', 'aria-hidden': 'true' }), h('span', { class: 'cresci' }, a.promemoria.inizio.testo), h('span', { class: 't-s' }, 'Fatto')));
    }

    if (!e) { nodi.push(h('p', { class: 't-s' }, 'Nessun esercizio in questo giorno.')); return nodi; }

    // esercizio
    const rec = record(storico, e.chiave, e.attrezzo);
    nodi.push(h('div', { class: 'es-testa' },
      h('div', { class: 'cresci' },
        h('h1', { class: 't-l es-titolo' }, e.nome),
        h('p', { class: 't-s' }, descriviTarget(e) + (e.soloOggi ? ', solo oggi' : ''))),
      h('div', { class: 'rec-mini' }, rec
        ? [h('span', { class: 't-s' }, 'Record'), h('b', {}, e.attrezzo === 'corpo' ? `${rec.rip} rip` : `${fmtKg(rec.kg)} kg`)]
        : null),
      h('button', { class: 'btn btn-ico btn-vuoto', 'aria-label': 'Opzioni esercizio', onclick: () => opzioniEsercizio(e) }, icona('altro'))));
    if (e.note) nodi.push(h('p', { class: 't-s nota' }, e.note));

    if (tutto) {
      nodi.push(pannelloFinale());
    } else if (completato(e) && !serieScelta) {
      const prossimo = a.esercizi.findIndex(x => !completato(x));
      nodi.push(h('div', { class: 'pannello fatto-es' },
        h('p', { class: 't-m' }, 'Esercizio completato'),
        h('button', { class: 'btn btn-main largo', onclick: () => { a.esercizioCorrente = prossimo; salva(); disegna(); } }, `Vai a ${a.esercizi[prossimo].nome}`)));
    } else {
      nodi.push(pannelloSerie(e, iEs));
    }

    nodi.push(tessere(e));

    // prossimo esercizio
    const succ = a.esercizi.findIndex((x, i) => i > iEs && !completato(x));
    if (succ > 0 && !tutto) {
      nodi.push(h('button', { class: 'prossimo', onclick: () => { a.esercizioCorrente = succ; serieScelta = null; salva(); disegna(); } },
        h('span', { class: 'cresci' }, h('span', { class: 't-s' }, 'Poi'), ' ', h('b', {}, a.esercizi[succ].nome)), h('span', { class: 'chev' }, '›')));
    }
    return nodi;
  }

  function pannelloSerie(e, iEs) {
    const i = serieScelta?.es === iEs ? serieScelta.i : primaNonFatta(e);
    const s = e.serie[i];
    const ult = e.ultima ? (e.ultima[i] ?? e.ultima.at(-1)) : null;
    const corpo = e.attrezzo === 'corpo';
    const passo = e.salto || 2.5;

    const valoreKg = h('span', { class: 't-xl kg-val' }, s.kg == null ? '—' : fmtKg(s.kg));
    const pulsKg = h('button', { class: 'kg-btn', 'aria-label': 'Scrivi i kg' }, valoreKg, h('span', { class: 'unit', style: { fontSize: '20px' } }, corpo ? 'kg extra' : 'kg'));
    const vizBox = h('div', { class: 'viz-box' });
    const etichetta = h('span', { class: 't-s' });
    const delta = h('span', { class: 't-s' });

    const aggiornaViz = () => {
      valoreKg.textContent = s.kg == null ? '—' : fmtKg(s.kg);
      const lun = valoreKg.textContent.length;
      valoreKg.style.fontSize = lun >= 5 ? '46px' : lun === 4 ? '54px' : '';
      const w = root.querySelectorAll('.tessere .tessera')[i]?.querySelector('.w');
      if (w) w.textContent = `${s.kg == null ? '—' : fmtKg(s.kg)}×${s.rip}`;
      valoreKg.classList.remove('bump'); void valoreKg.offsetWidth; valoreKg.classList.add('bump');
      const v = svgCarico(e.attrezzo, s.kg, stato.impostazioni);
      vizBox.replaceChildren(...(v ? [svg(v.svg)] : []));
      etichetta.textContent = v ? v.etichetta : (corpo ? 'Corpo libero' : 'Scrivi il carico');
      if (ult && s.kg != null) {
        const d = Math.round((s.kg - ult.kg) * 100) / 100;
        const proposto = e.salita && s.kg === s.proposto && !s.fatta;
        delta.textContent = proposto ? `Proposto +${fmtKg(e.salto)}` : d > 0 ? `+${fmtKg(d)} kg` : d < 0 ? `−${fmtKg(-d)} kg` : 'Come l\'ultima volta';
        delta.className = 't-s ' + (d > 0 ? 'su' : d < 0 ? 'giu' : '');
      } else { delta.textContent = ''; }
    };
    const cambiaKg = (n) => { s.kg = n == null ? null : Math.max(0, Math.round(n * 100) / 100); aggiornaViz(); salva(); };

    // tocco sul valore: tastierino numerico
    pulsKg.addEventListener('click', () => {
      const input = h('input', { class: 'kg-input t-xl', inputmode: 'decimal', enterkeyhint: 'done', 'aria-label': 'Chili', value: s.kg == null ? '' : fmtKg(s.kg) });
      const chiudi = () => {
        const n = parseKg(input.value);
        kgNonValido = n == null && input.value.trim() !== '';
        if (n != null) cambiaKg(n); else if (kgNonValido) avviso('Numero non valido: scrivi per esempio 82,5');
        input.replaceWith(pulsKg); aggiornaViz();
      };
      input.addEventListener('blur', chiudi, { once: true });
      input.addEventListener('keydown', ev => { if (ev.key === 'Enter') input.blur(); });
      pulsKg.replaceWith(input);
      input.focus(); input.select();
    });

    let kgNonValido = false;
    const reps = stepper(s.rip, 0, 99, 'Ripetizioni', v => { s.rip = v; aggiornaViz(); salva(); });
    reps.classList.add('reps');

    aggiornaViz();
    return h('section', { class: 'pannello' },
      h('div', { class: 'riga pann-testa' },
        h('span', { class: 't-m cresci' }, s.fatta ? `Correggi la serie ${i + 1}` : `Serie ${i + 1} di ${e.serie.length}`),
        h('span', { class: 't-s' }, ult ? ['La volta scorsa ', h('b', { class: 'chiaro' }, `${fmtKg(ult.kg)} × ${ult.rip}`)] : 'Prima volta')),
      h('div', { class: 'kg-riga' },
        h('button', { class: 'btn btn-tondo', 'aria-label': `Togli ${fmtKg(passo)} kg`, onclick: () => cambiaKg((s.kg ?? 0) - passo) }, '−'),
        h('div', { class: 'kg-centro' }, pulsKg),
        h('button', { class: 'btn btn-tondo', 'aria-label': `Aggiungi ${fmtKg(passo)} kg`, onclick: () => cambiaKg((s.kg ?? 0) + passo) }, '+')),
      vizBox,
      h('div', { class: 'riga viz-meta' }, h('span', { class: 'cresci' }, etichetta), delta),
      h('div', { class: 'reps-riga' }, h('span', { class: 't-s' }, 'Ripetizioni'), reps),
      h('button', { class: 'btn btn-main largo serie-fatta', onclick: async () => {
        if (kgNonValido) { kgNonValido = false; avviso('Controlla i kg: il numero scritto non era valido'); pulsKg.click(); return; }
        if (s.kg == null) { avviso('Scrivi i kg prima di segnare la serie'); pulsKg.click(); return; }
        const correzione = s.fatta;
        s.fatta = true; s.ora = new Date().toISOString();
        // il nuovo carico vale anche per le serie successive che avevano lo stesso valore
        if (!correzione) e.serie = propagaCarico(e.serie, i);
        serieScelta = null;
        await salva();
        if (correzione) { avviso(`Serie ${i + 1} corretta`); disegna(); return; }
        const altra = primaNonFatta(e);
        let sotto;
        if (altra >= 0) sotto = `Prossima: serie ${altra + 1}`;
        else {
          const prossimo = a.esercizi.findIndex((x, j) => j !== iEs && !completato(x));
          sotto = prossimo >= 0 ? `Prossimo: ${a.esercizi[prossimo].nome}` : 'Allenamento completato';
          if (prossimo >= 0) a.esercizioCorrente = prossimo;
          await salva();
        }
        await luciGiudici(`Serie ${i + 1} valida`, sotto);
        disegna();
      } }, svg('<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 12.5l5 5L20 6"/></svg>'), s.fatta ? 'Salva la correzione' : 'Serie fatta'));
  }

  function tessere(e) {
    const iEs = a.esercizi.indexOf(e);
    const corrente = serieScelta?.es === iEs ? serieScelta.i : primaNonFatta(e);
    return h('div', { class: 'tessere', style: { gridTemplateColumns: `repeat(${Math.min(4, Math.max(e.serie.length, 1))}, 1fr)` } },
      e.serie.map((s, i) => h('button', {
        class: 'tessera' + (s.fatta ? ' fatta' : '') + (i === corrente && !completato(e) || (serieScelta?.es === iEs && serieScelta.i === i) ? ' cur' : ''),
        'aria-label': `Serie ${i + 1}${s.fatta ? ', fatta' : ''}: ${s.kg == null ? 'kg da scrivere' : fmtKg(s.kg) + ' kg'} per ${s.rip}`,
        onclick: () => { if (s.fatta) { serieScelta = { es: iEs, i }; disegna(); } },
      },
      h('span', { class: 'n' }, String(i + 1), s.fatta ? h('span', { class: 'luci' }, h('b'), h('b'), h('b')) : null),
      h('span', { class: 'w' }, `${s.kg == null ? '—' : fmtKg(s.kg)}×${s.rip}`))));
  }

  function pannelloFinale() {
    return h('section', { class: 'pannello finale' },
      h('p', { class: 't-l' }, 'Tutto fatto'),
      h('p', { class: 't-s' }, 'Hai completato tutte le serie di oggi.'),
      a.promemoria?.fine ? h('button', { class: 'promemoria' + (a.promemoria.fine.fatto ? ' spuntato' : ''), onclick: () => { a.promemoria.fine.fatto = !a.promemoria.fine.fatto; salva(); disegna(); } },
        h('span', { class: 'casella', 'aria-hidden': 'true' }), h('span', { class: 'cresci' }, a.promemoria.fine.testo)) : null,
      h('button', { class: 'btn btn-main largo', onclick: termina }, 'Termina allenamento'));
  }

  async function opzioniEsercizio(e) {
    const nonFatte = e.serie.filter(s => !s.fatta).length;
    const v = await menu(e.nome, [
      { testo: '+ Aggiungi una serie', valore: 'piu' },
      nonFatte ? { testo: '− Togli una serie', valore: 'meno' } : null,
      { testo: '+ Esercizio solo per oggi', valore: 'extra' },
    ].filter(Boolean));
    if (v === 'piu') {
      const ultima = e.serie.at(-1);
      e.serie.push({ kg: ultima?.kg ?? null, rip: e.target.ripetizioni, fatta: false, proposto: ultima?.kg ?? null });
    }
    if (v === 'meno') {
      const j = e.serie.map(s => s.fatta).lastIndexOf(false);
      e.serie.splice(j, 1);
      if (!e.serie.length) a.esercizi.splice(a.esercizi.indexOf(e), 1), a.esercizioCorrente = Math.max(0, a.esercizioCorrente - 1);
    }
    if (v === 'extra') {
      const nuovo = await chiediEsercizioExtra();
      if (nuovo) { a.esercizi.splice(a.esercizi.indexOf(e) + 1, 0, esercizioDaScheda(nuovo, storico, true)); a.esercizioCorrente = a.esercizi.indexOf(e) + 1; }
    }
    if (v) { await salva(); disegna(); }
  }

  function chiediEsercizioExtra() {
    return foglio(chiudi => {
      const es = { nome: '', attrezzo: 'macchina', serie: 3, ripetizioni: 10, tipoRip: 'fisse', perLato: false, salto: stato.impostazioni.saltoPredefinito };
      const noti = [...new Map(storico.flatMap(x => x.esercizi).map(x => [x.chiave, x])).values()];
      const nome = h('input', { class: 'campo', placeholder: 'Nome esercizio', list: 'noti-extra', autocomplete: 'off', maxlength: 60 });
      const seg = segmentato(ATTREZZI, es.attrezzo, v => { es.attrezzo = v; }, 'parole tre');
      nome.addEventListener('input', () => {
        es.nome = nome.value;
        const noto = noti.find(n => n.chiave === chiaveEsercizio(nome.value));
        if (noto) { es.attrezzo = noto.attrezzo; seg.imposta(noto.attrezzo); }
      });
      return [
        h('h2', { class: 't-m' }, 'Esercizio solo per oggi'),
        h('p', { class: 't-s' }, 'Non cambia la scheda.'),
        nome, h('datalist', { id: 'noti-extra' }, noti.map(n => h('option', { value: n.nome }))),
        seg,
        h('div', { class: 'gruppo due', style: { marginTop: 0 } },
          stepper(es.serie, 1, 10, 'Serie', v => { es.serie = v; }),
          stepper(es.ripetizioni, 1, 50, 'Ripetizioni', v => { es.ripetizioni = v; })),
        h('div', { class: 'azioni' },
          h('button', { class: 'btn btn-main', onclick: () => {
            es.nome = nome.value.trim().replace(/\s+/g, ' ');
            if (!es.nome) { avviso('Scrivi il nome dell\'esercizio'); return; }
            chiudi(es);
          } }, 'Aggiungi'),
          h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Annulla')),
      ];
    });
  }

  async function termina() {
    const mancanti = a.esercizi.reduce((t, e) => t + e.serie.filter(s => !s.fatta).length, 0);
    const fatte = a.esercizi.reduce((t, e) => t + e.serie.filter(s => s.fatta).length, 0);
    if (!fatte) {
      if (await conferma({ titolo: 'Annullare l\'allenamento?', testo: 'Non hai ancora segnato nessuna serie: non verrà salvato niente.', ok: 'Annulla l\'allenamento', annulla: 'Continua ad allenarti', pericolo: true })) {
        await db.eliminaAllenamento(a.id); vai('#/allena');
      }
      return;
    }
    if (mancanti && !(await conferma({
      titolo: 'Terminare l\'allenamento?',
      testo: `${mancanti} ${mancanti === 1 ? 'serie non fatta non verrà salvata' : 'serie non fatte non verranno salvate'}.`,
      ok: 'Termina', annulla: 'Continua ad allenarti',
    }))) return;

    const prima = storico;
    a.esercizi = a.esercizi.map(e => ({ ...e, serie: e.serie.filter(s => s.fatta).map(({ proposto, ...s }) => s) })).filter(e => e.serie.length);
    a.stato = 'finito'; a.fine = new Date().toISOString();
    await salva();
    clearInterval(orologio); rilascia();
    root.replaceChildren(...riepilogo(a, prima));
    window.scrollTo(0, 0);
  }

  disegna();
}

/* ---------- riepilogo ---------- */
function riepilogo(a, prima) {
  const serie = a.esercizi.reduce((t, e) => t + e.serie.length, 0);
  const record_ = [], migliorati = [];
  for (const e of a.esercizi) {
    const r = record(prima, e.chiave, e.attrezzo);
    const corpo = e.attrezzo === 'corpo';
    const best = e.serie.reduce((m, s) => (corpo ? s.rip > m.rip : s.kg > m.kg || (s.kg === m.kg && s.rip > m.rip)) ? s : m, e.serie[0]);
    const battuto = r && (corpo ? best.rip > r.rip : best.kg > r.kg || (best.kg === r.kg && best.rip > r.rip));
    if (battuto) record_.push({ nome: e.nome, testo: corpo ? `${best.rip} ripetizioni` : `${fmtKg(best.kg)} kg × ${best.rip}` });
    else if (e.ultima) {
      const maxOra = Math.max(...e.serie.map(s => corpo ? s.rip : s.kg));
      const maxPrima = Math.max(...e.ultima.map(s => corpo ? s.rip : s.kg));
      if (maxOra > maxPrima) migliorati.push(e.nome);
    }
  }
  return [
    h('section', { class: 'riepilogo' },
      h('div', { class: 'tre-luci', 'aria-hidden': 'true' }, h('b'), h('b'), h('b')),
      h('h1', { class: 't-l' }, 'Allenamento finito'),
      h('p', { class: 't-s' }, `Giorno ${a.giornoLettera}, ${a.giornoNome}`),
      h('div', { class: 'numeri' },
        h('div', {}, h('b', {}, durata(a.inizio, a.fine)), h('span', { class: 't-s' }, 'durata')),
        h('div', {}, h('b', {}, String(serie)), h('span', { class: 't-s' }, 'serie')),
        h('div', {}, h('b', { class: record_.length ? 'giallo' : '' }, String(record_.length)), h('span', { class: 't-s' }, record_.length === 1 ? 'record' : 'record'))),
      record_.length ? h('div', { class: 'gruppo' }, h('h2', { class: 't-m' }, 'Nuovi record'),
        record_.map(r => h('div', { class: 'voce' }, h('span', {}, r.nome), h('b', { class: 'giallo' }, r.testo)))) : null,
      migliorati.length ? h('div', { class: 'gruppo' }, h('h2', { class: 't-m' }, 'Meglio dell\'ultima volta'),
        migliorati.map(n => h('div', { class: 'voce' }, h('span', {}, n), h('span', { class: 'su' }, '▲')))) : null),
    h('div', { class: 'spazio' }),
    h('a', { class: 'btn btn-main largo', href: '#/progressi', style: { marginTop: '22px' } }, 'Vedi i progressi'),
    h('a', { class: 'btn-testo', href: '#/allena', style: { alignSelf: 'center', color: 'var(--ferro)' } }, 'Torna ad Allena'),
  ];
}
