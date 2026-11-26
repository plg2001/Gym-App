// Controlli riusabili: stepper, selettore segmentato, interruttore.
import { h } from './dom.js';

export function stepper(valore, min, max, etichetta, onchange) {
  const v = h('span', { class: 'v', 'aria-live': 'polite' }, String(valore));
  const imposta = (n) => { valore = Math.max(min, Math.min(max, n)); v.textContent = valore; onchange(valore); };
  return h('div', { class: 'stepper', role: 'group', 'aria-label': etichetta },
    h('button', { type: 'button', 'aria-label': `${etichetta}: meno`, onclick: () => imposta(valore - 1) }, '−'), v,
    h('button', { type: 'button', 'aria-label': `${etichetta}: più`, onclick: () => imposta(valore + 1) }, '+'));
}

// opzioni: [[valore, contenuto], ...]
export function segmentato(opzioni, attuale, onchange, classe = '') {
  const el = h('div', { class: 'seg ' + classe, role: 'group' });
  for (const [valore, contenuto] of opzioni) {
    const b = h('button', { type: 'button', 'aria-pressed': String(valore === attuale), onclick: () => {
      el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true'); onchange(valore);
    } }, contenuto);
    b.dataset.valore = String(valore);
    el.append(b);
  }
  el.imposta = (valore) => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.valore === String(valore))));
  return el;
}

export function interruttore(testo, sotto, attivo, onchange) {
  const t = h('button', { type: 'button', class: 'tog', role: 'switch', 'aria-checked': String(attivo), 'aria-label': testo, onclick: () => {
    attivo = !attivo; t.setAttribute('aria-checked', String(attivo)); onchange(attivo);
  } });
  return h('div', { class: 'voce' }, h('div', { class: 'cresci' }, h('div', { class: 't-b' }, testo), sotto ? h('div', { class: 't-s' }, sotto) : null), t);
}

export const ATTREZZI = [
  ['bilanciere', 'Bilanciere'], ['ez', 'EZ'], ['manubri', 'Manubri'],
  ['macchina', 'Macchina'], ['cavo', 'Cavo'], ['corpo', 'Corpo libero'],
];
