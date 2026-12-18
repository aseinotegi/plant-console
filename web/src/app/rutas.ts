// Las páginas de la consola: cuatro que cuentan la historia y cinco «por dentro».
// Cada una es también una parada de la ronda de andersein.com, que cuenta lo mismo en ocho pasos.

export type Grupo = "historia" | "dentro";

/** La parada de la web que corresponde a una página: su número y su título allí. */
export interface Parada {
  n: number;
  titulo: string;
}

export interface Ruta {
  path: string;
  etiqueta: string;
  grupo: Grupo;
  parada?: Parada;
}

export const WEB = "https://andersein.com";
export const PARADAS = 8;

export const RUTAS: Ruta[] = [
  { path: "", etiqueta: "Historia", grupo: "historia" },
  { path: "planta", etiqueta: "Planta", grupo: "historia", parada: { n: 7, titulo: "El robot cierra la válvula" } },
  { path: "vision", etiqueta: "Visión", grupo: "historia", parada: { n: 3, titulo: "Qué es y cuánto marca" } },
  { path: "reglas", etiqueta: "Reglas", grupo: "historia", parada: { n: 6, titulo: "Dos lecturas, una alarma" } },
  { path: "plc", etiqueta: "PLC", grupo: "dentro", parada: { n: 5, titulo: "El PLC dice lo suyo" } },
  { path: "uns", etiqueta: "UNS", grupo: "dentro", parada: { n: 4, titulo: "Todo al mismo sitio" } },
  { path: "mqtt", etiqueta: "MQTT", grupo: "dentro", parada: { n: 1, titulo: "La foto sale hacia el PC" } },
  { path: "historico", etiqueta: "Histórico", grupo: "dentro", parada: { n: 8, titulo: "Y se ve en pantalla" } },
  { path: "arquitectura", etiqueta: "Arquitectura", grupo: "dentro", parada: { n: 2, titulo: "Cada cosa en su contenedor" } },
];

/** El camino de vuelta desde una página: a su parada de la web o, desde la portada y lo que no es del menú, a la ronda entera. */
export function vueltaALaWeb(path: string): { href: string; texto: string } {
  const parada = RUTAS.find((r) => r.path === path)?.parada;
  if (!parada) return { href: `${WEB}/`, texto: "La misma historia, en ocho paradas" };
  return { href: `${WEB}/#parada-${parada.n}`, texto: `Parada ${parada.n} de ${PARADAS} · ${parada.titulo}` };
}
