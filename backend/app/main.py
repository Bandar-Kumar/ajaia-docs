"""Application factory: JSON API under /api, React app everywhere else."""

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from starlette.middleware.sessions import SessionMiddleware

from app import auth, documents
from app.config import Settings, load_settings
from app.db import init_db, make_engine

DEFAULT_STATIC_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def create_app(
    settings: Settings | None = None, static_dir: Path | None = None
) -> FastAPI:
    settings = settings or load_settings()
    root = (static_dir or Path(os.getenv("STATIC_DIR", DEFAULT_STATIC_DIR))).resolve()
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        init_db(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Ajaia Docs", lifespan=lifespan)
    app.state.engine = engine
    # SameSite=lax stops other sites from sending writes with this cookie.
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.secret_key,
        same_site="lax",
        https_only=settings.cookie_secure,
    )
    app.include_router(auth.router)
    app.include_router(documents.router)

    # No database query here: frequent health checks would keep Neon awake.
    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Registered last so it never shadows an API route.
    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        requested = (root / path).resolve()
        # The containment check stops "../" from reading files outside the build.
        if requested.is_relative_to(root) and requested.is_file():
            return FileResponse(requested)
        # Client-side routes such as /documents/12 must load the React app.
        index = root / "index.html"
        if not index.is_file():
            raise HTTPException(status_code=503, detail="Frontend has not been built")
        return FileResponse(index)

    return app
