# Submission

## Links

- **Live app:** https://ajaia-docs-7a46.onrender.com
- **Walkthrough video:** TODO (also in `walkthrough-video.txt`)

The live app is on a free hosting plan that sleeps when idle. The first page load can
take about a minute.

## Demo accounts

Choose an account on the login page. There are no passwords.

| Account | Suggested use |
|---|---|
| Ava Owner, `ava@example.com` | Create and share a document |
| Ben Editor, `ben@example.com` | Open and edit the shared document |
| Chloe Outsider, `chloe@example.com` | Confirm that a document not shared with her is blocked |

These accounts are public, so please don't enter private information.

## Try sharing in two minutes

1. Log in as Ava, create a document and type something.
2. Click **Share**, enter `ben@example.com` and click **Share**. Then click **Copy link**.
3. In a private window, log in as Ben. The document is under **Shared with me**.
4. Log out, log in as Chloe and open the copied link. Access is refused.

## What is included

| Item | Location |
|---|---|
| Backend source and tests | `backend/` |
| Frontend source and tests | `frontend/` |
| Docker setup | `Dockerfile`, `docker-compose.yml` |
| Setup and run instructions | `README.md` |
| Architecture note | `ARCHITECTURE.md` |
| AI workflow note | `AI_WORKFLOW.md` |
| Video link | `walkthrough-video.txt` |

## What works

- Create, rename, edit, autosave, reopen and delete documents
- Bold, italic, underline, three heading levels, bulleted and numbered lists
- Import `.docx`, `.md` and `.txt` files up to 2 MB as new documents
- Share by email, remove access, and see owned and shared documents separately
- A warning instead of a silent overwrite when two people edit at once

## What is incomplete

- Login is simulated, with no passwords.
- Editing is not real-time. If two people edit at once, the second must reload.
- Everyone a document is shared with can edit it. There is no view-only access.
- Import drops images and turns links and tables into plain text.

## With another 2–4 hours

1. View-only sharing, enforced on the server.
2. Version history, so a deleted paragraph can be recovered.
3. Export to Markdown.
4. Browser tests that run automatically on every change.
