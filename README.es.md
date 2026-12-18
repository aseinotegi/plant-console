# Consola de planta

[![CI](https://github.com/aseinotegi/plant-console/actions/workflows/ci.yml/badge.svg)](https://github.com/aseinotegi/plant-console/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%20%7C%203.12%20%7C%203.13-blue)
![React](https://img.shields.io/badge/react-18%20%2B%20TypeScript-22d3ee)
![Licencia](https://img.shields.io/badge/licencia-MIT-green)

[English](README.md) · **Español**

La HMI de [industrial-uns-demo](https://github.com/aseinotegi/industrial-uns-demo): una consola web que muestra una planta **solo a través de su Unified Namespace**. Un robot de inspección recorre la planta sobre un plano 2D, se para a fotografiar manómetros y extintores y va a cerrar una válvula cuando las reglas se lo piden. Alrededor: las señales del PLC, lo que ha leído el modelo de visión en cada foto, un constructor de reglas, el namespace entero, el MQTT en directo, el histórico y la arquitectura.

![El robot de camino a cerrar la XV-104 después de que visión y PLC confirmen la sobrepresión](docs/robot.png)

Funciona como parte de la demo. Desde la carpeta de la demo:

```bash
docker compose up --build      # y abre http://localhost:8000
```

## Páginas

| Página | Qué enseña |
|---|---|
| **Planta** (inicio) | La planta dibujada desde el plano del propio robot: edificios, pasillos, tuberías con flujo, nivel del depósito, bomba en marcha y cada instrumento con su valor en vivo. El robot donde dice estar, con su rastro, su batería y lo que está mirando su cámara. Pulsando un equipo se ve su detalle y su última foto |
| **PLC** | Las nueve señales del DB1 con su tema del UNS, cómo genera el escenario las señales y tendencias de presión (PLC como línea, visión como puntos), caudal, nivel y corriente del motor |
| **Visión** | La visión por dentro, punto a punto: la foto, el prompt y el esquema JSON exactos que recibe el modelo (los publica el propio inspector), su respuesta en bruto, las comprobaciones que deciden la calidad y el mensaje que llega al UNS. Y analítica contra el valor real de cada foto: acierto, error medio, confianza y latencia por punto |
| **Reglas** | Reglas como frases, montadas con las variables del UNS: *si* esto y esto, alarma (y una orden de la lista blanca del motor), *se rearma cuando* aquello. El motor valida y contesta |
| **UNS** | El namespace como taxonomía plegable (planta › área › equipo › señal › detalle), con valor, calidad y antigüedad; cualquier mensaje completo |
| **MQTT en vivo** | Cada mensaje según llega al broker, con filtros, y las estadísticas del propio broker (`$SYS`) |
| **Histórico** | Grafana, dentro de la consola, leyendo TimescaleDB con un usuario de solo lectura |
| **Arquitectura** | Cada contenedor con su estado, IP, puertos y redes, comprobado desde las redes de la propia consola (sin socket de Docker): lo que no puede resolver está en una red en la que ella no está |

| | |
|---|---|
| ![Visión](docs/vision.png) | ![PLC](docs/plc.png) |
| ![UNS](docs/uns.png) | ![Reglas](docs/reglas.png) |

## Cómo funciona

- **El UNS es la única fuente.** El backend se suscribe a `planta1/#` y al `$SYS` del broker, y guarda el último mensaje de cada tema, 15 minutos de tendencia de los numéricos y un registro de eventos. El navegador lo recibe todo al conectarse y luego cada mensaje nuevo, por un único WebSocket, y pinta como mucho una vez por fotograma.
- **Solo puede leer.** Su usuario MQTT es de solo lectura, más dos peticiones que permite la ACL del broker: reglas nuevas y el botón de perturbación de la demo. No puede mandar una orden a la planta.
- **Sin ficheros y sin simulador.** Las reglas van al motor por MQTT y el motor contesta; el plano y las fotos salen del servidor del propio robot. La consola nunca llega a la planta simulada ni a su PLC.
- **Un contenedor, de solo lectura.** Vite construye la aplicación y FastAPI la sirve junto con la API. Sin librerías de gráficas ni de estado: una gráfica SVG pequeña y un store sobre `useSyncExternalStore`.

El aspecto sigue la práctica de las HMI de alto rendimiento (ISA-101): la planta en grises tranquilos y color solo donde significa algo. Cian es dato en vivo, ámbar un aviso, rojo una alarma. La letra es la de andersein.com (Montserrat en los títulos, JetBrains Mono en lo que es dato) e Inter en el texto corrido; las tres las sirve la propia consola, sin CDN.

La configuración (variables de entorno), el desarrollo en local y la estructura del código están en el [README en inglés](README.md#configuration).

## Licencia

MIT · [Ander Sein](https://andersein.com). Las fotos reales que muestra vienen de Wikimedia Commons con su propia licencia, citada junto a cada una.

La vista previa del enlace (etiquetas Open Graph y Twitter en `web/index.html`, imagen `web/public/vista-previa-grafana.png`, 1200x627, captura del Grafana público) usa URLs absolutas: apuntan a `https://demo.andersein.com`, salvo que construyas con `PUBLIC_URL=https://tu.host` (sin barra final; ha de ser una dirección http(s) sin más, si no el build falla). La imagen de Docker se construye con el valor por defecto: aún no hay argumento de build para cambiarlo.
