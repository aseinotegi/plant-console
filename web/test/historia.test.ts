import assert from "node:assert/strict";
import { test } from "node:test";
import { derivarHistoria, ultimoEpisodio, type Entrada } from "../src/lib/historia.ts";

// Una sobrepresión como la de la demo, con el reloj en segundos desde el inicio del ciclo.
//   t=100  el PLC pasa de 6 bar          t=146  la foto lee 8,0 y salta la regla
//   t=159  la válvula, cerrada            t=166  la regla se rearma (5,4 bar)
const subida: [number, number][] = [
  [80, 4.2], [90, 4.7], [100, 6.1], [110, 6.4], [120, 7.2], [130, 8.0], [140, 8.0], [146, 8.01], [150, 8.02], [160, 7.9], [165, 5.9], [166, 5.4], [176, 4.4],
];
const base: Entrada = {
  ahora: 1000,
  alarma: 6,
  rearme: 5.5,
  plc: [],
  fotos: [[60, 5.3]],
  regla: [],
  mision: [],
  valvula: [],
  condiciones: 2,
};
const con = (parcial: Partial<Entrada>): Entrada => ({ ...base, ...parcial });

test("sin ningún episodio de presión alta no hay historia que contar", () => {
  assert.equal(derivarHistoria(con({ plc: [[0, 4.2], [10, 4.3], [20, 4.2]] })), undefined);
});

test("el episodio va de pasar el límite a bajar del rearme, no del rearme", () => {
  const ep = ultimoEpisodio([[0, 5.8], [10, 6.5], [20, 5.9], [30, 8], [40, 5.4], [50, 4]], 6, 5.5);
  assert.equal(ep?.inicio, 10);
  assert.equal(ep?.fin, 40);
  assert.equal(ep?.maximo, 8);
});

test("en curso: subió la presión y aún no hay foto: paso 2 en curso, el resto pendiente", () => {
  const h = derivarHistoria(con({ ahora: 120, plc: subida.slice(0, 5) }))!;
  assert.equal(h.enCurso, true);
  assert.equal(h.actual, 2);
  assert.deepEqual(h.pasos.map((p) => p.estado), ["hecho", "encurso", "pendiente", "pendiente", "pendiente"]);
  assert.equal(h.pasos[0].t, 100);
  assert.equal(h.pasos[0].frase, "Lleva 20 s por encima de 6,0 bar.");
});

test("a mitad de camino: el robot va, la barra avanza y el paso 4 está en curso", () => {
  const h = derivarHistoria(
    con({
      ahora: 150,
      plc: subida.slice(0, 8),
      fotos: [[60, 5.3], [146, 8.0]],
      regla: [{ t: 146.01, estado: "activa" }],
      mision: [{ t: 146.2, estado: "en-camino" }],
      robot: { distanciaM: 4, salidaM: 10 },
    }),
  )!;
  assert.equal(h.actual, 4);
  assert.deepEqual(h.pasos.map((p) => p.estado), ["hecho", "hecho", "hecho", "encurso", "pendiente"]);
  assert.equal(h.pasos[1].dato, "8,0 ≈ 8,01");
  assert.equal(h.pasos[1].frase, "La foto del PI-104 marca 8,0 bar. El PLC, 8,01.");
  assert.equal(h.pasos[2].dato, "2 de 2");
  assert.equal(h.pasos[3].dato, "En camino");
  assert.equal(h.pasos[3].rotulo, "a 4 m");
  assert.equal(h.pasos[3].avance, 0.6);
});

test("la foto de un ciclo anterior no cuenta: solo las lecturas desde que subió la presión", () => {
  const h = derivarHistoria(con({ ahora: 120, plc: subida.slice(0, 5), fotos: [[30, 8.0], [60, 5.3]] }))!;
  assert.equal(h.pasos[1].t, undefined);
  assert.equal(h.pasos[1].estado, "encurso");
});

test("terminado: los cinco pasos siguen ahí, con sus horas, en pasado", () => {
  const h = derivarHistoria(
    con({
      ahora: 400,
      plc: subida,
      fotos: [[60, 5.3], [146, 8.0]],
      regla: [{ t: 146.01, estado: "activa" }, { t: 166, estado: "normal" }],
      mision: [{ t: 146.2, estado: "en-camino" }, { t: 159, estado: "completada" }],
      valvula: [{ t: 159, estado: "cerrada" }],
    }),
  )!;
  assert.equal(h.enCurso, false);
  assert.equal(h.actual, undefined);
  assert.ok(h.pasos.every((p) => p.estado === "hecho"));
  assert.deepEqual(h.pasos.map((p) => p.t), [100, 146, 146.01, 159, 166]);
  assert.equal(h.pasos[0].dato, "8,02 bar");
  assert.equal(h.pasos[0].rotulo, "máximo");
  assert.equal(h.pasos[0].frase, "Tardó 30 s en pasar de 6 a 8 bar.");
  assert.equal(h.pasos[1].frase, "La foto del PI-104 marcaba 8,0 bar. El PLC, 8,01.");
  assert.equal(h.pasos[3].dato, "Cerrada");
  assert.equal(h.pasos[3].rotulo, "en 13 s");
  assert.equal(h.pasos[4].dato, "5,4 bar");
  assert.equal(h.pasos[4].rotulo, "en 7 s");
  assert.equal(h.pasos[4].frase, "La alarma se rearmó a 5,5 bar.");
  assert.equal(h.fin, 166);
});

test("con los datos a medias no se inventa la hora: falta la foto pero el resto sí pasó", () => {
  const h = derivarHistoria(
    con({
      ahora: 400,
      plc: subida,
      fotos: [],
      regla: [{ t: 146.01, estado: "activa" }, { t: 166, estado: "normal" }],
      valvula: [{ t: 159, estado: "cerrada" }],
    }),
  )!;
  assert.equal(h.pasos[1].t, undefined);
  assert.equal(h.pasos[1].estado, "hecho");
  assert.equal(h.pasos[3].t, 159);
});

test("si hay varios ciclos en la serie se cuenta el último", () => {
  const dos: [number, number][] = [[0, 4], [10, 7], [20, 8], [30, 5], [40, 4], [200, 4.2], [210, 6.5], [220, 7]];
  const h = derivarHistoria(con({ ahora: 225, plc: dos }))!;
  assert.equal(h.inicio, 210);
  assert.equal(h.enCurso, true);
});
