// Sceglie il visualizzatore giusto per l'attrezzo.
import { svgBilanciere, etichettaDischi } from './bilanciere.js';
import { svgManubri } from './manubri.js';
import { svgPacco } from './pacco.js';

export function svgCarico(attrezzo, kg, impostazioni) {
  if (kg == null || attrezzo === 'corpo') return null;
  switch (attrezzo) {
    case 'bilanciere':
      return { svg: svgBilanciere(kg, impostazioni.pesoBilanciere), etichetta: etichettaDischi(kg, impostazioni.pesoBilanciere) };
    case 'ez':
      return { svg: svgBilanciere(kg, impostazioni.pesoEZ, { ez: true }), etichetta: etichettaDischi(kg, impostazioni.pesoEZ) };
    case 'manubri':
      return { svg: svgManubri(kg), etichetta: 'Peso per manubrio' };
    case 'macchina':
    case 'cavo':
      return { svg: svgPacco(kg), etichetta: attrezzo === 'cavo' ? 'Pacco pesi del cavo' : 'Pacco pesi della macchina' };
    default:
      return null;
  }
}
