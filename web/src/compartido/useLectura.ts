// Una lectura del UNS con su edad y su estado: el valor, de cuándo es, cuánto aguanta
// y cómo hay que pintarla (normal, alarma, caducada, sin dato o sin conexión).

import { type Estado, estadoConexion, estadoDe, edad, PLAZO_FOTO_S, PLAZO_PLC_S, periodoDe, plazoDe, plazoDeRegla } from "./edad";
import type { Origen } from "./numeros";
import { T } from "./topics";
import { numeroDe } from "./valores";
import { type Entry, payloadOf, stamp, useLive, useNow } from "./vivo";

export interface LecturaVivaDe {
  entry: Entry | undefined;
  valor: number | null | undefined;
  edadS: number | undefined;
  plazoS: number | undefined;
  estado: Estado;
}

/** El plazo de un topic: el de su regla; si no, el de su origen; si no, tres periodos de publicación. */
export function usePlazo(topic: string, origen: Origen): number | undefined {
  const live = useLive();
  const reglas = payloadOf(live.get(T.rulesConfig)).rules;
  const deRegla = Array.isArray(reglas) ? plazoDeRegla(reglas, topic) : undefined;
  const deOrigen = origen === "foto" ? PLAZO_FOTO_S : origen === "plc" ? PLAZO_PLC_S : undefined;
  return plazoDe({ plazoRegla: deRegla ?? deOrigen, periodo: periodoDe(live.trends.get(topic) ?? []) });
}

export function useLectura(topic: string, origen: Origen, limiteAlarma?: number): LecturaVivaDe {
  const live = useLive();
  const now = useNow();
  const entry = live.get(topic);
  const p = payloadOf(entry);
  const valor = entry ? numeroDe(p.value) : undefined;
  const edadS = edad(stamp(entry), now);
  const plazoS = usePlazo(topic, origen);
  const estado = estadoDe({ valor, edadS, plazoS, conexion: live.socket, limiteAlarma });
  return { entry, valor, edadS, plazoS, estado };
}

/** La conexión con la planta: en línea, reconectando o sin conexión, con la hora de los últimos datos. */
export function useConexion() {
  const live = useLive();
  const now = useNow();
  return estadoConexion({ socket: live.socket, ultimoMensaje: live.lastMessage, cortadoDesde: live.cutSince }, now);
}
