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

test('proposta sale serie per serie se tutte al target', () => {
  deq(proposta({ serie: [s(60, 8), s(65, 8), s(70, 8)] }, esScheda()),
    { serie: [{ kg: 62.5, rip: 8 }, { kg: 67.5, rip: 8 }, { kg: 72.5, rip: 8 }], salita: true });
});
test('proposta resta se una serie sotto target', () => {
  const p = proposta({ serie: [s(80, 8), s(80, 7), s(80, 6)] }, esScheda({ attrezzo: 'macchina' }));
  deq(p.serie.map(x => x.kg), [80, 80, 80]); eq(p.salita, false);
});
test('proposta con meno serie fatte usa l\'ultima disponibile e non sale', () => {
  deq(proposta({ serie: [s(50, 8)] }, esScheda({ salto: 5, attrezzo: 'macchina' })),
    { serie: [{ kg: 50, rip: 8 }, { kg: 50, rip: 8 }, { kg: 50, rip: 8 }], salita: false });
});
test('proposta senza storico: kg vuoto', () => {
  deq(proposta(null, esScheda({ attrezzo: 'manubri' })),
    { serie: [{ kg: null, rip: 8 }, { kg: null, rip: 8 }, { kg: null, rip: 8 }], salita: false });
});
test('proposta corpo libero max: ripetizioni target, kg 0', () => {
  deq(proposta(null, esScheda({ ripetizioni: 10, tipoRip: 'max', attrezzo: 'corpo' })).serie[0], { kg: 0, rip: 10 });
});
test('proposta corpo libero con storico: tiene la zavorra, non sale', () => {
  const p = proposta({ serie: [s(5, 10), s(5, 10), s(5, 10)] }, esScheda({ ripetizioni: 10, tipoRip: 'max', attrezzo: 'corpo' }));
  deq(p.serie[0], { kg: 5, rip: 10 }); eq(p.salita, false);
});
test('ultimaVolta ignora allenamento in corso e serie non fatte', () => {
  const u = ultimaVolta(all, 'panca');
  eq(u.data, '2026-11-11T18:00:00'); deq(u.serie, [{ kg: 85, rip: 3 }, { kg: 82.5, rip: 8 }]);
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
