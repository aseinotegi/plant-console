// Medidas sobre la ruta del robot. Sin dependencias, para probarlas con node --test.

export type Punto = readonly [number, number];

/** Longitud de una línea quebrada, en metros. */
export function longitud(puntos: readonly Punto[]): number {
  let total = 0;
  for (let i = 1; i < puntos.length; i++) total += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
  return total;
}

/** Longitud de la vuelta completa de un circuito cerrado. */
export function longitudDelCircuito(ruta: readonly Punto[]): number {
  return ruta.length > 1 ? longitud([...ruta, ruta[0]]) : 0;
}

/** Cuánto le queda al robot hasta la válvula, de 0 (ya está) a 1 (la vuelta entera). */
export function fraccionDeDistancia(distanciaM: number, vueltaM: number): number {
  if (!(vueltaM > 0) || !Number.isFinite(distanciaM)) return 1;
  return Math.min(1, Math.max(0, distanciaM / vueltaM));
}
