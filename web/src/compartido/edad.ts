// Cuánto dura un dato bueno. Una lectura más vieja que el plazo que acepta la regla
// está caducada: se enseña tachada y con su edad, nunca en rojo ni como si fuera de ahora.
// Sin dependencias y con el tiempo inyectado, para probarlo con node --test.

/** Plazos de la regla de sobrepresión (config/rules.yaml): 45 s la foto, 30 s el PLC. */
export const PLAZO_FOTO_S = 45;
export const PLAZO_PLC_S = 30;

/** Un valor sin regla caduca cuando se salta tres periodos de publicación. */
export const PERIODOS_DE_GRACIA = 3;

export type Estado = "normal" | "aviso" | "alarma" | "caducada" | "sindato" | "sinconexion";

/** Segundos desde que se produjo el dato. Un reloj adelantado no da edades negativas. */
export function edad(producido: number | undefined, ahora: number): number | undefined {
  return producido === undefined ? undefined : Math.max(0, ahora - producido);
}

/** El periodo habitual de una serie de (t, v): la mediana de los saltos entre puntos. */
export function periodoDe(puntos: readonly [number, number][]): number | undefined {
  if (puntos.length < 3) return undefined;
  const saltos: number[] = [];
  for (let i = 1; i < puntos.length; i++) saltos.push(puntos[i][0] - puntos[i - 1][0]);
  saltos.sort((a, b) => a - b);
  const medio = saltos[Math.floor((saltos.length - 1) / 2)];
  return medio > 0 ? medio : undefined;
}

/** El plazo de un dato: el de su regla si la tiene; si no, tres periodos. Sin nada de eso, no caduca. */
export function plazoDe(opciones: { plazoRegla?: number; periodo?: number }): number | undefined {
  if (opciones.plazoRegla !== undefined && opciones.plazoRegla > 0) return opciones.plazoRegla;
  if (opciones.periodo !== undefined && opciones.periodo > 0) return opciones.periodo * PERIODOS_DE_GRACIA;
  return undefined;
}

export function caducada(edadS: number | undefined, plazoS: number | undefined): boolean {
  return edadS !== undefined && plazoS !== undefined && edadS > plazoS;
}

export interface Lectura {
  /** El valor, o null si no hay lectura (foto ilegible, punto sin visitar). */
  valor: number | null | undefined;
  edadS: number | undefined;
  plazoS: number | undefined;
  /** ¿Hay conexión con la planta? Sin ella no se sabe nada de lo que se ve. */
  conexion: boolean;
  limiteAlarma?: number;
  limiteAviso?: number;
}

/**
 * El estado con el que se pinta una lectura. El orden importa: sin conexión y caducada ganan a la alarma,
 * porque una alarma vieja no es una alarma de ahora; y la caducada no es nunca «alarma».
 */
export function estadoDe(l: Lectura): Estado {
  if (!l.conexion) return "sinconexion";
  if (l.valor === null || l.valor === undefined || !Number.isFinite(l.valor)) return "sindato";
  if (caducada(l.edadS, l.plazoS)) return "caducada";
  if (l.limiteAlarma !== undefined && l.valor > l.limiteAlarma) return "alarma";
  if (l.limiteAviso !== undefined && l.valor > l.limiteAviso) return "aviso";
  return "normal";
}

export interface Conexion {
  socket: boolean;
  /** Cuándo llegó el último mensaje por el WebSocket (s), o undefined si aún no ha llegado ninguno. */
  ultimoMensaje: number | undefined;
  /** Desde cuándo está cortado el socket (s), o undefined si está abierto. */
  cortadoDesde: number | undefined;
}

export type EstadoConexion = { tipo: "enlinea" } | { tipo: "reconectando"; datosDe: number | undefined; segundos: number } | { tipo: "sinconexion"; datosDe: number | undefined };

/** Más de este tiempo cortado se da por perdido: la banda pasa de «reconectando» a «sin conexión». */
export const RECONECTANDO_S = 20;

export function estadoConexion(c: Conexion, ahora: number): EstadoConexion {
  if (c.socket) return { tipo: "enlinea" };
  const segundos = c.cortadoDesde === undefined ? 0 : Math.max(0, ahora - c.cortadoDesde);
  if (segundos <= RECONECTANDO_S) return { tipo: "reconectando", datosDe: c.ultimoMensaje, segundos };
  return { tipo: "sinconexion", datosDe: c.ultimoMensaje };
}

export interface CondicionDeRegla {
  topic: string;
  max_age_s?: number;
}

/** El plazo que la regla da a un topic: el menor de sus condiciones (si ninguna lo pide, undefined). */
export function plazoDeRegla(reglas: readonly { when?: readonly CondicionDeRegla[]; clear_when?: readonly CondicionDeRegla[] }[], topic: string): number | undefined {
  const plazos: number[] = [];
  for (const r of reglas)
    for (const c of [...(r.when ?? []), ...(r.clear_when ?? [])]) if (c.topic === topic && typeof c.max_age_s === "number" && c.max_age_s > 0) plazos.push(c.max_age_s);
  return plazos.length ? Math.min(...plazos) : undefined;
}

/** El límite de alarma que se aplica a una lectura: solo mientras la alarma esté activa. Sin ella, la lectura va en gris. */
export function alarmaVigente(limiteBar: number, alarmaActiva: boolean): number | undefined {
  return alarmaActiva ? limiteBar : undefined;
}
