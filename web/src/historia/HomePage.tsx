// La portada: la sobrepresión de la línea 104 contada en cinco pasos, con la presión en
// directo, la foto que lee el modelo, las alarmas activas y las puertas a cada aplicación.

import { GraficaPresion, LeyendaGrafica } from "../compartido/GraficaPresion";
import { Indicador } from "../compartido/Indicador";
import { DisturbanceButton } from "../compartido/ProvocarSobrepresion";
import { cicloDe } from "../compartido/ciclo";
import { decimal, decimalesDe, duracion, hace, limite, porcentaje } from "../compartido/numeros";
import { DB1, T } from "../compartido/topics";
import { useEscenario } from "../compartido/useEscenario";
import { useConexion, useLectura } from "../compartido/useLectura";
import { valorCercano } from "../compartido/series";
import { payloadOf, stamp, useLive, useNow } from "../compartido/vivo";
import { useServices } from "../arquitectura";
import { usePlant } from "../planta";
import { Photo } from "../vision";
import { AlarmasActivas } from "./AlarmasActivas";
import { EsquemaLinea104, type Medida } from "./EsquemaLinea104";
import { PasosDeLaHistoria } from "./PasosDeLaHistoria";
import { useHistoria } from "./useHistoria";

const TOLERANCIA_BAR = 0.2;

function motivoDe(estado: string, limiteBar: number, plazoS: number | undefined, tipo: "plc" | "foto"): string {
  if (estado === "alarma") return `Alarma alta, límite ${limite(limiteBar)}`;
  if (estado === "caducada") return `${tipo === "foto" ? "Foto vieja" : "Dato viejo"}${plazoS ? `, caduca a los ${plazoS} s` : ""}`;
  if (estado === "sinconexion") return "Sin conexión con la planta";
  if (estado === "sindato") return "Todavía sin dato";
  return `Normal, alarma a ${limite(limiteBar)}`;
}

