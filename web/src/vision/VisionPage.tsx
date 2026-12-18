// Visión: el robot hace una foto en cada punto de la ronda, un modelo la lee y la lectura se
// publica por MQTT. Se abre en el PI-104, el manómetro de la historia de la portada.

import { useEffect, useState } from "react";
import { GraficaPresion, LeyendaGrafica } from "../compartido/GraficaPresion";
import { Marca } from "../compartido/Marca";
import { cantidad, hace } from "../compartido/numeros";
import { T } from "../compartido/topics";
import { type Entry, payloadOf, stamp, useLive, useNow } from "../compartido/vivo";
import { archivoDe, type Ensayo, esReal, juzgar, lanzarEnsayo, nuevaPeticion, type PoiConfig } from "./ensayo";
import { InspectionImage } from "./InspectionImage";
import { PanelLectura } from "./PanelLectura";
import { leeGemini, lecturaDePunto, rotuloDeEstado, rotuloDePerfil } from "./rotulos";
import { type Lectura, resumir } from "./sesion";
import { SesionDeVision } from "./SesionDeVision";
import { TuFoto } from "./TuFoto";
import { Etiqueta } from "../compartido/Etiqueta";

const PUNTO_INICIAL = "PI-104";

export function VisionPage() {
  const live = useLive();
  const ahora = useNow();
  const config = payloadOf(live.get(`${T.services}inspector/config`));
  const pois = (config.pois ?? {}) as Record<string, PoiConfig>;
  const grabadas = String(config.provider) === "replay";
  const todas = live.inspections;
  const [elegido, setElegido] = useState<string | null>(null);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [ensayo, setEnsayo] = useState<Ensayo | null>(null);

  const reales = Object.keys(live.credits).filter((f) => esReal(f, live));
  const puntos = [...new Set([...Object.keys(pois), ...Object.values(live.credits).map((c) => c.poi)])].sort();
  const conCatalogo = puntos.filter((id) => reales.some((f) => live.credits[f].poi === id));
  const actual = elegido ?? (conCatalogo.includes(PUNTO_INICIAL) ? PUNTO_INICIAL : conCatalogo[0]) ?? null;
  const casos = reales.filter((f) => live.credits[f].poi === actual).sort((a, b) => a.localeCompare(b));
  const foto = archivo && casos.includes(archivo) ? archivo : (casos[0] ?? null);
  const credito = foto ? live.credits[foto] : undefined;
  const cfg = actual ? pois[actual] : undefined;
  const retenidas = [...live.topics.values()].filter((e) => e.topic.endsWith("/inspeccion"));
  const deLaRonda = foto ? [...todas, ...retenidas].reverse().find((e) => archivoDe(live, e) === foto) : undefined;
  const miEnsayo = ensayo?.file === foto ? ensayo : null;
  const entry: Entry | undefined = miEnsayo?.entry ?? (miEnsayo ? undefined : deLaRonda);
  const esPi = actual === PUNTO_INICIAL;

  useEffect(() => {
    live.backfill(T.pt104);
    live.backfill(T.pi104);
  }, [live]);

  const lecturas: Lectura[] = todas.map((e) => {
    const p = payloadOf(e);
    const v = juzgar(live, e, pois[String(p.poi)]);
    return { poi: String(p.poi), valida: p.quality === "good", acierto: v.acierto, error: v.error, confianza: typeof p.confidence === "number" ? p.confidence : null };
  });
  const sesion = resumir(lecturas, conCatalogo);

  const leer = async () => {
    if (!foto || !actual) return;
    const request = nuevaPeticion();
    setEnsayo({ request, file: foto, state: "en-cola" });
    try {
      setEnsayo({ request, file: foto, state: "completada", entry: await lanzarEnsayo({ poi: actual, file: foto, request }) });
    } catch (e) {
      setEnsayo({ request, file: foto, state: "error", error: e instanceof Error ? e.message : String(e) });
    }
  };

  const ultima = (id: string) => [...todas].reverse().find((e) => payloadOf(e).poi === id) ?? retenidas.find((e) => payloadOf(e).poi === id);
  const resumenDe = (id: string) => {
    const e = ultima(id);
    const p = payloadOf(e);
    const valor = !e || p.value === null || p.value === undefined ? lecturaDePunto(!!e, p.value, undefined, p) : typeof p.value === "number" ? cantidad(p.value, typeof p.unit === "string" ? p.unit : pois[id]?.expect?.unit, "foto") : rotuloDeEstado(p.value);
    const t = stamp(e);
    return { e, p, valor, edad: t === undefined ? "" : hace(ahora - t) };
  };
  const marcaDe = (calidad: unknown) => (calidad === "good" || calidad === undefined ? null : calidad === "uncertain" ? "aviso" : "alarma");

  const plc = live.trends.get(T.pt104) ?? [];
  const fotos = live.trends.get(T.pi104) ?? [];
  const mostrarBoton = !!foto && !!actual;

  return (
    <div className="vision-page">
      <header className="cab">
        <div>
          <h1>Visión</h1>
          <p className="lead">El robot hace una foto en cada uno de los {puntos.length || 7} puntos de la ronda. Un modelo multimodal la lee y la lectura se publica por MQTT con su confianza.</p>
          {grabadas && (
            <p className="modo">
              <span className="sim">Respuestas grabadas</span>En la ronda no se llama al modelo, se usan lecturas guardadas.
              {live.uploads && leeGemini(config) ? " Si subes una foto, esa sí la lee Gemini." : ""}
            </p>
          )}
        </div>
        {live.uploads && (
          <a className="btn" href="#/vision" onClick={(e) => (e.preventDefault(), document.getElementById("tu-foto")?.scrollIntoView({ behavior: "smooth" }))}>
            Subir una foto
          </a>
        )}
      </header>

      <nav className="chips" aria-label="Puntos de la ronda">
        {conCatalogo.map((id) => (
          <button key={id} aria-current={id === actual ? "true" : undefined} onClick={() => (setElegido(id), setArchivo(null))}>
            {marcaDe(resumenDe(id).p.quality) && <Marca tipo={marcaDe(resumenDe(id).p.quality)!} />}
            {id}
          </button>
        ))}
      </nav>

      <section className="explorador">
        <nav className="puntos tarjeta a-puntos" aria-label="Puntos de la ronda">
          <h3>Puntos</h3>
          {conCatalogo.map((id) => {
            const r = resumenDe(id);
            const m = marcaDe(r.p.quality);
            return (
              <button key={id} className="punto" aria-current={id === actual ? "true" : undefined} onClick={() => (setElegido(id), setArchivo(null))}>
                <Etiqueta codigo={id} />
                <span />
                <span className="val">
                  {m && <Marca tipo={m} />}
                  {r.valor}
                </span>
                <span className="que">{rotuloDePerfil(pois[id]?.profile)}</span>
                <span className="edad">{r.edad}</span>
              </button>
            );
          })}
        </nav>

        <div className="a-foto">
          {foto && credito ? (
            <>
              <InspectionImage entry={entry} file={foto} url={`/api/fotos/${foto}`} />
              <div className="foto-pie">
                <p className="credito">
                  Foto de archivo, la demo no tiene cámara.{" "}
                  <a href={credito.fuente} target="_blank" rel="noreferrer">
                    {credito.autor}
                  </a>
                  , {credito.licencia}.
                </p>
                {mostrarBoton && (
                  <button className="btn small" onClick={leer} disabled={!!miEnsayo && !miEnsayo.entry && !miEnsayo.error}>
                    {miEnsayo && !miEnsayo.entry && !miEnsayo.error ? "Leyendo…" : "Leer otra vez"}
                  </button>
                )}
              </div>
              {miEnsayo?.error && (
                <p className="fallo" role="alert">
                  {miEnsayo.error}
                </p>
              )}
              <div className="casos" role="group" aria-label="Fotos de este punto">
                {casos.map((f) => {
                  const c = live.credits[f];
                  return (
                    <button key={f} className="caso" aria-pressed={f === foto} onClick={() => setArchivo(f)}>
                      <i style={{ backgroundImage: `url(/api/fotos/${f})` }} />
                      <span>
                        {c.valor ? (cfg?.expect ? cantidad(Number(c.valor), cfg.expect.unit, "foto") : rotuloDeEstado(c.valor)) : "ilegible"}
                        <small>{c.condicion}</small>
                        <small className="credito-mini">
                          {c.autor}
                          <br />
                          {c.licencia}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="tarjeta">
              <p className="suave">Sin fotos para este punto todavía.</p>
            </div>
          )}
        </div>

        {esPi && (
          <div className="a-graf">
            <div className="tarjeta">
              <div className="tarjeta-cab">
                <h3>PI-104 y PT-104</h3>
                <span className="meta">últimos 5 min</span>
              </div>
              {[480, 326].map((ancho) => (
                <GraficaPresion key={ancho} ahora={ahora} plc={plc} fotos={fotos} alarma={6} rearme={5.5} ancho={ancho} />
              ))}
              <LeyendaGrafica />
            </div>
          </div>
        )}

        {entry && actual ? (
          <PanelLectura live={live} poi={actual} cfg={cfg} config={config} entry={entry} real={credito ? (credito.valor ?? null) : null} conRegla={esPi && !miEnsayo} />
        ) : (
          <div className="tarjeta a-lectura">
            <p className="suave">{miEnsayo ? "Leyendo la foto…" : "Esta foto aún no se ha leído. El robot pasa por este punto en cada ronda."}</p>
          </div>
        )}
      </section>

      {live.uploads && <TuFoto live={live} pois={pois} config={config} />}

      <SesionDeVision sesion={sesion} pois={pois} grabadas={grabadas} />
    </div>
  );
}
