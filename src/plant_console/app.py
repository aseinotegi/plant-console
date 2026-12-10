"""The console's backend: one gateway between the browser and the plant network.

Everything it shows comes from the UNS (MQTT) or from the robot's own server. This
module only assembles the domains, each with its own routes in its ``http.py``:

* ``uns``: ``/api/ws`` (the whole namespace on connect, then every message), ``/api/uns``,
  ``/api/historia`` (recent values of a numeric topic, for the trends).
* ``planta``: ``/api/planta``, ``/api/fotos`` (the map and the photos with their credits, from the robot).
* ``escenario``: ``/api/escenario`` and the disturbance button ``/api/escenario/perturbacion``.
* ``reglas``: ``/api/reglas``; PUT sends new ones to the engine, which validates them.
  The console never writes a file.
* ``vision``: ``/api/vision/ensayos``, analyze a catalog photo or a new image in the isolated
  trial branch; it never writes a plant value or order.
* ``seguridad``: ``/api/ciber/*``, live checks that try what must fail.
* ``servicios``: ``/api/servicios``, health of every container, checked from the console's networks.
* ``escaparate``: ``/api/estado``, and the showroom mode (limits, headers, body caps).
* ``/``: the web app, when it has been built into ``WEB_DIR``.

The console's MQTT user can only read, plus rules, disturbance and trial requests
(broker ACL): it cannot send an order to the plant. Configuration is environment
only: MQTT_HOST, MQTT_PORT, MQTT_USERNAME, MQTT_PASSWORD, SITE, ROBOT_URL,
GRAFANA_URL, WEB_DIR, STREAM_TOPICS, SERVICES_FILE, MAX_SOCKETS, and for the public demo
SHOWROOM with its limits (see escaparate/): DISTURB_COOLDOWN_S, DISTURB_PER_VISITOR_HOUR,
TRIALS_PER_VISITOR_HOUR, TRIALS_PER_HOUR, TRIALS_PER_DAY, TRIALS_AT_ONCE, TRIAL_CACHE_S,
UPLOADS, UPLOADS_AT_ONCE, MAX_SOCKETS_PER_VISITOR, TRUSTED_PROXIES.
"""

from __future__ import annotations

import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import escaparate, escenario, planta, reglas, seguridad, servicios, uns, vision
from .compartido.ajustes import Settings
from .compartido.contexto import Contexto, Publisher
from .compartido.vivo import Live

__all__ = ["Settings", "create_app", "main"]

log = logging.getLogger("console")


def create_app(
    settings: Settings | None = None,
    live: Live | None = None,
    publish: Publisher | None = None,
    mqtt: bool = True,
    answer_timeout_s: float = 6.0,
    vision_timeout_s: float = 180.0,
) -> FastAPI:
    settings = settings or Settings()
    live = live or Live(streams=settings.streams)
    ctx = Contexto(
        settings,
        live,
        publicar=publish,
        answer_timeout_s=answer_timeout_s,
        vision_timeout_s=vision_timeout_s,
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        client = None
        if mqtt:
            client = uns.connect(
                live,
                settings.mqtt_host,
                settings.mqtt_port,
                settings.site,
                settings.mqtt_username,
                settings.mqtt_password,
            )
            if ctx.publicar is None:
                ctx.publicar = lambda topic, payload: client.publish(
                    topic, json.dumps(payload, ensure_ascii=False), qos=1
                )
        app.state.robot = httpx.AsyncClient(base_url=settings.robot_url, timeout=5)
        yield
        await app.state.robot.aclose()
        if client is not None:
            client.loop_stop()
            client.disconnect()

    docs = {} if not settings.showroom else {"docs_url": None, "redoc_url": None, "openapi_url": None}
    app = FastAPI(title="plant-console", lifespan=lifespan, **docs)
    app.state.live = live
    app.state.running = ctx.running
    trial_limits = escaparate.limites_de_ensayo(settings)
    app.add_middleware(escaparate.Guard, ctx=ctx, trial_limits=trial_limits)

    app.include_router(escaparate.crear_router(ctx))
    app.include_router(servicios.crear_router(ctx))
    app.include_router(uns.crear_router(ctx))
    app.include_router(planta.crear_router(ctx))
    app.include_router(vision.crear_router(ctx, trial_limits))
    app.include_router(escenario.crear_router(ctx))
    app.include_router(reglas.crear_router(ctx))
    app.include_router(seguridad.crear_router(ctx))

    if settings.web_dir and Path(settings.web_dir, "index.html").exists():
        app.mount("/", StaticFiles(directory=settings.web_dir, html=True), name="web")

    return app


def main() -> int:
    import uvicorn

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(name)s: %(message)s")
    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run(create_app(), host="0.0.0.0", port=port, log_level="warning")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
