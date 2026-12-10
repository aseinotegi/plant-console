import base64

from fastapi.testclient import TestClient

from plant_console.app import Settings, create_app
from plant_console.compartido.vivo import Live
from tests.compartido.falsos import configure_vision


def test_a_catalog_photo_can_be_analyzed_as_an_isolated_trial(setup):
    client, live, plant = setup
    configure_vision(live)
    response = client.post(
        "/api/vision/ensayos",
        json={"poi": "PI-104", "file": "pi-104_4.25.jpg", "request": "visitor-request-001"},
    )
    assert response.status_code == 200 and response.json()["ok"] is True
    result = response.json()["result"]
    assert result["state"] == "completada" and result["mode"] == "ensayo"
    assert result["request"] == "visitor-request-001"
    topic, payload = plant.sent[-1]
    assert topic == "planta1/ensayos/vision/foto" and payload["image_file"] == "pi-104_4.25.jpg"
    assert payload["request"] == result["request"] and payload["mode"] == "ensayo"
    assert base64.b64decode(payload["image_b64"]) == b"\xff\xd8jpeg"


def test_a_new_image_is_validated_and_sent_as_base64(setup):
    client, live, plant = setup
    configure_vision(live)
    image = base64.b64encode(b"\xff\xd8new-photo").decode()
    response = client.post(
        "/api/vision/ensayos", json={"poi": "PI-104", "image_b64": image, "mime": "image/jpeg"}
    )
    assert response.status_code == 200 and response.json()["ok"] is True
    topic, payload = plant.sent[-1]
    assert topic == "planta1/ensayos/vision/foto" and payload["value"].startswith("nueva-")
    assert "image_file" not in payload and base64.b64decode(payload["image_b64"]) == b"\xff\xd8new-photo"


def test_vision_trials_refuse_unknown_pois_mismatched_files_and_invalid_images(setup):
    client, live, plant = setup
    configure_vision(live)
    assert client.post("/api/vision/ensayos", json={"poi": "PI-999", "file": "x.jpg"}).status_code == 400
    mismatch = client.post("/api/vision/ensayos", json={"poi": "PI-104", "file": "pi-610_21.0.jpg"})
    assert mismatch.status_code == 400
    invalid = client.post(
        "/api/vision/ensayos", json={"poi": "PI-104", "image_b64": "not base64", "mime": "image/jpeg"}
    )
    assert invalid.status_code == 400
    wrong_content = client.post(
        "/api/vision/ensayos",
        json={"poi": "PI-104", "image_b64": base64.b64encode(b"text").decode(), "mime": "image/jpeg"},
    )
    assert wrong_content.status_code == 400
    assert len(plant.sent) == 0


def test_a_vision_trial_without_an_answer_is_not_a_success():
    nobody = lambda topic, payload: None  # noqa: E731
    live = Live()
    configure_vision(live)
    app = create_app(Settings({}), live, publish=nobody, mqtt=False, vision_timeout_s=0.2)
    with TestClient(app) as client:
        image = base64.b64encode(b"\xff\xd8new-photo").decode()
        response = client.post(
            "/api/vision/ensayos", json={"poi": "PI-104", "image_b64": image, "mime": "image/jpeg"}
        )
    assert response.status_code == 504 and response.json()["ok"] is False
