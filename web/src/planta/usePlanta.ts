import { useEffect, useState } from "react";
import { getPlanta } from "../compartido/api";
import type { Plant } from "../compartido/tipos";

let cached: Promise<Plant> | null = null;

/** The plant map, from the robot: the same file it walks (config/planta.yaml). */
export function usePlant(): Plant | null {
  const [plant, setPlant] = useState<Plant | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      cached ??= getPlanta();
      cached.then(
        (p) => alive && setPlant(p),
        () => {
          cached = null;
          if (alive) setTimeout(load, 3000); // the robot may still be starting
        },
      );
    };
    load();
    return () => {
      alive = false;
    };
  }, []);
  return plant;
}