export function HomePage() {
  const live = useLive();
  const ahora = useNow();
  const plant = usePlant();
  const servicios = useServices();
  const conexion = useConexion();
  const escenario = useEscenario();
  const { historia, regla } = useHistoria();
  const limiteBar = regla?.alarma ?? 6;
  const rearme = regla?.rearme ?? 5.5;
  const sinConexion = conexion.tipo === "sinconexion";

  const pt = useLectura(T.pt104, "plc", limiteBar);
  const pi = useLectura(T.pi104, "foto", limiteBar);
  const ft = useLectura(T.ft104, "plc");
  const nivel = useLectura(T.lt101, "plc");
  const bomba = useLectura(T.p104Run, "plc");
  const valvula = payloadOf(live.get(T.xv104));
  const pose = payloadOf(live.get(T.pose));
  const retenidas = [...live.topics.values()].filter((e) => e.topic.endsWith("/inspeccion"));
  const ultimaFoto = [...live.inspections, ...retenidas].reverse().find((e) => payloadOf(e).poi === "PI-104");
  const inspeccion = payloadOf(ultimaFoto);

  const medida = (l: { valor: number | null | undefined; edadS: number | undefined; estado: Medida["estado"] }, unidad: string, origen: "plc" | "foto"): Medida => ({
    texto: typeof l.valor === "number" ? `${decimal(l.valor, decimalesDe(unidad, origen))} ${unidad}`.trim() : "—",
    rotulo: l.edadS === undefined ? "sin dato" : hace(l.edadS),
    estado: l.estado,
  });
  const estadoValvula = valvula.value === "cerrada" ? "cerrada" : valvula.value === "abierta" ? "abierta" : undefined;
  const yendo = pose.value === "en-mision" && pose.destino === "XV-104";
  const ciclo = escenario ? cicloDe(escenario) : undefined;
  const minutos = escenario ? Math.round(escenario.ciclo_s / 60) : 6;

  const plc = live.trends.get(T.pt104) ?? [];
  const fotos = live.trends.get(T.pi104) ?? [];
  const pasosConHora = (historia?.pasos ?? []).flatMap((p) => (p.t !== undefined ? [{ n: p.n, t: p.t }] : []));
  const siguiente = ciclo && !ciclo.enCurso ? `La siguiente empieza ${ciclo.siguienteEn <= 0 ? "ahora" : `en ${duracion(ciclo.siguienteEn)}`}.` : "";

  // El PLC se compara en el momento de la foto, no con el valor de ahora.
  const tFoto = stamp(ultimaFoto);
  const fotoPlc = tFoto === undefined ? undefined : valorCercano(plc, tFoto, 5);
  const fotoValor = typeof inspeccion.value === "number" ? inspeccion.value : undefined;
  const coinciden = fotoPlc !== undefined && fotoValor !== undefined && Math.abs(fotoPlc - fotoValor) <= TOLERANCIA_BAR;

  const temas = [...live.topics.keys()].filter((t) => !t.startsWith("$SYS")).length;
  const historian = live.get(`${T.services}historian`);
  const enMarcha = servicios.filter((s) => s.estado === "ok").length;
  const ultimoDato = stamp(historian);

  const puertas = [
    { ruta: "plc", titulo: "PLC", texto: `S7 simulado, ${DB1.length} señales` },
    { ruta: "uns", titulo: "UNS", texto: `${temas} temas` },
    { ruta: "mqtt", titulo: "MQTT", texto: `${live.rate} mensajes/s` },
    { ruta: "historico", titulo: "Histórico", texto: ultimoDato === undefined ? "Sin datos aún" : `Último dato ${hace(ahora - ultimoDato)}` },
    { ruta: "arquitectura", titulo: "Arquitectura", texto: `${enMarcha} de ${servicios.length} servicios en marcha` },
  ];

  return (
    <div className="portada">
      <section className="heroe">
        <div>
          <h1>Sobrepresión en la línea 104, paso a paso</h1>
          <p className="lead">
            Cada {minutos} minutos sube la presión. Si la foto del manómetro y el PLC pasan de {decimal(limiteBar, 0)} bar, el robot cierra la XV-104.
          </p>
          <DisturbanceButton grande />
        </div>
        <Indicador
          grande
          etiqueta="PT-104"
          nombre="Presión de la línea"
          fuente="PLC"
          valor={pt.valor}
          unidad="bar"
          decimales={2}
          estado={pt.estado}
          escala={[0, 8]}
          limite={limiteBar}
          motivo={motivoDe(pt.estado, limiteBar, pt.plazoS, "plc")}
          edad={pt.edadS === undefined ? "sin dato" : hace(pt.edadS)}
        />
      </section>

      <PasosDeLaHistoria historia={historia} ahora={ahora} siguiente={siguiente} />

      <div className="dos seccion">
        <div className="col">
          <div className="tarjeta">
            <div className="tarjeta-cab">
              <h3>Presión, últimos 5 min</h3>
              <a className="meta" href="#/historico">
                Histórico
              </a>
            </div>
            {[700, 326].map((ancho) => (
              <GraficaPresion key={ancho} ahora={ahora} plc={plc} fotos={fotos} alarma={limiteBar} rearme={rearme} pasos={pasosConHora} ancho={ancho} />
            ))}
            <LeyendaGrafica />
          </div>
          <div className="tarjeta mimico-solo-ancho">
            <div className="tarjeta-cab">
              <h3>Línea 104</h3>
              <span className="meta">{plant?.nombre ?? "Planta simulada"}</span>
            </div>
            <EsquemaLinea104
              valvula={{
                estado: estadoValvula,
                yendo,
                detalle: yendo ? "el robot va a cerrarla" : estadoValvula ? "comprobada por el robot" : "sin comprobar",
              }}
              pi={medida(pi, "bar", "foto")}
              pt={medida(pt, "bar", "plc")}
              ft={medida(ft, "m³/h", "plc")}
              nivel={{ ...medida(nivel, "%", "plc"), fraccion: typeof nivel.valor === "number" ? nivel.valor / 100 : 0 }}
              bomba={{ texto: bomba.valor ? "en marcha" : bomba.valor === 0 ? "parada" : "—", rotulo: bomba.edadS === undefined ? "sin dato" : hace(bomba.edadS), estado: bomba.estado }}
            />
          </div>
          <div className="tarjeta mimico-solo-movil">
            <div className="tarjeta-cab">
              <h3>Válvula XV-104</h3>
            </div>
            <p className="lead">{yendo ? "Orden de cerrar" : estadoValvula === "cerrada" ? "Cerrada" : estadoValvula === "abierta" ? "Abierta" : "Sin comprobar"}</p>
            <p className="meta">{yendo ? "El robot va a cerrarla." : "Comprobada por el robot."}</p>
          </div>
        </div>
        <div className="col">
          <div className="tarjeta" data-tour="foto">
            <div className="tarjeta-cab">
              <h3>Foto del PI-104</h3>
              <a className="meta" href="#/vision">
                Ver la lectura en Visión
              </a>
            </div>
            {ultimaFoto ? (
              <>
              <Photo entry={ultimaFoto} />
              <div className="lectura">
                <b>{fotoValor === undefined ? "—" : decimal(fotoValor, 1)}</b>
                <span className="meta">
                  bar · confianza {porcentaje(inspeccion.confidence)}
                </span>
              </div>
              {fotoValor !== undefined && fotoPlc !== undefined && (
                <p className="coinciden">
                  {pi.estado === "caducada"
                    ? `Foto de ${pi.edadS === undefined ? "hace tiempo" : hace(pi.edadS)}: ya no vale para comparar.`
                    : `El PLC marcaba ${decimal(fotoPlc, 2)} bar. ${coinciden ? "Coinciden." : "No coinciden."}`}
                </p>
              )}
              </>
            ) : (
              <p className="suave">Todavía no hay foto del PI-104. El robot pasa por él en cada ronda.</p>
            )}
          </div>
          <AlarmasActivas sinConexion={sinConexion} />
        </div>
      </div>

      <section className="seccion">
        <div className="seccion-cab">
          <h2>Por dentro</h2>
        </div>
        <nav className="puertas" aria-label="Aplicaciones" data-tour="apps">
          {puertas.map((p) => (
            <a key={p.ruta} className="puerta" href={`#/${p.ruta}`}>
              <b>{p.titulo}</b>
              <span>{p.texto}</span>
            </a>
          ))}
        </nav>
      </section>
    </div>
  );
}
