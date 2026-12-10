// La barra analógica del indicador: dónde caen las marcas y el puntero. Sin dependencias,
// para probarlo con node --test.

export type Escala = readonly [number, number];

/** Las marcas en valores redondos (múltiplos de `paso`) dentro de la escala, extremos incluidos si lo son. */
export function marcasDeEscala([minimo, maximo]: Escala, paso = 2): number[] {
  if (!(paso > 0) || !(maximo > minimo)) return [];
  const marcas: number[] = [];
  for (let v = Math.ceil(minimo / paso) * paso; v <= maximo + 1e-9; v += paso) marcas.push(Math.round(v * 1e6) / 1e6);
  return marcas;
}

/** La posición de un valor en la barra, de 0 a 1; fuera de la escala se queda en el extremo. */
export function posicionEnEscala(valor: number, [minimo, maximo]: Escala): number {
  return Math.min(1, Math.max(0, (valor - minimo) / (maximo - minimo)));
}

/** ¿El valor se sale de la escala? Lo que se sale no se recorta en silencio: se avisa. */
export function fueraDeEscala(valor: number, [minimo, maximo]: Escala): "encima" | "debajo" | undefined {
  return valor > maximo ? "encima" : valor < minimo ? "debajo" : undefined;
}
