// Lettura della scheda dal PDF della palestra, senza AI: regole fisse sul testo.
// Il PDF viene prima trasformato in pezzi di testo con posizione (pdf.js), poi in righe.
import { chiaveEsercizio } from './formati.js';

/* ---------- testo ---------- */
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const maiuscola = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

// pezzi: [{ p: pagina, x, y, s: testo }] → righe di testo dall'alto in basso, da sinistra a destra
export function righeDaPezzi(pezzi, tolleranza = 3) {
  const ordinati = pezzi.filter(t => String(t.s).trim()).slice().sort((a, b) => a.p - b.p || b.y - a.y);
  const righe = [];
  for (const t of ordinati) {
    const ultima = righe.at(-1);
    if (ultima && ultima.p === t.p && Math.abs(ultima.y - t.y) <= tolleranza) ultima.pezzi.push(t);
    else righe.push({ p: t.p, y: t.y, pezzi: [t] });
  }
  return righe.map(r => r.pezzi.sort((a, b) => a.x - b.x).map(t => String(t.s).trim()).join(' ').replace(/\s+/g, ' '));
}

/* ---------- regole ---------- */
const RE_SERIE = /(^|[^\d.,])(\d{1,2})\s*[x×]\s*(max)?\s*(\d{1,3})?(?:\s*[-–/]\s*(\d{1,3}))?/i;
const RE_LATO = /(dx\s*[/-]?\s*sx|sx\s*[/-]?\s*dx|\bmono\b|unilateral|per lato)/i;
const RE_GIORNO = /^(?:w\s*(\d{1,2})|(?:giorno|day|allenamento|seduta|workout)\s*([a-z]|\d{1,2})|([a-f]))(?=$|[\s:.)–-])(.*)$/i;
const RE_PROMEMORIA = /(mobilit|riscald|warm ?up|defatic|stretch|cardio|cyclette|tapis)/i;

const REGOLE_ATTREZZO = [
  ['ez', /\bez\b/],
  ['cavo', /\b(cav[oi]|fune|pulley|lat machine|pull ?down|push ?down|face ?pull|crossover|cable)\b/],
  ['manubri', /\bma[nu]{1,3}bri[o]?\b/],
  ['bilanciere', /\b(bilanciere|squat|stacc[oh]i?|military|panca piana|hip thrust)\b/],
  ['macchina', /\b(press|pressa|machine|macchina|leg extension|leg curl|adductor|abductor|adduttori|abduttori|pectoral|peck deck|pec deck|hack|calf|smith)\b/],
  ['corpo', /\b(trazioni|push ?up|piegamenti|dips?|plank|crunch|sit ?up|affondi|burpee|leg raise|chin ?up|pull ?up)\b/],
];
export function indovinaAttrezzo(nome) {
  const n = norm(nome);
  return REGOLE_ATTREZZO.find(([, re]) => re.test(n))?.[0] ?? null;
}

const SALTO_BASE = { macchina: 5, cavo: 2.5, manubri: 2, bilanciere: 2.5, ez: 2.5, corpo: 2.5 };
export function indovinaSalto(nome, attrezzo) {
  const n = norm(nome);
  if (attrezzo === 'manubri' && /\b(curl|alzate|laterali|croci|french|kick ?back)\b/.test(n)) return 1;
  if (attrezzo === 'cavo' && /\b(alzate|laterali)\b/.test(n)) return 1.25;
  if (attrezzo === 'cavo' && /\b(pulley|lat machine|pull ?down|rematore|row)\b/.test(n)) return 5;
  return SALTO_BASE[attrezzo] ?? 2.5;
}

// in ordine: il primo gruppo che corrisponde vince (es. "leg curl" è gambe, non bicipiti)
const MUSCOLI = [
  ['addome', /\b(crunch|plank|addom\w*|sit ?up|leg raise|russian twist|ab wheel)\b/],
  ['gambe', /\b(leg|squat|affondi|adductor|abductor|addutt\w*|abdutt\w*|calf|polpacc\w*|hip thrust|glute\w*|pressa|hack|bulgar\w*)\b/],
  ['spalle', /\b(alzate|military|lento|shoulder|face ?pull|arnold|tirate)\b|\bpanca\b.*\b[6-8]\d\b/],
  ['dorso', /\b(trazioni|pulley|rematore|lat|pull ?down|row|pull ?over|stacc\w*|chin ?up|pull ?up|iperest\w*)\b/],
  ['tricipiti', /\b(push ?down|french|tricip\w*|dips?|kick ?back|presa stretta|skull)\b/],
  ['bicipiti', /\b(curl|bicip\w*|hammer|martello)\b/],
  ['petto', /\b(chest|croci|panca|spinte|pector\w*|peck|pec deck|push ?up|piegamenti|crossover|distensioni)\b/],
];
export function nomeGiorno(nomi) {
  const gruppi = [];
  for (const nome of nomi) {
    const n = norm(nome);
    const g = MUSCOLI.find(([, re]) => re.test(n))?.[0];
    if (g && !gruppi.includes(g)) gruppi.push(g);
  }
  if (!gruppi.length) return null;
  const testo = gruppi.length === 1 ? gruppi[0] : `${gruppi.slice(0, -1).join(', ')} e ${gruppi.at(-1)}`;
  return maiuscola(testo);
}

