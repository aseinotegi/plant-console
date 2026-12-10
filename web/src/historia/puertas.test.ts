import assert from "node:assert/strict";
import test from "node:test";
import { textoDelHistorico } from "./puertas.ts";

const hace = (s: number) => `hace ${s} s`;

test("con el latido del historiador reciente, dice su edad", () => {
  assert.equal(textoDelHistorico("ok", 998, 1000, hace), "Historiador al día, señal hace 2 s");
});

test("si el historiador se para, no sigue diciendo «hace 2 s» aunque la presión siga llegando", () => {
  // El latido tiene 60 s; la presión en memoria (que ya no se mira) podría tener 2 s.
  assert.equal(textoDelHistorico("ok", 940, 1000, hace), "Historiador sin señal hace 60 s");
  assert.equal(textoDelHistorico("sin-conexion", 940, 1000, hace), "Historiador sin señal hace 60 s");
});

test("si la base no responde, lo dice; sin latido, tampoco inventa una edad", () => {
  assert.equal(textoDelHistorico("sin-conexion", 998, 1000, hace), "Base de datos sin conexión");
  assert.equal(textoDelHistorico("ok", undefined, 1000, hace), "Sin señal del historiador");
});
