// Barra in basso in vetro liquido: la "lente" scorre sotto la sezione attiva,
// e si può trascinare col dito da una sezione all'altra.
const nav = document.querySelector('.tabs');
const voci = [...nav.querySelectorAll('a')];
const lente = document.createElement('span');
lente.className = 'lente';
lente.setAttribute('aria-hidden', 'true');
nav.prepend(lente);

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

/* ---------- trascinamento col dito ---------- */
let premuto = null, inizioX = 0, trascino = false, appenaTrascinato = false, sopra = -1;
const misure = () => {
  const r = nav.getBoundingClientRect();
  const stile = getComputedStyle(nav);
  const sx = parseFloat(stile.paddingLeft), dx = parseFloat(stile.paddingRight);
  return { sinistra: r.left + sx, colonna: (r.width - sx - dx) / voci.length };
};

nav.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button > 0) return;
  premuto = e.pointerId; inizioX = e.clientX; trascino = false; sopra = -1;
});

nav.addEventListener('pointermove', (e) => {
  if (e.pointerId !== premuto) return;
  if (!trascino && Math.abs(e.clientX - inizioX) < 8) return;
  if (!trascino) { trascino = true; nav.setPointerCapture(e.pointerId); }
  const { sinistra, colonna } = misure();
  const x = Math.max(0, Math.min(colonna * (voci.length - 1), e.clientX - sinistra - colonna / 2));
  nav.classList.add('trascino');
  lente.style.transform = `translateX(${x}px)`;
  const i = Math.round(x / colonna);
  if (i !== sopra) { voci[sopra]?.classList.remove('sopra'); voci[i].classList.add('sopra'); sopra = i; }
});

const fine = (e) => {
  if (e.pointerId !== premuto) return;
  premuto = null;
  if (nav.hasPointerCapture(e.pointerId)) nav.releasePointerCapture(e.pointerId);
  if (!trascino) return;
  trascino = false; appenaTrascinato = true;
  nav.classList.remove('trascino');
  lente.style.transform = '';
  voci[sopra]?.classList.remove('sopra');
  const scelta = voci[sopra];
  if (scelta && sopra !== attuale) location.hash = scelta.getAttribute('href');
  else { lente.classList.remove('muove'); void lente.offsetWidth; lente.classList.add('muove'); }
  setTimeout(() => { appenaTrascinato = false; }, 350);
};
nav.addEventListener('pointerup', fine);
nav.addEventListener('pointercancel', fine);

// dopo un trascinamento il click che segue non deve aprire il link toccato all'inizio
nav.addEventListener('click', (e) => {
  if (appenaTrascinato) { e.preventDefault(); appenaTrascinato = false; }
}, true);
