import { test } from 'node:test';
import { strictEqual as eq, deepStrictEqual as deq } from 'node:assert';
import { ultimaVolta, proposta, record, epley, serieSettimanale, variazione, elencoEsercizi, giornoProposto, settimanaScheda } from '../js/logica/storico.js';

const es = (nome, serie, extra = {}) => ({ chiave: nome.toLowerCase(), nome, attrezzo: 'bilanciere', target: { serie: 3, ripetizioni: 8, tipoRip: 'fisse' }, serie, ...extra });
const s = (kg, rip, fatta = true) => ({ kg, rip, fatta });
const all = [
  { id: 'a1', stato: 'finito', inizio: '2026-11-02T18:00:00', giornoId: 'w1', esercizi: [es('Panca', [s(80, 8), s(80, 8), s(80, 7)])] },
  { id: 'a2', stato: 'finito', inizio: '2026-11-09T18:00:00', giornoId: 'w2', esercizi: [es('Panca', [s(87.5, 3), s(80, 8), s(80, 8)]), es('Trazioni', [s(0, 6), s(0, 9), s(0, 5)], { attrezzo: 'corpo' })] },
  { id: 'a3', stato: 'finito', inizio: '2026-11-11T18:00:00', giornoId: 'w3', esercizi: [es('Panca', [s(85, 3), s(82.5, 8), s(70, 2, false)])] },
  { id: 'a4', stato: 'in_corso', inizio: '2026-11-20T18:00:00', giornoId: 'w1', esercizi: [es('Panca', [s(100, 8)])] },
];

const esScheda = (o = {}) => ({ serie: 3, ripetizioni: 8, tipoRip: 'fisse', salto: 2.5, attrezzo: 'bilanciere', ...o });

