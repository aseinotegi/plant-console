import assert from "node:assert/strict";
import test from "node:test";
import { PARADAS, RUTAS, vueltaALaWeb, WEB } from "./rutas.ts";

test("cada página del menú, menos la portada, es una parada distinta de la web", () => {
  const paginas = RUTAS.filter((r) => r.path !== "");
  const numeros = paginas.map((r) => r.parada?.n).sort();
  assert.deepEqual(numeros, Array.from({ length: PARADAS }, (_, i) => i + 1));
  assert.equal(RUTAS.find((r) => r.path === "")?.parada, undefined);
});

test("la vuelta lleva a la parada de la página y dice cuál es", () => {
  assert.deepEqual(vueltaALaWeb("vision"), { href: `${WEB}/#parada-3`, texto: "Parada 3 de 8 · Qué es y cuánto marca" });
  assert.equal(vueltaALaWeb("historico").href, "https://andersein.com/#parada-8");
});

test("desde la portada, y desde una página que no es del menú, la vuelta lleva a la ronda entera", () => {
  assert.equal(vueltaALaWeb("").href, "https://andersein.com/");
  assert.equal(vueltaALaWeb("ciber").href, "https://andersein.com/");
  assert.ok(!vueltaALaWeb("").texto.includes("Parada"));
});
