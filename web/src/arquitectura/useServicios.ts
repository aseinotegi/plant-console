import { useEffect, useState } from "react";
import { getServicios } from "../compartido/api";
import type { Service } from "../compartido/tipos";

/** El estado de los contenedores de la demo, cada 4 segundos. */
export function useServices(): Service[] {
  const [s, setS] = useState<Service[]>([]);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const servicios = await getServicios();
        if (alive) setS(servicios);
      } catch {
        /* next tick */
      }
    };
    tick();
    const id = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return s;
}
