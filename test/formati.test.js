import { test } from 'node:test';
import { strictEqual as eq } from 'node:assert';
import { fmtKg, parseKg, chiaveEsercizio, settimanaISO } from '../js/logica/formati.js';

test('fmtKg usa la virgola', () => { eq(fmtKg(82.5), '82,5'); eq(fmtKg(80), '80'); eq(fmtKg(1.25), '1,25'); });
test('parseKg accetta virgola e punto', () => {
  eq(parseKg('82,5'), 82.5); eq(parseKg('82.5'), 82.5); eq(parseKg(' 80 '), 80);
});
test('parseKg rifiuta valori non validi', () => {
  eq(parseKg(''), null); eq(parseKg('abc'), null); eq(parseKg('-5'), null); eq(parseKg('1000'), null); eq(parseKg(null), null);
});
test('chiaveEsercizio normalizza maiuscole, spazi e accenti', () => {
  eq(chiaveEsercizio('Panca piana'), 'panca piana');
  eq(chiaveEsercizio('  panca   PIANA '), 'panca piana');
  eq(chiaveEsercizio('Pànca piana'), 'panca piana');
});
test('settimanaISO', () => { eq(settimanaISO('2026-11-26'), '2026-W48'); eq(settimanaISO('2027-01-01'), '2026-W53'); eq(settimanaISO('2026-01-01'), '2026-W01'); });
test('parseKg rifiuta formati numerici strani', () => {
  eq(parseKg('0x10'), null); eq(parseKg('1e2'), null); eq(parseKg('82..5'), null); eq(parseKg('8 2'), null); eq(parseKg('82,'), null);
});
