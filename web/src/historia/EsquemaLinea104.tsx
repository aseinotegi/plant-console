// La línea 104 en el orden real del mundo simulado: colector, XV-104, PI-104, PT-104, FT-104,
// T-101, P-104 y la unidad 2. Debajo, el pasillo del robot. La alarma es una marca junto al
// valor; una lectura vieja va tachada y con su edad; la ruta del robot a la válvula, a trazos.

import type { Estado } from "../compartido/edad";

export interface Medida {
  texto: string; // «8,0 bar», «52,8»
  rotulo: string; // «hace 9 s», «m³/h»
  estado: Estado;
}

interface Props {
  valvula: { estado: "abierta" | "cerrada" | undefined; yendo: boolean; detalle: string };
  pi: Medida;
  pt: Medida;
  ft: Medida;
  nivel: Medida & { fraccion: number };
  bomba: Medida;
  /** Posición del robot en el pasillo (0 a 1) y lo que dice a su lado; ausente si aún no se sabe. */
  robot?: { fraccion: number; texto: string; haciaLaValvula: boolean };
}

const MarcaSvg = ({ x, y, estado }: { x: number; y: number; estado: Estado }) =>
  estado === "alarma" ? (
    <g transform={`translate(${x},${y}) scale(0.9)`} className="mm-al">
      <rect width="15" height="15" rx="2" />
      <path className="t" d="M6.5 2.7h2l-.35 6.2h-1.3zM7.5 10.1a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z" />
    </g>
  ) : estado === "caducada" || estado === "sinconexion" ? (
    <g transform={`translate(${x - 1},${y - 1}) scale(0.9)`} className="m-caducada">
      <circle className="f" cx="9" cy="9" r="7" />
      <path className="t" d="M9 5v4.3l2.8 1.7" />
    </g>
  ) : null;

function Columna({ x, etiqueta, medida, ancla = x }: { x: number; etiqueta: string; medida: Medida; ancla?: number }) {
  const caduca = medida.estado === "caducada" || medida.estado === "sinconexion";
  return (
    <>
      <text className="mm-tag" x={x} y={112}>
        {etiqueta}
      </text>
      <MarcaSvg x={ancla - 50} y={119} estado={medida.estado} />
      <text className={`mm-val ${caduca ? "vieja" : ""}`} x={x + (medida.estado === "alarma" || caduca ? 9 : 0)} y={132}>
        {medida.texto}
      </text>
      <text className="mm-sub" x={x} y={149}>
        {medida.rotulo}
      </text>
    </>
  );
}

function Instrumento({ x, letras, numero }: { x: number; letras: string; numero: string }) {
  return (
    <>
      <path className="mm-toma" d={`M${x} 66V46`} />
      <circle className="mm-burb" cx={x} cy={30} r={16} />
      <text className="mm-isa" x={x} y={28} aria-hidden="true">
        {letras}
      </text>
      <text className="mm-isa p" x={x} y={39} aria-hidden="true">
        {numero}
      </text>
    </>
  );
}

export function EsquemaLinea104({ valvula, pi, pt, ft, nivel, bomba, robot }: Props) {
  const cerrada = valvula.estado === "cerrada" && !valvula.yendo;
  const robotX = robot ? 58 + robot.fraccion * (672 - 58) : 0;
  const nivelAlto = 36 * Math.min(1, Math.max(0, nivel.fraccion));
  return (
    <svg className="mimico" viewBox="0 0 700 214" role="img" aria-label="Esquema de la línea 104. Del colector a la unidad 2: válvula XV-104, manómetro PI-104, transmisor PT-104, caudal FT-104, depósito T-101 y bomba P-104. Debajo, el pasillo del robot.">
      <text className="mm-t" x={0} y={70}>
        Colector
      </text>
      <path className="mm-tubo" d="M58 66H516M584 66H616M648 66H672" />
      <path className="mm-flecha" d="M672 60l12 6-12 6z" />
      <text className="mm-t" x={700} y={50} textAnchor="end">
        Unidad 2
      </text>
      <g className={`mm-xv ${cerrada ? "cerrada" : ""} ${valvula.yendo ? "yendo" : ""}`}>
        <path className="cuerpo" d="M82 54v24l18-12zM118 54v24l-18-12z" />
        <path className="vast" d="M100 66V44M92 44h16" />
      </g>
      <text className="mm-tag" x={100} y={112}>
        XV-104
      </text>
      <text className="mm-val" x={100} y={132}>
        {valvula.yendo ? "ORDEN DE CERRAR" : valvula.estado === "cerrada" ? "CERRADA" : valvula.estado === "abierta" ? "ABIERTA" : "SIN COMPROBAR"}
      </text>
      <text className="mm-sub" x={100} y={149}>
        {valvula.detalle}
      </text>
      <Instrumento x={222} letras="PI" numero="104" />
      <path className="mm-cam" d="M244 22h5l2-3h8l2 3h5v14h-22z" />
      <circle className="mm-cam" cx={255} cy={29} r={3.5} />
      <Columna x={222} etiqueta="PI-104 · foto" medida={pi} />
      <Instrumento x={338} letras="PT" numero="104" />
      <Columna x={338} etiqueta="PT-104 · PLC" medida={pt} />
      <Instrumento x={446} letras="FT" numero="104" />
      <Columna x={446} etiqueta="FT-104" medida={ft} />
      <rect className="mm-nivel" x={518} y={94 - nivelAlto} width={64} height={nivelAlto} />
      <rect className="mm-dep" x={518} y={38} width={64} height={56} rx={4} />
      <Columna x={550} etiqueta="T-101" medida={nivel} />
      <circle className="mm-burb" cx={632} cy={66} r={16} />
      <path className="mm-cam" d="M625 58l15 8-15 8z" />
      <Columna x={632} etiqueta="P-104" medida={bomba} />
      <path className="mm-pasillo" d="M58 196H672" />
      <text className="mm-t" x={0} y={200}>
        Pasillo
      </text>
      {robot?.haciaLaValvula && (
        <>
          <path className="mm-ruta" d={`M${robotX - 18} 196H112`} />
          <path className="mm-ruta" d="M100 186V160" />
        </>
      )}
      <circle className="mm-parada" cx={100} cy={196} r={9} />
      {robot && (
        <>
          <g className="mm-robot" transform={`translate(${robotX},196)`}>
            <rect x={-13} y={-9} width={26} height={18} rx={4} />
            <circle cx={-5} cy={0} r={3} />
          </g>
          <text className="mm-rt" x={robotX + 22 > 520 ? robotX - 22 : robotX + 22} y={200} textAnchor={robotX + 22 > 520 ? "end" : "start"}>
            {robot.texto}
          </text>
        </>
      )}
    </svg>
  );
}
