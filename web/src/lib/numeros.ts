// El único sitio donde un número se convierte en texto: coma decimal, unidad detrás,
// duraciones y horas a la española. Sin dependencias, para probarlo con node --test.

const FORMATOS = new Map<number, Intl.NumberFormat>();

function formato(digits: number): Intl.NumberFormat {
  let f = FORMATOS.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    FORMATOS.set(digits, f);
  }
  return f;
}

/** Un número con coma decimal y los decimales fijos que se pidan. Lo que no es número, una raya. */
export function decimal(v: unknown, digits = 2): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  const texto = formato(digits).format(v);
  return /^-0(,0+)?$/.test(texto) ? texto.slice(1) : texto; // nunca «-0,0»
}

export type Origen = "plc" | "foto" | undefined;

/** Cuántos decimales lleva cada magnitud: el PLC mide al centésimo, una foto al décimo. */
export function decimalesDe(unidad: string | undefined, origen?: Origen): number {
  switch (unidad) {
    case "bar":
      return origen === "plc" ? 2 : 1;
    case "%":
    case "s":
    case "ms":
      return 0;
    default:
      return 1; // m³/h, A, °C
  }
}

/** «8,01 bar»: el valor y su unidad, con los decimales que le tocan. */
export function cantidad(v: unknown, unidad: string | undefined, origen?: Origen): string {
  const n = decimal(v, decimalesDe(unidad, origen));
  if (n === "—") return n;
  return unidad ? `${n} ${unidad}` : n;
}

/** Un límite de proceso («6,0», «5,5», «90»): un decimal si lo lleva, ninguno si es entero y no es presión. */
export function limite(v: number, unidad = "bar"): string {
  return decimal(v, unidad === "bar" ? 1 : Number.isInteger(v) ? 0 : 1);
}

/** «2 min 30 s», «1 min», «45 s», «1 h 05 min». */
export function duracion(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `${s} s`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m} min ${r} s` : `${m} min`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h} h ${String(m).padStart(2, "0")} min`;
}

/** «hace 9 s», «hace 3 min», «hace 2 h». */
export function hace(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  return `hace ${Math.floor(s / 3600)} h`;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** «17:16:45», en la hora del navegador. */
export function hora(t: number, conSegundos = true): string {
  const d = new Date(t * 1000);
  const hm = `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  return conSegundos ? `${hm}:${dos(d.getSeconds())}` : hm;
}

/** «Hoy, 17:14», «Ayer, 23:58» o «8/12, 09:30»; el reloj se inyecta. */
export function diaYHora(t: number, ahora: number): string {
  const d = new Date(t * 1000);
  const n = new Date(ahora * 1000);
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((dia(n) - dia(d)) / 86_400_000);
  const hm = hora(t, false);
  if (diff === 0) return `Hoy, ${hm}`;
  if (diff === 1) return `Ayer, ${hm}`;
  return `${d.getDate()}/${d.getMonth() + 1}, ${hm}`;
}

/** «95 %», de una confianza entre 0 y 1. */
export function porcentaje(fraccion: unknown): string {
  return typeof fraccion === "number" && Number.isFinite(fraccion) ? `${decimal(fraccion * 100, 0)} %` : "—";
}
