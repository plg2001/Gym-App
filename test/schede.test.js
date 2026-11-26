import { test } from 'node:test';
import { strictEqual as eq, deepStrictEqual as deq, notStrictEqual as neq } from 'node:assert';
import * as S from '../js/logica/schede.js';

const base = () => ({ id: 's', nome: 'X', versione: 1, giorni: [
  { id: 'g1', lettera: 'A', nome: 'Uno', esercizi: [{ id: 'e1', nome: 'P1' }, { id: 'e2', nome: 'P2' }, { id: 'e3', nome: 'P3' }] },
  { id: 'g2', lettera: 'B', nome: 'Due', esercizi: [] },
  { id: 'g3', lettera: 'C', nome: 'Tre', esercizi: [] },
] });

test('nuovaSchedaVuota', () => { const s = S.nuovaSchedaVuota('Mia'); eq(s.nome, 'Mia'); eq(s.versione, 1); eq(s.giorni.length, 1); eq(s.giorni[0].lettera, 'A'); });
test('duplicaGiorno inserisce la copia dopo l\'originale e rilettera', () => {
  const s = S.duplicaGiorno(base(), 'g1');
  deq(s.giorni.map(g => g.lettera), ['A', 'B', 'C', 'D']);
  eq(s.giorni[1].nome, 'Uno'); neq(s.giorni[1].id, 'g1'); neq(s.giorni[1].esercizi[0].id, 'e1');
});
test('eliminaGiorno rilettera', () => deq(S.eliminaGiorno(base(), 'g1').giorni.map(g => [g.id, g.lettera]), [['g2', 'A'], ['g3', 'B']]));
test('spostaGiorno', () => deq(S.spostaGiorno(base(), 2, 0).giorni.map(g => g.id + g.lettera), ['g3A', 'g1B', 'g2C']));
test('aggiungiGiorno', () => { const s = S.aggiungiGiorno(base()); eq(s.giorni.length, 4); eq(s.giorni[3].lettera, 'D'); });
test('spostaEsercizio', () => deq(S.spostaEsercizio(base(), 'g1', 0, 2).giorni[0].esercizi.map(e => e.id), ['e2', 'e3', 'e1']));
test('aggiungiEsercizio assegna id', () => { const s = S.aggiungiEsercizio(base(), 'g2', { nome: 'Nuovo' }); eq(s.giorni[1].esercizi[0].nome, 'Nuovo'); eq(typeof s.giorni[1].esercizi[0].id, 'string'); });
test('aggiornaEsercizio', () => eq(S.aggiornaEsercizio(base(), 'g1', 'e2', { nome: 'Z' }).giorni[0].esercizi[1].nome, 'Z'));
test('duplicaEsercizio', () => { const s = S.duplicaEsercizio(base(), 'g1', 'e1'); deq(s.giorni[0].esercizi.map(e => e.nome), ['P1', 'P1', 'P2', 'P3']); });
test('eliminaEsercizio', () => deq(S.eliminaEsercizio(base(), 'g1', 'e2').giorni[0].esercizi.map(e => e.id), ['e1', 'e3']));
test('le operazioni non mutano l\'originale', () => {
  const b = base(); const copia = JSON.stringify(b);
  S.duplicaGiorno(b, 'g1'); S.spostaEsercizio(b, 'g1', 0, 2); S.eliminaGiorno(b, 'g2'); S.aggiornaEsercizio(b, 'g1', 'e1', { nome: 'Q' });
  eq(JSON.stringify(b), copia);
});
