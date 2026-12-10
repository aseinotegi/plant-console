// La web está organizada por lo que cuenta la demo (historia, planta, vision, reglas…) y
// separada del servidor. Estas pruebas vigilan las reglas de esa organización.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, normalize, relative } from "node:path";
import { test } from "node:test";

const SRC = new URL("..", import.meta.url).pathname;

function ficheros(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? ficheros(join(dir, d.name)) : [join(dir, d.name)]));
}
const codigo = ficheros(SRC).filter((f) => /\.tsx?$/.test(f));
const produccion = codigo.filter((f) => !f.endsWith(".test.ts"));
const rel = (f: string) => relative(SRC, f);
const dominio = (f: string) => rel(f).split("/")[0];
const leer = (f: string) => readFileSync(f, "utf8");
const importsDe = (f: string) => [...leer(f).matchAll(/^(?:import|export)\b[^;]*?from "(\.[^"]*)"/gms)].map((m) => m[1]);

test("solo http.ts y los api.ts llaman a fetch o abren un websocket", () => {
  const fuera = produccion.filter((f) => !["api.ts", "http.ts"].includes(basename(f)) && /\bfetch\(|new WebSocket\(/.test(leer(f)));
  assert.deepEqual(fuera.map(rel), []);
});

test("la lógica pura (lo que prueban los tests) no importa React ni componentes", () => {
  const vistos = new Set<string>();
  const pendientes = codigo.filter((f) => f.endsWith(".test.ts")).flatMap((t) => importsDe(t).map((i) => normalize(join(dirname(t), i))));
  while (pendientes.length) {
    const f = pendientes.pop()!;
    if (vistos.has(f) || !/\.ts$/.test(f)) continue;
    vistos.add(f);
    const fuente = leer(f);
    assert.ok(!/from "react/.test(fuente), `${rel(f)} importa React`);
    for (const i of importsDe(f)) {
      assert.ok(!/\.tsx?$/.test(i) || i.endsWith(".ts"), `${rel(f)} importa un componente: ${i}`);
      pendientes.push(normalize(join(dirname(f), i)));
    }
  }
  assert.ok(vistos.size >= 4, "las pruebas deben cubrir al menos el formato, la edad, los pasos y el ciclo");
});

test("un dominio no importa las tripas de otro: solo su index o compartido", () => {
  const malos: string[] = [];
  for (const f of produccion) {
    const yo = dominio(f);
    for (const i of importsDe(f)) {
      const destino = normalize(join(dirname(f), i));
      const otro = relative(SRC, destino).split("/");
      if (otro[0] === yo || otro[0] === "..") continue;
      if (otro[0] === "compartido") {
        continue;
      }
      if (yo === "compartido") malos.push(`${rel(f)} (compartido no depende de ${otro[0]})`);
      else if (otro.length > 1 && otro[1] !== "index") malos.push(`${rel(f)} importa ${i}`);
    }
  }
  assert.deepEqual(malos, []);
});

test("compartido no depende de ningún dominio y los dominios no se importan en círculo", () => {
  const dep = new Map<string, Set<string>>();
  for (const f of produccion) {
    const yo = dominio(f);
    for (const i of importsDe(f)) {
      const otro = relative(SRC, normalize(join(dirname(f), i))).split("/")[0];
      if (otro !== yo && otro !== "compartido" && yo !== "app") dep.set(yo, (dep.get(yo) ?? new Set()).add(otro));
    }
  }
  for (const [a, destinos] of dep) for (const b of destinos) assert.ok(!dep.get(b)?.has(a), `${a} y ${b} se importan entre sí`);
});

test("ningún color suelto en los componentes: salen de las fichas de estilo", () => {
  const sueltos = produccion.filter((f) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(leer(f).replace(/\/\/.*$/gm, "")));
  assert.deepEqual(sueltos.map(rel), []);
});
