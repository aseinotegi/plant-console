import { useEffect, useState } from "react";
import { ArchitecturePage } from "../arquitectura";
import { HistoryPage } from "../historico";
import { HomePage } from "../historia";
import { MqttPage } from "../mqtt";
import { PlcPage } from "../plc";
import { RobotPage } from "../planta";
import { RulesPage } from "../reglas";
import { SecurityPage } from "../seguridad";
import { UnsPage } from "../uns";
import { VisionPage } from "../vision";
import { useLive } from "../compartido/vivo";
import { BandaEstado } from "./BandaEstado";
import { Cabecera } from "./Cabecera";
import { TabsMovil } from "./TabsMovil";
import { Tour, useTour } from "./Tour";
import { VueltaALaWeb } from "./VueltaALaWeb";

const PAGINAS: Record<string, () => JSX.Element | null> = {
  "": HomePage,
  planta: RobotPage,
  vision: VisionPage,
  reglas: RulesPage,
  plc: PlcPage,
  uns: UnsPage,
  mqtt: MqttPage,
  historico: HistoryPage,
  arquitectura: ArchitecturePage,
};

// Fuera del menú, alcanzable en #/ciber (no en el escaparate).
const OCULTAS: Record<string, () => JSX.Element | null> = { ciber: SecurityPage };

function useRuta(): string {
  const leer = () => location.hash.replace(/^#\/?/, "");
  const [ruta, setRuta] = useState(leer);
  useEffect(() => {
    const on = () => setRuta(leer());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return ruta;
}

export function App() {
  const ruta = useRuta();
  const live = useLive();
  const tour = useTour();
  const alcanzables = live.showroom ? PAGINAS : { ...PAGINAS, ...OCULTAS };
  const actual = ruta in alcanzables ? ruta : "";
  const Pagina = alcanzables[actual];
  return (
    <>
      <Cabecera actual={actual} onAyuda={tour.start} />
      <BandaEstado />
      <main className="pagina">
        <VueltaALaWeb actual={actual} />
        <Pagina />
      </main>
      <TabsMovil actual={actual} />
      <Tour {...tour} />
    </>
  );
}
