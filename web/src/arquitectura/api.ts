import { leer } from "../compartido/http";
import type { Service } from "./tipos";

export const getServicios = async () => (await leer<{ servicios: Service[] }>("/api/servicios")).servicios;
