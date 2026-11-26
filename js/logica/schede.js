// Operazioni immutabili sulla scheda: ogni funzione restituisce una scheda nuova.

const LETTERE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nuovoId = () => globalThis.crypto.randomUUID();
const clona = (o) => structuredClone(o);

function rilettera(s) {
  s.giorni.forEach((g, i) => { g.lettera = LETTERE[i] ?? String(i + 1); });
  return s;
}
function sposta(arr, da, a) {
  const [x] = arr.splice(da, 1);
  arr.splice(Math.max(0, Math.min(a, arr.length)), 0, x);
}
const giorno = (s, id) => s.giorni.find(g => g.id === id);

export function nuovoEsercizio(campi = {}) {
  return { id: nuovoId(), nome: 'Nuovo esercizio', attrezzo: 'macchina', serie: 3, ripetizioni: 8, tipoRip: 'fisse', perLato: false, salto: 2.5, note: '', ...campi };
}

export function nuovaSchedaVuota(nome) {
  return {
    id: 'scheda-' + nuovoId().slice(0, 8), nome, versione: 1, settimane: null,
    promemoria: { inizio: '', fine: '' },
    giorni: [{ id: nuovoId(), lettera: 'A', nome: 'Giorno A', esercizi: [] }],
  };
}

export function aggiungiGiorno(s0) {
  const s = clona(s0);
  s.giorni.push({ id: nuovoId(), lettera: '', nome: 'Nuovo giorno', esercizi: [] });
  return rilettera(s);
}

export function duplicaGiorno(s0, giornoId) {
  const s = clona(s0);
  const i = s.giorni.findIndex(g => g.id === giornoId);
  if (i < 0) return s;
  const copia = clona(s.giorni[i]);
  copia.id = nuovoId();
  copia.esercizi.forEach(e => { e.id = nuovoId(); });
  s.giorni.splice(i + 1, 0, copia);
  return rilettera(s);
}

export function eliminaGiorno(s0, giornoId) {
  const s = clona(s0);
  s.giorni = s.giorni.filter(g => g.id !== giornoId);
  return rilettera(s);
}

export function spostaGiorno(s0, da, a) {
  const s = clona(s0);
  sposta(s.giorni, da, a);
  return rilettera(s);
}

export function rinominaGiorno(s0, giornoId, nome) {
  const s = clona(s0);
  const g = giorno(s, giornoId);
  if (g) g.nome = nome;
  return s;
}

export function aggiungiEsercizio(s0, giornoId, es = {}) {
  const s = clona(s0);
  giorno(s, giornoId)?.esercizi.push(nuovoEsercizio(es));
  return s;
}

export function aggiornaEsercizio(s0, giornoId, esId, campi) {
  const s = clona(s0);
  const e = giorno(s, giornoId)?.esercizi.find(x => x.id === esId);
  if (e) Object.assign(e, campi);
  return s;
}

export function duplicaEsercizio(s0, giornoId, esId) {
  const s = clona(s0);
  const g = giorno(s, giornoId);
  const i = g ? g.esercizi.findIndex(e => e.id === esId) : -1;
  if (i >= 0) g.esercizi.splice(i + 1, 0, { ...clona(g.esercizi[i]), id: nuovoId() });
  return s;
}

export function eliminaEsercizio(s0, giornoId, esId) {
  const s = clona(s0);
  const g = giorno(s, giornoId);
  if (g) g.esercizi = g.esercizi.filter(e => e.id !== esId);
  return s;
}

export function spostaEsercizio(s0, giornoId, da, a) {
  const s = clona(s0);
  const g = giorno(s, giornoId);
  if (g) sposta(g.esercizi, da, a);
  return s;
}
