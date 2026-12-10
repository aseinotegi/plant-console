// Operaciones sobre series (t, valor). Sin dependencias, para probarlas con node --test.

import type { Serie } from "./tipos.ts";

/** El valor de la serie más cercano a `t`, si está a `maxS` segundos o menos; si no, undefined. */
export function valorCercano(serie: Serie, t: number, maxS: number): number | undefined {
  let mejor: [number, number] | undefined;
  for (const punto of serie) if (!mejor || Math.abs(punto[0] - t) < Math.abs(mejor[0] - t)) mejor = punto;
  return mejor && Math.abs(mejor[0] - t) <= maxS ? mejor[1] : undefined;
}
