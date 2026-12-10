import { useState } from "react";
import { Badge, Card, Row } from "../compartido/bits";
import { Marca } from "../compartido/Marca";
import { useLectura } from "../compartido/useLectura";
import { repartir, useEstadoDeReglas } from "../compartido/useReglas";
import { Valor } from "../compartido/Valor";
import { DisturbanceButton } from "../compartido/ProvocarSobrepresion";
import { PlantMap } from "./PlantMap";
import { sinValor } from "../compartido/inspeccion";
import { Photo } from "../vision";
import { ROBOT_STATE, ago, clock, dec, describe, qualityLabel, qualityTone, reasonLabel, show } from "../compartido/format";
import { type Entry, payloadOf, stamp, useLive, useNow } from "../compartido/vivo";
import type { Device, Plant } from "../compartido/tipos";
import { usePlant } from "./usePlanta";
import { HIGH_BAR, T } from "../compartido/topics";

export function RobotPage() {
  const plant = usePlant();
  const live = useLive();
  const [selected, setSelected] = useState<string | null>(null);
  const events = withoutRepeats(live.events.slice(-120))
    .reverse()
    .map((e) => ({ e, d: describe(e) }))
    .filter((x) => x.d)
    .slice(0, 12);
  const device = plant?.equipos.find((e) => e.id === selected);

  return (
    <div className="robot-page">
      <section className="map-panel" data-tour="mapa">
        <header className="panel-head">
          <h1>{plant?.nombre ?? "Planta"}</h1>
        </header>
        {plant ? (
          <PlantMap plant={plant} selected={selected} onSelect={setSelected} />
        ) : (
          <p className="muted pad">Esperando el mapa del robot…</p>
        )}
        <Legend />
      </section>

      <aside className="side">
        <RobotCard />
        {device && plant ? <DeviceCard device={device} plant={plant} onClose={() => setSelected(null)} /> : <Overview />}
      </aside>

      <Card className="log-card" title="Eventos" aside={<span className="muted">{live.rate} mensajes/s</span>}>
        <ol className="log">
          {events.map(({ e, d }) => (
            <li key={`${e.topic}${e.t}`} className={d!.tone}>
              <time>{clock(e.t)}</time>
              {d!.text}
            </li>
          ))}
          {events.length === 0 && <li className="muted">Sin eventos</li>}
        </ol>
      </Card>
    </div>
  );
}

function Legend() {
  return (
    <ul className="legend">
      <li>
        <span className="swatch walk" /> Pasillo del robot
      </li>
      <li>
        <span className="swatch water" /> Agua de proceso
      </li>
      <li>
        <span className="swatch n2" /> Nitrógeno
      </li>
      <li>
        <span className="swatch live" /> Dato en vivo
      </li>
      <li>
        <span className="swatch warn" /> Aviso
      </li>
      <li>
        <span className="swatch bad" /> Alarma
      </li>
    </ul>
  );
}

function RobotCard() {
  const live = useLive();
  const now = useNow();
  const pose = payloadOf(live.get(T.pose));
  const mission = live.get(T.mission);
  const battery = typeof pose.bateria === "number" ? pose.bateria : null;
  const busy = pose.value === "en-mision" || pose.value === "actuando";
  return (
    <Card title="robot-01" aside={<Badge tone={busy ? "live" : "idle"}>{ROBOT_STATE[show(pose.value)] ?? show(pose.value)}</Badge>}>
      <div className="battery" aria-label={battery === null ? "Batería sin dato" : `Batería ${dec(battery, 0)} %`}>
        <div className={`fill ${battery !== null && battery < 30 ? "low" : ""}`} style={{ width: `${battery ?? 0}%` }} />
        <span>{battery === null ? "Batería sin dato" : `Batería ${dec(battery, 0)} %`}</span>
      </div>
      <Row label="Siguiente parada">{show(pose.destino)}</Row>
      <Row label="Velocidad">{dec(pose.velocidad, 1)} m/s</Row>
      <Row label="Posición">
        {dec(pose.x, 1)} · {dec(pose.y, 1)} m
      </Row>
      <Row label="Última misión">{mission ? `${show(payloadOf(mission).value)}, ${ago(stamp(mission), now)}` : "ninguna"}</Row>
    </Card>
  );
}

