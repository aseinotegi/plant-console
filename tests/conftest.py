import httpx
import pytest
from fastapi.testclient import TestClient

from plant_console.app import Settings, create_app
from plant_console.compartido.vivo import Live
from tests.compartido.falsos import Plant, fake_robot


@pytest.fixture
def setup():
    live = Live(streams=("planta1/robots/+/posicion",))
    plant = Plant(live)
    settings = Settings({"ROBOT_URL": "http://robot"})
    app = create_app(settings, live, publish=plant, mqtt=False, answer_timeout_s=1)
    with TestClient(app) as client:
        transport = httpx.MockTransport(fake_robot)
        app.state.robot = httpx.AsyncClient(base_url="http://robot", transport=transport)
        yield client, live, plant
