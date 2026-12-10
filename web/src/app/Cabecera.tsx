import { useConexion } from "../compartido/useLectura";
import { RUTAS, type Ruta } from "./rutas";

function Conexion() {
  const c = useConexion();
  if (c.tipo === "enlinea") return (
    <span className="conexion">
      <i />
      En directo
    </span>
  );
  return (
    <span className="conexion cortada">
      <i />
      {c.tipo === "reconectando" ? "Reconectando" : "Sin conexión"}
    </span>
  );
}

export function Cabecera({ actual, onAyuda }: { actual: string; onAyuda: () => void }) {
  const enlace = (r: Ruta) => (
    <a key={r.path} href={`#/${r.path}`} className={r.grupo === "dentro" ? "dentro" : ""} aria-current={r.path === actual ? "page" : undefined}>
      {r.etiqueta}
    </a>
  );
  return (
    <header className="sup">
      <a className="planta-id" href="#/" aria-label="Historia, la portada" title="Historia">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 12h4M17 12h4" />
          <path d="M7 7v10l5-5zM17 7v10l-5-5z" />
          <path d="M12 12V5M9.5 5h5" />
        </svg>
        Planta 1 <span>· Línea 104</span>
      </a>
      <nav className="nav" aria-label="Secciones" data-tour="pestanas">
        {RUTAS.filter((r) => r.grupo === "historia").map(enlace)}
        <i className="sep" />
        <span className="grupo">Por dentro</span>
        {RUTAS.filter((r) => r.grupo === "dentro").map(enlace)}
      </nav>
      <div className="sup-der">
        <span className="sim" title="La planta, el PLC y el robot son simulados">
          Planta simulada
        </span>
        <Conexion />
        <button className="ayuda" data-tour="ayuda" onClick={onAyuda} aria-label="Recorrido por la consola" title="Recorrido por la consola">
          ?
        </button>
      </div>
    </header>
  );
}
