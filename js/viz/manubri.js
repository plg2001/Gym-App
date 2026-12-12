// Coppia di manubri: il peso è per manubrio.
import { fmtKg } from '../logica/formati.js';

function manubrio(x, y, kg, scala) {
  const w = 120 * scala, h = 46 * scala;
  const tw = 20 * scala, ex = 12 * scala;
  // posizione e animazione su due gruppi diversi: su iPhone l'animazione (transform CSS) cancella il translate
  let s = `<g transform="translate(${x} ${y})"><g class="pl">`;
  s += `<rect x="${tw + ex}" y="${h / 2 - 4 * scala}" width="${w - 2 * (tw + ex)}" height="${8 * scala}" rx="${2 * scala}" fill="#9aa0a8"/>`;
  for (const lato of [0, 1]) {
    const bx = lato ? w - tw - ex : ex;
    s += `<rect x="${bx}" y="0" width="${tw}" height="${h}" rx="${5 * scala}" fill="#2b2f36" stroke="#4a505a" stroke-width="1.5"/>`;
    s += `<rect x="${lato ? bx + tw : 0}" y="${h / 2 - 9 * scala}" width="${ex}" height="${18 * scala}" rx="${3 * scala}" fill="#3a3f48"/>`;
    s += `<rect x="${bx + 3 * scala}" y="${4 * scala}" width="${3 * scala}" height="${h - 8 * scala}" rx="1" fill="#fff" opacity=".12"/>`;
  }
  s += `<text x="${w / 2}" y="${h / 2 - 9 * scala}" text-anchor="middle" font-size="${15 * scala}" font-weight="900" fill="#F1F2EE" style="font-stretch:125%">${fmtKg(kg)}</text>`;
  return s + '</g></g>';
}

export function svgManubri(kg) {
  const L = 350, H = 104;
  let s = `<svg class="viz" viewBox="0 0 ${L} ${H}" width="100%" role="img" aria-label="Due manubri da ${fmtKg(kg)} kg">`;
  s += manubrio(42, 34, kg, 1.05);
  s += manubrio(182, 34, kg, 1.05);
  return s + '</svg>';
}
