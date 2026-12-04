// Barra in basso in vetro liquido: la "lente" scorre sotto la sezione attiva.
// Si cambia sezione con un tocco. Il trascinamento col dito è stato tolto:
// su iPhone il gesto veniva preso dal sistema e la barra si rompeva.
const nav = document.querySelector('.tabs');
const voci = [...nav.querySelectorAll('a')];
const lente = document.createElement('span');
lente.className = 'lente';
lente.setAttribute('aria-hidden', 'true');
nav.prepend(lente);

// tenere premuta un'icona non deve "sollevarla" (trascina e rilascia di iOS)
for (const a of voci) a.setAttribute('draggable', 'false');
nav.addEventListener('dragstart', (e) => e.preventDefault());

let attuale = -1;

// porta la lente sotto la sezione `tab` (con la goccia che si allunga mentre si sposta)
export function aggiornaBarra(tab) {
  const i = voci.findIndex(a => a.dataset.tab === tab);
  if (i < 0 || i === attuale) return;
  const prima = attuale;
  attuale = i;
  lente.style.setProperty('--i', i);
  if (prima >= 0) {
    lente.classList.remove('muove');
    void lente.offsetWidth;   // riparte l'animazione anche con tocchi rapidi
    lente.classList.add('muove');
  } else {
    requestAnimationFrame(() => nav.classList.add('pronta'));   // al primo disegno niente animazione
  }
}
