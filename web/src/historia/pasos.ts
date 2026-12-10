// Los cinco pasos de la sobrepresión, deducidos en el navegador con lo que la consola ya
// recibe: la serie del PT-104, las lecturas de foto del PI-104, los cambios de estado de la
// regla, la misión del robot y la válvula. No hay un «último ciclo» en el servidor: si los
// datos no llegan (la consola acaba de arrancar), el paso queda sin hora y no se inventa.
// Sin dependencias y con el tiempo inyectado, para probarlo con node --test.

import { decimal, duracion, limite } from "../compartido/numeros.ts";

import type { Serie } from "../compartido/tipos.ts";
export type { Serie };

export interface Cambio {
  t: number;
  estado: string;
}

export interface Entrada {
  ahora: number;
  /** El límite de alarma y el de rearme, en bar. */
  alarma: number;
  rearme: number;
  /** PT-104, el PLC: (t, bar). */
  plc: Serie;
  /** PI-104, lo que lee el modelo en cada foto: (t, bar). */
  fotos: Serie;
  /** Cambios de la regla con orden: «activa» y «normal», en orden de tiempo. */
  regla: readonly Cambio[];
  /** La misión del robot a la válvula: «en-camino», «completada». */
  mision: readonly Cambio[];
  /** La válvula, comprobada por el robot: «abierta», «cerrada». */
  valvula: readonly Cambio[];
  /** Cuántas condiciones tiene la regla (para «2 de 2»). */
  condiciones: number;
  /** Distancia del robot a la válvula, en metros, y la que tenía al salir. */
  robot?: { distanciaM: number; salidaM: number };
}

export type EstadoPaso = "hecho" | "encurso" | "pendiente";

export interface Paso {
  n: 1 | 2 | 3 | 4 | 5;
  titulo: string;
  estado: EstadoPaso;
  /** Cuándo pasó (segundos desde 1970), si se sabe. */
  t?: number;
  /** El dato en grande y su rótulo pequeño. */
  dato: string;
  rotulo?: string;
  /** La frase corta. Vacía si basta la barra de avance. */
  frase: string;
  /** Avance de la barra, de 0 a 1, solo en el paso 4 en curso. */
  avance?: number;
}

export interface Historia {
  /** ¿Hay un ciclo en marcha? Falso con el último ya terminado. */
  enCurso: boolean;
  pasos: Paso[];
  /** El paso que toca ahora (1 a 5), o undefined con el ciclo terminado. */
  actual?: number;
  inicio: number;
  fin?: number;
}

interface Episodio {
  inicio: number;
  /** Primer punto por debajo del rearme tras haber pasado el límite. */
  fin?: number;
  maximo: number;
}

/** El último episodio de presión alta de la serie: de pasar el límite a bajar del rearme. */
export function ultimoEpisodio(plc: Serie, alarma: number, rearme: number): Episodio | undefined {
  let actual: Episodio | undefined;
  let ultimo: Episodio | undefined;
  for (const [t, v] of plc) {
    if (!actual && v > alarma) {
      actual = { inicio: t, maximo: v };
      ultimo = actual;
    } else if (actual) {
      actual.maximo = Math.max(actual.maximo, v);
      if (v < rearme) {
        actual.fin = t;
        actual = undefined;
      }
    }
  }
  return ultimo;
}

const primero = <T extends { t: number }>(lista: readonly T[], desde: number, hasta: number, ok: (x: T) => boolean = () => true) =>
  lista.find((x) => x.t >= desde && x.t <= hasta && ok(x));

export function valorEn(serie: Serie, t: number): number | undefined {
  let mejor: readonly [number, number] | undefined;
  for (const p of serie) if (!mejor || Math.abs(p[0] - t) < Math.abs(mejor[0] - t)) mejor = p;
  return mejor?.[1];
}

/** Una cifra sin decimales de más: «8» y no «8,0», pero «7,5». */
const redondo = (v: number) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : decimal(v, 1));

const TITULOS = ["Sube la presión", "Visión y PLC coinciden", "Salta la regla", "El robot cierra la XV-104", "Baja la presión"] as const;

export const AVISO_DE_PASO = [
  "la presión supera el límite",
  "falta la foto del PI-104 para confirmarlo",
  "la regla va a saltar",
  "robot-01 va a cerrar la XV-104",
  "la presión baja hacia el rearme",
] as const;