function Overview() {
  const live = useLive();
  const reglas = useEstadoDeReglas();
  const { alarmas, avisos } = repartir(reglas);
  const pi = useLectura(T.pi104, "foto", HIGH_BAR);
  const pt = useLectura(T.pt104, "plc", HIGH_BAR);
  const ft = useLectura(T.ft104, "plc");
  const lt = useLectura(T.lt101, "plc");
  const xv = payloadOf(live.get(T.xv104)).value;
  const badge = !live.socket ? (
    <Badge tone="idle">No se sabe</Badge>
  ) : alarmas.length ? (
    <Badge tone="bad">{alarmas.length} alarma{alarmas.length > 1 ? "s" : ""}</Badge>
  ) : avisos.length ? (
    <Badge tone="warn">{avisos.length} aviso{avisos.length > 1 ? "s" : ""}</Badge>
  ) : (
    <Badge tone="idle">Sin alarmas</Badge>
  );
  return (
    <Card tour="linea" title="Línea 104" aside={badge}>
      <Row label="Presión, foto PI-104">
        <Valor valor={pi.valor} unidad="bar" origen="foto" estado={pi.estado} edadS={pi.edadS} />
      </Row>
      <Row label="Presión, PLC PT-104">
        <Valor valor={pt.valor} unidad="bar" origen="plc" estado={pt.estado} edadS={pt.edadS} />
      </Row>
      <Row label="Caudal FT-104">
        <Valor valor={ft.valor} unidad="m³/h" origen="plc" estado={ft.estado} edadS={ft.edadS} />
      </Row>
      <Row label="Nivel T-101">
        <Valor valor={lt.valor} unidad="%" origen="plc" estado={lt.estado} edadS={lt.edadS} />
      </Row>
      <Row label="XV-104">{xv === "cerrada" ? "Cerrada" : xv === "abierta" ? "Abierta" : "Sin comprobar"}</Row>
      <div className="rules-mini">
        {reglas.map((r) => (
          <Row key={r.id} label={r.descripcion}>
            {r.activa ? <Marca tipo={r.modo === "act" ? "alarma" : "aviso"} /> : <span className="muted">normal</span>}
          </Row>
        ))}
      </div>
      <DisturbanceButton />
    </Card>
  );
}

function DeviceCard({ device: d, onClose }: { device: Device; plant: Plant; onClose: () => void }) {
  const live = useLive();
  const now = useNow();
  const entry = d.senal ? live.get(d.senal) : undefined;
  const inspection = d.senal ? live.get(`${d.senal}/inspeccion`) : undefined;
  const p = payloadOf(entry);
  const i = payloadOf(inspection);
  const visual = d.tipo === "manometro" || d.tipo === "extintor";
  return (
    <Card
      title={d.id}
      aside={
        <button className="btn small" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <p className="device-name">{d.nombre}</p>
      {visual ? (
        <>
          <Photo entry={inspection} />
          <Row label="Lectura">
            {i.value === null || i.value === undefined ? sinValor(i) : `${show(i.value)}${i.unit ? ` ${i.unit}` : ""}`}
          </Row>
          <Row label="Calidad">
            <Badge tone={qualityTone(i.quality)}>{qualityLabel(i.quality)}</Badge> {reasonLabel(i.status_reason)}
          </Row>
          <Row label="Inspección">{ago(stamp(inspection), now)}</Row>
        </>
      ) : d.senal ? (
        <>
          <Row label="Valor">
            {show(p.value)} {typeof p.unit === "string" ? p.unit : ""}
          </Row>
          <Row label="Actualizado">{ago(stamp(entry), now)}</Row>
          {d.id === "P-104" && (
            <>
              <Row label="Corriente">{dec(payloadOf(live.get(T.p104Current)).value, 1)} A</Row>
              <Row label="Arranques">{show(payloadOf(live.get(T.p104Starts)).value)}</Row>
            </>
          )}
        </>
      ) : (
        <p className="muted">Sin señal en el UNS</p>
      )}
      {d.senal && <p className="topic">{d.senal}</p>}
    </Card>
  );
}

/** A state published again with the same value (a heartbeat, the same valve check) is not news.
 * Photos and inspections are: each one is a new look at the plant. */
function withoutRepeats(events: Entry[]): Entry[] {
  const last = new Map<string, string>();
  return events.filter((e) => {
    if (e.topic === T.photo || e.topic.endsWith("/inspeccion")) return true;
    const v = JSON.stringify(payloadOf(e).value);
    const same = last.get(e.topic) === v;
    last.set(e.topic, v);
    return !same;
  });
}
