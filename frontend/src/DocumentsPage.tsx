import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { AccountMenu } from "./AccountMenu";
import {
  api,
  ApiError,
  errorMessage,
  type DocumentFull,
  type DocumentSummary,
  type User,
} from "./api";
import { Dialog, DocumentIcon, Icon } from "./ui";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

interface Props {
  user: User;
  onSignedOut: () => void;
}

export function DocumentsPage({ user, onSignedOut }: Props) {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [busy, setBusy] = useState<"" | "creating" | "importing">("");
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  function handleError(err: unknown) {
    if (err instanceof ApiError && err.status === 401) onSignedOut();
    else setError(errorMessage(err));
  }

  useEffect(() => {
    document.title = "Ajaia Docs";
    api.listDocuments().then(setDocuments).catch(handleError);
  }, []);

  async function openNew(kind: "creating" | "importing", make: () => Promise<DocumentFull>) {
    setBusy(kind);
    setError("");
    try {
      navigate(`/documents/${(await make()).id}`);
    } catch (err) {
      handleError(err);
      setBusy("");
    }
  }

  function importFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // lets the same file be chosen again after an error
    if (file) void openNew("importing", () => api.importDocument(file));
  }

  async function logout() {
    await api.logout();
    onSignedOut();
  }

  function deleted(id: number) {
    setDocuments((current) => current?.filter((d) => d.id !== id) ?? null);
    setDeleting(null);
  }

  return (
    <>
      <header className="home-header">
        <DocumentIcon />
        <span className="brand">Ajaia Docs</span>
        <span className="spacer" />
        <AccountMenu user={user} onLogout={logout} />
      </header>

      <main>
        <section className="start" aria-label="Start a new document">
          <div className="column">
            <h1>Start a new document</h1>
            <div className="start-options">
              <button
                className="start-card"
                disabled={busy !== ""}
                onClick={() => void openNew("creating", api.createDocument)}
              >
                <span className="sheet"><Icon name="plus" /></span>
                Blank document
              </button>
              <button
                className="start-card"
                disabled={busy !== ""}
                aria-describedby="import-help"
                onClick={() => fileInput.current?.click()}
              >
                <span className="sheet"><Icon name="upload" /></span>
                {busy === "importing" ? "Importing…" : "Import a file"}
              </button>
              <input
                ref={fileInput}
                type="file"
                hidden
                accept=".docx,.md,.txt"
                onChange={(event) => importFile(event.currentTarget)}
              />
              <p id="import-help" className="muted">
                Import Word (.docx), Markdown (.md) or text (.txt) files up to 2 MB. Text, headings,
                lists and basic formatting are kept. Images and table layouts aren't.
              </p>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        </section>

        <div className="column">
          {!documents && !error && <p className="muted">Loading documents…</p>}
          {documents && (
            <>
              <DocumentList
                title="My documents"
                documents={documents.filter((d) => d.role === "owner")}
                empty="Documents you create or import appear here."
                onDelete={setDeleting}
              />
              <DocumentList
                title="Shared with me"
                documents={documents.filter((d) => d.role !== "owner")}
                empty="Documents other people share with you appear here."
              />
            </>
          )}
        </div>
      </main>

      {deleting && (
        <DeleteDialog
          doc={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => deleted(deleting.id)}
        />
      )}
    </>
  );
}

interface ListProps {
  title: string;
  documents: DocumentSummary[];
  empty: string;
  onDelete?: (doc: DocumentSummary) => void;
}

function DocumentList({ title, documents, empty, onDelete }: ListProps) {
  return (
    <section className="document-section" aria-label={title}>
      <h2>{title}</h2>
      {documents.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="document-list">
          {documents.map((doc) => (
            <li key={doc.id}>
              <Link to={`/documents/${doc.id}`}>
                <DocumentIcon />
                <span className="document-title">{doc.title}</span>
                <span className="muted document-owner">
                  {doc.role === "owner" ? "Me" : doc.owner.name}
                  {doc.role === "viewer" && " · View only"}
                </span>
                <span className="muted document-date">
                  {dateFormat.format(new Date(doc.updated_at))}
                </span>
              </Link>
              {onDelete && (
                <button
                  className="quiet icon-button"
                  title="Delete"
                  aria-label={`Delete ${doc.title}`}
                  onClick={() => onDelete(doc)}
                >
                  <Icon name="trash" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface DeleteProps {
  doc: DocumentSummary;
  onClose: () => void;
  onDeleted: () => void;
}

function DeleteDialog({ doc, onClose, onDeleted }: DeleteProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await api.deleteDocument(doc.id);
      onDeleted();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Delete this document?" onClose={onClose}>
      <p>“{doc.title}” will be deleted for you and everyone it's shared with. This can't be undone.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <span className="spacer" />
        <button autoFocus onClick={onClose}>Cancel</button>
        <button className="danger" disabled={busy} onClick={() => void confirm()}>Delete</button>
      </div>
    </Dialog>
  );
}
