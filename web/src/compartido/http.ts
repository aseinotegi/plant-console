// Lo mínimo para hablar con el servidor de la consola. Cada dominio tiene su api.ts con
// sus llamadas tipadas; este fichero y los api.ts son los únicos que usan fetch.

export interface Respuesta<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  body: T;
}

async function json<T>(r: Response): Promise<T> {
  return (await r.json().catch(() => ({}))) as T;
}

/** Una petición cuya respuesta, buena o mala, se quiere ver (el estado y el cuerpo). */
export async function pedir<T>(url: string, init?: RequestInit): Promise<Respuesta<T>> {
  const r = await fetch(url, init);
  return { ok: r.ok, status: r.status, body: await json<T>(r) };
}

/** Un GET que o devuelve el cuerpo o falla. */
export async function leer<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return (await r.json()) as T;
}

export const JSON_HEADERS = { "Content-Type": "application/json" };
