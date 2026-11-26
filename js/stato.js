// Impostazioni tenute in memoria e sincronizzate con il database.
import { getImpostazioni, putImpostazioni } from './db.js';

export const stato = { impostazioni: null };

export async function caricaImpostazioni() {
  stato.impostazioni = await getImpostazioni();
  return stato.impostazioni;
}

export async function aggiornaImpostazioni(parziale) {
  await putImpostazioni(parziale);
  stato.impostazioni = { ...stato.impostazioni, ...parziale };
  return stato.impostazioni;
}
