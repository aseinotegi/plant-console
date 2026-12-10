import { T } from "./topics";
import { payloadOf, stamp, useLive } from "./vivo";

export interface EstadoDeRegla {
  id: string;
  descripcion: string;
  /** «act»: da una orden (una alarma). «notify»: solo avisa. */
  modo: "act" | "notify";
  activa: boolean;
  desde: number | undefined;
}

/** Las reglas del motor y si están activas, tal como las publica en planta1/reglas/<id>. */
export function useEstadoDeReglas(): EstadoDeRegla[] {
  const live = useLive();
  return [...live.topics.values()]
    .filter((e) => e.topic.startsWith(T.rules))
    .map((e) => {
      const p = payloadOf(e);
      const id = e.topic.slice(T.rules.length);
      return {
        id,
        descripcion: typeof p.description === "string" && p.description ? p.description : id,
        modo: p.mode === "act" ? ("act" as const) : ("notify" as const),
        activa: p.value === "activa",
        desde: stamp(e),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Las alarmas son las reglas activas que dan una orden; las demás son avisos. */
export function repartir(reglas: EstadoDeRegla[]) {
  const activas = reglas.filter((r) => r.activa);
  return { alarmas: activas.filter((r) => r.modo === "act"), avisos: activas.filter((r) => r.modo !== "act") };
}
