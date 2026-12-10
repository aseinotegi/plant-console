// La banda bajo la cabecera, en todas las páginas, solo cuando algo va mal: una alarma
// (una regla con orden activa) o la conexión cortada. Con la conexión cortada no se sabe
// si hay alarma, así que nunca dice que todo va bien.

import { AVISO_DE_PASO, useHistoria } from "../historia";
import { Marca } from "../compartido/Marca";
import { duracion, hora } from "../compartido/numeros";
import { repartir, useEstadoDeReglas } from "../compartido/useReglas";
import { useConexion } from "../compartido/useLectura";

/** «Sobrepresión en la línea 104 confirmada por visión y PLC» → «Sobrepresión en la línea 104». */
export function nombreCorto(descripcion: string): string {
  return descripcion.replace(/\s+confirmad[ao]s?\b.*$/i, "");
}

export function BandaEstado() {
  const conexion = useConexion();
  const { alarmas } = repartir(useEstadoDeReglas());
  const { historia } = useHistoria();
  if (conexion.tipo !== "enlinea") {
    const datos =
      conexion.tipo === "reconectando"
        ? conexion.datosDe !== undefined
          ? `Datos de hace ${duracion(Date.now() / 1000 - conexion.datosDe)}.`
          : ""
        : conexion.datosDe !== undefined
          ? `Datos de las ${hora(conexion.datosDe)}.`
          : "";
    return (
      <div className="banda corte" role="status">
        <Marca tipo="caducada" grande />
        <span>
          <b>{conexion.tipo === "reconectando" ? "Reconectando." : "Sin conexión."}</b> {datos}
        </span>
      </div>
    );
  }
  if (!alarmas.length) return null;
  const paso = historia?.actual;
  return (
    <div className="banda" role="status">
      <Marca tipo="alarma" grande />
      <span>
        <b>Alarma</b> · {nombreCorto(alarmas[0].descripcion)}
        {alarmas.length > 1 ? ` y ${alarmas.length - 1} más` : ""}
      </span>
      {paso !== undefined && (
        <span className="paso-ahora">
          Paso {paso} de 5 · {AVISO_DE_PASO[paso - 1]}
        </span>
      )}
      <a href="#/">Historia</a>
    </div>
  );
}
