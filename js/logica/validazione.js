// Validazione di schede e backup importati.

export const ATTREZZI = ['bilanciere', 'ez', 'manubri', 'macchina', 'cavo', 'corpo'];
export const TIPI_RIP = ['fisse', 'max'];
export const SALTI = [1, 1.25, 2, 2.5, 5];

const oggetto = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const testo = (s) => typeof s === 'string' && s.trim() !== '';
const intero = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function validaScheda(o) {
  const errori = [];
  if (!oggetto(o)) return { ok: false, errori: ['Il file non contiene una scheda'] };
  if (!testo(o.id)) errori.push('Manca l\'id della scheda');
  if (!testo(o.nome)) errori.push('Manca il nome della scheda');
  if (!intero(o.versione, 1, 9999)) errori.push('Versione della scheda non valida');
  if (o.settimane != null && !intero(o.settimane, 1, 52)) errori.push('Numero di settimane non valido');
  if (!Array.isArray(o.giorni) || o.giorni.length === 0) {
    errori.push('La scheda non ha giorni');
    return { ok: false, errori };
  }
  o.giorni.forEach((g, gi) => {
    const dove = `giorno ${gi + 1}`;
    if (!oggetto(g)) { errori.push(`Il ${dove} non è valido`); return; }
    if (!testo(g.id) || !testo(g.nome)) errori.push(`Al ${dove} mancano id o nome`);
    if (!Array.isArray(g.esercizi)) { errori.push(`Il ${dove} non ha la lista esercizi`); return; }
    g.esercizi.forEach((e, ei) => {
      const d = `${dove}, esercizio ${ei + 1}`;
      if (!oggetto(e)) { errori.push(`${d}: non valido`); return; }
      if (!testo(e.id) || !testo(e.nome)) errori.push(`${d}: mancano id o nome`);
      if (!ATTREZZI.includes(e.attrezzo)) errori.push(`${d}: attrezzo "${e.attrezzo}" sconosciuto`);
      if (!TIPI_RIP.includes(e.tipoRip)) errori.push(`${d}: tipo di ripetizioni non valido`);
      if (!intero(e.serie, 1, 10)) errori.push(`${d}: serie fuori da 1–10`);
      if (!intero(e.ripetizioni, 1, 50)) errori.push(`${d}: ripetizioni fuori da 1–50`);
      if (!SALTI.includes(e.salto)) errori.push(`${d}: salto di peso non ammesso`);
    });
  });
  return { ok: errori.length === 0, errori };
}

export function validaBackup(o) {
  const vuoto = { schede: 0, allenamenti: 0, dal: null, al: null };
  if (!oggetto(o) || o.app !== 'gym') {
    return { ok: false, errori: ['Questo file non è un backup di Gym'], riepilogo: vuoto };
  }
  if (o.formato !== 1) return { ok: false, errori: ['Backup creato da una versione più recente dell\'app'], riepilogo: vuoto };
  const errori = [];
  if (!Array.isArray(o.schede)) errori.push('Il backup non contiene le schede');
  if (!Array.isArray(o.allenamenti)) errori.push('Il backup non contiene gli allenamenti');
  if (o.impostazioni != null && !oggetto(o.impostazioni)) errori.push('Impostazioni non valide');
  if (errori.length) return { ok: false, errori, riepilogo: vuoto };
  o.schede.forEach((s, i) => {
    const r = validaScheda(s);
    if (!r.ok) errori.push(`Scheda ${i + 1}: ${r.errori[0]}`);
  });
  const numero = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  o.allenamenti.forEach((a, i) => {
    const valido = oggetto(a) && testo(a.id) && testo(a.inizio) && Array.isArray(a.esercizi) &&
      a.esercizi.every(e => oggetto(e) && testo(e.chiave) && testo(e.nome) && Array.isArray(e.serie) &&
        e.serie.every(s => oggetto(s) && (s.kg === null || numero(s.kg)) && numero(s.rip)));
    if (!valido) errori.push(`Allenamento ${i + 1} non valido`);
  });
  const date = errori.length ? [] : o.allenamenti.map(a => a.inizio.slice(0, 10)).sort();
  return {
    ok: errori.length === 0, errori,
    riepilogo: { schede: o.schede.length, allenamenti: o.allenamenti.length, dal: date[0] ?? null, al: date.at(-1) ?? null },
  };
}
