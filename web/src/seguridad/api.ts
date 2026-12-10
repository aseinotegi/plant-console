import { pedir } from "../compartido/http";

export const postComprobacion = (id: string) => pedir<{ ok?: boolean; detalle?: string }>(`/api/ciber/${id}`, { method: "POST" });
