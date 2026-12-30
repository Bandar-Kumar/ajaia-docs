# AI workflow note

## Tool used

Claude Code, running Claude Opus 5.6, inside VS Code. It wrote most of the code, the
tests and the first drafts of these documents. I set the direction one step at a
time, approved each step before it started, and used the app myself.

## Where AI sped up the work

- **Planning:** turning the brief into a scope, a stack and an order of work.
- **Backend:** the document API, access rules and file import, with tests.
- **Frontend:** the editor, autosave queue and dialogs.
- **Checking:** a scripted browser run that used the app as all three demo users.

## How I used prompting

- **Plan before code.** I started by asking for help understanding and planning the
  assignment, not for code.
- **One step at a time.** The work was split into a bare app, the backend, the screens,
  then sharing and import. I approved each step, and it was tested before the next.
- **Evidence in bug reports.** For the sharing problem I sent a screenshot and said what
  I expected to see. That led to checking the server log and database instead of guessing.
- **A concrete reference for design.** "Somewhat like Google Docs or MS Word" gave a much
  clearer target than "make it look better".
- **Challenging "done".** After deploying, I asked whether everything in the assignment
  was really complete. That led to a full test of the live site and a list of the
  deliverables that were still missing.

The main lesson was that confident output and passing tests are not proof. The AI's
mistakes below were found by using the app and by running the real build.

## What was changed or rejected

- **Share dialog.** I tried to share a document with Ben and he didn't appear in the
  list. The server log showed no share request had been sent. The AI's design had
  "Share" and "Done" buttons that looked equally important, and "Done" silently threw
  away a typed email. "Done" now shares it, and a confirmation appears. The automated
  tests had passed, because they only clicked the correct button.
- **Visual design.** The first version worked but looked generic. I asked for
  something closer to Google Docs or Word, and the pages were restyled.
- **Logging out.** The first editor screen had no way to log out. I asked for an
  account menu, which now saves pending edits before logging out.
- **Lockfile.** The first Docker build of the frontend failed because the dependency
  lockfile, generated on Windows, was missing a package. It was regenerated with the
  npm version used in the container.

## How correctness was checked

- **Backend tests** ran on both SQLite and Postgres.
- **Autosave tests** cover bursts of typing, failed saves and conflicts.
- **Browser runs in Edge** covered formatting after refresh, sharing, conflicting
  edits, a dropped connection, Word import, deletion and a phone-sized screen. This
  script was a development aid and isn't included in the source.
- **Screenshots** were reviewed for layout.
- **Manual use** found the sharing problem that the automated checks missed.

## My own review

I tested sharing by hand and noticed Ben was missing from the list even though the tests
passed. I reported it with a screenshot, which led to the Share dialog being fixed. I
also asked for a full check of the live site instead of accepting that the work was done.
