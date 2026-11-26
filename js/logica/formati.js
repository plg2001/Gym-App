// Formati: numeri all'italiana, chiavi esercizio, settimane ISO.

export function fmtKg(n) {
  if (n == null || Number.isNaN(n)) return '';
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

export function parseKg(s) {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 500) return null;
  return Math.round(n * 100) / 100;
}

export function chiaveEsercizio(nome) {
  return String(nome ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

// Accetta Date o stringa "AAAA-MM-GG" / ISO. Usa la data locale.
function aData(d) {
  if (d instanceof Date) return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate());
}

export function settimanaISO(d) {
  const x = aData(d);
  const giorno = (x.getDay() + 6) % 7;          // lunedì = 0
  x.setDate(x.getDate() - giorno + 3);           // giovedì della settimana
  const anno = x.getFullYear();
  const primoGiovedi = new Date(anno, 0, 4);
  const sett = 1 + Math.round(((x - primoGiovedi) / 864e5 - 3 + ((primoGiovedi.getDay() + 6) % 7)) / 7);
  return `${anno}-W${String(sett).padStart(2, '0')}`;
}
