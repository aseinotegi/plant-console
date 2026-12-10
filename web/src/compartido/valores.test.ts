import assert from "node:assert/strict";
import test from "node:test";
import { numeroDe, rotuloDeMarcha } from "./valores.ts";

test("un booleano del PLC es 1 o 0, no un valor que falta", () => {
  assert.equal(numeroDe(true), 1);
  assert.equal(numeroDe(false), 0);
  assert.equal(numeroDe(4.2), 4.2);
});

test("lo que no es número ni booleano no tiene valor", () => {
  assert.equal(numeroDe("activa"), null);
  assert.equal(numeroDe(null), null);
  assert.equal(numeroDe(Number.NaN), null);
});

test("la bomba dice en marcha, parada o raya", () => {
  assert.equal(rotuloDeMarcha(numeroDe(true)), "en marcha");
  assert.equal(rotuloDeMarcha(numeroDe(false)), "parada");
  assert.equal(rotuloDeMarcha(undefined), "—");
  assert.equal(rotuloDeMarcha(null), "—");
});
