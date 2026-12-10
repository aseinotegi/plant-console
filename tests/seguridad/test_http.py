import json

from fastapi.testclient import TestClient

from plant_console.app import Settings, create_app


def test_security_check_order_from_the_console(setup):
    client, live, plant = setup
    # the fake broker drops it (nothing comes back): the check passes
    body = client.post("/api/ciber/orden-desde-consola").json()
    assert body["ok"] is True and plant.sent[-1][0] == "planta1/exterior/xv-104/orden"

    # a broker without ACL would deliver it back to the console, which reads everything
    def leaky(topic, payload):
        live.add(topic, json.dumps(payload).encode())

    app = create_app(Settings({}), live, publish=leaky, mqtt=False)
    with TestClient(app) as other:
        assert other.post("/api/ciber/orden-desde-consola").json()["ok"] is False


def test_security_check_rule_that_opens_the_valve(setup):
    client, _, plant = setup
    plant.refuse = True
    assert client.post("/api/ciber/regla-que-abre").json()["ok"] is True
    plant.refuse = False  # an engine without whitelist: the check fails and undoes it
    body = client.post("/api/ciber/regla-que-abre").json()
    assert body["ok"] is False and "deshecha" in body["detalle"]
    assert plant.sent[-1][1]["rules"] == []  # the probe rule was removed again
