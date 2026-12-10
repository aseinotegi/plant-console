// Lo que usa todo el mundo del servidor: el estado, los créditos de las fotos, la historia
// de un topic y el websocket con la foto de la planta.

import { leer, pedir } from "./http";
import type { Escenario, Estado, MensajeSocket, PhotoCredit } from "./tipos";

export const getEstado = () => leer<Estado>("/api/estado");
export const getCreditos = () => leer<Record<string, PhotoCredit>>("/api/fotos");

export const getEscenario = () => leer<Escenario>("/api/escenario");

/** El botón de provocar una sobrepresión. El servidor lo raciona; aquí solo se pide. */
export const postPerturbacion = () => pedir<{ ok?: boolean; estado?: string; detail?: string }>("/api/escenario/perturbacion", { method: "POST" });

export async function getHistoria(topic: string, segundos: number): Promise<[number, number][]> {
  const body = await leer<{ points: [number, number][] }>(`/api/historia?topic=${encodeURIComponent(topic)}&s=${segundos}`);
  return body.points;
}

export interface ManejadoresSocket {
  alAbrir: () => void;
  alCerrar: () => void;
  alMensaje: (m: MensajeSocket) => void;
}

/** El websocket con la foto de la planta y cada mensaje nuevo. */
export function abrirSocket(h: ManejadoresSocket): WebSocket {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${location.host}/api/ws`);
  ws.onopen = h.alAbrir;
  ws.onclose = h.alCerrar;
  ws.onmessage = (ev) => h.alMensaje(JSON.parse(ev.data) as MensajeSocket);
  return ws;
}
