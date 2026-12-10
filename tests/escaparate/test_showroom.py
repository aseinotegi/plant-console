import base64
import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from plant_console.app import Settings, create_app
from plant_console.compartido.vivo import Live
from plant_console.escaparate import Limiter, Memo
from tests.compartido.falsos import RULE, Plant, configure_vision, fake_robot

TUNNEL = ("172.18.0.5", 50000)  # the tunnel connector, inside the private network
TRIAL = {"poi": "PI-104", "file": "pi-104_4.25.jpg"}


def open_showroom(**env: str):
    live = Live()
    plant = Plant(live)
    settings = Settings({"ROBOT_URL": "http://robot", "SHOWROOM": "true", **env})
    app = create_app(settings, live, publish=plant, mqtt=False, answer_timeout_s=1)
    return app, live, plant


@pytest.fixture
def showroom():
    app, live, plant = open_showroom(GRAFANA_URL="https://demo-grafana.andersein.com")
    with TestClient(app, client=TUNNEL) as client:
        robot = httpx.MockTransport(fake_robot)
        app.state.robot = httpx.AsyncClient(base_url="http://robot", transport=robot)
        yield client, live, plant


def trials_sent(plant: Plant) -> int:
    return sum(topic == "planta1/ensayos/vision/foto" for topic, _ in plant.sent)


def test_the_console_says_it_is_a_showroom(showroom):
    client, _, _ = showroom
    state = client.get("/api/estado").json()
    assert state["showroom"] is True and state["uploads"] is False and state["disturb_cooldown_s"] == 180


def test_rules_and_probes_are_read_only(showroom):
    client, _, plant = showroom
    assert client.put("/api/reglas", json={"rules": [RULE]}).status_code == 403
    assert client.post("/api/ciber/orden-desde-consola").status_code == 403
    assert client.post("/api/ciber/regla-que-abre").status_code == 403
    assert plant.sent == []  # nothing reached the broker


def test_the_disturbance_button_has_a_cooldown(showroom):
    client, _, plant = showroom
    assert client.post("/api/escenario/perturbacion").status_code == 200
    again = client.post("/api/escenario/perturbacion", headers={"CF-Connecting-IP": "198.51.100.9"})
    assert again.status_code == 429 and int(again.headers["Retry-After"]) > 100
    assert "disponible de nuevo" in again.json()["detail"]
    assert len(plant.sent) == 1


def test_uploads_are_off(showroom):
    client, live, plant = showroom
    configure_vision(live)
    image = base64.b64encode(b"\xff\xd8photo").decode()
    upload = {"poi": "PI-104", "image_b64": image, "mime": "image/jpeg"}
    assert client.post("/api/vision/ensayos", json=upload).status_code == 403
    assert plant.sent == []


def test_a_catalog_photo_already_analyzed_is_answered_from_memory(showroom):
    client, live, plant = showroom
    configure_vision(live)
    first = client.post("/api/vision/ensayos", json=TRIAL).json()
    again = [client.post("/api/vision/ensayos", json=TRIAL).json() for _ in range(20)]
    assert trials_sent(plant) == 1  # one model call, however many visitors ask
    assert all(a["cached"] and a["result"] == first["result"] for a in again)


def test_trials_are_rationed_per_visitor_and_overall():
    app, live, plant = open_showroom(TRIAL_CACHE_S="0", TRIALS_PER_HOUR="8")
    with TestClient(app, client=TUNNEL) as client:
        robot = httpx.MockTransport(fake_robot)
        app.state.robot = httpx.AsyncClient(base_url="http://robot", transport=robot)
        configure_vision(live)

        def codes(ip: str, n: int) -> list[int]:
            visitor = {"CF-Connecting-IP": ip}
            post = lambda: client.post("/api/vision/ensayos", json=TRIAL, headers=visitor)  # noqa: E731
            return [post().status_code for _ in range(n)]

        assert codes("203.0.113.7", 7) == [200] * 6 + [429]
        assert codes("2001:db8:1:2::a", 1) == [200]
        assert codes("2001:db8:1:2::b", 1) == [200]  # the same /64: the same home
        assert codes("198.51.100.2", 1) == [429]  # eight in the hour, whoever asked
        assert trials_sent(plant) == 8


def test_bodies_are_capped_and_docs_are_off(showroom):
    client, _, plant = showroom
    big = {"poi": "PI-104", "file": "x" * 70_000}
    assert client.post("/api/vision/ensayos", json=big).status_code == 413
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404
    assert plant.sent == []


def test_the_browser_gets_a_strict_policy(showroom):
    client, _, _ = showroom
    headers = client.get("/api/estado").headers
    csp = headers["Content-Security-Policy"]
    assert "default-src 'self'" in csp and "frame-src https://demo-grafana.andersein.com" in csp
    assert "frame-ancestors 'self' https://andersein.com" in csp
    assert headers["X-Content-Type-Options"] == "nosniff"


