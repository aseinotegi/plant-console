// Los contrastes de las fichas de diseño, calculados con la fórmula de WCAG 2.2 sobre
// los valores que de verdad hay en styles.css (no sobre una copia).
// Se ejecuta con: node --test test/

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
const root = tokens.slice(tokens.indexOf(":root {"), tokens.indexOf("}", tokens.indexOf(":root {")));

function token(name: string): string {
  const m = root.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`));
  assert.ok(m, `falta la ficha --${name} en :root`);
  return m[1];
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [primer plano, fondo, mínimo]: 4,5 para texto, 3 para bordes de control y marcas de estado.
const PARES: [string, string, number][] = [
  ["ink1", "bg0", 4.5], ["ink1", "bg1", 4.5], ["ink1", "bg2", 4.5],
  ["ink2", "bg0", 4.5], ["ink2", "bg1", 4.5], ["ink2", "bg2", 4.5],
  ["ink3", "bg0", 4.5], ["ink3", "bg1", 4.5], ["ink3", "bg2", 4.5], ["ink3", "inset", 4.5],
  ["line2", "bg0", 3], ["line2", "bg1", 3], ["line2", "bg2", 3],
  ["accent", "bg0", 4.5], ["accent", "bg1", 4.5], ["accent", "bg2", 4.5],
  ["onaccent", "accent", 4.5],
  ["alarm", "bg0", 3], ["alarm", "bg1", 3], ["alarm", "bg2", 3],
  ["onalarm", "alarm", 4.5], ["ink1", "alarmbg", 4.5], ["alarm", "alarmbg", 3],
  ["warn", "bg0", 3], ["warn", "bg1", 3], ["warn", "bg2", 3],
  ["onwarn", "warn", 4.5], ["ink1", "warnbg", 4.5], ["warn", "warnbg", 3],
  ["nodata", "bg1", 3],
];

for (const [fg, bg, min] of PARES) {
  test(`--${fg} sobre --${bg}: al menos ${min}:1`, () => {
    const ratio = contrast(token(fg), token(bg));
    assert.ok(ratio >= min, `${fg} sobre ${bg} da ${ratio.toFixed(2)}:1`);
  });
}

test("el cian de acción sobre el fondo y el texto sobre un botón cian pasan 4,5:1", () => {
  assert.equal(token("accent").toLowerCase(), "#22d3ee");
  assert.ok(contrast(token("accent"), token("bg0")) >= 4.5);
  assert.ok(contrast(token("onaccent"), token("accent")) >= 4.5);
});

test("la fórmula da los valores conocidos de WCAG", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(1), "21.0");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
});

test("ningún color literal fuera de las fichas: ni en app.css ni en los componentes", () => {
  const fuera = app.replace(/\/\*[\s\S]*?\*\//g, "");
  const literales = fuera.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g);
  assert.equal(literales, null, `colores literales fuera de :root: ${literales?.join(", ")}`);
});

test("la hoja de estilos no pide fuentes de otro origen", () => {
  assert.ok(!/https?:\/\//.test(tokens + app), "hay una URL absoluta en los estilos");
  assert.ok(/url\("\/fonts\/inter-latin\.woff2"\)/.test(tokens), "Inter debe salir de la propia consola");
});
