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

test('il service worker nuovo si attiva da solo, ma solo senza allenamento in corso', async () => {
  const s = await readFile('sw.js', 'utf8');
  const inizio = s.indexOf("addEventListener('install'");
  const install = s.slice(inizio, s.indexOf('self.addEventListener(', inizio + 1));
  deq([install.includes('allenamentoInCorso()'), install.includes('skipWaiting()')], [true, true]);
});
test("all'attivazione prende il controllo e ricarica le pagine aperte", async () => {
  const s = await readFile('sw.js', 'utf8');
  const inizio = s.indexOf("addEventListener('activate'");
  const activate = s.slice(inizio, s.indexOf('self.addEventListener(', inizio + 1));
  deq([activate.includes('clients.claim()'), activate.includes('.navigate(')], [true, true]);
});
test("il service worker si attiva quando glielo chiede l'app", async () => {
  const s = await readFile('sw.js', 'utf8');
  deq(/addEventListener\('message'[\s\S]*'aggiorna'[\s\S]*skipWaiting\(\)/.test(s), true);
});
test('la precache scarica i file ignorando la cache HTTP', async () => {
  const s = await readFile('sw.js', 'utf8');
  deq(/new Request\([^)]*cache: 'reload'/.test(s), true);
});
