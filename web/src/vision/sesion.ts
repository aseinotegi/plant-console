// Las cifras de «Esta sesión»: lo que la consola ha visto desde que se abrió la página.
// Sin dependencias, para probarlo con node --test. No es una evaluación del modelo: son pocas fotos.

export interface Lectura {
  poi: string;
  /** La lectura salió válida (calidad «good»). */
  valida: boolean;
  /** ¿Coincide con el valor real de la foto? null si el catálogo no lo dice. */
  acierto: boolean | null;
  /** Diferencia con el valor real, en la unidad del punto; null si no es numérico o no se sabe. */
  error: number | null;
  confianza: number | null;
}

export interface Fila {
  poi: string;
  fotos: number;
  validas: number;
  aciertos: number;
  juzgadas: number;
  errorMedio: number | null;
  confianza: number | null;
}

export interface Sesion {
  fotos: number;
  validas: number;
  aciertos: number;
  juzgadas: number;
  /** Lecturas válidas (con confianza suficiente) cuyo valor no coincide con el real. */
  fallosSeguros: number;
  filas: Fila[];
}

const media = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const finitos = (xs: (number | null)[]): number[] => xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x));

function fila(poi: string, lecturas: Lectura[]): Fila {
  return {
    poi,
    fotos: lecturas.length,
    validas: lecturas.filter((l) => l.valida).length,
    aciertos: lecturas.filter((l) => l.acierto === true).length,
    juzgadas: lecturas.filter((l) => l.acierto !== null).length,
    errorMedio: media(finitos(lecturas.map((l) => l.error))),
    confianza: media(finitos(lecturas.map((l) => l.confianza))),
  };
}

/** Resume las lecturas; `puntos` fija las filas y su orden (los puntos sin fotos salen con ceros). */
export function resumir(lecturas: readonly Lectura[], puntos: readonly string[]): Sesion {
  const todos = fila("", [...lecturas]);
  return {
    fotos: todos.fotos,
    validas: todos.validas,
    aciertos: todos.aciertos,
    juzgadas: todos.juzgadas,
    fallosSeguros: lecturas.filter((l) => l.valida && l.acierto === false).length,
    filas: puntos.map((poi) => fila(poi, lecturas.filter((l) => l.poi === poi))),
  };
}
