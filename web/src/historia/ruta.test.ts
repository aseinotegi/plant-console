import assert from "node:assert/strict";
import test from "node:test";
import { fraccionDeDistancia, longitud, longitudDelCircuito } from "./ruta.ts";

test("la longitud de una línea quebrada y la de un circuito cerrado", () => {
  assert.equal(longitud([[0, 0], [3, 4]]), 5);
  assert.equal(longitud([[0, 0]]), 0);
  assert.equal(longitudDelCircuito([[0, 0], [10, 0], [10, 10], [0, 10]]), 40);
  assert.equal(longitudDelCircuito([]), 0);
});

test("la fracción del pasillo va de 0 a 1 y no se sale", () => {
  assert.equal(fraccionDeDistancia(0, 40), 0);
  assert.equal(fraccionDeDistancia(10, 40), 0.25);
  assert.equal(fraccionDeDistancia(80, 40), 1);
  assert.equal(fraccionDeDistancia(5, 0), 1);
  assert.equal(fraccionDeDistancia(Number.NaN, 40), 1);
});
