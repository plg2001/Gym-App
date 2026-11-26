import { test } from 'node:test';
import { strictEqual as eq, deepStrictEqual as deq } from 'node:assert';
import { dischiPerLato, piastraPacco } from '../js/logica/carico.js';

test('82,5 su bilanciere 20', () => deq(dischiPerLato(82.5, 20), { dischi: [25, 5, 1.25], resto: 0 }));
test('carico non realizzabile: resto per lato', () => deq(dischiPerLato(83, 20), { dischi: [25, 5, 1.25], resto: 0.25 }));
test('sotto il peso asta: niente dischi', () => deq(dischiPerLato(15, 20), { dischi: [], resto: 0 }));
test('EZ 10 + 2x10', () => deq(dischiPerLato(30, 10), { dischi: [10], resto: 0 }));
test('pacco 47,5 -> piastra 10', () => eq(piastraPacco(47.5), 10));
test('pacco 0 -> piastra 1', () => eq(piastraPacco(0), 1));
