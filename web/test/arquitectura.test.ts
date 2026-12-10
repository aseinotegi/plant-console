// La web está separada del servidor: las llamadas HTTP y el websocket viven en src/api,
// la lógica pura en src/lib (sin React) y los colores en los estilos, no en los componentes.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

const SRC = new URL("../src", import.meta.url).pathname;

function ficheros(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? ficheros(join(dir, d.name)) : [join(dir, d.name)]));
}
const todos = ficheros(SRC);
const codigo = todos.filter((f) => /\.tsx?$/.test(f));
const rel = (f: string) => relative(SRC, f);

test("ninguna página ni componente llama a fetch ni abre un websocket: solo src/api", () => {
  const fuera = codigo.filter((f) => !rel(f).startsWith("api/") && /\bfetch\(|new WebSocket\(/.test(readFileSync(f, "utf8")));
  assert.deepEqual(fuera.map(rel), []);
});

test("src/lib es lógica pura: no importa React ni nada del resto de la web", () => {
  for (const f of codigo.filter((f) => rel(f).startsWith("lib/"))) {
    const imports = [...readFileSync(f, "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    for (const i of imports) assert.ok(i.startsWith("./") && i.endsWith(".ts"), `${rel(f)} importa ${i}`);
  }
});

test("ningún color suelto en los componentes", () => {
  const sueltos = codigo.filter((f) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(readFileSync(f, "utf8").replace(/\/\/.*$/gm, "")));
  assert.deepEqual(sueltos.map(rel), []);
});
