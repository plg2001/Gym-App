// Logica dello storico: ultima volta, proposta, record, grafici.
import { settimanaISO, chiaveEsercizio } from './formati.js';

const finiti = (allenamenti) =>
  allenamenti.filter(a => a.stato === 'finito').sort((a, b) => (a.inizio < b.inizio ? -1 : a.inizio > b.inizio ? 1 : 0));

const serieFatte = (e) => e.serie.filter(s => s.fatta).map(s => ({ kg: s.kg ?? 0, rip: s.rip ?? 0 }));

// Tutte le sessioni (in ordine cronologico) in cui l'esercizio ha almeno una serie fatta.
function sessioni(allenamenti, chiave) {
  const out = [];
  for (const a of finiti(allenamenti)) {
    for (const e of a.esercizi) {
      if (e.chiave !== chiave) continue;
      const serie = serieFatte(e);
      if (serie.length) out.push({ data: a.inizio, serie, target: e.target, attrezzo: e.attrezzo, nome: e.nome });
    }
  }
  return out;
}

export function ultimaVolta(allenamenti, chiave) {
  const s = sessioni(allenamenti, chiave);
  if (!s.length) return null;
  const { data, serie, target } = s.at(-1);
  return { data, serie, target };
}

export function proposta(ultima, es) {
  const n = es.serie;
  const corpo = es.attrezzo === 'corpo';
  if (!ultima || !ultima.serie.length) {
    return { serie: Array.from({ length: n }, () => ({ kg: corpo ? 0 : null, rip: es.ripetizioni })), salita: false };
  }
  const salita = !corpo && ultima.serie.length >= n && ultima.serie.slice(0, n).every(s => s.rip >= es.ripetizioni);
  const serie = Array.from({ length: n }, (_, i) => {
    const base = (ultima.serie[i] ?? ultima.serie.at(-1)).kg;
    return { kg: Math.round((base + (salita ? es.salto : 0)) * 100) / 100, rip: es.ripetizioni };
  });
  return { serie, salita };
}

export function record(allenamenti, chiave, attrezzo) {
  let best = null;
  for (const ses of sessioni(allenamenti, chiave)) {
    for (const s of ses.serie) {
      if (s.rip < 1) continue;
      const meglio = !best ||
        (attrezzo === 'corpo'
          ? s.rip > best.rip || (s.rip === best.rip && s.kg > best.kg)
          : s.kg > best.kg || (s.kg === best.kg && s.rip > best.rip));
      if (meglio) best = { kg: s.kg, rip: s.rip, data: ses.data };
    }
  }
  return best;
}

export function epley(kg, rip) {
  return kg * (1 + rip / 30);
}

const METRICHE = {
  carico: (serie) => Math.max(...serie.map(s => s.kg)),
  volume: (serie) => serie.reduce((t, s) => t + s.kg * s.rip, 0),
  massimale: (serie) => Math.max(...serie.map(s => epley(s.kg, s.rip))),
  ripetizioni: (serie) => Math.max(...serie.map(s => s.rip)),
};
// come si combinano più sessioni nella stessa settimana
const COMBINA = { carico: Math.max, volume: (a, b) => a + b, massimale: Math.max, ripetizioni: Math.max };

export function serieSettimanale(allenamenti, chiave, metrica) {
  const f = METRICHE[metrica], c = COMBINA[metrica];
  const mappa = new Map();
  for (const ses of sessioni(allenamenti, chiave)) {
    const w = settimanaISO(ses.data);
    const v = f(ses.serie);
    mappa.set(w, mappa.has(w) ? c(mappa.get(w), v) : v);
  }
  return [...mappa].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([settimana, valore]) => ({ settimana, valore: Math.round(valore * 100) / 100 }));
}

// Differenza di carico massimo tra l'ultima settimana e la prima disponibile nelle ultime `settimane`.
export function variazione(allenamenti, chiave, settimane = 4) {
  const ses = sessioni(allenamenti, chiave);
  if (ses.length < 2) return null;
  const ultima = new Date(ses.at(-1).data);
  const limite = new Date(ultima); limite.setDate(limite.getDate() - settimane * 7);
  const punti = serieSettimanale(ses.filter(s => new Date(s.data) > limite).map(s => ({
    stato: 'finito', inizio: s.data, esercizi: [{ chiave, serie: s.serie.map(x => ({ ...x, fatta: true })) }],
  })), chiave, 'carico');
  if (punti.length < 2) return null;
  return Math.round((punti.at(-1).valore - punti[0].valore) * 100) / 100;
}

export function elencoEsercizi(allenamenti) {
  const chiavi = new Set();
  for (const a of allenamenti) for (const e of a.esercizi) chiavi.add(e.chiave);
  const out = [];
  for (const chiave of chiavi) {
    const ses = sessioni(allenamenti, chiave);
    if (!ses.length) continue;
    const ult = ses.at(-1), prec = ses.at(-2);
    const corpo = ult.attrezzo === 'corpo';
    const misura = (x) => corpo ? Math.max(...x.serie.map(s => s.rip)) : Math.max(...x.serie.map(s => s.kg));
    const tendenza = !prec ? 'uguale' : misura(ult) > misura(prec) ? 'su' : misura(ult) < misura(prec) ? 'giu' : 'uguale';
    out.push({ chiave, nome: ult.nome, attrezzo: ult.attrezzo, ultimoKg: Math.max(...ult.serie.map(s => s.kg)), data: ult.data, tendenza });
  }
  return out.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
}

