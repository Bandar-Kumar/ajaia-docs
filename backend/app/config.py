"""Settings from environment variables. Missing values stop startup by name."""

import os
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Settings:
    # repr=False keeps secrets out of logs and tracebacks.
    database_url: str = field(repr=False)
    secret_key: str = field(repr=False)
    cookie_secure: bool = False


def _required(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Environment variable {name} is required")
    return value


def load_settings() -> Settings:
    return Settings(
        database_url=_required("DATABASE_URL"),
        secret_key=_required("SECRET_KEY"),
        # Render sets RENDER and serves HTTPS, where the cookie must be Secure.
        cookie_secure=bool(os.getenv("RENDER")),
    )
