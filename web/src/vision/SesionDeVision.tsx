import { decimal } from "../compartido/numeros";
import { rotuloDePerfil } from "./rotulos";
import type { PoiConfig } from "./ensayo";
import type { Sesion } from "./sesion";
import { Etiqueta } from "../compartido/Etiqueta";

const porcentaje = (f: number | null) => (f === null ? "—" : `${Math.round(f * 100)} %`);

export function SesionDeVision({ sesion, pois, grabadas }: { sesion: Sesion; pois: Record<string, PoiConfig>; grabadas: boolean }) {
  return (
    <section className="seccion">
      <div className="seccion-cab">
        <h2>Esta sesión</h2>
        <span className="meta">Desde que abriste la página</span>
      </div>
      <div className="tarjeta">
        <div className="sesion">
          <div className="cifra">
            <b>{sesion.fotos}</b>
            <span>fotos leídas</span>
          </div>
          <div className="cifra">
            <b>
              {sesion.validas} de {sesion.fotos}
            </b>
            <span>lecturas válidas</span>
          </div>
          <div className="cifra">
            <b>{sesion.juzgadas ? `${sesion.aciertos} de ${sesion.juzgadas}` : "—"}</b>
            <span>aciertan el valor real</span>
          </div>
          <div className="cifra">
            <b>{sesion.fallosSeguros}</b>
            <span>fallos con confianza alta</span>
          </div>
        </div>
        <div className="tabla-caja">
          <table className="t">
            <thead>
              <tr>
                <th>Punto</th>
                <th className="opc">Qué es</th>
                <th className="n">Fotos</th>
                <th className="n">Válidas</th>
                <th className="n">Aciertos</th>
                <th className="n opc">Error medio</th>
                <th className="n">Confianza</th>
              </tr>
            </thead>
            <tbody>
              {sesion.filas.map((f) => (
                <tr key={f.poi}>
                  <td>
                    <Etiqueta codigo={f.poi} />
                  </td>
                  <td className="opc">{rotuloDePerfil(pois[f.poi]?.profile)}</td>
                  <td className="n">{f.fotos}</td>
                  <td className="n">{f.validas}</td>
                  <td className="n">{f.juzgadas ? f.aciertos : "—"}</td>
                  <td className="n opc">{f.errorMedio === null ? "—" : `${decimal(f.errorMedio, 2)} ${pois[f.poi]?.expect?.unit ?? ""}`.trim()}</td>
                  <td className="n">{porcentaje(f.confianza)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta" style={{ marginTop: "var(--s3)" }}>
          Son {sesion.fotos} fotos, no vale como evaluación del modelo.{grabadas ? " Con respuestas grabadas tampoco hay latencia que medir." : ""}
        </p>
      </div>
    </section>
  );
}