/* ---------- nomi già usati ---------- */
const PAROLE_VUOTE = new Set(['a', 'al', 'alla', 'alle', 'ai', 'agli', 'allo', 'con', 'di', 'da', 'del', 'della', 'dei', 'in', 'su', 'sul', 'sulla', 'e', 'il', 'la', 'le', 'lo', 'i', 'gli']);
const SPECIALI = ['mono'];
const parole = (s) => norm(s).split(' ').filter(p => p && !PAROLE_VUOTE.has(p));

function distanza(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
const simili = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && !/\d/.test(a + b) && distanza(a, b) <= 1);
const stessi = (a, b) => a.length === b.length && a.every(x => b.includes(x));

// Cerca fra gli esercizi già usati quello che ha (quasi) lo stesso nome. Numeri (30°, 45°) e "mono" devono coincidere.
export function abbinaNome(nome, noti = []) {
  const a = parole(nome);
  if (!a.length) return null;
  let migliore = null, punti = 0;
  for (const noto of noti) {
    const b = parole(noto.nome);
    if (!b.length) continue;
    if (!stessi(a.filter(p => /^\d+$/.test(p)), b.filter(p => /^\d+$/.test(p)))) continue;
    if (SPECIALI.some(s => a.includes(s) !== b.includes(s))) continue;
    let p;
    if (a.join('') === b.join('')) p = 1;
    else {
      const liberi = [...b];
      let uguali = 0;
      for (const x of a) { const i = liberi.findIndex(y => simili(x, y)); if (i >= 0) { uguali++; liberi.splice(i, 1); } }
      p = uguali / Math.max(a.length, b.length);
    }
    if (p >= 0.75 && p > punti) { migliore = noto; punti = p; }
  }
  return migliore;
}

/* ---------- scheda ---------- */
const pulisciNome = (s) => s.replace(/^\s*\d{1,2}\s*[.)]\s+/, '').replace(/[*…]|\.{2,}/g, ' ').replace(/[\s:–-]+$/, '').replace(/^[\s:–-]+/, '').replace(/\s+/g, ' ').trim();

function nomeScheda(nomeFile, righeTitolo, oggi) {
  for (const t of [nomeFile ?? '', ...righeTitolo]) {
    const m = t.match(/scheda\s*(\d+(?:[.,]\d+)*)/i);
    if (m) { const num = m[1].replace(',', '.'); return { id: `scheda-${num.replace(/\./g, '-')}`, nome: `Scheda ${num}` }; }
  }
  const p = (n) => String(n).padStart(2, '0');
  return {
    id: `scheda-${oggi.getFullYear()}${p(oggi.getMonth() + 1)}${p(oggi.getDate())}`,
    nome: `Scheda del ${p(oggi.getDate())}/${p(oggi.getMonth() + 1)}/${oggi.getFullYear()}`,
  };
}

