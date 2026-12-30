import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { AccountMenu } from "./AccountMenu";
import { api, ApiError, errorMessage, type DocumentFull, type User } from "./api";
import { Autosaver, type SaveStatus } from "./autosaver";
import { DownloadMenu } from "./DownloadMenu";
import { ShareDialog } from "./ShareDialog";
import { Toolbar } from "./Toolbar";
import { DocumentIcon, Icon, Message } from "./ui";

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Not saved",
  conflict: "Not saved",
};

interface Props {
  user: User;
  onSignedOut: () => void;
}

/** Loads the document, then hands it to the editor. */
export function EditorPage({ user, onSignedOut }: Props) {
  const { id = "" } = useParams();
  const [doc, setDoc] = useState<DocumentFull | null>(null);
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let current = true; // ignore a slow response for a page we've left
    setDoc(null);
    setError("");
    api
      .getDocument(id)
      .then((loaded) => current && setDoc(loaded))
      .catch((err: unknown) => {
        if (!current) return;
        if (err instanceof ApiError && err.status === 401) onSignedOut();
        else if (err instanceof ApiError && (err.status === 404 || err.status === 422))
          setError("This document doesn't exist, or it hasn't been shared with you.");
        else setError(errorMessage(err));
      });
    return () => {
      current = false;
    };
  }, [id, reloads]);

  if (error) return <Message text={error} showHomeLink />;
  if (!doc) return <Message text="Loading document…" />;
  return (
    <DocumentEditor
      doc={doc}
      user={user}
      onReload={() => setReloads((n) => n + 1)}
      onSignedOut={onSignedOut}
    />
  );
}

interface EditorProps {
  doc: DocumentFull;
  user: User;
  onReload: () => void;
  onSignedOut: () => void;
}

function DocumentEditor({ doc, user, onReload, onSignedOut }: EditorProps) {
  const navigate = useNavigate();
  const canEdit = doc.role !== "viewer";
  const [title, setTitle] = useState(doc.title);
  const [sharing, setSharing] = useState(false);
  const titleBeforeEdit = useRef(doc.title);
  const [save, setSave] = useState<{ status: SaveStatus; message?: string }>({ status: "saved" });
  const [saver] = useState(
    () =>
      new Autosaver(
        doc.version,
        (version, changes) => api.updateDocument(doc.id, version, changes),
        (status, message) => setSave({ status, message }),
      ),
  );

  const editor = useEditor({
    editable: canEdit, // the server enforces this too
    extensions: [
      // The server's HTML allowlist (sanitize.py) must cover everything here.
      // trailingNode would edit the document just by opening it.
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false, trailingNode: false }),
    ],
    content: doc.content,
    parseOptions: { preserveWhitespace: true },
    editorProps: { attributes: { "aria-label": "Document content", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => saver.queue({ content: editor.getHTML() }),
  });

  useEffect(() => {
    document.title = `${title.trim() || doc.title} – Ajaia Docs`;
  }, [title]);

  // Covers leaving with the browser's back button.
  useEffect(() => () => void saver.flush(), [saver]);

  useEffect(() => {
    if (save.status === "saved") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save.status]);

  function changeTitle(value: string) {
    setTitle(value);
    if (value.trim()) saver.queue({ title: value });
  }

  function finishTitle() {
    if (title.trim()) return;
    changeTitle(titleBeforeEdit.current); // a blank title isn't allowed
  }

  /** Save first. If that fails, ask before losing the changes. */
  async function canLeave(): Promise<boolean> {
    return (
      (await saver.flush()) ||
      window.confirm("Your latest changes aren't saved. Leave and lose them?")
    );
  }

  async function goBack() {
    // Waiting for the save means the list shows the latest title.
    if (!(await canLeave())) return;
    saver.discard();
    navigate("/");
  }

  async function logout() {
    if (!(await canLeave())) return;
    await api.logout();
    saver.discard();
    // Otherwise the next person to log in would land on this document.
    navigate("/");
    onSignedOut();
  }

  return (
    <div className="editor-page">
      <header className="editor-header">
        <div className="editor-bar">
          <button
            className="quiet home-button"
            aria-label="Back to documents"
            title="Back to documents"
            onClick={() => void goBack()}
          >
            <DocumentIcon />
          </button>
          <div className="title-block">
            <input
              className="title-input"
              aria-label="Document title"
              value={title}
              maxLength={200}
              readOnly={!canEdit}
              onFocus={() => (titleBeforeEdit.current = title)}
              onChange={(event) => changeTitle(event.target.value)}
              onBlur={finishTitle}
              onKeyDown={(event) => {
                if (event.key === "Enter") editor.commands.focus();
              }}
            />
            <div className="title-details muted">
              <span className={`save-status ${save.status}`} role="status">
                {canEdit ? STATUS_TEXT[save.status] : "View only"}
              </span>
              {doc.role !== "owner" && <span>Shared by {doc.owner.name}</span>}
            </div>
          </div>
          <DownloadMenu
            documentId={doc.id}
            title={title.trim() || doc.title}
            beforeDownload={() => saver.flush()}
          />
          <button className="share-button" onClick={() => setSharing(true)}>
            <Icon name="people" /> Share
          </button>
          <AccountMenu user={user} onLogout={logout} />
        </div>
        {canEdit && <Toolbar editor={editor} />}
        {save.status === "error" && (
          <div className="banner" role="alert">
            <span>{save.message?.replace(/\.?$/, ".")} Your changes are still on this page.</span>
            <button onClick={() => void saver.flush()}>Try again</button>
          </div>
        )}
        {save.status === "conflict" && (
          <div className="banner" role="alert">
            <span>
              Someone else changed this document, so your latest edits weren't saved. Copy anything
              you want to keep, then load the latest version.
            </span>
            <button
              onClick={() => {
                saver.discard();
                onReload();
              }}
            >
              Load latest version
            </button>
          </div>
        )}
      </header>
      <main>
        <EditorContent editor={editor} className="paper" />
      </main>
      {sharing && (
        <ShareDialog doc={doc} title={title.trim() || doc.title} onClose={() => setSharing(false)} />
      )}
    </div>
  );
}
