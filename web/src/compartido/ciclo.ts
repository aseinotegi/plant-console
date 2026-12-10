// Cuándo empieza la siguiente sobrepresión, a partir del escenario que publica el simulador
// (/api/escenario): la fase del ciclo, su duración, el segundo en que empieza la perturbación
// y el perfil de presión de entrada. Sin dependencias, para probarlo con node --test.

import type { Escenario } from "./tipos.ts";

export interface Ciclo {
  /** ¿Hay una sobrepresión sin cerrar? Falso en cuanto el robot cierra la válvula. */
  enCurso: boolean;
  /** Segundos desde que empezó la perturbación (solo en curso). */
  desde?: number;
  /** Segundos hasta que empieza la siguiente. */
  siguienteEn: number;
}

/** El segundo del ciclo en que el perfil vuelve a su valor base. */
export function finDeLaPerturbacion(e: Pick<Escenario, "perfil" | "perturbacion_s">): number {
  const base = e.perfil.length ? e.perfil[0][1] : 0;
  let fin = e.perturbacion_s;
  for (const [t, v] of e.perfil) if (t >= e.perturbacion_s && Math.abs(v - base) > 0.05) fin = t;
  // el primer punto ya vuelto al valor base tras el último punto alto
  const siguiente = e.perfil.find(([t, v]) => t > fin && Math.abs(v - base) <= 0.05);
  return siguiente ? siguiente[0] : fin;
}

export function cicloDe(e: Escenario): Ciclo | undefined {
  if (![e.fase_s, e.ciclo_s, e.perturbacion_s].every(Number.isFinite) || e.ciclo_s <= 0) return undefined;
  const fase = ((e.fase_s % e.ciclo_s) + e.ciclo_s) % e.ciclo_s;
  const fin = finDeLaPerturbacion(e);
  // Con la válvula ya cerrada la presión del PLC baja aunque la entrada siga alta: se da por terminada.
  if (fase >= e.perturbacion_s && fase < fin && e.valvula_cerrada !== true) {
    return { enCurso: true, desde: fase - e.perturbacion_s, siguienteEn: e.ciclo_s - (fase - e.perturbacion_s) };
  }
  const falta = e.perturbacion_s - fase;
  return { enCurso: false, siguienteEn: falta > 0 ? falta : falta + e.ciclo_s };
}
