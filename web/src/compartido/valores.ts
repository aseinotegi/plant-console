// El valor de una lectura del UNS como número. Un booleano del PLC (la bomba en marcha) es
// 1 o 0; lo que no es ni número ni booleano no tiene valor numérico.

export function numeroDe(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "boolean") return valor ? 1 : 0;
  return null;
}

/** «en marcha» o «parada» para el booleano de una bomba; una raya si no hay dato. */
export function rotuloDeMarcha(valor: number | null | undefined): string {
  return valor === undefined || valor === null ? "—" : valor ? "en marcha" : "parada";
}
