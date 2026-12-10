import { JSON_HEADERS, pedir } from "../compartido/http";
import type { Payload } from "../compartido/tipos";

export const postEnsayo = (body: Record<string, unknown>) =>
  pedir<{ result?: Payload; detail?: string }>("/api/vision/ensayos", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
