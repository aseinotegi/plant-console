import test from "node:test";

// TEMPORAL (#14): prueba rota para demostrar que el job web se pone en rojo.
test("rota a propósito", () => {
  throw new Error("rota a propósito");
});
