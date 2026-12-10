// La presión de la línea 104 en los últimos 5 minutos: el PLC es una línea, cada foto es un
// punto con su margen de ±0,2 bar y los pasos de la historia van numerados sobre el tiempo.

import type { Serie } from "./tipos";

interface Props {
  ahora: number;
  plc: Serie;
  fotos: Serie;
  alarma: number;
  rearme: number;
  /** Los pasos con hora: (número, t). */
  pasos?: { n: number; t: number }[];
  ancho: number; // 700 o 326: la versión estrecha mantiene el texto a 12 px
}

const VENTANA_S = 300;
const MARGEN_FOTO = 0.2;

export function GraficaPresion({ ahora, plc, fotos, alarma, rearme, pasos = [], ancho }: Props) {
  const alto = 250;
  const izq = ancho > 400 ? 40 : 28;
  const der = 10;
  const arriba = 92;
  const abajo = 36;
  const t0 = ahora - VENTANA_S;
  const visibles = plc.filter(([t]) => t >= t0 - 5);
  const valores = [...visibles.map((p) => p[1]), ...fotos.filter(([t]) => t >= t0).map((p) => p[1]), rearme, alarma];
  const lo = Math.floor(Math.min(...valores) - 0.5);
  const hi = Math.ceil(Math.max(...valores) + 0.5);
  const x = (t: number) => izq + ((t - t0) / VENTANA_S) * (ancho - izq - der);
  const y = (v: number) => alto - abajo - ((v - lo) / (hi - lo)) * (alto - arriba - abajo);
  const marcasY: number[] = [];
  for (let v = lo; v <= hi; v++) marcasY.push(v);
  const paso = ancho > 400 ? 60 : 120;
  const marcasX: number[] = [];
  for (let s = VENTANA_S; s >= 0; s -= paso) marcasX.push(s);
  const linea = visibles.map(([t, v]) => `${x(Math.max(t, t0)).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const alta = visibles.length ? plc.filter(([t, v]) => t >= t0 && v > alarma) : [];
  // Los pasos que caen casi a la vez se escalonan, para que sus números no se tapen.
  const niveles: { n: number; t: number; nivel: number }[] = [];
  for (const p of pasos.filter((q) => q.t >= t0).sort((a, b) => a.t - b.t)) {
    const cerca = niveles.filter((q) => Math.abs(x(q.t) - x(p.t)) < 22).length;
    niveles.push({ ...p, nivel: cerca });
  }
  return (
    <svg className={`graf ${ancho > 400 ? "ancha" : "estrecha"}`} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label="Presión de la línea 104 en los últimos 5 minutos. Línea del PLC y puntos de las fotos. Alarma a 6 bar.">
      {marcasY.map((v) => (
        <g key={v}>
          <line className="rej" x1={izq} x2={ancho - der} y1={y(v)} y2={y(v)} />
          <text className="eje" x={izq - 8} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <text className="eje" x={izq - 8} y={arriba - 10} textAnchor="end">
        bar
      </text>
      {marcasX.map((s) => (
        <text key={s} className="eje" x={Math.min(Math.max(x(ahora - s), izq + 14), ancho - 20)} y={alto - 10} textAnchor="middle">
          {s === 0 ? "ahora" : `hace ${s / 60} min`}
        </text>
      ))}
      {alta.length > 1 && <rect className="zona" x={x(alta[0][0])} y={y(hi)} width={Math.max(0, x(alta[alta.length - 1][0]) - x(alta[0][0]))} height={y(alarma) - y(hi)} />}
      <line className="lim" x1={izq} x2={ancho - der} y1={y(alarma)} y2={y(alarma)} />
      <text className="lim-t" x={izq + 4} y={y(alarma) - 5}>
        alarma {alarma.toLocaleString("es-ES", { minimumFractionDigits: 1 })}
      </text>
      <line className="lim rearme" x1={izq} x2={ancho - der} y1={y(rearme)} y2={y(rearme)} />
      <text className="eje" x={ancho - der - 4} y={y(rearme) + 13} textAnchor="end">
        rearme {rearme.toLocaleString("es-ES", { minimumFractionDigits: 1 })}
      </text>
      {linea && <polyline className="plc" points={linea} />}
      <g className="vis">
        {fotos
          .filter(([t]) => t >= t0)
          .map(([t, v]) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={y(v + MARGEN_FOTO)} y2={y(v - MARGEN_FOTO)} />
              <circle cx={x(t)} cy={y(v)} r={5} />
            </g>
          ))}
      </g>
      {niveles.map((p) => (
        <g className="ev" key={p.n}>
          <line x1={x(p.t)} x2={x(p.t)} y1={20 + p.nivel * 20} y2={alto - abajo} />
          <circle cx={x(p.t)} cy={20 + p.nivel * 20} r={9} />
          <text x={x(p.t)} y={24.5 + p.nivel * 20}>
            {p.n}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function LeyendaGrafica() {
  return (
    <div className="leyenda">
      <span>
        <svg viewBox="0 0 26 10">
          <path d="M0 5h26" stroke="currentColor" strokeWidth="2" />
        </svg>
        PT-104 (PLC)
      </span>
      <span>
        <svg viewBox="0 0 26 10">
          <circle cx="13" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        PI-104 (foto, ±0,2 bar)
      </span>
      <span>
        <svg viewBox="0 0 26 10">
          <circle cx="13" cy="5" r="5" fill="currentColor" />
        </svg>
        Pasos
      </span>
    </div>
  );
}
