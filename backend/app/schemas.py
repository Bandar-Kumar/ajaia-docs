"""Shapes of API requests and responses."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Title = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=200,
        # Postgres can't store NUL, and control characters don't belong in a title.
        pattern=r"^[^\x00-\x1f]*$",
    ),
]
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, min_length=3, max_length=254
    ),
]
ShareRole = Literal["editor", "viewer"]
MAX_CONTENT_CHARS = 1_000_000


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str


class EmailIn(BaseModel):
    email: Email


class ShareIn(EmailIn):
    role: ShareRole = "editor"


class ShareRoleIn(BaseModel):
    role: ShareRole


class ShareOut(UserOut):
    role: ShareRole


class DocumentCreate(BaseModel):
    title: Title = "Untitled document"


class DocumentUpdate(BaseModel):
    # The version the client last loaded; a stale one is rejected with 409.
    version: int
    title: Title | None = None
    content: str | None = Field(default=None, max_length=MAX_CONTENT_CHARS)


class DocumentSummary(BaseModel):
    id: int
    title: str
    version: int
    updated_at: datetime
    owner: UserOut
    role: Literal["owner", "editor", "viewer"]


class DocumentOut(DocumentSummary):
    content: str
