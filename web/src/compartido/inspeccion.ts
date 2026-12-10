// Lo que se dice de una inspección del inspector. Pura: sin React ni red.

import type { Payload } from "./tipos.ts";

/**
 * Qué decir de una inspección sin valor. «No legible» solo si el inspector terminó y no pudo leer la foto;
 * si falló él o la foto llegó caducada, el problema no es de la foto.
 */
export function sinValor(p: Payload): string {
  if (p.quality === "stale" || p.status_reason === "captura_caducada") return "Foto caducada";
  if (p.quality === "error" || p.status_reason === "error_inspeccion") return "Fallo al leer";
  return "No legible";
}