export function giornoProposto(scheda, allenamenti) {
  const ids = scheda.giorni.map(g => g.id);
  if (!ids.length) return null;
  const fatti = finiti(allenamenti).filter(a => ids.includes(a.giornoId));
  if (!fatti.length) return ids[0];
  const i = ids.indexOf(fatti.at(-1).giornoId);
  return ids[(i + 1) % ids.length];
}

export function settimanaScheda(scheda, oggi = new Date()) {
  if (!scheda.settimane || !scheda.attivataIl) return null;
  const [y, m, d] = scheda.attivataIl.slice(0, 10).split('-').map(Number);
  const inizio = new Date(y, m - 1, d);
  const giorni = Math.floor((new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()) - inizio) / 864e5);
  return Math.min(scheda.settimane, Math.max(1, Math.floor(giorni / 7) + 1));
}

// Dopo aver fatto la serie i, porta il suo carico alle serie successive non fatte:
// quelle vuote sempre, quelle ancora uguali alla proposta solo se la serie i è stata cambiata.
export function propagaCarico(serie, i) {
  const fatta = serie[i];
  const cambiata = fatta.kg !== fatta.proposto;
  return serie.map((x, j) => {
    if (j <= i || x.fatta) return x;
    if (x.kg == null) return { ...x, kg: fatta.kg };
    if (cambiata && x.kg === x.proposto && x.proposto === fatta.proposto) return { ...x, kg: fatta.kg };
    return x;
  });
}

const arrotonda = (n) => Math.round(n * 100) / 100;

// Sposta il carico di tutte le serie di `delta` kg (le serie vuote partono da 0, mai sotto 0).
export function spostaCarico(serie, delta) {
  return serie.map(s => ({ ...s, kg: Math.max(0, arrotonda((s.kg ?? 0) + delta)) }));
}

// Sposta di `delta` kg solo la serie i. Se è vuota parte dal carico della serie prima (o da 0); mai sotto 0.
export function spostaSerie(serie, i, delta) {
  const base = serie[i].kg ?? serie.slice(0, i).reverse().find(s => s.kg != null)?.kg ?? 0;
  return serie.map((s, j) => j === i ? { ...s, kg: Math.max(0, arrotonda(base + delta)) } : s);
}

// Stesso carico su tutte le serie.
export function caricoPerTutte(serie, kg) {
  return serie.map(s => ({ ...s, kg }));
}

// Chiude l'esercizio: fatte le serie con almeno una ripetizione e un carico.
export function chiudiEsercizio(e, ora) {
  return {
    ...e, fatto: true,
    serie: e.serie.map(s => (s.rip > 0 && s.kg != null) ? { ...s, fatta: true, ora } : { ...s, fatta: false }),
  };
}

// Data di inizio ("AAAA-MM-GG") che fa risultare oggi la settimana n della scheda.
export function inizioPerSettimana(n, oggi = new Date()) {
  const d = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - (Math.max(1, n) - 1) * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Progressi raggruppati per scheda: la attiva per prima, poi le archiviate (più recenti prima).
// Per ogni scheda: giorni → esercizi con i dati dei soli allenamenti di quella scheda, più gli esercizi "extra".
export function progressiPerScheda(schede, allenamenti) {
  const ordinate = [...schede].sort((a, b) =>
    (a.stato === 'attiva' ? -1 : b.stato === 'attiva' ? 1 : (b.archiviataIl ?? '').localeCompare(a.archiviataIl ?? '')));
  const out = [];
  for (const s of ordinate) {
    const suoi = allenamenti.filter(a => a.schedaId === s.id && a.schedaVersione === s.versione);
    const finiti_ = suoi.filter(a => a.stato === 'finito');
    if (s.stato !== 'attiva' && !finiti_.length) continue;
    const dati = new Map(elencoEsercizi(finiti_).map(e => [e.chiave, e]));
    const nellaScheda = new Set();
    // aggiunge record, massimale stimato e numero di sessioni (solo allenamenti di questa scheda)
    const completa = (d) => {
      const ses = sessioni(finiti_, d.chiave);
      return {
        ...d,
        record: record(finiti_, d.chiave, d.attrezzo) ?? undefined,
        massimale: Math.max(...ses.flatMap(x => x.serie.map(y => epley(y.kg, y.rip)))),
        sessioni: ses.length,
      };
    };
    const giorni = s.giorni.map(g => {
      const delGiorno = finiti_.filter(a => a.giornoId === g.id);
      return {
        id: g.id, lettera: g.lettera, nome: g.nome,
        allenamenti: delGiorno.length,
        ultimo: delGiorno.length ? delGiorno.map(a => a.inizio).sort().at(-1) : null,
        esercizi: g.esercizi.map(e => {
          const chiave = chiaveEsercizio(e.nome);
          nellaScheda.add(chiave);
          return dati.has(chiave) ? completa(dati.get(chiave)) : { chiave, nome: e.nome, attrezzo: e.attrezzo };
        }),
      };
    });
    const extra = [...dati.values()].filter(e => !nellaScheda.has(e.chiave)).map(completa);
    out.push({ id: s.id, versione: s.versione, nome: s.nome, stato: s.stato, attivataIl: s.attivataIl, archiviataIl: s.archiviataIl, allenamenti: finiti_.length, giorni, extra });
  }
  return out;
}
