// Calcoli sul carico: dischi per lato e piastra del pacco pesi.

export const DISCHI = [25, 20, 15, 10, 5, 2.5, 1.25];

export function dischiPerLato(totale, pesoAsta) {
  let resto = Math.max(0, (totale - pesoAsta) / 2);
  const dischi = [];
  for (const d of DISCHI) {
    while (resto + 1e-9 >= d) { dischi.push(d); resto -= d; }
  }
  return { dischi, resto: Math.round(resto * 1000) / 1000 };
}

// Indice della piastra (1 = in alto) dove va il perno.
export function piastraPacco(kg, passo = 5) {
  return Math.max(1, Math.ceil(kg / passo - 1e-9));
}
