// Nada de la interfaz en inglés: los textos que se ven salen en castellano. La lista recoge
// lo que había antes del rediseño; se amplía cuando aparece otra palabra.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const RAIZ = new URL("..", import.meta.url).pathname;

function ficheros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? ficheros(ruta) : [ruta];
  });
}

const PROHIBIDAS = [
  "Healthy",
  "Unified Namespace",
  "msg/s",
  "Choose file",
  "gateway online",
  "state connected",
  "No es una animación",
  "Todo lo que ves está funcionando",
  "Lectura y Escritura enseñan",
  "Probar con mi foto",
  "Prueba con tu foto",
  "funcionan de verdad",
  "ORDEN DE CERRAR",
];

test("los textos de la interfaz no llevan las frases en inglés ni las antiguas", () => {
  const fuentes = ficheros(RAIZ).filter((f) => /\.(tsx?|css)$/.test(f) && !f.endsWith(".test.ts"));
  const hallazgos: string[] = [];
  for (const f of fuentes) {
    const texto = readFileSync(f, "utf8");
    for (const p of PROHIBIDAS) if (texto.includes(p)) hallazgos.push(`${f.replace(RAIZ, "")}: «${p}»`);
  }
  assert.deepEqual(hallazgos, []);
});
