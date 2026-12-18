import { vueltaALaWeb } from "./rutas";

/** Encima de cada página: el enlace a la parada de andersein.com que cuenta eso mismo. */
export function VueltaALaWeb({ actual }: { actual: string }) {
  const { href, texto } = vueltaALaWeb(actual);
  return (
    <a className="vuelta" href={href}>
      <b>← andersein.com</b>
      <span>{texto}</span>
    </a>
  );
}
