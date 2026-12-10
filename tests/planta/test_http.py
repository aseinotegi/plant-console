def test_map_photos_and_credits_come_from_the_robot(setup):
    client, _, _ = setup
    assert client.get("/api/planta").json()["nombre"] == "Planta 1"
    assert client.get("/api/fotos").json()["pi-610_21.0.jpg"]["licencia"] == "CC BY 2.0"
    photo = client.get("/api/fotos/pi-104_4.25.jpg")
    assert photo.status_code == 200 and photo.headers["content-type"] == "image/jpeg"
    assert client.get("/api/fotos/..%2F..%2Fetc%2Fpasswd").status_code == 404
    assert client.get("/api/fotos/nope.jpg").status_code == 404
