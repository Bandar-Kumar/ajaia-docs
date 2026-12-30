"""Simulated login: pick a seeded account, get a signed session cookie."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select

from app.db import SessionDep
from app.models import User
from app.schemas import EmailIn, UserOut

router = APIRouter(prefix="/api", tags=["auth"])


def get_current_user(request: Request, session: SessionDep) -> User:
    user_id = request.session.get("user_id")
    user = session.get(User, user_id) if user_id is not None else None
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


@router.get("/users", response_model=list[UserOut])
def list_users(session: SessionDep):
    """Public on purpose: the login screen lists the demo accounts."""
    return session.scalars(select(User).order_by(User.id)).all()


@router.post("/login", response_model=UserOut)
def login(body: EmailIn, request: Request, session: SessionDep):
    user = session.scalar(select(User).where(User.email == body.email))
    if user is None:
        raise HTTPException(status_code=401, detail="Unknown demo account")
    request.session["user_id"] = user.id
    return user


@router.post("/logout", status_code=204)
def logout(request: Request) -> None:
    request.session.clear()


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user
