import { test } from 'node:test';
import { deepStrictEqual as deq, strictEqual as eq, ok } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { righeDaPezzi, leggiScheda, abbinaNome, indovinaAttrezzo, indovinaSalto, nomeGiorno } from '../js/logica/pdfScheda.js';
import { validaScheda } from '../js/logica/validazione.js';

const pezzi = JSON.parse(await readFile('test/fixture/pdf-scheda-7-1.json', 'utf8'));
const pubblicata = JSON.parse(await readFile('scheda.json', 'utf8'));
const NOME_FILE = 'scheda 7.1 rossi mario - Foglio1.pdf';
const notiDa = (s) => s.giorni.flatMap(g => g.esercizi);

test('i pezzi di testo diventano righe ordinate dall\'alto', () => {
  const righe = righeDaPezzi(pezzi);
  eq(righe[0], 'MARIO ROSSI');
  eq(righe[1], 'w1 1 2 3 4 5 6 7');
  eq(righe[3], "leg press mono* 3x8dxsx 120'' ...");
});

test('pezzi sulla stessa riga con altezze appena diverse restano insieme', () => {
  deq(righeDaPezzi([{ p: 1, x: 300, y: 500.4, s: '3x8' }, { p: 1, x: 50, y: 501, s: 'panca piana' }, { p: 1, x: 50, y: 480, s: 'w2' }]),
    ['panca piana 3x8', 'w2']);
});

test('il PDF della 7.1 dà la stessa scheda pubblicata (con lo storico dei nomi)', () => {
  const r = leggiScheda(righeDaPezzi(pezzi), { nomeFile: NOME_FILE, noti: notiDa(pubblicata) });
  const { scheda } = r;
  eq(scheda.id, 'scheda-7-1');
  eq(scheda.nome, 'Scheda 7.1');
  eq(scheda.versione, 1);
  eq(scheda.settimane, 7);
  deq(scheda.promemoria, pubblicata.promemoria);
  deq(scheda.giorni, pubblicata.giorni);
  ok(validaScheda(scheda).ok);
});

test('senza storico serie, ripetizioni, attrezzi e salti sono gli stessi', () => {
  const { scheda, avvisi } = leggiScheda(righeDaPezzi(pezzi), { nomeFile: NOME_FILE });
  const forma = (s) => s.giorni.map(g => [g.lettera, g.nome, g.esercizi.map(e => [e.serie, e.ripetizioni, e.tipoRip, e.perLato, e.attrezzo, e.salto])]);
  deq(forma(scheda), forma(pubblicata));
  eq(scheda.giorni[0].esercizi[0].nome, 'Leg press mono');
  eq(scheda.giorni[2].esercizi[5].nome, 'Facepull');
  deq(Object.keys(avvisi), []);
});

test('i nomi riconosciuti dallo storico lasciano un avviso col nome del PDF', () => {
  const { avvisi } = leggiScheda(righeDaPezzi(pezzi), { nomeFile: NOME_FILE, noti: notiDa(pubblicata) });
  deq(avvisi['w3-6'], [{ tipo: 'nome', pdf: 'facepull' }]);
  deq(avvisi['w1-1'], undefined);
});

test('righe non usate dentro i giorni finiscono in ignorate', () => {
  const { ignorate } = leggiScheda(['w1 1 2', 'mobilità', 'panca piana 3x8', 'nota del coach', 'w2', 'squat 5x5'], {});
  deq(ignorate, ['nota del coach']);
});

test('forme diverse di serie e ripetizioni', () => {
  const { scheda, avvisi } = leggiScheda(['Giorno 1', 'Panca piana 4 x 8-10', 'Trazioni 3×max', 'Affondi 3x12 dx/sx', 'Plank 3x30'], {});
  const es = scheda.giorni[0].esercizi;
  deq(es.map(e => [e.serie, e.ripetizioni, e.tipoRip, e.perLato]), [[4, 8, 'fisse', false], [3, 10, 'max', false], [3, 12, 'fisse', true], [3, 30, 'fisse', false]]);
  deq(avvisi[es[0].id], [{ tipo: 'intervallo', testo: '8-10' }]);
  deq(avvisi[es[1].id], [{ tipo: 'ripetizioni' }]);
});

