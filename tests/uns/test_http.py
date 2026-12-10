def test_namespace_snapshot_over_http_and_websocket(setup):
    client, live, _ = setup
    live.add("planta1/exterior/pi-104/presion", b'{"value": 6.8, "unit": "bar"}', retained=True)
    topics = client.get("/api/uns").json()["topics"]
    assert topics["planta1/exterior/pi-104/presion"]["payload"]["value"] == 6.8
    with client.websocket_connect("/api/ws") as ws:
        first = ws.receive_json()
        assert first["type"] == "snapshot" and "planta1/exterior/pi-104/presion" in first["topics"]
        live.add("planta1/robots/robot-01/posicion", b'{"value": "en-ruta", "x": 3, "y": 4}')
        msg = ws.receive_json()
        assert msg["type"] == "msg" and msg["payload"]["x"] == 3 and msg["event"] is False
