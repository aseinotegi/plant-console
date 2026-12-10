// Las marcas de estado: cada una con su forma, además de su color, para que se distingan en
// gris y por quien no percibe el rojo. Lo normal no lleva marca (o un aro gris en las listas).

export type TipoMarca = "alarma" | "aviso" | "caducada" | "sindato" | "ok" | "normal";

const ETIQUETA: Record<TipoMarca, string> = {
  alarma: "Alarma",
  aviso: "Aviso",
  caducada: "Lectura caducada",
  sindato: "Sin dato",
  ok: "Hecho",
  normal: "Normal",
};

export function Marca({ tipo, grande = false }: { tipo: TipoMarca; grande?: boolean }) {
  return (
    <svg className={`marca m-${tipo} ${grande ? "g" : ""}`} viewBox="0 0 18 18" role="img" aria-label={ETIQUETA[tipo]}>
      {tipo === "alarma" && (
        <>
          <rect className="f" x="1.5" y="1.5" width="15" height="15" rx="2" />
          <path className="t" d="M8 4.2h2l-.35 6.2h-1.3zM9 11.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z" />
        </>
      )}
      {tipo === "aviso" && (
        <>
          <path className="f" d="M9 1.2 17.3 16H.7z" />
          <path className="t" d="M8.1 6.3h1.8l-.3 5h-1.2zM9 12.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" />
        </>
      )}
      {tipo === "caducada" && (
        <>
          <circle className="f" cx="9" cy="9" r="7" />
          <path className="t" d="M9 5v4.3l2.8 1.7" />
        </>
      )}
      {tipo === "sindato" && (
        <>
          <path className="f" d="M9 1.6 16.4 9 9 16.4 1.6 9z" />
          <path className="t" d="M8.2 10.4c0-1.9 1.9-1.9 1.9-3.2 0-.6-.5-1-1.1-1s-1.1.4-1.2 1L6.6 7c.2-1.2 1.2-2 2.5-2s2.4.9 2.4 2.1c0 1.9-1.9 2-1.9 3.3zM9 11.3a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z" />
        </>
      )}
      {tipo === "ok" && <path className="t" d="M3.5 9.5 7.3 13 14.5 5" />}
      {tipo === "normal" && <circle className="f" cx="9" cy="9" r="5.5" />}
    </svg>
  );
}
