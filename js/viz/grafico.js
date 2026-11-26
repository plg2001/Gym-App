// Grafico settimanale: area + linea + punti, record evidenziato.
import { fmtKg } from '../logica/formati.js';

const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// Lunedì della settimana ISO "AAAA-Www".
function lunedi(settimana) {
  const [a, w] = settimana.split('-W').map(Number);
  const g4 = new Date(a, 0, 4);
  const lun1 = new Date(a, 0, 4 - ((g4.getDay() + 6) % 7));
  return new Date(lun1.getFullYear(), lun1.getMonth(), lun1.getDate() + (w - 1) * 7);
}

export function svgGrafico(punti, { evidenzia = null, formato = fmtKg } = {}) {
  const L = 350, H = 170, sx = 30, dx = 14, top = 26, basso = 140;
  let s = `<svg viewBox="0 0 ${L} ${H}" width="100%" role="img" aria-label="Grafico dei progressi settimana per settimana" style="overflow:visible">`;
  if (!punti.length) return s + '</svg>';
  const valori = punti.map(p => p.valore);
  let min = Math.min(...valori), max = Math.max(...valori);
  if (min === max) { min -= 5; max += 5; }
  const pad = (max - min) * .12; min = Math.max(0, min - pad); max += pad;
  const X = (i) => punti.length === 1 ? (sx + L - dx) / 2 : sx + (i * (L - dx - sx)) / (punti.length - 1);
  const Y = (v) => basso - ((v - min) / (max - min)) * (basso - top);

  // griglia con 3 valori
  for (const f of [0, .5, 1]) {
    const v = min + (max - min) * (1 - f), y = top + (basso - top) * f;
    s += `<line x1="${sx}" y1="${y}" x2="${L}" y2="${y}" stroke="#3A3F48"/>`;
    s += `<text x="0" y="${y + 4}" fill="#8C929C" font-size="11" font-weight="600">${formato(Math.round(v))}</text>`;
  }
  // etichette mese (prima settimana di ogni mese presente)
  let mesePrec = -1;
  punti.forEach((p, i) => {
    const m = lunedi(p.settimana).getMonth();
    if (m !== mesePrec) { s += `<text x="${X(i)}" y="${H - 4}" fill="#8C929C" font-size="11" font-weight="600" text-anchor="middle">${MESI[m]}</text>`; mesePrec = m; }
  });
  const pts = punti.map((p, i) => `${X(i).toFixed(1)} ${Y(p.valore).toFixed(1)}`);
  if (punti.length > 1) {
    s += `<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1F2EE" stop-opacity=".22"/><stop offset="1" stop-color="#F1F2EE" stop-opacity="0"/></linearGradient></defs>`;
    s += `<path d="M${pts.join(' L')} L${X(punti.length - 1)} ${basso} L${X(0)} ${basso}Z" fill="url(#area)"/>`;
    s += `<path class="linea-grafico" d="M${pts.join(' L')}" fill="none" stroke="#F1F2EE" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  punti.forEach((p, i) => {
    if (p.settimana === evidenzia) {
      s += `<circle class="rec" cx="${X(i)}" cy="${Y(p.valore)}" r="7" fill="#D9262E" stroke="#1D1F23" stroke-width="3"/>`;
      s += `<text x="${X(i)}" y="${Y(p.valore) - 13}" fill="#F1F2EE" font-size="12" font-weight="800" text-anchor="middle">${formato(p.valore)}</text>`;
    } else {
      s += `<circle cx="${X(i)}" cy="${Y(p.valore)}" r="${i === punti.length - 1 ? 5 : 4}" fill="#1D1F23" stroke="#F1F2EE" stroke-width="2.5"/>`;
    }
  });
  return s + '</svg>';
}
