// La etiqueta de un instrumento: la burbuja con las letras de función y el código entero al lado.
// La burbuja es un dibujo; quien lee con lector de pantalla oye solo el código.

import { letrasDeFuncion } from "./etiqueta";

export function Etiqueta({ codigo }: { codigo: string }) {
  const letras = letrasDeFuncion(codigo);
  return (
    <span className="tag">
      {letras && (
        <i className={letras.length > 2 ? "burb larga" : "burb"} aria-hidden="true">
          {letras}
        </i>
      )}
      {codigo}
    </span>
  );
}
