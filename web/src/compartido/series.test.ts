import assert from "node:assert/strict";
import test from "node:test";
import { valorCercano } from "./series.ts";

const serie: [number, number][] = [
  [100, 4.2],
  [110, 6.4],
  [120, 8.0],
];

test("devuelve el punto más cercano en el tiempo", () => {
  assert.equal(valorCercano(serie, 112, 5), 6.4);
  assert.equal(valorCercano(serie, 119, 5), 8.0);
});

test("si el punto más cercano queda lejos, no inventa un valor", () => {
  assert.equal(valorCercano(serie, 200, 5), undefined);
  assert.equal(valorCercano([], 100, 5), undefined);
});
