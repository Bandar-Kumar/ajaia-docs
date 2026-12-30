# Architecture note

## Overview

Ajaia Docs is one web service and one Postgres database.

```
Browser (React + TipTap)
   |  same origin: pages, and JSON under /api
FastAPI (Docker container)
   |  SQLAlchemy
Postgres
```

FastAPI serves both the API and the built React app. One service means one URL,
one deployment, no CORS configuration and a simple session cookie.

## What I prioritized

The timebox went into the parts where a mistake would lose someone's work or
expose it to the wrong person.

1. **Access rules.** Every document request is checked on the server. People
   without access get a 404, so they can't tell which documents exist.
   Viewers get a 403 if they try to change anything. Editors can edit and rename, but
   get a 403 if they try to share or delete.
2. **Not losing edits.** Autosave runs 0.8 seconds after typing stops, one
   request at a time. Failed saves keep the text on the page and can be retried.
3. **Conflicting edits.** Every save includes the version that was loaded. The
   version check and the write are a single SQL `UPDATE`, so two people saving at
   the same moment can't both succeed. The second gets a warning and keeps their
   text on screen to copy.
4. **Safe content.** One user's document opens in another user's browser, so the
   server strips HTML down to a short list of allowed tags before storing it.
   Imported files go through the same step.

## Data model

| Table | Purpose |
|---|---|
| `users` | Three seeded demo accounts |
| `documents` | Owner, title, HTML content, version, last edit time |
| `document_shares` | One row per document and person, with a role of `editor` or `viewer` |

## Key decisions and tradeoffs

| Decision | Why | Cost |
|---|---|---|
| Store sanitized HTML | Typed and imported content share one format | Harder to merge than a structured format |
| Version check, not real-time editing | Prevents silent overwrites with little code | The second editor must reapply their change |
| Simulated login with a signed cookie | Reviewers can switch users in one click | Anyone can log in as any demo user |
| Create and upgrade tables at startup | No separate migration step to run | More than a few schema changes would need a migration tool |
| Export PDFs through the browser's print dialog | No PDF engine to install and run on the server | One extra step for the user |
| Import creates a new document | Importing can never overwrite existing work | No merging into an open draft |

## File import

`.txt`, `.md` and `.docx` files are converted to HTML, sanitized and saved as a new
document. Uploads are limited to 2 MB. A `.docx` is a zip file, so its unpacked size
is also checked before it is parsed.

## Roles and export

These two were added after the core scope was finished.

The `role` column was added to a table that already existed in production. On startup the
app adds the column if it is missing, and existing shares become `editor`, so nobody
loses access.

Markdown is generated on the server from the saved document. Tests export content,
import it again and check that the formatting is unchanged. Anyone who can open a
document can export it, because they can already read everything in it.

## Deliberately left out

- Real-time editing and presence
- Real accounts and passwords
- Comments and version history
- Images, tables, folders and search

## Testing

Backend tests cover access rules, conflicts, roles, sanitizing, validation, import and export. They
run on SQLite by default and can run on Postgres. Frontend tests cover the autosave
queue, including failed saves and conflicts.

## Known limits

- Shares and document lists update on page load, not live.
- The app would need real authentication before holding real data.
- There is no rate limiting.
