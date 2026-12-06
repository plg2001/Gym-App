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

/* ---------- posizione calcolata sullo schermo vero ---------- */
// Su iPhone (app sulla schermata Home) il riquadro a cui si aggancia una barra "fissata in basso"
// a volte ha misure sbagliate: dopo la tastiera resta più corto (la barra finisce a metà schermo),
// altre volte è più grande (la barra esce in basso a destra). L'angolo in alto a sinistra però è
// sempre giusto: quindi la barra si posiziona da lì, con misure prese da ciò che si vede davvero.
const sonda = document.createElement('div');
sonda.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;'
  + 'height:var(--tab-b);width:calc(var(--sa-l) + var(--sa-r) + 1px);padding-left:var(--sa-l)';
document.body.append(sonda);

function schermo() {
  const vv = window.visualViewport;
  let w = vv ? vv.width : innerWidth, h = vv ? vv.height : innerHeight;
  // mai più grande dello schermo del telefono (nel verso in cui è tenuto)
  const lungo = Math.max(screen.width, screen.height), corto = Math.min(screen.width, screen.height);
  const orizzontale = w > h;
  w = Math.min(w, orizzontale ? lungo : corto);
  h = Math.min(h, orizzontale ? corto : lungo);
  return { w, h, x: vv ? vv.offsetLeft : 0, y: vv ? vv.offsetTop : 0 };
}

let inAttesaPosizione = 0;
export function posizionaBarra() {
  inAttesaPosizione = 0;
  const { w, h, x, y } = schermo();
  const margine = sonda.offsetHeight;                       // distanza dal fondo (sopra la linea della Home)
  const lati = sonda.offsetWidth - 1;                       // aree sicure a sinistra + destra
  const sinistra = parseFloat(getComputedStyle(sonda).paddingLeft) || 0;
  const larghezza = Math.min(440, w - 28 - lati);
  const altezza = nav.offsetHeight;
  const alto = Math.round(y + h - margine - altezza);
  Object.assign(nav.style, {
    top: `${alto}px`, bottom: 'auto', right: 'auto', margin: '0', maxWidth: 'none',
    left: `${Math.round(x + sinistra + 14 + (w - 28 - lati - larghezza) / 2)}px`, width: `${Math.round(larghezza)}px`,
  });
  document.documentElement.style.setProperty('--barra-y', `${alto}px`);
  document.documentElement.classList.add('barra-calcolata');
}
const riposiziona = () => { if (!inAttesaPosizione) inAttesaPosizione = requestAnimationFrame(posizionaBarra); };

// mentre si scrive (tastiera aperta) la barra si toglie di mezzo; alla chiusura torna al suo posto
const campo = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
document.addEventListener('focusin', (e) => { if (campo(e.target)) nav.classList.add('nascosta'); });
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (campo(document.activeElement)) return;
    nav.classList.remove('nascosta');
    window.scrollTo(window.scrollX, window.scrollY);   // fa ricalcolare a iOS le posizioni fisse
    // la tastiera si chiude con un'animazione: si ricontrolla un paio di volte
    for (const t of [0, 150, 400, 800]) setTimeout(posizionaBarra, t);
  }, 0);
});

window.visualViewport?.addEventListener('resize', riposiziona);
window.visualViewport?.addEventListener('scroll', riposiziona);
window.addEventListener('resize', riposiziona);
window.addEventListener('orientationchange', () => setTimeout(posizionaBarra, 300));
window.addEventListener('pageshow', riposiziona);
window.addEventListener('scroll', riposiziona, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { riposiziona(); setTimeout(posizionaBarra, 400); } });
window.addEventListener('hashchange', () => setTimeout(posizionaBarra, 50));
posizionaBarra();
