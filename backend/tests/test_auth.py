import pytest
from fastapi.testclient import TestClient

from app.config import load_settings


def test_api_requires_login(client: TestClient) -> None:
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/documents").status_code == 401
    assert client.post("/api/documents", json={}).status_code == 401


def test_login_and_logout(client: TestClient) -> None:
    client.post("/api/login", json={"email": " AVA@example.com "})
    assert client.get("/api/me").json()["email"] == "ava@example.com"
    client.post("/api/logout")
    assert client.get("/api/me").status_code == 401


def test_unknown_account_is_rejected(client: TestClient) -> None:
    response = client.post("/api/login", json={"email": "nobody@example.com"})
    assert response.status_code == 401


def test_forged_cookie_is_rejected(client: TestClient) -> None:
    client.cookies.set("session", "eyJ1c2VyX2lkIjogMX0=.forged.signature")
    assert client.get("/api/me").status_code == 401


def test_missing_setting_is_named(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        load_settings()
