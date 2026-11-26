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
  const inizio = s.indexOf("addEventListener('install'");
  const install = s.slice(inizio, s.indexOf('self.addEventListener(', inizio + 1));
  deq([install.includes('skipWaiting'), s.includes('clients.claim')], [false, false]);
});
test("il service worker si attiva quando glielo chiede l'app", async () => {
  const s = await readFile('sw.js', 'utf8');
  deq(/addEventListener\('message'[\s\S]*'aggiorna'[\s\S]*skipWaiting\(\)/.test(s), true);
});
test('la precache scarica i file ignorando la cache HTTP', async () => {
  const s = await readFile('sw.js', 'utf8');
  deq(/new Request\([^)]*cache: 'reload'/.test(s), true);
});
