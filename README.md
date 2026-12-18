# Plant console

[![CI](https://github.com/aseinotegi/plant-console/actions/workflows/ci.yml/badge.svg)](https://github.com/aseinotegi/plant-console/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%20%7C%203.12%20%7C%203.13-blue)
![React](https://img.shields.io/badge/react-18%20%2B%20TypeScript-22d3ee)
![License](https://img.shields.io/badge/license-MIT-green)

**English** · [Español](README.es.md)

The HMI of [industrial-uns-demo](https://github.com/aseinotegi/industrial-uns-demo): a web console that shows a plant **only through its Unified Namespace**. An inspection robot walks the plant on a 2D map, stops to photograph gauges and extinguishers and goes to close a valve when the rules ask it to. Around it: the PLC signals, what the vision model read in each photo, a rule builder, the whole namespace, a live MQTT view, the history and the architecture.

![The robot on its way to close XV-104 after vision and PLC confirmed the overpressure](docs/robot.png)

It runs as part of the demo. From the demo's folder:

```bash
docker compose up --build      # then open http://localhost:8000
```

## Pages

| Page | What it shows |
|---|---|
| **Planta** (home) | The plant drawn from the robot's own map: buildings, walkways, pipes with flow, tank level, pump running, every instrument with its live value. The robot where it says it is, with its trail, battery and what its camera is looking at. Click any equipment for its detail and last photo |
| **PLC** | The nine tags of DB1 with their UNS topics, how the scenario generates the signals, and trends of pressure (PLC line, vision dots), flow, level and motor current |
| **Visión** | Vision opened up, point by point: the photo, the exact prompt and JSON schema the model gets (published by the inspector itself), its raw answer, the checks that decide the quality and the message that reaches the UNS. Plus analytics against the true value of every photo: accuracy, mean error, confidence and latency per point |
| **Reglas** | Rules as sentences, built from the variables of the UNS: *if* this and this, alarm (and an order from the engine's whitelist), *clears when* that. The engine validates and answers |
| **UNS** | The namespace as a foldable taxonomy (plant › area › equipment › signal › detail), with value, quality and age; any message in full |
| **MQTT en vivo** | Every message as it reaches the broker, with filters, and the broker's own statistics (`$SYS`) |
| **Histórico** | Grafana, embedded, reading TimescaleDB with a read-only user |
| **Arquitectura** | Every container with its state, IP, ports and networks, checked from the console's own networks (no Docker socket): what it cannot resolve is on a network it is not in |

| | |
|---|---|
| ![Vision](docs/vision.png) | ![PLC](docs/plc.png) |
| ![UNS](docs/uns.png) | ![Rules](docs/reglas.png) |

## How it works

```mermaid
flowchart LR
    B[("MQTT broker<br/>planta1/# · $SYS")] --> L["live state<br/>last value · trends · events"]
    L -- "WebSocket /api/ws" --> UI["React app"]
    R["robot :8081"] -- "map · photos" --> API["FastAPI"]
    API --> UI
    UI -- "new rules" --> API -- "…/rules/config/set" --> B
```

- **The UNS is the only source.** The backend subscribes `planta1/#` and the broker's `$SYS`, and keeps the last message of each topic, a 15-minute trend of the numeric ones and a log of events. The browser gets all of it on connect and every new message after that, over one WebSocket, rendered at most once per frame.
- **It can only read.** Its MQTT user is read-only, plus two requests the broker's ACL allows: new rules and the demo's disturbance button. It cannot send an order to the plant.
- **No files, no simulator.** Rules go to the engine over MQTT and the engine answers; the map and the photos come from the robot's own server. The console never reaches the simulated plant or its PLC.
- **One container, read-only.** Vite builds the app and FastAPI serves it with the API. No chart or state library: a small SVG chart and a store on `useSyncExternalStore`.

The look follows high-performance HMI practice (ISA-101): the plant in quiet greys, colour only where it means something. Cyan is live, amber a warning, red an alarm.

## Configuration

Environment only:

| Variable | Default | |
|---|---|---|
| `MQTT_HOST`, `MQTT_PORT` | `localhost`, `1883` | broker |
| `MQTT_USERNAME`, `MQTT_PASSWORD` | none | its user on the broker |
| `SITE` | `planta1` | root of the namespace |
| `ROBOT_URL` | `http://localhost:8081` | the robot's server: map and photos |
| `GRAFANA_URL` | same host, port 3000 | Grafana as the browser reaches it |
| `SERVICES_FILE` | none | the containers to check on the architecture page |
| `STREAM_TOPICS` | robot position, fast PLC signals, `$SYS` | MQTT patterns kept out of the event log |
| `WEB_DIR`, `PORT` | set in the image | |
| `MAX_SOCKETS` | `200` | live connections at once |
| `MAX_SOCKETS_PER_VISITOR` | `20` in showroom, else off | live connections per visitor |
| `UPLOADS_AT_ONCE` | `2` in showroom, else off | big uploads in flight; the rest get 429 before their body is read |
| `TRUSTED_PROXIES` | private networks | comma-separated CIDRs allowed to set `CF-Connecting-IP` |

### Showroom: the console open to the internet

`SHOWROOM=true` is for a public demo behind Cloudflare Tunnel, with no published port.
Visitors see everything but cannot change the plant's logic or spend its model quota:

* rules are read-only and the security probes are off (403);
* the disturbance button waits `DISTURB_COOLDOWN_S` (180) between any two uses, and allows
  `DISTURB_PER_VISITOR_HOUR` (3) per visitor;
* vision trials: `TRIALS_PER_VISITOR_HOUR` (6) per visitor, `TRIALS_PER_HOUR` (60) and
  `TRIALS_PER_DAY` (300) overall, `TRIALS_AT_ONCE` (1); a catalog photo already analyzed is
  answered from memory for `TRIAL_CACHE_S` (6 h); new images only with `UPLOADS=true`, and
  a visitor's photo is never kept nor passed on to other browsers;
* request bodies are capped, the API docs are off, and pages carry a strict
  Content-Security-Policy (frames only from `GRAFANA_URL`).

A visitor is the address in `CF-Connecting-IP` (an IPv6 address counts by its /64), believed
only when the connection comes from `TRUSTED_PROXIES` (the tunnel's private network by default);
from anywhere else the connection's own address counts. Big uploads are refused with 429 (rationed,
or another upload running) before their body is read, and a body is cut at its cap while it is read.
If `TRUSTED_PROXIES` is wrong, every visitor counts as one and the rationing blocks them all; in the public composition the ideal value is the subnet of the `publica` network.

## Development

```bash
pip install -e ".[dev]"
pytest -q                                  # no broker needed
MQTT_USERNAME=console MQTT_PASSWORD=demo-console plant-console

cd web && npm install && npm run dev       # http://localhost:5173, /api goes to :8000
```

```text
src/plant_console/
  app.py         assembles the domains (entry point: plant-console)
  compartido/    settings, the live picture of the UNS (vivo.py), shared HTTP helpers
  uns/           MQTT connection (mqtt.py), /api/uns, /api/historia, /api/ws (http.py)
  planta/ escenario/ reglas/ vision/ seguridad/ servicios/   one domain each, routes in http.py
  escaparate/    showroom mode: limits, body caps, security headers
tests/<domain>/  tests by domain; tests/arquitectura/ reads the imports
web/src/                      one folder per domain, each with its page, API calls, hooks and pure logic
  app/           startup, routes, header, alarm band, mobile tabs, architecture test
  compartido/    what two or more domains use: tokens and base styles, number format,
                 data age, HTTP client and WebSocket store, shared pieces
  historia/      home page: the overpressure in five steps
  planta/ robot/ vision/ reglas/ plc/ uns/ mqtt/ historico/ arquitectura/ seguridad/
```

The link preview (Open Graph and Twitter tags in `web/index.html`, image `web/public/vista-previa-grafana.png`, 1200x627, a capture of the public Grafana dashboard) uses absolute URLs: they point to `https://demo.andersein.com` unless you build with `PUBLIC_URL=https://your.host` (no trailing slash; it must be a plain http(s) address, otherwise the build fails). The Docker image builds with the default: there is no build argument for it yet.

Web tests use Node's own runner, no extra dependency: `cd web && node --test "src/**/*.test.ts"`.

## Fonts

Inter for running text, Montserrat for titles and JetBrains Mono for anything that is data (values, times, instrument tags, the menu). The last two are the typefaces of andersein.com, so the demo and the site read as one thing. All three are under the SIL Open Font License 1.1 (`web/public/fonts/OFL.txt`) and are served by the console itself from `/fonts/`, so the page loads nothing from a CDN.


## License

MIT · [Ander Sein](https://andersein.com). The real photos shown come from Wikimedia Commons with their own licences, credited next to each one.
