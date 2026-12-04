// Barra in basso in vetro liquido: la "lente" scorre sotto la sezione attiva,
// e si può trascinare col dito da una sezione all'altra.
// Su iPhone il vetro (backdrop-filter) sparisce per un attimo se durante il gesto
// nascono o muoiono strati grafici: per questo la lente ha sempre il suo strato
// (will-change in CSS), si muove solo con transform e al massimo una volta per fotogramma.
const nav = document.querySelector('.tabs');
const voci = [...nav.querySelectorAll('a')];
const lente = document.createElement('span');
lente.className = 'lente';
lente.setAttribute('aria-hidden', 'true');
nav.prepend(lente);
// Su iPhone tenere premuto e muovere un link lo "solleva" (trascina e rilascia di iOS): compare una copia
// ingrandita della barra spostata, e l'app non riceve più il dito. Qui i link non si sollevano mai.
for (const a of voci) a.setAttribute('draggable', 'false');
nav.addEventListener('dragstart', (e) => e.preventDefault());

let attuale = -1;

const gocciola = () => {
  lente.classList.remove('muove');
  void lente.offsetWidth;   // riparte l'animazione anche con tocchi rapidi
  lente.classList.add('muove');
};

// porta la lente sotto la sezione `tab` (con la goccia che si allunga mentre si sposta)
export function aggiornaBarra(tab) {
  const i = voci.findIndex(a => a.dataset.tab === tab);
  if (i < 0 || i === attuale) return;
  const prima = attuale;
  attuale = i;
  lente.style.setProperty('--i', i);
  if (prima >= 0) gocciola();
  else requestAnimationFrame(() => nav.classList.add('pronta'));   // al primo disegno niente animazione
}

/* ---------- trascinamento col dito ---------- */
let premuto = null, inizioX = 0, trascino = false, appenaTrascinato = false, sopra = -1;
let misura = null, ultimoX = 0, fotogramma = 0;

const misure = () => {
  const r = nav.getBoundingClientRect();
  const stile = getComputedStyle(nav);
  const sx = parseFloat(stile.paddingLeft), dx = parseFloat(stile.paddingRight);
  return { sinistra: r.left + sx, colonna: (r.width - sx - dx) / voci.length };
};

function disegnaTrascino() {
  fotogramma = 0;
  if (!trascino) return;
  const { sinistra, colonna } = misura;
  const x = Math.max(0, Math.min(colonna * (voci.length - 1), ultimoX - sinistra - colonna / 2));
  lente.style.transform = `translate3d(${x}px, 0, 0)`;
  const i = Math.round(x / colonna);
  if (i !== sopra) { voci[sopra]?.classList.remove('sopra'); voci[i].classList.add('sopra'); sopra = i; }
}

nav.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button > 0) return;
  premuto = e.pointerId; inizioX = e.clientX; trascino = false; sopra = -1;
});

nav.addEventListener('pointermove', (e) => {
  if (e.pointerId !== premuto) return;
  if (!trascino) {
    if (Math.abs(e.clientX - inizioX) < 8) return;
    trascino = true;
    misura = misure();   // misurata una volta sola: niente ricalcoli durante il gesto
    lente.style.transition = 'none';
    nav.classList.add('trascino');
  }
  ultimoX = e.clientX;
  if (!fotogramma) fotogramma = requestAnimationFrame(disegnaTrascino);
});

// annulla = il sistema si è preso il gesto (es. scorrimento della Home su iPhone): la lente torna al suo posto
function fine(e, annulla) {
  if (e.pointerId !== premuto) return;
  premuto = null;
  if (fotogramma) { cancelAnimationFrame(fotogramma); fotogramma = 0; }
  if (!trascino) return;
  trascino = false; appenaTrascinato = !annulla;
  nav.classList.remove('trascino');
  lente.style.transition = '';
  lente.style.transform = '';
  const scelta = annulla ? null : voci[sopra];
  voci[sopra]?.classList.remove('sopra');
  sopra = -1;
  if (scelta && voci.indexOf(scelta) !== attuale) location.hash = scelta.getAttribute('href');
  else gocciola();
  if (appenaTrascinato) setTimeout(() => { appenaTrascinato = false; }, 350);
}
// il dito può essere alzato fuori dalla barra: si ascolta su tutta la finestra
window.addEventListener('pointerup', (e) => fine(e, false), true);
window.addEventListener('pointercancel', (e) => fine(e, true), true);

// Su iPhone a volte il gesto finisce senza pointerup (iOS se lo prende): appena tutte le dita
// sono alzate, se il trascinamento è ancora aperto lo si chiude, così la lente non resta a metà.
window.addEventListener('touchend', (e) => {
  if (e.touches.length || premuto === null) return;
  const id = premuto;
  setTimeout(() => { if (premuto === id) fine({ pointerId: id }, !trascino); }, 80);
}, true);
window.addEventListener('touchcancel', () => { if (premuto !== null) fine({ pointerId: premuto }, true); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden && premuto !== null) fine({ pointerId: premuto }, true); });

// il gesto che parte dalla barra è solo nostro: iOS non deve scorrere, rimbalzare o ingrandire la pagina
nav.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

// dopo un trascinamento il click che segue non deve aprire il link toccato all'inizio
nav.addEventListener('click', (e) => {
  if (appenaTrascinato) { e.preventDefault(); appenaTrascinato = false; }
}, true);
