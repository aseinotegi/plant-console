import { leer } from "../compartido/http";
import type { Plant } from "../compartido/tipos";

export const getPlanta = () => leer<Plant>("/api/planta");
