// La lectura de una foto: valor, confianza, comparación con el PLC, la respuesta del modelo
// y lo que ocurre después. Para fotos de la ronda y para las que sube el visitante.

import { Marca } from "../compartido/Marca";
import { decimal, decimalesDe, hace, limite, porcentaje } from "../compartido/numeros";
import { reasonLabel, show } from "../compartido/format";
import { T } from "../compartido/topics";
import { type Entry, type LiveStore, payloadOf, stamp, useNow } from "../compartido/vivo";
import { bonito, type PoiConfig, TOLERANCIA_FOTO_BAR } from "./ensayo";
import { compararConPlc, rotuloDeEstado, rotuloDePerfil } from "./rotulos";

interface Props {
  live: LiveStore;
  poi: string;
  cfg: PoiConfig | undefined;
  config: ReturnType<typeof payloadOf>;
  entry: Entry;
  /** El valor real que el catálogo da de la foto, si lo da. */
  real: string | null;
  /** Los pasos que siguen a la lectura solo se cuentan para la foto de la ronda del PI-104. */
  conRegla: boolean;
}

function Barra({ valor, minimo }: { valor: number; minimo: number }) {
  return (
    <>
      <div className="conf" aria-hidden="true">
        <i style={{ width: `${Math.round(valor * 100)}%` }} />
        <u style={{ left: `${Math.round(minimo * 100)}%` }} />
      </div>
      <div className="conf-esc" aria-hidden="true">
        <span>0</span>
        <span className={`abs ${minimo > 0.5 ? "izq" : ""}`} style={{ left: `${Math.round(minimo * 100)}%` }}>
          mínimo {Math.round(minimo * 100)} %
        </span>
        <span>100</span>
      </div>
    </>
  );
}

export function PanelLectura({ live, poi, cfg, config, entry, real, conRegla }: Props) {
  const ahora = useNow();
  const p = payloadOf(entry);
  const traza = (p.trace ?? {}) as Record<string, unknown>;
  const numerico = typeof p.value === "number";
  const unidad = typeof p.unit === "string" ? p.unit : (cfg?.expect?.unit ?? "");
  const t = stamp(entry);
  const confianza = typeof p.confidence === "number" ? p.confidence : undefined;
  const minimo = cfg?.min_confidence ?? 0.7;
  // El PLC se compara en el momento de la foto: el punto de la serie más cercano, a menos de 5 s.
  const cercano = conRegla && t !== undefined ? (live.trends.get(T.pt104) ?? []).reduce<[number, number] | undefined>((mejor, q) => (!mejor || Math.abs(q[0] - t) < Math.abs(mejor[0] - t) ? q : mejor), undefined) : undefined;
  const plc = { value: cercano && t !== undefined && Math.abs(cercano[0] - t) <= 5 ? cercano[1] : undefined };
  const comparacion = numerico && typeof plc.value === "number" ? compararConPlc(p.value as number, plc.value, TOLERANCIA_FOTO_BAR) : undefined;
  const limiteBar = 6;
  const respuesta = typeof p.evidence === "string" && p.evidence ? p.evidence : typeof p.error === "string" ? p.error : "";
  const marca = p.quality === "good" ? null : p.quality === "uncertain" ? "aviso" : "alarma";
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - 0) / 10) * 100))}%`;
  return (
    <div className="tarjeta a-lectura">
      <div className="bloque">
        <div className="lect-cab">
          <span>
            <span className="tag">{poi}</span> <span className="suave">{cfg ? rotuloDePerfil(cfg.profile) : ""}</span>
          </span>
          <span className="meta">{t === undefined ? "" : hace(ahora - t)}</span>
        </div>
        <div className="lect-grande">
          <b>{p.value === null || p.value === undefined ? "—" : numerico ? decimal(p.value, decimalesDe(unidad, "foto")) : rotuloDeEstado(p.value)}</b>
          {numerico && <span>{unidad}</span>}
        </div>
        <span className="estado">
          {marca && <Marca tipo={marca} />}
          {p.quality === "good" ? "Lectura válida" : `Lectura ${show(p.quality) === "—" ? "sin calidad" : calidad(p.quality)}, ${reasonLabel(p.status_reason)}`}
        </span>
      </div>

      <div className="bloque">
        <h3>Confianza</h3>
        <div className="fila-a-b">
          <span>La que da el modelo</span>
          <b>{porcentaje(confianza)}</b>
        </div>
        {confianza !== undefined && <Barra valor={confianza} minimo={minimo} />}
      </div>

      {comparacion && (
        <div className="bloque">
          <h3>Foto y PLC</h3>
          <div className="cmp">
            <span className="n">Foto · {poi}</span>
            <div className="carril">
              <i className="lim" style={{ left: pos(limiteBar) }} />
              <i className="tol" style={{ left: `calc(${pos(p.value as number)} - 2%)`, width: "4%" }} />
              <i className="p h" style={{ left: pos(p.value as number) }} />
            </div>
            <b>{decimal(p.value, 1)} bar</b>
            <span className="n">PLC · PT-104</span>
            <div className="carril">
              <i className="lim" style={{ left: pos(limiteBar) }} />
              <i className="p" style={{ left: pos(plc.value as number) }} />
            </div>
            <b>{decimal(plc.value, 2)} bar</b>
          </div>
          <div className="veredicto">
            <span>
              <b>{comparacion.coinciden ? "Coinciden." : "No coinciden."}</b> Diferencia de {decimal(comparacion.diferencia, 2)} bar, tolerancia ±{decimal(TOLERANCIA_FOTO_BAR, 1)}.
              {(p.value as number) > limiteBar && (plc.value as number) > limiteBar ? ` Las dos pasan de ${limite(limiteBar)}.` : ""}
            </span>
          </div>
        </div>
      )}

      {respuesta && (
        <div className="bloque">
          <h3>Respuesta del modelo</h3>
          <p className="cita">«{respuesta}»</p>
          {real !== null && (
            <p className="meta" style={{ marginTop: 6 }}>
              Valor real de la foto: {real === "" ? "ilegible" : `${real.replace(".", ",")}${numerico && unidad ? ` ${unidad}` : ""}`}
            </p>
          )}
        </div>
      )}

      {conRegla && cfg && (
        <div className="bloque">
          <h3>Después</h3>
          <ol className="despues">
            <li>
              <span className="meta">1</span>
              <span>
                Se publica en <code>{cfg.uns_topic.replace(/\//g, "/​")}</code>
              </span>
            </li>
            <li>
              <span className="meta">2</span>
              <span>
                La regla <a href="#/reglas">Sobrepresión confirmada por visión y PLC</a> la compara con el PT-104
              </span>
            </li>
            <li>
              <span className="meta">3</span>
              <span>Con las dos por encima de {limite(limiteBar)}, el robot recibe la orden de cerrar la XV-104</span>
            </li>
          </ol>
        </div>
      )}

      <details>
        <summary>Instrucción y esquema</summary>
        <pre className="code">{show(traza.instruction ?? cfg?.prompt)}</pre>
        <pre className="code">{JSON.stringify(traza.schema ?? cfg?.schema ?? {}, null, 2)}</pre>
        <p className="meta">Modelo {show(traza.model ?? config.model)}</p>
      </details>
      <details>
        <summary>JSON de la respuesta</summary>
        <pre className="code">{typeof traza.raw === "string" ? bonito(traza.raw) : JSON.stringify(entry.payload, null, 2)}</pre>
      </details>
    </div>
  );
}

function calidad(q: unknown): string {
  return q === "uncertain" ? "dudosa" : q === "rejected" ? "rechazada" : q === "stale" ? "caducada" : "con error";
}