test('proposta ripete il peso dell\'ultima volta, serie per serie, anche se tutte al target', () => {
  deq(proposta({ serie: [s(60, 8), s(65, 8), s(70, 10)] }, esScheda()),
    { serie: [{ kg: 60, rip: 8 }, { kg: 65, rip: 8 }, { kg: 70, rip: 8 }] });
});
test('proposta resta se una serie sotto target', () => {
  const p = proposta({ serie: [s(80, 8), s(80, 7), s(80, 6)] }, esScheda({ attrezzo: 'macchina' }));
  deq(p.serie.map(x => x.kg), [80, 80, 80]);
});
test('proposta con meno serie fatte usa l\'ultima disponibile', () => {
  deq(proposta({ serie: [s(50, 8)] }, esScheda({ salto: 5, attrezzo: 'macchina' })),
    { serie: [{ kg: 50, rip: 8 }, { kg: 50, rip: 8 }, { kg: 50, rip: 8 }] });
});
test('proposta senza storico: kg vuoto', () => {
  deq(proposta(null, esScheda({ attrezzo: 'manubri' })),
    { serie: [{ kg: null, rip: 8 }, { kg: null, rip: 8 }, { kg: null, rip: 8 }] });
});
test('proposta corpo libero max: ripetizioni target, kg 0', () => {
  deq(proposta(null, esScheda({ ripetizioni: 10, tipoRip: 'max', attrezzo: 'corpo' })).serie[0], { kg: 0, rip: 10 });
});
test('proposta corpo libero con storico: tiene la zavorra', () => {
  const p = proposta({ serie: [s(5, 10), s(5, 10), s(5, 10)] }, esScheda({ ripetizioni: 10, tipoRip: 'max', attrezzo: 'corpo' }));
  deq(p.serie[0], { kg: 5, rip: 10 });
});
test('ultimaVolta ignora allenamento in corso e serie non fatte', () => {
  const u = ultimaVolta(all, 'panca');
  eq(u.data, '2026-11-11T18:00:00'); deq(u.serie, [{ kg: 85, rip: 3 }, { kg: 82.5, rip: 8 }]);
});
test('ultimaVolta riporta spunta e nota solo dell\'ultima sessione', () => {
  const fin = (inizio, extra) => ({ stato: 'finito', inizio, esercizi: [es('Panca', [s(80, 8)], extra)] });
  const uno = fin('2026-11-02', { prossima: 'meglio', appunto: 'Prova 82,5' });
  const u = ultimaVolta([uno], 'panca');
  deq([u.prossima, u.appunto], ['meglio', 'Prova 82,5']);
  const dopo = ultimaVolta([uno, fin('2026-11-09')], 'panca');   // allenamenti senza spunte né nota, anche vecchi
  deq([dopo.prossima, dopo.appunto], [null, '']);
});
test('ultimaVolta senza storico', () => eq(ultimaVolta(all, 'squat'), null));
test('record: kg piu alto', () => deq(record(all, 'panca', 'bilanciere'), { kg: 87.5, rip: 3, data: '2026-11-09T18:00:00' }));
test('record a parita di kg: piu ripetizioni', () => {
  const r = record([{ stato: 'finito', inizio: 'x', esercizi: [es('Panca', [s(80, 5), s(80, 8)])] }], 'panca', 'bilanciere');
  deq(r, { kg: 80, rip: 8, data: 'x' });
});
test('record corpo libero: piu ripetizioni', () => deq(record(all, 'trazioni', 'corpo'), { kg: 0, rip: 9, data: '2026-11-09T18:00:00' }));
test('record ignora allenamenti in corso', () => eq(record(all, 'panca', 'bilanciere').kg, 87.5));
test('epley', () => eq(Math.round(epley(87.5, 3)), 96));
test('serieSettimanale carico: un punto per settimana, valore massimo', () => {
  deq(serieSettimanale(all, 'panca', 'carico'), [{ settimana: '2026-W45', valore: 80 }, { settimana: '2026-W46', valore: 87.5 }]);
});
test('serieSettimanale volume somma kg x rip', () => {
  deq(serieSettimanale(all, 'panca', 'volume')[0], { settimana: '2026-W45', valore: 80 * 8 + 80 * 8 + 80 * 7 });
});
test('serieSettimanale ripetizioni per corpo libero', () => deq(serieSettimanale(all, 'trazioni', 'ripetizioni'), [{ settimana: '2026-W46', valore: 9 }]));
test('variazione: ultima settimana meno la prima del periodo', () => eq(variazione(all, 'panca', 4), 7.5));
test('elencoEsercizi ordinato per data con tendenza', () => {
  const e = elencoEsercizi(all);
  deq(e.map(x => x.chiave), ['panca', 'trazioni']);
  eq(e[0].ultimoKg, 85); eq(e[0].tendenza, 'giu');
});
test('giornoProposto: dopo l\'ultimo fatto, ciclico', () => {
  const scheda = { giorni: [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }] };
  eq(giornoProposto(scheda, all), 'w1');
  eq(giornoProposto(scheda, all.slice(0, 1)), 'w2');
  eq(giornoProposto(scheda, []), 'w1');
});
test('settimanaScheda', () => {
  eq(settimanaScheda({ attivataIl: '2026-11-26', settimane: 7 }, new Date(2026, 11, 10)), 3);
  eq(settimanaScheda({ attivataIl: '2026-11-26', settimane: 7 }, new Date(2027, 5, 1)), 7);
  eq(settimanaScheda({ attivataIl: '2026-11-26' }, new Date(2026, 11, 10)), null);
});

