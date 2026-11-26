// Schermata Allena: giorno proposto e avvio dell'allenamento.
import { h, vai } from './dom.js';
import * as db from '../db.js';
import { giornoProposto, settimanaScheda } from '../logica/storico.js';
import { iniziaAllenamento } from './allenamento.js';

let scelto = null;   // giorno scelto a mano in questa sessione

const quando = (iso) => {
  const d = new Date(iso), oggi = new Date();
  const giorni = Math.round((new Date(oggi.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (giorni === 0) return 'oggi';
  if (giorni === 1) return 'ieri';
  if (giorni < 7) return d.toLocaleDateString('it-IT', { weekday: 'long' });
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
};

export async function render(root) {
  if (await db.getInCorso()) { vai('#/allenamento'); return; }
  const scheda = await db.getSchedaAttiva();
  const banner = h('div', { id: 'banner-scheda' });
  root.append(banner);
  import('../avvio.js').then(m => m.mostraBanner?.(banner));

  if (!scheda) {
    root.append(h('div', { class: 'vuoto' },
      h('h1', { class: 't-l' }, 'Pronto ad allenarti?'),
      h('p', { class: 't-s' }, 'Prima serve una scheda: crea i tuoi giorni e i tuoi esercizi.'),
      h('a', { class: 'btn btn-main', href: '#/scheda' }, 'Vai alla scheda')));
    return;
  }

  const allenamenti = await db.getAllenamenti();
  const proposto = giornoProposto(scheda, allenamenti);
  if (!scheda.giorni.some(g => g.id === scelto)) scelto = null;
  const g = scheda.giorni.find(x => x.id === (scelto ?? proposto));
  const ultimo = allenamenti.filter(a => a.stato === 'finito').at(-1);
  const ultimoQuesto = allenamenti.filter(a => a.stato === 'finito' && a.giornoId === g.id).at(-1);
  const settimana = settimanaScheda(scheda);

  root.append(
    h('header', { class: 'allena-testa' },
      h('p', { class: 't-s' }, settimana ? `${scheda.nome}, settimana ${settimana} di ${scheda.settimane}` : scheda.nome),
      ultimo ? h('p', { class: 't-s' }, `Ultimo allenamento ${quando(ultimo.inizio)}`) : null),
    h('section', { class: 'giorno-oggi' },
      h('span', { class: 'lettera-oggi', 'aria-hidden': 'true' }, g.lettera),
      h('h1', { class: 't-l' }, g.nome),
      h('p', { class: 't-s' }, [
        `${g.esercizi.length} esercizi`,
        ultimoQuesto ? `, l'ultima volta ${quando(ultimoQuesto.inizio)}` : ', mai fatto finora',
      ].join('')),
      h('ol', { class: 'anteprima' }, g.esercizi.map(e => h('li', {}, e.nome)))),
    h('div', { class: 'spazio' }),
    scheda.giorni.length > 1 ? h('div', { class: 'altri-giorni', role: 'group', 'aria-label': 'Scegli un altro giorno' },
      scheda.giorni.map(x => h('button', {
        class: 'chip-giorno', 'aria-pressed': String(x.id === g.id),
        onclick: () => { scelto = x.id; vai('#/allena'); },
      }, h('b', {}, x.lettera), h('span', {}, x.nome)))) : null,
    h('button', { class: 'btn btn-main largo', disabled: !g.esercizi.length, onclick: async (ev) => {
      ev.currentTarget.disabled = true;
      await iniziaAllenamento(scheda, g.id);
      scelto = null;
      vai('#/allenamento');
    } }, `Allena il giorno ${g.lettera}`),
  );
}
