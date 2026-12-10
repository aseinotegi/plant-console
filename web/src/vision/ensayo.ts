// Lo que la página de visión sabe de una inspección: de qué foto es, si acertó frente al valor
// real del catálogo y cómo se lanza un ensayo con el servidor. Sin React.

import { type Entry, type LiveStore, payloadOf } from "../compartido/vivo";
import { postEnsayo } from "./api";

export interface PoiConfig {
  profile: string;
  kind: "numeric" | "state";
  tag: string;
  uns_topic: string;
  expect: { unit: string; min: number; max: number; max_step?: number | null } | null;
  min_confidence: number;
  prompt: string;
  schema: unknown;
}

export interface Veredicto {
  real: string | null;
  acierto: boolean | null;
  error: number | null;
}

export interface Ensayo {
  request: string;
  file: string;
  state: string;
  entry?: Entry;
  error?: string;
}

export const TEMA_ENSAYOS = "planta1/ensayos/vision";
export const TOLERANCIA_FOTO_BAR = 0.2;

export function archivoDe(live: LiveStore, entry: Entry): string | null {
  const p = payloadOf(entry);
  if (typeof p.image_file === "string" && live.credits[p.image_file]) return p.image_file;
  const url = typeof p.image === "string" ? live.photos.get(p.image) : undefined;
  return url?.split("/").pop() ?? null;
}

/** Compara la lectura con el valor real que el catálogo da de la foto. */
export function juzgar(live: LiveStore, entry: Entry, cfg: PoiConfig | undefined): Veredicto {
  const file = archivoDe(live, entry);
  const real = file ? live.credits[file]?.valor : undefined;
  if (real === undefined) return { real: null, acierto: null, error: null };
  const v = payloadOf(entry).value;
  if (real === "") return { real: "ilegible", acierto: v === null || v === undefined, error: null };
  if (real === "OK" || real === "NOK") return { real, acierto: v === real, error: null };
  const numero = Number(real);
  if (typeof v !== "number") return { real, acierto: false, error: null };
  const margen = cfg?.expect ? cfg.expect.max - cfg.expect.min : 10;
  const error = Math.abs(v - numero);
  return { real, acierto: error <= Math.max(margen * 0.02, 0.05), error };
}

export const esReal = (file: string, live: LiveStore): boolean => live.credits[file]?.licencia.startsWith("CC") ?? false;

/** Lanza un ensayo y devuelve la lectura que publica el servidor. */
export async function lanzarEnsayo(body: Record<string, unknown>): Promise<Entry> {
  const respuesta = await postEnsayo(body);
  const resultado = respuesta.body;
  if (!respuesta.ok) throw new Error(String(resultado.detail ?? `HTTP ${respuesta.status}`));
  if (!resultado.result || typeof resultado.result !== "object") throw new Error("La respuesta del ensayo llegó incompleta");
  return { topic: `${TEMA_ENSAYOS}/resultado`, payload: resultado.result, retained: false, t: Date.now() / 1000 };
}

export const nuevaPeticion = (): string => crypto.randomUUID();

export function bonito(texto: string): string {
  try {
    return JSON.stringify(JSON.parse(texto), null, 2);
  } catch {
    return texto;
  }
}
