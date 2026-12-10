// «Tu foto»: el visitante sube un manómetro o un extintor y el modelo lo lee con la misma
// instrucción que usa el robot. Los límites son los del servidor: tipo, tamaño y número por hora.

import { type ChangeEvent, type DragEvent, useState } from "react";
import { payloadOf, type LiveStore } from "../compartido/vivo";
import { type Ensayo, lanzarEnsayo, nuevaPeticion, type PoiConfig } from "./ensayo";
import { InspectionImage } from "./InspectionImage";
import { PanelLectura } from "./PanelLectura";

export const MAX_BYTES = 8 * 1024 * 1024;
type Clase = "manometro" | "extintor";
const CLASES: [Clase, string][] = [
  ["manometro", "Manómetro"],
  ["extintor", "Extintor"],
];

/** El punto con el que se lee la foto de un visitante: el de rango más ancho de su clase. */
function puntoPara(pois: Record<string, PoiConfig>, clase: Clase): string | null {
  const candidatos = Object.entries(pois).filter(([, c]) => c.profile === clase);
  candidatos.sort(([, a], [, b]) => (b.expect ? b.expect.max - b.expect.min : 0) - (a.expect ? a.expect.max - a.expect.min : 0));
  return candidatos[0]?.[0] ?? null;
}

interface Subida {
  nombre: string;
  mime: string;
  url: string;
  base64: string;
}

const enCurso = (e: Ensayo | null) => e !== null && !e.entry && !e.error;

export function TuFoto({ live, pois, config }: { live: LiveStore; pois: Record<string, PoiConfig>; config: ReturnType<typeof payloadOf> }) {
  const [clase, setClase] = useState<Clase>("manometro");
  const [subida, setSubida] = useState<Subida | null>(null);
  const [ensayo, setEnsayo] = useState<Ensayo | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [encima, setEncima] = useState(false);
  const poi = puntoPara(pois, clase);
  const porHora = live.trialsPerHour;
  const gemini = String(config.trial_provider ?? config.provider) === "gemini";

  const elegir = (imagen: File | undefined) => {
    setFallo(null);
    setEnsayo(null);
    if (!imagen) return setSubida(null);
    if (!["image/jpeg", "image/png"].includes(imagen.type)) {
      setSubida(null);
      return setFallo("Solo se admite JPEG o PNG.");
    }
    if (imagen.size > MAX_BYTES) {
      setSubida(null);
      return setFallo("La foto pesa más de 8 MB.");
    }
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") setSubida({ nombre: imagen.name, mime: imagen.type, url: lector.result, base64: lector.result.split(",", 2)[1] ?? "" });
    };
    lector.onerror = () => setFallo("No se ha podido leer la foto.");
    lector.readAsDataURL(imagen);
  };

  const analizar = async () => {
    if (!subida || !poi) return;
    const request = nuevaPeticion();
    setEnsayo({ request, file: subida.nombre, state: "en-cola" });
    try {
      const entry = await lanzarEnsayo({ poi, image_b64: subida.base64, mime: subida.mime, request });
      setEnsayo({ request, file: subida.nombre, state: "completada", entry });
    } catch (e) {
      setEnsayo({ request, file: subida.nombre, state: "error", error: e instanceof Error ? e.message : String(e) });
    }
  };

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setEncima(false);
    elegir(e.dataTransfer.files?.[0]);
  };

  return (
    <section className="seccion" id="tu-foto">
      <div className="seccion-cab">
        <h2>Tu foto</h2>
        {porHora > 0 && <span className="meta">Hasta {porHora} fotos por hora</span>}
      </div>
      <div className="tarjeta prueba-tuya">
        <div>
          <p className="suave" style={{ marginBottom: "var(--s3)" }}>
            Sube la foto de un manómetro o de un extintor. Se lee con la misma instrucción que usa el robot.
          </p>
          <div className="seg" role="group" aria-label="Qué hay en la foto">
            {CLASES.map(([valor, rotulo]) => (
              <button
                key={valor}
                aria-pressed={clase === valor}
                onClick={() => {
                  setClase(valor);
                  setEnsayo(null);
                }}
              >
                {rotulo}
              </button>
            ))}
          </div>
          <div className="aviso-priv">
            <span>
              {gemini ? (
                <>
                  La foto se envía a <b>Gemini (Google)</b> y Google puede usarla. Aquí no se guarda. No subas fotos con personas ni con datos privados.
                </>
              ) : (
                "La foto se lee en esta demo y no se guarda. No subas fotos con personas ni con datos privados."
              )}
            </span>
          </div>
        </div>
        <div className={`soltar ${encima ? "encima" : ""}`} onDragOver={(e) => (e.preventDefault(), setEncima(true))} onDragLeave={() => setEncima(false)} onDrop={soltar}>
          <b>Arrastra aquí la foto</b>
          <span className="meta">JPEG o PNG, hasta 8 MB</span>
          <label className="btn primary">
            Elegir foto
            <input className="oculto" type="file" accept="image/jpeg,image/png" onChange={(e: ChangeEvent<HTMLInputElement>) => elegir(e.target.files?.[0])} />
          </label>
          {fallo && (
            <span className="fallo" role="alert">
              {fallo}
            </span>
          )}
        </div>
      </div>

      {subida && (
        <div className="tarjeta resultado-tuyo">
          <div>
            <InspectionImage entry={ensayo?.entry} file={subida.nombre} url={subida.url} />
            <div className="acciones">
              <button className="btn primary" disabled={!poi || enCurso(ensayo)} onClick={analizar}>
                {enCurso(ensayo) ? "Leyendo…" : "Leer la foto"}
              </button>
              {ensayo?.error && (
                <span className="fallo" role="alert">
                  {ensayo.error}
                </span>
              )}
            </div>
          </div>
          {ensayo?.entry && poi && <PanelLectura live={live} poi={poi} cfg={pois[poi]} config={config} entry={ensayo.entry} real={null} conRegla={false} />}
        </div>
      )}
    </section>
  );
}
