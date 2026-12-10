// Textos de la página de visión que salen de datos: nombres de estado, perfiles y comparación foto-PLC.

import { cantidad } from "../compartido/numeros.ts";

/** «Fuera_de_soporte» → «Fuera de soporte»; OK y NOK, que dicen los extintores, → «En su sitio» y «Fuera de su sitio». */
export function rotuloDeEstado(valor: unknown): string {
  if (typeof valor !== "string" || valor === "") return "—";
  if (valor === "OK") return "En su sitio";
  if (valor === "NOK") return "Fuera de su sitio";
  const texto = valor.replace(/_/g, " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const PERFILES: Record<string, string> = { manometro: "Manómetro", extintor: "Extintor", termomanometro: "Termomanómetro", vacuometro: "Vacuómetro" };

/** El perfil de un punto de inspección, en castellano; si no se conoce, el mismo texto. */
export function rotuloDePerfil(perfil: string | undefined): string {
  if (!perfil) return "—";
  return PERFILES[perfil] ?? perfil.charAt(0).toUpperCase() + perfil.slice(1);
}

export interface Comparacion {
  /** Foto y PLC dentro de la tolerancia. */
  coinciden: boolean;
  diferencia: number;
}

/** ¿Coinciden la lectura de la foto y la del PLC? Con la tolerancia que se le pide a una foto. */
export function compararConPlc(foto: number, plc: number, tolerancia: number): Comparacion {
  const diferencia = Math.abs(foto - plc);
  // El margen de redondeo evita que 0,2 exactos caigan fuera por la coma flotante.
  return { coinciden: diferencia <= tolerancia + 1e-9, diferencia };
}

/** La lectura de una foto en una línea: «5,3 bar» (un decimal), «En su sitio» o «sin lectura». */
export function lecturaCorta(valor: unknown, unidad?: string): string {
  if (valor === null || valor === undefined) return "sin lectura";
  if (typeof valor === "number") return cantidad(valor, unidad, "foto");
  return rotuloDeEstado(valor);
}

export interface ConfigDelInspector {
  [clave: string]: unknown;
  provider?: unknown;
  trial_provider?: unknown;
}

/** ¿La foto que sube el visitante la lee Gemini (Google)? Lo dice el proveedor de los ensayos, no el de la ronda. */
export function leeGemini(config: ConfigDelInspector): boolean {
  return String(config.trial_provider ?? config.provider) === "gemini";
}

export type FotoDe = "sin-credito" | "archivo" | "generada";

/** De dónde es una foto según su crédito. Sin crédito conocido no se pinta: no se sabe de quién es. */
export function origenDeFoto(credito: { licencia: string } | undefined): FotoDe {
  if (!credito) return "sin-credito";
  return credito.licencia.startsWith("CC") ? "archivo" : "generada";
}