test('senza intestazioni dei giorni crea un giorno solo', () => {
  const { scheda } = leggiScheda(['Panca piana 3x8', 'Squat 3x5'], {});
  eq(scheda.giorni.length, 1);
  eq(scheda.giorni[0].lettera, 'A');
  eq(scheda.giorni[0].esercizi.length, 2);
});

test('giorni con lettera o nome nell\'intestazione', () => {
  const { scheda } = leggiScheda(['Allenamento A - Petto', 'Panca piana 3x8', 'Giorno B', 'Squat 3x5'], {});
  deq(scheda.giorni.map(g => [g.lettera, g.nome]), [['A', 'Petto'], ['B', 'Gambe']]);
});

test('PDF senza esercizi: errore chiaro', () => {
  let msg = '';
  try { leggiScheda(['ciao', 'mondo'], {}); } catch (e) { msg = e.message; }
  ok(/esercizi/.test(msg));
});

test('una scheda con lo stesso id prende la versione dopo', () => {
  const { scheda } = leggiScheda(['Squat 3x5'], { nomeFile: 'Scheda 8.1.pdf', esistenti: [{ id: 'scheda-8-1', versione: 1 }, { id: 'scheda-8-1', versione: 3 }] });
  deq([scheda.id, scheda.versione], ['scheda-8-1', 4]);
});

test('nome della scheda senza numero nel file', () => {
  const { scheda } = leggiScheda(['Squat 3x5'], { nomeFile: 'documento.pdf', oggi: new Date(2027, 0, 15) });
  deq([scheda.id, scheda.nome], ['scheda-20270115', 'Scheda del 15/01/2027']);
});

test('abbinaNome: piccole differenze sì, numeri e mono diversi no', () => {
  const noti = [{ nome: 'Spinte manubri panca 30°' }, { nome: 'Spinte manubri panca 75°' }, { nome: 'Face pull' }, { nome: 'Leg press mono' }, { nome: 'Crunch alla fune cavo alto' }];
  eq(abbinaNome('spinte maubri panca a 75°', noti)?.nome, 'Spinte manubri panca 75°');
  eq(abbinaNome('spinte manubri panca a 45°', noti), null);
  eq(abbinaNome('facepull', noti)?.nome, 'Face pull');
  eq(abbinaNome('leg press', noti), null);
  eq(abbinaNome('crunch fune cavo alto', noti)?.nome, 'Crunch alla fune cavo alto');
  eq(abbinaNome('panca piana', noti), null);
});

test('indovinaAttrezzo e indovinaSalto', () => {
  deq(['squat', 'french press bilanciere ez', 'lat machine', 'shoulder press manubri', 'leg extension', 'dip', 'rematore'].map(indovinaAttrezzo),
    ['bilanciere', 'ez', 'cavo', 'manubri', 'macchina', 'corpo', null]);
  deq([['curl manubri', 'manubri'], ['alzate laterali cavo', 'cavo'], ['pulley', 'cavo'], ['leg press', 'macchina']].map(([n, a]) => indovinaSalto(n, a)), [1, 1.25, 5, 5]);
});

test('nomeGiorno dai muscoli', () => {
  eq(nomeGiorno(['Squat', 'Leg curl', 'Push down']), 'Gambe e tricipiti');
  eq(nomeGiorno(['Trazioni', 'Alzate laterali', 'Crunch']), 'Dorso, spalle e addome');
  eq(nomeGiorno(['Boh']), null);
});

test('pdf.js gira senza eval: un PDF non può eseguire codice', async () => {
  const s = await readFile('js/ui/importa.js', 'utf8');
  ok(s.includes('isEvalSupported: false'));
});

test('elenchi numerati: il numero davanti non entra nel nome', () => {
  const { scheda } = leggiScheda(['1. Panca piana 3x8', '2) Squat 3x5'], {});
  deq(scheda.giorni[0].esercizi.map(e => e.nome), ['Panca piana', 'Squat']);
});
