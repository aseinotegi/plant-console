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
      <a className="marca-as" href="https://andersein.com" aria-label="Ander Sein, volver a la web" title="Volver a andersein.com">
        <i className="burb" aria-hidden="true">
          AS
        </i>
        <span>Ander Sein</span>
      </a>
      <a className="planta-id" href="#/" aria-label="Historia, la portada" title="Historia">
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
