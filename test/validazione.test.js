import { test } from 'node:test';
import { strictEqual as eq, deepStrictEqual as deq, ok } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { validaScheda, validaBackup } from '../js/logica/validazione.js';

const scheda = () => ({
  id: 's1', nome: 'Prova', versione: 1, settimane: 7,
  promemoria: { inizio: 'Mobilità', fine: 'Defaticamento cardio' },
  giorni: [{ id: 'g1', lettera: 'A', nome: 'Gambe', esercizi: [
    { id: 'e1', nome: 'Leg press', attrezzo: 'macchina', serie: 3, ripetizioni: 8, tipoRip: 'fisse', perLato: false, salto: 5, note: '' },
  ] }],
});
const backup = (o = {}) => ({ app: 'gym', formato: 1, esportatoIl: '2026-11-26T10:00:00Z', impostazioni: {}, schede: [scheda()],
  allenamenti: [{ id: 'a1', stato: 'finito', inizio: '2026-11-09T18:00:00', esercizi: [] }, { id: 'a2', stato: 'finito', inizio: '2026-11-02T18:00:00', esercizi: [] }], ...o });

test('scheda.json pubblicata è valida', async () => {
  const s = JSON.parse(await readFile('scheda.json', 'utf8'));
  deq(validaScheda(s).errori, []);
  eq(s.giorni.length, 3); eq(s.giorni.every(g => g.esercizi.length === 7), true);
});
test('scheda minima valida', () => eq(validaScheda(scheda()).ok, true));
test('scheda con attrezzo sconosciuto rifiutata', () => {
  const s = scheda(); s.giorni[0].esercizi[0].attrezzo = 'kettlebell';
  const r = validaScheda(s); eq(r.ok, false); ok(r.errori.some(e => e.includes('attrezzo')));
});
test('scheda con salto non ammesso rifiutata', () => { const s = scheda(); s.giorni[0].esercizi[0].salto = 3; eq(validaScheda(s).ok, false); });
test('scheda senza giorni rifiutata', () => { const s = scheda(); s.giorni = []; eq(validaScheda(s).ok, false); });
test('non-oggetto rifiutato', () => { eq(validaScheda(null).ok, false); eq(validaBackup('ciao').ok, false); });
test('backup di un\'altra app rifiutato', () => eq(validaBackup({ app: 'altro' }).ok, false));
test('scheda passata come backup rifiutata', () => eq(validaBackup(scheda()).ok, false));
test('backup con formato futuro rifiutato', () => eq(validaBackup(backup({ formato: 2 })).ok, false));
test('backup valido: riepilogo', () => {
  const r = validaBackup(backup());
  eq(r.ok, true); deq(r.riepilogo, { schede: 1, allenamenti: 2, dal: '2026-11-02', al: '2026-11-09' });
});
test('backup vuoto valido', () => deq(validaBackup(backup({ schede: [], allenamenti: [] })).riepilogo, { schede: 0, allenamenti: 0, dal: null, al: null }));
test('backup con esercizi o serie malformati rifiutato', () => {
  const b = backup(); b.allenamenti[0].esercizi = [null]; eq(validaBackup(b).ok, false);
  const c = backup(); c.allenamenti[0].esercizi = [{ chiave: 'x', nome: 'X', serie: [{ kg: 'tanti', rip: 8, fatta: true }] }]; eq(validaBackup(c).ok, false);
  const d = backup(); d.allenamenti[0].esercizi = [{ chiave: 'x', nome: 'X' }]; eq(validaBackup(d).ok, false);
});
test('backup con esercizi e serie corretti accettato', () => {
  const b = backup(); b.allenamenti[0].esercizi = [{ chiave: 'x', nome: 'X', attrezzo: 'macchina', serie: [{ kg: 50, rip: 8, fatta: true }] }];
  eq(validaBackup(b).ok, true);
});
