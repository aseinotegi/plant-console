// Las páginas de la consola: cuatro que cuentan la historia y cinco «por dentro».

export type Grupo = "historia" | "dentro";

export interface Ruta {
  path: string;
  etiqueta: string;
  grupo: Grupo;
}

export const RUTAS: Ruta[] = [
  { path: "", etiqueta: "Historia", grupo: "historia" },
  { path: "planta", etiqueta: "Planta", grupo: "historia" },
  { path: "vision", etiqueta: "Visión", grupo: "historia" },
  { path: "reglas", etiqueta: "Reglas", grupo: "historia" },
  { path: "plc", etiqueta: "PLC", grupo: "dentro" },
  { path: "uns", etiqueta: "UNS", grupo: "dentro" },
  { path: "mqtt", etiqueta: "MQTT", grupo: "dentro" },
  { path: "historico", etiqueta: "Histórico", grupo: "dentro" },
  { path: "arquitectura", etiqueta: "Arquitectura", grupo: "dentro" },
];
