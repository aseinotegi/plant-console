import json

from fastapi.testclient import TestClient

from plant_console.app import Settings, create_app
from plant_console.compartido.vivo import Live
from tests.compartido.falsos import RULE, RULES_TOPIC


def test_rules_are_read_from_the_uns(setup):
    client, live, _ = setup
    assert client.get("/api/reglas").status_code == 503  # the engine has not spoken yet
    state = {"value": "cargadas", "rules": [RULE], "orders": [{"topic": "x/orden", "value": "cerrar"}]}
    live.add(RULES_TOPIC, json.dumps(state).encode(), retained=True)
    body = client.get("/api/reglas").json()
    assert body["reglas"] == [RULE] and body["ordenes"][0]["value"] == "cerrar"


def test_new_rules_go_to_the_engine_and_its_answer_comes_back(setup):
    client, _, plant = setup
    response = client.put("/api/reglas", json={"rules": [RULE]})
    assert response.status_code == 200 and response.json()["ok"] is True
    topic, payload = plant.sent[-1]
    assert topic == f"{RULES_TOPIC}/set" and payload["rules"] == [RULE] and payload["source"] == "console"


def test_rules_refused_by_the_engine_are_reported(setup):
    client, _, plant = setup
    plant.refuse = True
    response = client.put("/api/reglas", json={"rules": [RULE]})
    assert response.status_code == 422 and "needs 'when'" in response.json()["detail"]


def test_no_answer_from_the_engine_is_not_a_success():
    nobody = lambda topic, payload: None  # noqa: E731
    app = create_app(Settings({}), Live(), publish=nobody, mqtt=False, answer_timeout_s=0.3)
    with TestClient(app) as client:
        response = client.put("/api/reglas", json={"rules": [RULE]})
    assert response.status_code == 504 and response.json()["ok"] is False
