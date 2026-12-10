import assert from "node:assert/strict";
import test from "node:test";
import { fueraDeEscala, marcasDeEscala, posicionEnEscala } from "./escala.ts";

test("las marcas de 0 a 10 caen en valores redondos de 2 en 2", () => {
  assert.deepEqual(marcasDeEscala([0, 10]), [0, 2, 4, 6, 8, 10]);
});

test("el límite de 6,0 cae exactamente sobre una marca", () => {
  assert.ok(marcasDeEscala([0, 10]).includes(6));
  assert.equal(posicionEnEscala(6, [0, 10]), 0.6);
});

test("las marcas no empiezan a mitad de paso ni se pasan del máximo", () => {
  assert.deepEqual(marcasDeEscala([1, 9]), [2, 4, 6, 8]);
  assert.deepEqual(marcasDeEscala([0, 7], 2), [0, 2, 4, 6]);
  assert.deepEqual(marcasDeEscala([5, 5]), []);
});

test("lo que se sale de la escala se queda en el extremo y se avisa", () => {
  assert.equal(posicionEnEscala(12, [0, 10]), 1);
  assert.equal(posicionEnEscala(-1, [0, 10]), 0);
  assert.equal(fueraDeEscala(12, [0, 10]), "encima");
  assert.equal(fueraDeEscala(-1, [0, 10]), "debajo");
  assert.equal(fueraDeEscala(8, [0, 10]), undefined);
});
