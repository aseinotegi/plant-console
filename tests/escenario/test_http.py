import json


def test_the_disturbance_button_goes_through_the_uns(setup):
    client, _, plant = setup
    response = client.post("/api/escenario/perturbacion")
    assert response.status_code == 200 and response.json()["estado"] == "en-marcha"
    assert plant.sent[-1][0] == "planta1/simulacion/perturbacion"


def test_scenario_comes_from_the_uns(setup):
    client, live, _ = setup
    assert client.get("/api/escenario").status_code == 503
    scenario = {"value": 12.5, "unit": "s", "ciclo_s": 360, "perfil": [[0, 4.2], [360, 4.2]]}
    live.add("planta1/simulacion/escenario", json.dumps(scenario).encode(), retained=True)
    body = client.get("/api/escenario").json()
    assert body["fase_s"] == 12.5 and body["ciclo_s"] == 360 and "value" not in body
