// Las letras de función de una etiqueta de instrumento: «PT» en PT-104, «EXT» en EXT-14.
// Son lo que va dentro de la burbuja, como en un P&ID; el código entero se escribe al lado.

export function letrasDeFuncion(codigo: string): string {
  const m = /^[A-Za-z]{1,4}(?=[-\s\d]|$)/.exec(codigo.trim());
  return m ? m[0].toUpperCase() : "";
}
