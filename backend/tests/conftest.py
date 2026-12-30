"""Each test gets a fresh database: SQLite by default, or Postgres when
TEST_DATABASE_URL is set."""

import os
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url

from app.config import Settings
from app.main import create_app
from app.models import Base

Login = Callable[[str], TestClient]


@pytest.fixture
def app(tmp_path: Path) -> Iterator[FastAPI]:
    url = os.getenv("TEST_DATABASE_URL")
    if url and not (make_url(url).database or "").endswith("_test"):
        pytest.exit("TEST_DATABASE_URL must name a database ending in _test")
    static = tmp_path / "static"
    static.mkdir()
    (static / "index.html").write_text("REACT APP")
    (static / "main.js").write_text("SCRIPT")
    (tmp_path / "secret.txt").write_text("SECRET")

    settings = Settings(
        database_url=url or f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
        secret_key="test-only-key",
    )
    app = create_app(settings, static)
    Base.metadata.drop_all(app.state.engine)
    with TestClient(app):  # runs startup: creates tables and seeds users
        yield app


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


@pytest.fixture
def login(app: FastAPI) -> Login:
    """Return a separate browser-like client logged in as a seeded user."""

    def _login(name: str) -> TestClient:
        user_client = TestClient(app)
        response = user_client.post(
            "/api/login", json={"email": f"{name}@example.com"}
        )
        assert response.status_code == 200
        return user_client

    return _login
