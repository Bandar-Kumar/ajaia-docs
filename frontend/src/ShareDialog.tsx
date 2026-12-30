import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, errorMessage, type DocumentSummary, type User } from "./api";
import { Avatar, Dialog, Icon } from "./ui";

interface Props {
  doc: DocumentSummary;
  title: string;
  onClose: () => void;
}

export function ShareDialog({ doc, title, onClose }: Props) {
  const isOwner = doc.role === "owner";
  const [people, setPeople] = useState<User[] | null>(null);
  const [accounts, setAccounts] = useState<User[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listShares(doc.id)
      .then(setPeople)
      .catch((err: unknown) => setError(errorMessage(err)));
    // Only used for suggestions, so sharing still works if this fails.
    if (isOwner) api.users().then(setAccounts).catch(() => {});
  }, [doc.id, isOwner]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setAdded("");
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function share(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const person = await api.share(doc.id, email);
      setPeople((current) => [...(current ?? []), person]);
      setAdded(`Shared with ${person.name}.`);
      setEmail("");
    });
  }

  function remove(person: User) {
    void run(async () => {
      await api.unshare(doc.id, person.id);
      setPeople((current) => (current ?? []).filter((p) => p.id !== person.id));
    });
  }

  function done() {
    // An email that was typed but not sent is shared, not silently dropped.
    // The dialog stays open to show the result.
    if (email.trim()) form.current?.requestSubmit();
    else onClose();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/documents/${doc.id}`);
      setCopied(true);
    } catch {
      setError("Couldn't copy the link. Copy it from the address bar instead.");
    }
  }

  const suggestions = accounts.filter(
    (account) => account.id !== doc.owner.id && !people?.some((p) => p.id === account.id),
  );

  return (
    <Dialog title={`Share “${title}”`} onClose={onClose}>
      {isOwner ? (
        <form ref={form} className="share-form" onSubmit={share}>
          <input
            type="email"
            required
            autoFocus
            aria-label="Email address"
            placeholder="Add someone by email"
            list="share-suggestions"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <datalist id="share-suggestions">
            {suggestions.map((account) => (
              <option key={account.id} value={account.email}>{account.name}</option>
            ))}
          </datalist>
          <button className="primary" disabled={busy}>Share</button>
        </form>
      ) : (
        <p className="muted">Only the owner can change who has access.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      {added && <p className="success" role="status">{added}</p>}

      <h3>People with access</h3>
      <ul className="people">
        <Person user={doc.owner}><span className="muted">Owner</span></Person>
        {people?.map((person) => (
          <Person key={person.id} user={person}>
            <span className="muted">Can edit</span>
            {isOwner && (
              <button
                className="quiet"
                disabled={busy}
                aria-label={`Remove ${person.name}`}
                onClick={() => remove(person)}
              >
                Remove
              </button>
            )}
          </Person>
        ))}
      </ul>

      <p className="muted">The link only works for people listed here.</p>
      <div className="dialog-actions">
        <button onClick={() => void copyLink()}>
          <Icon name="link" /> {copied ? "Link copied" : "Copy link"}
        </button>
        <span className="spacer" />
        <button disabled={busy} onClick={done}>Done</button>
      </div>
    </Dialog>
  );
}

function Person({ user, children }: { user: User; children: ReactNode }) {
  return (
    <li>
      <Avatar user={user} />
      <span className="person">
        <span>{user.name}</span>
        <span className="muted">{user.email}</span>
      </span>
      {children}
    </li>
  );
}
