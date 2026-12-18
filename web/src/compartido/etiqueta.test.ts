import assert from "node:assert/strict";
import test from "node:test";
import { letrasDeFuncion } from "./etiqueta.ts";

test("la burbuja lleva las letras de función de la etiqueta", () => {
  assert.equal(letrasDeFuncion("PT-104"), "PT");
  assert.equal(letrasDeFuncion("PI-104"), "PI");
  assert.equal(letrasDeFuncion("XV-104"), "XV");
  assert.equal(letrasDeFuncion("EXT-14"), "EXT");
  assert.equal(letrasDeFuncion(" lt-101 "), "LT");
});

test("lo que no es una etiqueta de instrumento se queda sin burbuja", () => {
  assert.equal(letrasDeFuncion(""), "");
  assert.equal(letrasDeFuncion("104"), "");
  assert.equal(letrasDeFuncion("presion_descarga"), "");
  assert.equal(letrasDeFuncion("MANOMETRO-1"), "");
});
