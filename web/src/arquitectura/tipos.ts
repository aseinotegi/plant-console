// El estado de los contenedores de la demo, como lo da GET /api/servicios.

export interface Service {
  nombre: string;
  imagen: string;
  redes: string[];
  puertos: string[];
  ips: string[];
  visible: boolean;
  tcp_ms: number | null;
  tcp: string | null;
  senal: { topic: string; valor: unknown; edad_s: number; ok: boolean } | null;
  estado: "ok" | "degradado" | "caido" | "sin-datos";
}
