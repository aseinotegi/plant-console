// Dónde está el robot respecto a la válvula, para el pasillo del esquema de la línea 104:
// la distancia por su ruta hasta la XV-104, sobre la vuelta completa del circuito.

import { ROBOT_STATE, dec, show } from "../compartido/format";
import { T } from "../compartido/topics";
import { payloadOf, useLive } from "../compartido/vivo";
import { usePlant } from "../planta";
import { wayTo } from "../robot";
import { fraccionDeDistancia, longitud, longitudDelCircuito } from "./ruta";

export function useRobotEnPasillo(): { fraccion: number; texto: string; haciaLaValvula: boolean } | undefined {
  const live = useLive();
  const plant = usePlant();
  const pose = payloadOf(live.get(T.pose));
  const valvula = plant?.equipos.find((e) => e.id === "XV-104");
  if (!plant || !valvula || typeof pose.x !== "number" || typeof pose.y !== "number") return undefined;
  const distancia = longitud(wayTo(plant.ruta, [pose.x, pose.y], [valvula.x, valvula.y], true));
  const haciaLaValvula = pose.value === "en-mision" && pose.destino === "XV-104";
  return {
    fraccion: fraccionDeDistancia(distancia, longitudDelCircuito(plant.ruta)),
    texto: haciaLaValvula ? `robot-01 a ${dec(distancia, 0)} m` : `robot-01 · ${ROBOT_STATE[show(pose.value)] ?? show(pose.value)}`,
    haciaLaValvula,
  };
}
