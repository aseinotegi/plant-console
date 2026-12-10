// Todas las llamadas al servidor de la consola, en un solo sitio y tipadas. Ninguna página
// ni componente llama a fetch por su cuenta: si cambia la API, cambia solo este fichero.

import type { Escenario } from "../historia/ciclo";
import type { Estado, MensajeSocket, Payload, PhotoCredit, Plant, Service } from "./tipos";

export interface Respuesta<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  body: T;
}

async function json<T>(r: Response): Promise<T> {
  return (await r.json().catch(() => ({}))) as T;
}

async function pedir<T>(url: string, init?: RequestInit): Promise<Respuesta<T>> {
  const r = await fetch(url, init);
  return { ok: r.ok, status: r.status, body: await json<T>(r) };
}

async function leer<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export const getEstado = () => leer<Estado>("/api/estado");
export const getCreditos = () => leer<Record<string, PhotoCredit>>("/api/fotos");
export const getPlanta = () => leer<Plant>("/api/planta");
export const getServicios = async () => (await leer<{ servicios: Service[] }>("/api/servicios")).servicios;
export const getEscenario = () => leer<Escenario>("/api/escenario");

export async function getHistoria(topic: string, segundos: number): Promise<[number, number][]> {
  const body = await leer<{ points: [number, number][] }>(`/api/historia?topic=${encodeURIComponent(topic)}&s=${segundos}`);
  return body.points;
}

/** El botón de provocar una sobrepresión. El servidor lo raciona; aquí solo se pide. */
export const postPerturbacion = () => pedir<{ ok?: boolean; estado?: string; detail?: string }>("/api/escenario/perturbacion", { method: "POST" });

export const putReglas = (rules: unknown[]) =>
  pedir<{ detail?: string }>("/api/reglas", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ rules }) });

export const postEnsayo = (body: Record<string, unknown>) =>
  pedir<{ result?: Payload; detail?: string }>("/api/vision/ensayos", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });

export const postComprobacion = (id: string) => pedir<{ ok?: boolean; detalle?: string }>(`/api/ciber/${id}`, { method: "POST" });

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
