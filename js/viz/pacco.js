// Pacco pesi di macchine e cavi, con il perno inserito.
import { piastraPacco } from '../logica/carico.js';
import { fmtKg } from '../logica/formati.js';

const PIASTRE = 12;

export function svgPacco(kg) {
  const passo = kg > PIASTRE * 5 ? 10 : 5;
  const perno = Math.min(PIASTRE, piastraPacco(kg, passo));
  // pacco disegnato in orizzontale, come visto di lato: colonne = piastre
  const L = 350, H = 104, larg = 24, gap = 3, x0 = (L - PIASTRE * (larg + gap) + gap) / 2, y = 18, alt = 68;
  let s = `<svg class="viz" viewBox="0 0 ${L} ${H}" width="100%" role="img" aria-label="Pacco pesi, perno a ${fmtKg(kg)} kg" data-perno="${perno}">`;
  // guide
  s += `<rect x="${x0 - 14}" y="${y + 14}" width="${PIASTRE * (larg + gap) + 26}" height="3" fill="#4a505a"/>`;
  s += `<rect x="${x0 - 14}" y="${y + alt - 17}" width="${PIASTRE * (larg + gap) + 26}" height="3" fill="#4a505a"/>`;
  for (let i = 1; i <= PIASTRE; i++) {
    const x = x0 + (i - 1) * (larg + gap);
    const sollevata = i <= perno;
    s += `<rect class="pl" style="animation-delay:${i * 18}ms" x="${x}" y="${y}" width="${larg}" height="${alt}" rx="2" fill="${sollevata ? 'var(--magnesite)' : 'var(--acciaio)'}"/>`;
    s += `<rect x="${x + larg / 2 - 2}" y="${y + alt / 2 - 2}" width="4" height="4" rx="1" fill="${sollevata ? '#9aa0a8' : '#2b2f36'}"/>`;
  }
  // perno
  const xp = x0 + (perno - 1) * (larg + gap) + larg / 2;
  s += `<rect x="${xp - 3}" y="${y - 12}" width="6" height="${alt + 24}" rx="3" fill="var(--d15)"/>`;
  s += `<circle cx="${xp}" cy="${y - 12}" r="8" fill="var(--d15)"/>`;
  return s + '</svg>';
}
