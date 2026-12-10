// El botón de provocar una sobrepresión, con lo que dice el simulador junto a él: cuándo
// empieza la siguiente o cuánto lleva la que está en curso. Usa el endpoint de siempre, con
// los límites que le pone el servidor (en el escaparate, un enfriamiento y un tope por visitante).

import { useState } from "react";
import { postPerturbacion } from "./api";
import { cicloDe } from "./ciclo";
import { duracion } from "./numeros";
import { useEscenario } from "./useEscenario";

export function DisturbanceButton({ grande = false }: { grande?: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const escenario = useEscenario();
  const ciclo = escenario ? cicloDe(escenario) : undefined;
  const run = async () => {
    setBusy(true);
    try {
      const r = await postPerturbacion();
      const body = r.body;
      setNote(
        r.ok
          ? "La presión empieza a subir."
          : r.status === 429 && body.detail
            ? String(body.detail)
            : body.estado === "ya-hay-una"
              ? "Ya hay una sobrepresión en curso."
              : "El simulador no ha contestado.",
      );
    } catch {
      setNote("La consola no responde.");
    } finally {
      setBusy(false);
      setTimeout(() => setNote(null), 6000);
    }
  };
  const meta = note
    ? note
    : ciclo?.enCurso
      ? `Empezó hace ${duracion(ciclo.desde ?? 0)}. La siguiente, en ${duracion(ciclo.siguienteEn)}.`
      : ciclo
        ? `La siguiente empieza sola en ${duracion(ciclo.siguienteEn)}.`
        : "";
  return (
    <div className="cta" data-tour="sobrepresion">
      {ciclo?.enCurso ? (
        <button className={`btn ${grande ? "g" : ""}`} disabled>
          Sobrepresión en curso
        </button>
      ) : (
        <button onClick={run} disabled={busy} className={`btn primary ${grande ? "g" : ""}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 5l12 7-12 7z" />
          </svg>
          Provocar una sobrepresión
        </button>
      )}
      {meta && (
        <p className="meta" role="status">
          {meta}
        </p>
      )}
    </div>
  );
}