def test_live_connections_are_capped():
    app, _, _ = open_showroom(MAX_SOCKETS="1")
    with TestClient(app) as client, client.websocket_connect("/api/ws") as first:
        assert first.receive_json()["type"] == "snapshot"
        with pytest.raises(WebSocketDisconnect), client.websocket_connect("/api/ws") as second:
            second.receive_json()


def test_limiter_window_cooldown_and_overall():
    now = [0.0]
    limiter = Limiter(per_visitor=2, window_s=60, cooldown_s=10, clock=lambda: now[0])
    assert limiter.wait("a") == 0
    assert limiter.wait("b") == 10  # global cooldown
    now[0] = 11
    assert limiter.wait("a") == 0
    now[0] = 25
    assert limiter.wait("a") == 35  # two uses in the last minute: wait for the first to expire
    assert limiter.wait("b") == 0
    now[0] = 61
    assert limiter.wait("a") == 0

    overall = Limiter(per_visitor=5, window_s=60, overall=2, clock=lambda: now[0])
    assert [overall.wait(v) for v in "abc"] == [0, 0, 60]


def test_memo_forgets_after_its_time():
    now = [0.0]
    memo = Memo(ttl_s=10, clock=lambda: now[0])
    memo.put("k", 1)
    assert memo.get("k") == 1
    now[0] = 11
    assert memo.get("k") is None
    assert Memo(ttl_s=0).get("k") is None


def test_uploads_when_enabled_are_rationed_too_and_never_kept():
    app, live, plant = open_showroom(UPLOADS="true", TRIALS_PER_DAY="2")
    with TestClient(app, client=TUNNEL) as client:
        robot = httpx.MockTransport(fake_robot)
        app.state.robot = httpx.AsyncClient(base_url="http://robot", transport=robot)
        configure_vision(live)
        image = base64.b64encode(b"\xff\xd8" + b"x" * 5000).decode()
        upload = {"poi": "PI-104", "image_b64": image, "mime": "image/jpeg"}
        codes = [
            client.post("/api/vision/ensayos", json=upload, headers={"CF-Connecting-IP": f"203.0.113.{i}"})
            for i in range(3)
        ]
        assert [c.status_code for c in codes] == [200, 200, 429]  # two a day, whoever sends them
        assert "image_b64" in plant.sent[0][1]  # the inspector gets the photo...
        live.add("planta1/ensayos/vision/foto", json.dumps(plant.sent[0][1]).encode())
        kept = json.dumps(client.get("/api/uns").json())
        assert image[:200] not in kept and '"image_b64_bytes"' in kept  # ...other visitors never do


# --- S4: uploads limited before they are read, who counts as a visitor, sockets per visitor ---

BIG_UPLOAD = {
    "poi": "PI-104",
    "image_b64": base64.b64encode(b"\xff\xd8" + b"x" * 200_000).decode(),
    "mime": "image/jpeg",
}


def uploading_app(monkeypatch, **env: str):
    """A showroom with uploads on, counting how many photos reach base64 decoding."""
    app, live, plant = open_showroom(UPLOADS="true", **env)
    decoded = []
    real = base64.b64decode
    monkeypatch.setattr(
        "plant_console.vision.http.base64.b64decode", lambda *a, **k: decoded.append(1) or real(*a, **k)
    )
    return app, live, plant, decoded


def test_a_rationed_visitor_is_refused_before_the_body_is_read(monkeypatch):
    app, live, plant, decoded = uploading_app(monkeypatch, TRIALS_PER_VISITOR_HOUR="1")
    with TestClient(app, client=TUNNEL) as client:
        app.state.robot = httpx.AsyncClient(
            base_url="http://robot", transport=httpx.MockTransport(fake_robot)
        )
        configure_vision(live)
        assert client.post("/api/vision/ensayos", json=BIG_UPLOAD).status_code == 200
        before = len(decoded)
        again = client.post("/api/vision/ensayos", json=BIG_UPLOAD)
        assert again.status_code == 429 and "Retry-After" in again.headers
        assert len(decoded) == before  # nothing was decoded for the refused one


def test_an_upload_while_another_is_running_is_refused_unread(monkeypatch):
    app, live, plant, decoded = uploading_app(monkeypatch)
    with TestClient(app, client=TUNNEL) as client:
        configure_vision(live)
        app.state.robot = httpx.AsyncClient(
            base_url="http://robot", transport=httpx.MockTransport(fake_robot)
        )
        # this is the state while a trial runs: it is what the guard looks at, not the handler
        for slots in ("trials", "uploads"):
            running = app.state.running
            running[slots] = 5
            response = client.post("/api/vision/ensayos", json=BIG_UPLOAD)
            running[slots] = 0
            assert response.status_code == 429
        assert decoded == [] and plant.sent == []


