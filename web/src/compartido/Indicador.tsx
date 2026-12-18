// Un valor con su etiqueta, su origen, su edad y una barra con la banda normal y el límite.
// La lectura vieja se tacha y lo dice; nunca se queda en pantalla como si fuera de ahora.

import type { ReactNode } from "react";
import type { Estado } from "./edad";
import { fueraDeEscala, marcasDeEscala, posicionEnEscala } from "./escala";
import { decimal } from "./numeros";
import { Marca } from "./Marca";
import { Etiqueta } from "./Etiqueta";

interface Props {
  etiqueta: string; // PT-104
  nombre: string;
  fuente: string; // PLC, Foto
  valor: number | null | undefined;
  unidad: string;
  decimales: number;
  estado: Estado;
  /** Escala de la barra, banda normal y límite de alarma. */
  escala: [number, number];
  banda?: [number, number];
  limite?: number;
  /** El motivo bajo el valor: «Alarma alta, límite 6,0 bar», «Foto vieja, caduca a los 45 s». */
  motivo: ReactNode;
  edad: string;
  grande?: boolean;
}

const pct = (v: number, e: [number, number]) => `${(posicionEnEscala(v, e) * 100).toFixed(1)}%`;

export function Indicador({ etiqueta, nombre, fuente, valor, unidad, decimales, estado, escala, banda, limite, motivo, edad, grande = false }: Props) {
  const hayValor = typeof valor === "number" && Number.isFinite(valor);
  const marca = estado === "alarma" ? "alarma" : estado === "aviso" ? "aviso" : estado === "caducada" || estado === "sinconexion" ? "caducada" : estado === "sindato" ? "sindato" : null;
  const pasos = marcasDeEscala(escala);
  const fuera = hayValor ? fueraDeEscala(valor, escala) : undefined;
  return (
    <div className={`senal ${grande ? "xl" : ""}`} data-estado={estado}>
      <div className="senal-cab">
        <Etiqueta codigo={etiqueta} />
        <span className="nombre">{nombre}</span>
        <span className="fuente">{fuente}</span>
      </div>
      <div className="senal-valor">
        {marca && <Marca tipo={marca} grande />}
        <span className="num">{hayValor ? decimal(valor, decimales) : "—"}</span>
        <span className="ud">{unidad}</span>
      </div>
      <div className="analog" aria-hidden="true">
        <i className="pista" />
        {banda && <i className="normal" style={{ left: pct(banda[0], escala), width: `calc(${pct(banda[1], escala)} - ${pct(banda[0], escala)})` }} />}
        {limite !== undefined && <i className="lim" style={{ left: pct(limite, escala) }} />}
        {hayValor && <i className={`punt ${fuera ? "fuera" : ""}`} style={{ left: pct(valor, escala) }} />}
      </div>
      <div className="analog-esc" aria-hidden="true">
        {pasos.map((p, i) => (
          <span className="abs" key={i} style={{ left: pct(p, escala) }}>
            {decimal(p, 0)}
          </span>
        ))}
      </div>
      <div className="senal-pie">
        <span className="porque">{motivo}</span>
        {fuera && <span className="fuera-txt">{fuera === "encima" ? `Más de ${decimal(escala[1], 0)} ${unidad}` : `Menos de ${decimal(escala[0], 0)} ${unidad}`}</span>}
        <span className="edad">{edad}</span>
      </div>
    </div>
  );
}
