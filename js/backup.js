// Esportazione e lettura dei file di backup / scheda.
import * as db from './db.js';
import { aggiornaImpostazioni } from './stato.js';

const oggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Prepara il file prima del tocco: così share() parte subito e iOS non lo blocca.
export async function preparaBackup() {
  const dati = await db.esporta();
  dati.impostazioni.ultimoBackup = new Date().toISOString();
  return new File([JSON.stringify(dati)], `gym-backup-${oggi()}.json`, { type: 'application/json' });
}

function scarica(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Esito: 'condiviso' | 'scaricato' | 'annullato' | 'fallito'.
// L'ultimo backup si aggiorna solo quando il file è stato davvero consegnato.
export async function condividiBackup(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup Gym' });
    } catch (e) {
      if (e?.name === 'AbortError') return 'annullato';
      try { scarica(file); } catch {}
      return 'fallito';
    }
    await aggiornaImpostazioni({ ultimoBackup: new Date().toISOString() });
    return 'condiviso';
  }
  scarica(file);   // computer: il download funziona
  await aggiornaImpostazioni({ ultimoBackup: new Date().toISOString() });
  return 'scaricato';
}

// Apre il selettore file; risolve con il File scelto o null.
const TIPI_FILE = { json: 'application/json,.json', pdf: 'application/pdf,.pdf', tutti: 'application/pdf,.pdf,application/json,.json' };
export function scegliFile(tipo = 'json') {
  return new Promise(risolvi => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: TIPI_FILE[tipo] });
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