def test_a_body_longer_than_its_header_says_is_cut_while_it_is_read(monkeypatch):
    app, live, plant, decoded = uploading_app(monkeypatch)
    sent = []

    async def run() -> int:
        huge = b'{"poi": "PI-104", "image_b64": "' + b"A" * (12 * 1024 * 1024) + b'"}'
        chunks = [huge[i : i + 65536] for i in range(0, len(huge), 65536)]
        scope = {
            "type": "http", "method": "POST", "path": "/api/vision/ensayos",
            "raw_path": b"/api/vision/ensayos",
            "query_string": b"", "scheme": "http", "server": ("x", 80), "client": TUNNEL, "root_path": "",
            "headers": [(b"content-type", b"application/json"), (b"content-length", b"1000")],
        }  # fmt: skip
        read = []

        async def receive():
            if not chunks:
                return {"type": "http.disconnect"}
            read.append(1)
            return {"type": "http.request", "body": chunks.pop(0), "more_body": bool(chunks)}

        async def send(message):
            sent.append(message)

        await app(scope, receive, send)
        assert len(read) < 180  # stopped at the cap (about 11 MiB), the 12 MiB were not all read
        return next(m["status"] for m in sent if m["type"] == "http.response.start")

    import asyncio

    with TestClient(app, client=TUNNEL):  # starts the lifespan
        assert asyncio.run(run()) == 413
    assert decoded == []


def test_the_visitor_header_is_ignored_from_outside_the_tunnel():
    app, live, plant = open_showroom(TRIAL_CACHE_S="0")
    with TestClient(app, client=("203.0.113.50", 4000)) as client:  # straight to the console
        app.state.robot = httpx.AsyncClient(
            base_url="http://robot", transport=httpx.MockTransport(fake_robot)
        )
        configure_vision(live)
        codes = [
            client.post("/api/vision/ensayos", json=TRIAL, headers={"CF-Connecting-IP": f"198.51.100.{i}"})
            for i in range(8)
        ]
        assert [c.status_code for c in codes] == [200] * 6 + [429, 429]  # one visitor, however it signs


def test_the_visitor_header_counts_from_a_trusted_proxy_only():
    from starlette.requests import Request

    from plant_console.compartido.red import DEFAULT_TRUSTED_PROXIES, parse_networks
    from plant_console.escaparate import visitor

    def asks(peer: str, header: str | None, trusted: str = DEFAULT_TRUSTED_PROXIES) -> str:
        headers = [(b"cf-connecting-ip", header.encode())] if header else []
        scope = {"type": "http", "headers": headers, "client": (peer, 1)}
        return visitor(Request(scope), parse_networks(trusted))

    assert asks("172.18.0.5", "203.0.113.9") == "203.0.113.9"
    assert asks("::ffff:172.18.0.5", "203.0.113.9") == "203.0.113.9"
    assert asks("203.0.113.50", "198.51.100.1") == "203.0.113.50"
    assert asks("172.18.0.5", "198.51.100.1", trusted="10.9.0.0/16") == "172.18.0.5"
    assert asks("172.18.0.5", None) == "172.18.0.5"


def test_one_visitor_cannot_take_all_the_sockets():
    app, _, _ = open_showroom(MAX_SOCKETS="10", MAX_SOCKETS_PER_VISITOR="2")
    mine = {"CF-Connecting-IP": "203.0.113.1"}
    other = {"CF-Connecting-IP": "203.0.113.2"}
    with TestClient(app, client=TUNNEL) as client:
        with (
            client.websocket_connect("/api/ws", headers=mine) as a,
            client.websocket_connect("/api/ws", headers=mine) as b,
        ):
            assert a.receive_json()["type"] == b.receive_json()["type"] == "snapshot"
            with (
                pytest.raises(WebSocketDisconnect),
                client.websocket_connect("/api/ws", headers=mine) as third,
            ):
                third.receive_json()
            with client.websocket_connect("/api/ws", headers=other) as fourth:  # somebody else still gets in
                assert fourth.receive_json()["type"] == "snapshot"
        with client.websocket_connect("/api/ws", headers=mine) as again:  # and slots are given back
            assert again.receive_json()["type"] == "snapshot"


def test_the_default_socket_share_leaves_room_for_a_shared_address():
    assert Settings({"SHOWROOM": "true"}).sockets_per_visitor == 20
    assert Settings({}).sockets_per_visitor == 0


def test_inter_is_served_by_the_console_and_the_policy_allows_only_its_own_fonts(tmp_path):
    """The type comes from the console itself (no CDN) and the policy does not open fonts to anyone else."""
    fonts = Path(__file__).resolve().parents[2] / "web" / "public" / "fonts"
    assert (fonts / "OFL.txt").read_text().startswith("Inter"), "la licencia OFL va con la fuente"
    (tmp_path / "fonts").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html>")
    (tmp_path / "fonts" / "inter-latin.woff2").write_bytes((fonts / "inter-latin.woff2").read_bytes())
    app, _, _ = open_showroom(WEB_DIR=str(tmp_path))
    with TestClient(app) as client:
        font = client.get("/fonts/inter-latin.woff2")
        assert font.status_code == 200 and font.content[:4] == b"wOF2"
        csp = font.headers["Content-Security-Policy"]
    font_src = next(part for part in csp.split("; ") if part.startswith("font-src"))
    assert "http" not in font_src and "*" not in font_src
