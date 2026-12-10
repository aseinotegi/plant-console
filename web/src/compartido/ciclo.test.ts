import assert from "node:assert/strict";
import { test } from "node:test";
import type { Escenario } from "./tipos.ts";
import { cicloDe, finDeLaPerturbacion } from "./ciclo.ts";

// El escenario real de la demo: 360 s de ciclo, la perturbación empieza a los 80 s.
const demo: Escenario = {
  fase_s: 0,
  ciclo_s: 360,
  perturbacion_s: 80,
  perfil: [[0, 4.2], [80, 4.2], [90, 4.7], [100, 5.5], [110, 6.4], [120, 7.2], [140, 8.0], [260, 8.0], [280, 7.85], [300, 6.3], [320, 4.8], [340, 4.2], [360, 4.2]],
};

test("la perturbación termina cuando el perfil vuelve a su valor base", () => {
  assert.equal(finDeLaPerturbacion(demo), 340);
});

test("antes de empezar: la siguiente llega cuando la fase alcance el segundo de la perturbación", () => {
  const c = cicloDe({ ...demo, fase_s: -20 + 360 })!; // 340 s: ya pasó la perturbación
  assert.equal(c.enCurso, false);
  assert.equal(c.siguienteEn, 100); // 20 s para cerrar el ciclo y 80 s hasta la siguiente
  const antes = cicloDe({ ...demo, fase_s: 30 })!;
  assert.equal(antes.enCurso, false);
  assert.equal(antes.siguienteEn, 50);
});

test("en curso: cuánto lleva y cuándo empieza la siguiente (un ciclo después de empezar esta)", () => {
  const c = cicloDe({ ...demo, fase_s: 230 })!; // 150 s después de empezar
  assert.equal(c.enCurso, true);
  assert.equal(c.desde, 150);
  assert.equal(c.siguienteEn, 210);
});

test("justo al empezar cuenta como en curso, y la fase se da por vuelta si se pasa del ciclo", () => {
  assert.equal(cicloDe({ ...demo, fase_s: 80 })!.enCurso, true);
  assert.equal(cicloDe({ ...demo, fase_s: 80 + 360 })!.enCurso, true);
});

test("un escenario incompleto no inventa nada", () => {
  assert.equal(cicloDe({ ...demo, ciclo_s: 0 }), undefined);
  assert.equal(cicloDe({ ...demo, fase_s: Number.NaN }), undefined);
});

test("con la válvula ya cerrada la sobrepresión se da por terminada y la siguiente sigue a un ciclo de su inicio", () => {
  const c = cicloDe({ ...demo, fase_s: 230, valvula_cerrada: true })!;
  assert.equal(c.enCurso, false);
  assert.equal(c.siguienteEn, 210);
  assert.equal(cicloDe({ ...demo, fase_s: 230, valvula_cerrada: false })!.enCurso, true);
});
