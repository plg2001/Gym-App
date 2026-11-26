import { h } from './dom.js';
export async function render(root) { root.append(h('h1', { class: 't-l' }, 'scheda')); }
export async function renderArchivio(root) { root.append(h('h1', { class: 't-l' }, 'archivio')); }
