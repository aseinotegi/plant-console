import { useEffect, useState } from "react";
import { getEscenario } from "../api/client";
import type { Escenario } from "../lib/ciclo";

/** El escenario del simulador (fase del ciclo y perfil de presión), una vez por segundo. */
export function useEscenario(): Escenario | null {
  const [s, setS] = useState<Escenario | null>(null);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const e = await getEscenario();
        if (alive) setS(e);
      } catch {
        /* the simulator may be restarting */
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return s;
}
