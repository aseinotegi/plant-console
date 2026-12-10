// La web está organizada por lo que cuenta la demo (historia, planta, vision, reglas…) y
// separada del servidor. Estas pruebas vigilan las reglas de esa organización.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
/** El fichero al que apunta una importación, con o sin extensión: x.ts, x, x.tsx o x/index. */
function resolver(desde: string, especificador: string): string | null {
  const base = normalize(join(dirname(desde), especificador));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (/\.tsx?$/.test(c) && existsSync(c)) return c;
  }
  return null;
}
const importsDe = (f: string) => [...leer(f).matchAll(/^(?:import|export)\b[^;]*?from "(\.[^"]*)"/gms)].map((m) => m[1]);

test("solo http.ts y los api.ts llaman a fetch o abren un websocket", () => {
  const fuera = produccion.filter((f) => !["api.ts", "http.ts"].includes(basename(f)) && /\bfetch\(|new WebSocket\(/.test(leer(f)));
  assert.deepEqual(fuera.map(rel), []);
});

test("la lógica pura (lo que prueban los tests) no importa React ni componentes, con o sin extensión", () => {
  const vistos = new Set<string>();
  const pendientes = codigo
    .filter((f) => f.endsWith(".test.ts"))
    .flatMap((t) => importsDe(t).map((i) => resolver(t, i)))
    .filter((f): f is string => f !== null);
  while (pendientes.length) {
    const f = pendientes.pop()!;
    if (vistos.has(f)) continue;
    vistos.add(f);
    assert.ok(f.endsWith(".ts"), `una prueba de lógica pura llega a un componente: ${rel(f)}`);
    assert.ok(!/from "react/.test(leer(f)), `${rel(f)} importa React`);
    for (const i of importsDe(f)) {
      const destino = resolver(f, i);
      if (destino) pendientes.push(destino);
    }
  }
  assert.ok(vistos.size >= 4, "las pruebas deben cubrir al menos el formato, la edad, los pasos y el ciclo");
});

test("el resolutor de importaciones entiende x, x.ts y x.tsx", () => {
  assert.equal(resolver(join(SRC, "historia/HomePage.tsx"), "../compartido/numeros"), join(SRC, "compartido/numeros.ts"));
  assert.equal(resolver(join(SRC, "historia/HomePage.tsx"), "../compartido/numeros.ts"), join(SRC, "compartido/numeros.ts"));
  assert.equal(resolver(join(SRC, "historia/HomePage.tsx"), "../compartido/Marca"), join(SRC, "compartido/Marca.tsx"));
  assert.equal(resolver(join(SRC, "app/App.tsx"), "../historia"), join(SRC, "historia/index.ts"));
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

test("no hay pie de página y los créditos de las fotos siguen junto a ellas", () => {
  assert.equal(existsSync(join(SRC, "app/Pie.tsx")), false);
  assert.ok(!produccion.some((f) => /<footer\b/.test(leer(f))), "ninguna página lleva <footer>");
  assert.ok(!leer(join(SRC, "compartido/estilos/base.css")).includes(".pie"), "sin CSS del pie");
  assert.match(leer(join(SRC, "app/Cabecera.tsx")), /Planta simulada/);
  // Cada vista que pinta una foto de archivo muestra autor y licencia al lado.
  for (const f of ["vision/Photo.tsx", "vision/VisionPage.tsx"]) {
    const t = leer(join(SRC, f));
    assert.match(t, /\.autor\b/, `${f} muestra el autor`);
    assert.match(t, /\.licencia\b/, `${f} muestra la licencia`);
  }
  // Cualquier sitio que pida una foto del catálogo (<img>, backgroundImage…) es de Photo, de
  // VisionPage (la grande y las miniaturas) o de TuFoto (la del visitante), y lleva su crédito.
  const pidenFoto = produccion.filter((f) => /\/api\/fotos\//.test(leer(f))).map(rel).sort();
  assert.deepEqual(pidenFoto, ["compartido/vivo.ts", "vision/VisionPage.tsx"]); // vivo.ts solo guarda las URL
  const mini = leer(join(SRC, "vision/VisionPage.tsx")).match(/<button key=\{f\} className="caso"[\s\S]*?<\/button>/)?.[0] ?? "";
  assert.match(mini, /api\/fotos\//, "las miniaturas están en el botón .caso");
  assert.match(mini, /\{c\.autor\}/, "cada miniatura lleva su autor");
  assert.match(mini, /\{c\.licencia\}/, "cada miniatura lleva su licencia");
  const css = leer(join(SRC, "compartido/estilos/base.css"));
  const regla = css.match(/\.caso \.credito-mini\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(regla, "hay regla para el crédito de la miniatura");
  assert.doesNotMatch(regla, /ellipsis|nowrap|overflow:\s*hidden/, "el crédito de la miniatura no se recorta");
  // Toda foto de archivo sale de Photo o de VisionPage.
  const conFoto = produccion.filter((f) => /<Photo\b|<InspectionImage\b/.test(leer(f))).map(rel).sort();
  assert.deepEqual(conFoto, ["historia/HomePage.tsx", "planta/RobotPage.tsx", "vision/TuFoto.tsx", "vision/VisionPage.tsx"]);
});
