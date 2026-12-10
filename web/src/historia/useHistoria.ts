// Los pasos de la sobrepresión a partir de lo que la consola ya recibe por el websocket y de
// la historia reciente del servidor (/api/historia). La derivación está en pasos.ts.

import { useEffect, useRef } from "react";
import { wayTo } from "../robot";
import { usePlant } from "../planta";
import { CLEAR_BAR, HIGH_BAR, T } from "../compartido/topics";
import { type Entry, payloadOf, stamp, useLive, useNow } from "../compartido/vivo";
import { type Cambio, derivarHistoria, type Historia } from "./pasos";

interface CondicionConUmbral {
  topic?: string;
  above?: number;
  below?: number;
}

/** Los cambios de estado de un topic: los del registro de eventos y el último valor retenido, sin repetir. */
function cambios(events: Entry[], actual: Entry | undefined, topic: string, clave: (p: ReturnType<typeof payloadOf>) => string): Cambio[] {
  const lista: Cambio[] = [];
  for (const e of [...events.filter((x) => x.topic === topic), ...(actual ? [actual] : [])]) {
    const t = stamp(e);
    const estado = clave(payloadOf(e));
    if (t === undefined || !estado) continue;
    if (!lista.some((c) => c.estado === estado && Math.abs(c.t - t) < 0.5)) lista.push({ t, estado });
  }
  return lista.sort((a, b) => a.t - b.t);
}

function longitud(puntos: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < puntos.length; i++) total += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
  return total;
}

export interface Seguimiento {
  historia: Historia | undefined;
  /** El nombre de la regla con orden y sus límites, tal como los dice el motor. */
  regla: { id: string; descripcion: string; alarma: number; rearme: number } | undefined;
}

export function useHistoria(): Seguimiento {
  const live = useLive();
  const now = useNow();
  const plant = usePlant();
  const salida = useRef<number>(0);
  useEffect(() => {
    live.backfill(T.pt104);
    live.backfill(T.pi104);
  }, [live]);

  const motor = payloadOf(live.get(T.rulesConfig));
  const reglas = (Array.isArray(motor.rules) ? motor.rules : []) as { id: string; description?: string; mode?: string; when?: CondicionConUmbral[]; clear_when?: CondicionConUmbral[] }[];
  const regla = reglas.find((r) => r.mode === "act");
  const sobre = (lista: CondicionConUmbral[] | undefined, clave: "above" | "below") => lista?.find((c) => c.topic === T.pt104 && typeof c[clave] === "number")?.[clave];
  const alarma = sobre(regla?.when, "above") ?? HIGH_BAR;
  const rearme = sobre(regla?.clear_when, "below") ?? CLEAR_BAR;

  // La distancia del robot a la válvula, por la ruta, mientras va hacia ella.
  const pose = payloadOf(live.get(T.pose));
  const valvula = plant?.equipos.find((e) => e.id === "XV-104");
  const enMision = pose.value === "en-mision" && pose.destino === "XV-104";
  let robot: { distanciaM: number; salidaM: number } | undefined;
  if (enMision && plant && valvula && typeof pose.x === "number" && typeof pose.y === "number") {
    const d = longitud(wayTo(plant.ruta, [pose.x, pose.y], [valvula.x, valvula.y], true));
    salida.current = Math.max(salida.current, d);
    robot = { distanciaM: d, salidaM: salida.current };
  } else if (!enMision) {
    salida.current = 0;
  }

  const historia = derivarHistoria({
    ahora: now,
    alarma,
    rearme,
    plc: live.trends.get(T.pt104) ?? [],
    fotos: live.trends.get(T.pi104) ?? [],
    regla: regla ? cambios(live.events, live.get(`${T.rules}${regla.id}`), `${T.rules}${regla.id}`, (p) => String(p.value ?? "")) : [],
    mision: cambios(live.events, live.get(T.mission), T.mission, (p) => String(p.value ?? "")),
    valvula: cambios(live.events, live.get(T.xv104), T.xv104, (p) => String(p.value ?? "")),
    condiciones: regla?.when?.length ?? 2,
    robot,
  });
  return { historia, regla: regla ? { id: regla.id, descripcion: regla.description ?? regla.id, alarma, rearme } : undefined };
}
