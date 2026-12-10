"""Test doubles shared by the domains: a fake robot, a fake plant that answers the console."""

import json

import httpx

from plant_console.compartido.vivo import Live

RULES_TOPIC = "planta1/servicios/rules/config"
RULE = {
    "id": "r1",
    "mode": "notify",
    "when": [{"topic": "planta1/a", "above": 1}],
    "clear_when": [{"topic": "planta1/a", "below": 0}],
}


def fake_robot(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/planta":
        return httpx.Response(200, json={"nombre": "Planta 1", "ruta": [[0, 0], [1, 0]]})
    if request.url.path == "/fotos":
        return httpx.Response(
            200,
            json={
                "pi-610_21.0.jpg": {"autor": "X", "licencia": "CC BY 2.0", "poi": "PI-610"},
                "pi-104_4.25.jpg": {"autor": "generada", "licencia": "MIT", "poi": "PI-104"},
            },
        )
    if request.url.path == "/fotos/pi-104_4.25.jpg":
        return httpx.Response(200, content=b"\xff\xd8jpeg", headers={"content-type": "image/jpeg"})
    return httpx.Response(404, json={})


class Plant:
    """Plays the rules engine and the simulator: answers what the console publishes."""

    def __init__(self, live: Live) -> None:
        self.live = live
        self.sent: list[tuple[str, dict]] = []
        self.refuse = False

    def __call__(self, topic: str, payload: dict) -> None:
        self.sent.append((topic, payload))
        request = payload["request"]
        if topic == f"{RULES_TOPIC}/set":
            if self.refuse:
                reply = {"value": "error", "detail": "rule 'r1': needs 'when'", "request": request}
            else:
                rules = payload["rules"]
                reply = {"value": "recargadas", "detail": "1 reglas", "rules": rules, "request": request}
            self.live.add(RULES_TOPIC, json.dumps(reply).encode(), retained=False)
        elif topic == "planta1/simulacion/perturbacion":
            result = {"value": "en-marcha", "request": request}
            self.live.add(f"{topic}/resultado", json.dumps(result).encode())
        elif topic == "planta1/ensayos/vision/foto":
            status = {"value": "analizando", "state": "analizando", "request": request}
            self.live.add("planta1/ensayos/vision/estado", json.dumps(status).encode())
            result = {
                "value": 4.25,
                "state": "completada",
                "quality": "good",
                "mode": "ensayo",
                "request": request,
                "poi": payload["poi"],
                "image": payload["value"],
                "inspection_id": "trial-inspection",
            }
            self.live.add("planta1/ensayos/vision/resultado", json.dumps(result).encode())


def configure_vision(live):
    config = {"pois": {"PI-104": {"uns_topic": "planta1/exterior/pi-104/presion"}}}
    live.add("planta1/servicios/inspector/config", json.dumps(config).encode(), retained=True)
