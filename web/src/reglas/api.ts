import { JSON_HEADERS, pedir } from "../compartido/http";

export const putReglas = (rules: unknown[]) =>
  pedir<{ detail?: string }>("/api/reglas", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ rules }) });
