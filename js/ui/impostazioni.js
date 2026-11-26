// Impostazioni: backup, import, preferenze, cancellazione dati.
import { h, vai, conferma, foglio, avviso } from './dom.js';
import * as db from '../db.js';
import { stato, aggiornaImpostazioni, caricaImpostazioni } from '../stato.js';
import { preparaBackup, condividiBackup, scegliFile, leggiFileJSON } from '../backup.js';
import { validaBackup, validaScheda, SALTI } from '../logica/validazione.js';
import { fmtKg, parseKg } from '../logica/formati.js';
import { segmentato } from './controlli.js';

export const VERSIONE_APP = '1.0';

const dataBreve = (s) => s ? new Date(s + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function chiediKg(titolo, valore) {
  return foglio(chiudi => {
    const input = h('input', { class: 'campo', inputmode: 'decimal', value: fmtKg(valore), 'aria-label': titolo, enterkeyhint: 'done' });
    const ok = () => { const n = parseKg(input.value); if (n == null || n === 0) { avviso('Scrivi un peso valido, per esempio 20'); return; } chiudi(n); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    setTimeout(() => input.select(), 50);
    return [h('h2', { class: 't-m' }, titolo), input,
      h('div', { class: 'azioni' }, h('button', { class: 'btn btn-main', onclick: ok }, 'Salva'), h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Annulla'))];
  });
}

export async function render(root) {
  const imp = stato.impostazioni;
  const allenamenti = (await db.getAllenamenti()).filter(a => a.stato === 'finito');
  const schede = await db.getSchede();
  const serie = allenamenti.reduce((t, a) => t + a.esercizi.reduce((u, e) => u + e.serie.length, 0), 0);
  const giorni = imp.ultimoBackup ? Math.floor((Date.now() - new Date(imp.ultimoBackup)) / 864e5) : null;
  const ridisegna = () => vai('#/impostazioni');
  const filePronto = await preparaBackup();

  let titoloBackup, sottoBackup, avvisoBackup = true;
  if (giorni == null) { titoloBackup = allenamenti.length ? 'Nessun backup' : 'Backup'; sottoBackup = allenamenti.length ? 'Fanne uno adesso: se cancelli l\'app perdi lo storico.' : 'Quando avrai i primi allenamenti, salvane una copia.'; avvisoBackup = allenamenti.length > 0; }
  else if (giorni === 0) { titoloBackup = 'Fatto oggi'; sottoBackup = 'Il tuo storico è al sicuro.'; avvisoBackup = false; }
  else { titoloBackup = `${giorni} ${giorni === 1 ? 'giorno' : 'giorni'}`; sottoBackup = giorni > 14 ? 'dall\'ultimo backup: è ora di farne uno' : 'dall\'ultimo backup'; avvisoBackup = giorni > 14; }

  root.append(h('h1', { class: 't-l', style: { padding: '6px 0 16px' } }, 'Impostazioni'));

  root.append(h('section', { class: 'banner backup' + (avvisoBackup ? '' : ' ok') },
    h('div', {}, h('b', { class: 'backup-titolo' }, titoloBackup), h('span', { class: 't-s' }, sottoBackup)),
    h('div', { class: 'numeri compatti' },
      h('div', {}, h('b', {}, String(allenamenti.length)), h('span', { class: 't-s' }, 'allenamenti')),
      h('div', {}, h('b', {}, serie.toLocaleString('it-IT')), h('span', { class: 't-s' }, 'serie')),
      h('div', {}, h('b', {}, String(schede.length)), h('span', { class: 't-s' }, schede.length === 1 ? 'scheda' : 'schede'))),
    h('button', { class: 'btn btn-main largo', onclick: async () => {
      const esito = await condividiBackup(filePronto);
      if (esito === 'condiviso' || esito === 'scaricato') { avviso('Backup salvato'); ridisegna(); }
      if (esito === 'fallito') avviso('Il backup non è partito: riprova e scegli "Salva su File"');
    } }, 'Esporta backup'),
    h('button', { class: 'btn largo', onclick: importaBackup }, 'Importa backup'),
    h('p', { class: 't-s' }, 'Salva il file in File o su iCloud Drive.')));

  const tog = h('button', { type: 'button', class: 'tog', role: 'switch', 'aria-checked': String(!!imp.schermoAcceso), 'aria-label': 'Schermo sempre acceso', onclick: async () => {
    const v = tog.getAttribute('aria-checked') !== 'true';
    tog.setAttribute('aria-checked', String(v)); await aggiornaImpostazioni({ schermoAcceso: v });
  } });

  root.append(h('h2', { class: 't-m sezione' }, 'Allenamento'),
    h('button', { class: 'voce voce-btn', onclick: async () => { const n = await chiediKg('Peso del bilanciere', imp.pesoBilanciere); if (n) { await aggiornaImpostazioni({ pesoBilanciere: n }); ridisegna(); } } },
      h('span', { class: 't-b' }, 'Peso del bilanciere'), h('span', { class: 'valore' }, `${fmtKg(imp.pesoBilanciere)} kg`)),
    h('button', { class: 'voce voce-btn', onclick: async () => { const n = await chiediKg('Peso del bilanciere EZ', imp.pesoEZ); if (n) { await aggiornaImpostazioni({ pesoEZ: n }); ridisegna(); } } },
      h('span', { class: 't-b' }, 'Peso del bilanciere EZ'), h('span', { class: 'valore' }, `${fmtKg(imp.pesoEZ)} kg`)),
    h('div', { class: 'voce', style: { flexDirection: 'column', alignItems: 'stretch' } },
      h('span', { class: 't-b' }, 'Salto di peso per gli esercizi nuovi'),
      segmentato(SALTI.map(s => [s, fmtKg(s)]), imp.saltoPredefinito, v => aggiornaImpostazioni({ saltoPredefinito: v }))),
    'wakeLock' in navigator ? h('div', { class: 'voce' }, h('div', { class: 'cresci' }, h('div', { class: 't-b' }, 'Schermo sempre acceso'), h('div', { class: 't-s' }, 'Durante l\'allenamento il telefono non si spegne')), tog) : null);

  root.append(h('h2', { class: 't-m sezione' }, 'Scheda'),
    h('button', { class: 'voce voce-btn', onclick: importaScheda },
      h('span', { class: 'cresci' }, h('span', { class: 't-b', style: { display: 'block' } }, 'Importa una scheda da file'), h('span', { class: 't-s' }, 'Il PDF della palestra o un file .json. Lo storico non cambia.')),
      h('span', { class: 'chev' }, '›')));

  root.append(h('div', { class: 'spazio' }),
    h('button', { class: 'btn-testo btn-pericolo cancella', onclick: cancellaTutto }, 'Cancella tutti i dati'),
    h('p', { class: 't-s', style: { marginTop: '4px' } }, `Gym ${VERSIONE_APP}`));
}

async function importaBackup() {
  const file = await scegliFile();
  if (!file) return;
  let dati;
  try { dati = await leggiFileJSON(file); } catch (e) { avviso(e.message); return; }
  const r = validaBackup(dati);
  if (!r.ok) { avviso(r.errori[0]); return; }
  const { schede, allenamenti, dal, al } = r.riepilogo;
  const periodo = dal ? ` dal ${dataBreve(dal)} al ${dataBreve(al)}` : '';
  if (!(await conferma({
    titolo: 'Sostituire tutti i dati?',
    testo: `Il backup contiene ${schede} ${schede === 1 ? 'scheda' : 'schede'} e ${allenamenti} ${allenamenti === 1 ? 'allenamento' : 'allenamenti'}${periodo}. Sostituisce tutto quello che c'è ora sul telefono.`,
    ok: 'Sostituisci i dati', pericolo: true,
  }))) return;
  await db.sostituisciTutto(dati);
  await caricaImpostazioni();
  vai('#/impostazioni');
  avviso('Backup importato', { testo: 'Annulla', fn: async () => { await db.annullaImport(); await caricaImpostazioni(); avviso('Import annullato'); vai('#/impostazioni'); } });
}

async function importaScheda() {
  const file = await scegliFile('tutti');
  if (!file) return;
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const { importaPdf } = await import('./importa.js');
    await importaPdf(file);
    return;
  }
  let s;
  try { s = await leggiFileJSON(file); } catch (e) { avviso(e.message); return; }
  if (s?.app === 'gym') { avviso('Questo è un backup: usa Importa backup'); return; }
  const r = validaScheda(s);
  if (!r.ok) { avviso(r.errori[0]); return; }
  const attuale = await db.getSchedaAttiva();
  if (!(await conferma({ titolo: `Attivare "${s.nome}"?`, testo: attuale ? `"${attuale.nome}" va nell'archivio. Lo storico resta.` : `${s.giorni.length} giorni.`, ok: 'Attiva la scheda' }))) return;
  const { stato: _, ...pulita } = s;
  await db.putScheda(pulita);
  await db.attivaScheda(s.id, s.versione);
  avviso('Scheda attivata');
  vai('#/scheda');
}

async function cancellaTutto() {
  if (!(await conferma({ titolo: 'Cancellare tutti i dati?', testo: 'Schede, allenamenti e impostazioni spariscono da questo telefono. Se non hai un backup, li perdi per sempre.', ok: 'Continua', pericolo: true }))) return;
  if (!(await conferma({ titolo: 'Sei sicuro?', testo: 'Ultima conferma: non si può annullare.', ok: 'Cancella tutto', pericolo: true }))) return;
  await db.cancellaTutto();
  await caricaImpostazioni();
  avviso('Dati cancellati');
  vai('#/allena');
}
