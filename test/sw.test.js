import { test } from 'node:test';
import { deepStrictEqual as deq } from 'node:assert';
import { readFile, readdir, access } from 'node:fs/promises';

const elenco = async () => {
  const s = await readFile('sw.js', 'utf8');
  return [...s.slice(s.indexOf('const FILE'), s.indexOf('];')).matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1]);
};

test('il service worker salva tutti i moduli JavaScript', async () => {
  const file = await elenco();
  const js = [];
  for (const dir of ['js', 'js/logica', 'js/ui', 'js/viz']) {
    for (const f of await readdir(dir)) if (f.endsWith('.js')) js.push(`${dir}/${f}`);
  }
  deq(js.filter(f => !file.includes(f)), []);
});

test('ogni file elencato nel service worker esiste', async () => {
  const mancanti = [];
  for (const f of await elenco()) {
    if (f === './') continue;
    try { await access(f); } catch { mancanti.push(f); }
  }
  deq(mancanti, []);
});

test('il service worker nuovo non prende il controllo a metà sessione', async () => {
  const s = await readFile('sw.js', 'utf8');
  deq([s.includes('skipWaiting'), s.includes('clients.claim')], [false, false]);
});
test('la precache scarica i file ignorando la cache HTTP', async () => {
  const s = await readFile('sw.js', 'utf8');
  deq(/new Request\([^)]*cache: 'reload'/.test(s), true);
});
