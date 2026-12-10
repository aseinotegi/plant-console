import assert from "node:assert/strict";
import test from "node:test";
import { textoDelHistorico } from "./puertas.ts";

const hace = (s: number) => `hace ${s} s`;

test("el histórico dice la edad del último dato de la serie, no la del mensaje de arranque", () => {
  assert.equal(textoDelHistorico("ok", 998, 1000, hace), "Último dato hace 2 s");
});

test("si la base no responde, lo dice; sin datos, tampoco inventa una edad", () => {
  assert.equal(textoDelHistorico("sin-conexion", 998, 1000, hace), "Base de datos sin conexión");
  assert.equal(textoDelHistorico("ok", undefined, 1000, hace), "Sin datos aún");
});
