// Bilanciere (dritto o EZ) caricato con i dischi IWF giusti.
import { dischiPerLato } from '../logica/carico.js';
import { fmtKg } from '../logica/formati.js';

const ASPETTO = {
  25:   { colore: 'var(--d25)',  h: 96, w: 19 },
  20:   { colore: 'var(--d20)',  h: 96, w: 16 },
  15:   { colore: 'var(--d15)',  h: 96, w: 13 },
  10:   { colore: 'var(--d10)',  h: 96, w: 11 },
  5:    { colore: 'var(--d5)',   h: 60, w: 10 },
  2.5:  { colore: 'var(--d25)',  h: 48, w: 8 },
  1.25: { colore: 'var(--d125)', h: 38, w: 6 },
};

export function etichettaDischi(kg, pesoAsta) {
  if (kg < pesoAsta) return `Meno del bilanciere da ${fmtKg(pesoAsta)} kg`;
  const { dischi, resto } = dischiPerLato(kg, pesoAsta);
  if (!dischi.length && !resto) return 'Solo bilanciere';
  let t = dischi.length ? 'Per lato ' + dischi.map(fmtKg).join(' + ') : 'Nessun disco';
  if (resto > 0) t += `, più ${fmtKg(resto * 2)} non caricabile`;
  return t;
}

export function svgBilanciere(kg, pesoAsta, { ez = false } = {}) {
  const L = 350, H = 104, cy = H / 2, manicotto = 108;
  const { dischi } = dischiPerLato(kg, pesoAsta);
  let s = `<svg class="viz" viewBox="0 0 ${L} ${H}" width="100%" role="img" aria-label="Bilanciere da ${fmtKg(kg)} kg" data-asta="${ez ? 'ez' : 'dritta'}">`;
  // asta: dritta con zigrinatura, oppure EZ sagomata
  if (ez) {
    const x0 = manicotto, x1 = L - manicotto, m = L / 2;
    s += `<path d="M${x0} ${cy} L${m - 52} ${cy} L${m - 38} ${cy - 7} L${m - 24} ${cy + 7} L${m - 10} ${cy - 5} L${m + 10} ${cy - 5} L${m + 24} ${cy + 7} L${m + 38} ${cy - 7} L${m + 52} ${cy} L${x1} ${cy}" fill="none" stroke="#7d838c" stroke-width="6" stroke-linejoin="round"/>`;
  } else {
    s += `<defs><pattern id="zig" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="4" fill="#9aa0a8"/></pattern></defs>`;
    s += `<rect x="${manicotto}" y="${cy - 3}" width="${L - manicotto * 2}" height="6" rx="1" fill="#6d727b"/>`;
    s += `<rect x="${manicotto + 22}" y="${cy - 3}" width="${L / 2 - manicotto - 34}" height="6" fill="url(#zig)"/>`;
    s += `<rect x="${L / 2 + 12}" y="${cy - 3}" width="${L / 2 - manicotto - 34}" height="6" fill="url(#zig)"/>`;
  }
  // manicotti e collari
  s += `<rect x="6" y="${cy - 5}" width="${manicotto - 4}" height="10" rx="2" fill="#b9bec6"/>`;
  s += `<rect x="${L - manicotto - 2}" y="${cy - 5}" width="${manicotto - 4}" height="10" rx="2" fill="#b9bec6"/>`;
  s += `<rect x="${manicotto - 4}" y="${cy - 11}" width="6" height="22" rx="1" fill="#d4d7dc"/>`;
  s += `<rect x="${L - manicotto - 2}" y="${cy - 11}" width="6" height="22" rx="1" fill="#d4d7dc"/>`;
  // dischi dal collare verso l'esterno, speculari
  let xL = manicotto - 6, xR = L - manicotto + 4;
  dischi.forEach((d, i) => {
    const p = ASPETTO[d], y = cy - p.h / 2, rit = `style="animation-delay:${i * 45}ms"`;
    s += `<rect class="pl disco" ${rit} x="${xL - p.w}" y="${y}" width="${p.w}" height="${p.h}" rx="2" fill="${p.colore}"/>`;
    s += `<rect class="pl disco" ${rit} x="${xR}" y="${y}" width="${p.w}" height="${p.h}" rx="2" fill="${p.colore}"/>`;
    s += `<rect class="pl" ${rit} x="${xL - p.w + 2}" y="${y + 4}" width="2" height="${p.h - 8}" rx="1" fill="#fff" opacity=".22"/>`;
    s += `<rect class="pl" ${rit} x="${xR + 2}" y="${y + 4}" width="2" height="${p.h - 8}" rx="1" fill="#fff" opacity=".22"/>`;
    xL -= p.w + 1.5; xR += p.w + 1.5;
  });
  return s + '</svg>';
}
