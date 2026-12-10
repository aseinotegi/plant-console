import { diaYHora, duracion, hora } from "../compartido/numeros";
import type { Historia, Paso } from "./pasos";

function PasoItem({ p }: { p: Paso }) {
  return (
    <li className="paso" data-estado={p.estado}>
      <div className="paso-cab">
        <span className="paso-n">{p.n}</span>
        <h3>{p.n === 4 ? <>El robot cierra la <span className="nb">XV-104</span></> : p.titulo}</h3>
      </div>
      <div className="dato">
        <b>{p.dato}</b>
        {p.rotulo && <span className="meta">{p.rotulo}</span>}
      </div>
      {p.avance !== undefined && (
        <div className="progreso" role="progressbar" aria-valuenow={Math.round(p.avance * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Camino del robot hasta la válvula">
          <i style={{ width: `${Math.round(p.avance * 100)}%` }} />
        </div>
      )}
      {p.frase && <p className="prueba">{p.frase}</p>}
      <span className="hora">{p.estado === "encurso" && p.n === 4 ? "ahora" : p.t !== undefined ? hora(p.t) : "—"}</span>
    </li>
  );
}

/** Los cinco pasos. En curso: «Ahora · Paso 4 de 5». Terminado: «Último ciclo · Hoy, 17:14 · duró 2 min 42 s». */
export function PasosDeLaHistoria({ historia, ahora, siguiente }: { historia: Historia | undefined; ahora: number; siguiente?: string }) {
  if (!historia) {
    return (
      <section className="seccion" style={{ marginTop: 0 }} data-tour="historia">
        <div className="seccion-cab">
          <h2>Último ciclo</h2>
        </div>
        <div className="historia-caja vacia">
          <p>Esta consola aún no ha visto ninguna sobrepresión. {siguiente}</p>
        </div>
      </section>
    );
  }
  const fin = historia.fin;
  return (
    <section className="seccion" style={{ marginTop: 0 }} data-tour="historia">
      <div className="seccion-cab">
        <h2>{historia.enCurso ? "Ahora" : "Último ciclo"}</h2>
        <span className="meta">
          {historia.enCurso ? `Paso ${historia.actual} de 5` : `${diaYHora(historia.inicio, ahora)}${fin !== undefined ? ` · duró ${duracion(fin - historia.inicio)}` : ""}`}
        </span>
      </div>
      <div className="historia-caja">
        <ol className="historia" aria-label={historia.enCurso ? "Pasos del ciclo" : "Pasos del último ciclo"}>
          {historia.pasos.map((p) => (
            <PasoItem key={p.n} p={p} />
          ))}
        </ol>
      </div>
    </section>
  );
}