/** Los cinco pasos, o undefined si en la serie no hay ningún episodio de presión alta. */
export function derivarHistoria(e: Entrada): Historia | undefined {
  const ep = ultimoEpisodio(e.plc, e.alarma, e.rearme);
  if (!ep) return undefined;
  const hasta = ep.fin !== undefined ? ep.fin + 30 : Infinity; // la regla se rearma justo después de que baje la presión
  const t1 = ep.inicio;
  const f = e.fotos.find(([t, v]) => t >= t1 - 1 && t <= hasta && v > e.alarma);
  const activa = primero(e.regla, t1 - 1, hasta, (c) => c.estado === "activa");
  const t3 = activa?.t;
  const completada = t3 === undefined ? undefined : primero(e.mision, t3 - 1, hasta, (c) => c.estado === "completada");
  const cerrada = t3 === undefined ? undefined : primero(e.valvula, t3 - 1, hasta, (c) => c.estado === "cerrada");
  const t4 = completada?.t ?? cerrada?.t;
  const rearmada = t3 === undefined ? undefined : primero(e.regla, t3, hasta, (c) => c.estado === "normal");
  const t5 = rearmada?.t ?? (t4 !== undefined && ep.fin !== undefined ? ep.fin : undefined);

  const tiempos: (number | undefined)[] = [t1, f?.[0], t3, t4, t5];
  // Un paso está hecho si se sabe cuándo pasó o si ya pasó algo posterior (los datos pueden venir a medias).
  const hecho = tiempos.map((t, i) => t !== undefined || tiempos.slice(i + 1).some((x) => x !== undefined));
  const enCurso = !hecho[4];
  const actual = enCurso ? hecho.findIndex((h) => !h) + 1 : undefined;
  const estadoDe = (i: number): EstadoPaso => (hecho[i] ? "hecho" : actual === i + 1 ? "encurso" : "pendiente");
  const plcEn = (t: number | undefined) => (t === undefined ? undefined : valorEn(e.plc, t));
  const lim = limite(e.alarma);

  // Paso 1
  const subida = e.plc.find(([t, v]) => t >= t1 && v >= ep.maximo - 0.2);
  const ultimoPlc = e.plc.length ? e.plc[e.plc.length - 1][1] : undefined;
  const p1: Paso = {
    n: 1,
    titulo: TITULOS[0],
    estado: estadoDe(0),
    t: t1,
    dato: enCurso ? `${decimal(ultimoPlc, 2)} bar` : `${decimal(ep.maximo, 2)} bar`,
    rotulo: enCurso ? "PT-104" : "máximo",
    frase: enCurso
      ? `Lleva ${duracion(e.ahora - t1)} por encima de ${lim} bar.`
      : `Tardó ${duracion((subida?.[0] ?? t1) - t1)} en pasar de ${redondo(e.alarma)} a ${redondo(ep.maximo)} bar.`,
  };
  // Paso 2
  const plcFoto = plcEn(f?.[0]);
  const p2: Paso = {
    n: 2,
    titulo: TITULOS[1],
    estado: estadoDe(1),
    t: f?.[0],
    dato: f && plcFoto !== undefined ? `${decimal(f[1], 1)} ≈ ${decimal(plcFoto, 2)}` : "—",
    rotulo: f ? "bar" : undefined,
    frase:
      f && plcFoto !== undefined
        ? `La foto del PI-104 ${enCurso ? "marca" : "marcaba"} ${decimal(f[1], 1)} bar. El PLC, ${decimal(plcFoto, 2)}.`
        : "Todavía no hay foto del PI-104 con la presión alta.",
  };
  // Paso 3
  const p3: Paso = {
    n: 3,
    titulo: TITULOS[2],
    estado: estadoDe(2),
    t: t3,
    dato: hecho[2] ? `${e.condiciones} de ${e.condiciones}` : "—",
    rotulo: hecho[2] ? "condiciones" : undefined,
    frase: `Foto y PLC por encima de ${lim} bar.`,
  };
  // Paso 4
  const camino = e.robot;
  const avance = camino && camino.salidaM > 0 ? Math.min(1, Math.max(0, 1 - camino.distanciaM / camino.salidaM)) : undefined;
  const p4: Paso = {
    n: 4,
    titulo: TITULOS[3],
    estado: estadoDe(3),
    t: t4,
    dato: hecho[3] ? "Cerrada" : estadoDe(3) === "encurso" ? "En camino" : "Pendiente",
    rotulo: hecho[3] ? (t3 !== undefined && t4 !== undefined ? `en ${duracion(t4 - t3)}` : undefined) : camino ? `a ${decimal(camino.distanciaM, 0)} m` : undefined,
    frase: hecho[3] ? "robot-01 llegó y la cerró." : "",
    avance: !hecho[3] && estadoDe(3) === "encurso" ? avance : undefined,
  };
  // Paso 5
  const valor5 = plcEn(t5);
  const p5: Paso = {
    n: 5,
    titulo: TITULOS[4],
    estado: estadoDe(4),
    t: t5,
    dato: hecho[4] ? `${decimal(valor5, 1)} bar` : "Pendiente",
    rotulo: hecho[4] && t4 !== undefined && t5 !== undefined ? `en ${duracion(t5 - t4)}` : undefined,
    frase: hecho[4] ? `La alarma se rearmó a ${limite(e.rearme)} bar.` : `La alarma se rearma por debajo de ${limite(e.rearme)} bar.`,
  };
  return { enCurso, pasos: [p1, p2, p3, p4, p5], actual, inicio: t1, fin: t5 };
}
