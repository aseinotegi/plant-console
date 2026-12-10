import { Marca } from "../compartido/Marca";
import { cantidad, hace, porcentaje } from "../compartido/numeros";
import { limite } from "../compartido/numeros";
import { HIGH_BAR } from "../compartido/topics";
import { repartir, useEstadoDeReglas } from "../compartido/useReglas";
import { payloadOf, useLive, useNow } from "../compartido/vivo";
import { nombreCorto } from "./nombres";

interface Condicion {
  topic: string;
  above?: number;
}

/** El dato de una alarma o un aviso, con los valores de ahora de lo que mira su regla. */
function useDetalle() {
  const live = useLive();
  const motor = payloadOf(live.get("planta1/servicios/rules/config"));
  const reglas = (Array.isArray(motor.rules) ? motor.rules : []) as { id: string; mode?: string; when?: Condicion[] }[];
  return (id: string, modo: "act" | "notify"): string => {
    const r = reglas.find((x) => x.id === id);
    const cond = r?.when ?? [];
    const numericas = cond.filter((c) => typeof c.above === "number");
    if (modo === "act" && numericas.length) {
      const valores = numericas.map((c) => {
        const p = payloadOf(live.get(c.topic));
        const dispositivo = c.topic.split("/")[2]?.toUpperCase() ?? c.topic;
        return `${dispositivo} ${cantidad(p.value, typeof p.unit === "string" ? p.unit : "bar", p.source === "inspector" ? "foto" : "plc")}`;
      });
      return `${valores.join(", ")}. Límite ${limite(numericas[0].above ?? HIGH_BAR)}.`;
    }
    const foto = cond.map((c) => payloadOf(live.get(c.topic))).find((p) => p.source === "inspector");
    return foto ? `Foto de la ronda, confianza ${porcentaje(foto.confidence)}.` : "";
  };
}

export function AlarmasActivas({ sinConexion }: { sinConexion: boolean }) {
  const reglas = useEstadoDeReglas();
  const { alarmas, avisos } = repartir(reglas);
  const detalle = useDetalle();
  const ahora = useNow();
  const filas = [...alarmas.map((r) => ({ r, tipo: "alarma" as const })), ...avisos.map((r) => ({ r, tipo: "aviso" as const }))];
  const resumen = [alarmas.length ? `${alarmas.length} alarma${alarmas.length > 1 ? "s" : ""}` : "", avisos.length ? `${avisos.length} aviso${avisos.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(", ");
  return (
    <div className="tarjeta crece">
      <div className="tarjeta-cab">
        <h3>Alarmas activas</h3>
        <span className="meta">{sinConexion ? "No se sabe" : resumen}</span>
      </div>
      {sinConexion ? (
        <p className="suave">Sin conexión no se sabe si hay alarmas.</p>
      ) : filas.length === 0 ? (
        <p className="suave">No hay ninguna alarma ni aviso.</p>
      ) : (
        <ul className="alarmas">
          {filas.map(({ r, tipo }) => (
            <li key={r.id}>
              <Marca tipo={tipo} />
              <span>
                <b>{tipo === "alarma" ? nombreCorto(r.descripcion) : r.descripcion}</b>
                <span className="det">{detalle(r.id, r.modo)}</span>
              </span>
              <time>{r.desde !== undefined ? hace(ahora - r.desde) : ""}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
