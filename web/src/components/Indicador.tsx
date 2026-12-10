// Un valor con su etiqueta, su origen, su edad y una barra con la banda normal y el límite.
// La lectura vieja se tacha y lo dice; nunca se queda en pantalla como si fuera de ahora.

import type { ReactNode } from "react";
import type { Estado } from "../lib/edad";
import { decimal } from "../lib/numeros";
import { Marca } from "./Marca";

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

const pct = (v: number, [lo, hi]: [number, number]) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100)).toFixed(1)}%`;

export function Indicador({ etiqueta, nombre, fuente, valor, unidad, decimales, estado, escala, banda, limite, motivo, edad, grande = false }: Props) {
  const hayValor = typeof valor === "number" && Number.isFinite(valor);
  const marca = estado === "alarma" ? "alarma" : estado === "aviso" ? "aviso" : estado === "caducada" || estado === "sinconexion" ? "caducada" : estado === "sindato" ? "sindato" : null;
  const pasos = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => escala[0] + f * (escala[1] - escala[0]));
  return (
    <div className={`senal ${grande ? "xl" : ""}`} data-estado={estado}>
      <div className="senal-cab">
        <span className="tag">{etiqueta}</span>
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
        {hayValor && <i className="punt" style={{ left: pct(valor, escala) }} />}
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
        <span className="edad">{edad}</span>
      </div>
    </div>
  );
}
