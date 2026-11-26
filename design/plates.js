// Disegna un bilanciere caricato con i dischi giusti per il peso indicato.
// Uso: <div class="barbell" data-kg="82.5"></div>  → renderBarbells()
const PLATES = [
  { kg: 25,   color: "var(--d25)",  h: 96, w: 19 },
  { kg: 20,   color: "var(--d20)",  h: 96, w: 16 },
  { kg: 15,   color: "var(--d15)",  h: 96, w: 13 },
  { kg: 10,   color: "var(--d10)",  h: 96, w: 11 },
  { kg: 5,    color: "var(--d5)",   h: 60, w: 10 },
  { kg: 2.5,  color: "var(--d25)",  h: 48, w: 8 },
  { kg: 1.25, color: "var(--d125)", h: 38, w: 6 },
];
const BAR_KG = 20;

function platesPerSide(total) {
  let rest = Math.max(0, (total - BAR_KG) / 2);
  const out = [];
  for (const p of PLATES) {
    while (rest + 1e-9 >= p.kg) { out.push(p); rest -= p.kg; }
  }
  return out;
}

function fmtKg(n) { return String(n).replace(".", ","); }

function barbellSVG(total, { width = 350, height = 104 } = {}) {
  const plates = platesPerSide(total);
  const cy = height / 2;
  const sleeveStart = 108;           // dove inizia il manicotto (dal bordo)
  let s = `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Bilanciere da ${fmtKg(total)} kg">`;
  // asta con zigrinatura
  s += `<rect x="${sleeveStart}" y="${cy - 3}" width="${width - sleeveStart * 2}" height="6" rx="1" fill="#6d727b"/>`;
  s += `<pattern id="k" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="4" fill="#9aa0a8"/></pattern>`;
  s += `<rect x="${sleeveStart + 30}" y="${cy - 3}" width="${width / 2 - sleeveStart - 42}" height="6" fill="url(#k)"/>`;
  s += `<rect x="${width / 2 + 12}" y="${cy - 3}" width="${width / 2 - sleeveStart - 42}" height="6" fill="url(#k)"/>`;
  // manicotti
  s += `<rect x="6" y="${cy - 5}" width="${sleeveStart - 4}" height="10" rx="2" fill="#b9bec6"/>`;
  s += `<rect x="${width - sleeveStart - 2}" y="${cy - 5}" width="${sleeveStart - 4}" height="10" rx="2" fill="#b9bec6"/>`;
  // collari
  s += `<rect x="${sleeveStart - 4}" y="${cy - 11}" width="6" height="22" rx="1" fill="#d4d7dc"/>`;
  s += `<rect x="${width - sleeveStart - 2}" y="${cy - 11}" width="6" height="22" rx="1" fill="#d4d7dc"/>`;
  // dischi (dal collare verso l'esterno), speculari
  let xL = sleeveStart - 6, xR = width - sleeveStart + 4;
  plates.forEach((p, i) => {
    const y = cy - p.h / 2;
    const d = `style="animation-delay:${i * 45}ms"`;
    s += `<rect class="pl" ${d} x="${xL - p.w}" y="${y}" width="${p.w}" height="${p.h}" rx="2" fill="${p.color}"/>`;
    s += `<rect class="pl" ${d} x="${xR}" y="${y}" width="${p.w}" height="${p.h}" rx="2" fill="${p.color}"/>`;
    // riflesso sul bordo del disco
    s += `<rect class="pl" ${d} x="${xL - p.w + 2}" y="${y + 4}" width="2" height="${p.h - 8}" rx="1" fill="#fff" opacity=".22"/>`;
    s += `<rect class="pl" ${d} x="${xR + 2}" y="${y + 4}" width="2" height="${p.h - 8}" rx="1" fill="#fff" opacity=".22"/>`;
    xL -= p.w + 1.5; xR += p.w + 1.5;
  });
  s += `</svg>`;
  return s;
}

function platesLabel(total) {
  const p = platesPerSide(total);
  if (!p.length) return "Solo bilanciere";
  return "Per lato " + p.map(x => fmtKg(x.kg)).join(" + ");
}

function renderBarbells(root = document) {
  root.querySelectorAll(".barbell").forEach(el => {
    const kg = parseFloat(el.dataset.kg);
    el.innerHTML = barbellSVG(kg);
    const lab = el.parentElement.querySelector(".barbell-label");
    if (lab) lab.textContent = platesLabel(kg);
  });
}

// Icone tab bar (tratto semplice, disegnate a mano)
const ICONS = {
  allena: '<svg viewBox="0 0 26 26"><path d="M2 13h22M5 8v10M8 6v14M21 8v10M18 6v14"/></svg>',
  scheda: '<svg viewBox="0 0 26 26"><path d="M6 4h14v18H6zM10 9h6M10 13h6M10 17h4"/></svg>',
  progressi: '<svg viewBox="0 0 26 26"><path d="M3 21l6-7 5 4 9-12M17 6h6v6"/></svg>',
  impostazioni: '<svg viewBox="0 0 26 26"><path d="M4 7h18M4 13h18M4 19h18"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><circle cx="17" cy="13" r="2.2" fill="currentColor"/><circle cx="11" cy="19" r="2.2" fill="currentColor"/></svg>',
};
function renderTabs() {
  document.querySelectorAll(".tabs a[data-i]").forEach(a => {
    a.insertAdjacentHTML("afterbegin", ICONS[a.dataset.i]);
  });
}

document.addEventListener("DOMContentLoaded", () => { renderBarbells(); renderTabs(); });