import { propagaCarico } from '../js/logica/storico.js';
const ss = (kg, proposto, fatta = false) => ({ kg, proposto, rip: 8, fatta });
test('propagaCarico: riempie le serie successive vuote', () => {
  const r = propagaCarico([ss(117.5, null, true), ss(null, null), ss(null, null)], 0);
  eq(r[1].kg, 117.5); eq(r[2].kg, 117.5);
});
test('propagaCarico: carico cambiato rispetto alla proposta passa alle serie non toccate', () => {
  const r = propagaCarico([ss(85, 82.5, true), ss(82.5, 82.5), ss(80, 82.5)], 0);
  eq(r[1].kg, 85); eq(r[2].kg, 80);
});
test('propagaCarico: carico uguale alla proposta non cambia nulla', () => {
  const r = propagaCarico([ss(62.5, 62.5, true), ss(67.5, 67.5), ss(72.5, 72.5)], 0);
  eq(r[1].kg, 67.5); eq(r[2].kg, 72.5);
});
test('propagaCarico: non tocca le serie già fatte', () => {
  const r = propagaCarico([ss(90, 80, true), ss(80, 80, true), ss(80, 80)], 0);
  eq(r[1].kg, 80); eq(r[2].kg, 90);
});

import { spostaCarico, caricoPerTutte, chiudiEsercizio } from '../js/logica/storico.js';
const es3 = () => ({ serie: [{ kg: 60, rip: 8, fatta: false }, { kg: 65, rip: 8, fatta: false }, { kg: null, rip: 8, fatta: false }] });
test('spostaCarico sposta tutte le serie del salto, le vuote partono da 0', () => {
  deq(spostaCarico(es3().serie, 2.5).map(s => s.kg), [62.5, 67.5, 2.5]);
  deq(spostaCarico(es3().serie, -100).map(s => s.kg), [0, 0, 0]);
});
test('caricoPerTutte mette lo stesso carico su tutte le serie', () => deq(caricoPerTutte(es3().serie, 80).map(s => s.kg), [80, 80, 80]));
test('chiudiEsercizio segna fatte le serie con ripetizioni, salta quelle a 0', () => {
  const e = { serie: [{ kg: 60, rip: 8 }, { kg: 60, rip: 0 }, { kg: 60, rip: 6 }] };
  const c = chiudiEsercizio(e, '2026-11-26T10:00:00Z');
  deq(c.serie.map(s => s.fatta), [true, false, true]); eq(c.fatto, true); eq(c.serie[0].ora, '2026-11-26T10:00:00Z');
});
test('chiudiEsercizio non modifica l\'originale', () => {
  const e = { serie: [{ kg: 60, rip: 8 }] }; chiudiEsercizio(e, 'x'); eq(e.fatto, undefined); eq(e.serie[0].fatta, undefined);
});

import { inizioPerSettimana } from '../js/logica/storico.js';
test('inizioPerSettimana: settimana 3 oggi → inizio 14 giorni fa', () => {
  const oggi = new Date(2026, 10, 26);
  eq(inizioPerSettimana(3, oggi), '2026-11-12');
  eq(settimanaScheda({ attivataIl: inizioPerSettimana(3, oggi), settimane: 7 }, oggi), 3);
  eq(inizioPerSettimana(1, oggi), '2026-11-26');
});

