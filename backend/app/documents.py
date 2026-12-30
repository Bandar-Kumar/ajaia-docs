"""Document and sharing endpoints. Every route checks access on the server."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from app.auth import CurrentUser
from app.db import SessionDep
from app.importer import (
    MAX_UPLOAD_BYTES,
    ImportFailed,
    file_to_html,
    title_from_filename,
)
from app.models import Document, DocumentShare, User, utc_now
from app.sanitize import clean_html
from app.schemas import (
    MAX_CONTENT_CHARS,
    DocumentCreate,
    DocumentOut,
    DocumentSummary,
    DocumentUpdate,
    EmailIn,
    UserOut,
)

router = APIRouter(prefix="/api/documents", tags=["documents"])


def get_accessible_document(
    document_id: int, user: CurrentUser, session: SessionDep
) -> Document:
    """Allow the owner and collaborators.

    Everyone else gets 404, not 403, so they can't learn which IDs exist.
    """
    document = session.get(Document, document_id)
    if document is None or (
        document.owner_id != user.id
        and session.get(DocumentShare, (document_id, user.id)) is None
    ):
        raise HTTPException(status_code=404, detail="Document not found")
    return document


AccessibleDocument = Annotated[Document, Depends(get_accessible_document)]


def get_owned_document(document: AccessibleDocument, user: CurrentUser) -> Document:
    if document.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Only the owner can do this")
    return document


OwnedDocument = Annotated[Document, Depends(get_owned_document)]


def summary_fields(document: Document, user: User) -> dict:
    return {
        "id": document.id,
        "title": document.title,
        "version": document.version,
        "updated_at": document.updated_at,
        "owner": UserOut.model_validate(document.owner),
        "role": "owner" if document.owner_id == user.id else "editor",
    }


def full_document(document: Document, user: User) -> DocumentOut:
    return DocumentOut(**summary_fields(document, user), content=document.content)


@router.get("")
def list_documents(user: CurrentUser, session: SessionDep) -> list[DocumentSummary]:
    shared_ids = select(DocumentShare.document_id).where(
        DocumentShare.user_id == user.id
    )
    documents = session.scalars(
        select(Document)
        .where(or_(Document.owner_id == user.id, Document.id.in_(shared_ids)))
        # Load owners in the same query instead of one extra query per row.
        .options(joinedload(Document.owner))
        .order_by(Document.updated_at.desc(), Document.id.desc())
    )
    return [DocumentSummary(**summary_fields(d, user)) for d in documents]


@router.post("", status_code=201)
def create_document(
    body: DocumentCreate, user: CurrentUser, session: SessionDep
) -> DocumentOut:
    document = Document(owner_id=user.id, title=body.title)
    session.add(document)
    session.commit()
    return full_document(document, user)


@router.post("/import", status_code=201)
def import_document(
    file: UploadFile, user: CurrentUser, session: SessionDep
) -> DocumentOut:
    """Create a new document from a .txt, .md or .docx file."""
    # Reading one byte past the limit is enough to know it was exceeded.
    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Files can be up to 2 MB.")
    filename = file.filename or ""
    try:
        content = file_to_html(filename, data)
    except ImportFailed as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    if len(content) > MAX_CONTENT_CHARS:
        raise HTTPException(status_code=413, detail="This document is too long.")
    document = Document(
        owner_id=user.id, title=title_from_filename(filename), content=content
    )
    session.add(document)
    session.commit()
    return full_document(document, user)


@router.get("/{document_id}")
def read_document(document: AccessibleDocument, user: CurrentUser) -> DocumentOut:
    return full_document(document, user)


@router.patch("/{document_id}")
def update_document(
    body: DocumentUpdate,
    document: AccessibleDocument,
    user: CurrentUser,
    session: SessionDep,
) -> DocumentOut:
    changes: dict = {}
    if body.title is not None:
        changes["title"] = body.title
    if body.content is not None:
        changes["content"] = clean_html(body.content)
    if not changes:
        raise HTTPException(status_code=422, detail="Nothing to update")

    # Checking the version inside the UPDATE makes check-and-save one atomic
    # step, so two simultaneous saves can't both succeed.
    result = session.execute(
        update(Document)
        .where(Document.id == document.id, Document.version == body.version)
        .values(**changes, version=Document.version + 1, updated_at=utc_now())
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail="This document was changed elsewhere. Reload to get the latest.",
        )
    session.commit()
    session.refresh(document)
    return full_document(document, user)


@router.delete("/{document_id}", status_code=204)
def delete_document(document: OwnedDocument, session: SessionDep) -> None:
    session.delete(document)
    session.commit()


@router.get("/{document_id}/shares")
def list_shares(document: AccessibleDocument) -> list[UserOut]:
    return [UserOut.model_validate(share.user) for share in document.shares]


@router.post("/{document_id}/shares", status_code=201)
def share_document(
    body: EmailIn, document: OwnedDocument, session: SessionDep
) -> UserOut:
    recipient = session.scalar(select(User).where(User.email == body.email))
    if recipient is None:
        raise HTTPException(status_code=404, detail="No user has that email")
    if recipient.id == document.owner_id:
        raise HTTPException(status_code=400, detail="You already own this document")
    shared_with = UserOut.model_validate(recipient)
    session.add(DocumentShare(document_id=document.id, user_id=recipient.id))
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(
            status_code=409, detail="Already shared with this person"
        ) from None
    return shared_with


@router.delete("/{document_id}/shares/{user_id}", status_code=204)
def unshare_document(
    user_id: int, document: OwnedDocument, session: SessionDep
) -> None:
    share = session.get(DocumentShare, (document.id, user_id))
    if share is None:
        raise HTTPException(status_code=404, detail="Not shared with this person")
    session.delete(share)
    session.commit()
