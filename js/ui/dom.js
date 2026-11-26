// Piccoli aiuti per costruire l'interfaccia.

// h('button', { class: 'btn', onclick: fn }, 'Testo', figlio, ...)
export function h(tag, attrs = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  aggiungi(el, figli);
  return el;
}
function aggiungi(el, figli) {
  for (const f of figli.flat(Infinity)) {
    if (f == null || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

// SVG da stringa (già costruita dal codice, mai da input dell'utente).
export function svg(stringa) {
  const t = document.createElement('template');
  t.innerHTML = stringa.trim();
  return t.content.firstElementChild;
}

export const vai = (hash) => { if (location.hash !== hash) location.hash = hash; else window.dispatchEvent(new HashChangeEvent('hashchange')); };

// Foglio dal basso generico: contenuto(chiudi) → nodo. Restituisce una promessa risolta con il valore passato a chiudi().
export function foglio(contenuto) {
  return new Promise(risolvi => {
    const prima = document.activeElement;
    const velo = h('div', { class: 'velo', role: 'dialog', 'aria-modal': 'true' });
    const chiudi = (valore) => {
      velo.remove(); document.removeEventListener('keydown', esc);
      prima?.focus?.(); risolvi(valore);
    };
    const esc = (e) => { if (e.key === 'Escape') chiudi(undefined); };
    velo.addEventListener('click', e => { if (e.target === velo) chiudi(undefined); });
    document.addEventListener('keydown', esc);
    const f = h('div', { class: 'foglio' }, contenuto(chiudi));
    velo.append(f);
    document.body.append(velo);
    f.querySelector('button, input, textarea')?.focus({ preventScroll: true });
  });
}

export function conferma({ titolo, testo, ok = 'Conferma', annulla = 'Annulla', pericolo = false }) {
  return foglio(chiudi => [
    h('h2', { class: 't-m' }, titolo),
    testo ? h('p', { class: 't-s' }, testo) : null,
    h('div', { class: 'azioni' },
      h('button', { class: 'btn ' + (pericolo ? 'btn-pericolo' : 'btn-main'), onclick: () => chiudi(true) }, ok),
      h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(false) }, annulla)),
  ]).then(v => v === true);
}

// Menu di azioni: voci = [{ testo, valore, pericolo }]
export function menu(titolo, voci) {
  return foglio(chiudi => [
    titolo ? h('h2', { class: 't-m' }, titolo) : null,
    h('div', { class: 'pila' }, voci.map(v =>
      h('button', { class: 'btn menu-voce' + (v.pericolo ? ' btn-pericolo' : ''), onclick: () => chiudi(v.valore) }, v.testo))),
    h('button', { class: 'btn btn-vuoto', onclick: () => chiudi(undefined) }, 'Chiudi'),
  ]);
}

let toastAttivo = null;
export function avviso(testo, azione = null, durata = 3000) {
  toastAttivo?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, h('span', {}, testo),
    azione ? h('button', { onclick: () => { t.remove(); azione.fn(); } }, azione.testo) : null);
  document.body.append(t);
  toastAttivo = t;
  setTimeout(() => t.remove(), azione ? Math.max(durata, 6000) : durata);
}

// Testo da mostrare in sicurezza dentro stringhe SVG/HTML.
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ICONE = {
  matita: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
  indietro: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  spunta: '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6"/></svg>',
  piu: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  altro: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg>',
  maniglia: '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.5" fill="currentColor"/><circle cx="15" cy="6" r="1.5" fill="currentColor"/><circle cx="9" cy="12" r="1.5" fill="currentColor"/><circle cx="15" cy="12" r="1.5" fill="currentColor"/><circle cx="9" cy="18" r="1.5" fill="currentColor"/><circle cx="15" cy="18" r="1.5" fill="currentColor"/></svg>',
  cerca: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg>',
};
export const icona = (nome) => svg(ICONE[nome]);
