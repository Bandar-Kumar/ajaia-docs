# Submission

## Links

- **Live app:** https://ajaia-docs-7a46.onrender.com
- **Source code:** https://github.com/Bandar-Kumar/ajaia-docs
- **Walkthrough video:** https://youtu.be/9aG3QNyrZC8

The live app is on a free hosting plan that sleeps when idle. The first page load can
take about a minute.

## Added after the video

I finished the core scope and recorded the walkthrough early, then used the remaining
time for two of the optional stretch items. **They work in the app but aren't shown in
the video**, which still lists view-only access as something left out.

- **Role-based sharing:** choose "Can edit" or "Can view" for each person, and change it
  at any time. The server enforces it, not just the screen.
- **Export:** download a document as Markdown, or save it as a PDF through the browser's
  print dialog.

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
5. As Ava, open **Share** again and change Ben to **Can view**. When Ben reloads, the
   toolbar is gone and he can't type.
6. Click the download icon next to **Share** to export the document.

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
- Share by email as an editor or viewer, change roles, and remove access
- See owned and shared documents separately
- Export to Markdown, or to PDF through the browser's print dialog
- A warning instead of a silent overwrite when two people edit at once

## What is incomplete

- Login is simulated, with no passwords.
- Editing is not real-time. If two people edit at once, the second must reload.
- A role change doesn't update a page that is already open. The server blocks further
  saves straight away, but the person sees the new role only after reloading.
- Markdown has no underline, so exported underlines use HTML `<u>` tags.
- Import drops images and turns links and tables into plain text.

## With another 2–4 hours

1. Version history, so a deleted paragraph can be recovered.
2. Browser tests that run automatically on every change.
3. Real accounts with passwords.
4. Live updates, so role changes and edits appear without reloading.
