import assert from "node:assert/strict";
import { test } from "node:test";
import { cantidad, decimal, decimalesDe, diaYHora, duracion, hace, hora, limite, porcentaje } from "../src/lib/numeros.ts";

test("la coma es el separador decimal y los decimales son fijos", () => {
  assert.equal(decimal(8.01, 2), "8,01");
  assert.equal(decimal(8, 1), "8,0");
  assert.equal(decimal(4.194, 1), "4,2");
  assert.equal(decimal(1234.5, 1), "1234,5"); // sin separador de miles en cuatro cifras
});

test("lo que no es un número es una raya y nunca «NaN» ni «null»", () => {
  for (const v of [null, undefined, NaN, Infinity, "8", {}]) assert.equal(decimal(v), "—");
  assert.equal(cantidad(null, "bar"), "—");
});

test("no sale un cero negativo", () => {
  assert.equal(decimal(-0.004, 2), "0,00");
  assert.equal(decimal(-0.2, 1), "-0,2");
});

test("el PLC da el centésimo y la foto el décimo", () => {
  assert.equal(cantidad(8.013, "bar", "plc"), "8,01 bar");
  assert.equal(cantidad(8.013, "bar", "foto"), "8,0 bar");
  assert.equal(decimalesDe("%"), 0);
  assert.equal(cantidad(37.4, "%"), "37 %");
  assert.equal(cantidad(41.27, "m³/h"), "41,3 m³/h");
});

test("los límites de proceso", () => {
  assert.equal(limite(6), "6,0");
  assert.equal(limite(5.5), "5,5");
  assert.equal(limite(90, "%"), "90");
});

test("duraciones", () => {
  assert.equal(duracion(0), "0 s");
  assert.equal(duracion(45), "45 s");
  assert.equal(duracion(60), "1 min");
  assert.equal(duracion(100), "1 min 40 s");
  assert.equal(duracion(150), "2 min 30 s");
  assert.equal(duracion(3900), "1 h 05 min");
  assert.equal(duracion(-5), "0 s");
});

test("edad del dato", () => {
  assert.equal(hace(9), "hace 9 s");
  assert.equal(hace(200), "hace 3 min");
  assert.equal(hace(7300), "hace 2 h");
});

test("la hora y el día, con el reloj inyectado", () => {
  const t = new Date(2026, 11, 10, 17, 14, 10).getTime() / 1000;
  assert.equal(hora(t), "17:14:10");
  assert.equal(hora(t, false), "17:14");
  assert.equal(diaYHora(t, t + 600), "Hoy, 17:14");
  assert.equal(diaYHora(t, t + 86_400), "Ayer, 17:14");
  assert.equal(diaYHora(t, t + 3 * 86_400), "10/12, 17:14");
});

test("porcentaje de confianza", () => {
  assert.equal(porcentaje(0.95), "95 %");
  assert.equal(porcentaje(undefined), "—");
});
