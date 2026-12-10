// El texto de las puertas de la portada que salen de datos del servidor.

/** «Último dato hace 2 s» si la base responde; si no, lo dice. El estado es el de planta1/servicios/historian/db. */
export function textoDelHistorico(baseDeDatos: unknown, ultimoDatoT: number | undefined, ahora: number, hace: (s: number) => string): string {
  if (baseDeDatos === "sin-conexion") return "Base de datos sin conexión";
  if (ultimoDatoT === undefined) return "Sin datos aún";
  return `Último dato ${hace(Math.max(0, ahora - ultimoDatoT))}`;
}
