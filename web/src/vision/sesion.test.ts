import assert from "node:assert/strict";
import test from "node:test";
import { type Lectura, resumir } from "./sesion.ts";
import { compararConPlc, leeGemini, lecturaCorta, lecturaDePunto, origenDeFoto, rotuloDeEstado, rotuloDePerfil } from "./rotulos.ts";

const l = (poi: string, valida: boolean, acierto: boolean | null, error: number | null, confianza: number | null): Lectura => ({ poi, valida, acierto, error, confianza });

test("las cifras de la sesión cuentan fotos, válidas, aciertos y fallos con confianza", () => {
  const s = resumir(
    [l("PI-104", true, true, 0, 0.95), l("PI-104", true, false, 0.5, 0.9), l("EXT-14", false, null, null, 0.85), l("EXT-14", true, true, null, 0.95)],
    ["PI-104", "EXT-14", "PI-201"],
  );
  assert.equal(s.fotos, 4);
  assert.equal(s.validas, 3);
  assert.equal(s.aciertos, 2);
  assert.equal(s.juzgadas, 3);
  assert.equal(s.fallosSeguros, 1);
  assert.deepEqual(s.filas.map((f) => f.poi), ["PI-104", "EXT-14", "PI-201"]);
  assert.equal(s.filas[0].errorMedio, 0.25);
  assert.equal(s.filas[1].errorMedio, null);
  assert.ok(Math.abs((s.filas[1].confianza ?? 0) - 0.9) < 1e-9);
});

test("una lectura dudosa equivocada no cuenta como fallo con confianza alta", () => {
  assert.equal(resumir([l("PI-104", false, false, 2, 0.4)], ["PI-104"]).fallosSeguros, 0);
});

test("sin lecturas no se inventa nada", () => {
  const s = resumir([], ["PI-104"]);
  assert.deepEqual([s.fotos, s.validas, s.aciertos, s.juzgadas, s.fallosSeguros], [0, 0, 0, 0, 0]);
  assert.equal(s.filas[0].errorMedio, null);
  assert.equal(s.filas[0].confianza, null);
});

test("foto y PLC coinciden dentro de la tolerancia, incluido el borde", () => {
  assert.equal(compararConPlc(8, 8.01, 0.2).coinciden, true);
  assert.equal(compararConPlc(5.3, 5.1, 0.2).coinciden, true);
  assert.equal(compararConPlc(5.3, 4.2, 0.2).coinciden, false);
});

test("los estados y perfiles salen en castellano legible", () => {
  assert.equal(rotuloDeEstado("Fuera_de_soporte"), "Fuera de soporte");
  assert.equal(rotuloDeEstado("OK"), "En su sitio");
  assert.equal(rotuloDeEstado("NOK"), "Fuera de su sitio");
  assert.equal(rotuloDeEstado(undefined), "—");
  assert.equal(rotuloDePerfil("manometro"), "Manómetro");
  assert.equal(rotuloDePerfil(undefined), "—");
});

test("la lectura de una foto lleva un decimal, también en la etiqueta sobre la imagen", () => {
  assert.equal(lecturaCorta(5.3, "bar"), "5,3 bar");
  assert.equal(lecturaCorta(5.3, "bar").includes("5,30"), false);
  assert.equal(lecturaCorta("OK"), "En su sitio");
  assert.equal(lecturaCorta(null), "No legible");
});

test("«Sin visitar» (el robot no ha ido) y «No legible» (hay foto, no se lee) son distintos", () => {
  assert.equal(lecturaDePunto(false, undefined), "Sin visitar");
  assert.equal(lecturaDePunto(true, null), "No legible");
  assert.equal(lecturaDePunto(true, 5.3, "bar"), "5,3 bar");
  assert.notEqual(lecturaDePunto(false, undefined), lecturaDePunto(true, null));
});

test("la frase de Gemini sigue al proveedor de los ensayos, no al de la ronda", () => {
  assert.equal(leeGemini({ provider: "replay", trial_provider: "gemini" }), true);
  assert.equal(leeGemini({ provider: "replay", trial_provider: "ollama" }), false);
  assert.equal(leeGemini({ provider: "gemini" }), true);
  assert.equal(leeGemini({ provider: "replay" }), false);
  assert.equal(leeGemini({}), false);
});

test("una foto sin crédito conocido no se pinta ni se dice generada", () => {
  assert.equal(origenDeFoto(undefined), "sin-credito");
  assert.equal(origenDeFoto({ licencia: "CC BY 2.0" }), "archivo");
  assert.equal(origenDeFoto({ licencia: "MIT" }), "generada");
});

test("«No legible» solo si el inspector terminó; si falló o la foto caducó, otro texto", () => {
  const legible = { quality: "uncertain", status_reason: "no_legible" };
  assert.equal(lecturaCorta(null, undefined, legible), "No legible");
  assert.equal(lecturaCorta(null), "No legible");
  assert.equal(lecturaCorta(null, undefined, { quality: "error", status_reason: "error_inspeccion" }), "Fallo al leer");
  assert.equal(lecturaCorta(null, undefined, { quality: "stale", status_reason: "captura_caducada" }), "Foto caducada");
  assert.equal(lecturaDePunto(true, null, undefined, { quality: "error", status_reason: "error_inspeccion" }), "Fallo al leer");
  assert.equal(lecturaDePunto(true, 5.3, "bar", { quality: "good" }), "5,3 bar");
});
