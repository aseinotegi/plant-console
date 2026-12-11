// La vista previa del enlace (Open Graph y Twitter) vive en index.html: se comprueba sobre el
// HTML que sale de `vite build`, que es el que ven LinkedIn, WhatsApp o X.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const WEB = new URL("../../", import.meta.url).pathname;
const carpetas: string[] = [];
after(() => carpetas.forEach((c) => rmSync(c, { recursive: true, force: true })));

function construir(publicUrl?: string): string {
  return lanzar(publicUrl).salida;
}
function lanzar(publicUrl?: string): { salida: string; error?: string } {
  const salida = mkdtempSync(join(tmpdir(), "vista-previa-"));
  carpetas.push(salida);
  const env = { ...process.env };
  delete env.PUBLIC_URL;
  if (publicUrl) env.PUBLIC_URL = publicUrl;
  try {
    execFileSync(join(WEB, "node_modules/.bin/vite"), ["build", "--outDir", salida, "--emptyOutDir"], { cwd: WEB, env, stdio: "pipe" });
    return { salida };
  } catch (e) {
    return { salida, error: String((e as { stderr?: Buffer }).stderr ?? e) };
  }
}
const meta = (html: string, clave: string, nombre: string): string | undefined =>
  new RegExp(`<meta\\s+${clave}="${nombre}"\\s+content="([^"]*)"`, "s").exec(html)?.[1];

test("el HTML construido lleva las etiquetas de vista previa con URLs absolutas", () => {
  const salida = construir();
  const html = readFileSync(join(salida, "index.html"), "utf8");
  assert.match(html, /<title>Sobrepresión en la línea 104, paso a paso/);
  assert.equal(meta(html, "property", "og:type"), "website");
  assert.ok(meta(html, "property", "og:title"));
  assert.ok((meta(html, "property", "og:description") ?? "").length > 40);
  assert.equal(meta(html, "property", "og:url"), "https://demo.andersein.com/");
  assert.equal(meta(html, "property", "og:image"), "https://demo.andersein.com/vista-previa-grafana.png");
  assert.equal(meta(html, "property", "og:image:width"), "1200");
  assert.equal(meta(html, "property", "og:image:height"), "627");
  assert.equal(meta(html, "name", "twitter:card"), "summary_large_image");
  assert.equal(meta(html, "name", "twitter:image"), "https://demo.andersein.com/vista-previa-grafana.png");
  assert.ok(meta(html, "name", "description"));
  assert.ok(!html.includes("%PUBLIC_URL%"), "no debe quedar ningún marcador sin sustituir");
  assert.ok(existsSync(join(salida, "vista-previa-grafana.png")), "la imagen se sirve desde la raíz");
});

test("PUBLIC_URL cambia la dirección base, también con barra final", () => {
  const html = readFileSync(join(construir("https://otra.example.org/"), "index.html"), "utf8");
  assert.equal(meta(html, "property", "og:image"), "https://otra.example.org/vista-previa-grafana.png");
  assert.equal(meta(html, "property", "og:url"), "https://otra.example.org/");
});

test("los textos de la vista previa no usan «IA» ni superlativos", () => {
  const html = readFileSync(join(WEB, "index.html"), "utf8");
  const textos = [...html.matchAll(/content="([^"]*)"/g)].map((m) => m[1]).join(" ");
  assert.doesNotMatch(textos, /\bIA\b|inteligencia artificial|\b\w+ísim[oa]s?\b/i);
});

test("los textos de la vista previa dicen «computer vision»", () => {
  const html = readFileSync(join(WEB, "index.html"), "utf8");
  assert.match(html, /computer vision/);
  assert.doesNotMatch(html, /visión por computador/);
});

test("PUBLIC_URL con comillas, etiquetas, esquema ajeno o no válida hace fallar el build", () => {
  for (const malo of ['https://x.example"><script>alert(1)</script>', "javascript:alert(1)", "https://x.example/<b>", "ftp://x.example", "no es una url"]) {
    const { salida, error } = lanzar(malo);
    assert.ok(error, `debía fallar con ${malo}`);
    assert.match(error, /PUBLIC_URL/);
    assert.ok(!existsSync(join(salida, "index.html")), `no debe generar HTML con ${malo}`);
  }
});

test("PUBLIC_URL se inserta literal, sin interpretar $& ni $'", () => {
  const html = readFileSync(join(construir("https://x.example/$&/$'"), "index.html"), "utf8");
  assert.equal(meta(html, "property", "og:image"), "https://x.example/$&/$'/vista-previa-grafana.png");
});
