import { useState } from "react";
import { RUTAS } from "./rutas";

const ICONOS: Record<string, string> = {
  "": "M4 6h16M4 12h10M4 18h13",
  planta: "M3 20V10l6 3V10l6 3V5h4v15z",
  vision: "M4 8h3l1.5-2h7L17 8h3v11H4z",
  reglas: "M6 4v16M6 8h7a4 4 0 0 1 4 4v1M14 10l3 3 3-3",
};

/** La barra de cinco pestañas del móvil. «Más» abre las páginas de «por dentro». */
export function TabsMovil({ actual }: { actual: string }) {
  const [abierto, setAbierto] = useState(false);
  const dentro = RUTAS.filter((r) => r.grupo === "dentro");
  const enDentro = dentro.some((r) => r.path === actual);
  return (
    <>
      {abierto && (
        <div className="mas-hoja" role="dialog" aria-label="Por dentro">
          <p className="meta">Por dentro</p>
          {dentro.map((r) => (
            <a key={r.path} href={`#/${r.path}`} onClick={() => setAbierto(false)} aria-current={r.path === actual ? "page" : undefined}>
              {r.etiqueta}
            </a>
          ))}
        </div>
      )}
      <nav className="tabs-movil" aria-label="Secciones">
        {RUTAS.filter((r) => r.grupo === "historia").map((r) => (
          <a key={r.path} href={`#/${r.path}`} onClick={() => setAbierto(false)} aria-current={r.path === actual ? "page" : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONOS[r.path]} />
              {r.path === "vision" && <circle cx="12" cy="13" r="3.2" />}
              {r.path === "" && <circle cx="18" cy="12" r="1.5" />}
            </svg>
            <span>{r.etiqueta}</span>
          </a>
        ))}
        <button onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-current={enDentro ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="5" cy="12" r="1.3" />
            <circle cx="12" cy="12" r="1.3" />
            <circle cx="19" cy="12" r="1.3" />
          </svg>
          <span>Más</span>
        </button>
      </nav>
    </>
  );
}
