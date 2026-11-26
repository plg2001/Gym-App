import { test } from 'node:test';
import { strictEqual as eq, match, ok } from 'node:assert';
import { svgBilanciere, etichettaDischi } from '../js/viz/bilanciere.js';
import { svgManubri } from '../js/viz/manubri.js';
import { svgPacco } from '../js/viz/pacco.js';
import { svgCarico } from '../js/viz/carico.js';
import { svgGrafico } from '../js/viz/grafico.js';

const conta = (s, re) => (s.match(re) || []).length;
const imp = { pesoBilanciere: 20, pesoEZ: 10 };

test('bilanciere 82,5: 3 dischi per lato', () => eq(conta(svgBilanciere(82.5, 20), /class="pl disco"/g), 6));
test('bilanciere vuoto: nessun disco', () => eq(conta(svgBilanciere(20, 20), /class="pl disco"/g), 0));
test('bilanciere EZ ha l\'asta sagomata', () => match(svgBilanciere(30, 10, { ez: true }), /data-asta="ez"/));
test('etichetta dischi', () => eq(etichettaDischi(82.5, 20), 'Per lato 25 + 5 + 1,25'));
test('etichetta non caricabile', () => eq(etichettaDischi(83, 20), 'Per lato 25 + 5 + 1,25, più 0,5 non caricabile'));
test('etichetta solo bilanciere', () => eq(etichettaDischi(20, 20), 'Solo bilanciere'));
test('etichetta sotto il peso asta', () => eq(etichettaDischi(10, 20), 'Meno del bilanciere da 20 kg'));
test('manubri mostrano il kg', () => match(svgManubri(22), />22</));
test('pacco: perno alla piastra 10 per 47,5', () => match(svgPacco(47.5), /data-perno="10"/));
test('pacco oltre 12 piastre: scala il passo', () => match(svgPacco(150), /data-perno="12"/));
test('svgCarico corpo libero: null', () => eq(svgCarico('corpo', 0, imp), null));
test('svgCarico bilanciere usa peso impostato', () => eq(svgCarico('bilanciere', 82.5, { pesoBilanciere: 15, pesoEZ: 10 }).etichetta, 'Per lato 25 + 5 + 2,5 + 1,25'));
test('svgCarico kg mancante: null', () => eq(svgCarico('macchina', null, imp), null));
test('svgCarico macchina e cavo usano il pacco', () => { match(svgCarico('cavo', 30, imp).svg, /data-perno/); match(svgCarico('macchina', 30, imp).svg, /data-perno/); });
test('grafico: un cerchio per punto, record evidenziato', () => {
  const s = svgGrafico([{ settimana: '2026-W45', valore: 80 }, { settimana: '2026-W46', valore: 87.5 }, { settimana: '2026-W47', valore: 85 }], { evidenzia: '2026-W46' });
  eq(conta(s, /<circle/g), 3); eq(conta(s, /class="rec"/g), 1); match(s, /class="linea-grafico"/);
});
test('grafico con 0 o 1 punto non va in errore', () => { ok(svgGrafico([]).startsWith('<svg')); ok(svgGrafico([{ settimana: '2026-W45', valore: 80 }]).includes('<circle')); });
