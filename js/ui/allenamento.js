// Allenamento in corso: una serie alla volta, carichi dell'ultima volta, luci dei giudici, riepilogo.
import { h, svg, vai, conferma, menu, foglio, avviso, icona } from './dom.js';
import * as db from '../db.js';
import { alUscire } from '../app.js';
import { stato } from '../stato.js';
import { ultimaVolta, proposta, record, spostaCarico, spostaSerie, caricoPerTutte, chiudiEsercizio } from '../logica/storico.js';
import { chiaveEsercizio, fmtKg, parseKg } from '../logica/formati.js';
import { svgCarico } from '../viz/carico.js';
import { segmentato, stepper, ATTREZZI } from './controlli.js';

// Promemoria per la volta dopo: al massimo uno dei due, più un appunto libero.
const PROSSIMA = { meglio: 'Puoi fare di meglio', resta: 'Tieniti su questo peso' };

/* ---------- creazione ---------- */
function esercizioDaScheda(e, allenamenti, soloOggi = false) {
  const chiave = chiaveEsercizio(e.nome);
  const ult = ultimaVolta(allenamenti, chiave);
  const p = proposta(ult, e);
  return {
    chiave, nome: e.nome, attrezzo: e.attrezzo,
    target: { serie: e.serie, ripetizioni: e.ripetizioni, tipoRip: e.tipoRip },
    perLato: !!e.perLato, salto: e.salto, note: e.note ?? '', soloOggi,
    ultima: ult?.serie ?? null,
    consiglio: ult ? { prossima: ult.prossima, appunto: ult.appunto } : null,   // lasciato l'ultima volta
    prossima: null, appunto: '',                                                // da lasciare per la prossima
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
const completato = (e) => !!e.fatto || (e.serie.length > 0 && e.serie.every(s => s.fatta));
const durata = (da, a = new Date()) => {
  const s = Math.max(0, Math.floor((new Date(a) - new Date(da)) / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`;
};
const PASSO_SERIE = 2.5;   // − e + sulla singola serie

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
let correggi = false;   // si è tornati su un esercizio già fatto per correggerlo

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
        onclick: () => { a.esercizioCorrente = i; correggi = completato(x); salva(); disegna(); },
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
        h('h1', { class: 't-l es-titolo' }, e.nome)),
      h('div', { class: 'rec-mini' }, rec
        ? [h('span', { class: 't-s' }, 'Record'), h('b', {}, e.attrezzo === 'corpo' ? `${rec.rip} rip` : `${fmtKg(rec.kg)} kg`)]
        : null),
      h('button', { class: 'btn btn-ico btn-vuoto', 'aria-label': 'Opzioni esercizio', onclick: () => opzioniEsercizio(e) }, icona('altro'))));
    nodi.push(obiettivo(e));
    if (e.note) nodi.push(h('p', { class: 't-s nota' }, e.note));

    if (tutto && !correggi) nodi.push(pannelloFinale());
    else nodi.push(consiglio(e), pannelloEsercizio(e, iEs));

    // prossimo esercizio
    const succ = a.esercizi.findIndex((x, i) => i > iEs && !completato(x));
    if (succ > 0 && !tutto) {
      nodi.push(h('button', { class: 'prossimo', onclick: () => { a.esercizioCorrente = succ; correggi = false; salva(); disegna(); } },
        h('span', { class: 'cresci' }, h('span', { class: 't-s' }, 'Poi'), ' ', h('b', {}, a.esercizi[succ].nome)), h('span', { class: 'chev' }, '›')));
    }
    return nodi.filter(Boolean);
  }

  // Serie e ripetizioni da fare, in grande
  function obiettivo(e) {
    const max = e.target.tipoRip === 'max';
    return h('div', { class: 'obiettivo' },
      h('div', { class: 'ob-num' }, h('b', {}, String(e.serie.length)), h('span', {}, 'serie')),
      h('span', { class: 'ob-per', 'aria-hidden': 'true' }, '×'),
      h('div', { class: 'ob-num' }, h('b', {}, String(e.target.ripetizioni)), h('span', {}, max ? 'ripetizioni max' : 'ripetizioni')),
      h('div', { class: 'ob-tag' },
        e.perLato ? h('span', {}, 'per lato') : null,
        e.soloOggi ? h('span', {}, 'solo oggi') : null));
  }

  // Quello che ti sei lasciato scritto l'ultima volta
  function consiglio(e) {
    const { prossima, appunto } = e.consiglio ?? {};
    if (!PROSSIMA[prossima] && !appunto) return null;
    return h('div', { class: 'consiglio' + (PROSSIMA[prossima] ? ' ' + prossima : '') },
      h('span', { class: 't-s' }, "Dall'ultima volta"),
      PROSSIMA[prossima] ? h('b', {}, PROSSIMA[prossima]) : null,
      appunto ? h('p', {}, appunto) : null);
  }

  // Due spunte (una esclude l'altra) e una nota libera, per la prossima volta
  function perLaProssima(e) {
    const spunte = Object.entries(PROSSIMA).map(([valore, testo]) =>
      h('button', { class: 'spunta', role: 'checkbox', 'aria-checked': String(e.prossima === valore), onclick: () => {
        e.prossima = e.prossima === valore ? null : valore;
        spunte.forEach((b, i) => b.setAttribute('aria-checked', String(Object.keys(PROSSIMA)[i] === e.prossima)));
        salva();
      } }, h('span', { class: 'casella', 'aria-hidden': 'true' }, icona('spunta')), h('span', {}, testo)));
    return h('div', { class: 'per-prossima', role: 'group', 'aria-label': 'Per la prossima volta' },
      h('span', { class: 't-m' }, 'Per la prossima volta'),
      h('div', { class: 'spunte' }, spunte),
      h('textarea', { class: 'campo', rows: 2, maxlength: 300, 'aria-label': 'Nota per la prossima volta', placeholder: 'Scrivi una nota (facoltativa)',
        oninput: ev => { e.appunto = ev.target.value; salva(); } }, e.appunto ?? ''));
  }

  // Tastierino numerico al posto di un pulsante: alla chiusura chiama fatto(numero | null, nonValido).
  function tastierino(pulsante, valore, classe, fatto) {
    const input = h('input', { class: 'kg-input ' + classe, inputmode: 'decimal', enterkeyhint: 'done', 'aria-label': 'Chili', value: valore == null ? '' : fmtKg(valore) });
    input.addEventListener('blur', () => {
      const n = parseKg(input.value);
      const nonValido = n == null && input.value.trim() !== '';
      if (nonValido) avviso('Numero non valido: scrivi per esempio 82,5');
      input.replaceWith(pulsante);
      fatto(n, nonValido);
    }, { once: true });
    input.addEventListener('keydown', ev => { if (ev.key === 'Enter') input.blur(); });
    pulsante.replaceWith(input);
    input.focus();
    input.setSelectionRange(0, input.value.length);
  }

  function pannelloEsercizio(e, iEs) {
    const corpo = e.attrezzo === 'corpo';
    const passo = e.salto || 2.5;
    const fatto = completato(e);
    let kgNonValido = false;

    const valoreKg = h('span', { class: 't-xl kg-val' });
    const pulsKg = h('button', { class: 'kg-btn', 'aria-label': 'Scrivi i kg per tutte le serie' }, valoreKg, h('span', { class: 'unit kg-unit' }, corpo ? 'kg extra' : 'kg'));
    const vizBox = h('div', { class: 'viz-box' });
    const etichetta = h('span', { class: 't-s' });
    const delta = h('span', { class: 't-s' });
    const righe = h('div', { class: 'righe-serie' });

    const principale = () => e.serie[0]?.kg ?? null;
    const uguali = () => e.serie.every(x => x.kg === e.serie[0].kg);

    const aggiorna = (animazione = true) => {
      const kg = principale();
      valoreKg.textContent = kg == null ? '—' : fmtKg(kg);
      const lun = valoreKg.textContent.length;
      valoreKg.style.fontSize = lun >= 5 ? '46px' : lun === 4 ? '54px' : '';
      if (animazione) { valoreKg.classList.remove('bump'); void valoreKg.offsetWidth; valoreKg.classList.add('bump'); }
      const v = svgCarico(e.attrezzo, kg, stato.impostazioni);
      vizBox.replaceChildren(...(v ? [svg(v.svg)] : []));
      etichetta.textContent = v ? v.etichetta : (corpo ? 'Corpo libero' : 'Scrivi il carico');
      const ult = e.ultima?.[0];
      if (ult && kg != null) {
        const d = Math.round((kg - ult.kg) * 100) / 100;
        delta.textContent = d > 0 ? `+${fmtKg(d)} kg` : d < 0 ? `−${fmtKg(-d)} kg` : "Come l'ultima volta";
        delta.className = 't-s ' + (d > 0 ? 'su' : d < 0 ? 'giu' : '');
      } else delta.textContent = '';
      righe.replaceChildren(...e.serie.map(rigaSerie));
    };
    const cambia = (serie) => { e.serie = serie; aggiorna(); salva(); };

    function rigaSerie(x, i) {
      const ult = e.ultima ? (e.ultima[i] ?? e.ultima.at(-1)) : null;
      const kgTesto = x.kg == null ? '—' : fmtKg(x.kg);
      const kgBtn = h('button', { class: 'peso-v' + (kgTesto.length >= 5 ? ' lungo' : ''), 'aria-label': `Scrivi i kg della serie ${i + 1}` }, kgTesto);
      const spostaKg = (d) => { e.serie = spostaSerie(e.serie, i, d); kgNonValido = false; salva(); aggiorna(false); };
      kgBtn.addEventListener('click', () => tastierino(kgBtn, x.kg, 'riga-input', (n, nonValido) => {
        kgNonValido = nonValido;
        if (n != null) { e.serie = e.serie.map((y, j) => j === i ? { ...y, kg: n } : y); salva(); }
        aggiorna(false);
      }));
      const rip = h('span', { class: 'riga-rip-v' + (x.rip === 0 ? ' zero' : '') }, String(x.rip));
      const cambiaRip = (d) => {
        x.rip = Math.max(0, Math.min(99, x.rip + d));
        rip.textContent = x.rip; rip.classList.toggle('zero', x.rip === 0); salva();
      };
      return h('div', { class: 'riga-serie' + (x.fatta ? ' fatta' : '') },
        h('span', { class: 'riga-n' }, String(i + 1)),
        h('div', { class: 'riga-peso', role: 'group', 'aria-label': `Kg della serie ${i + 1}` },
          h('button', { class: 'peso-btn', 'aria-label': `Serie ${i + 1}: ${fmtKg(PASSO_SERIE)} kg in meno`, onclick: () => spostaKg(-PASSO_SERIE) }, '−'),
          h('div', { class: 'peso-centro' }, kgBtn,
            h('span', { class: 'riga-ult' }, ult ? `prima ${fmtKg(ult.kg)}×${ult.rip}` : 'kg')),
          h('button', { class: 'peso-btn', 'aria-label': `Serie ${i + 1}: ${fmtKg(PASSO_SERIE)} kg in più`, onclick: () => spostaKg(PASSO_SERIE) }, '+')),
        h('div', { class: 'riga-rip', role: 'group', 'aria-label': `Ripetizioni della serie ${i + 1}` },
          h('button', { 'aria-label': `Serie ${i + 1}: una ripetizione in meno`, onclick: () => cambiaRip(-1) }, '−'),
          rip,
          h('button', { 'aria-label': `Serie ${i + 1}: una ripetizione in più`, onclick: () => cambiaRip(1) }, '+')));
    }

    pulsKg.addEventListener('click', () => tastierino(pulsKg, principale(), 't-xl', (n, nonValido) => {
      kgNonValido = nonValido;
      if (n != null) cambia(caricoPerTutte(e.serie, n)); else aggiorna(false);
    }));

    aggiorna(false);
    const ult = e.ultima;
    const ultimaTesto = !ult ? null
      : ult.every(x => x.kg === ult[0].kg) ? `${fmtKg(ult[0].kg)} kg` : ult.map(x => fmtKg(x.kg)).join(' / ');
    return h('section', { class: 'pannello' },
      h('div', { class: 'riga pann-testa' },
        h('span', { class: 't-m cresci' }, fatto ? "Correggi l'esercizio" : 'Carico'),
        h('span', { class: 't-s' }, ult ? ['La volta scorsa ', h('b', { class: 'chiaro' }, ultimaTesto)] : 'Prima volta')),
      h('div', { class: 'kg-riga' },
        h('button', { class: 'btn btn-tondo', 'aria-label': `Togli ${fmtKg(passo)} kg a tutte le serie`, onclick: () => cambia(spostaCarico(e.serie, -passo)) }, '−'),
        h('div', { class: 'kg-centro' }, pulsKg),
        h('button', { class: 'btn btn-tondo', 'aria-label': `Aggiungi ${fmtKg(passo)} kg a tutte le serie`, onclick: () => cambia(spostaCarico(e.serie, passo)) }, '+')),
      vizBox,
      h('div', { class: 'riga viz-meta' }, h('span', { class: 'cresci' }, etichetta), delta),
      h('div', { class: 'testa-righe', 'aria-hidden': 'true' }, h('span', {}, 'Serie'), h('span', {}, 'kg'), h('span', {}, 'Ripetizioni')),
      righe,
      perLaProssima(e),
      h('button', { class: 'btn btn-main largo serie-fatta', onclick: async (ev) => {
        if (kgNonValido) { kgNonValido = false; avviso('Controlla i kg: il numero scritto non era valido'); return; }
        if (e.serie.some(x => x.kg == null && x.rip > 0)) { avviso("Scrivi i kg prima di chiudere l'esercizio"); pulsKg.click(); return; }
        if (!e.serie.some(x => x.rip > 0)) { avviso('Nessuna serie con ripetizioni: metti almeno 1'); return; }
        ev.currentTarget.disabled = true;
        Object.assign(e, chiudiEsercizio(e, new Date().toISOString()));
        const prossimo = a.esercizi.findIndex((x, j) => j !== iEs && !completato(x));
        const correzione = fatto;
        correggi = false;
        if (!correzione && prossimo >= 0) a.esercizioCorrente = prossimo;
        await salva();
        if (correzione) { avviso('Esercizio corretto'); disegna(); return; }
        const valide = e.serie.filter(x => x.fatta).length;
        await luciGiudici(e.nome, prossimo >= 0 ? `${valide} serie valide. Prossimo: ${a.esercizi[prossimo].nome}` : `${valide} serie valide. Allenamento completato`);
        disegna();
      } }, svg('<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 12.5l5 5L20 6"/></svg>'), fatto ? 'Salva la correzione' : 'Esercizio fatto'));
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
    a.esercizi = a.esercizi.map(({ consiglio, ...e }) => ({ ...e, appunto: (e.appunto ?? '').trim(), serie: e.serie.filter(s => s.fatta).map(({ proposto, ...s }) => s) })).filter(e => e.serie.length);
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
