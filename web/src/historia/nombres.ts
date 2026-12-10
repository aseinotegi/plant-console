/** «Sobrepresión en la línea 104 confirmada por visión y PLC» → «Sobrepresión en la línea 104». */
export function nombreCorto(descripcion: string): string {
  return descripcion.replace(/\s+confirmad[ao]s?\b.*$/i, "");
}