// righe: testo del PDF; noti: esercizi già usati ({ nome, attrezzo, salto }) dal più recente;
// esistenti: schede già sul telefono ({ id, versione }).
// Restituisce { scheda, avvisi: { [idEsercizio]: [...] }, ignorate: [righe non capite] }.
export function leggiScheda(righe, { nomeFile = '', noti = [], esistenti = [], oggi = new Date() } = {}) {
  const giorni = [], ignorate = [], titolo = [], avvisi = {};
  const promemoria = {};
  let settimane = 0, giorno = null, sospesa = null;
  const nuovoGiorno = (id, nome = '') => {
    if (sospesa) ignorate.push(sospesa);
    giorno = { id, nome, esercizi: [] }; giorni.push(giorno); sospesa = null;
  };

  for (const grezza of righe) {
    const riga = grezza.trim();
    if (!riga || /^[\d\s.…'"]+$/.test(riga)) continue;
    const serie = riga.match(RE_SERIE);
    const valida = serie && (serie[3] || serie[4]);

    if (!valida) {
      const g = riga.match(RE_GIORNO);
      if (g) {
        const resto = g[4].replace(/^[\s:.)–-]+/, '').trim();
        const numeri = resto.match(/^[\d\s]+$/) ? resto.split(/\s+/).map(Number) : [];
        if (numeri.length) settimane = Math.max(settimane, ...numeri.filter(n => n <= 52));
        nuovoGiorno(g[1] ? `w${g[1]}` : `g${giorni.length + 1}`, numeri.length ? '' : maiuscola(pulisciNome(resto)));
        continue;
      }
      if (!giorno) { titolo.push(riga); continue; }
      if (RE_PROMEMORIA.test(riga)) {
        const chiave = giorno.esercizi.length ? 'fine' : 'inizio';
        promemoria[chiave] ??= maiuscola(pulisciNome(riga));
        continue;
      }
      if (sospesa) ignorate.push(sospesa);
      sospesa = riga;   // potrebbe essere il nome di un esercizio andato a capo
      continue;
    }

    if (!giorno) nuovoGiorno('g1');
    let nomePdf = pulisciNome(riga.slice(0, serie.index + serie[1].length));
    if (!nomePdf && sospesa) { nomePdf = pulisciNome(sospesa); sospesa = null; }
    if (sospesa) { ignorate.push(sospesa); sospesa = null; }
    if (!nomePdf) { ignorate.push(riga); continue; }

    const id = `${giorno.id}-${giorno.esercizi.length + 1}`;
    const note = [];
    let nSerie = Number(serie[2]), rip = serie[4] ? Number(serie[4]) : 10;
    const max = !!serie[3];
    if (!serie[4]) note.push({ tipo: 'ripetizioni' });
    if (serie[5]) note.push({ tipo: 'intervallo', testo: `${serie[4]}-${serie[5]}` });
    if (nSerie < 1 || nSerie > 10 || rip < 1 || rip > 50) {
      nSerie = Math.min(10, Math.max(1, nSerie)); rip = Math.min(50, Math.max(1, rip));
      note.push({ tipo: 'limiti' });
    }

    const noto = abbinaNome(nomePdf, noti);
    let nome, attrezzo, salto;
    if (noto) {
      nome = noto.nome;
      attrezzo = noto.attrezzo ?? indovinaAttrezzo(nomePdf) ?? 'macchina';
      salto = noto.salto ?? indovinaSalto(nomePdf, attrezzo);
      if (chiaveEsercizio(noto.nome) !== chiaveEsercizio(nomePdf)) note.unshift({ tipo: 'nome', pdf: nomePdf });
    } else {
      nome = maiuscola(nomePdf);
      attrezzo = indovinaAttrezzo(nomePdf);
      if (!attrezzo) { attrezzo = 'macchina'; note.push({ tipo: 'attrezzo' }); }
      salto = indovinaSalto(nomePdf, attrezzo);
    }
    giorno.esercizi.push({ id, nome, attrezzo, serie: nSerie, ripetizioni: rip, tipoRip: max ? 'max' : 'fisse', perLato: RE_LATO.test(riga), salto, note: '' });
    if (note.length) avvisi[id] = note;
  }
  if (sospesa) ignorate.push(sospesa);

  const conEsercizi = giorni.filter(g => g.esercizi.length);
  if (!conEsercizi.length) throw new Error('Non ho trovato esercizi in questo PDF (righe tipo "panca piana 3x8")');
  conEsercizi.forEach((g, i) => {
    g.lettera = String.fromCharCode(65 + i);
    g.nome = g.nome || nomeGiorno(g.esercizi.map(e => e.nome)) || `Giorno ${g.lettera}`;
  });

  const { id, nome } = nomeScheda(nomeFile, titolo, oggi);
  const versioni = esistenti.filter(s => s.id === id).map(s => s.versione);
  const scheda = {
    id, nome,
    versione: versioni.length ? Math.max(...versioni) + 1 : 1,
    ...(settimane ? { settimane } : {}),
    ...(promemoria.inizio || promemoria.fine ? { promemoria: { inizio: promemoria.inizio ?? '', fine: promemoria.fine ?? '' } } : {}),
    giorni: conEsercizi.map(({ id, lettera, nome, esercizi }) => ({ id, lettera, nome, esercizi })),
  };
  return { scheda, avvisi, ignorate };
}
