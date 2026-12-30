"""Database connection, table creation and seeded demo users."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine, create_engine, select
from sqlalchemy.orm import Session

from app.models import Base, User

SEED_USERS = [
    ("Ava Owner", "ava@example.com"),
    ("Ben Editor", "ben@example.com"),
    ("Chloe Outsider", "chloe@example.com"),
]


def make_engine(url: str) -> Engine:
    # Neon hands out postgresql:// URLs; this selects the psycopg 3 driver.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix) :]
            break
    # Neon suspends when idle; pre-ping replaces connections it has dropped.
    return create_engine(url, pool_pre_ping=True)


def init_db(engine: Engine) -> None:
    """Safe to run on every start: only creates what is missing."""
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        existing = set(session.scalars(select(User.email)))
        for name, email in SEED_USERS:
            if email not in existing:
                session.add(User(name=name, email=email))
        session.commit()


def get_session(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_session)]
