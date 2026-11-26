// Esportazione e lettura dei file di backup / scheda.
import * as db from './db.js';
import { aggiornaImpostazioni } from './stato.js';

const oggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Restituisce true se il file è stato condiviso o scaricato, false se l'utente ha annullato.
export async function esportaBackup() {
  const dati = await db.esporta();
  dati.impostazioni.ultimoBackup = new Date().toISOString();
  const nome = `gym-backup-${oggi()}.json`;
  const file = new File([JSON.stringify(dati)], nome, { type: 'application/json' });
  let fatto = false;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Backup Gym' }); fatto = true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  if (!fatto) {
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: nome });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  await aggiornaImpostazioni({ ultimoBackup: dati.impostazioni.ultimoBackup });
  return true;
}

// Apre il selettore file; risolve con il File scelto o null.
export function scegliFile() {
  return new Promise(risolvi => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    input.addEventListener('change', () => risolvi(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => risolvi(null), { once: true });
    input.click();
  });
}

export async function leggiFileJSON(file) {
  const testo = await file.text();
  try { return JSON.parse(testo); }
  catch { throw new Error('Il file non è un JSON valido'); }
}
