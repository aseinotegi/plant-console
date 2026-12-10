import assert from "node:assert/strict";
import { test } from "node:test";
import { alarmaVigente, caducada, edad, estadoConexion, estadoDe, periodoDe, plazoDe, PLAZO_FOTO_S, PLAZO_PLC_S } from "./edad.ts";

const AHORA = 1_000_000;

test("la edad se cuenta con el reloj inyectado y nunca es negativa", () => {
  assert.equal(edad(AHORA - 9, AHORA), 9);
  assert.equal(edad(AHORA + 5, AHORA), 0);
  assert.equal(edad(undefined, AHORA), undefined);
});

test("una foto caduca a los 45 s y el PLC a los 30 s, no antes", () => {
  assert.equal(caducada(45, PLAZO_FOTO_S), false);
  assert.equal(caducada(45.1, PLAZO_FOTO_S), true);
  assert.equal(caducada(30, PLAZO_PLC_S), false);
  assert.equal(caducada(31, PLAZO_PLC_S), true);
});

test("un dato sin regla caduca a los tres periodos; sin periodo ni regla no caduca", () => {
  assert.equal(plazoDe({ periodo: 10 }), 30);
  assert.equal(plazoDe({ plazoRegla: 45, periodo: 10 }), 45);
  assert.equal(plazoDe({}), undefined);
  assert.equal(caducada(10_000, plazoDe({})), false);
});

test("el periodo es la mediana de los saltos, y no se inventa con menos de tres puntos", () => {
  assert.equal(periodoDe([[0, 1], [10, 1], [20, 1], [31, 1], [90, 1]]), 10);
  assert.equal(periodoDe([[0, 1], [10, 1]]), undefined);
});

test("una foto de 8,0 bar con 3 minutos de edad es caducada, nunca alarma", () => {
  const e = estadoDe({ valor: 8.0, edadS: 180, plazoS: PLAZO_FOTO_S, conexion: true, limiteAlarma: 6 });
  assert.equal(e, "caducada");
});

test("la misma foto, reciente, sí es alarma", () => {
  assert.equal(estadoDe({ valor: 8.0, edadS: 9, plazoS: PLAZO_FOTO_S, conexion: true, limiteAlarma: 6 }), "alarma");
});

test("un valor normal no lleva estado de alarma ni de aviso", () => {
  assert.equal(estadoDe({ valor: 4.2, edadS: 1, plazoS: 30, conexion: true, limiteAlarma: 6 }), "normal");
});

test("sin lectura es «sin dato», aunque no tenga edad", () => {
  assert.equal(estadoDe({ valor: null, edadS: undefined, plazoS: undefined, conexion: true }), "sindato");
  assert.equal(estadoDe({ valor: undefined, edadS: 1, plazoS: 45, conexion: true }), "sindato");
});

test("sin conexión nada es normal, ni alarma", () => {
  assert.equal(estadoDe({ valor: 4.2, edadS: 1, plazoS: 30, conexion: false, limiteAlarma: 6 }), "sinconexion");
  assert.equal(estadoDe({ valor: 8, edadS: 1, plazoS: 30, conexion: false, limiteAlarma: 6 }), "sinconexion");
});

test("el aviso sale con su límite propio", () => {
  assert.equal(estadoDe({ valor: 85, edadS: 1, plazoS: 30, conexion: true, limiteAviso: 80, limiteAlarma: 90 }), "aviso");
});

test("la conexión: en línea, reconectando unos segundos y luego sin conexión con la hora de los últimos datos", () => {
  assert.deepEqual(estadoConexion({ socket: true, ultimoMensaje: AHORA, cortadoDesde: undefined }, AHORA), { tipo: "enlinea" });
  assert.deepEqual(estadoConexion({ socket: false, ultimoMensaje: AHORA - 12, cortadoDesde: AHORA - 12 }, AHORA), {
    tipo: "reconectando",
    datosDe: AHORA - 12,
    segundos: 12,
  });
  assert.deepEqual(estadoConexion({ socket: false, ultimoMensaje: AHORA - 90, cortadoDesde: AHORA - 90 }, AHORA), {
    tipo: "sinconexion",
    datosDe: AHORA - 90,
  });
});

import { plazoDeRegla } from "./edad.ts";

test("el plazo de un dato se lee de las condiciones de las reglas, el menor si hay varios", () => {
  const reglas = [
    { when: [{ topic: "a", max_age_s: 45 }, { topic: "b", max_age_s: 30 }], clear_when: [{ topic: "a", max_age_s: 20 }] },
    { when: [{ topic: "c" }] },
  ];
  assert.equal(plazoDeRegla(reglas, "a"), 20);
  assert.equal(plazoDeRegla(reglas, "b"), 30);
  assert.equal(plazoDeRegla(reglas, "c"), undefined);
  assert.equal(plazoDeRegla([], "a"), undefined);
});

test("una lectura alta solo lleva la marca de alarma mientras la alarma está activa", () => {
  const foto = { valor: 8, edadS: 33, plazoS: 45, conexion: true };
  assert.equal(estadoDe({ ...foto, limiteAlarma: alarmaVigente(6, false) }), "normal");
  assert.equal(estadoDe({ ...foto, limiteAlarma: alarmaVigente(6, true) }), "alarma");
  assert.equal(alarmaVigente(6, false), undefined);
});
