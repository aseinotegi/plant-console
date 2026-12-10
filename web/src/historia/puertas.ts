// El texto de las puertas de la portada que salen de datos del servidor.

/** Pasado este tiempo sin latido, el historiador se da por parado (publica cada 5 s). */
export const LATIDO_MAX_S = 15;

/**
 * El estado del historiador, no el de la última presión que la consola tiene en memoria.
 * Se apoya en planta1/servicios/historian/db, que el propio historiador publica cada 5 s con la
 * salud de su base: si deja de llegar, la tarjeta lo dice en vez de seguir prometiendo «hace 2 s».
 */
export function textoDelHistorico(baseDeDatos: unknown, latidoT: number | undefined, ahora: number, hace: (s: number) => string): string {
  if (latidoT === undefined) return "Sin señal del historiador";
  const edad = Math.max(0, ahora - latidoT);
  if (edad > LATIDO_MAX_S) return `Historiador sin señal ${hace(edad)}`;
  if (baseDeDatos === "sin-conexion") return "Base de datos sin conexión";
  return `Historiador al día, señal ${hace(edad)}`;
}
