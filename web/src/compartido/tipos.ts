// Lo que la consola recibe del servidor, con sus tipos. Un cambio de contrato se ve aquí primero.

export type Payload = { value?: unknown; [key: string]: unknown };

export interface PhotoCredit {
  autor: string;
  licencia: string;
  fuente: string;
  poi: string;
  valor: string;
  condicion: string;
}

export interface Entry {
  topic: string;
  payload: Payload | string;
  retained: boolean;
  t: number; // seconds, console clock
}

/** GET /api/estado */
export interface Estado {
  broker: boolean;
  site?: string;
  grafana_url?: string;
  showroom?: boolean;
  uploads?: boolean;
  disturb_cooldown_s?: number;
  trials_per_visitor_hour?: number;
}

/** Un mensaje del websocket: la foto del momento o un mensaje nuevo. */
export type MensajeSocket =
  | { type: "snapshot"; connected: boolean; topics: Record<string, Entry>; events: Entry[] }
  | { type?: undefined; topic: string; payload: Payload | string; retained: boolean; t: number; event?: boolean };

export type Point = [number, number];

export interface Zone {
  id: string;
  nombre: string;
  tipo: "edificio" | "area" | "cubeto" | "vallado";
  x: number;
  y: number;
  ancho: number;
  alto: number;
  puertas?: Point[];
  rotulo?: Point; // where the name goes, when the top-left corner is taken
}

export interface Device {
  id: string;
  tipo: string;
  x: number;
  y: number;
  nombre: string;
  senal?: string;
  rango?: [number, number];
  unidad?: string;
  radio?: number;
  letras?: string;
  cable?: string;
}

export interface Plant {
  nombre: string;
  ancho: number;
  alto: number;
  zonas: Zone[];
  tuberias: { id: string; nombre?: string; linea: string; puntos: Point[] }[];
  equipos: Device[];
  ruta: Point[];
  paradas: { punto: Point; accion: "foto" | "valvula" | "carga"; equipo: string }[];
}

/** GET /api/escenario: lo que publica el simulador (fase del ciclo y perfil de presión de entrada). */
export interface Escenario {
  fase_s: number;
  ciclo_s: number;
  perturbacion_s: number;
  valvula_cerrada?: boolean;
  perfil: [number, number][];
}


/** Una serie de (segundos desde 1970, valor). */
export type Serie = readonly [number, number][];
