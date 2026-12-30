# Ajaia Docs

A lightweight collaborative document editor with rich text, file import and sharing.

**Live app:** https://ajaia-docs-7a46.onrender.com

The free hosting plan sleeps when idle, so the first load can take about a minute.

- [Architecture note](ARCHITECTURE.md)
- [AI workflow note](AI_WORKFLOW.md)
- [Submission contents and status](SUBMISSION.md)

Stack: FastAPI, SQLAlchemy, Postgres, React, TipTap, Vite and TypeScript, shipped as one Docker service.

## Features

- Create, rename, edit and delete documents, with autosave.
- Bold, italic, underline, three heading levels, bulleted and numbered lists.
- Import a file as a new document.
- Share by email as an editor or viewer. Only the owner can share, change roles or delete.
- Export to Markdown, or to PDF through the browser's print dialog.
- A warning instead of a silent overwrite when two people edit at once.

### Supported import files

`.docx`, `.md` and `.txt`, up to 2 MB. Text, headings, lists and basic formatting
are kept. Images are dropped, links become plain text, and table cells become
paragraphs. Heading levels 4 to 6 become level 3. Older `.doc` files and PDFs
aren't supported.

## Run everything with Docker

    docker compose up --build

Open http://localhost:8000. API docs are at http://localhost:8000/docs.
Documents are kept in a Docker volume. `docker compose down` keeps them;
adding `-v` deletes them.

## Demo accounts

Login is simulated: choose an account, no password.

- `ava@example.com`
- `ben@example.com`
- `chloe@example.com`

## Develop without rebuilding the image

Requires Python 3.12 and Node 22.12 or later. Commands are for PowerShell.

1. From the root, run `docker compose up -d db`. Copy `.env.example` to `.env` and set `SECRET_KEY`.
2. Backend, from `backend/`:

       python -m venv .venv
       .venv\Scripts\pip install -r requirements-dev.txt
       .venv\Scripts\uvicorn app.main:create_app --factory --reload --env-file ../.env

3. Frontend, from `frontend/` in a second terminal, then open http://localhost:5173:

       npm install
       npm run dev

## Test

Frontend autosave tests, from `frontend/`: `npm test`

Backend tests, from `backend/`: `.venv\Scripts\python -m pytest`

Backend tests use a temporary SQLite database. To run them on Postgres instead:

    docker compose exec db createdb -U docs docs_test
    $env:TEST_DATABASE_URL = "postgresql+psycopg://docs:docs@localhost:5433/docs_test"
    .venv\Scripts\python -m pytest

Tests erase the database they use, so its name must end in `_test`.

## Deploy

Render needs two environment variables: `DATABASE_URL` (from Neon) and `SECRET_KEY`.
