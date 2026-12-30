from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_serves_assets_and_client_routes(client: TestClient) -> None:
    assert client.get("/main.js").text == "SCRIPT"
    assert client.get("/documents/12").text == "REACT APP"


def test_unknown_api_route_is_404_not_html(client: TestClient) -> None:
    assert client.get("/api/missing").status_code == 404


def test_cannot_read_outside_static_dir(client: TestClient) -> None:
    assert "SECRET" not in client.get("/%2e%2e/secret.txt").text
