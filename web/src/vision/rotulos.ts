// Textos de la página de visión que salen de datos: nombres de estado, perfiles y comparación foto-PLC.

/** «Fuera_de_soporte» → «Fuera de soporte». OK y NOK se quedan como están. */
export function rotuloDeEstado(valor: unknown): string {
  if (typeof valor !== "string" || valor === "") return "—";
  if (valor === "OK" || valor === "NOK") return valor;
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
