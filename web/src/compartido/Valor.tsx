import type { Estado } from "./edad";
import { Marca } from "./Marca";
import { cantidad, hace, type Origen } from "./numeros";

/** Un valor en línea: con su marca si va mal, tachado y con su edad si está caducado. */
export function Valor({ valor, unidad, origen, estado, edadS }: { valor: number | null | undefined; unidad: string; origen?: Origen; estado: Estado; edadS?: number }) {
  const texto = cantidad(valor, unidad, origen);
  const marca = estado === "alarma" ? "alarma" : estado === "aviso" ? "aviso" : estado === "caducada" || estado === "sinconexion" ? "caducada" : estado === "sindato" ? "sindato" : null;
  return (
    <span className={`valor ${estado}`}>
      {marca && <Marca tipo={marca} />} <span className="valor-num">{texto}</span>
      {(estado === "caducada" || estado === "sinconexion") && edadS !== undefined && <span className="valor-edad"> · {hace(edadS)}</span>}
    </span>
  );
}