import { progressiPerScheda } from '../js/logica/storico.js';
test('progressiPerScheda: attiva per prima, esercizi per giorno, dati solo di quella scheda, extra a parte', () => {
  const schede = [
    { id: 'vecchia', versione: 1, nome: 'Vecchia', stato: 'archiviata', archiviataIl: '2026-11-01', giorni: [{ id: 'g', lettera: 'A', nome: 'Petto', esercizi: [{ nome: 'Panca' }] }] },
    { id: 'nuova', versione: 1, nome: 'Nuova', stato: 'attiva', giorni: [
      { id: 'w1', lettera: 'A', nome: 'Gambe', esercizi: [{ nome: 'Squat' }, { nome: 'Panca' }] },
      { id: 'w2', lettera: 'B', nome: 'Dorso', esercizi: [{ nome: 'Trazioni' }] }] },
    { id: 'vuota', versione: 1, nome: 'Vuota', stato: 'archiviata', giorni: [] },
  ];
  const fin = (id, sch, inizio, es) => ({ id, stato: 'finito', inizio, schedaId: sch, schedaVersione: 1, esercizi: es });
  const ex = (nome, kg, attrezzo = 'bilanciere') => ({ chiave: nome.toLowerCase(), nome, attrezzo, serie: [{ kg, rip: 8, fatta: true }] });
  const allenamenti = [
    fin('1', 'vecchia', '2026-10-01T10:00:00', [ex('Panca', 70)]),
    fin('2', 'nuova', '2026-11-10T10:00:00', [ex('Panca', 60), ex('Squat', 100), ex('Plank', 0, 'corpo')]),
    fin('3', 'nuova', '2026-11-17T10:00:00', [ex('Panca', 62.5)]),
  ];
  const r = progressiPerScheda(schede, allenamenti);
  deq(r.map(x => x.nome), ['Nuova', 'Vecchia']);                       // la scheda archiviata senza allenamenti non compare
  deq(r[0].giorni.map(g => g.lettera), ['A', 'B']);
  deq(r[0].giorni[0].esercizi.map(e => [e.nome, e.ultimoKg ?? null, e.tendenza ?? null]), [['Squat', 100, 'uguale'], ['Panca', 62.5, 'su']]);
  eq(r[0].giorni[1].esercizi[0].ultimoKg, undefined);                  // trazioni: ancora nessun dato
  deq(r[0].extra.map(e => e.nome), ['Plank']);
  eq(r[1].giorni[0].esercizi[0].ultimoKg, 70);                        // la vecchia scheda usa solo i suoi allenamenti
  eq(r[0].allenamenti, 2);
});

test('progressiPerScheda: per giorno conta gli allenamenti; per esercizio record, massimale e sessioni', () => {
  const schede = [{ id: 's', versione: 1, nome: 'S', stato: 'attiva', giorni: [
    { id: 'w1', lettera: 'A', nome: 'Petto', esercizi: [{ nome: 'Panca' }, { nome: 'Croci' }] },
    { id: 'w2', lettera: 'B', nome: 'Dorso', esercizi: [{ nome: 'Pulley' }] }] }];
  const fin = (id, giornoId, inizio, es) => ({ id, stato: 'finito', inizio, giornoId, schedaId: 's', schedaVersione: 1, esercizi: es });
  const ex = (nome, serie) => ({ chiave: nome.toLowerCase(), nome, attrezzo: 'bilanciere', serie: serie.map(([kg, rip]) => ({ kg, rip, fatta: true })) });
  const r = progressiPerScheda(schede, [
    fin('1', 'w1', '2026-11-10T10:00:00', [ex('Panca', [[60, 8], [60, 8]])]),
    fin('2', 'w1', '2026-11-17T10:00:00', [ex('Panca', [[62.5, 8], [65, 5]])]),
  ]);
  const [a, b] = r[0].giorni;
  eq(a.allenamenti, 2); eq(a.ultimo, '2026-11-17T10:00:00');
  eq(b.allenamenti, 0); eq(b.ultimo, null);
  const panca = a.esercizi[0];
  deq(panca.record, { kg: 65, rip: 5, data: '2026-11-17T10:00:00' });
  eq(Math.round(panca.massimale), 79);   // 62,5 × 8 con Epley
  eq(panca.sessioni, 2);
  eq(a.esercizi[1].record, undefined);
});

import { spostaSerie } from '../js/logica/storico.js';
test('spostaSerie cambia solo la serie scelta, mai sotto 0', () => {
  deq(spostaSerie(es3().serie, 1, 2.5).map(s => s.kg), [60, 67.5, null]);
  deq(spostaSerie(es3().serie, 0, -2.5).map(s => s.kg), [57.5, 65, null]);
  deq(spostaSerie([{ kg: 1, rip: 8 }], 0, -2.5).map(s => s.kg), [0]);
});
test('spostaSerie su una serie vuota parte dal carico della serie prima', () => {
  deq(spostaSerie(es3().serie, 2, 2.5).map(s => s.kg), [60, 65, 67.5]);
  deq(spostaSerie([{ kg: null, rip: 8 }], 0, 2.5).map(s => s.kg), [2.5]);
});
